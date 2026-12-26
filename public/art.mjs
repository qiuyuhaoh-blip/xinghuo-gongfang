// The cards are drawn once on an integer grid. The cache only accepts known
// designs. Text, campaign material and file names never enter the art markup.
const W=80,H=56
const palettes={
 seo:['#163557','#176584','#209895','#43e1bb','#9effdc','#eefff0','#101a38','#174565','#237d89','#67b4a4','#214465','#142c4c','#101c38'],
 blog:['#34265e','#613692','#9a52d4','#c488fc','#f0bdff','#fff4fa','#181438','#412968','#794599','#dd83a4','#483466','#302354','#171636'],
 ads:['#692046','#ac3941','#f16031','#ff9940','#ffdb74','#fff9d3','#211836','#4d2546','#a14350','#fa8d55','#642e49','#3a2243','#1c1837']
}
const A='#6e3742',B='#b86235',G='#f7a53d',Y='#ffdb76',F='#fff6bb',U='#fffef5',INK='#0d102b',ribbon='#dc3555'
const decks={
 seo: {seo:'lens',audit:'shield',page:'scroll',technical:'gear',ecommerce:'chest',geo:'orb',content:'balance','content-brief':'paper',sxo:'target',cluster:'nodes',plan:'compass',sitemap:'map',schema:'schema',images:'frame',backlinks:'chain',google:'bars',drift:'hourglass','competitor-pages':'flags',programmatic:'tome',hreflang:'globe',local:'house',maps:'pin',agentic:'key',flow:'wand',shopify:'bag',firecrawl:'fire',unlighthouse:'beacon','image-gen':'camera',bing:'portal',ahrefs:'magnet',dataforseo:'potion',matomo:'eye',posthog:'tracks',profound:'prism',seranking:'trophy'},
 blog: {blog:'tome',write:'quill',rewrite:'wand',brief:'scroll',outline:'notebook',factcheck:'shield','seo-check':'lens',analyze:'balance',geo:'orb',schema:'nodes',strategy:'compass',calendar:'calendar',cluster:'shelf',audit:'eye',cannibalization:'chain',decay:'hourglass',discourse:'letter',brand:'crown',persona:'mask',style:'potion',taxonomy:'chest',repurpose:'prism',translate:'globe',localize:'pin',multilingual:'map','locale-audit':'beacon',google:'target',notebooklm:'lamp',flow:'key',image:'frame',audio:'music',chart:'bars'},
 ads: {ads:'horn',plan:'map',create:'wand',math:'coins',meta:'target',google:'lens',landing:'pin',audit:'shield',attribution:'balance','server-side-tracking':'nodes',budget:'bag',test:'potion',dna:'prism',creative:'eye',generate:'frame',photoshoot:'camera',competitor:'compass',launch:'fire',monitor:'beacon',optimize:'gear',report:'bars',setup:'chest',research:'scroll',validate:'trophy',youtube:'movie',tiktok:'music',linkedin:'letter',microsoft:'globe',apple:'orb',amazon:'house',pinterest:'quill',reddit:'mask',snapchat:'key',x:'chain'}
}
// Expansion cards still belong to the search mage. Each pack has its own
// sky, enamel, light and maker's mark, shared by the hand and the theater.
const expansionSuites={
 mk:{
  cards:['audit','ai','programmatic','schema','architecture','links','strategy','profile','alternatives','analytics','directory','tools'],
  colors:['#142c62','#204d9e','#347ecd','#66caff','#acecff','#edffff','#121932','#1a3263','#2d5795','#dea565','#2e477d','#172c56','#101631']
 },
 fc:{
  cards:['audit','search','scrape','intel','qa'],
  colors:['#58213f','#a52c38','#eb5430','#ff892e','#ffcb63','#fff6c7','#20132c','#4b1d38','#8b3542','#f17b3a','#682543','#391835','#1a132b']
 },
 sr:{
  cards:['domain','keywords','organic','backlinks','competitors','audit','position','traffic'],
  colors:['#282058','#4634a0','#7751db','#ad8aff','#e4c9ff','#fff7ff','#13143b','#282661','#523795','#c188f3','#413476','#242052','#131430']
 },
 site:{
  cards:['review'],
  colors:['#4b214d','#8d315e','#cb507b','#ff82a5','#ffced6','#fff8f3','#21152f','#462040','#87406b','#ffb57d','#5c3464','#382041','#201731']
 }
}
for(const [pack,suite] of Object.entries(expansionSuites)){
 for(const card of suite.cards)decks.seo[pack+'-'+card]=pack+'-'+card
}
const specials=['back','tome','map','chest','scroll','orb','hourglass','trophy']
const cache=new Map()
const hash=s=>{let v=5381;for(const c of s)v=(Math.imul(v,33)^c.charCodeAt(0))>>>0;return v}
function paint(id,kind,group){
 const pack=kind.split('-')[0]
 const colors=expansionSuites[pack]?.colors||palettes[group]
 const [dark,mid,body,gem,light,icy,sky,night,cloud,dawn,far,near,shade]=colors
 let seed=hash(id+group)
 const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*n)}
 const pixels=new Array(W*H),obj=new Array(W*H)
 let layer=pixels,ox=0,oy=0
 function box(col,x,y,w=1,h=1){
   x=Math.round(x)+ox;y=Math.round(y)+oy;w=Math.round(w);h=Math.round(h)
   if(x>=W||y>=H||x+w<0||w<1)return
   for(let i=Math.max(0,y);i<Math.min(y+h,H);i++)layer.fill(col,i*W+Math.max(0,x),i*W+Math.min(W,x+w))
 }
 function line(c,x,y,a,b,width=1){
   const steps=Math.max(1,Math.abs(a-x),Math.abs(b-y))
   for(let i=0;i<=steps;i++)box(c,x+(a-x)*i/steps,y+(b-y)*i/steps,width,width)
 }
 function disk(c,x,y,w,h=w){
   for(let i=-h;i<=h;i++){
    const half=Math.floor(Math.sqrt(1-(i/(h+.17))**2)*(w+.2))
    box(c,x-half,y+i,half*2+1)
   }
 }
 function poly(c,...p){
   const ys=p.filter((_,i)=>i%2)
   for(let y=Math.min(...ys);y<Math.max(...ys);y++){
    const xs=[]
    for(let i=0,k=p.length-2;i<p.length;k=i,i+=2)if((p[i+1]>y)!==(p[k+1]>y))
      xs.push(Math.round(p[i]+(p[k]-p[i])*(y-p[i+1])/(p[k+1]-p[i+1])))
    xs.sort((a,b)=>a-b)
    for(let i=0;i<xs.length;i+=2)box(c,xs[i],y,xs[i+1]-xs[i])
   }
 }
 const star=(x,y,r,c=light)=>{box(c,x-r,y,r*2+1);box(c,x,y-r,1,r*2+1);box(U,x,y);if(r>2)box(icy,x-1,y-1,3,3)}
 function ring(c,x,y,w,h=w,weight=1){
   let px=x+w,py=y
   for(let i=1;i<=72;i++){
    const a=Math.PI*i/36,nx=Math.round(x+w*Math.cos(a)),ny=Math.round(y+h*Math.sin(a))
    line(c,px,py,nx,ny,weight);px=nx;py=ny
   }
 }
 function coin(x,y,r){
   disk(A,x,y+1,r);disk(G,x,y,r);disk(Y,x-1,y-1,r-1);disk(B,x,y,r-2);disk(G,x,y+1,r-3)
   box(F,x-1,y-3,2,6);box(F,x-2,y-2,4);box(Y,x-2,y+2,4)
   box(U,x-3,y-r+1,3)
 }
 function gemstone(x,y,w=4,h=w+1){
   poly(dark,x,y-h-1,x+w+1,y,x,y+h+2,x-w-1,y)
   poly(gem,x,y-h,x+w,y,x,y+h,x-w,y)
   poly(light,x-w,y,x,y-h,x,y)
   poly(mid,x,y,x+w,y,x,y+h)
   line(icy,x-w+1,y-1,x,y-h)
   line(body,x-w+1,y+1,x,y+h-1)
   box(U,x-1,y-2,2,2)
 }
 function trim(x,y,w,h=4){
   box(A,x,y,w,h)
   box(B,x,y,w,h-1);box(G,x,y,w-2,h-1);box(Y,x+1,y,w-5,h-2)
   box(F,x+2,y,Math.max(1,w-8));box(U,x+2,y,2,2)
 }
 function scroll(){
   box(A,8,7,24,27)
   box('#df9855',9,7,22,26)
   box('#ffe3a2',10,7,19,25);box(F,10,7,16,22)
   for(const [y,w] of [[13,12],[16,14],[19,9],[22,11],[25,8]]){box(y===13?A:'#cc8653',13,y,w);box('#ecbb6b',13,y+1,w-2)}
   for(const [x,y] of [[6,4],[5,29]]){trim(x,y,28,6);box(F,x+2,y,22,2);box(B,x+25,y+1,3,4);box(Y,x+26,y+2,2,2)}
   poly('#9d2547',24,26,32,26,34,38,29,34,25,38)
   disk('#832344',28,25,6);disk(ribbon,28,24,5);ring('#ff8269',28,24,4);star(28,24,2,Y)
 }
 // Night skies, broken mountain silhouettes and mica flecks on the water.
 for(const [y,c] of [[0,sky],[9,night],[20,cloud],[31,dawn],[38,night],[45,shade]])box(c,0,y,W,H-y)
 for(const [y,c] of [[9,sky],[20,night],[31,cloud]]){
   for(let i=0;i<15;i++)box(c,rand(80),y-1+rand(4),rand(10)+2)
 }
 const moon=rand(2)===1?10+rand(7):64+rand(7),my=8+rand(7)
 disk(cloud,moon,my,5);disk(light,moon,my,4);disk(icy,moon,my,3)
 if(seed%3!==0)disk(night,moon+2,my-2,3)
 for(let i=0;i<37;i++)box(i%3===0?light:cloud,rand(W),rand(17))
 for(let i=0;i<2;i++){
   const col=i?near:far
   for(let x=-10;x<95;x+=rand(10)+10){
    const y=rand(10)+21+8*i,r=rand(9)+10
    poly(col,x-r,39,x-4,y+5,x,y,x+r,39)
    if(!i){poly(night,x-r,39,x,y,x-3,y+8,x-7,y+9,x-8,y+13,x-12,39);line(dawn,x-4,y+5,x,y)}
   }
 }
 for(let y=39;y<=46;y++)for(let i=0;i<8;i++)box(i%3?far:cloud,rand(W),y,rand(7)+1)
 for(const side of [0,1]){
   for(let step=0;step<4;step++){
    const x=side?78-step*5:1+step*5,y=20+rand(10)+step*4
    box(shade,x-1,y+5,2,27-step*4)
    for(let i=0;i<4;i++){
     const width=1+i,fy=y+i*3
     poly(shade,x,fy,x+width+1,fy+6,x-width,fy+6)
     line(near,x,fy,x+(side?-width:width),fy+4)
    }
   }
   const w=15+rand(11)
   for(let y=40;y<49;y++){const width=w-7+rand(5)+y-40;box(shade,side?W-width:0,y,width)}
 }
 for(let i=0;i<80;i++){
   const x=rand(80),y=rand(9)+46
   box(y>51?sky:near,x,y,rand(4)+1)
   if(i%4===0)box(i%8?body:gem,x,y-1)
 }
 disk(sky,40,48,21,3);disk(dark,40,48,18,2);ring(body,40,48,14,2)
 line(light,36,50,45,50);line(gem,32,46,38,46)
 // Concentric energy around the artifact. Vary the backlight by card.
 disk(night,40,25,23,21);disk(far,40,25,21,19);disk(mid,40,25,18,17);disk(body,40,25,15,14)
 ring(cloud,40,25,22,21)
 for(let i=0;i<24;i++){
   const a=i*Math.PI/12
   if(i%3===1)line(body,40+Math.round(Math.cos(a)*21),25+Math.round(Math.sin(a)*20),40+Math.round(Math.cos(a)*24),25+Math.round(Math.sin(a)*23))
   else box(i%3===2?gem:body,40+Math.cos(a)*22,25+Math.sin(a)*21)
 }
 for(let i=0;i<18;i++){
   const x=rand(2)?rand(20)+2:59+rand(19)
   box(i%2?gem:light,x,rand(32)+10,1,1+rand(2))
 }
 star(15+rand(7),8+rand(9),2);star(59+rand(7),34+rand(7),2,Y)
 star(7+rand(10),27+rand(10),1);star(60+rand(8),9+rand(13),1,icy)
 if(expansionSuites[pack]){
   // Pin the insignia on the opposite side of the sky from the moon.
   const x=moon<40?72:7
   poly(INK,x-5,0,x+6,0,x+6,9,x,14,x-5,9)
   poly(mid,x-4,0,x+5,0,x+5,9,x,12,x-4,9)
   line(G,x-4,0,x-4,8);line(G,x+4,0,x+4,8)
   if(pack==='mk'){
    poly(Y,x-3,4,x-1,6,x,2,x+2,6,x+4,4,x+3,8,x-2,8)
    box(F,x-2,8,5)
   }else if(pack==='fc'){
    poly(gem,x,1,x+1,5,x+3,4,x+3,8,x,10,x-3,8,x-2,4,x-1,6)
    poly(F,x,5,x+2,8,x,10,x-1,8)
   }else if(pack==='sr'){
    disk(gem,x,6,3);line(U,x-3,8,x+3,4);box(light,x-1,4,2)
   }else gemstone(x,6,3,4)
 }
 layer=obj;ox=20;oy=6
 switch(kind){
 case 'scroll':scroll();break
 case 'orb':{
   trim(6,33,28,5);trim(9,29,22,5);trim(11,27,18,4)
   disk(dark,20,17,15);disk(body,20,16,14);disk(gem,19,15,13);disk(light,18,14,12)
   disk(body,21,17,11);disk(mid,21,16,10);disk(dark,20,16,8)
   poly(gem,11,19,17,21,20,18,25,20,32,12,28,24,23,27,16,25)
   star(20,15,5);star(25,20,1,Y);star(15,19,1)
   line(U,9,12,15,6,2);box(U,13,6,5);box(icy,8,14,2,5)
   for(let s of [-1,1])poly(G,20+s*13,23,20+s*15,26,20+s*9,34,20+s*6,32)
   gemstone(20,31,3,4);break
 }
 case 'back':case 'prism':{
   if(kind==='back'){
    ring(G,20,21,17);ring(B,20,21,14)
    for(const [x,y] of [[3,21],[37,21],[20,4],[20,38]])star(x,y,3,Y)
    for(let i=0;i<4;i++)line(G,3+i,21,20,4+i)
   }
   poly(mid,8,14,15,6,26,6,33,14,21,35,19,35)
   poly(body,8,14,15,6,26,6,33,14,21,31,19,31)
   poly(light,8,14,15,6,26,6,30,14);poly(icy,9,14,15,6,20,6,14,14)
   poly(gem,15,14,20,6,26,14);poly(dark,20,6,26,6,26,14)
   poly(gem,15,14,26,14,20,33);poly(light,15,14,21,14,20,32)
   box(U,8,14,24);line(icy,9,15,20,34);line(body,31,15,20,34)
   star(14,12,3);star(28,20,1,Y);break
 }
 case 'lens':{
   for(let i=19;i<34;i++)disk(dark,i,i+1,4)
   line(body,20,21,33,34,3);line(gem,23,21,35,33)
   for(let i of [26,33]){line(B,i-3,i+4,i+3,i-2,2);line(Y,i-3,i+3,i+3,i-3);line(F,i,i,i+3,i-3)}
   disk(A,15,16,14);disk(G,15,15,13);disk(Y,15,14,12)
   disk(dark,15,15,11);disk(mid,15,16,9);disk(body,16,17,7)
   gemstone(15,15,6,8);line(U,4,10,9,5,2);star(24,6,2);break
 }
 case 'shield':{
   poly(A,3,9,12,7,20,2,28,7,37,9,34,25,30,31,20,38,10,31,6,25)
   poly(G,4,9,12,7,20,2,28,7,36,9,33,25,29,30,20,36,11,30,7,25)
   poly(F,4,9,12,7,20,2,20,35,11,29,7,24)
   poly(dark,8,11,14,9,20,6,26,9,32,11,30,24,26,29,20,33,14,29,10,24)
   poly(mid,9,12,15,10,20,7,26,10,31,12,29,24,20,31,11,24)
   poly(body,9,12,15,10,20,7,20,31,11,24)
   line(gem,10,12,18,9);line(gem,11,14,12,20)
   line(dark,13,20,17,24,3);line(dark,17,24,26,15,3)
   line(U,13,18,17,22,3);line(U,17,22,26,13,3)
   star(9,8,2,Y);star(29,25,1);break
 }
 case 'wand':case 'quill':{
   for(let i=10;i<34;i++)disk(A,39-i,i+1,3)
   line(B,5,34,28,11,3);line(Y,5,34,28,11);line(G,7,35,30,12)
   if(kind==='wand'){
    for(const i of [7,12,17,21]){line(G,i-2,37-i,i+3,42-i,2);line(F,i-2,37-i,i+1,40-i)}
    poly(G,27,0,31,7,40,10,33,15,32,24,25,20,17,22,18,14,13,7,22,7)
    poly(F,27,0,30,8,40,10,28,12,18,14,13,7,22,7)
    gemstone(27,12,7,9);star(26,10,2)
   }else{
    poly(mid,11,27,13,18,15,10,20,5,29,2,38,1,37,9,33,15,27,17,32,17,26,22,19,23)
    poly(gem,11,27,13,18,15,10,20,5,29,2,38,1,34,9,29,14,21,17,27,17,22,21,18,21)
    poly(icy,12,23,15,11,20,5,31,2,36,3,27,5,30,6,24,9,18,17)
    line(U,7,33,32,6);line(F,13,28,29,12)
    box(A,23,30,13,8);box(dark,24,29,11,8);box(mid,25,30,9,6);box(gem,25,30,3,4)
    trim(24,26,11,4);gemstone(30,33,2,3);star(20,7,2)
   }
   break
 }

 case 'compass':case 'target':case 'gear':case 'globe':case 'eye':case 'pin':case 'music':case 'chain':{
   if(kind==='gear'){
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,x=16+Math.round(14*Math.cos(a)),y=16+Math.round(14*Math.sin(a))
      trim(x,y,8,8);box(Y,x+1,y+1,6,3)
    }
    disk(A,20,21,15);disk(G,20,20,14);disk(Y,20,19,13);disk(B,20,20,10)
    disk(dark,20,20,9);gemstone(20,20,6,8);star(10,11,2)
   }else if(kind==='compass'){
    ring(Y,20,5,4,4,2);disk(A,20,22,16);disk(G,20,21,16);disk(Y,20,20,15)
    disk(dark,20,21,13);ring(gem,20,21,11)
    for(let i=0;i<12;i++){const a=i*Math.PI/6;box(icy,20+Math.cos(a)*10,21+Math.sin(a)*10,2,2)}
    poly(B,10,31,17,18,30,11,23,24);poly(F,10,31,17,18,30,11)
    poly(ribbon,30,11,23,24,17,18);poly('#ff9478',30,11,20,21,17,18)
    disk(A,20,21,3);disk(Y,20,20,2);star(8,12,2)
   }else if(kind==='target'){
    disk(A,18,22,16);disk(Y,18,21,16);disk(dark,18,21,14)
    disk(ribbon,18,21,13);disk(F,18,21,10);disk(ribbon,18,21,7);disk(F,18,21,4);disk(A,18,21,2)
    line(dark,18,21,34,5,3);line(Y,18,20,34,4,2);line(U,18,20,34,4)
    poly(body,28,10,28,5,34,0,34,6,40,6,34,12,29,12);line(light,27,11,36,2)
    star(18,21,2)
   }else if(kind==='globe'){
    trim(9,34,23,4);trim(13,31,15,4);box(G,18,27,5,6)
    ring(G,20,17,16,15,2);disk(dark,20,17,14);disk(body,20,16,13);disk(mid,21,17,12)
    poly(gem,7,14,10,9,15,7,24,8,22,12,16,13,13,17,17,19,23,19,21,24,18,28,16,22,12,20)
    poly(gem,25,8,30,12,31,17,29,20,25,17,23,13)
    ring(light,20,16,13,5);ring(light,20,16,6,13);line(icy,8,10,14,6);star(9,10,2)
   }else if(kind==='eye'){
    poly(G,0,20,8,13,16,9,25,10,32,13,40,20,32,27,23,31,15,30,7,26)
    poly(F,2,20,10,14,20,11,28,13,38,20,28,26,19,29,10,26)
    disk(dark,20,20,10);disk(body,20,20,9);disk(gem,20,19,7);disk(dark,20,19,4,7)
    disk(U,17,16,2);star(23,22,1);star(20,4,2,Y)
    for(const s of [-1,1]){line(Y,20+s*8,7,20+s*10,4,2);line(G,20+s*13,29,20+s*16,32,2)}
   }else if(kind==='pin'){
    disk(G,20,33,16,5);disk(A,20,33,14,4);disk(gem,20,33,10,2);disk(dark,20,33,8,1)
    poly(A,8,15,32,15,20,34);disk(A,20,15,12);disk(ribbon,20,14,12)
    poly(ribbon,8,15,32,15,20,31);disk('#ff9369',19,13,10);poly('#ff9369',10,16,20,15,20,29)
    disk(Y,20,14,8);disk(dark,20,14,7);gemstone(20,14,5,6);star(13,6,2)
   }else if(kind==='music'){
    for(const [x,y] of [[11,31],[30,25]]){
      box(A,x,y-21,5,22);box(G,x,y-22,4,22);box(F,x,y-20,2,20)
      disk(dark,x-4,y+1,7,5);disk(body,x-4,y,7,5);disk(gem,x-5,y-1,6,4)
      disk(light,x-7,y-2,3,2)
    }
    poly(B,11,10,35,3,35,11,11,18);poly(G,11,9,34,2,34,8,11,16);line(F,11,9,33,2,2)
    star(5,17,2);star(34,3,2,Y);star(20,34,2,Y)
   }else{
    for(const [x,y,c,h] of [[13,25,G,F],[26,13,gem,icy]]){
     for(const [col,w] of [[A,5],[c,3],[h,1]]){
      for(const [u,v,a,b] of [[x-7,y-1,x+1,y-9],[x+9,y-1,x+1,y+7],[x-7,y-1,x+1,y+7],[x+1,y-9,x+9,y-1]])line(col,u-w/2,v-w/2,a-w/2,b-w/2,w)
     }
    }
    line(G,15,24,25,14,3);line(U,15,24,25,14);star(29,7,2);star(7,22,2)
   }
   break
 }
 case 'map':{
   const corners=[[2,9,14,4,13,31,2,37],[14,4,26,9,26,36,13,31],[26,9,38,3,38,31,26,36]]
   corners.forEach((pts,i)=>{poly([Y,'#e29f5d',F][i],...pts);line(B,...pts.slice(0,4));line(A,...pts.slice(4,8))})
   for(let i=0;i<3;i++)poly(mid,4+i*2,18,7+i*2,11+i%2*2,10+i*2,18)
   line(body,4,31,18,19,2);line(body,18,19,23,21,2);line(body,23,21,37,15,2)
   for(const [x,y] of [[7,25],[10,23],[13,22],[16,23],[19,25],[22,27],[25,26],[28,24],[30,21],[31,18]])box(A,x,y,2,2)
   line(ribbon,28,9,34,15,2);line(ribbon,34,9,28,15,2);star(33,9,2)
   break
 }
 case 'tome':case 'notebook':case 'calendar':case 'letter':case 'frame':case 'movie':case 'camera':case 'bars':{
   if(kind==='tome'){
    for(let x=1;x<39;x++){
     const d=Math.abs(x-20),v=d>16?3:d>12?2:d>6?1:d>2?2:4
     box(dark,x,8+v,1,24);box(body,x,8+v,1,22);box(gem,x,28+v,1,2)
     if(x<3||x>36)continue
     box(B,x,6+v,1,21);box(Y,x,6+v,1,20);box(x<20?F:'#ffdf97',x,6+v,1,18);box(U,x,6+v)
     if(!d)box(B,x,10,1,19)
    }
    for(let y of [12,15,18,21]){box('#c98450',6,y,y===21?6:10);box(B,24,y,9)}
    box(ribbon,10,22,4,15);box('#ff8692',10,22,1,15);star(27,6,3);star(19,2,1,Y)
   }else if(kind==='notebook'||kind==='calendar'){
    box(dark,5,6,30,31);box(body,6,5,28,30);box(gem,6,5,28,2)
    box(B,9,10,24,23);box(F,9,10,23,22);box(U,9,10,23,2)
    if(kind==='calendar'){
     box(ribbon,6,5,28,8);box('#ff8464',6,5,28,2)
     for(let x=12;x<=28;x+=8)trim(x,2,4,7)
     for(let x=11;x<=28;x+=5)for(let y=15;y<31;y+=5)box(x===21&&y===20?ribbon:B,x,y,3,3)
     ring(ribbon,22,21,3)
    }else{
     for(let y=9;y<=30;y+=6)trim(3,y,8,4)
     for(let y=15;y<=30;y+=4)box(y===15?dark:B,14,y,y===15?10:14,1)
     box(ribbon,24,26,4,12);gemstone(26,25,4,6)
    }
   }else if(kind==='letter'){
     box(A,2,10,36,24);box(G,3,10,34,22);box(Y,3,10,34,19)
     poly(F,3,31,20,18,37,31);poly(B,3,12,37,12,20,25);poly(U,3,10,37,10,20,22)
     disk(A,20,23,5);disk(ribbon,20,22,5);star(20,22,3,Y)
     star(30,7,2);star(10,5,1,Y)
   }else if(kind==='camera'){
    trim(11,6,15,9);box(dark,1,11,38,22);box(body,2,11,36,20);box(mid,2,20,36,11)
    trim(1,11,38,5);box(A,3,16,8,15);box(B,4,16,6,13);box(Y,30,17,5,3)
    disk(A,22,23,12);disk(Y,22,22,11);disk(dark,22,22,9);disk(body,22,21,7);disk(dark,22,22,5);disk(U,19,19,2)
    star(33,12,3);star(25,25,1)
   }else{
    box(A,2,6,36,29);box(G,2,6,36,27);box(F,3,7,33,24);box(dark,5,9,30,20)
    if(kind==='bars'){
     for(let i=0;i<4;i++){
      const h=[5,10,8,15][i],x=8+i*7
      box(i===3?G:body,x,28-h,4,h);box(i===3?F:gem,x,28-h,2,h)
     }
     line(Y,7,19,16,13);line(Y,16,13,22,15);line(Y,22,15,28,10);star(29,10,2,Y)
    }else if(kind==='frame'){
     box(mid,5,9,30,20);disk(Y,27,15,4)
     poly(body,5,24,12,14,21,25,25,19,35,27,35,29,5,29);poly(gem,5,28,15,17,24,29)
     poly(F,10,18,12,14,16,19,12,17);star(7,7,2)
    }else{
     box(mid,8,10,24,18);poly(U,16,12,27,19,16,26)
     for(let x=5;x<36;x+=5){box(INK,x,7,2,2);box(INK,x,30,2,2)}
     star(32,10,2)
    }
   }
   break
 }

 case 'chest':case 'house':case 'beacon':{
   if(kind==='chest'){
    box(A,3,13,34,22);box(B,4,13,32,20)
    for(let y=16;y<32;y+=5)box(A,5,y,30,2)
    disk(A,20,13,17,9);disk(B,20,13,16,8)
    box(B,4,10,32,10);box(G,7,7,26,3);box(Y,9,6,22,2)
    for(let x of [7,29]){trim(x,7,5,26);box(Y,x,7,2,25);box(F,x,9,1,7)}
    trim(2,17,36,5);trim(3,31,34,4)
    box(A,14,15,12,13);box(Y,15,15,10,11);gemstone(20,20,4,5)
    star(7,7,2);star(30,17,2)
   }else if(kind==='house'){
     box(A,5,14,30,21);box(F,6,14,28,19);box(B,22,19,9,15);box(A,23,20,7,14)
     box(dark,8,20,12,10);box(light,9,21,4,8);box(gem,14,21,5,8);box(dark,8,24,12)
     trim(3,32,34,4)
     poly(dark,2,14,7,5,33,5,38,14,38,17,2,17)
     for(let i=0;i<6;i++){
      const x=i*6+2,c=i%2===0?gem:Y
      poly(c,7+i*4.3,5,11+i*4.3,5,x+6,14,x,14)
      disk(i%2===0?body:G,x+3,14,3,3)
     }
     trim(6,3,28,4);box(Y,24,26,2,2)
   }else{
     disk(Y,20,12,9);disk(U,20,12,7)
     poly(F,2,18,16,10,16,15,1,22);poly(F,38,18,24,10,24,15,39,22)
     poly(F,20,3,26,35,13,35);poly(B,15,13,25,13,28,35,12,35)
     poly(F,16,13,23,13,25,35,13,35)
     poly(ribbon,15,19,25,16,26,20,14,24);poly(ribbon,13,29,26,25,27,29,13,33)
     box(A,13,8,14,8);box(Y,15,9,10,6);star(20,12,3,U)
     trim(10,15,20,4);trim(9,33,22,4)
     poly(mid,10,8,20,1,30,8);poly(gem,10,8,20,1,21,8)
   }
   break
 }
 case 'nodes':{
  for(const [x,y] of [[20,7],[8,30],[32,30]]){
   line(A,20,20,x,y,3);line(Y,20,20,x,y,2);disk(A,x,y+1,6);disk(G,x,y,6);disk(F,x-1,y-1,4)
   gemstone(x,y,4,5)
  }
  disk(dark,20,19,6);disk(gem,20,19,4);star(20,19,2,icy)
  break
 }
 case 'balance':{
  box(A,18,6,6,28);box(G,18,7,4,27);box(F,18,6,2,27);trim(10,32,20,5)
  line(A,3,12,34,6,4);line(Y,3,11,34,5,2);gemstone(20,9,5,7)
  for(const [x,y] of [[7,12],[33,7]]){
   line(Y,x,y,x-6,y+12);line(Y,x,y,x+6,y+12)
   disk(G,x,y+12,7,5);disk(body,x,y+11,5,4);box(dark,x-7,y+7,15,6)
   trim(x-7,y+11,15,4);box(light,x-4,y+15,5)
  }
  star(34,6,2);break
 }
 case 'fire':{
  poly(A,5,27,7,13,12,20,14,10,21,1,22,8,29,17,32,11,35,24,33,32,26,38,13,37,7,32)
  poly('#f65435',6,26,7,14,12,20,14,10,21,1,20,8,29,18,32,11,34,24,31,32,25,36,13,35)
  poly(G,9,30,10,20,15,26,19,10,26,18,28,25,31,20,30,30,23,36,15,35)
  poly(Y,12,29,15,26,17,28,20,17,25,24,27,31,23,36,16,35)
  gemstone(20,29,5,7);star(26,9,2,Y);star(8,8,1)
  break
 }
 case 'hourglass':case 'potion':{
  if(kind==='hourglass'){
   for(let x of [7,30]){box(B,x,5,4,30);box(Y,x+1,6,2,27)}
   poly(gem,10,6,30,6,28,14,22,20,28,26,30,34,10,34,12,26,18,20,12,14)
   poly(dark,12,6,28,6,27,13,20,20,27,27,28,34,12,34,13,27,20,20,13,13)
   poly(G,13,10,27,10,20,20);poly(G,11,33,20,25,29,33)
   box(F,13,10,13,2);box(Y,20,18,1,12);line(F,16,30,20,25)
   trim(4,2,32,5);trim(4,33,32,5);star(8,5,2)
  }else{
   disk(mid,20,24,14,13);disk(light,20,23,13,12);disk(icy,20,22,11,11)
   box(gem,14,4,12,13);box(icy,16,6,8,9)
   disk(body,20,25,11,10);box(icy,11,14,18,7)
   poly(mid,10,24,20,21,30,23,29,29,23,34,17,34)
   box(gem,13,21,14,2);disk(gem,25,27,2);disk(U,16,25,2)
   trim(14,2,12,6);trim(12,7,16,4);line(U,9,23,12,17,2);star(20,28,2,Y)
   disk(light,26,14,2);disk(gem,10,9,2)
  }
  break
 }
 case 'horn':{
  poly(A,6,21,16,19,24,34,15,38);poly(B,8,22,14,20,21,33,15,36)
  line(G,15,35,22,32,2);trim(1,19,14,8)
  poly(A,8,18,25,4,32,31,8,27);poly('#ed5732',8,18,25,4,30,29,8,25)
  poly(G,8,18,25,4,27,13,8,22);line(F,9,18,24,6)
  line(B,10,17,13,27,2);line(Y,11,17,14,26)
  for(let y=-12;y<=12;y++){
   const x=27+Math.round(y*.3),w=Math.round(Math.sqrt(1-y*y/155)*6)
   box(A,x-w-1,y+17,2*w+3);box(y<0?Y:G,x-w,y+17,2*w+1)
   if(w>2)box(A,x-w+2,y+17,2*w-3)
   if(w>4)box('#522044',x-w+3,y+17,2*w-5)
   if(y<-4)box(F,x-w,y+17,2)
  }
  disk('#ef603d',27,17,2,3);star(22,8,2);star(7,12,2,Y)
  line(Y,33,8,37,4);line(G,35,13,39,12);line(Y,36,18,39,19)
  break
 }
 case 'trophy':case 'crown':case 'mask':{
  if(kind==='trophy'){
    for(let x of [10,30]){ring(B,x,16,8,8,3);ring(Y,x,15,8,8,2)}
    box(A,16,23,8,11);box(Y,18,23,4,10);trim(10,32,20,5);trim(13,29,14,4)
    disk(B,20,17,12,11);disk(G,20,16,11);box(G,9,8,22,9)
    poly(Y,10,8,20,8,18,26,13,24,10,20);box(F,11,9,3,10)
    trim(6,4,28,6);gemstone(20,16,5,7);star(9,7,2)
  }else if(kind==='crown'){
    poly(B,2,11,13,19,20,4,27,19,38,11,33,33,7,33)
    poly(G,2,11,13,19,20,4,27,19,38,11,31,30,8,30)
    poly(Y,2,11,13,19,20,4,20,28,9,28)
    trim(5,28,30,6);gemstone(20,21,5,7)
    for(const [x,y] of [[3,10],[20,5],[37,10]]){disk(Y,x,y,3);star(x,y,2,U)}
    for(let x of [10,30])disk(icy,x,24,2)
  }else{
    poly(G,0,7,12,8,20,13,28,8,40,7,37,23,30,30,24,28,20,35,16,28,10,30,3,23)
    poly(body,2,9,12,10,20,15,28,10,38,9,35,22,30,28,24,25,20,32,16,25,10,28,4,22)
    for(const s of [-1,1]){
     const x=20+s*9
     disk(light,x,19,6,4);disk(dark,x,19,5,3);disk(Y,x,19,2,3)
     line(F,x,12,x+s*7,9)
    }
    gemstone(20,15,4,6);star(9,9,2,Y)
  }break
 }
 case 'bag':case 'coins':{
   if(kind==='bag'){
    disk(A,19,24,15,13);disk(mid,18,23,14,12);disk(body,16,22,11,10)
    poly(gem,9,3,16,5,22,2,30,4,24,13,14,13);trim(10,10,18,5)
    line(Y,25,12,32,19,2);coin(18,24,8)
    coin(32,32,6)
   }else{
    for(let x of [3,18])for(let y=34;y>=(x===3?20:10);y-=4){
     trim(x,y-4,18,5);disk(Y,x+8,y-4,8,2);disk(G,x+8,y-4,5,1)
    }
    coin(13,13,11);coin(28,29,9);star(7,5,2)
   }
   break
 }
 case 'key':{
  line(A,6,31,24,13,6);line(G,6,31,23,14,4);line(F,6,31,24,13,2)
  line(G,6,31,11,36,3);line(G,11,26,16,31,3)
  ring(A,27,12,9,9,4);ring(Y,27,12,9,9,3);ring(G,27,12,7,7,2);gemstone(28,13,4,6)
  star(22,5,2);star(13,23,2);break
 }
 case 'paper':{
   box(A,4,6,23,30);box(Y,5,4,23,30);box(F,6,4,21,28);box(U,6,4,21,3)
   poly(G,19,4,28,4,28,13);poly(B,19,4,19,13,28,13)
   box(U,19,5,1,8)
   for(let i=0;i<4;i++)box(i===0?A:B,9,11+i*4,i===0?7:11)
   poly(A,15,33,18,24,32,10,38,16,24,30);poly(gem,18,25,30,13,35,18,23,30)
   line(icy,18,25,31,12,2);line(mid,22,29,35,16,2)
   poly(Y,16,32,18,25,24,30);line(INK,16,31,17,30,2)
   line(G,30,12,35,17,2);line(ribbon,33,10,38,15,2);star(30,12,2)
   break
 }
 case 'flags':{
   line(A,6,35,31,6,3);line(G,6,35,31,6);line(A,32,35,7,6,3);line(Y,32,35,7,6)
   poly(B,8,5,20,17,9,27,9,19,1,19);poly(ribbon,8,5,18,16,10,25,10,18,1,18)
   poly('#ff9870',8,5,18,16,10,13,2,18);star(10,13,2,F)
   poly(dark,32,5,20,17,31,27,31,19,39,19);poly(body,32,5,22,16,30,25,30,18,39,18)
   poly(gem,32,5,22,16,30,13,38,18);star(30,13,2,F)
   disk(G,7,5,2);disk(Y,32,5,2);gemstone(20,22,4,5)
   break
 }
 case 'schema':{
   for(const s of [-1,1]){
    const x=20+s*12
    for(const pair of [[x-s*3,4,x,4],[x,4,x,14],[x,14,x+s*5,19],[x+s*5,19,x,24],[x,24,x,33],[x,33,x-s*3,33]]){
      line(A,...pair,4);line(G,...pair,3);line(F,...pair)
    }
   }
   gemstone(21,20,7,11);star(20,16,2);star(28,6,2)
   break
 }
 case 'tracks':{
   for(const [x,y] of [[11,26],[29,13]]){
     disk(dark,x,y+3,7,6);disk(G,x,y+2,7,6);disk(Y,x-1,y+1,6,5)
     for(const [dx,dy] of [[-7,-4],[-3,-8],[2,-9],[7,-6]]){
       disk(B,x+dx,y+dy,2,3);disk(F,x+dx,y+dy-1,2,2)
     }
     gemstone(x,y+2,3,4)
   }
   star(27,30,2);star(8,8,2,Y);break
 }
 case 'magnet':{
   disk(A,20,22,16);disk('#ed3851',20,21,15);disk('#ff8469',19,20,13)
   box(ribbon,5,9,30,15);box('#ff8469',6,10,3,14)
   disk(dark,20,22,8);box(dark,12,7,17,17)
   for(const x of [5,28]){trim(x,8,8,7);box(F,x+1,8,4,4);line(Y,x+2,5,x+1,2)}
   poly(gem,21,3,16,14,20,14,17,24,25,11,21,11)
   line(U,21,3,17,13);star(19,13,2);star(9,30,2,Y)
   break
 }
 case 'portal':{
   disk(A,20,18,15);box(A,5,18,31,18);disk(Y,20,17,14);box(G,6,16,29,18)
   disk(mid,20,17,11);box(mid,9,17,23,18);disk(body,20,18,9);box(body,11,18,19,16)
   disk(gem,20,20,7);box(gem,13,20,15,13)
   disk(icy,20,23,4);box(icy,16,23,9,10)
   for(let x of [4,29]){trim(x,15,8,5);trim(x,30,8,5)}
   trim(3,34,34,4);gemstone(20,7,4,6);star(14,17,2)
   break
 }
 case 'shelf':{
   for(const [x,y,c,top] of [[4,7,ribbon,'#ff898a'],[14,3,mid,gem],[24,10,B,Y]]){
    box(A,x,y,10,28-y+7);box(c,x,y,9,33-y);box(top,x+1,y,3,33-y)
    box(F,x+1,y+2,7);box(Y,x+1,y+5,7);box(Y,x+1,28,7);box(F,x+1,30,7)
    gemstone(x+4,20,3,4)
   }
   trim(1,33,38,5);star(7,6,2);star(28,7,1)
   break
 }
 case 'lamp':{
   ring(Y,20,7,6,6,2);ring(B,20,7,5)
   poly(B,8,12,32,12,30,32,10,32);box(G,11,14,18,17)
   box(mid,13,14,14,17);disk(body,20,23,6,7)
   poly(Y,13,24,16,21,20,15,22,21,24,19,26,27,23,30,17,30)
   poly(F,16,26,20,21,23,27,21,30,18,30)
   trim(7,11,26,5);trim(12,8,16,4);trim(8,30,24,4);trim(6,34,28,4)
   star(20,24,2,U);star(8,12,2)
   break
 }
 // Gilded blue instruments in the Marketing Skills pack.
 case 'mk-audit':{
   box(A,4,4,23,31);box(G,5,3,22,30);box(F,6,4,19,27)
   for(let y of [9,15,21,27]){
    line(mid,8,y,9,y+1,2);line(mid,9,y+1,12,y-2,2)
    box(B,15,y-1,7);box('#dfa36a',15,y,5)
   }
   trim(9,1,14,5)
   line(A,26,24,35,34,5);line(G,26,23,35,33,4);line(F,27,24,35,33)
   disk(dark,24,20,11);disk(Y,24,20,10);disk(B,24,20,9);disk(mid,24,20,8);disk(body,23,19,7)
   line(light,18,18,22,14,2);line(F,19,20,22,23,2);line(F,22,23,28,17,2)
   star(30,12,2);break
 }
 case 'mk-ai':{
   ring(G,20,6,10,3,2);ring(F,20,5,10,3);line(Y,20,7,20,14,2)
   for(const s of [-1,1]){
    const x=20+11*s
    poly(mid,x,18,x+9*s,10,x+7*s,20,x+2*s,28,x,28)
    for(let i=0;i<3;i++)line(i===0?F:Y,x,19+i*4,x+(8-i)*s,12+i*5,2)
   }
   disk(dark,20,22,14,12);disk(Y,20,21,13,11);disk(light,20,20,11,10)
   box(dark,10,16,21,11);box(INK,12,17,17,9);box(icy,11,14,6)
   for(let x of [14,23]){box(gem,x,18,4,6);box(icy,x,18,3,4)}
   box(G,14,30,13,4);box(F,15,30,11,2);gemstone(20,33,4,5);star(27,3,2,Y);break
 }
 case 'mk-programmatic':{
   for(let [x,y] of [[16,2],[9,8],[2,14]]){
    box(dark,x,y+1,21,22);box(G,x,y,21,22);box(F,x+1,y+1,19,19)
    box(mid,x+2,y+2,17,4);box(icy,x+3,y+3,9)
    box(body,x+3,y+8,6,6);box(gem,x+4,y+9,4,4)
    for(let j of [8,11,14])box(B,x+11,y+j,7)
    box(B,x+3,y+17,15)
   }
   line(Y,28,31,35,24,2);line(Y,29,24,35,24,2);line(Y,35,24,35,30,2)
   star(36,4,2);break
 }
 case 'mk-schema':{
   for(let [x,y] of [[20,16],[11,21],[29,21],[20,26],[20,6]]){
    poly(dark,x-9,y,x,y-5,x+10,y,x+10,y+9,x,y+15,x-9,y+9)
    poly(gem,x-8,y,x,y-4,x+9,y,x,y+5)
    poly(body,x-8,y+1,x,y+6,x,y+13,x-8,y+8)
    poly(mid,x+1,y+6,x+9,y+1,x+9,y+8,x+1,y+13)
    line(F,x-8,y,x,y+5);line(Y,x,y+5,x+8,y);line(G,x,y+6,x,y+13)
    box(icy,x-4,y,6,1)
   }
   star(12,6,3);star(28,26,2);break
 }
 case 'mk-architecture':{
   box(dark,5,20,31,16);box(body,6,20,29,15)
   for(let [x,y] of [[20,0],[8,9],[32,9]]){
    box(A,x-5,y+10,11,25-y);box(G,x-4,y+10,9,24-y);box(F,x-4,y+10,5,24-y)
    poly(dark,x-7,y+12,x,y,x+8,y+12);poly(mid,x-6,y+11,x,y+1,x+7,y+11)
    poly(gem,x-6,y+11,x,y+1,x-1,y+11);box(Y,x-1,y,3,3)
    trim(x-6,y+11,13,4);box(dark,x-1,y+16,3,6);box(body,x,y+17,1,3)
   }
   trim(2,34,37,4);disk(dark,20,30,5);box(dark,15,30,11,8);ring(Y,20,30,5,5);box(dark,16,30,9,8)
   star(19,3,2);break
 }
 case 'mk-links':{
   // Two towers joined by a suspended, star-lit span.
   for(let y of [29,33,37]){line(gem,4,y,37,y);line(icy,11,y,18,y);line(light,28,y,34,y)}
   for(const s of [-1,1]){
    const x=20+s*13
    for(let d=0;d<13;d++){
     const high=17-Math.round(11*(d/13)**2)
     if(!(d%3))line(light,20+s*d,high,20+s*d,21)
     box(G,20+s*d,high,2,2);box(Y,20+s*d,high)
    }
    box(A,x-3,7,7,25);box(G,x-3,7,6,24);box(F,x-2,7,3,23)
    trim(x-5,27,11,5);trim(x-4,8,10,4);gemstone(x,6,4,5)
   }
   trim(0,20,40,5);star(21,10,3);break
 }
 case 'mk-strategy':{
   for(let i=0;i<6;i++)for(let j=0;j<2;j++)box((i+j)%2?dark:light,2+i*6,30+j*4,6,4)
   poly(A,10,32,14,26,19,22,20,15,10,21,4,15,13,6,13,1,20,5,25,4,32,11,35,21,30,20,30,31)
   poly(G,11,30,20,22,21,13,10,19,5,15,14,6,14,2,19,6,25,5,31,11,33,19,28,17,28,30)
   poly(F,5,15,14,6,19,6,25,10,20,11,11,18);poly(Y,12,30,23,17,26,26,26,30)
   for(let y of [10,14,18,22])line(mid,25,y-2,32,y+2,2)
   box(INK,15,9,3,2);box(A,8,14,2,2);trim(9,29,23,5);star(29,6,2);break
 }
 case 'mk-profile':{
   for(let i=0;i<18;i++){const a=i*Math.PI/9;disk(G,20+14*Math.cos(a),20+16*Math.sin(a),2)}
   disk(A,20,20,15,17);disk(Y,20,19,14,16);disk(mid,20,19,12,14);ring(gem,20,19,11,13)
   disk(B,19,16,6,7);disk(F,19,16,6,6)
   poly(F,22,12,28,18,25,18,24,23,21,23,21,25,27,29,22,31,15,29,13,27,17,23,15,17)
   disk(G,16,14,5);disk(Y,18,12,5,3);disk(Y,13,19,3)
   box(A,22,15,2);box(G,19,20,1,4);box(U,18,22,3,2)
   gemstone(20,3,3,4);star(30,10,2);break
 }
 case 'mk-alternatives':{
   trim(11,33,19,5);box(A,18,3,5,32);box(G,19,3,3,32);line(F,19,3,19,33)
   for(const s of [-1,1]){
    const y=s>0?8:21,x=20+9*s
    poly(A,20-14*s,y,20+12*s,y,20+20*s,y+6,20+12*s,y+12,20-14*s,y+12)
    poly(s>0?Y:gem,20-13*s,y,20+11*s,y,20+19*s,y+5,20+11*s,y+10,20-13*s,y+10)
    line(icy,20-12*s,y+1,20+11*s,y+1);line(s>0?B:dark,20-8*s,y+5,x,y+5,2)
    line(s>0?B:dark,x,y+3,x+2*s,y+5,2);line(s>0?B:dark,x+2*s,y+5,x,y+7,2)
   }
   gemstone(20,4,4,4);star(34,9,2);break
 }
 case 'mk-analytics':{
   trim(11,33,19,4);box(B,16,27,8,7)
   box(A,1,6,38,25);box(G,1,5,38,25);box(F,2,5,35,22);box(dark,4,8,32,19)
   for(let x of [10,16,22,28])box(mid,x,8,1,19)
   for(let y of [13,18,23])box(mid,4,y,32)
   for(let [x,y,a,b] of [[5,19,11,19],[11,19,14,12],[14,12,19,24],[19,24,24,15],[24,15,28,18],[28,18,33,10]])line(gem,x,y,a,b,2)
   disk(Y,33,10,3);star(33,10,2);box(U,17,28,6);break
 }
 case 'mk-directory':{
   poly(B,4,8,12,2,37,2,37,32,30,38,4,38);poly(Y,4,8,12,2,37,2,30,8)
   box(A,4,8,27,30);box(G,6,8,23,28)
   for(let y of [9,18,27]){
    box(dark,7,y,21,8);box(body,8,y,19,7);box(gem,8,y,19)
    box(B,13,y+1,10,5);box(F,14,y+1,8,4);box(A,15,y+3,5)
   }
   line(F,6,8,30,8);box(G,31,8,2,27);star(30,6,2);break
 }
 case 'mk-tools':{
   line(A,7,31,28,10,6);line(gem,7,30,28,9,5);line(icy,7,30,27,10,2)
   disk(body,29,10,8);disk(light,29,9,7)
   poly(mid,31,1,38,2,38,10,31,12,27,8)
   line(A,11,12,32,33,5);line(G,11,11,32,32,4);line(F,11,11,32,32)
   poly(dark,1,15,15,1,24,6,24,11,18,10,7,21)
   poly(Y,2,15,15,2,22,6,17,6,7,19);line(F,2,15,15,2,2)
   line(B,9,9,14,14,2);gemstone(33,34,4,4);star(7,33,2);break
 }
 // Firecrawl. The amber highlights come from the embers in each scene.
 case 'fc-audit':{
   scroll()
   box(A,5,22,5,15);box(B,6,22,3,14);box(G,6,22,1,13);trim(2,19,12,5)
   poly(mid,1,18,0,7,4,11,9,0,14,10,15,6,17,14,12,20,5,20)
   poly(gem,2,17,3,11,6,14,9,4,13,13,15,11,13,18,9,20,5,20)
   poly(F,5,18,8,10,11,18,9,20);star(10,10,1);break
 }
 case 'fc-search':{
   for(let x of [7,20,34]){line(A,20,20,x,36,3);line(Y,20,20,x,36)}
   disk(A,20,22,5);disk(Y,20,21,4);disk(B,20,21,2)
   for(const [x,y,w,h] of [[2,22,10,6],[8,17,10,9],[15,11,13,13],[25,4,8,18]]){
    poly(A,x,y,x+w,y-5,x+w+7,y+h-5,x+6,y+h)
    poly(x===25?G:mid,x,y,x+w,y-5,x+w+5,y+h-6,x+5,y+h-2)
    line(x===25?F:gem,x+1,y,x+w,y-5,2);line(Y,x,y,x+5,y+h-2,2)
   }
   line(dark,32,0,39,15,2);line(F,31,1,38,16,2);star(28,5,3);break
 }
 case 'fc-scrape':{
   for(let i=0;i<8;i++){
    const a=Math.PI*i/4,b=a+Math.PI/4
    const pt=(angle,r)=>[20+Math.round(Math.cos(angle)*r),20+Math.round(Math.sin(angle)*r)]
    line(light,20,20,...pt(a,20))
    for(let r of [12,18])line(gem,...pt(a,r),...pt(b,r))
   }
   for(let s of [-1,1])for(let i=0;i<4;i++){
    const x=20+s*(14-Math.abs(i-1)*2),y=9+i*6
    line(dark,20,18+i*2,x,y,2);line(dark,x,y,x+s*2,y+5,2)
   }
   disk(dark,20,15,9,10);disk(body,20,14,7,8)
   poly(Y,15,17,16,11,18,14,21,7,25,16,22,19,18,19)
   disk(INK,20,25,7,6)
   for(let x of [16,22]){box(gem,x,23,3,4);box(F,x,23,2,2)}
   star(25,8,2);break
 }
 case 'fc-intel':{
   poly(dark,2,35,9,22,8,14,14,7,14,2,24,5,31,13,33,24,39,35)
   poly(body,2,35,11,22,10,15,17,6,16,3,24,6,30,13,31,23,37,35)
   poly(gem,2,35,11,22,10,15,17,6,22,7,14,17,15,25)
   disk(INK,21,19,11,8)
   for(let s of [-1,1]){
    line(F,21+s*8,16,21+s*3,19,2);box(Y,21+s*5,19,2,2)
    line(mid,21,28,21+s*11,24,4);line(light,21,28,21+s*11,24)
   }
   disk(A,21,31,5);disk(Y,21,30,4);star(21,30,2);star(10,12,2);break
 }
 case 'fc-qa':{
   for(let [x,y] of [[6,8],[15,4],[24,0],[33,6]]){
    poly(mid,x-5,21,x-3,y+5,x,y+9,x+3,y,x+6,21)
    poly(light,x-2,22,x+2,y+5,x+4,21)
   }
   disk(A,20,23,15);disk(Y,20,22,15);disk(G,20,22,13);disk(dark,20,22,11)
   ring(gem,20,22,11);line(body,10,21,17,28,4);line(body,17,28,29,15,4)
   line(F,10,20,17,27,3);line(F,17,27,29,14,3);star(30,14,3);break
 }
 // Semrush. Violet observatory instruments read the constellations.
 case 'sr-domain':{
   for(let s of [-1,1])line(Y,20+s*18,20-s*10,20+s*12,20-s*12,2)
   disk(dark,20,20,16);disk(gem,20,19,15);disk(body,21,20,14)
   ring(light,20,19,8,14);ring(gem,20,19,14,7);line(light,20,5,20,33)
   for(let [c,d] of [[B,2],[Y,1],[F,0]]){
    line(c,2,29+d,10,28+d,2);line(c,10,28+d,32,17+d,2);line(c,32,17+d,38,10+d,2)
   }
   star(8,12,2);star(33,18,3);break
 }
 case 'sr-keywords':{
   ring(dark,18,14,11,11,5);ring(G,18,13,11,11,4);ring(F,18,13,11,11,2)
   box(A,4,15,32,23);box(G,5,14,30,22);box(F,6,14,27,20)
   box(mid,7,16,26,18);box(body,8,17,24,15)
   for(let x of [9,29])for(let y of [18,29])box(Y,x,y,2,2)
   disk(light,20,22,6);poly(light,20,19,26,32,14,32)
   disk(INK,20,22,4);poly(INK,20,21,24,31,16,31)
   star(10,7,2);star(32,15,2);break
 }
 case 'sr-organic':{
   for(let [s,y] of [[1,8],[-1,14]]){
    poly(dark,20,y+12,20+s*4,y+3,20+s*18,y-1,20+s*15,y+9,20+s*8,y+14)
    poly(gem,20,y+12,20+s*5,y+4,20+s*17,y,20+s*12,y+9,20+s*7,y+12)
    poly('#4fe5ba',20,y+12,20+s*17,y,20+s*12,y+10,20+s*7,y+12)
    line(F,20,y+12,20+s*16,y+1)
   }
   line(G,19,9,19,32,3);line(Y,19,9,19,29);gemstone(20,7,5,7)
   poly(A,9,31,31,31,28,39,12,39);poly(G,10,31,29,31,26,37,13,37)
   trim(7,29,26,5);star(32,7,2);break
 }
 case 'sr-backlinks':{
   for(let [x,y] of [[9,10],[31,10],[20,30]]){
    line(A,x,y,20,17,5);line(G,x,y,20,17,4);line(F,x,y,20,17,2)
   }
   for(let [x,y] of [[9,10],[31,10],[20,30]]){
    disk(dark,x,y,9);disk(Y,x,y,8);disk(B,x,y,6);disk(mid,x,y,5)
    line(U,x-5,y-4,x-2,y-6);gemstone(x,y,3,4)
   }
   disk(A,20,17,5);disk(G,20,17,4);star(20,17,3);break
 }
 case 'sr-competitors':{
   for(let s of [-1,1]){
    const x=20+10*s,c=s>0?gem:Y,d=s>0?mid:B
    poly(dark,x-8*s,34,x+8*s,34,x+7*s,9,x+3*s,14,x-3*s,6,x-2*s,13,x-9*s,16,x-7*s,23,x-2*s,23)
    poly(d,x-7*s,33,x+7*s,33,x+6*s,12,x+3*s,16,x-2*s,9,x-s,14,x-8*s,17,x-6*s,22,x,22)
    poly(c,x+5*s,14,x+5*s,29,x,29,x+s,19,x-6*s,20,x-8*s,17,x-s,14)
    box(INK,x-2*s,16,2,2);line(c,x+5*s,25,x+8*s,27,2)
   }
   poly(F,22,1,17,11,20,11,18,16,25,7,22,7);star(21,26,2);break
 }
 case 'sr-audit':{
   disk(B,20,32,6);disk(Y,20,32,5);ring(Y,20,7,4,4,2)
   disk(B,20,19,12);disk(Y,20,18,11)
   poly(G,9,16,31,16,32,24,37,30,4,30,8,24)
   poly(Y,10,15,24,11,22,28,6,28,10,24)
   line(F,11,16,10,24,2);trim(3,28,35,5)
   for(let s of [-1,1]){line(light,20+s*14,12,20+s*17,8,2);line(icy,20+s*15,18,20+s*19,18,2)}
   box(dark,18,13,4,8);box(dark,18,23,4,3);star(12,11,2);break
 }
 case 'sr-position':{
   box(Y,18,2,2,23);poly(G,20,3,29,6,37,4,33,9,36,14,29,16,20,13)
   poly(ribbon,20,3,29,6,37,4,32,9,36,13,29,14,20,11);star(26,9,2,Y)
   poly(dark,0,37,9,23,12,25,19,13,29,26,32,23,40,37)
   poly(body,1,36,10,24,13,26,19,14,29,28,32,25,39,36)
   poly(gem,2,36,19,15,15,28,18,36);poly(mid,19,16,26,29,25,36,33,36)
   poly(F,10,26,19,14,27,25,22,23,19,26,16,22)
   disk(Y,19,2,2);star(8,16,2);break
 }
 case 'sr-traffic':{
   // A shooting star with a stepped trail.
   for(let i=0;i<4;i++){
    const x=[1,3,10,19][i],y=[18,28,35,38][i]
    line(dark,x,y,28,13,4);line([body,gem,Y,body][i],x,y,28,13,3)
    line([light,F,icy,gem][i],x,y,28,13)
   }
   const burst=(x,y,n,c)=>poly(c,x,y-n,x+3,y-4,x+n,y-3,x+5,y+2,x+7,y+n-2,x,y+6,x-8,y+n-2,x-5,y+2,x-n,y-3,x-4,y-5)
   burst(26,14,14,A);burst(26,13,13,G);burst(26,13,10,Y);star(26,13,5,F)
   star(10,7,2);star(33,30,2);break
 }
 case 'site-review':{
   for(let s of [-1,1]){
    poly(A,20,14,20+17*s,8,20+20*s,35,20,39)
    poly(G,20,13,20+17*s,8,20+19*s,33,20,37)
    poly(F,20,12,20+16*s,7,20+18*s,31,20,36)
    for(let i=0;i<5;i++)line('#d59063',20+4*s,15+i*4,20+14*s,12+i*4)
    for(let i=0;i<8;i++){
     const x=20+(i+1)*s,y=14-i*2
     disk(B,x,y,2);disk(Y,x,y-1,1);box(U,x,y-2)
    }
   }
   ring(Y,20,13,3,3,2);disk(A,20,23,10,11);disk(Y,20,22,10,11);disk(B,20,22,9,10)
   for(let i=0;i<14;i++)disk(F,20+8*Math.cos(i*Math.PI/7),22+9*Math.sin(i*Math.PI/7),1)
   disk(dark,20,22,7,8);disk(body,20,21,6,7);gemstone(20,21,6,7)
   star(16,17,2);star(31,7,2);break
 }
 default:scroll()
 }
 // A tight one-pixel contour and warm contact shadow separate the object
 // from the atmospheric landscape without smoothing any hard edges.
 for(const d of [W*2,W,-W,1,-1])for(let i=0;i<obj.length;i++)if(obj[i]&&i+d>=0&&i+d<obj.length)pixels[i+d]=d===W*2?dark:INK
 obj.forEach((c,i)=>pixels[i]=c)
 return pixels
}

function canvasFromPixels(pixels){
  const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H
  const ctx=canvas.getContext('2d')
  if(ctx){
   const image=ctx.createImageData(W,H),rgb=new Map()
   for(let i=0;i<pixels.length;i++){
    const c=pixels[i]
    if(!rgb.has(c)){const n=parseInt(c.slice(1),16);rgb.set(c,[n>>16,n>>8&255,n&255,255])}
    image.data.set(rgb.get(c),i*4)
   }
   ctx.putImageData(image,0,0)
   return canvas
  }
  return null
}

function render(pixels){
 if(typeof document!=='undefined'){
   const canvas=canvasFromPixels(pixels)
   if(canvas)return `<img class="spellArt" src="${canvas.toDataURL()}" width="80" height="56" alt="" draggable="false">`
 }
 const solids=new Map()
 for(let i=0;i<pixels.length;){
  const x=i%W,y=Math.floor(i/W),col=pixels[i];let w=1
  while(w+x<W&&pixels[i+w]===col)w++
  solids.set(col,(solids.get(col)||'')+`M${x} ${y}h${w}v1h-${w}z`)
  i+=w
 }
 return '<svg class="spellArt" aria-hidden="true" viewBox="0 0 80 56" shape-rendering="crispEdges">'+[...solids].map(([c,p])=>`<path fill="${c}" d="${p}"/>`).join('')+'</svg>'
}

function design(id,group){
 const g=Object.hasOwn(palettes,group)?group:'seo'
 const k=typeof id==='string'?id:''
 const prefix=k.split('-')[0]
 const suffix=k.startsWith(prefix+'-')?k.slice(prefix.length+1):k
 const name=specials.includes(k)?k:Object.hasOwn(decks,prefix)&&Object.hasOwn(decks[prefix],suffix)?decks[prefix][suffix]:'orb'
 const key=g+'-'+(name==='orb'?'orb':k)
 return [key,name,g]
}

// Small independent cache for canvas scenes. Consumers draw from these tiles
// without changing them or retaining a second atlas of all library images.
const tiles=new Map()
export function cardTile(id,group){
 const [key,name,g]=design(id,group)
 if(!tiles.has(key)){
   if(tiles.size>=8)tiles.delete(tiles.keys().next().value)
   tiles.set(key,canvasFromPixels(paint(key,name,g)))
 }
 return tiles.get(key)
}

export function cardArt(id,group){
 const [key,name,g]=design(id,group)
 if(!cache.has(key))cache.set(key,render(paint(key,name,g)))
 return cache.get(key)
}
