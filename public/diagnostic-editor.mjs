import {panels,validatePanel,rules} from './diagnostics.mjs'
import {journeyLabels,journeyErrors} from './journey.mjs'
import {labels} from './i18n-outcomes.mjs'
import {uniqueKeys} from './workflow-input.mjs'
import {t} from './i18n.mjs'
import {esc} from './grimoire.mjs'

const txt=key=>esc(t(key))
const terms=value=>(value||'').split(/\r?\n/).map(v=>v.trim()).filter(Boolean)
const count=v=>/^\d+$/.test(v)?Number(v):NaN
const invalid='请检查此栏的 JSON 对象。'
const sizes={width:'宽度',length:'长度',height:'高度',depth:'深度',diameter:'直径',thickness:'厚度'}
const scope='YYYY-MM-DD..YYYY-MM-DD | US | mobile | /guide'

// Keep unfinished strings in the current tab. Only a validated object can
// replace the previous input, be downloaded or move to a different workflow.
function quick(key,v){
  if(!Object.values(v).some(x=>typeof x==='string'?x.trim():x))return
  if(key==='business'){
    const data={excludeTerms:terms(v.excludeTerms),buyTerms:terms(v.buyTerms)}
    if(v.recentScope||v.priorScope||v.recent){
      data.recentScope=v.recentScope
      if(v.priorScope)data.priorScope=v.priorScope
      data.recent=terms(v.recent).map(line=>{
        const parts=line.split('\t').map(s=>s.trim())
        if(parts.length<2||parts.length>3)throw Error('每行用制表符分隔查询、近期展示和可选的前期展示。')
        const [query,now,prior]=parts
        return {query,impressions:count(now),...(prior?{priorImpressions:count(prior)}:{})}
      })
    }
    return data
  }
  if(key==='productFacts'){
    const item={name:v.name,source:v.source,options:terms(v.options),optionsComplete:!!v.complete}
    const measured=Object.keys(sizes).filter(k=>v[k]?.trim())
    if(measured.length)item.measurements=measured.map(dimension=>{
      const value=v[dimension].trim()
      return {dimension,unit:v.unit,value:/^\d+(?:[.,]\d+)?$/.test(value)?Number(value.replace(',','.')):NaN}
    })
    return {target:v.name,items:[item],optionTerms:terms(v.optionTerms)}
  }
  const j={scope:v.scope,sessions:count(v.sessions||''),kind:v.group?'group':'page'}
  for(const stage of rules.journey.optionalSessionCounts)if(v[stage]?.trim())j[stage]=count(v[stage].trim())
  if(v.landingType)j.landingType=v.landingType
  return j
}
function asObject(raw){
  if(!raw.trim())return
  let value
  try{value=JSON.parse(raw)}catch{throw Error(invalid)}
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error(invalid)
  uniqueKeys(raw)
  return value
}

export function commitEditors(state){
  if(!state.editors)return
  const input={...state.input}
  for(const [key,v] of Object.entries(state.editors)){
    try{
      const obj=v.json===undefined?quick(key,v):asObject(v.json)
      if(obj===undefined)delete input[key]
      else{
        input[key]=obj
        validatePanel(key,input)
      }
    }catch(error){error.panel=key;throw error}
  }
  state.input=input
}

export function editPanel(s,el){
  const {panel,key}=el.dataset
  s.editors??={}
  const values=s.editors[panel]??={}
  values[key]=el.type==='checkbox'?el.checked:el.value
}

export function advanced(s,key){
  s.editors??={}
  try{
    const obj=s.editors[key]?quick(key,s.editors[key]):s.input[key]
    if(obj)validatePanel(key,{...s.input,[key]:obj})
    s.editors[key]={json:obj?JSON.stringify(obj,null,2):''}
  }catch(error){error.panel=key;throw error}
}

function form(key,s){
  const v=s.editors?.[key]??(s.input[key]?{json:JSON.stringify(s.input[key],null,2)}:{})
  const attrs=k=>`data-panel="${key}" data-key="${k}" id="diag-${key}-${k}"`
  function field(k,label,rows=0,hint='',numeric=false){
    const options=attrs(k)+' autocomplete="off" placeholder="'+esc(hint)+'"'
    const value=esc(v[k]??'')
    const el=rows?`<textarea ${options} spellcheck="false" rows="${rows}">${value}</textarea>`:
      `<input ${options} ${numeric?'inputmode="numeric"':''} value="${value}">`
    return `<label class="wfField">${txt(label)}${el}</label>`
  }
  const check=(k,label)=>`<label class="diagCheck"><input type="checkbox" ${attrs(k)} ${v[k]?'checked':''}> ${txt(label)}</label>`
  const pair=(...fields)=>'<div class="wfPair">'+fields.join('')+'</div>'
  let fields=''
  if(v.json!==undefined)fields=field('json',key+' · JSON',9,JSON.stringify(rules[key],null,2))
  else{
    if(key==='business')fields=pair(field('excludeTerms','排除词组，每行一个',2),field('buyTerms','购买意向词组，每行一个',2))+
      field('recentScope','近期范围',0,scope)+field('priorScope','前期范围',0,scope)+
      field('recent','每行用制表符分隔查询、近期展示和可选的前期展示。',3,'query ⇥ 40 ⇥ 15')
    if(key==='productFacts')fields=pair(field('name','款式名称'),field('source','来源编号或网址'))+
      pair(field('options','已核实选项，每行一个',2),field('optionTerms','待检查的选项，每行一个',2))+
      check('complete','已核实全部选项')+
      `<details class="wfMore" ${v.unit||Object.keys(sizes).some(k=>v[k])?'open':''}>
        <summary>${txt('实测记录')}</summary>
        <label class="wfField">${txt('计量单位')}<select ${attrs('unit')}>
          ${['','mm','cm','m','in'].map(u=>`<option value="${u}" ${v.unit===u?'selected':''}>${u||'—'}</option>`).join('')}
        </select></label>
        ${pair(...Object.entries(sizes).map(([k,label])=>field(k,label,0,t('未测'))))}
      </details><small>${txt('多款或不同单位请使用 JSON。')}</small>`
    if(key==='journey'){
      const select=`<label class="wfField">${txt('页面类型')}<select ${attrs('landingType')}>${[['','—'],['guide','指南页'],['product','商品页']].map(([code,label])=>`<option value="${code}" ${v.landingType===code?'selected':''}>${txt(label)}</option>`).join('')}</select></label>`
      fields=field('scope',labels.outcomeScope,0,'YYYY-MM-DD..YYYY-MM-DD | organic | mobile | /guide')+
        check('group',journeyLabels.groupScope)+pair(select,field('sessions',journeyLabels.sessions,0,'',true),
          ...rules.journey.optionalSessionCounts.map(k=>field(k,journeyLabels[k],0,t('未测'),true)))+
        '<small>'+txt(journeyErrors.fields)+'</small>'
    }
    fields+=`<button type="button" class="link" data-flow="advanced-${key}">${txt('用 JSON 编辑')}</button>`
  }
  return `<details class="wfMore wfDiagnostics" id="diag-${key}" ${Object.keys(v).length?'open':''}>
    <summary>${txt(panels[key])} <small>${esc(key)}</small></summary>${fields}</details>`
}
export const diagnosticEditors=(def,state)=>Object.keys(panels).filter(k=>def.inputs[k]).map(k=>form(k,state)).join('')
