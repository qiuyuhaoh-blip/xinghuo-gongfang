import {esc as e} from '../grimoire.mjs'
import {t} from '../i18n.mjs'

const x=(key,...args)=>e(t(key,...args))
const btn=(action,label,style='minor')=>`<button type="button" class="${style}" data-google="${action}">${x(label)}</button>`
const failed='授权未完成或已失效。可以重试或导入 ZIP。'
const issues={expired:failed,failed,no_sites:'尚未找到已验证的站点。',setup:'未配置 Google 桌面客户端。',
  invalid_client:'检查客户端配置。请使用 Google 下载的桌面应用 JSON。'}

function content(result,link,analytics){
  const {state,sites,property,minutes,folder}=result
  const disconnect=btn('disconnect','断开连接','link')
  if(state==='waiting'){
    const next=link?`<a href="${e(link)}" target="_blank" rel="noreferrer noopener">${x('继续前往 Google')}</a>`:`<small>${x('请先关闭授权页面，再重试。')} ${x('断开连接')} → ${x('连接 Google 只读账号')}</small>`
    return `<strong>${x('等待 Google 授权')}</strong><div class="row">${next}${btn('status','检查授权状态')}${disconnect}</div>`
  }
  if(state==='choose'||state==='ready'){
    const choices=sites.map(site=>`<option value="${e(site)}" ${property===site?'selected':''}>${e(site)}</option>`).join('')
    return `<small>${x('{0} 分钟后失效',minutes)}</small>
      ${property?`<b>${x('只读连接已启用')} · ${e(property)}</b>`:''}
      <label class="wfField">${analytics?'GA4 · ID':x('选择授权站点')}<select>${choices}</select></label>
      <div class="row">${btn('select',analytics?'确认资源':property?'更换站点':'使用所选站点')}${btn('status','检查授权状态','link')}${disconnect}</div>`
  }
  const setup=['setup','invalid_client'].includes(state)
  return `${issues[state]?`<p class="rvWarning">${x(issues[state])}</p>`:''}
    ${setup?`<small>${x('请把 Google 桌面客户端配置命名为 google-desktop.json，放在本机数据目录。')}</small>`:''}
    ${analytics?'<label class="wfField">GA4 · '+x('资源 ID')+'<input data-property inputmode="numeric" maxlength="20" autocomplete="off" placeholder="123456789"></label>':''}
    <div class="row">${btn('start','连接 Google 只读账号')}${setup&&folder?btn('folder','打开配置文件夹','link'):''}</div>`
}

// Status checks go only to the local service. No account URL is opened
// until the user follows the Google link.
export function mountGoogle(el,{request,ready,change,open,analytics=false}){
  let pending=null,link='',timer
  el.innerHTML=`<summary>${x(ready?'只读连接已启用':'连接 Google 只读账号')}</summary>
    <small>${x('仅在本机服务内存中临时使用授权。断开后需重新授权。')}</small>
    <small>${x(analytics?'只读取所选 GA4 资源的汇总报表。':'仅查询所选站点的搜索表现和索引状态。')}</small>
    <div role="status"></div>`
  const body=el.querySelector('[role=status]')
  async function update(action){
    if(pending)return
    const task=pending=new AbortController()
    const input={action}
    if(analytics&&action==='start'){
      const field=body.querySelector('[data-property]')
      input.property=field.value.trim()
      if(!/^[1-9]\d{0,19}$/.test(input.property)){field.setCustomValidity(t('请检查连接设置。'));field.reportValidity();field.oninput=()=>field.setCustomValidity('');pending=null;return}
    }
    if(action==='select')input.property=body.querySelector('select').value
    body.inert=true
    try{
      const result=await request(input,task.signal)
      if(pending!==task)return
      if(result.url?.startsWith('https://accounts.google.com/o/oauth2/v2/auth?'))link=result.url
      if(result.state!=='waiting')link=''
      const enabled=result.state==='ready'
      if(enabled!==ready)return change(enabled)
      const choice=body.querySelector('select')?.value
      body.innerHTML=content(result,link,analytics)
      if(action==='status'&&choice&&result.sites?.includes(choice)&&body.querySelector('select'))
        body.querySelector('select').value=choice
      clearTimeout(timer)
      if(['waiting','ready','choose'].includes(result.state)){
        timer=setTimeout(()=>update('status'),result.state==='waiting'?3500:60000)
      }
    }catch{
      if(pending===task)body.innerHTML=`<small>${x(failed)}</small>${btn('status','检查授权状态')}`
    }finally{
      if(pending===task){body.inert=false;pending=null}
    }
  }
  el.onclick=event=>{
    const action=event.target.closest('[data-google]')?.dataset.google
    if(action)update(action)
  }
  el.ontoggle=()=>{if(el.open)update('status');else if(!ready)clearTimeout(timer)}
  if(open)el.open=true
  else if(ready)update('status')
  return {destroy(){clearTimeout(timer);pending?.abort();pending=el.ontoggle=el.onclick=null}}
}
