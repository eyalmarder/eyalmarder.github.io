(() => {
  'use strict';
  const ns='http://www.w3.org/2000/svg';
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function element(tag,attrs={},text) {
    const el=document.createElementNS(ns,tag);
    for(const [name,value] of Object.entries(attrs))el.setAttribute(name,value);
    if(text!==undefined)el.textContent=text;
    return el;
  }
  const points=arr=>arr.map(p=>p.map(n=>n.toFixed(2)).join(',')).join(' ');
  const text=(x,y,label,attrs={})=>element('text',{x,y,...attrs},label);
  function drawRocks(w,n) {
    const stack=w<560, h=stack?440:285, g=[];
    const panelW=stack?w:(w-28)/2, panelH=stack?215:h, progress=n/100;
    for(let j=0;j<2;j++) {
      const x0=stack?0:j*(panelW+28), y0=stack?j*225:0, l=x0+12, r=x0+panelW-12, bottom=y0+panelH-28;
      const top=y0+55, plotH=panelH-98;
      g.push(text(x0+panelW/2,y0+25,j?'Stronger intrusive rock':'Weak shale',{'text-anchor':'middle'}));
      const original=[],surface=[];
      for(let i=0;i<=60;i++) {
        const f=i/60, x=l+(r-l)*f;
        const z=j ? .42+.47*Math.sin(Math.PI*f)+.035*Math.sin(f*17) : .38+.19*Math.sin(Math.PI*f)+.025*Math.sin(f*16);
        const loss=progress*(j?.10:.27)*(.65+.35*Math.sin(Math.PI*f));
        original.push([x,top+(1-z)*plotH]);surface.push([x,top+(1-z+loss)*plotH]);
      }
      g.push(element('polygon',{points:points([...surface,[r,bottom],[l,bottom]]),fill:'color-mix(in srgb,var(--foreground) 9%,var(--background))'}));
      if(progress>.005)g.push(element('polygon',{points:points([...original,...surface.slice().reverse()]),fill:'color-mix(in srgb,var(--viz-series-2) 20%,var(--background))'}));
      g.push(element('polyline',{points:points(original),fill:'none',stroke:'var(--muted-foreground)','stroke-width':1.2,'stroke-dasharray':'4 4'}));
      g.push(element('polyline',{points:points(surface),fill:'none',stroke:'var(--viz-series-1)','stroke-width':2}));
      if(progress>.1) {
        const p=original[30], q=surface[30];
        if(q[1]-p[1]>8)g.push(element('line',{x1:p[0],y1:p[1]+3,x2:q[0],y2:q[1]-3,stroke:'var(--foreground)','stroke-width':1.2}));
        if(q[1]-p[1]>8)g.push(element('path',{d:`M ${q[0]-3} ${q[1]-7} L ${q[0]} ${q[1]-3} L ${q[0]+3} ${q[1]-7}`,fill:'none',stroke:'var(--foreground)','stroke-width':1.2}));
      }
      g.push(text(x0+panelW/2,y0+panelH-5,progress===0?(j?'Steeper terrain':'Gentler terrain'):(j?'Steeper · less removal':'Gentler · more removal'),{'text-anchor':'middle','class':'text-small'}));
    }
    return {h,g};
  }
  function drawRiver(w,n) {
    const h=310, l=18, r=w-18, progress=n/100, k=1-.72*progress, g=[];
    const original=[],current=[];
    const initial=x=>98+70*x;
    const incision=x=>x<=k?0:(x-k)/(1-k)*progress*72;
    for(let i=0;i<=100;i++) {
      const f=i/100, x=l+(r-l)*f;
      original.push([x,initial(f)]);current.push([x,initial(f)+incision(f)]);
    }
    g.push(element('polygon',{points:points([...current,[r,270],[l,270]]),fill:'color-mix(in srgb,var(--foreground) 9%,var(--background))'}));
    if(progress>0)g.push(element('polygon',{points:points([...original,...current.slice().reverse()]),fill:'color-mix(in srgb,var(--viz-series-2) 17%,var(--background))'}));
    g.push(element('polyline',{points:points(original),fill:'none',stroke:'var(--muted-foreground)','stroke-width':1.2,'stroke-dasharray':'4 4'}));
    g.push(element('polyline',{points:points(current),fill:'none',stroke:'var(--viz-series-1)','stroke-width':2.5}));
    g.push(text(l,294,'Upstream'),text(r,294,'Downstream',{'text-anchor':'end'}));
    if(progress>.02) {
      const x=l+(r-l)*k, y=initial(k);
      const labelX=Math.max(72,Math.min(w-72,x));
      g.push(element('circle',{cx:x,cy:y,r:4.5,fill:'var(--viz-series-2)'}));
      g.push(element('line',{x1:labelX,y1:53,x2:x,y2:y-9,stroke:'var(--muted-foreground)','stroke-width':1}));
      g.push(text(labelX,40,'Knickpoint',{'text-anchor':'middle'}));
      const arrowY=y+39, start=x+34, end=x-13;
      if(start<r)g.push(element('path',{d:`M ${start} ${arrowY} H ${end} M ${end+6} ${arrowY-4} L ${end} ${arrowY} L ${end+6} ${arrowY+4}`,fill:'none',stroke:'var(--foreground)','stroke-width':1.4}));
      g.push(text(l+5,224,'Relict upland',{'class':'text-small'}));
      g.push(text(r-5,256,'Incising reach',{'text-anchor':'end','class':'text-small'}));
    } else g.push(text(w/2,40,'Before renewed incision',{'text-anchor':'middle'}));
    return {h,g};
  }

  const initial=x=>.2+.62*(1-Math.pow(x,.6));
  // A dimensionless 1-D illustration. Fixed downstream datum and positive incision.
  // Uplift is an imposed moving or growing forcing; this is not an inversion of field data.
  function scenario(mode) {
    const count=81,dx=1/(count-1),dt=.01,base=Array.from({length:count},(_,i)=>initial(i*dx));
    let river=base.slice(),uplift=base.map(()=>0),terraces=[];
    const frames=[];
    for(let step=0;step<=100;step++) {
      const phase=step/100,center=mode==='migrate'?.35+.48*phase:.72;
      if(step>0) {
        const old=river.slice();
        for(let i=0;i<count;i++) {
          const x=i*dx,u=.5*(.2+.8*phase)*Math.exp(-Math.pow((x-center)/.55,2))*dt;
          uplift[i]+=u;
          if(i<count-1) {
            const slope=(old[i]-old[i+1])/dx,originalSlope=(base[i]-base[i+1])/dx;
            const erosion=Math.max(0,.65*Math.pow(.05+.95*x,.45)*(slope-originalSlope))*dt;
            river[i]=old[i]+u-erosion;
          }else river[i]=base[i];
        }
      }
      if([20,50,75].includes(step))terraces.push({profile:river.slice(),atUplift:uplift.slice()});
      frames.push({center,phase,river:river.slice(),surface:base.map((z,i)=>z+uplift[i]),terraces:terraces.map(t=>t.profile.map((z,i)=>z+uplift[i]-t.atUplift[i]))});
    }
    return frames;
  }
  let upliftScenarios;
  function drawColorado(w,n,mode) {
    upliftScenarios ||= {grow:scenario('grow'),migrate:scenario('migrate')};
    const h=365,l=14,r=w-14,data=upliftScenarios[mode][Math.round(n)],g=[];
    const at=(i,z)=>[l+(r-l)*i/80,232-z*150];
    const river=data.river.map((z,i)=>at(i,z)),surface=data.surface.map((z,i)=>at(i,z));
    g.push(text(l,22,'West'),text(r,22,'East',{'text-anchor':'end'}));
    g.push(element('polygon',{points:points([...river,[r,326],[l,326]]),fill:'color-mix(in srgb,var(--foreground) 9%,var(--background))'}));
    if(n>0)g.push(element('polygon',{points:points([...surface,...river.slice().reverse()]),fill:'color-mix(in srgb,var(--viz-series-2) 8%,var(--background))'}));
    g.push(element('polyline',{points:points(surface),fill:'none',stroke:'var(--muted-foreground)','stroke-width':1.2,'stroke-dasharray':'4 4'}));
    data.terraces.forEach((zs,k)=>{
      const segments=k===0?[[12,25],[43,55],[66,77]]:k===1?[[22,32],[52,62],[72,79]]:[[35,45],[60,70]];
      for(const [a,b] of segments)g.push(element('polyline',{points:points(zs.slice(a,b+1).map((z,j)=>at(a+j,z))),fill:'none',stroke:'var(--viz-series-2)','stroke-width':2.5}));
    });
    g.push(element('polyline',{points:points(river),fill:'none',stroke:'var(--viz-series-1)','stroke-width':2.5}));
    const cx=l+(r-l)*data.center;
    g.push(element('ellipse',{cx,cy:302,rx:(r-l)*.16,ry:17+data.phase*8,fill:'color-mix(in srgb,var(--viz-series-4) 25%,var(--background))'}));
    for(let j=0;j<9;j++) {
      const x=(j+.5)/9,a=(.2+.8*data.phase)*Math.exp(-Math.pow((x-data.center)/.55,2));
      if(a<.07)continue;
      const px=l+(r-l)*x,y0=285,y1=y0-a*38;
      g.push(element('path',{d:`M ${px} ${y0} V ${y1} M ${px-3} ${y1+5} L ${px} ${y1} L ${px+3} ${y1+5}`,fill:'none',stroke:'var(--viz-series-4)','stroke-width':1.3}));
    }
    g.push(text(w/2,352,mode==='migrate'?'Migrating uplift driver · schematic':'Growing uplift driver · schematic',{'text-anchor':'middle','class':'text-small'}));
    // Leaders point to the active river and a terrace at their actual plotted positions.
    const rp=river[22];g.push(text(l+6,62,'River profile',{'class':'text-small'}));
    g.push(element('line',{x1:l+45,y1:68,x2:rp[0],y2:rp[1]-6,stroke:'var(--muted-foreground)','stroke-width':1}));
    if(data.terraces.length) {
      const p=at(70,data.terraces[0][70]);
      g.push(text(r,62,'Older terrace',{'text-anchor':'end','class':'text-small'}));
      g.push(element('line',{x1:r-35,y1:68,x2:p[0],y2:p[1]-6,stroke:'var(--muted-foreground)','stroke-width':1}));
    }
    return {h,g};
  }
  function drawClimate(w,n) {
    const h=320,l=18,r=w-18,f=n/100,g=[],reference=[],selected=[];
    for(let i=0;i<=90;i++) {
      const x=i/90,shape=1-Math.pow(x,.6),px=l+(r-l)*x;
      reference.push([px,245-150*shape]);selected.push([px,245-(150-75*f)*shape]);
    }
    g.push(text(w/2,25,f<.3?'Drier climate':f>.7?'Wetter / more humid climate':'Intermediate climate',{'text-anchor':'middle'}));
    // Rain marks indicate only the climate setting, not rainfall measurements.
    const drops=4+Math.round(f*20);
    for(let i=0;i<drops;i++) {
      const x=l+(r-l)*(i+.5)/drops,y=46+(i%3)*8;
      g.push(element('line',{x1:x,y1:y,x2:x-2,y2:y+8,stroke:'var(--viz-series-1)','stroke-width':1.3}));
    }
    g.push(element('polygon',{points:points([...selected,[r,272],[l,272]]),fill:'color-mix(in srgb,var(--foreground) 9%,var(--background))'}));
    g.push(element('polyline',{points:points(reference),fill:'none',stroke:'var(--muted-foreground)','stroke-width':1.2,'stroke-dasharray':'4 4'}));
    g.push(element('polyline',{points:points(selected),fill:'none',stroke:'var(--viz-series-1)','stroke-width':2.5}));
    g.push(text(l,300,'Upstream'),text(r,300,'Downstream',{'text-anchor':'end'}));
    if(f>.15) {
      const i=32,p=reference[i],q=selected[i];
      g.push(element('path',{d:`M ${p[0]} ${p[1]+5} V ${q[1]-5} M ${q[0]-4} ${q[1]-11} L ${q[0]} ${q[1]-5} L ${q[0]+4} ${q[1]-11}`,fill:'none',stroke:'var(--foreground)','stroke-width':1.2}));
    }
    return {h,g};
  }

  function stageControls(root, labels, values, select) {
    const nav=document.createElement('div');
    nav.className='interaction-stages'+(labels.length===2?' two-stages':'');
    nav.setAttribute('role','group');nav.setAttribute('aria-label','Jump to an illustrative stage');
    const buttons=labels.map((label,i)=>{
      const button=document.createElement('button');button.type='button';
      const number=document.createElement('span');number.className='stage-number';number.textContent=String(i+1).padStart(2,'0');number.setAttribute('aria-hidden','true');
      const name=document.createElement('span');name.textContent=label;
      button.append(number,name);button.setAttribute('aria-pressed','false');
      button.addEventListener('click',()=>select(values[i]));nav.append(button);return button;
    });
    root.querySelector('.ri-label-row').before(nav);
    return index=>buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
  }

  function initializeColorado(root) {
    const svg=root.querySelector('.ri-scene'),input=root.querySelector('input');
    const output=root.querySelector('output'),detail=root.querySelector('.ri-detail');
    const play=root.querySelector('[data-play]'),modes=root.querySelectorAll('[data-uplift-mode]');
    let width=0,time=Number(input.value),mode='migrate',playing=false,frame=0,lastTick=0;
    const markStage=stageControls(root,['Uplift begins','River starts adjusting','Terraces record deformation','Older surfaces preserve the history'],[0,35,60,100],value=>{pause();time=value;update();});
    function draw() {
      if(!width)return;
      const {h,g}=drawColorado(width,time,mode);
      svg.setAttribute('viewBox',`0 0 ${width} ${h}`);svg.style.height=`${h}px`;
      svg.querySelector('g').replaceChildren(...g);
    }
    function update() {
      const stage=time<20?'Uplift begins':time<50?'River starts adjusting':time<75?'Terraces record deformation':'Older surfaces preserve the history';
      markStage(time<20?0:time<50?1:time<75?2:3);
      if(output.textContent!==stage)output.textContent=stage;
      input.value=String(Math.round(time));input.setAttribute('aria-valuetext',stage);
      const message=time<20?'Broad uplift begins to change the river gradient.':'The river incises while older terrace remnants move with the uplifting rock.';
      if(detail.textContent!==message)detail.textContent=message;
      draw();
    }
    function pause() {
      playing=false;cancelAnimationFrame(frame);
      play.textContent=reduced.matches?'Use slider':'Play';play.setAttribute('aria-pressed','false');
    }
    function tick(now) {
      if(!playing)return;
      if(now-lastTick>80) {
        time=Math.min(100,time+(now-lastTick)/180);lastTick=now;update();
        if(time>=100){pause();return;}
      }
      frame=requestAnimationFrame(tick);
    }
    play.addEventListener('click',()=>{
      if(playing){pause();return;}
      if(reduced.matches)return;
      if(time>=100){time=0;update();}
      playing=true;lastTick=performance.now();play.textContent='Pause';play.setAttribute('aria-pressed','true');
      frame=requestAnimationFrame(tick);
    });
    input.disabled=false;
    input.addEventListener('input',()=>{pause();time=Number(input.value);update();});
    for(const button of modes) {
      button.disabled=false;
      button.addEventListener('click',()=>{
        pause();mode=button.dataset.upliftMode;
        for(const other of modes)other.setAttribute('aria-pressed',String(other===button));
        draw();
      });
    }
    function syncReducedMotion(){pause();play.disabled=reduced.matches;}
    reduced.addEventListener('change',syncReducedMotion);syncReducedMotion();
    document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
    window.addEventListener('pagehide',pause);
    if('IntersectionObserver' in window)new IntersectionObserver(entries=>{
      if(!entries[0].isIntersecting)pause();
    }).observe(root);
    new ResizeObserver(entries=>{
      const next=entries[0].contentRect.width;
      if(next>0&&Math.abs(width-next)>1){width=next;draw();}
    }).observe(svg);
    update();
  }

  function initialize(root) {
    const key=root.dataset.researchInteraction,svg=root.querySelector('.ri-scene');
    if(key==='colorado'){initializeColorado(root);return;}
    const input=root.querySelector('input'),output=root.querySelector('output'),detail=root.querySelector('.ri-detail');
    let width=0,shown=Number(input.value),frame=0;
    const markStage=key==='river'?stageControls(root,['Before rejuvenation','Knickpoint migrating upstream'],[0,80],value=>{input.value=String(value);update(value,true);}):null;
    function draw(n) {
      if(!width)return;
      const {h,g}=key==='rock'?drawRocks(width,n):key==='climate'?drawClimate(width,n):drawRiver(width,n);
      svg.setAttribute('viewBox',`0 0 ${width} ${h}`);svg.style.height=`${h}px`;
      svg.querySelector('g').replaceChildren(...g);
    }
    function update(next,animate=false) {
      const value=Math.max(0,Math.min(100,Number(next)));
      if(!Number.isFinite(value))return;
      const stage=key==='rock'?(value===0?'Initial landscape':'Erosion progresses'):key==='climate'?(value<30?'Drier climate':value>70?'Wetter / more humid':'Intermediate climate'):(value===0?'Before rejuvenation':'Knickpoint migrating upstream');
      if(markStage)markStage(value===0?0:1);
      output.textContent=stage;input.setAttribute('aria-valuetext',stage);
      const text=key==='rock'?(value===0?'Contrasting starting slopes and rock strength.':'Gentle shale terrain loses more material in this illustration.'):key==='climate'?'Wetter settings can sustain the same erosion rate with lower river relief.':(value===0?'A gentler river profile precedes renewed incision.':'A gentler upland remains above a steeper, incising reach.');
      if(detail.textContent!==text)detail.textContent=text;
      cancelAnimationFrame(frame);
      if(!animate||reduced.matches){shown=value;draw(shown);return;}
      const start=shown,t0=performance.now();
      const step=now=>{const f=Math.min(1,(now-t0)/160);shown=start+(value-start)*(1-Math.pow(1-f,3));draw(shown);if(f<1)frame=requestAnimationFrame(step);};
      frame=requestAnimationFrame(step);
    }
    input.disabled=false;
    input.addEventListener('input',()=>update(input.value,true));
    new ResizeObserver(entries=>{
      const next=entries[0].contentRect.width;
      if(next>0 && Math.abs(width-next)>1){width=next;draw(shown);}
    }).observe(svg);
    update(input.value);
  }
  const roots=document.querySelectorAll('[data-research-interaction]');
  if('IntersectionObserver' in window) {
    const observer=new IntersectionObserver(entries=>{
      for(const entry of entries)if(entry.isIntersecting){observer.unobserve(entry.target);initialize(entry.target);}
    },{rootMargin:'200px'});
    roots.forEach(root=>observer.observe(root));
  }else roots.forEach(initialize);
})();
