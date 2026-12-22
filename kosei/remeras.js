"use strict";
/* ---------- merch: remeras en 3D (volumen + canto ASCII + estela de viento) ---------- */
(()=>{
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const TEX=window.KOSEI_MERCH||{};
const RAMP=' .:-=+*#%@';   // luz → carácter, para el canto y los bordes
const TRAIL='@#%*+=-:·.';  // la estela nace densa y se desarma al alejarse
const AUTO=reduce?0:26;    // grados por segundo cuando nadie la toca
const G=240;               // resolución de la malla (las texturas embebidas miden G×G)
const CW=7, CH=11;         // celda de carácter, en px CSS
const TILT=-7*Math.PI/180; // la vemos apenas desde arriba
const L=(()=>{const v=[-.45,-.55,.7],m=Math.hypot(...v);return v.map(x=>x/m)})();
const Hh=(()=>{const v=[L[0],L[1],L[2]+1],m=Math.hypot(...v);return v.map(x=>x/m)})();

function pixels(src){return new Promise(res=>{
  if(!src) return res(null);
  const im=new Image();
  im.onload=()=>{const c=document.createElement('canvas');c.width=c.height=G;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0,G,G);try{res(x.getImageData(0,0,G,G).data)}catch(_){res(null)}};
  im.onerror=()=>res(null); im.src=src;
})}

/* silueta → distancia al borde → volumen tipo almohadón (el torso queda más grueso que las mangas) */
let modelP=null;
function model(){ return modelP||(modelP=pixels(TEX.front).then(m=>{
  if(!m) return null;
  const N=G*G, ins=new Uint8Array(N), d=new Float32Array(N);
  for(let i=0;i<N;i++){ins[i]=m[i*4+3]>110?1:0; d[i]=ins[i]?1e9:0}
  for(let y=0;y<G;y++)for(let x=0;x<G;x++){const i=y*G+x;if(!ins[i])continue;
    if(x===0||y===0||x===G-1||y===G-1){d[i]=3;continue}
    d[i]=Math.min(d[i],d[i-1]+3,d[i-G]+3,d[i-G-1]+4,d[i-G+1]+4)}
  for(let y=G-1;y>=0;y--)for(let x=G-1;x>=0;x--){const i=y*G+x;if(!ins[i]||x===0||y===0||x===G-1||y===G-1)continue;
    d[i]=Math.min(d[i],d[i+1]+3,d[i+G]+3,d[i+G+1]+4,d[i+G-1]+4)}
  let dm=0; for(let i=0;i<N;i++){d[i]/=3; if(d[i]>dm) dm=d[i]}
  let t=new Float32Array(N); const H=G*.09;
  for(let i=0;i<N;i++) if(ins[i]) t[i]=H*Math.sqrt(Math.min(1,d[i]/(dm*.6)));
  for(let pass=0;pass<2;pass++){ // suavizado para que la tela no quede escalonada
    const o=new Float32Array(N);
    for(let y=1;y<G-1;y++)for(let x=1;x<G-1;x++){const i=y*G+x;if(!ins[i])continue;
      o[i]=(t[i-G-1]+t[i-G]+t[i-G+1]+t[i-1]+t[i]+t[i+1]+t[i+G-1]+t[i+G]+t[i+G+1])/9}
    t=o;
  }
  const idx=[],P=[];
  for(let y=1;y<G-1;y++)for(let x=1;x<G-1;x++){const i=y*G+x;if(!ins[i])continue;
    const tx=(t[i+1]-t[i-1])/2, ty=(t[i+G]-t[i-G])/2, inv=1/Math.sqrt(tx*tx+ty*ty+1);
    idx.push(i); P.push(x/G-.5,y/G-.5,t[i]/G,-tx*inv,-ty*inv,inv);
  }
  return {idx:Int32Array.from(idx),P:Float32Array.from(P),n:idx.length};
}))}

document.querySelectorAll('.stage').forEach(stage=>{
  const cv=stage.querySelector('canvas'), k=cv.getContext('2d');
  const floor=stage.querySelector('.floor'), angleOut=stage.querySelector('[data-angle]');
  const ink=cv.dataset.ink||'#1b1817';
  const cols=(stage.dataset.trail||'#930500,#1b1817').split(',');
  const off=document.createElement('canvas'), ok=off.getContext('2d');
  let M=null, colF=null, colB=null, B=0, img=null, buf=null, zb=null, lum=null, rim=null;
  let th=reduce?-28:-28, w=AUTO, dir=1, drag=false, lastX=0, lastT=0;
  let visible=false, raf=0, prev=0, acc=0, dpr=1, SW=0, SH=0;
  const parts=[]; let edges=[];

  Promise.all([model(),pixels(TEX[cv.dataset.front]),pixels(TEX[cv.dataset.back])]).then(([m,f,b])=>{
    if(!m||!f) return;
    M=m; colF=new Uint8Array(m.n*3); colB=new Uint8Array(m.n*3);
    for(let j=0;j<m.n;j++){
      const i=m.idx[j], x=i%G, y=(i/G)|0, fi=i*4, bi=(y*G+(G-1-x))*4; // el dorso se lee espejado
      colF[j*3]=f[fi]; colF[j*3+1]=f[fi+1]; colF[j*3+2]=f[fi+2];
      if(b&&b[bi+3]>110){colB[j*3]=b[bi];colB[j*3+1]=b[bi+1];colB[j*3+2]=b[bi+2]}
      else{colB[j*3]=f[fi]*.8;colB[j*3+1]=f[fi+1]*.8;colB[j*3+2]=f[fi+2]*.8}
    }
    size(); start();
  });

  function size(){
    const r=stage.getBoundingClientRect(); dpr=Math.min(devicePixelRatio||1,2);
    SW=r.width; SH=r.height; cv.width=Math.round(SW*dpr); cv.height=Math.round(SH*dpr);
    B=Math.max(300,Math.min(640,Math.round(SW*Math.min(dpr,1.5))));
    off.width=off.height=B; img=ok.createImageData(B,B);
    buf=new Uint32Array(img.data.buffer); zb=new Float32Array(B*B); lum=new Float32Array(B*B); rim=new Float32Array(B*B);
  }

  function render(){
    const n=M.n, P=M.P, s=B*.84, cx=B/2, cy=B*.5, f=2.6;
    const cY=Math.cos(th*Math.PI/180), sY=Math.sin(th*Math.PI/180), cX=Math.cos(TILT), sX=Math.sin(TILT);
    const sp=Math.max(2,Math.ceil(s/G*1.2));
    buf.fill(0); zb.fill(-1e9);
    for(let side=0;side<2;side++){
      const col=side?colB:colF, sg=side?-1:1;
      for(let j=0;j<n;j++){
        const o=j*6, x=P[o], y=P[o+1], z=P[o+2]*sg, nx=P[o+3], ny=P[o+4], nz=P[o+5]*sg;
        // giro en Y y leve inclinación en X
        const x1=x*cY+z*sY, z1=-x*sY+z*cY, y2=y*cX-z1*sX, z2=y*sX+z1*cX;
        const nx1=nx*cY+nz*sY, nz1=-nx*sY+nz*cY, ny2=ny*cX-nz1*sX, nz2=ny*sX+nz1*cX;
        if(nz2<-.2) continue; // cara que mira para atrás
        const kp=f/(f-z2), X=(cx+x1*kp*s)|0, Y=(cy+y2*kp*s)|0;
        const dif=Math.max(0,nx1*L[0]+ny2*L[1]+nz2*L[2]);
        const sp2=Math.pow(Math.max(0,nx1*Hh[0]+ny2*Hh[1]+nz2*Hh[2]),28)*.32;
        const sh=.38+.78*dif, gr=1-Math.abs(nz2);
        const r=Math.min(255,col[j*3]*sh+sp2*255), g=Math.min(255,col[j*3+1]*sh+sp2*255), b=Math.min(255,col[j*3+2]*sh+sp2*255);
        const c=(255<<24)|(b<<16)|(g<<8)|r, lv=(r*.3+g*.59+b*.11)/255;
        for(let dy=0;dy<sp;dy++){const yy=Y+dy; if(yy<0||yy>=B) continue;
          for(let dx=0;dx<sp;dx++){const xx=X+dx; if(xx<0||xx>=B) continue;
            const p=yy*B+xx; if(z2>zb[p]){zb[p]=z2;buf[p]=c;lum[p]=lv;rim[p]=gr}}}
      }
    }
    ok.putImageData(img,0,0);
  }

  function ascii(speed){
    // el canto (donde la tela se curva fuera de la vista) y la silueta se dibujan en ASCII;
    // cuanto más rápido gira, más parte de la remera se vuelve caracteres
    const thr=.62-Math.min(.4,speed/1400), sx=B/SW, sy=B/SH;
    k.font='600 11px "JetBrains Mono", ui-monospace, monospace'; k.textBaseline='middle'; k.textAlign='center';
    edges=[];
    const cxs=SW/2;
    for(let y=CH/2;y<SH;y+=CH)for(let x=CW/2;x<SW;x+=CW){
      const bx=(x*sx)|0, by=(y*sy)|0, p=by*B+bx;
      if(!buf[p]) continue;
      const st=Math.max(2,(CW*sx)|0);
      const edge=!buf[p-st]||!buf[p+st]||!buf[p-st*B]||!buf[p+st*B];
      if(edge) edges.push(x,y);
      const g=rim[p];
      if(!edge&&g<thr) continue;
      const v=edge?.95:Math.min(1,(g-thr)/(1-thr)*.7+.3);
      k.globalAlpha=edge?.9:v;
      k.fillStyle=(edge&&((x-cxs)*dir<0))||g>.93?'#930500':ink;
      k.fillText(RAMP[Math.max(1,Math.min(RAMP.length-1,Math.round((1-lum[p])*.6*(RAMP.length-1)+v*3)))],x,y);
    }
    k.globalAlpha=1;
  }

  function emit(speed){
    if(!edges.length) return;
    let bx=0,by=0,best=-1e9;
    for(let n=0;n<4;n++){ // preferimos el borde que queda atrás del movimiento
      const e=(Math.random()*edges.length/2|0)*2, sc=(SW/2-edges[e])*dir+Math.random()*40;
      if(sc>best){best=sc;bx=edges[e];by=edges[e+1]}
    }
    parts.push({x:bx,y:by,vx:-dir*(50+Math.random()*90+speed*.45),vy:(Math.random()-.5)*20,
      life:0,max:.7+Math.random()*1.1,seed:Math.random()*6.283,col:Math.random()<.7?cols[0]:cols[1]});
  }

  function frame(now){
    const dt=Math.min(.05,(now-(prev||now))/1000); prev=now;
    if(!drag){ w+=(AUTO*dir-w)*Math.min(1,dt*1.4); th+=w*dt }
    else w*=1-Math.min(1,dt*6);
    if(Math.abs(w)>1) dir=Math.sign(w);
    const speed=Math.abs(w);
    if(M){
      render();
      k.setTransform(dpr,0,0,dpr,0,0); k.clearRect(0,0,SW,SH);
      k.imageSmoothingEnabled=true; k.drawImage(off,0,0,SW,SH);
      ascii(speed);
      if(!reduce&&visible){ acc+=Math.min(520,30+speed*1.1)*dt; while(acc>=1&&parts.length<1200){acc--;emit(speed)} if(acc>=1)acc=0 }
      const t=now/1000;
      k.font='600 12px "JetBrains Mono", ui-monospace, monospace';
      for(let i=parts.length-1;i>=0;i--){
        const p=parts[i]; p.life+=dt;
        if(p.life>=p.max){parts.splice(i,1);continue}
        p.vy+=Math.sin(p.x*.02+t*3+p.seed)*95*dt; // ráfagas: ondula como viento
        p.vy*=1-dt*1.1; p.vx*=1-dt*.45;
        p.x+=p.vx*dt; p.y+=p.vy*dt;
        const q=p.life/p.max;
        k.globalAlpha=1-q*q; k.fillStyle=p.col;
        k.fillText(TRAIL[Math.min(TRAIL.length-1,Math.floor(q*TRAIL.length))],Math.round(p.x/CW)*CW,Math.round(p.y/CH)*CH);
      }
      k.globalAlpha=1;
      const c=Math.cos(th*Math.PI/180);
      if(floor) floor.style.setProperty('--fl',(.72+.28*Math.abs(c)).toFixed(3));
      if(angleOut) angleOut.textContent=String(Math.round(((th%360)+360)%360)).padStart(3,'0')+'°';
    }
    raf=(visible&&(!reduce||drag)||parts.length)?requestAnimationFrame(frame):0;
    if(!raf) prev=0;
  }
  function start(){ if(!raf){prev=0;raf=requestAnimationFrame(frame)} }

  // arrastrar (mouse o dedo); el scroll vertical en celular sigue funcionando
  stage.addEventListener('pointerdown',e=>{
    if(e.button>0) return;
    drag=true; lastX=e.clientX; lastT=performance.now();
    stage.setPointerCapture(e.pointerId); stage.classList.add('is-drag'); start();
  });
  stage.addEventListener('pointermove',e=>{
    if(!drag) return;
    const now=performance.now(), dx=e.clientX-lastX, dtm=Math.max(8,now-lastT);
    th+=dx*.5;
    w+=((dx*.5)/(dtm/1000)-w)*.45; w=Math.max(-720,Math.min(720,w));
    lastX=e.clientX; lastT=now;
  });
  const end=()=>{drag=false;stage.classList.remove('is-drag');start()};
  stage.addEventListener('pointerup',end);
  stage.addEventListener('pointercancel',end);
  stage.addEventListener('keydown',e=>{
    if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft') return;
    e.preventDefault(); const s=e.key==='ArrowRight'?1:-1;
    if(reduce) th+=s*30; else w=s*Math.min(720,(Math.sign(w)===s?Math.abs(w):0)+260);
    start();
  });

  new IntersectionObserver(es=>{visible=es[0].isIntersecting; if(visible&&M){size();start()}},{rootMargin:'80px'}).observe(stage);
  let rt=0; addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(()=>{if(M){size();start()}},150)});
});
})();
