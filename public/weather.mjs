// Atmospheric layers for both 480-pixel stages. The host canvas owns the clock,
// pause controls, visibility and cleanup. This module never starts a timer.
const {sin,cos,PI,round,floor,min,max,abs,exp}=Math,tau=PI*2
const width=480
const clamp=x=>min(1,max(0,x))
const mod=(n,k)=>((n%k)+k)%k
const weatherSheets=[
 // drift period, tile width, direction, ground offset, density, shadow, rim
 [14,248, 1,-7,.6,[75,93,167],[168,211,255]],
 [ 9,208,-1, 1,.59,[77,117,166],[175,238,249]],
 [ 6,181, 1,11,.8,[80,86,159],[192,213,255]]
]
const parchment=new Map()

// Each mist bank is a continuous S of rolling lobes, scored with ribbons
// that fold back on themselves. Periodic coordinates keep the edges seamless.
function bank(layer){
 if(parchment.has(layer))return parchment.get(layer)
 const [,w,,,density,shade,shine]=weatherSheets[layer]
 const c=document.createElement('canvas')
 c.width=w;c.height=36
 const g=c.getContext('2d'),image=g.createImageData(w,c.height)
 const plumes=[
  [[.08,24,7],[.155,11,7],[.25,13,4],[.5,22,5],[.594,12,4],[.685,26,8],[.89,17,4]],
  [[.04,10,4],[.17,19,4],[.267,12,6],[.34,8,3],[.57,27,6],[.66,13,9],[.745,12,4],[.86,15,3]],
  [[.1,14,5],[.208,11,7],[.29,10,4],[.45,25,5],[.56,9,5],[.78,16,8],[.88,21,5]]
 ][layer]
 for(let x=0;x<w;x++){
  const u=x*tau/w,phi=layer*1.72
  const swell=sin(3*u+phi)*1.32+sin(5*u+phi)*.91+cos(7*u)*.4
  let shape=0
  for(const [center,span,height] of plumes){
   const dx=mod(x-center*w+w*.5,w)-w*.5
   if(abs(dx)<span*3)shape+=height*exp(-((dx/span)**2)*.96)
  }
  for(let y=0;y<36;y++){
   const j=(y*w+x)*4
   const warp=.62*sin(u*4+y*.32+phi)+.42*cos(u*8+phi-y*.38)
   const top=round(20+swell-shape*1.07+warp+cos(u*12+y*.42)*.9)
   const dist=y-top
   const ridge=exp(-(((dist-1)/2)**2))
   const core=exp(-(((dist-4)/5.6)**2))
   const bottom=clamp((33-y)*.18)
   const holes=clamp(.51+.23*sin(u*2+y*.23)+.19*cos(u*6-y*.35)+.2*sin(u*4+3.1+phi))
   const depth=clamp(.18+shape*.079)
   const shadeMix=clamp(.15+.47*ridge+.34*core+warp*.11)
   const a=density*bottom*depth*(core*.63+ridge*.37)*(.56+.48*holes)
   image.data[j]=shade[0]+(shine[0]-shade[0])*shadeMix
   image.data[j+1]=shade[1]+(shine[1]-shade[1])*shadeMix
   image.data[j+2]=shade[2]+(shine[2]-shade[2])*shadeMix
   image.data[j+3]=round(a*31)*8
  }
 }
 g.putImageData(image,0,0)
 parchment.set(layer,c)
 return c
}

// Spiral ribbons with drawn-out tails float just above the denser banks.
// Their edges use integer spans, keeping the curls legible on a narrow screen.
function eddy(p,x,y,dir,size,step,color,alpha){
 const {g,rect:R}=p,dx=dir*size
 g.save()
 const q=sin(step)*.79
 for(let i=0;i<41;i++){
  const f=i/40
  const ease=1-(1-f)**1.7
  const xx=round(x+dx*(-4.6+4.6*ease))
  const yy=round(y+size*(.9+sin(f*6+step)*.28)+q*2*f)
  const n=max(1,round(size*.49*sin(f*PI)))
  g.globalAlpha=alpha*(.05+.4*sin(PI*f))
  R(color,xx,yy,4,n)
 }
 for(let i=0;i<38;i++){
  const f=i/37,a=PI*.5-f*(tau*1.13+q*.5)
  const rad=size*(1-f*.76)
  const u=round(x+dir*rad*cos(a)*1.56),v=round(y+rad*sin(a)+q*(1-f)*2)
  const n=max(1,round(2.3-f*1.9))
  g.globalAlpha=alpha*(.4+.34*sin(f*PI))
  R(color,u,v,n+1,n)
 }
 g.restore()
}

function veil(p,sec,y,layer){
 const [period,w,dir,offset]=weatherSheets[layer]
 const phase=mod(sec,period)/period,theta=phase*tau
 const tile=bank(layer)
 const lift=round(1.5*sin(theta*2+layer)+.66*cos(theta*5))
 const shift=round(dir*phase*w)
 const x0=mod(shift,w)-w,level=y+offset
 const {g,rect:R}=p
 for(let x=x0;x<width;x+=w)g.drawImage(tile,x,level-17+lift)
 const c=['#c9ddff','#b9f8ff','#cbddff'][layer]
 const u=[.152,.642,.191][layer],radius=[3.7,4.15,4.5][layer]
 for(let x=x0-w;x<width+w;x+=w){
  const start=round(x+w*u+dir*3*cos(theta*3))
  const cy=level+lift-6+round(1.8*sin(theta*4))
  if(start>-40&&start<width+40)
   eddy(p,start,cy,dir,radius+.91*sin(theta*2),theta*2+layer,c,[.22,.28,.33][layer])
  for(let j=0;j<7;j++){
   const pos=round(x+mod(j*47+20+dir*8*sin(theta*2+j),w))
   const v=level+lift+round(sin(j*3.4+theta*2)*3)+j%5-6
   const h=round((4+4*(1+sin(theta+j)))+j%3*3)
   g.globalAlpha=.11+.09*sin(theta+j*9)
   R(c,pos,v,h)
   if(h>11)R(c,pos+dir*(h+1),v+1,4)
  }
 }
 g.globalAlpha=1
}

export function floorMist(p,seconds,ground,pass){
 if(pass==='behind')veil(p,seconds,ground,0)
 else if(pass==='front'){
  veil(p,seconds,ground,1)
  veil(p,seconds,ground,2)
 }
}

function moonBird(p,x,y,size,t){
 const {poly:P,rect:R}=p
 const beat=sin(t),h=round(size*(.86*beat-.24))
 const color='#11172f'
 P(color,x,y+1,x-size,y+h,x-size*.34,y+h*.24-1,x,y,x+size*.46,y+h*.3-1,x+size,y+h)
 R(color,x-1,y,3)
 R('#303963',x,y+1)
}
function shower(p,seconds,x,y){
 const {g,line:L,rect:R,haze:G}=p
 for(let i=0;i<4;i++){
  const age=mod(seconds+2.2,13.4)-i*.26
  if(age<0||age>1.25)continue
  const xx=round(x-i*30-age*(82+7*i)),yy=round(y-22+age*36-3*i)
  g.globalAlpha=sin(PI*age/1.25)
  L('#688acd',xx+27,yy-10,xx+8,yy-3);L('#beefff',xx+8,yy-3,xx,yy)
  G('#96dbff',xx,yy,6,.67);R('#fffce1',xx,yy,2)
  for(let n=0;n<4;n++)R('#c5e7ff',xx+n*8+4,yy-3*n-2+(n%2?2:-1))
  g.globalAlpha=1
 }
}

// The aurora travels through the sky, with an occasional flock silhouetted
// against the moon. Draw this pass before mountain ridges and stonework.
export function nightSky(p,seconds,camp){
 const {g,rect:R}=p
 const moonY=camp?25:17,moonX=camp?367:371
 const t=seconds
 g.save()
 for(let x=camp?135:0;x<width;x+=2){
  const y=round(10+7*sin(x*.027+t*.39)+5*sin(x*.043-t*.61)+2*sin(x*.095+t*1.18))
  const power=.52+.21*cos(x*.066+t*.68)+.13*sin(x*.134+t*1.13)
  const opacity=power*min(1,abs(x-moonX)/26)
  const color=x<264?'#6ef8cb':'#6eecf6'
  for(let j=0;j<5;j++){
   g.globalAlpha=opacity*(5-j)*.039
   R(color,x,y-3*j,2,3)
  }
 }
 g.globalAlpha=1
 shower(p,t,moonX-16,moonY)
 const lap=mod(t+2.4,17.8)
 if(lap<8.5){
  for(let i=0;i<6;i++){
   const x=round(479-lap*34+(i===0?0:floor((i+1)/2)*12))
   const y=round(moonY-2+3.3*sin(t*1.5+i*.32)+(i%2===1?-1:1)*(1+i*1.5)+5*cos(lap*.43))
   const v=clamp((8.5-lap)/2)
   g.globalAlpha=v*.95
   moonBird(p,x,y,i===0?5:3+i%2,t*10.2-i*2.2)
  }
 }
 g.restore()
}

// Several isolated petals follow a tumbling path. Firelight catches a brief
// golden edge on each rotation. The high canopy stays clear of character faces.
export function forestWind(p,t,camp){
 const {g,rect:R,line:L}=p
 g.save()
 for(let i=0;i<14;i++){
  const period=4.4+i%5*.8
  const f=mod(t/period+i*.384,1)
  const start=camp?155+i*59%310:7+i*163%461
  const x=round(start+f*59+9*cos(f*tau*2+i)+4*sin(i+t*1.6))
  const y=round((camp?36:22)+f*65+6*sin(f*tau*2.8+i))
  const side=cos(f*31+i)>0?1:-1
  const tint=i%4===0?'#ea9561':i%4===1?'#e0ac77':'#65bdaa'
  g.globalAlpha=.85*sin(f*PI)
  R(tint,x,y,2)
  R(tint,x+side+1,y-1,2)
  R('#ffda7e',x+1,y)
 }
 if(!camp){
  for(let i=0;i<2;i++)for(let j=0;j<4;j++){
   const side=i?-1:1,start=i?479:0
   const x0=start+side*[8,29,45,92][j],y0=j===3?58:6
   let px=x0,py=y0
   for(let k=1;k<=7;k++){
    const x=x0+round(k*.7*sin(t*2.3+j-i*1.4-k*.37)+.5*k*cos(t*.67))
    const y=y0+k*2
    L('#22535a',px,py,x,y)
    if(k%2){
     R('#417974',x-1,y,3,2)
     R('#78b085',x,y,2)
    }
    px=x;py=y
   }
  }
 }
 g.restore()
}

export function dust(p,x,y,f,color){
 if(f<0||f>1)return
 const {rect:R,oval:O,g}=p
 g.save()
 for(let i=0;i<14;i++){
  const dir=i%2?-1:1
  const u=round(x+dir*(5+f*(11+i*1.37)))
  const v=round(y-sin(PI*f)*(3+i%5)+i%4)
  g.globalAlpha=(1-f)*.61
  if(i%3===2)O(color,u,v,1+floor(3*f),1)
  else R(color,u,v,1+floor((1-f)*2))
 }
 g.restore()
}
