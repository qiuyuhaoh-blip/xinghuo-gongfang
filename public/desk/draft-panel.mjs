import {locale,t} from '../i18n.mjs'
import {saveDraft,loadDraft,discardDraft} from './draft.mjs'

const enabled=new Set()
export function draftPanel(){
  return '<section class="v8Draft"><label><input type="checkbox" data-autosave> '+t('仅本标签页暂存草稿，12 小时内可恢复')+'</label>'+
    '<small>'+t('默认不保存。草稿包含原文，请勿输入密钥或个人信息。')+'</small>'+
    '<div class="row"><button type="button" class="link" data-recover hidden>'+t('恢复草稿')+'</button>'+
    '<button type="button" class="link" data-forget hidden>'+t('删除草稿')+'</button><small role="status"></small></div></section>'
}
export function clearSaved(id){
  enabled.delete(id)
  try{discardDraft(window.sessionStorage,id);return true}catch{return false}
}
export function mountDraft(host,id,state,restore){
  const panel=host.querySelector('.v8Draft')
  if(!panel)return
  const at=q=>panel.querySelector(q)
  const check=at('[data-autosave]'),recover=at('[data-recover]'),forget=at('[data-forget]'),note=at('[role=status]')
  const failed=()=>{note.textContent=t('本次未保存，请核对输入或导出文件。')}
  let pending=false,delay
  const update=()=>{
    check.checked=enabled.has(id)
    try{
      const entry=loadDraft(window.sessionStorage,id)
      recover.hidden=forget.hidden=!entry
      note.textContent=entry?t('草稿已保存')+' · '+new Date(entry.at).toLocaleTimeString(locale()):''
    }catch{failed()}
  }
  const save=()=>{
    clearTimeout(delay)
    if(!pending||!enabled.has(id))return
    pending=false
    try{saveDraft(window.sessionStorage,id,state);update()}catch{failed()}
  }
  const changed=event=>{
    if(!enabled.has(id)||panel.contains(event.target)||!event.target.matches('[data-panel],[data-field],[data-ob]'))return
    pending=true
    note.textContent=t('草稿尚未保存')
    clearTimeout(delay)
    delay=setTimeout(save,400)
  }
  const remove=()=>{
    pending=false
    if(!clearSaved(id)){check.checked=false;failed();return}
    update()
  }
  check.onchange=()=>{
    if(!check.checked)return remove()
    if(!recover.hidden&&!window.confirm(t('用文件替换这个流程的现有材料和报告？'))){check.checked=false;return}
    enabled.add(id)
    pending=true
    save()
  }
  recover.onclick=()=>{
    try{
      const row=loadDraft(window.sessionStorage,id)
      if(!row)return update()
      if((state.edited||state.editors)&&!window.confirm(t('用文件替换这个流程的现有材料和报告？')))return
      pending=false
      enabled.add(id)
      restore(row.input)
    }catch{failed()}
  }
  forget.onclick=remove
  update()
  if(enabled.has(id)&&state.edited){pending=true;save()}
  host.addEventListener('input',changed)
  window.addEventListener('pagehide',save)
  return {saveNow(){pending=true;save()},destroy(){
    save()
    clearTimeout(delay)
    host.removeEventListener('input',changed)
    window.removeEventListener('pagehide',save)
  }}
}
