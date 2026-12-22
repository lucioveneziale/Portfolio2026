"use strict";
/* ---------- sistema informativo: tarjetas de planes ---------- */
(()=>{
const root=document.getElementById('sistema'); if(!root) return;
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const hoverMQ=matchMedia('(hover: hover) and (pointer: fine)');
const RAMP=' .·:-=+*%#@'; // misma rampa que el ASCII de proyectos
const cs=getComputedStyle(document.documentElement);
const PAPER=cs.getPropertyValue('--paper').trim()||'#f6f5f1', RED=cs.getPropertyValue('--red').trim()||'#930500';
const hash=(i,j)=>{const v=Math.sin(i*127.1+j*311.7)*43758.5453;return v-Math.floor(v)};
const plans=[...root.querySelectorAll('.plan')];

const api=plans.map(plan=>{
  const btn=plan.querySelector('.plan-btn'), cv=plan.querySelector('.plan-ascii');
  const dens=parseFloat(plan.dataset.density)||.5;
  const st={open:false,pinned:false,visible:false,shown:0,raf:0,last:0,cols:0,rows:0,dpr:1,field:null};
  const CW=7, CH=11;

  function setup(){
    const r=cv.getBoundingClientRect(); if(!r.width) return false;
    st.dpr=Math.min(devicePixelRatio||1,2);
    cv.width=Math.round(r.width*st.dpr); cv.height=Math.round(r.height*st.dpr);
    st.cols=Math.floor(r.width/CW); st.rows=Math.floor(r.height/CH);
    st.field=new Float32Array(st.cols*st.rows);
    const asp=st.cols*CW/(st.rows*CH);
    for(let y=0;y<st.rows;y++)for(let x=0;x<st.cols;x++){
      const u=(x+.5)/st.cols, v=(y+.5)/st.rows;
      const dx=Math.abs(u-.8)*asp, dy=Math.abs(v-.5);
      const star=Math.max(0,1-(Math.sqrt(dx)+Math.sqrt(dy))*1.25); // destello
      st.field[y*st.cols+x]=Math.min(1,u*.72+star*1.1);              // degradado de trama
    }
    return true;
  }
  function draw(){
    if(!st.field) return;
    const k=cv.getContext('2d'), p=st.shown;
    k.setTransform(st.dpr,0,0,st.dpr,0,0);
    k.clearRect(0,0,cv.width,cv.height);
    k.font='500 10px "JetBrains Mono", monospace'; k.textBaseline='top';
    for(let y=0;y<st.rows;y++)for(let x=0;x<st.cols;x++){
      const h=hash(x,y), f=st.field[y*st.cols+x];
      let ch='', a=1, red=false;
      if(h<p){ const ci=Math.min(RAMP.length-1,Math.floor(Math.min(1,f*dens)*RAMP.length)); ch=RAMP[ci]; red=f*dens>.92; a=.85; }
      else if(h<p+.12&&p>0&&p<1){ ch=RAMP[1+Math.floor(hash(y+7,x+3+p*9)*(RAMP.length-1))]; a=.55; }
      else if(f>.6&&h>.62){ ch='·'; a=.28; }
      if(!ch||ch===' ') continue;
      k.globalAlpha=a; k.fillStyle=red?RED:PAPER;
      k.fillText(ch,x*CW,y*CH);
    }
    k.globalAlpha=1;
  }
  function tick(now){
    const target=st.open?1:0, dt=Math.min(64,now-(st.last||now)); st.last=now;
    st.shown+= Math.sign(target-st.shown)*dt/650;
    if((target-st.shown)*(target?1:-1)<=0) st.shown=target;
    draw();
    st.raf = st.shown!==target&&st.visible ? requestAnimationFrame(tick) : 0;
    if(!st.raf) st.last=0;
  }
  function animate(){
    cancelAnimationFrame(st.raf); st.raf=0; st.last=0;
    if(reduce||!st.visible){ st.shown=st.open?1:0; draw(); return; }
    st.raf=requestAnimationFrame(tick);
  }
  function set(open){
    if(st.open===open) return;
    st.open=open; btn.setAttribute('aria-expanded',String(open));
    plan.classList.toggle('is-open',open); animate();
  }
  function pin(p){ st.pinned=p; plan.classList.toggle('is-pinned',p); }

  btn.addEventListener('click',()=>{
    if(hoverMQ.matches){ pin(!st.pinned); set(st.pinned); }   // escritorio: clic/Enter/Espacio fija o libera
    else { set(!st.open); pin(st.open); }                    // táctil: un tap abre, otro cierra
  });
  plan.addEventListener('mouseenter',()=>{ if(hoverMQ.matches) set(true) });
  plan.addEventListener('mouseleave',()=>{ if(hoverMQ.matches&&!st.pinned) set(false) });

  return {plan,st,setup,draw,animate,close(){pin(false);set(false)}};
});

document.addEventListener('keydown',e=>{ if(e.key==='Escape') api.forEach(a=>a.st.open&&a.close()) });

const io=new IntersectionObserver(es=>es.forEach(e=>{
  const a=api.find(x=>x.plan===e.target); a.st.visible=e.isIntersecting;
  if(e.isIntersecting){ if(!a.st.field) a.setup(); a.animate(); }
}),{rootMargin:'60px'});
api.forEach(a=>io.observe(a.plan));

let rt=0;
addEventListener('resize',()=>{ clearTimeout(rt); rt=setTimeout(()=>api.forEach(a=>{ if(a.setup()) a.draw() }),150) });
document.fonts?.ready.then(()=>api.forEach(a=>{ if(a.st.field) a.draw() }));
})();
