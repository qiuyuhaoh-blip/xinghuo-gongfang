// Original 40 × 40 inventory icons. The small integer grid keeps highlights
// legible both at their native size and in the workbench's 72 px item slots.
const ink = '#0c1125'
const gold = '#f6ad40'
const lemon = '#ffe688'
const white = '#fffbe7'

function tools(canvas) {
  const g = canvas.getContext('2d')
  function r(c,x,y,w=1,h=1) {
    g.fillStyle=c
    g.fillRect(x,y,w,h)
  }
  function line(c,x,y,u,v) {
    const n=Math.max(1,Math.abs(u-x),Math.abs(v-y))
    for(let i=0;i<=n;i++) r(c,Math.round(x+(u-x)*i/n),Math.round(y+(v-y)*i/n))
  }
  function disk(c,x,y,a,b=a) {
    for(let i=-b;i<=b;i++) {
      const w=Math.round(a*Math.sqrt(1-(i/(b+.25))**2))
      r(c,x-w,y+i,w*2+1)
    }
  }
  function glint(x,y,c,n=2) {
    r(c,x-n,y,2*n+1)
    r(c,x,y-n,1,2*n+1)
    r(white,x,y)
  }
  // Horizontal slices of hand-drawn shapes, inclusive edges.
  function rows(c,y,...spans) {
    for(let i=0;i<spans.length;i+=2)r(c,spans[i],y+i/2,spans[i+1]-spans[i]+1)
  }
  return {r,line,disk,glint,rows}
}

function lens({r,line,disk,glint,rows}) {
  // Faceted grip, brass ferrules and a polished metal rim.
  for(let i=21;i<=34;i++) disk(ink,i,i+1,4)
  for(let i=22;i<=34;i++) disk('#253864',i,i,3)
  line('#26778d',20,23,32,35)
  line('#1c8c8d',22,22,34,34)
  line('#3fc8b6',23,21,35,33)
  line('#98f9d7',25,22,35,32)
  for(const i of [24,26,34]) {
    line('#9d4e37',i-2,i+4,i+4,i-2)
    line(gold,i-3,i+3,i+3,i-3)
    line(lemon,i,i,i+3,i-3)
    r(white,i+2,i-2)
  }
  disk(ink,15,16,13)
  disk('#1c536d',15,16,12)
  disk('#42b6a1',15,15,12)
  disk('#75f7dd',15,14,11)
  disk('#0e435d',15,15,10)
  disk('#216c7e',15,15,9)
  disk('#15365f',15,16,8)
  line('#a2fde9',5,9,10,4)
  r('#edfff7',10,4,6)
  line('#e6fff7',6,9,9,6)
  r('#baefde',4,11,1,5)
  line('#2fa897',6,21,10,25)
  line('#168e88',22,22,25,19)
  r('#88e6ce',11,25,6)
  line('#107775',22,9,25,12)
  // Emerald suspended in the glass.
  rows('#20c19c',7,15,15,14,16,13,17,12,18,11,19,10,20,9,21,9,21,10,20,11,19,12,18,13,17,14,16,15,15)
  for(let i=0;i<=6;i++) {
    r('#8bffe1',15-i,7+i,i+1)
    r('#38f6cc',15,7+i,i+1)
    r('#139f90',15,14+i,7-i)
    r('#54edbe',9+i,14+i,7-i)
  }
  line('#f7ffe5',15,8,10,13)
  line('#d7feec',10,13,19,13)
  line('#e3fff3',15,8,14,13)
  line('#93ffcc',14,14,15,19)
  r('#34bcb6',8,17,2)
  glint(24,6,white,2)
  glint(32,13,'#76e8db',2)
  glint(6,29,'#62dcb7',2)
  r('#fff8a2',34,20);r('#66dec0',12,34)
}

function tome({r,line,rows,glint}) {
  // A folded cover with a separate dark spine and gold corner plates.
  const shadow='#542879', binding='#8952c9'
  for(let x=2;x<37;x++) {
    const offset=Math.max(0,Math.floor((6-Math.abs(x-19))/2))
    r(ink,x,15+offset,1,18)
    r(shadow,x,15+offset,1,16)
    r(binding,x,15+offset,1,15)
    r('#b87bec',x,29+offset)
  }
  r('#dbabfc',3,17,1,11);r('#d99be8',35,17,1,11)
  for(const x of [2,33]) {
    r(gold,x,28,4,3);r(lemon,x,28,4)
    r('#8d4a4b',x,31,4)
    r(white,x+1,28)
  }
  r('#5a297c',17,30,5,5);r('#bb76ec',18,31,3,3)
  r(gold,18,31,3);r(gold,18,34,3)
  // Pages fan out from the gutter. The two sides catch different light.
  for(let x=4;x<=34;x++) {
    const d=Math.abs(x-19)
    const off=d>12?1:d>6?0:d>3?1:d>1?2:3
    const y=13+off
    r('#764750',x,y-1,1,17)
    r('#d98b55',x,y,1,15)
    r('#ffe4a0',x,y,1,14)
    r('#dfac72',x,y,1,13)
    r(x<19?'#fff0c7':'#f4cd8f',x,y,1,12)
    r(white,x,y)
    if(d<=1)r(x===19?'#b7765b':'#e3b66e',x,y,1,14)
  }
  r('#a96855',7,16,6);r('#e09a77',13,17,3)
  r('#d19263',7,19,6);r('#d19263',13,20,4)
  r('#d19263',7,21,4);r('#d19263',11,22,5)
  r('#c79a6e',24,23,5);r('#ae7659',28,22,4)
  r('#d85171',10,24,3,11);r('#ff8794',10,24,1,10)
  r('#a13860',12,26,1,8);r('#c83d61',10,35);r('#c83d61',12,35)
  // Ivory quill with lavender shadows, a notched vane, and an inked shaft.
  rows(ink,1,31,35,29,35,27,35,25,35,24,35,23,34,23,34,22,33,22,31,21,33,21,32,21,31,20,29,20,28,20,27,20,26,20,24,20,23,20,22,20,21)
  rows('#a679d8',2,31,34,29,34,27,34,25,34,24,34,24,33,23,33,23,31,23,29,22,32,22,31,22,29,21,27,21,26,21,25,21,24,21,23,21,21)
  rows('#f4c6e9',2,32,34,30,34,28,33,26,33,25,32,24,30,24,30,24,29,23,27,23,27,22,26,22,25,22,24,22,23,22,22)
  rows(white,3,30,33,28,31,26,30,25,29,25,28,25,27,24,26,24,25,23,24,23,23)
  line('#fff3cf',24,15,32,5)
  line('#f5e5ff',24,14,30,11);line('#ffdcf0',25,13,29,11)
  line('#5c3169',19,24,29,9);line('#e1954a',19,23,25,14)
  line(lemon,20,21,24,15)
  r('#763e94',18,24,2,2);r('#bd71cf',18,24)
  glint(7,8,'#ddabff',2);glint(34,13,white,2)
  glint(15,4,'#bf87ee',1);glint(30,35,'#ffc1f4',1)
}

function herald({r,line,disk,glint,rows}) {
  // Leather handle, bracket and a short gold mouthpiece.
  rows(ink,23,8,16,8,17,8,17,9,18,9,18,10,19,10,19,11,20,11,20,12,21,12,21,13,20,13,18,14,16)
  for(let i=0;i<10;i++) {
    const x=10+(i>>1)
    r('#94353e',x,25+i,6)
    r('#de5535',x,25+i,4)
    r('#ff9051',x,25+i,2)
  }
  line('#7b3241',13,33,18,30)
  line(gold,13,34,19,31);line(lemon,13,33,18,31)
  r(ink,1,20,10,8);r('#ab502e',2,21,7,6)
  r(gold,2,21,6,4);r(lemon,2,21,6,2);r(white,2,22,2,2)
  r('#ff9d3f',4,24,4,2)
  r(ink,5,18,10,10);r('#a6383a',6,19,9,8)
  r('#f16d33',6,20,10,5);r('#ffb74a',7,19,7,3)
  r(white,7,20,2);r(gold,7,25,5)
  // The red bell flares towards the top-right.
  for(let i=0;i<17;i++){
    const x=11+i,y=18-Math.floor(i*.82),bottom=26+Math.floor(i*.24)
    r(ink,x,y-1,1,bottom-y+3)
    r('#a93637',x,y,1,bottom-y+1)
    r('#e84b2b',x,y,1,bottom-y-2)
    r('#ff8536',x,y,1,Math.floor((bottom-y)*.52))
    r('#ffb455',x,y,1,3)
    r('#ffe39a',x,y,1,1)
  }
  line('#ffd785',14,19,21,15)
  line('#fa6728',14,23,22,23)
  line('#97353c',10,19,13,28);line(gold,11,18,14,27);line(lemon,12,18,15,27)
  // Slightly tilted rim with a dark inner cone.
  for(let j=-12;j<=12;j++){
    const x=27+Math.round(j*.29),y=17+j
    const half=Math.round(6*Math.sqrt(1-j*j/151))
    r(ink,x-half-1,y,half*2+3)
    r('#bd5e32',x-half,y,half*2+1)
    r(j<4?lemon:gold,x-half,y,half*2)
    if(half>=3)r('#9d363b',x-half+2,y,half*2-3)
    if(half>=4)r('#492143',x-half+3,y,half*2-5)
    if(half>=5)r('#773041',x-half+3,y,3)
    if(j<-4)r(white,x-half,y,2)
  }
  disk('#dc5835',27,18,2,3)
  r('#fda049',26,16,2,2)
  r('#fff9a5',23,8,2);r(white,24,9)
  line('#fbe379',32,9,35,6);line('#ff9f4b',34,14,37,13)
  line('#ffce62',35,19,38,20)
  // A tiny pair of ascending notes.
  r('#f78f56',7,7,2,6);r('#ffbf62',8,6,6,2);r('#ffc56e',13,5,2,6)
  r(white,8,6,3);r(lemon,12,5,3)
  disk('#ffd571',6,13,2,1);disk('#fff1a0',12,11,2,1)
  glint(19,5,'#ffcf61',2);glint(34,32,'#ff9d51',2)
  r('#ffcd86',5,32);r('#f08b4c',25,35)
}

export function getRelic(group) {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=40
  canvas.style.imageRendering='pixelated'
  canvas.setAttribute('aria-hidden','true')
  const paint=group==='blog'?tome:group==='ads'?herald:lens
  paint(tools(canvas))
  return canvas
}
