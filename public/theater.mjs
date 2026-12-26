import {nightSky,forestWind,floorMist,dust} from './weather.mjs'
// The old observatory. All geometry is drawn on a fixed integer grid.
// Paint the landscape once. Animated cels, geometry and particle effects share
// a clock so a hand, a spell's origin, and its impact stay synchronized.
import {painter, pine, rng, sprite, surface} from './world.mjs'
import {getRelic} from './relics.mjs'
import {cardTile} from './art.mjs'

const W=480, H=104, fps=16, actorX=196, cardX=295
const guilds=['seo','blog','ads']
const phases=['idle','planning','casting','complete','failed','cancelled']
const ink='#100f27', pale='#fffbd2', gold='#ffce68', bronze='#a85641'
const palettes=[
 ['#143352','#156482','#21b5ae','#6cffdf','#e0fff3'],
 ['#362055','#67378b','#a368db','#e8adff','#fff1fe'],
 ['#5e243b','#a54031','#f27733','#ffb94b','#fff6b0']
]
const {sin,cos,PI,round:r,floor,abs,min,max}=Math, tau=2*PI
const clamp=x=>max(0,min(1,x))
function ramp(t,a,b){const n=clamp((t-a)/(b-a));return n*n*(3-2*n)}
function stroke(p,c,...xy){
 for(let i=2;i<xy.length;i+=2)p.line(c,r(xy[i-2]),r(xy[i-1]),r(xy[i]),r(xy[i+1]))
}
function arc(p,c,x,y,a,b,start=0,end=tau){
 let x0,y0
 const n=Math.ceil(abs(end-start)*max(a,b)*1.13)
 for(let i=0;i<=n;i++){
  const u=start+(end-start)*i/n,px=r(x+a*cos(u)),py=r(y+b*sin(u))
  if(i>0&&(abs(px-x0)>1||abs(py-y0)>1))p.line(c,x0,y0,px,py)
  else p.rect(c,px,py)
  x0=px;y0=py
 }
}
function lozenge(p,x,y,w,h,c){
 p.poly(c,x,y-h,x+w,y,x,y+h+1,x-w,y)
}
function starburst(p,x,y,radius,c){
 const {rect:R}=p
 R(c,x-radius,y,radius*2+1)
 R(c,x,y-radius,1,radius*2+1)
 if(radius>2)R(c,x-1,y-1,3,3)
 R(pale,x,y)
}

function heavens(){
 const c=surface(W,H),p=painter(c),{rect:R,oval:O,haze:G,g}=p,rand=rng(8591)
 const sky=g.createLinearGradient(0,0,0,84)
 for(const [t,col] of [[0,'#0b1437'],[.23,'#222c67'],[.46,'#575193'],[.7,'#b375a2'],[1,'#ffc990']])sky.addColorStop(t,col)
 R(sky,0,0,W,H)
 for(let x=0;x<W;x++){
  const y=r(12+10*sin(x*.032+3.4)+3*sin(x*.076)), h=13+r(7*cos(x/18)+rand()*3)
  const v=.33*(.65+.25*sin(x/10)+rand()*.20)
  for(let j=0;j<h;j++){
   g.globalAlpha=v*(1-j/h)**1.33
   R(x<240?'#43dba5':'#66ceff',x,y-j)
  }
 }
 for(let i=0;i<338;i++){
  const x=r(rand()*W),y=r(rand()*52)
  g.globalAlpha=rand()*.72
  R(['#a5ceff','#ffe7b0','#fffcf4'][i%3],x,y)
 }
 g.globalAlpha=1
 // A thin blue rim and a cutout form a clean, hard-edged crescent.
 const x=371,y=17
 G('#7cd8ff',x,y,34,.42)
 O('#9ff3ff23',x,y,16)
 for(let i=-11;i<=11;i++)for(let j=-11;j<=11;j++){
  const rad=i*i+j*j
  if(rad<=125&&(i-4)**2+(j+4)**2>=91)R(rad>102?'#a2e5fa':(j>6?'#e0f9ff':'#fff8d4'),x+i,y+j)
 }
 for(const [a,b] of [[87,17],[157,12],[269,25],[302,7],[378,11],[222,9],[358,35]])p.star('#bce8ff',a,b,1)
 return c
}

function landscape(){
 const c=surface(W,H),p=painter(c),{g,rect:R,line:L,poly:P,oval:O,haze:G}=p,rand=rng(7142)
 for(const [x,y,w] of [[12,31,44],[50,45,46],[117,33,58],[153,44,48],[201,36,55],[264,42,49],[341,40,54],[388,34,48],[448,38,52]]){
  P('#56588d',x-w,76,x-w*.5,y+19,x-12,y+12,x-9,y+11,x,y,x+11,y+9,x+15,y+9,x+23,y+17,x+w,76)
  P('#45457d',x,y,x+12,y+10,x+16,y+10,x+25,y+18,x+w,76,x+3,76,x-1,y+9)
  P('#a188b8',x,y,x+8,y+7,x+5,y+6,x+4,y+8,x,y+3,x-6,y+9,x-8,y+8)
  L('#867cad',x-11,y+12,x-22,y+18)
 }
 G('#da82b3',146,56,26,.31);G('#8ce6fc',378,51,40,.36)
 for(let i=0;i<3;i++){
  const col=['#444578','#2f3466','#202748'][i],highlight=['#505083','#393e6e','#26315a'][i]
  for(let x=0;x<W;x++){
   const y=floor(57+i*9+sin(x*.04+i*5)*5+4*cos(x*.071)+rand()*3)
   R(col,x,y,1,95-y)
   if(x%4===0)pine(p,x,y+1,4+floor(rand()*(4+i*6)),col,highlight,x*132+1)
  }
 }
 // Levitation is implied by the sharp rock tips and a thin fall of mist.
 function highKeep(x,y,s){
  g.save();g.translate(x,y);g.scale(s,1)
  P('#313366',-15,0,17,0,14,5,9,7,6,14,3,11,1,20,-4,14,-6,8,-11,7)
  P('#635687',-14,1,1,1,-6,5,-8,5,-5,11,-10,7)
  R('#8276a6',-14,0,28)
  for(const u of [-9,-5,3,9]){
   const h=u===3?16:6+floor(rand()*5)
   R('#333567',u,-h,5,h)
   R('#735f97',u,-h,2,h)
   R('#ffb892',u+1,-h+2,1,2)
   P('#222c5b',u-1,-h,u+2,-h-(u===3?8:4),u+6,-h)
   L('#9ca4cc',u,-h-1,u+2,-h-(u===3?8:4))
  }
  R('#414875',-13,-3,26,3)
  R('#9085aa',-13,-3,26)
  P('#363c67',-11,11,-8,12,-8,16,-10,14)
  P('#454679',9,10,14,9,10,14)
  for(let j=0;j<24;j++){
   g.globalAlpha=.72*(1-j/24)
   R('#98dbfe',10,2+j,2);R('#c6ecff',10,2+j)
  }
  g.restore()
 }
 highKeep(78,39,1);highKeep(397,46,-1)
 for(const [x,h] of [[4,86],[17,75],[23,42],[33,69],[51,44],[61,56],[70,32],[88,35],[102,26],[157,25],[179,33],[233,26],[305,33],[326,31],[354,26],[386,29],[404,44],[423,39],[432,60],[452,37],[456,78],[469,60],[475,100]]){
  pine(p,x,86,h,'#131d3a','#263558',x*746)
 }
 for(let i=0;i<85;i++){
  const x=rand()*480,y=75+rand()*9
  O('#23365a',r(x),r(y),4,2)
  R('#34506a',x,y-1,3)
 }
 return c
}

function masonry(){
 const c=surface(W,H),p=painter(c),{g,rect:R,line:L,poly:P,oval:O}=p,rand=rng(13563)
 // Carved breaks and vines are repeated with different lengths on each side.
 function vine(x,y,h){
  let a=x
  for(let i=0;i<h;i+=2){
   const b=a;a=x+r(1.45*sin(i*.39+x))
   L('#203248',b,y+i-2,a,y+i)
   R('#20515b',a,y+i,2,2)
   if(rand()>.36){
    const d=(i%4===0)?1:-1
    R('#295963',a+d*2-1,y+i,3,2)
    R('#49857b',a+d*2-1,y+i,2)
    R('#71b98f',a+d*3,y+i)
   }
  }
 }
 function monument(x,y,w,h){
  R('#10142d',x-w-2,y,2*w+4,h)
  R('#252842',x-w,y,2*w,h)
  R('#4b496b',x+w-3,y,3,h)
  R('#74749b',x+w-2,y,1,h)
  R('#373958',x-w+2,y,2,h)
  R('#141a36',x-2,y+6,4,h-10)
  R('#555980',x-3,y+6,1,h-10)
  for(let i=8;i<h-4;i+=12){
   R('#171932',x-w,y+i,2*w)
   R('#525172',x-w+4,y+i+1,2*w-7)
   R('#1f223c',x-w+3,y+i-1,3)
  }
  for(const [v,a] of [[y,2],[y+3,1],[y+h-7,2],[y+h-4,4]]){
   R('#0f142b',x-w-a-1,v-1,2*w+2*a+2,5)
   R('#343450',x-w-a,v,2*w+2*a,3)
   R('#696689',x-w-a,v,2*w+2*a)
   R('#9886a7',x+w-4,v,a+3)
  }
  const yy=y+floor(h*.48)
  lozenge(p,x,yy,5,8,'#181934')
  lozenge(p,x,yy,3,5,'#427791')
  lozenge(p,x,yy,2,4,'#63dddf')
  R('#effff9',x,yy-3,1,3)
  vine(x-w,y+1,18+r(rand()*19))
  vine(x-w+3,y+2,5+r(rand()*7))
 }
 for(let i=0;i<2;i++){
  g.save()
  if(i){g.translate(W,0);g.scale(-1,1)}
  monument(32,6,9,81)
  monument(86,i?57:54,6,i?26:29)
  R('#10162f',0,0,50,9)
  R('#282947',0,0,47,6)
  R('#4b4c73',0,5,48)
  for(const x of [2,6,13,19,24,43,47])vine(x,6,4+r(rand()*20))
  // Suspended chain connecting the outer column and hanging light.
  R('#181630',41,17,20,3);R('#81738c',42,17,20)
  stroke(p,'#16142c',41,29,52,19,57,19)
  L('#5b506f',42,26,50,19)
  R('#ffc36a',57,16,2,2)
  for(let j=20;j<34;j+=3){
   R('#171733',56,j,3,3);R('#ad7052',57,j,1,2)
  }
  for(let x=0;x<110;x+=2){
   const y=79+r(4*sin(.1*x)+2*rand())
   O('#15344a',x,y,5,4)
   R('#31576a',x,y-3,3)
   if(rand()>.5){L('#3e746e',x,y,x+1,y-5);R('#74a689',x+2,y-5)}
  }
  g.restore()
 }
 R('#100f27',0,82,W,22)
 for(let row=0;row<3;row++){
  const y=85+row*7
  for(let x=-r(rand()*14);x<W;){
   const w=10+floor(rand()*15)
   R(['#353454','#25253f','#1e2039'][row],x+1,y,w-2,6)
   R(['#676686','#43405e','#343455'][row],x+1,y,w-2)
   R('#24233f',x+1,y+5,w-3)
   R('#48435f',x+3,y+3,4)
   R('#726389',x+1,y+1,1)
   x+=w
  }
 }
 for(let x=0;x<480;x++){
  R('#484768',x,81,1,4);R('#8480a1',x,82)
  if(x<98||x>381){
   const h=1+floor(rand()*4)
   R('#1c414a',x,79,1,h+3)
   R('#397067',x,79,1,h)
   R('#71a681',x,79+floor(rand()*2))
   if(rand()<.09)vine(x,82,r(rand()*19))
  }
 }
 // Small companion plinths frame a central stone dais.
 for(const x of [126,350]){
  O('#161732',x,85,29,4)
  R('#2f2e51',x-27,81,55,5)
  O('#585476',x,81,27,4)
  O('#9792b3',x,81,25,3)
  O('#302d53',x,81,23,3)
  O('#44446a',x,81,20,2)
  R('#8e82a3',x-18,85,36)
  lozenge(p,x,87,3,3,'#bb8956')
  lozenge(p,x,87,1,1,'#ffcd5f')
 }
 for(let i=2;i>=0;i--){
  const x=238,y=88+i*4,w=77+i*5
  R('#11122b',x-w,y,2*w,6)
  R('#373351',x-w+2,y,2*w-4,4)
  R('#7d7697',x-w+3,y,2*w-6)
  for(let j=0;j<9;j++)R('#1a1933',x-w+3+floor(j*(2*w-7)/8),y,1,4)
 }
 O('#695f81',238,88,77,7)
 O('#453e63',238,87,75,6)
 O('#353451',238,87,70,5)
 for(const x of [161,175,304,317]){
  lozenge(p,x,93,5,5,'#14122b')
  lozenge(p,x,93,4,4,'#835074')
  lozenge(p,x,93,2,2,'#ffc364')
 }
 for(let i=0;i<2;i++){
  g.save()
  if(i){g.translate(W,0);g.scale(-1,1)}
  for(let j=0;j<110;j++){
   const x=floor(rand()*107),y=96+r(3*rand()+6*sin(x*.07))
   O('#10152e',x,y,5,3)
   R('#213452',x,y-3,4)
   L('#335770',x,y-2,x+3,y-5)
   if(j%7===2)R('#72c5cf',x+3,y-5)
   R('#10152e',x,y,4,10)
  }
  g.restore()
 }
 return c
}


function atmosphere(p,t){
 const {g,rect:R,oval:O,haze:G,line:L}=p
 for(let i=0;i<26;i++){
  const x=27+(i*67)%436,y=3+i*23%36
  const a=(t+23*i)%74
  if(a<14)starburst(p,x,y,a<8?1:2,i%2?'#c9dbff':'#a4ecff')
 }
 const meteor=t%162
 if(meteor<17){
  const x=168-meteor*4,y=meteor*2
  L('#8297dd',x+19,y-9,x+6,y-3);L('#a9e7ff',x+6,y-3,x,y)
  G('#cef4ff',x,y,4,.6);R(pale,x,y,2)
 }
 for(let i=0;i<8;i++){
  const x=26+i*73+r(sin(t/117+i)*31),y=36+r(7*cos(i*9))
  g.globalAlpha=.49
  O('#6664ac',x,y,13,2);O('#6664ac',x+5,y-1,6,2)
  R('#bc88bd',x-11,y+2,22);R('#ce98c6',x+13,y+1,5)
  g.globalAlpha=1
 }
}
function lights(p,t){
 const {g,rect:R,oval:O,haze:G,poly:P}=p
 for(let i=0;i<2;i++){
  const x=i?422:57,y=40+r(sin(t*.18+i*3))
  const flicker=sin(t*.71+i)+sin(t*.24)
  G('#ff8751',x,y,20+flicker,.55)
  O(ink,x,y,6,7)
  R('#9d4a33',x-4,y-4,9,10);R('#ff9e45',x-3,y-4,7,9)
  O('#ffef8e',x,y,2,4);R('#fffece',x-1,y-3,2,5)
  P('#231a32',x-7,y-3,x-2,y-8,x+2,y-8,x+7,y-3)
  R('#fec364',x-5,y-4,11);R('#c56737',x-4,y+5,9)
  R('#ffe691',x-3,y+5,6);R('#f18546',x-1,y+7,2,2)
  G('#ffb044',x,y,9+flicker,.44)
  const a=i?394:86
  G('#69dbfc',a,53+3*i,12,.5)
  lozenge(p,a,48+3*i+r(sin(t*.16+i)*2),3,5,'#4acded')
  R('#f1fffc',a-1,46+3*i+r(sin(t*.16+i)*2),1,4)
 }
 for(let i=0;i<37;i++){
  const x=5+(i*113)%466+r(4*cos(t*.05+i)),y=47+(i*73)%42+r(4*sin(t*.09+i))
  const n=(t+i*23)%60
  if(n<25){
   const color=i%3?'#ffe496':'#81ffda'
   g.globalAlpha=sin(n/25*PI)
   G(color,x,y,4,.4)
   R(color,x,y)
   g.globalAlpha=1
  }
 }
}
function sigil(p,x,y,t,pal,level){
 const {haze:G,oval:O,rect:R,g}=p
 const [base,dark,mid,light,white]=pal
 G(mid,x,y-12,44,.16+level*.34)
 O(base,x,y,39,6)
 arc(p,mid,x,y,38,6);arc(p,light,x,y,34,5)
 arc(p,mid,x,y,27,4)
 for(let i=0;i<12;i++){
  const a=i*tau/12+t*.032
  const xx=x+cos(a)*35,yy=y+sin(a)*6
  lozenge(p,r(xx),r(yy),2,1,i%3===1?white:light)
  if(i%3===0){
   G(light,xx,yy,6,.35+level*.35)
   arc(p,white,x,y,38,6,a+.1,a+.49)
  }
 }
 for(let i=0;i<17;i++){
  const u=(t+i*7)%34/34,v=i*7.7+t*.05
  g.globalAlpha=(.43+.55*level)*sin(PI*u)
  R(i%2?light:white,x+cos(v)*(32-9*u),y+sin(v)*6-u*(16+43*level),1,1+floor(level*3))
 }
 g.globalAlpha=1
}
function cardBack(p,x,y,w,h,pal){
 const {rect:R}=p,[base,dark,mid,light,white]=pal
 R(ink,x-w-1,y-h-1,w*2+3,h*2+3)
 R(bronze,x-w,y-h,w*2+1,h*2+1)
 R(gold,x-w,y-h,w*2+1,h*2)
 if(w<2)return
 R(base,x-w+1,y-h+1,w*2-1,h*2-2)
 if(w<4)return
 R(mid,x-w+2,y-h+2,w*2-3,h*2-4)
 R(dark,x-w+3,y-h+3,w*2-5,h*2-6)
 for(const i of [-1,1])for(const j of [-1,1]){
  R(pale,x+i*(w-1)-1,y+j*(h-1),3)
  R(gold,x+i*(w-1),y+j*(h-1)-1,1,3)
 }
}
function cards(p,x,y,t,who,state,age,power,icon){
 const {g,rect:R,poly:P,oval:O,haze:G}=p
 const success=state==='complete',failure=state==='failed',stopped=state==='cancelled',thinking=state==='planning'
 const pal=failure?['#331a3c','#762a49','#fb6378','#ffa285','#fff5c2']:stopped?['#1a2139','#354061','#69758e','#acbad4','#e9efff']:success?['#573550','#843e4d','#ee8849',gold,pale]:palettes[who]
 const [base,dark,mid,light,white]=pal
 if(!success){
  O('#16182d',x,87,16,2)
  arc(p,mid,x,87,15,2)
  G(mid,x,79,16,.32)
 }
 G(light,x,y,33+power*9,.26+power*.4)
 // Rotating rune wheel. The active effect and the card are separate layers.
 for(let i=0;i<8;i++){
  const u=t*.028+i*tau/8
  arc(p,i%2?mid:light,x,y,23,23,u,u+.38)
  if(i%2===0)arc(p,light,x,y,26,26,u+.28,u+.47)
  const xx=r(x+26*cos(u)),yy=r(y+26*sin(u))
  if(i%2===1)lozenge(p,xx,yy,2,2,white)
  else lozenge(p,xx,yy,1,1,light)
 }
 if(thinking){
  const hand=Array.from({length:3},(_,i)=>({i,a:t*.099+tau*i/3}))
  hand.sort((a,b)=>sin(a.a)-sin(b.a))
  for(const {i,a} of hand){
   const u=r(x+cos(a)*19),v=r(y+sin(a)*8)
   cardBack(p,u,v,7,11,palettes[i])
   lozenge(p,u,v,4,6,palettes[i][3]);lozenge(p,u,v,2,4,palettes[i][0])
   R(pale,u-1,v-1,3,3)
  }
  starburst(p,x,y-21,3,gold)
  return
 }
 const flip=state==='casting'?max(0,1-age/7):0
 const w=max(1,r(13*abs(cos(flip*PI/2))))
 cardBack(p,x,y,w,18,pal)
 if(w<10)return
 R(base,x-9,y-13,19,26)
 R(dark,x-8,y-12,17,24)
 if(success){
  // Geometric cup, handles, gem, stem and a little black marble base.
  for(const i of [-1,1]){
   arc(p,bronze,x+i*5,y-4,4,5);arc(p,gold,x+i*5,y-4,3,4)
  }
  P('#dc732e',x-6,y-8,x+7,y-8,x+5,y,x+1,y+4,x-1,y+4,x-5,y)
  P('#ffcb4b',x-5,y-8,x+3,y-8,x+2,y+1,x,y+3,x-4,y)
  R(gold,x-7,y-9,15,2);R(pale,x-6,y-9,9);R('#fffec9',x-4,y-6,2,4)
  R(gold,x-1,y+3,3,4);R('#f69736',x-4,y+6,9,2);R(pale,x-3,y+6,6)
  R(ink,x-6,y+8,13,3);R(gold,x-5,y+8,11)
  lozenge(p,x+1,y-3,2,3,'#ff6138');R('#fff6bf',x+1,y-4)
  starburst(p,x+6,y-9,2+floor(abs(sin(t*.24))*3),pale)
 }else if(failure){
  lozenge(p,x,y,8,11,'#e95c6e')
  lozenge(p,x,y,6,8,'#7f2941')
  R('#fffdee',x-1,y-5,3,7);R('#fffdee',x-1,y+3,3,2)
 }else if(stopped){
  O(base,x,y,8,8);R(white,x-4,y-4,3,9);R(white,x+2,y-4,3,9)
 }else{
  G(mid,x,y,15,.8)
  if(icon.width===80)g.drawImage(icon,18,2,44,48,x-10,y-12,22,24)
  else g.drawImage(icon,x-10,y-10,21,21)
 }
 R(light,x-5,y-14,11);R(light,x-5,y+13,11)
 lozenge(p,x,y-15,2,2,gold);lozenge(p,x,y+14,2,2,gold)
 if(!failure&&!stopped){
  const v=(t+7)%62
  if(v<29){
   g.globalAlpha=.26
   for(let i=-8;i<=8;i++){
    const yy=min(11,v-20+floor(i*.5))
    if(yy>-13)R('#fffbe9',x+i,y+yy,1,2)
   }
   g.globalAlpha=1
  }
 }
}
function makeHead(index,blink){
 const c=sprite(index,0,blink,0),g=c.getContext('2d')
 g.clearRect(0,30,54,22)
 if(index===0){
  g.clearRect(40,0,14,15)
  g.clearRect(43,0,11,52)
  g.clearRect(39,20,15,32)
 }
 if(index===2)g.clearRect(37,28,17,2)
 return c
}
function thick(p,c,x,y,u,v,w){
 const n=max(1,abs(u-x),abs(v-y))
 for(let i=0;i<=n;i++)p.oval(c,r(x+(u-x)*i/n),r(y+(v-y)*i/n),w,w)
}
function staff(p,x,y,a,power,t){
 const {line:L,oval:O,poly:P,rect:R,haze:G}=p
 const u=x+r(cos(a)*29),v=y+r(sin(a)*29),bx=x-r(cos(a)*11),by=y-r(sin(a)*11)
 thick(p,ink,bx,by,u,v,2)
 thick(p,'#b66b3c',bx,by,u,v,1)
 L('#ffcf6c',bx-1,by,u-1,v)
 O('#65334d',bx,by,2);R(gold,bx-1,by-1,3,2)
 G('#50ffdf',u,v,10+power*11,.33+power*.28)
 const edge=(j,k)=>[u+r(cos(a)*j-sin(a)*k),v+r(sin(a)*j+cos(a)*k)]
 for(let i of [-1,1]){
  stroke(p,ink,...edge(-8,0),...edge(-4,6*i),...edge(1,7*i))
  stroke(p,'#f9893f',...edge(-7,0),...edge(-4,5*i),...edge(1,7*i))
  stroke(p,gold,...edge(-6,0),...edge(-3,5*i),...edge(1,6*i))
  const [sx,sy]=edge(1,6*i)
  R(pale,sx,sy)
 }
 P('#107f93',...edge(8,0),...edge(0,5),...edge(-5,0),...edge(0,-5))
 P('#55ffe2',...edge(7,0),...edge(0,4),...edge(-4,0),...edge(0,-4))
 P('#dafff6',...edge(6,0),...edge(0,3),...edge(-3,0))
 L('#fff',u-1,v,u+1,v)
 if(power>.5)starburst(p,u,v,2+floor(2*cos(t*.4)**2),pale)
 return [u,v]
}
function horn(p,x,y,a,power){
 const {poly:P,rect:R,haze:G}=p
 const edge=(j,k)=>[x+r(cos(a)*j-sin(a)*k),y+r(sin(a)*j+cos(a)*k)]
 const [u,v]=edge(30,0)
 G('#ffbc46',u,v,11+power*8,.42)
 for(let [color,j,w,b] of [[ink,29,13,4],['#be4a27',28,11,3],[gold,27,9,2]]){
  P(color,...edge(0,-b),...edge(11,-b),...edge(j,-w),...edge(j,w+1),...edge(11,b),...edge(0,b))
 }
 P('#fc7829',...edge(12,0),...edge(25,1),...edge(27,9),...edge(11,3))
 P('#ffefa7',...edge(9,-2),...edge(28,-10),...edge(26,-7),...edge(9,-1))
 for(const [j,c] of [[1,'#ffdb70'],[4,'#923144'],[5,'#ffd258'],[10,'#8c3940'],[12,'#ffc957']])thick(p,c,...edge(j,-3),...edge(j,3),1)
 for(const [j,w,col] of [[6,13,ink],[5,12,gold],[4,10,'#b13d29'],[3,8,'#732837']])P(col,...edge(28,-w),...edge(28+j,-w+5),...edge(28+j,w-4),...edge(28,w),...edge(28-j,w-4),...edge(28-j,-w+5))
 stroke(p,pale,...edge(24,-6),...edge(27,-11),...edge(30,-10))
 thick(p,'#fa8036',...edge(30,-3),...edge(30,4),1)
 R('#ffe080',u,v-1,2,3)
 return [u+3,v]
}
function tome(p,x,y,power,t){
 const {g,poly:P,rect:R,haze:G,line:L}=p
 G('#e984ff',x,y,23,.39+power*.37)
 for(let d of [-1,1]){
  g.save();g.translate(x,y);g.scale(d,1)
  P(ink,0,-4,7,-8,17,-7,14,8,7,8,0,11)
  P('#7f3760',0,-4,7,-7,16,-6,13,7,6,7,0,10)
  P('#e99761',0,-4,7,-7,16,-6,13,5,6,6,0,9)
  P('#ffe7ac',0,-3,7,-6,15,-6,12,4,6,4,0,7)
  P('#fff8d6',0,-3,7,-6,15,-6,12,-4,5,-3)
  R('#a16360',4,-1,5);R('#b48165',7,-3,6);R('#ab6770',5,2,6)
  g.restore()
 }
 L('#a93c54',x,y-3,x,y+8)
 const turn=sin(t*.4)
 if(power>.1)P(pale,x,y-3,x+r(turn*12),y-9,x+r(turn*11),y,x,y+6)
 R('#e95457',x+6,y+1,3,10);R('#ff9f75',x+6,y+2,1,8)
 return [x+6,y-7]
}


// The face cels are shared with camp. Limbs, cloak and props are animated
// separately, using the same contact points for elbows and particles.
function actor(p,heads,t,who,state,age,charge,cast){
 const {g,rect:R,oval:O,poly:P,haze:G}=p,[dark,shade,base,glow,shine]=palettes[who]
 const win=state==='complete',lost=['failed','cancelled'].includes(state)
 const w=win&&age<21?abs(sin(age*.3))*6:0
 const jump=state==='casting'&&age<10?5*sin(age*PI/10):0
 const sway=r(sin(t*.19)*2)
 const x=actorX+r(cast*5-charge*3),y=87-r(2*cast+w+jump)
 const hy=y-25+r(sin(t*.25))+r(2*charge)-r(3*cast)+(lost?4:0)
 const skin='#ffcf94',blush='#eb8d68'
 O('#15112c',actorX,87,19,2)
 G(base,x,hy-5,32,.18+charge*.28)
 for(const d of [-1,1]){
  R(ink,x+6*d-5,y-12,11,13);R('#6b3b44',x+6*d-4,y-11,9,10)
  R('#c07245',x+6*d-4,y-4,9,2);R(gold,x+6*d-3,y-7,6,2)
 }
 const trail=sway-r(5*cast)
 P(ink,x-11,hy,x+11,hy,x+21,y-6,x+9,y-4,x-10,y-4,x-22+trail,y-6)
 P(dark,x-10,hy,x+10,hy,x+19,y-7,x+9,y-5,x-9,y-5,x-20+trail,y-7)
 P(shade,x-10,hy,x+10,hy,x+13,y-8,x-15+trail,y-7)
 P(base,x-8,hy,x+8,hy,x+10,y-8,x-11,y-8)
 R(glow,x,hy+1,2,y-hy-9)
 R('#652641',x-11,y-16,23,4);R(gold,x-1,y-16,5,4);R(bronze,x,y-15,3,2)
 R(gold,x-13,y-9,27);R(pale,x-7,y-9,6)
 const arm=(d,hx,yy)=>{
  const u=x+8*d,v=hy+4
  thick(p,ink,u,v,hx,yy,6);thick(p,shade,u,v,hx,yy,5)
  thick(p,base,u,v-2,hx,yy-2,3)
  R(glow,hx-3,yy-4,6,2)
  O(bronze,hx,yy,4,4);R(gold,hx-4,yy-2,8,4)
 }
 const book=who===1
 const ax=book?x-10:x-17-r(5*cast),ay=hy+11-r(charge*6+cast*12)
 const bx=x+(who===0?22:16)+r(cast*4),by=hy+8-r(charge*11+cast*6)
 arm(-1,ax,ay);arm(1,bx,by)
 if(who===2){
  P('#6f3a94',x-10,hy-2,x-23,hy-5,x-31+trail,hy+sway,x-26+trail,hy+sway+1,x-31+trail,hy+sway+6,x-17,hy+3,x-10,hy+5)
  stroke(p,'#eb8ada',x-10,hy-1,x-22,hy-4,x-30+trail,hy+sway)
 }
 R(dark,x-10,hy-1,21,4);R(glow,x-8,hy-1,17,2)
 lozenge(p,x,hy+3,4,4,gold);lozenge(p,x,hy+3,2,2,shine)
 const shut=age%62<2&&age>5||lost&&(t%63)<20||charge>.85&&cast<.23
 g.drawImage(heads[who][Number(shut)],0,0,54,30,x-36+r(cast*2),hy-41,75,42)
 const hand=(u,v)=>{O(ink,u,v,4,4);O(blush,u,v,3,3);R(skin,u-2,v-2,5,4);R('#fff1bd',u-2,v-2,3)}
 let tip
 if(who===0){
  tip=staff(p,bx,by,-1.29+sin(t*.17)*.085-.23*charge+.68*cast,charge+cast,t)
  hand(bx,by)
 }else if(book){
  const k=x+6+r(6*cast),j=hy+12-r(8*charge+6*cast)
  tip=tome(p,k,j,charge+cast,t)
  hand(k-14,j+3);hand(k+14,j+3)
 }else{
  const heave=clamp(charge+cast+.17*sin(t*.16))
  const k=x+2+r((1-heave)*4),j=hy-3+r((1-heave)*13)
  tip=horn(p,k,j,.17-.56*heave,heave)
  hand(k+12,j+4-r(heave*5))
 }
 if(!book)hand(ax,ay)
 return tip
}
function magic(p,t,tip,target,who,charge,cast,f){
 const [x,y]=tip,[u,v]=target,[dark,shade,base,glow,shine]=palettes[who],{g,rect:R,haze:G,oval:O,poly:P}=p
 const power=clamp(charge+cast)
 if(power<.03)return
 G(glow,x,y,10+power*7,power*.36)
 for(let i=0;i<14;i++){
  const a=i*13.73+t*.21,n=1-((t+5*i)%18/18),xx=r(x+n*19*cos(a)),yy=r(y+n*19*sin(a))
  g.globalAlpha=power
  if(i%4===1)starburst(p,xx,yy,n<.6?2:1,glow)
  else R(shine,xx,yy)
 }
 g.globalAlpha=1
 if(!cast)return
 const maxReach=ramp(f,16,23),tail=ramp(f,36,42),len=u-x-8
 if(who===0){
  // Two twisting bands of current braid around a narrow white core.
  for(let i=2;i>=0;i--){
   let prev;const core=[]
   for(let d=r(tail*len);d<=r(len*maxReach);d++){
    const q=d/len,qy=r(y+(v-y)*q-sin(q*PI)*7+sin(q*PI)*sin(d*.21+i*2.09-t*.72)*(i?5:1.4))
    if(prev)stroke(p,i===1?'#19c7c8':glow,...prev,x+d,qy)
    if(!i){O('#48ffc9',x+d,qy,2);core.push([x+d,qy])}
    prev=[x+d,qy]
   }
   for(const [u,v] of core)R(shine,u,v-1,1,2)
  }
 }else if(who===1){
  for(let i=0;i<5;i++){
   const q=((t*1.4+i*5)%25)/25
   if(q>maxReach||q<tail)continue
   const xx=r(x+q*len),yy=r(y+(v-y)*q-sin(PI*q)*17+3*cos(i*4+t*.4)),b=r(3*cos(t*.62+i))
   G(glow,xx,yy,9,.5)
   if(i%2===0){
    P('#efacff',xx-4,yy-2+b,xx+5,yy-4+b,xx+4,yy+4-b,xx-4,yy+5-b)
    P('#fff4cf',xx-3,yy-3+b,xx+5,yy-5+b,xx+3,yy+3-b,xx-4,yy+4-b)
    R('#9271bb',xx-2,yy-1,4);R('#a765ce',xx-2,yy+1,3)
   }else{
    P(glow,xx-5,yy+4,xx-3,yy-3,xx+2,yy-5,xx+7,yy-6,xx+3,yy,xx+1,yy-1,xx+1,yy+1)
    stroke(p,pale,xx-6,yy+5,xx+4,yy-4)
   }
   starburst(p,xx-3,yy+8,1,shine)
  }
 }else{
  const angle=Math.atan2(v-y,len),d=Math.hypot(len,v-y)
  for(let i=0;i<6;i++){
   const q=(t*2+6*i)%36/36
   if(q>maxReach||q<tail||q<.03)continue
   arc(p,'#f97b2b',x,y,d*q,d*q,angle-.52,angle+.52)
   arc(p,i%2?glow:shine,x,y,d*q+1,d*q+1,angle-.49,angle+.49)
  }
  for(let i=0;i<3;i++){
   const q=(t*1.2+i*7)%21/21
   if(q>maxReach||q<tail)continue
   const xx=r(x+len*q),yy=r(y+(v-y)*q+(i%2?13:-10)+3*sin(t*.27+i))
   R(glow,xx,yy-6,2,7);R(glow,xx,yy-6,5,2);O(shine,xx-1,yy,2,1)
  }
 }
 if(f>20){
  const n=(f-21)%13
  G(glow,u,v,28,.28*cast)
  if(n<6)arc(p,shine,u,v,6+n*4,6+n*4,-2.55,-.61)
  for(let i=0;i<10;i++){
   const a=i*2*PI/10+t*.064,d=15+(n+i*3)%13
   const xx=r(u+cos(a)*d),yy=r(v+sin(a)*d)
   if(i%2)starburst(p,xx,yy,2,shine)
   else stroke(p,glow,xx,yy,xx+cos(a)*4,yy+sin(a)*4)
  }
 }
}


// A tiny winged warden grips the skill card. Its pose follows the same
// charge and impact envelope as the beam, pages and horn.
function warden(p,x,y,t,age,impact,pal){
 const {g,rect:R,oval:O,poly:P,haze:G}=p
 const rise=ramp(age,1,7),f=age%51
 if(rise<.08)return
 const shake=impact>.55?r(sin(t*2.03)*2):0
 const jolt=impact*ramp(f,21,24)*(1-ramp(f,24,32))
 const xx=x+r(3*impact)+shake,yy=y-23+r(7*(1-rise)+sin(t*.42)*1.3-jolt*4)
 const flap=r(5*sin(t*.55)+jolt*3),squint=impact>.37
 const purple=squint?'#a54d8e':'#5a469b',violet=squint?'#f481aa':'#a679df',deep='#2a204d'
 g.save()
 g.globalAlpha=rise
 G(impact>.4?pal[3]:'#c96deb',xx,yy,20,.32+impact*.25)
 g.translate(xx,yy)
 for(const side of [-1,1]){
  g.save();g.scale(side,1)
  // Hinged upper arm, membrane and three fingers.
  P(ink,5,1,12,-2,17,-5-flap,24,-6-flap,28,-2-flap,24,-2-flap,21,1-flap,22,5-flap,18,4-flap,14,8,12,4,7,6)
  P(purple,7,1,14,-2,18,-4-flap,24,-5-flap,20,-1-flap,20,3-flap,17,2-flap,14,6,12,2,8,4)
  stroke(p,violet,10,0,17,-4-flap,23,-5-flap)
  stroke(p,deep,12,1,16,-1,20,-3-flap)
  P(ink,5,-4,12,-9,11,-3,8,0)
  P('#aa62b2',6,-4,11,-7,9,-3,7,-1)
  R('#f6b8e7',10,-7)
  g.restore()
 }
 O(ink,0,0,10,7)
 O(purple,0,-1,9,6)
 O(deep,0,1,9,5)
 O('#181534',0,1,8,4)
 R(violet,-5,-5,9);R('#fdbef8',-3,-5,3)
 for(const i of [-1,1]){
  const u=i*4
  if(squint){
   stroke(p,pale,u-i,-1,u+i,1,u-i,3)
  }else{
   G('#fd5e73',u,1,5,.64)
   R('#ff4650',u-1,0,3,3)
   R('#ffd071',u,0,2,2)
   R(pale,u,0)
   stroke(p,purple,u+i*2,-2,u-i*2,0)
  }
  R(ink,i*8-3,5,6,4);R(violet,i*8-2,5,4,3)
  R(pale,i*8-2,7);R(pale,i*8,7)
 }
 if(!squint){R(pale,-2,4);R(pale,2,4)}
 else R('#ffb3aa',-1,4,3)
 const crownY=-7-r(impact*2)
 P(ink,-5,crownY+2,-7,crownY-5,-3,crownY-3,0,crownY-6,3,crownY-3,7,crownY-5,5,crownY+2)
 P('#ee8d32',-4,crownY+1,-6,crownY-4,-2,crownY-1,0,crownY-5,2,crownY-1,6,crownY-4,4,crownY+1)
 R(gold,-4,crownY-1,9,2);R(pale,-3,crownY-1,3)
 lozenge(p,0,crownY-1,1,1,'#fb4567')
 if(squint){
  for(let i=0;i<4;i++){
   const angle=t*.31+i*PI/2
   starburst(p,r(15*cos(angle)),r(-8+4*sin(angle)),1+i%2,gold)
  }
 }
 g.restore()
}

// Keep the reward presentation tied to an actual complete state. The lid
// opens on a brass hinge, then gems fall in short parabolic arcs.
function treasure(p,x,t,age){
 const {g,rect:R,oval:O,poly:P,haze:G}=p
 const open=ramp(age,6,12)
 const shake=age<7?r(1.4*sin(age*2)):0
 const y=84-r(4*sin(PI*min(1,age/8)))
 const rim=y-13,lid=rim-r(9*open)
 x+=shake
 O('#110f27',x,86,22,3)
 G('#ffae35',x,rim,32,.34+.28*open)
 g.save();g.translate(x,0)
 if(open>.01){
  for(let i=0;i<6;i++){
   const k=(i-2.5)*10
   g.globalAlpha=open*(.19+.075*cos(t*.29+i))
   P('#ffe467',-2,rim,k-4,30+r(4*sin(i+t*.2)),k+5,30+r(4*sin(i+t*.2)),2,rim)
  }
  g.globalAlpha=1
 }
 // Red wood, amber bands and a deep violet velvet lining.
 R(ink,-16,lid-3,33,rim-lid+7)
 R(ink,-13,lid-6,27,4)
 R('#a44a29',-15,lid-3,31,rim-lid+6)
 R('#df8035',-13,lid-5,27,6)
 R(gold,-12,lid-5,25)
 R('#ffdf7d',-15,lid-2,31)
 R('#873048',-13,lid,27,rim-lid+1)
 if(open>.28){
  R('#441c3e',-11,lid+1,23,max(1,rim-lid-2))
  R('#762746',-9,lid+1,19,2)
 }
 for(let d of [-1,1]){
  const u=d*12
  R('#f19428',u-1,lid-4,3,rim-lid+5)
  R('#ffe88b',u-1,lid-3,1,rim-lid+3)
 }
 if(open>.1){
  G('#ffe549',0,rim-3,20,open*.63)
  for(let i=0;i<12;i++){
   const u=-11+2*i,v=rim-1-r(open*(2+abs(5-i)%3))
   O('#dc7526',u,v,2,2);R(i%4===2?'#5effef':'#ffeb75',u-1,v-1,3,2);R(pale,u-1,v-1)
  }
 }
 R(ink,-17,rim,35,14)
 R('#a13a29',-15,rim+1,31,11)
 R('#e37228',-14,rim+2,29,5)
 R('#f79434',-14,rim+2,23,2)
 R('#7d342c',-14,rim+7,29)
 R(gold,-16,rim+1,33,2);R('#fff5b6',-14,rim+1,13)
 R('#aa5522',-14,rim+11,29);R(gold,-14,rim+10,29)
 for(const d of [-1,1]){
  const u=d*12
  R('#833f2c',u-2,rim+2,5,10);R('#f5af34',u-1,rim+2,3,10)
  R('#fff4a3',u-1,rim+2,1,8);R('#b35b28',u,rim+5)
 }
 lozenge(p,0,rim+5,6,6,ink)
 lozenge(p,0,rim+5,5,5,gold)
 lozenge(p,0,rim+5,3,4,'#0b9eab')
 R('#7ffff0',-1,rim+3,2,3);R('#fefedb',-1,rim+3)
 if(open>.75){
  for(let i=0;i<18;i++){
   const u=(age-8-i%6)/25
   if(u<0||u>1)continue
   const a=(1+i%5)*4+16
   const xx=r((i%2?1:-1)*(7+u*a)),yy=r(rim-3-(76+(i*19%70))*u*(1-u)+13*u)
   g.globalAlpha=clamp((1-u)*5)
   if(i%3===1){
    lozenge(p,xx,yy,2,3,['#16dcc8','#ff8372','#fabeff'][i%5%3]);R(pale,xx,yy-1)
   }else{
    const w=max(1,r(2.4*abs(sin(t*.4+i))))
    O('#b75a30',xx,yy,w,3);O(gold,xx,yy-1,w,2);R(pale,xx-1,yy-2,2)
   }
  }
  g.globalAlpha=1
  for(let i=0;i<8;i++){
   const u=(t+9*i)%45/45
   const xx=r((i%2?-1:1)*(9+i+u*7)),yy=r(rim-1-u*30)
   g.globalAlpha=sin(u*PI)
   starburst(p,xx,yy,i%2?1:2,gold)
  }
 }
 g.restore()
}

function fracture(p,x,y,age){
 const {poly:P,g,haze:G}=p
 G('#f44567',x,y,28,max(0,1-age/10)*.7)
 for(const d of [-1,1]){
  stroke(p,'#ff8b9b',x+d*13,y-10,x+d*9,y-7,x+d*12,y-4,x+d*6,y+2)
  stroke(p,'#da536d',x+d*5,y+18,x+d*8,y+14,x+d*6,y+11,x+d*9,y+7)
 }
 for(let i=0;i<22;i++){
  const u=(age-i%5)/20
  if(u<0||u>1)continue
  const dx=(i%2?1:-1),v=13+u*(12+i%7*2)
  const xx=r(x+dx*v),yy=r(y+i%6*5-15-19*u+65*u*u)
  g.globalAlpha=1-u
  P(i%2?'#ffa878':'#ff678a',xx,yy,xx+2,yy-2,xx+dx*4,yy+4)
 }
 g.globalAlpha=1
}


export function mountTheater(canvas,{group='seo',state='idle',motion=true,castKey,skillId}={}){
 canvas.width=W;canvas.height=H
 const original=canvas.style.imageRendering
 canvas.style.imageRendering='pixelated'
 const p=painter(canvas),{g,rect:R,haze:G}=p
 const sky=heavens(),mountains=landscape(),stage=masonry()
 const icons=guilds.map(getRelic),heads=guilds.map((_,i)=>[makeHead(i,false),makeHead(i,true)])
 const friends=new Map()
 const pref=window.matchMedia('(prefers-reduced-motion: reduce)')
 let t=0,age=0,who=max(0,guilds.indexOf(group)),visible=true,alive=true,timer=null
 function paint(){
  const quiet=!motion||pref.matches
  const f=quiet?28:age%51
  const casting=state==='casting'
  const charge=casting?ramp(f,4,15)*(1-ramp(f,16,22)):state==='planning'?.28+.25*sin(t*.2):0
  const cast=casting?ramp(f,15,20)*(1-ramp(f,39,43)):0
  const impact=casting?ramp(f,20,24)*(1-ramp(f,37,44)):0
  const energy=clamp(charge+cast)
  const pal=palettes[who]
  g.drawImage(sky,0,0)
  nightSky(p,t/fps,false)
  atmosphere(p,t)
  g.drawImage(mountains,0,0)
  g.drawImage(stage,0,0)
  lights(p,t)
  forestWind(p,t/fps,false)
  floorMist(p,t/fps,85,"behind")
  const co=[0,1,2].filter(i=>i!==who)
  for(let j=0;j<2;j++){
   const i=co[j],x=j?350:126,y=81,n=t+i*9,h=n%28<14?0:1,blink=n%61<3,sw=r(sin(n*.2))
   const key=[i,h,blink,sw].join('/')
   if(!friends.has(key))friends.set(key,sprite(i,h,blink,sw))
   G(palettes[i][2],x,y-17,25,.22)
   arc(p,palettes[i][2],x,y,20,2)
   const lift=state==='complete'?r(4*max(0,sin(n*.35))):state==='planning'?r(2*sin(n*.24)):0
   g.save();g.translate(x,y-lift);if(j)g.scale(-1,1)
   g.drawImage(friends.get(key),-22,-39,45,44)
   g.restore()
   if(n%43<19)starburst(p,x+(j?-14:14),y-31-floor(n%43*.61),1+Number(n%43<9),palettes[i][3])
  }
  const frameAge=quiet?26:age
  const prizeLift=state==='complete'?r(13*ramp(frameAge,0,9)):0
  const target=[cardX+(impact>.6?r(sin(t*2)*1.4):0),46+r(2*sin(t*.163))-r(impact*3)-prizeLift]
  const id=typeof skillId==='string'&&skillId.split('-')[0]===guilds[who]?skillId:null
  const art=id?cardTile(id,guilds[who]):icons[who]
  if(state==='complete')treasure(p,cardX,t,frameAge)
  cards(p,...target,t,who,state,frameAge,impact,art)
  if(casting)warden(p,...target,t,frameAge,impact,pal)
  if(state==='failed')fracture(p,...target,frameAge)
  sigil(p,actorX,87,t,pal,energy)
  const tip=actor(p,heads,t,who,state,quiet?26:age,charge,cast)
  if(casting&&!quiet) dust(p,actorX,87,(f-10)/10,pal[3])
  if(casting&&age<9&&!quiet){
   G(pal[3],actorX,62,43,.7*(1-age/9))
   for(let i=0;i<12;i++){
    const xx=actorX-30+(i*17)%60
    R(pal[4],xx,85-age*7-i%6,1,3+i%6)
   }
  }
  if(casting||state==='planning')magic(p,t,tip,target,who,charge,cast,f)
  if(state==='complete'){
   for(let i=0;i<36;i++){
    const u=(t+i*7)%52,x=100+i*73%267+r(sin(u*.17+i)*6),y=4+u*1.65
    if(x>actorX-23&&x<actorX+22&&y>26)continue
    if(i%5===0)starburst(p,x,y,1+Number(u%9<5),gold)
    else R([gold,pal[3],'#ff9082',pale][i%4],x,y,1+Number(u%6>2),2)
   }
  }
  floorMist(p,t/fps,85,"front")
 }
 const moving=()=>alive&&visible&&motion&&!pref.matches&&!document.hidden
 function loop(){
  timer=null
  if(!moving())return
  t++;age++;paint()
  timer=window.setTimeout(loop,1000/fps)
 }
 function sync(){
  if(timer!==null)window.clearTimeout(timer)
  timer=null
  if(moving())timer=window.setTimeout(loop,1000/fps)
 }
 const change=()=>{if(alive)paint();sync()}
 pref.addEventListener('change',change)
 document.addEventListener('visibilitychange',sync)
 const observer=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(items=>{
  visible=items.at(-1).isIntersecting;sync()
 })
 observer?.observe(canvas)
 paint();sync()
 return {
  update(next={}){
   if(!alive)return
   const i=guilds.indexOf(next.group)
   const replay=Object.hasOwn(next,'castKey')&&next.castKey!==castKey
   const moved=i>=0&&who!==i,transition=phases.includes(next.state)&&next.state!==state
   const pause=next.motion!=null&&Boolean(next.motion)!==motion
   const changed=Object.hasOwn(next,'skillId')&&next.skillId!==skillId
   if(changed)skillId=next.skillId
   else if(moved)skillId=undefined
   if(replay)castKey=next.castKey
   if(moved)who=i
   if(transition)state=next.state
   if(pause)motion=Boolean(next.motion)
   if(replay||moved||transition)age=0
   // A manual pause must keep the exact frame. State changes while paused
   // still swap in a readable keyframe for the new card.
   if(replay||moved||transition||changed)paint()
   if(pause)sync()
  },
  destroy(){
   alive=false;sync();observer?.disconnect()
   pref.removeEventListener('change',change)
   document.removeEventListener('visibilitychange',sync)
   canvas.style.imageRendering=original
   friends.clear()
  }
 }
}
