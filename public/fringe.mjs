// The world extends past the stage. Intentionally low-res: denser foliage is
// baked once on resize, then just mist, insects and a few lanterns are redrawn.
const {sin,cos,round,floor,max,min,PI}=Math
const TAU=PI*2
function canvasName(id=''){
 const c=document.createElement('canvas')
 if(id)c.id=id
 c.setAttribute('aria-hidden','true')
 return c
}
function ink(c){
 const g=c.getContext('2d')
 g.imageSmoothingEnabled=false
 const r=(col,x,y,w=1,h=1)=>{g.fillStyle=col;g.fillRect(round(x),round(y),round(w),round(h))}
 const line=(col,x,y,a,b)=>{
  const n=max(1,Math.abs(round(a-x)),Math.abs(round(b-y)))
  for(let i=0;i<=n;i++)r(col,x+(a-x)*i/n,y+(b-y)*i/n)
 }
 const shine=(x,y,d,hex,alpha)=>{
  const gr=g.createRadialGradient(x,y,0,x,y,d)
  gr.addColorStop(0,hex);gr.addColorStop(1,hex+'00')
  const prev=g.globalAlpha;g.globalAlpha=alpha*prev;g.fillStyle=gr
  g.fillRect(round(x-d),round(y-d),d*2,d*2);g.globalAlpha=prev
 }
 return {g,r,line,shine}
}
const seedling=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
function landscape(c,w,h){
 c.width=w;c.height=h
 const {g,r,line,shine}=ink(c),rand=seedling(314159)
 const glaze=g.createLinearGradient(0,0,0,h)
 for(const [p,col] of [[0,'#090e21'],[.32,'#121734'],[.72,'#262850'],[.83,'#29416a'],[1,'#101b36']])glaze.addColorStop(p,col)
 g.fillStyle=glaze;g.fillRect(0,0,w,h)
 for(let i=0;i<w*h/260;i++){
  const x=rand()*w,y=rand()*h*.86
  g.globalAlpha=.2+rand()*.62
  r(i%4?'#7f94dc':'#e1d3d8',x,y)
  if(i%21===0){shine(x,y,4,'#9db5ff',.42);r('#b6c9ff',x,y-1,1,3);r('#b6c9ff',x-1,y,3,1)}
 }
 g.globalAlpha=1
 for(let k=0;k<3;k++){
  for(let x=0;x<w;x++){
   const y=h*(.67+k*.08+.064*sin(x*.024+k*2.4)+.037*sin(x*.067+k*.25))+(rand()-.5)*3
   r(['#242749','#1d2442','#131d34'][k],x,y,1,h-y)
  }
 }
 function pine(x,y,height,colors){
  const [dark,lit]=colors
  r(dark,x-1,y-height,2,height)
  for(let k=0;k<9;k++){
   const u=k/8
   const top=y-height+height*u*.68
   const span=round(height*(.045+.165*u)),drop=round(height*(.11+.13*u))
   for(let a=0;a<=drop;a++){
    const size=round(span*(a/drop)**1.65)
    for(const side of [-1,1]){
      const end=x+side*size
      r(dark,min(x,end),top+a,size+1,2+rand()*3)
      if(side===1&&rand()<.87)r(lit,end,top+a,1+round(rand()*2),1+round(rand()))
    }
   }
  }
 }
 for(let side=0;side<2;side++){
  g.save()
  if(side){g.translate(w,0);g.scale(-1,1)}
  for(let k=0;k<3;k++){
   for(let x=rand()*4;x<w*.58;x+=4+rand()*12){
    const high=(1-min(1,x/(w*.4)))**2
    const ht=(.075+rand()*.13+high*(.22+rand()*.26))*(1-k*.15)*h
    pine(x,h*(.88+k*.07),ht,[['#1a2545','#293860'],['#101730','#243056'],['#090f22','#1b2849']][k])
   }
  }
  // A cut silhouette over the sky. Never place a canopy in front of text.
  const dark='#080e21',deep='#111a38',edge='#233456'
  for(let j=0;j<4;j++){
   let x=-5
   const y=h*(.18+j*.116)
   for(let k=0;k<32;k++){
    const yy=y-k*.45+sin(k*.2+j)*3
    r(dark,x,yy,3,4-k*.07)
    if(k%3===1){
     line(dark,x,yy,x+4,yy-6);line(deep,x,yy,x+4,yy+3)
     for(let i=0;i<12;i++){
      const sy=yy+(rand()-.67)*13
      r(i%3?dark:deep,x+rand()*8,sy,1+rand()*4,1+rand()*3)
      if(i%5===0)r(edge,x+5,sy,2)
     }
    }
    x++
   }
  }
  g.restore()
 }
}
function mistSheet(index){
 const c=canvasName(),w=[173,213,137][index],h=42
 c.width=w;c.height=h
 const g=c.getContext('2d'),data=g.createImageData(w,h),seed=index*2.34
 const palette=[[92,115,174],[83,145,177],[116,118,188]][index]
 for(let x=0;x<w;x++){
  const u=TAU*x/w
  const swell=5*sin(u*2+seed)+2.8*sin(u*3+seed)+2.4*cos(u*5)+1.45*sin(u*9+.4)
  for(let y=0;y<h;y++){
   const warp=sin(y*.43+u*5)*1.1+.57*cos(u*12+y*.4)
   const level=y-17-swell-warp
   const rim=Math.exp(-Math.pow((level-1)/1.7,2))
   const body=Math.exp(-Math.pow((level-5)/6.5,2))
   const a=(.25*rim+.58*body)*(.72+.16*sin(y*.3+u*5)+.12*cos(u*7-y*.41))
   const i=4*(x+y*w)
   for(let j=0;j<3;j++)data.data[i+j]=min(255,palette[j]+round((body*.34+rim*.58)*9)*11)
   data.data[i+3]=round(a*17)*15
  }
 }
 g.putImageData(data,0,0);return c
}
export function atmosphere(motion){
 const scene=canvasName('outerWorld'),mist=canvasName('lowMist'),base=canvasName(),sheets=[0,1,2].map(mistSheet)
 document.body.prepend(scene);document.body.append(mist)
 const media=matchMedia('(prefers-reduced-motion: reduce)')
 let width,height,floorH,p,b,t=0,timer,raf,dx=0,tx=0
 const lamps=()=>width>380?[[11,.34],[width-14,.48]]:[]
 function paint(){
  const {g,r,line,shine}=p
  dx+=(tx-dx)*.08
  g.clearRect(0,0,width,height);g.drawImage(base,round(dx)-3,0)
  for(const [x,y] of lamps()){
   const cy=round(y*height)+round(sin(t*.108+y)*1.5),xx=x+round(1.2*sin(t*.091+y*2))
   line('#715574',x,cy-32,xx,cy-4)
   r('#291c3d',xx-4,cy-5,9,10);r('#cf8059',xx-4,cy-5,9);r('#c68454',xx-3,cy+4,7)
   r('#ffae54',xx-2,cy-3,5,6);r('#fff396',xx-1,cy-2,3,4)
   r('#64334b',xx,cy+5,1,4);r('#faae67',xx,cy+8,1,2)
   shine(xx,cy,19+sin(t*.25),'#ff8853',.32+.05*sin(t*.33))
  }
  for(let i=0;i<38;i++){
   const d=i%2?-1:1
   const x=(d<0?width:0)+d*(9+(i*29)%60+sin(i*17+t/27)*6)
   const y=(i*41+height-(t*(.1+(i%7)*.04))%height)%height
   const a=sin(i*3+t*.069)*.45+.55
   shine(x,y,4,'#68fced',.43*a);g.globalAlpha=a;r(i%3?'#9cfde4':'#ffd685',x,y);g.globalAlpha=1
  }
  const bg=b.g
  bg.clearRect(0,0,width,floorH)
  for(let k=0;k<3;k++){
   const s=sheets[k],offset=round(s.width*((t/15/[17,11,7][k])%1))
   bg.globalAlpha=[.49,.39,.52][k]
   const y=floorH-[40,32,24][k]+round(2*sin(t*.043+k))
   for(let i=-s.width+(k===1?-offset:offset);i<width;i+=s.width)bg.drawImage(s,i,y)
  }
  bg.globalAlpha=1
  // The lower corners hold the densest banks. Leave the command line clear.
  bg.globalCompositeOperation='destination-in'
  const depth=bg.createLinearGradient(0,0,width,0)
  for(const [q,a] of [[0,.95],[.08,.76],[.19,.30],[.5,.185],[.81,.3],[.92,.76],[1,.95]])depth.addColorStop(q,'rgba(0,0,0,'+a+')')
  bg.fillStyle=depth;bg.fillRect(0,0,width,floorH)
  bg.globalCompositeOperation='source-over'
  for(let side=0;side<2;side++){
   bg.save();if(side){bg.translate(width,0);bg.scale(-1,1)}
   const span=min(88,width*.2)
   for(let i=0;i<span;i++){
    const h=round(1+(.8+.28*cos(i*1.76)+.32*sin(i*3.1+side*5))*(1-i/span)**2*14)
    b.r('#0a1125',i,floorH-h,1,h);b.r('#20244a',i,floorH-h,1,1)
    if(i%4===1&&i<span*.72){
     const ty=floorH-h-2-(i%5)
     b.line('#213c52',i,floorH-h,i+1+sin(t*.052+side),ty)
     b.r(i%3?'#4a728b':'#ac85bf',i,ty,2)
    }
   }
   for(let i=0;i<15;i++){
    const u=((i*41+t*.71)%92)/92
    const x=round((i*23)%span+4*sin(i+t*.08)),y=floorH-3-round(u*(20+13*(i%3)))
    const a=sin(u*PI)*.83
    b.shine(x,y,4,i%2?'#86eadb':'#ffbd7c',a*.5)
    bg.globalAlpha=a;b.r(i%2?'#b5fff8':'#ffdf93',x,y,1,1+(i%3===0));bg.globalAlpha=1
   }
   bg.restore()
  }
 }
 function resize(){
  const scale=innerWidth<=700?2:3
  width=Math.ceil(innerWidth/scale);height=Math.ceil(innerHeight/scale)
  floorH=48;scene.width=mist.width=width;scene.height=height;mist.height=floorH
  landscape(base,width+6,height);p=ink(scene);b=ink(mist);paint()
 }
 function loop(){
  clearTimeout(timer)
  if(!motion||media.matches||document.hidden)return
  timer=setTimeout(()=>{t++;paint();loop()},1000/15)
 }
 const pointer=e=>{tx=(e.clientX/innerWidth-.5)*5}
 const resizeSoon=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(resize)}
 resize();loop()
 window.addEventListener('resize',resizeSoon);document.addEventListener('pointermove',pointer,{passive:true})
 document.addEventListener('visibilitychange',loop);media.addEventListener('change',loop)
 return {setMotion(next){motion=next;loop()}}
}
