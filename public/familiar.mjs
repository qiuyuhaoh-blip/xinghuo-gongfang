// A little courier lives in the margin of the hand. Its position comes from
// the live layout and the *actual* chosen card, even on a two-row phone hand.
const {sin,cos,PI,round,min,max}=Math
const palette={seo:['#39a3b9','#76ffe4','#e3fff8'],blog:['#8b67de','#e4aaff','#fff0ff'],ads:['#d56b39','#ffbe5b','#fff5c2']}
const $=id=>document.getElementById(id)
const ink='#100f2a'
function sprite(g,t,x,y,tint,dir,activity){
 const [low,lit,bright]=palette[tint]||palette.seo
 const beat=[0,1,3,4,2,1][t%6]
 g.save();g.translate(round(x),round(y));g.scale(dir,1)
 const r=(col,x,y,w=1,h=1)=>{g.fillStyle=col;g.fillRect(x,y,w,h)}
 const wing=(k,off)=>{
   g.save();g.translate(k*5,1);g.scale(k,1)
   for(let i=0;i<8;i++){
    const y=round((i-1)*(beat-3)*.42)-2+off
    r(ink,i,y-1,1,max(2,7-round(i*.74)))
    r(low,i,y,1,max(1,5-round(i*.62)))
    if(i>1&&i<7)r(lit,i,y,1,i<5?2:1)
    if(i===5||i===6)r(bright,i,y)
   }
   g.restore()
 }
 wing(1,1);wing(-1,0)
 r(ink,-5,-5,10,12);r(ink,-6,-3,12,8);r(ink,-3,-7,6,3)
 r(low,-4,-4,8,10);r(lit,-3,-5,6,9);r(bright,-2,-4,5,7)
 r('#4a436f',-4,-2,10,6);r('#191736',-3,-2,8,5);r('#322659',-3,-2,7)
 for(const u of [-1,3]){
   if((t+7)%39===0||['complete','failed','cancelled'].includes(activity)){r(lit,u-1,0,3);r(bright,u,-1)}
   else {r(lit,u,0,1,2);r(bright,u,-1,1,2)}
 }
 r('#fd88ae',-3,2);r('#fd88ae',5,2)
 for(let k of [-1,1]){r(ink,4*k-1,-7,3,4);r(lit,4*k,-6,1,3);r(bright,4*k,-6)}
 r(ink,-1,-10,3,5);r('#faab37',-1,-9,3,3);r('#fff693',0,-10,1,5)
 r('#ffe276',-4,4,9);r('#cc663c',-2,5,5);r(bright,0,4)
 r(ink,-2,7,5);r(ink,-1,8,3);r(lit,-1,6,3);r(bright,0,7)
 g.restore()
}
function spark(g,col,x,y,size=1){
 g.fillStyle=col
 x=round(x);y=round(y);g.fillRect(x-size,y,size*2+1,1);g.fillRect(x,y-size,1,size*2+1)
}
export function mountFamiliar(zone,{motion=true,visit}={}){
 const canvas=document.createElement('canvas');canvas.className='familiarFX';canvas.setAttribute('aria-hidden','true')
 zone.parentNode.insertBefore(canvas,zone.nextSibling)
 const g=canvas.getContext('2d')
 const query=matchMedia('(prefers-reduced-motion: reduce)')
 let enabled=motion,alive=true,visible=true,state='idle',ix=0,t=0,focus=-1,last=-1,hand=[],start=0,x,y,dir=1,frame,bits=[],targets=[],tag='',mouse=-1,delay=0,w=0,h=0,unit=2
 const animated=()=>enabled&&!document.hidden&&!query.matches&&visible&&alive
 function measure(){
  if(!alive)return
  const oldW=w,oldH=h
  w=zone.offsetWidth;h=zone.offsetHeight;unit=w<430?1.5:w<640?1.85:2.35
  if(oldW!==w||oldH!==h){x=y=undefined;bits=[]}
  Object.assign(canvas.style,{width:(w+24)+'px',height:(h+44)+'px',left:zone.offsetLeft-12+'px',top:zone.offsetTop-26+'px'})
  canvas.width=round((w+24)/unit);canvas.height=round((h+44)/unit);g.imageSmoothingEnabled=false
  // Animation transforms must not cause feedback into target coordinates.
  targets=hand.map(el=>{
   let a=el,b=el.offsetWidth/2+12,c=26
   for(;a&&a!==zone;a=a.offsetParent){b+=a.offsetLeft;c+=a.offsetTop}
   return {x:b/unit,y:c/unit,width:el.offsetWidth/unit,height:el.offsetHeight/unit,g:['seo','blog','ads'].find(n=>el.classList.contains(n))||'seo'}
  })
  if(!animated())rest()
 }
 // Keep the courier visible when animation is disabled or the viewport changes.
 function rest(){
  g.clearRect(0,0,canvas.width,canvas.height)
  const q=targets[focus]||targets[ix]||targets[0]
  if(!q)return
  x=q.x;y=max(12,q.y-4)
  sprite(g,0,x,y,q.g,dir,state)
 }
 function scatter(u,amount,burst=false){
  if(!u)return
  for(let j=0;j<amount;j++){
   const a=j*2.4+t*.07,d=burst?2.8:1.5
   bits.push({x:u.x+(burst?cos(a)*u.width*.4:0),y:u.y+u.height*(burst?.42:.05),vx:cos(a)*d,vy:sin(a)*1.8-(burst?2:1),life:16+j%17,ttl:16+j%17,color:palette[u.g][j%3],gold:burst&&j%3===0})
  }
 }
 function step(){
  if(!animated())return
  t++
  g.clearRect(0,0,canvas.width,canvas.height)
  if(!targets.length)return
  const was=focus
  if(state==='idle'){
   if(mouse>=0)focus=mouse
   else if(tag==='free'&&t>delay&&t-start>=71&&!document.querySelector('dialog[open]')&&document.activeElement!==$('wish')){
     focus=(focus+1)%hand.length;start=t
     visit?.(hand[focus]?.dataset.spell)
   }
  }else if(state==='planning')focus=Math.floor(t/10)%hand.length
  else focus=min(ix,hand.length-1)
  if(focus<0||!targets[focus])focus=0
  const q=targets[focus],now=hand[focus]
  if(was!==focus||last!==focus){
    for(const el of hand)el.classList.remove('watched')
    if(state==='idle'&&tag==='free')now.classList.add('watched')
    if(state==='idle'||state==='planning')scatter(q,6)
    last=focus
  }
  const [low,lit,bright]=palette[q.g]
  const compact=w<640
  const orbit=state==='complete'?3:state==='casting'?2:1.4
  const gx=q.x+sin(t*.09)*min(5,q.width*.2)
  const lift=compact?(state==='casting'?5:4):(state==='casting'?-1:5)
  const targetY=max(12,q.y-lift+sin(t*.26)*orbit)
  if(x==null||x>canvas.width){x=gx;y=targetY}
  const diff=gx-x
  if(Math.abs(diff)>2)dir=diff>0?1:-1
  x+=diff*(state==='planning'?.24:.19);y+=(targetY-y)*.24
  if(t%3===0||Math.abs(diff)>4)bits.push({x:x-3*dir,y:y+4,vx:sin(t*4)*.67,vy:.42,life:13,ttl:13,color:lit})
  if(state==='casting'){
   for(let k=0;k<6;k++){
    const a=PI*2*k/6+t*.15
    const x=q.x+cos(a)*q.width*.56,y=q.y+q.height*.43+sin(a)*q.height*.565
    spark(g,k%2?lit:bright,x,y,Number(k===2||k===5))
   }
  }
  for(const b of bits){
   g.globalAlpha=min(1,b.life/9)
   if(b.gold){
    const dx=round(b.x),dy=round(b.y),width=round(1+Math.abs(sin(b.life*.35))*3)
    g.fillStyle='#ba6b3b';g.fillRect(dx,dy,width,5);g.fillStyle='#ffda64';g.fillRect(dx,dy,width,4);g.fillStyle='#fff7a5';g.fillRect(dx,dy,1,3)
   }else spark(g,b.color,b.x,b.y,Number(b.life%7===4))
   b.x+=b.vx;b.y+=b.vy;b.vy+=b.gold?.17:.063;b.life--
  }
  bits=bits.filter(b=>b.life>0)
  g.globalAlpha=1
  const light=g.createRadialGradient(x,y,0,x,y,15)
  light.addColorStop(0,lit+'8f');light.addColorStop(1,low+'00')
  g.fillStyle=light;g.fillRect(x-15,y-15,30,30)
  // Preserve the same wings, eyes and crest on compact, two-row hands.
  sprite(g,t,x,y,q.g,dir,state)
  if(state==='complete'){
   const dx=round(x+14*dir),dy=round(y-6+sin(t*.19)*2)
   g.fillStyle='#ff749e'
   g.fillRect(dx-3,dy-2,2,1);g.fillRect(dx,dy-2,2,1)
   g.fillRect(dx-3,dy-1,5,2);g.fillRect(dx-2,dy+1,3,1);g.fillRect(dx-1,dy+2,1,1)
   g.fillStyle='#fff2c7';g.fillRect(dx-2,dy-1,1,1)
  }
 }
 function loop(){
  clearTimeout(frame)
  if(animated())frame=setTimeout(()=>{step();loop()},1000/18)
 }
 const enter=e=>{
  const next=hand.indexOf(e.target.closest('.held'))
  if(next<0)return
  mouse=next;delay=t+73
 }
 const leave=()=>{mouse=-1;delay=t+45}
 const visibility=()=>{loop()}
 const ro=new ResizeObserver(measure);ro.observe(zone)
 const io=new IntersectionObserver(a=>{visible=!!a.at(-1).isIntersecting;loop()});io.observe(zone)
 zone.addEventListener('pointerover',enter);zone.addEventListener('pointerleave',leave)
 document.addEventListener('visibilitychange',visibility);query.addEventListener('change',visibility)
 return {
  update(next){
   const prev=state,oldIndex=ix
   state=next.state;tag=next.kind;ix=max(0,next.ix??0)
   hand=Array.from(zone.querySelectorAll('.held'));mouse=-1;last=-1;focus=ix;start=t
   measure()
   if(animated()){
    if(state==='complete'&&prev!=='complete')for(const target of targets)scatter(target,16,true)
    if(state==='casting'&&(prev!=='casting'||oldIndex!==ix))scatter(targets[ix],16)
    step()
   }
   loop()
  },
  motion(v){enabled=v;loop()},
  destroy(){
   alive=false;clearTimeout(frame);ro.disconnect();io.disconnect();canvas.remove()
   document.removeEventListener('visibilitychange',visibility);query.removeEventListener('change',visibility)
   zone.removeEventListener('pointerover',enter);zone.removeEventListener('pointerleave',leave)
  }
 }
}
