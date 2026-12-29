"use strict";
/* Fragmentos de Kosei: código tomado del sitio original. Cada página usa solo la parte que tiene. */
(()=>{
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine=matchMedia('(pointer: fine)').matches;
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const C={paper:'#f6f5f1',sand:'#e0dcd1',mist:'#c8d1d9',lemon:'#e5e3bc',red:'#930500',ink:'#1b1817'};
if(reduce) $$('video').forEach(v=>{v.removeAttribute('autoplay');v.pause()});

if($('.hero')){
const hero=$('.hero'), hc=$('canvas',hero), hx=hc.getContext('2d');
let HW=0,HH=0,cell=36,hcols=0,hrows=0,cells=[],protect=[],mouse={x:-999,y:-999},heroScroll=0;
const hash=(i,j,s=0)=>{const v=Math.sin(i*127.1+j*311.7+s*74.7)*43758.5453;return v-Math.floor(v)};
const lerp=(a,b,t)=>a+(b-a)*t, sm=t=>t*t*(3-2*t);
function vnoise(x,y){const xi=Math.floor(x),yi=Math.floor(y),xf=sm(x-xi),yf=sm(y-yi);
  return lerp(lerp(hash(xi,yi,9),hash(xi+1,yi,9),xf),lerp(hash(xi,yi+1,9),hash(xi+1,yi+1,9),xf),yf)}
function heroSize(){
  const r=hero.getBoundingClientRect(), dpr=Math.min(devicePixelRatio||1,2);
  HW=r.width; HH=r.height; cell=HW<700?26:36;
  hc.width=HW*dpr; hc.height=HH*dpr; hx.setTransform(dpr,0,0,dpr,0,0);
  hcols=Math.ceil(HW/cell); hrows=Math.ceil(HH/cell); cells=[];
  for(let j=0;j<hrows;j++)for(let i=0;i<hcols;i++){
    const u=(i+.5)/hcols, v=(j+.5)/hrows;
    const base=(HW<700? u*.35+v*.85 : u*.62+v*.55)+(vnoise(u*3.2,v*3.2)-.5)*.5+(hash(i,j)-.5)*.1;
    cells.push({i,j,base,h1:hash(i,j,1),h2:hash(i,j,2),h3:hash(i,j,3),hold:0});
  }
  protect=$$('[data-protect]',hero).map(e=>{const b=e.getBoundingClientRect();return{l:b.left-r.left-8,t:b.top-r.top-8,r:b.right-r.left+8,b:b.bottom-r.top+8}});
  cells.forEach(c=>{const x=c.i*cell,y=c.j*cell;c.prot=protect.some(p=>x+cell>p.l&&x<p.r&&y+cell>p.t&&y<p.b)});
}
const tints=[C.mist,C.lemon,C.sand,C.mist];
function heroDraw(now){
  const t=now/1000;
  const T=.7+(reduce?0:Math.sin(t*.35)*.05+Math.sin(t*.9+1)*.02)-heroScroll*.45;
  hx.clearRect(0,0,HW,HH);
  const paper=new Path2D(), tint=[new Path2D(),new Path2D(),new Path2D(),new Path2D()], red=new Path2D();
  for(const c of cells){
    const x=c.i*cell,y=c.j*cell;
    let cover=c.base<T, tinted=false;
    const d=c.base-T;
    if(d<0&&d>-.09&&c.h2>.55){cover=false;tinted=true}
    if(d<0&&d>-.18&&c.h2<.08) cover=false;
    if(d>=0&&d<.16&&c.h2>.86) cover=true;
    if(!c.prot){
      const dx=x+cell/2-mouse.x, dy=y+cell/2-mouse.y;
      if(dx*dx+dy*dy<120*120&&c.h1>.2) c.hold=now+500+c.h3*900;
      if(c.hold>now){cover=false;tinted=c.h1>.82}
    } else cover=true;
    if(cover) paper.rect(x,y,cell+.5,cell+.5);
    else if(tinted) (c.h3>.93?red:tint[Math.floor(c.h3*4)]).rect(x,y,cell+.5,cell+.5);
  }
  hx.fillStyle=C.paper; hx.fill(paper);
  hx.globalAlpha=.88; tint.forEach((p,k)=>{hx.fillStyle=tints[k];hx.fill(p)});
  hx.globalAlpha=1; hx.fillStyle=C.red; hx.fill(red);
}
let heroVisible=true;
function heroLoop(now){ if(heroVisible) heroDraw(now); if(!reduce) requestAnimationFrame(heroLoop) }
hero.addEventListener('pointermove',e=>{const r=hero.getBoundingClientRect();mouse.x=e.clientX-r.left;mouse.y=e.clientY-r.top; if(reduce) heroDraw(performance.now())});
hero.addEventListener('pointerleave',()=>{mouse.x=mouse.y=-999});
new IntersectionObserver(es=>{heroVisible=es[0].isIntersecting}).observe(hero);
const resize=()=>{heroSize();heroDraw(performance.now())};
addEventListener('resize',resize); document.fonts?.ready.then(resize); resize();
if(!reduce) requestAnimationFrame(heroLoop);
}

/* ---------- tarjetas de vidrio con inclinación ---------- */
if(fine&&!reduce) $$('[data-tilt]').forEach(g=>{
  g.addEventListener('mousemove',e=>{const r=g.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;g.style.transform=`rotateY(${x*12}deg) rotateX(${-y*12}deg) translateZ(10px)`});
  g.addEventListener('mouseleave',()=>g.style.transform='');
});
})();
