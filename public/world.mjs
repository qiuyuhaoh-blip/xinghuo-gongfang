import {nightSky,forestWind,floorMist,dust} from './weather.mjs'
// All art lives on a 480 × 128 integer grid. Layers are painted once, then
// composited with a small set of hand-drawn animation cels at 12 frames/sec.
const W = 480, H = 128
const guild = ['seo', 'blog', 'ads']
const centers = [225, 317, 398]
const accents = ['#66f8ea', '#e1a9ff', '#ffbd63']
const ink = '#110f27'
const tau = 2 * Math.PI
const rng = seed => () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296)

function surface(w = W, h = H) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

// Canvas's built-in path fills antialias diagonals. Work in horizontal spans
// instead, including hard-edged diagonals on rooftops, fabric and sprite hair.
function painter(canvas) {
  const g = canvas.getContext('2d')
  g.imageSmoothingEnabled = false
  function rect(c, x, y, w = 1, h = 1) {
    g.fillStyle = c
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
  }
  function line(c, x, y, x2, y2) {
    const n = Math.max(Math.abs(x2-x), Math.abs(y2-y), 1)
    for (let i = 0; i <= n; i++) rect(c, x + (x2-x)*i/n, y + (y2-y)*i/n)
  }
  function poly(c, ...pts) {
    let min = Infinity, max = -Infinity
    for (let i = 1; i < pts.length; i += 2) {
      min = Math.min(min, pts[i])
      max = Math.max(max, pts[i])
    }
    for (let y = Math.ceil(min); y < max; y++) {
      const xs = []
      for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) {
        const a = pts[i+1], b = pts[j+1]
        if ((a > y) !== (b > y)) xs.push(Math.round(pts[i] + (pts[j]-pts[i]) * (y-a)/(b-a)))
      }
      xs.sort((a,b) => a-b)
      for (let k = 0; k < xs.length; k += 2) rect(c, xs[k], y, xs[k+1]-xs[k])
    }
  }
  function oval(c, x, y, rx, ry = rx) {
    for (let d = -ry; d <= ry; d++) {
      const r = Math.round(rx * Math.sqrt(1 - (d/(ry+.35))**2))
      rect(c, x-r, y+d, 2*r+1)
    }
  }
  function haze(c, x, y, r, a = 1) {
    const grad = g.createRadialGradient(x,y,0,x,y,r)
    grad.addColorStop(0,c)
    grad.addColorStop(1,c+'00')
    g.save()
    g.globalAlpha *= a
    rect(grad,x-r,y-r,r*2,r*2)
    g.restore()
  }
  function star(c,x,y,r = 2) {
    rect(c,x-r,y,2*r+1)
    rect(c,x,y-r,1,2*r+1)
    rect('#fffdec',x,y)
  }
  return { g, rect, line, poly, oval, haze, star }
}

function sky() {
  const c = surface(), { g, rect, oval, haze, star, line } = painter(c), rnd = rng(312509)
  const fill = g.createLinearGradient(0,0,0,94)
  for (const [t,col] of [[0,'#101437'],[.23,'#263367'],[.42,'#524985'],[.58,'#996199'],[.75,'#f29a98'],[1,'#ffb889']]) fill.addColorStop(t,col)
  rect(fill,0,0,W,H)
  // Two overlapped curtains, with a broken, luminescent lower edge.
  for (let i = 0; i < 2; i++) {
    for (let x = 108; x < W; x++) {
      const y = Math.floor(13 + i*6 + Math.sin(x*.031+1.7+i*.7)*8 + Math.sin(x*.061)*2)
      const h = Math.round(17 + 6*Math.sin(x*.14) + rnd()*4)
      const opacity = (.12 + .09*Math.sin(x*.032 + i*.5)) * (.78+rnd()*.22)
      for (let j = 0; j < h; j++) {
        if (y-j < 0) break
        g.globalAlpha = opacity * Math.pow(1-j/h,1.15) * (i ? .55 : 1.5)
        rect(i ? '#83d7f4' : '#39eac8',x,y-j)
      }
    }
  }
  g.globalAlpha = 1
  for (let i=0;i<205;i++) {
    const x = Math.floor(rnd()*W), y = Math.floor(rnd()*58)
    if (x < 160 && rnd() < .77) continue
    g.globalAlpha = (.2+rnd()*.78)*(1-y/90)
    rect(['#eef9ff','#fbe2ac','#b6c8ff'][i%3],x,y)
  }
  g.globalAlpha = 1
  for (const [x,y] of [[180,14],[232,29],[313,12],[413,33],[450,7],[104,21]]) star('#b2e9ff',x,y,1)
  const x = 367, y = 25
  haze('#9edff4',x,y,42,.5)
  oval('#8ab7ea37',x,y,24)
  oval('#aae8fa3f',x,y,19)
  for (let i=0;i<370;i++) {
    const a = rnd()*tau, r = 16+rnd()*11
    const xx = Math.round(x+Math.cos(a)*r), yy = Math.round(y+Math.sin(a)*r)
    if ((xx+yy)%2 === 0) rect('#9fe8fa45',xx,yy)
  }
  oval('#a6d5fc',x,y,14)
  oval('#dcf2f7',x,y-1,13)
  oval('#fffae0',x+1,y-2,12)
  for (const [u,v,w,h] of [[-8,4,2,1],[-6,6,2,2],[-3,7,2,1],[5,-4,2,2],[7,-6,1,1],[2,8,2,1],[-3,-8,2,1]]) oval('#d5e6e6',x+u,y+v,w,h)
  rect('#fffef1',x-2,y-11,6)
  line('#fcf4e4',x+8,y-9,x+9,y-8)
  return c
}

function cloud(p, x, y, size, hue, seed) {
  const {rect,oval} = p, rnd = rng(seed)
  const [base,light,edge] = hue
  rect(base,x,y,size,2)
  for (let i=0;i<6;i++) {
    const u = x + Math.floor((.08+.84*rnd())*size)
    const r = Math.floor(size*(.065+rnd()*.09))
    oval(base,u,y-1,r,Math.max(1,Math.floor(r*.54)))
    rect(base,u-r,y,2*r,2)
  }
  rect(light,x+4,y+2,Math.floor(size*.64))
  rect(light,x+size-10,y+1,15)
  rect(edge,x+11,y+3,Math.floor(size*.26))
  rect(edge,x-5,y+1,9)
  rect(light,x-10,y+3,3)
}

function pine(p,x,base,h,dark,light,seed) {
  const {rect,line,poly} = p, rnd = rng(seed)
  const y = base-h, trunk = Math.max(1,Math.floor(h/16))
  rect(dark,x-Math.floor(trunk/2),y,trunk,h)
  for (let j=1;j<8;j++) {
    const width = Math.max(1,Math.floor((j+2.5)*h*.023))
    const bot = Math.floor(y + h*(.05+j*.118))
    const top = Math.floor(bot-h*(.13+.02*j))
    const end = width-Math.floor(rnd()*width*.25)
    poly(dark,x,top,x+width,bot,x+width-2,bot-1,x+1,bot+2,x-end,bot)
    if (h > 17) {
      line(light,x,top,x-end,bot)
      rect(light,x-end,bot+1,2)
      if (h>36) {
        for (let k=0;k<3;k++) {
          const off = Math.floor((rnd()*2-1)*width)
          rect(dark,x+off,bot,1,Math.floor(rnd()*3)+1)
        }
        rect(light,x+width-2,bot-2,2)
        line(light,x-1,top+3,x-2,top+5)
      }
    }
  }
}

function valley() {
  const c=surface(),p=painter(c),{rect,poly,line,haze,oval} = p, rnd=rng(971)
  // Distant snowy ridges, overlapping in cooler, darker bands toward the path.
  const mountains = [
    [106,39,61],[162,50,43],[196,37,48],[245,49,44],[300,42,58],[334,51,40],[392,44,47],[435,34,55],[482,49,60]
  ]
  for (const [x,y,w] of mountains) {
    poly('#696399',x-w,84,x-w*.58,y+17,x-14,y+12,x-10,y+11,x,y,x+4,y+5,x+7,y+6,x+18,y+17,x+24,y+16,x+w,84)
    poly('#524f86',x,y,x+10,y+11,x+15,y+15,x+22,y+16,x+w,84,x+6,84,x-1,y+12,x+2,y+8)
    poly('#b99ac2',x,y,x-8,y+12,x-9,y+10,x-15,y+15,x-10,y+10)
    poly('#e0afc4',x,y,x+7,y+7,x+4,y+6,x+4,y+8,x-1,y+3,x-3,y+7,x-6,y+8)
    line('#8580a7',x-9,y+13,x-22,y+20)
  }
  haze('#f6949d',354,71,37,.56)
  for(let i=0;i<2;i++) {
    const color = ['#47467b','#343862'][i]
    for(let x=0;x<W;x++){
      const d = Math.sin(x*.031+1.4*i)*8+Math.sin(x*.076+2.1*i)*3 + rnd()*2
      const y = Math.floor(66+d+i*9)
      rect(color,x,y,1,100-y)
      if (x%3===0) pine(p,x,y+2,Math.floor(3+rnd()*6),color,color,441+x)
    }
  }
  // A narrow ribbon of water carries moonlight through the valley.
  poly('#596299',328,73,390,73,379,77,359,80,380,84,375,89,355,95,302,95,349,86,341,82,365,75)
  for(let i=0;i<36;i++) {
    const u=Math.floor(344+rnd()*33),v=Math.floor(73+rnd()*11)
    rect(i%4 ? '#9087b2':'#edaca9',u,v,Math.floor(2+rnd()*7))
  }
  // Observatory on the far ridge. Slate walls catch the last sunset.
  function tower(x,y,w,h,roof,lit,flag=false) {
    const a=x-Math.floor(w/2)
    rect('#272846',a,y,w,h)
    rect('#4e4c76',a+1,y+1,w-2,h-1)
    rect('#36345d',x+1,y+1,Math.floor(w/2)-1,h-1)
    rect('#987498',a+1,y+1,1,h-1)
    for(let v=y+4;v<y+h-2;v+=7) {
      for(let u=a+2;u<a+w-1;u+=4) {
        rect('#302448',u-1,v-1,3,4)
        rect(lit&&rnd()>.24?'#ffbd79':'#666d9c',u,v,1,2)
      }
      rect('#333051',a,v+4,w)
      rect('#836585',a+1,v+5,Math.floor(w*.4))
    }
    rect('#262747',a-1,y,w+2,2)
    rect('#94719a',a,y,w)
    poly('#222450',a-2,y,x-2,y-roof+4,x,y-roof,x+2,y-roof+4,a+w+2,y)
    poly('#3f497a',a-1,y-1,x,y-roof+2,x,y-1)
    line('#9f87ac',a-1,y-2,x,y-roof)
    rect('#e29484',x,y-roof-2,1,3)
    if(flag){
      rect('#362948',x,y-roof-8,1,7)
      rect('#ffd887',x,y-roof-9)
      poly('#e7736d',x+1,y-roof-8,x+6,y-roof-7,x+10,y-roof-8,x+7,y-roof-5,x+10,y-roof-4,x+4,y-roof-4,x+1,y-roof-5)
      rect('#ffbd78',x+1,y-roof-8,4)
    }
  }
  poly('#272b50',235,71,242,62,255,60,271,56,298,57,305,62,328,70,338,84,227,83)
  tower(249,53,7,14,10,false)
  tower(285,41,9,22,13,true)
  tower(263,41,11,22,16,true,true)
  tower(273,48,13,15,9,true)
  tower(255,52,8,12,10,true)
  tower(293,54,7,14,11,true)
  rect('#272949',246,60,55,5)
  for(let x=246;x<301;x+=4)rect('#55476a',x,58,2,4)
  tower(267,55,13,13,9,true)
  oval('#1b213e',267,62,3)
  rect('#1b213e',264,62,7,7)
  rect('#ffbd78',266,62,2,5)
  haze('#ffc17b',267,63,6,.45)
  for(let i=0;i<115;i++){
    const u=Math.floor(245+rnd()*63),v=Math.floor(65+rnd()*11)
    rect(['#363251','#373a60','#2b2e54'][i%3],u,v,1+Math.floor(rnd()*4),1+Math.floor(rnd()*2))
  }
  // Broken stone aqueduct runs down from the hill to the lake.
  for(let i=0;i<5;i++){
    const x=286+10*i,y=66+2*i
    rect('#292d54',x,y,10,3)
    rect('#56547a',x,y,10)
    rect('#292d54',x,y+2,2,18)
    rect('#292d54',x-1,y+2,4,3)
    rect('#292d54',x-2,y+2,6,2)
  }
  for(let i=0;i<2;i++){
    const pineT = i===0?'#282c54':'#181f3e',lit = i===0?'#4d4f79':'#2d3558'
    for(let x=-5;x<W+6;x+=2+Math.floor(rnd()*4)){
      const y = 90+i*7+Math.round(Math.sin(x*.058)*5)
      const h = Math.floor((8+rnd()*12)*(x > 329 && x < 380 ? .48 : 1))
      rect(pineT,x,y-3,6,114-y)
      pine(p,x,y,h,pineT,lit,x*135+1)
    }
  }
  for(const [x,y,h] of [[157,102,61],[174,100,39],[191,95,42],[199,100,23],[217,108,31],[240,107,37],[249,103,20],[304,106,40],[343,109,30],[375,107,28],[413,99,42],[423,101,30],[454,104,61],[469,104,86],[480,109,67]]){
    pine(p,x,y,h,'#121b35','#273250',x*21)
  }
  return c
}

function ground() {
  const c=surface(),p=painter(c),{rect,poly,line,oval,haze}=p, rnd=rng(9306)
  rect('#10182f',0,95,W,33)
  for(let i=0;i<400;i++) {
    const x=Math.floor(rnd()*W),y=Math.floor(91+rnd()*10)
    const leaf=['#1e3b4e','#1d3449','#244955','#183043'][i%4]
    oval(leaf,x,y,2+Math.floor(rnd()*5),2+Math.floor(rnd()*2))
    rect('#3a5e63',x-1,y-3,3)
    rect('#18314a',x+2,y,4,2)
  }
  for(let x=0;x<W;x++){
    const dy=Math.floor(rnd()*2)
    rect('#12162c',x,100,1,28)
    rect('#254052',x,99+dy,1,11)
    rect('#3f7567',x,101+dy,1,4)
    rect('#5fa574',x,103+dy,1,2)
    rect('#265457',x,106,1,2+Math.floor(rnd()*4))
    if(rnd()<.42)rect('#7cb77b',x,102+dy)
  }
  for(let row=0;row<3;row++){
    let x=-row*7
    while(x<W){
      const w=3+Math.floor(rnd()*11), y=109+Math.floor(rnd()*3)+row*6, h=3+Math.floor(rnd()*4)
      const mid=row===0?'#30304a':'#232440'
      rect(mid,x+1,y,w-2,h)
      rect(mid,x,y+1,w,h-2)
      rect(row===0?'#504259':'#353251',x+1,y,w-3)
      rect('#1b203b',x+1,y+h-2,w-2)
      if(rnd()>.45)rect('#41415c',x+2,y+2,2)
      x+=w+1
    }
  }
  for(let x=0;x<W;x+=2) {
    const depth=Math.floor(rnd()*6)
    rect('#21424e',x,106,2,depth)
    rect('#3e7163',x,106,2,Math.ceil(depth*.55))
    if(rnd()<.24)rect('#61965f',x+1,106,1,depth)
    if(rnd()<.05){
      const h=6+Math.floor(rnd()*10)
      for(let d=0;d<h;d+=2){
        rect('#27515a',x+(d%4===0?1:0),109+d,1,2)
        rect('#367264',x+(d%4===0?2:-1),109+d,2,1)
      }
    }
  }
  for(let i=0;i<90;i++){
    const x=Math.floor(rnd()*W),y=101+Math.floor(rnd()*5)
    line('#346758',x,y,x-2,y-3)
    line('#589163',x+1,y,x+2,y-4)
    rect('#a6b759',x+2,y-4)
  }
  for(const x of [183,190,201,246,279,289,340,346,360,367,417,427,443,459]) {
    for(let k=0;k<3;k++){
      const y=97+Math.floor(rnd()*6),u=x+Math.floor(rnd()*7)
      rect('#416755',u,y,1,104-y)
      const petal=['#f19c76','#ef9cc0','#a8a8ff','#67dccc'][(x+k)%4]
      rect(petal,u-1,y,3)
      rect(petal,u,y-1,1,2)
      rect('#fff3ad',u,y)
    }
  }
  // Amber lantern below a wooden direction marker, with climbing ivy.
  rect('#12152a',437,70,5,36)
  rect('#855747',438,70,3,34)
  rect('#bd835c',438,71,1,31)
  rect('#503141',440,73,1,30)
  rect('#f3ac63',438,70,3)
  poly('#120f28',426,73,447,73,454,78,448,83,426,83)
  poly('#955444',427,74,447,74,452,78,447,82,427,82)
  rect('#eaae6b',427,74,20)
  rect('#693d42',428,80,20)
  rect('#cd8358',433,76,9)
  rect('#ffcb70',444,76,2,4)
  rect('#ffcb70',446,77,2,2)
  rect('#6e4340',430,77,2,2)
  rect('#ffda7e',430,77)
  rect(ink,429,83,1,4)
  rect(ink,426,86,7,9)
  rect('#aa6438',427,87,5,7)
  rect('#ffb04b',428,88,3,5)
  rect('#fff7aa',428,89,2,3)
  rect('#f8cd7b',426,94,7)
  haze('#ff9741',429,90,14,.5)
  for(let v=83; v<104; v+=4) {
    const x=439+Math.round(Math.sin(v)*2)
    rect('#489063',x-1,v,2,3)
    rect('#74ac63',x,v,2)
  }
  // Camp fire pit and split cedar logs.
  oval('#11132c',264,105,17,3)
  for(let i=0;i<9;i++){
    const x=264+Math.round(12*Math.cos(i*tau/9)),y=103+Math.round(2.2*Math.sin(i*tau/9))
    oval('#363352',x,y,3,2)
    rect('#68617b',x-2,y-1,4)
    rect('#998181',x-1,y-2,2)
  }
  poly('#4b2530',253,98,272,102,275,105,256,103)
  poly('#9d4d34',253,98,272,102,272,104,253,100)
  poly('#693130',274,97,255,103,257,105,275,100)
  line('#e48348',257,102,274,97)
  oval('#e59253',256,103,2,1)
  oval('#bd673d',273,103,2,1)
  return c
}

function sprite(index, breathing, blink, sway) {
  const c=surface(54,52),p=painter(c),{g,rect:R,poly:P,oval:O,line:L}=p
  const colors=[
    ['#204868','#147f8e','#26b9ad','#6df1de','#deffed'],
    ['#362460','#604198','#9b62cf','#c99aed','#f7e3ff'],
    ['#8d3240','#c55032','#ea7834','#ffab49','#ffe695']
  ][index]
  const [deep,dark,mid,bright,shine]=colors
  const gold='#efad4e',pale='#ffe59b',skin='#ffd3a0',shade='#e99675',brown='#642f39'
  g.translate(26,5)
  // Blooms and shadows are outside the sprite. Boots and the hem stay planted.
  R('#423044',-7,36,6,5);R('#423044',2,36,6,5)
  R('#744035',-7,39,5,2);R('#744035',3,39,6,2)
  R('#b46b47',-7,38,5);R('#b46b47',3,38,5)
  R('#211934',-8,41,7);R('#211934',2,41,8)
  R(gold,-6,39,2);R(gold,4,39,2)
  P(deep,-6,21,6,21,11+sway,35,14+sway,37,5,38,3,37,-1,39,-14,37,-10,33)
  P(mid,-5,23,5,23,9,35,0,37,-10,35)
  P(dark,-9,36,-6,28,-4,27,-6,36)
  P(bright,5,25,8,31,10,36,5,35)
  R(gold,-7,35,13);R(pale,-5,35,3)
  if(index===2) {
    // A fluttering indigo scarf and a travel satchel.
    P('#5d3681',4,24,12,23,18,26+sway,23,24+sway,21,28+sway,23,31+sway,13,29,7,28)
    L('#de8ddd',9,24,19,27+sway)
    R('#783c30',-13,28,8,9);R('#c97c46',-12,28,7,6)
    R('#efb260',-12,28,7);R('#55303b',-11,32,5);R(pale,-10,32,2,2)
  }
  g.save();g.translate(0,breathing)
  R(dark,-8,23,16,10)
  R(mid,-5,25,10,8)
  R(bright,-1,26,2,7)
  R('#502638',-7,32,14,2)
  R(gold,-2,32,4,2)
  R('#844234',-1,32,2)
  O(mid,-9,28,3,4);O(mid,9,28,3,4)
  R(bright,-11,26,3,3);R(bright,8,26,2,3)
  O(shade,-10,31,2,2);O(shade,10,31,2,2)
  R(skin,-11,30,3,2);R(skin,9,30,3,2)
  if(index===0){
    // A crystal mounted on an uneven brass crook.
    R('#79523d',15,20,2,17);R('#e3a34c',15,20,1,16);R(pale,15,33,2)
    P('#cc7837',10,15,14,18,18,18,22,14,20,19,16,22,12,20)
    R(pale,14,20,5);R(gold,14,23,4,2)
    R(skin,13,28,4,3)
    const k=sway
    P('#209691',16,5+k,20,11+k,16,17+k,12,11+k)
    P('#68ffde',16,5+k,16,15+k,12,11+k)
    P('#d7fff3',16,5+k,18,10+k,14,11+k)
    R('#ffffff',15,8+k,1,3)
  }
  // Different hair shapes frame the three faces.
  const hair=['#b7693d','#7951ae','#a84931'][index]
  const fringe=['#ffbb5b','#d6a0fa','#ff9748'][index]
  const hairLight=['#ffe693','#fce5ff','#ffd37a'][index]
  O(hair,0,18,12,10)
  if(index===1) {
    O('#674193',-10,21,4,8);O('#674193',10,21,4,8)
    O('#9065c9',-11,23,3,6);O('#9065c9',11,23,3,6)
    R('#e0a3fe',-13,22,2,4);R('#e0a3fe',10,22,2,4)
    O('#ffbaf3',-11,26,2,1);O('#ffbaf3',11,26,2,1)
  }
  O(shade,0,19,10,7)
  R(shade,-11,17,22,5)
  O(skin,0,19,9,6)
  R(skin,-9,17,18,5)
  R('#ffebc1',-4,24,7)
  // Spiky fringe, strands with directional highlights.
  P(fringe,-11,11,9,10,11,16,10,21,7,18,6,14,3,17,1,14,-4,17,-3,14,-8,17,-10,22)
  R(hairLight,-8,13,4);R(hairLight,1,12,5)
  R('#f28976',-8,21,3);R('#f28976',6,21,3)
  for(const x of [-5,5]) {
    if(index===1){
      O('#8d4945',x,19,4,4);O('#ffdc89',x,19,3,4);O('#ffe2b3',x,19,3,3)
      R('#fffafa',x-2,17,2)
    }
    if(blink) {
      R('#321f36',x-1,20,3)
      R('#673442',x+(x<0?-2:2),19)
    } else {
      R('#311f39',x-1,17,3,4);R(ink,x-1,17,3,2)
      R(['#1e7e88','#814884','#86402e'][index],x-1,20,3)
      R('#fffff9',x-1,17)
      R('#ffffff',x+1,20)
    }
  }
  if(index===1)R('#97553c',-1,19,3)
  R(brown,-1,22,3)
  if(index!==1){R(brown,-2,21);R(brown,2,21)}
  if(index===2)R('#e77a65',0,23)
  R(deep,-7,25,14,2);R(bright,-5,25,10)
  O(gold,0,27,2,2);R(pale,-1,26,2);R(shine,0,27)
  if(index===0){
    // Bent wizard cap, gold piping and a faceted clasp.
    P(deep,-13,12,-7,4,-5,0,0,-2,7,-2,11,1,12,4,6,2,7,6,12,12)
    P(mid,-12,11,-6,3,-4,0,2,-1,8,0,4,1,4,6,8,10)
    P(bright,-10,9,-5,1,1,0,-3,2,-5,6)
    P(dark,-5,10,3,2,4,7,7,10)
    R(gold,-9,8,18,3);R(pale,-7,8,9)
    P(deep,-16,11,-9,9,9,9,16,12,16,14,6,15,-3,14,-16,14)
    R(mid,-14,11,26,2);R(bright,-10,10,17);R(shine,-12,11,4)
    P(gold,2,6,6,10,2,14,-2,10)
    P('#73ffe4',2,7,5,10,2,13,0,10)
    R('#fff9bc',1,9,2)
    R(pale,11,4,2,2)
  } else if(index===1){
    // A feather-tipped painter's beret.
    O(deep,-2,8,12,6)
    O(mid,-3,7,11,5)
    R(bright,-10,4,13,2);R(shine,-9,4,4)
    R('#643676',-10,10,19,3);R('#f1aa73',-8,11,16)
    O(gold,7,10,3,2);R(pale,6,9,2)
    P('#b16ec9',7,10,9,2,12,-1,18,-3,17,2,14,5,11,5,12,6)
    P('#ffdbc7',8,8,10,2,13,0,18,-3,15,1,15,3,12,3,13,4)
    L('#fff8eb',8,8,16,-1)
    // The open book has an inked gutter, real page edges and a ribbon.
    P('#4f243e',-11,26,-5,26,0,28,5,26,12,26,10,36,4,36,0,38,-4,36,-10,36)
    P('#fff0be',-10,26,-5,26,0,28,6,26,11,26,9,34,5,34,0,36,-4,34,-9,34)
    P('#e8bc86',0,28,6,26,11,26,9,34,5,34,0,36)
    R('#af6446',0,28,1,8)
    for(let y=28;y<=32;y+=2){
      R('#b88264',-8,y,3);R('#aa7457',-5,y+1,3)
      R('#ab7359',3,y+1,3);R('#c48464',6,y,3)
    }
    R('#db516f',4,32,2,5);R('#fc9c9c',4,32,1,4)
    R(skin,-11,31,3,3);R(skin,9,31,3,3)
  } else {
    // Orange courier's peaked hood, brass flight goggles and a sealed letter.
    P('#a94a33',-12,13,-14,1,-7,4,-2,2,5,3,13,0,12,15)
    P('#f48b34',-11,11,-13,2,-7,6,0,3,6,5,12,1,11,12)
    P('#ffde99',-11,5,-8,7,-10,10)
    P('#ffde99',10,4,10,9,7,7)
    R('#f7aa40',-8,5,17,7)
    R('#844130',-12,9,24,3)
    for(const x of [-5,5]){
      O('#653035',x,8,5,4)
      O(gold,x,8,4,3)
      O('#494365',x,8,3,2)
      R('#77c5d3',x-2,7,4,2);R('#eff8e0',x-2,7,2)
    }
    P('#b9432d',-12,12,10,12,13,14,-9,14)
    R('#ec7840',-10,12,19);R('#ffc36b',-8,12,9)
    R('#fae7bd',-7,25,14,2)
    L('#743734',-6,25,7,35);L('#f7bd64',-5,25,8,35)
    R('#aa693e',2,26,12,9)
    R('#fff2c7',2,26,12,8)
    L('#ce9a6a',2,26,8,30);L('#ce9a6a',13,26,8,30)
    R('#cf5147',7,29,3,3);R('#ffb666',7,29,2)
    R(skin,11,31,3,3)
  }
  g.restore()
  const outline=surface(54,52),ctx=outline.getContext('2d')
  for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1]])ctx.drawImage(c,x,y)
  ctx.globalCompositeOperation='source-in'
  ctx.fillStyle=ink
  ctx.fillRect(0,0,54,52)
  ctx.globalCompositeOperation='source-over'
  ctx.drawImage(c,0,0)
  return outline
}

/** Obtain a fresh transparent character portrait for a guild action. */
export function getGuildSprite(group) {
  const c = sprite(Math.max(0, guild.indexOf(group)), 0, false, 0)
  c.style.imageRendering = 'pixelated'
  c.setAttribute('aria-hidden', 'true')
  return c
}

function lightFire(p,t) {
  const {haze,rect,poly,oval} = p
  const k=t%6, sway=[0,1,2,1,-1,-2][k],tip=[0,1,3,1,0,2][k]
  haze('#ff6325',264,97,27+tip,.48)
  haze('#ffad3b',264,95,15,.74)
  oval('#dc492c',264,98,7,3)
  poly('#ef5727',256,99,255,95,257,89+sway,259,92,261,89,260+sway,80+tip,265+sway,86+tip,267,91,270,88-sway,270,93,272,91,271,98,268,101,260,101)
  poly('#ff9231',257,97,258,92,260,94,262,89,262+sway,84+tip,266,91,267,95,270,92,269,99,266,101,259,100)
  poly('#ffe65d',259,98,261,94,262,96,264-sway,89+tip,266,95,268,94,268,99,266,101,261,100)
  poly('#fff4ba',261,99,264,94+tip,266,99,265,101,262,101)
  for(let i=0;i<9;i++){
    const age=(t*2+7*i)%31,x=264+Math.round(Math.sin(i*2.3+t*.23)*(2+age*.28))
    const y=94-age
    rect(i%2?'#ffb035':'#ffea83',x,y,1,age<12?2:1)
  }
}

function cloudLayer() {
  const c=surface(584,76),p=painter(c)
  const haze=['#585387','#956c9f','#da8f9f']
  const high=['#454e81','#6972aa','#8e80b6']
  const streak=['#725b92','#ad789c','#e7a1a8']
  for(const [x,y,w,k] of [[125,33,54,high],[208,43,44,haze],[280,25,38,high],[326,40,32,haze],[381,43,49,haze],[426,21,57,high],[317,55,59,streak],[478,37,42,haze],[177,54,36,streak]]){
    cloud(p,x,y,w,k,791+x)
  }
  return c
}

function foregroundShade() {
  const c=surface(),{g,rect}=painter(c)
  const shade=g.createLinearGradient(0,0,224,0)
  for (const [t,a] of [[0,.84],[.35,.81],[.62,.76],[.73,.62],[.86,.29],[1,0]]) {
    shade.addColorStop(t,'rgba(10,14,35,'+a+')')
  }
  rect(shade,0,0,224,H)
  return c
}

/**
 * Mount a self-contained decorative panorama. A caller should also offer
 * keyboard-accessible equivalents for the three guild actions in the DOM.
 */
export function mountWorld(canvas,{onSelect}={}) {
  canvas.width=W
  canvas.height=H
  const {imageRendering,cursor}=canvas.style
  canvas.style.imageRendering='pixelated'
  const p=painter(canvas),{g,rect,line,poly,haze,oval,star}=p
  const back=sky(), middle=valley(), floor=ground(), clouds=cloudLayer(), shade=foregroundShade()
  const characters=new Map()
  const pref=window.matchMedia('(prefers-reduced-motion: reduce)')
  let selected=-1,hover=-1,enabled=true,alive=true,visible=true,t=0,timer=null
  function paint(){
    g.drawImage(back,0,0)
    nightSky(p,t/12,true)
    for(const [i,[x,y]] of [[197,9],[322,31],[343,8],[415,18],[384,48],[244,20],[175,39],[459,25],[76,10],[5,36]].entries()){
      const n=(t+13*i)%59
      if(n<19)star(n<9?'#fcf1b4':'#8fdbff',x,y,n>5&&n<12?2:1)
    }
    const streak=(t+89)%148
    if(streak<13){
      const x=335-streak*4,y=3+streak*2
      line('#819fd7',x+12,y-6,x+6,y-3)
      line('#a9daff',x+6,y-3,x,y)
      rect('#fffbe6',x,y,2)
    }
    const drift=Math.round(28*Math.sin(t/109))
    g.drawImage(clouds,drift,0)
    g.drawImage(middle,0,0)
    // Tiny fireflies and warm glints follow the hill, never crossing faces.
    for(let i=0;i<28;i++){
      const x=172+(i*131)%302+Math.round(4*Math.sin(t/19+i))
      const y=66+(i*19)%34+Math.round(4*Math.sin(t/12+i*3))
      const n=(t+i*11)%55
      if(n<30) {
        if(n>8&&n<24)haze(i%3?'#ffc66d':'#55e4c9',x,y,4,.4)
        rect(i%3?'#f9cf8d':'#6fede5',x,y)
      }
    }
    forestWind(p,t/12,true)
    g.drawImage(floor,0,0)
    g.drawImage(shade,0,0)
    haze('#ffa555',429,90,8+(t%3),.38)
    floorMist(p,t/12,106,"behind")
    lightFire(p,t)
    for(let i=0;i<3;i++){
      const x=centers[i],a=accents[i],picked=i===selected,over=i===hover
      oval('#11182b',x,106,16,2)
      if(picked||over) {
        haze(a,x,86,33,over ? .34 : .24)
        oval(a,x,106,15,1)
        oval('#18313d',x,106,12,1)
      }
      const phase=t+7*i
      const inhale=(phase%26)<13?0:1
      const blink=(t+13*i)%43===30
      const sway=[0,1,0,-1][Math.floor(phase/4)%4]
      const key=[i,inhale,blink,sway].join('/')
      if(!characters.has(key))characters.set(key,sprite(i,inhale,blink,sway))
      const step=(t+41*i)%132
      const hop=step<11?Math.sin(step*Math.PI/10):0
      const lift=(over?2:0)+Math.round(4*hop)
      dust(p,x,105,(step-10)/8,a)
      g.drawImage(characters.get(key),x-26,60-lift)
      if(i===0)haze('#80ffea',x+16,76+sway+inhale-lift,7,.28)
      if(i===1&&t%21<10)star('#ffd78d',x-15,84-Math.floor((t%21)*.6)-lift,t%21<4?2:1)
      if(picked||over) {
        const y=49-lift+Math.floor(1.5*Math.sin(t*.4))
        haze('#ffcd67',x,y,11,.34)
        poly(ink,x-7,y-3,x+7,y-3,x,y+6)
        poly('#de822e',x-6,y-2,x+6,y-2,x,y+5)
        poly('#ffdb6e',x-6,y-2,x+6,y-2,x,y+3)
        rect('#fffbd8',x-5,y-2,10)
        rect('#fff7dd',x-1,y-5,3)
      }
    }
    floorMist(p,t/12,106,"front")
  }
  function cycle() {
    timer=null
    if(!alive||!enabled||pref.matches||!visible||document.hidden)return
    t++
    paint()
    timer=window.setTimeout(cycle,1000/12)
  }
  function sync(){
    if(timer!==null)window.clearTimeout(timer)
    timer=null
    if(!alive)return
    if(enabled&&!pref.matches&&visible&&!document.hidden) timer=window.setTimeout(cycle,1000/12)
  }
  function hit(e){
    const b=canvas.getBoundingClientRect()
    if(!b.width||!b.height)return -1
    const x=(e.clientX-b.left)*W/b.width,y=(e.clientY-b.top)*H/b.height
    if(y<46||y>111)return -1
    return centers.findIndex(cx=>Math.abs(cx-x)<=24)
  }
  function setHover(i){
    if(i===hover)return
    hover=i
    canvas.style.cursor=i>=0&&onSelect?'pointer':cursor
    paint()
  }
  function move(e){if(e.pointerType!=='touch')setHover(hit(e))}
  function leave(){setHover(-1)}
  function choose(e){
    const i=hit(e)
    if(i>=0&&onSelect)onSelect(guild[i])
  }
  canvas.addEventListener('pointermove',move)
  canvas.addEventListener('pointerleave',leave)
  canvas.addEventListener('click',choose)
  pref.addEventListener('change',sync)
  document.addEventListener('visibilitychange',sync)
  const observer=typeof IntersectionObserver!=='undefined'?new IntersectionObserver(entries=>{
    visible=entries[entries.length-1].isIntersecting
    sync()
  }):null
  observer?.observe(canvas)
  paint()
  sync()
  return {
    setActive(group){
      if(!alive)return
      selected=guild.indexOf(group)
      paint()
    },
    setMotion(value){
      enabled=Boolean(value)
      sync()
    },
    destroy(){
      alive=false
      sync()
      observer?.disconnect()
      canvas.removeEventListener('pointermove',move)
      canvas.removeEventListener('pointerleave',leave)
      canvas.removeEventListener('click',choose)
      document.removeEventListener('visibilitychange',sync)
      pref.removeEventListener('change',sync)
      canvas.style.imageRendering=imageRendering
      canvas.style.cursor=cursor
      characters.clear()
    }
  }
}

// Shared pixel brushes and the three original guild characters for the spell stage.
export { painter, pine, rng, sprite, surface }
