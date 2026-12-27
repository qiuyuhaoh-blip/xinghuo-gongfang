// Only the local server edition loads this module. No form submission,
// persistent inputs, clipboard reads, or logging of account information.
import {esc as e} from '../grimoire.mjs'
import {t} from '../i18n.mjs'
import {mountGoogle} from '../review/google-panel.mjs'
const x=(key,...args)=>e(t(key,...args))
const names={ga4:'Google Analytics 4',gsc:'Google Search Console',bing:'Bing Webmaster Tools',shopify:'Shopify'}
export function connectDialog(source,send,onSearch){
  if(!Object.hasOwn(names,source)||document.querySelector('dialog.sourceConnect'))return
  const dialog=document.createElement('dialog')
  dialog.className='sourceConnect'
  dialog.setAttribute('aria-labelledby','connection-heading')
  dialog.innerHTML=`<div class="row"><h2 id="connection-heading">${names[source]}</h2>
    <button type="button" class="minor" data-end>${x('关闭')}</button></div><div data-settings></div>`
  document.body.append(dialog)
  const area=dialog.querySelector('[data-settings]')
  const ctrl=new AbortController()
  const request=(input,signal=ctrl.signal)=>send({source,...input},signal)
  let pane
  const close=()=>dialog.close()
  dialog.onclose=()=>{
    ctrl.abort()
    pane?.destroy()
    dialog.replaceChildren()
    dialog.remove()
    window.removeEventListener('hashchange',close)
  }
  window.addEventListener('hashchange',close)
  dialog.querySelector('[data-end]').onclick=close
  dialog.showModal()
  const button=(action,k)=>`<button type="button" class="minor" data-access="${action}">${x(k)}</button>`
  const failure=()=>{area.innerHTML=`<p role="alert">${x('请检查连接设置。')}</p>${button('status','检查授权状态')}`}
  async function refresh(input){
    area.inert=true
    try{
      const result=await request(input)
      if(ctrl.signal.aborted)return
      if(result.state==='configured'){
        area.innerHTML=`<p>${x('已使用本机环境配置。')}</p>`
      }else if(source==='gsc'||source==='ga4'){
        const mount=ready=>{
          pane?.destroy()
          area.innerHTML='<details class="v8Sources"></details>'
          pane=mountGoogle(area.firstElementChild,{request,open:true,analytics:source==='ga4',ready,change:enabled=>{
            if(source==='gsc')onSearch(enabled)
            mount(enabled)
          }})
        }
        mount(result.state==='ready')
      }else if(result.state==='ready'){
        area.innerHTML=`<p role="status">${x('本机会话已配置，读取时验证权限。')} ${x('{0} 分钟后失效',result.minutes)}</p>${button('disconnect','断开连接')}`
      }else{
        const shop=source==='shopify'
        area.innerHTML=`<p>${x('只用只读凭据，保留在本机服务内存中 30 分钟。')}</p>
        <label class="wfField">${shop?x('店铺主机名'):x('站点网址')}<input data-account maxlength="2000" autocomplete="off" spellcheck="false" placeholder="${shop?'*.myshopify.com':'https://example.org/'}"></label>
        <label class="wfField">${shop?'Admin API · read_orders':'Bing Webmaster · API key'}<input type="password" data-temporary maxlength="4096" autocomplete="off" spellcheck="false"></label>
        ${button('connect','仅本次会话使用')}`
      }
    }catch{if(!ctrl.signal.aborted)failure()}
    finally{area.inert=false}
  }
  area.onclick=ev=>{
    const action=ev.target.closest('[data-access]')?.dataset.access
    if(!action)return
    const input={action}
    if(action==='connect'){
      const key=area.querySelector('[data-temporary]')
      input.account=area.querySelector('[data-account]').value.trim()
      input.secret=key.value.trim()
      key.value=''
    }
    refresh(input)
  }
  refresh({action:'status'})
}
