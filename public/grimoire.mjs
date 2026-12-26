import {t as tr} from './i18n.mjs'
import {cardArt} from './art.mjs'
import {icon as ic} from './icons.mjs'
import {groups} from './routes.mjs'

export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export const art=(id,g='seo')=>cardArt(id,g)
export const crest=g=>ic(({seo:'search',blog:'quill',ads:'bolt'})[g]||'gem',14)
const corners='<i class="nw"></i><i class="ne"></i><i class="sw"></i><i class="se"></i>'
const border='<span class="rivet" aria-hidden="true">'+corners+'</span>'
export function face(s,{position='',tag='',description='',action='',state='',back=false,mini=false}={}){
 const g=s.group
 return `<span class="spellface ${g} ${s.provider?'source-'+esc(s.provider):''} ${state?'is-'+state:''} ${mini?'miniature':''} ${back?'face-down':''}">
  <span class="faceCore">${border}
   <span class="facebar"><span>${crest(g)}${esc(tag||s.stamp||groups[g].type)}</span><span class="serial">${esc(position)}</span></span>
   <span class="painting">${art(back?'back':s.id,g)}<i></i></span>
   <span class="cardName">${esc(s.title)}</span>
   ${description?'<span class="cardCopy">'+esc(description)+'</span>':''}
   <span class="cardFiligree">${action||'<i></i><i></i><i></i>'}</span>
  </span></span>`
}
export function spellButton(s,n,{doName='skill',extra='',foot,body,number=true,tag=''}={}){
 return `<article class="skillcard playing ${s.group} ${s.provider?'source-'+esc(s.provider):''}">
 <button class="faceHit" data-do="${doName}" data-value="${esc(s.id)}" aria-label="${esc(s.title)}">
 ${face(s,{description:body??s.description,tag,position:number?'Nº '+String(n).padStart(3,'0'):'',action:foot||((tr(s.available?'使用技能':'查看说明'))+ic('arrow',12))})}</button>${extra}</article>`
}
export function feature(id,g,title,sub,copy=''){
 return `<div class="bookFeature ${g}"><div class="coverArt">${art(id,g)}</div><div><small>${esc(sub)}</small><h1>${esc(title)}</h1>${copy?'<p>'+esc(copy)+'</p>':''}</div></div>`
}
export function parcel({group:g,id,title,subtitle,artId,heading,action,foot,extra='',status='',tail='',label=''}){
 return `<article class="reelCard ${g} ${status?'stamp-'+status:''}">
 <button class="parcelBtn" data-do="${action}" data-value="${esc(id)}" aria-label="${esc(label||title)}">${border}<span class="parcelCap">${crest(g)}${esc(heading)}${tail}</span>
 <span class="parcelBody"><span class="insetArt">${art(artId,g)}</span><span class="pText"><b>${esc(title)}</b><small>${esc(subtitle)}</small></span></span>
 <span class="parcelFoot">${foot}${ic('arrow',13)}</span></button>${extra}</article>`
}
