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

  function initialize(root) {
    const key=root.dataset.researchInteraction,svg=root.querySelector('.ri-scene');
    const input=root.querySelector('input'),output=root.querySelector('output'),detail=root.querySelector('.ri-detail');
    let width=0,shown=Number(input.value),frame=0;
    function draw(n) {
      if(!width)return;
      const {h,g}=key==='rock'?drawRocks(width,n):drawRiver(width,n);
      svg.setAttribute('viewBox',`0 0 ${width} ${h}`);svg.style.height=`${h}px`;
      svg.querySelector('g').replaceChildren(...g);
    }
    function update(next,animate=false) {
      const value=Math.max(0,Math.min(100,Number(next)));
      if(!Number.isFinite(value))return;
      const stage=key==='rock'?(value===0?'Initial landscape':'Erosion progresses'):(value===0?'Before rejuvenation':'Knickpoint migrating upstream');
      output.textContent=stage;input.setAttribute('aria-valuetext',stage);
      const text=key==='rock'?(value===0?'Contrasting starting slopes and rock strength.':'Gentle shale terrain loses more material in this illustration.'):(value===0?'A gentler river profile precedes renewed incision.':'A gentler upland remains above a steeper, incising reach.');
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
