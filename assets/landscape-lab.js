(() => {
  const root = document.getElementById('mountains-life-preview');
  if (!root) return;
  function initialize() {
  const svg = root.querySelector('.ml-landscape');
  const ground = root.querySelector('.ml-ground');
  const terrain = root.querySelector('.ml-terrain');
  const migration = root.querySelector('.ml-migration');
  const slider = root.querySelector('#ml-uplift');
  slider.disabled=false;
  const stageOutput = root.querySelector('#ml-stage');
  const detail = root.querySelector('#ml-stage-description');
  const description = root.querySelector('#ml-scene-description');
  const family = root.querySelector('.ml-family');
  const branches = root.querySelector('.ml-branches');
  const familyDescription = root.querySelector('#ml-family-description');
  const ns = 'http://www.w3.org/2000/svg';
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const stages = [
    ['Connected habitat', 'A connected ancestral population occupies the landscape.'],
    ['First isolation', 'A geographic barrier separates populations; divergence can follow.'],
    ['Local branching', 'Further local isolation produces distinct descendant species.'],
    ['Lowland dispersal', 'Descendant species can spread into nearby lowlands, retaining their identities.']
  ];
  let value = 45, displayed = 45, width = 0, height = 0, frame = 0, lastStage = -1;
  const clamp = n => Math.min(100, Math.max(0, Number(n)));
  const stageIndex = n => n < 20 ? 0 : n < 38 ? 1 : n < 90 ? 2 : 3;
  const nav=document.createElement('div');nav.className='interaction-stages';
  nav.setAttribute('role','group');nav.setAttribute('aria-label','Jump to a diversification stage');
  const stageButtons=stages.map(([name],i)=>{
    const button=document.createElement('button');button.type='button';
    const number=document.createElement('span');number.className='stage-number';number.textContent=String(i+1).padStart(2,'0');number.setAttribute('aria-hidden','true');
    const label=document.createElement('span');label.textContent=name;button.append(number,label);
    button.addEventListener('click',()=>setValue([0,28,62,100][i],true));nav.append(button);return button;
  });
  root.querySelector('.ml-control').before(nav);
  const node = (tag, attrs) => {
    const el = document.createElementNS(ns, tag);
    for (const [key, val] of Object.entries(attrs)) el.setAttribute(key, val);
    return el;
  };
  function elevation(x, y, amount) {
    const axis = .08 * Math.sin(y * 4.6);
    const ridge = Math.exp(-Math.pow((x - axis) / .33, 2));
    const peaks = .57 + .34 * Math.pow(Math.sin(y * 4.1 + .8), 2) + .13 * Math.cos(y * 8.2);
    const foothills = .13 * Math.exp(-Math.pow(x / .67, 2)) * (1 + Math.sin(y * 10 + x * 7));
    const ripples = .012 * Math.sin(x * 14 + y * 4) * Math.sin(y * 12 - x * 2);
    return .035 + ripples + amount * (ridge * peaks + foothills);
  }
  function point(x, y, z) {
    return [width * .5 + width * .278 * (x - y * .54), height * .61 + height * .45 * (x * .22 + y * .37) - height * .47 * z];
  }
  const coordinates = pts => pts.map(p => p.map(n => n.toFixed(2)).join(',')).join(' ');
  // A small illustrative genealogy, not a fit to the paper's speciation model.
  // Each leaf belongs to one local patch; descendants retain their identity on dispersal.
  const splits = [20,38,45,62,70,78,86];
  const colors = [
    'var(--viz-series-1)', 'var(--viz-series-1)', 'var(--viz-series-2)',
    'var(--viz-series-1)', 'var(--viz-series-3)', 'var(--viz-series-2)', 'var(--viz-series-5)',
    'var(--viz-series-1)', 'color-mix(in srgb,var(--viz-series-1) 55%,var(--viz-series-3))',
    'var(--viz-series-3)', 'color-mix(in srgb,var(--viz-series-3) 55%,var(--viz-series-6))',
    'var(--viz-series-2)', 'color-mix(in srgb,var(--viz-series-2) 55%,var(--viz-series-4))',
    'var(--viz-series-5)', 'color-mix(in srgb,var(--viz-series-5) 55%,var(--viz-series-6))'
  ];
  function speciesAt(leaf,n) {
    let id=0;
    for(let depth=0;depth<3;depth++) {
      if(n<splits[id])break;
      id=2*id+1+((leaf>>(2-depth))&1);
    }
    return id;
  }
  function shapeFor(id) {
    const clade=id>=7?Math.floor((id-7)/2):id>=3?id-3:id===2?2:0;
    return [clade,id>=7 && id%2===0];
  }
  function markerPath(x,y,r,kind) {
    return [
      `M ${x-r},${y} a ${r},${r} 0 1,0 ${r*2},0 a ${r},${r} 0 1,0 ${-r*2},0`,
      `M ${x},${y-r*1.25} l ${r*1.1},${r*2} h ${-r*2.2} Z`,
      `M ${x},${y-r*1.2} l ${r*1.2},${r*1.2} l ${-r*1.2},${r*1.2} l ${-r*1.2},${-r*1.2} Z`,
      `M ${x-r*.9},${y-r*.9} h ${r*1.8} v ${r*1.8} h ${-r*1.8} Z`
    ][kind];
  }
  function renderFamily(n) {
    family.setAttribute('viewBox',`0 0 ${width} 148`);
    const parts=[];
    function visit(id,depth,lo,hi,parent) {
      const x=width*(lo+hi+1)/16, y=12+depth*33;
      if(parent) parts.push(node('path',{d:`M ${parent.x},${parent.y} L ${x},${y}`,fill:'none',stroke:colors[id],'stroke-width':1.6}));
      const active=id>=7 || n<splits[id];
      if(active) {
        const [kind,inset]=shapeFor(id);
        parts.push(node('path',{d:markerPath(x,y,5,kind),fill:colors[id]}));
        if(inset)parts.push(node('circle',{cx:x,cy:y,r:1.5,fill:'var(--background)'}));
        const label=node('text',{x,y:y+21,'text-anchor':'middle','class':'text-small'});label.textContent=String(id+1);parts.push(label);
      } else {
        parts.push(node('circle',{cx:x,cy:y,r:2,fill:'var(--muted-foreground)'}));
        const mid=(lo+hi-1)/2;
        visit(id*2+1,depth+1,lo,mid,{x,y});visit(id*2+2,depth+1,mid+1,hi,{x,y});
      }
    }
    visit(0,0,0,7,null);branches.replaceChildren(...parts);
  }
  const cells = [];
  for (let row = 0; row < 25; row++) for (let col = 0; col < 29; col++) {
    const x = -1 + col * 2 / 29, y = -1 + row * 2 / 25;
    const poly = node('polygon', {});
    cells.push({x, y, poly, depth:(x + 1 / 29) * .22 + (y + 1 / 25) * .37});
  }
  const populations = [];
  for (let i = 0; i < 64; i++) {
    const leaf = i % 8, side=leaf<4?-1:1, band=leaf%4;
    const f = n => { const a = Math.sin(n * 78.233 + 12.9898) * 43758.5453; return a - Math.floor(a); };
    populations.push({leaf,side,band,x:side*(.08+f(i+1)*.72),y:-.92+band*.46+f(i+71)*.4,shape:node('path',{}),inset:node('circle',{})});
  }
  function render(n) {
    if (!width) return;
    const amount = n / 100;
    const edge = [];
    for(let i=0;i<=25;i++)edge.push([1,-1+i*2/25]);
    for(let i=1;i<=29;i++)edge.push([1-i*2/29,1]);
    const front = edge.map(([x,y])=>point(x,y,elevation(x,y,amount)));
    const base = edge.slice().reverse().map(([x,y])=>point(x,y,-.09));
    ground.replaceChildren(node('polygon', {
      points:coordinates([...front, ...base]),
      fill:'color-mix(in srgb,var(--foreground) 15%,var(--background))'
    }));
    const ordered = [];
    for (const c of cells) {
      const corners = [[c.x,c.y],[c.x+2/29,c.y],[c.x+2/29,c.y+2/25],[c.x,c.y+2/25]];
      const z = elevation(c.x+1/29,c.y+1/25,amount);
      const slope = elevation(c.x+.035,c.y,amount)-elevation(c.x-.035,c.y,amount);
      const shade = Math.min(33,Math.max(5,12 + slope * 52 + z * 8));
      c.poly.setAttribute('points', coordinates(corners.map(([x,y]) => point(x,y,elevation(x,y,amount)))));
      c.poly.setAttribute('fill', `color-mix(in srgb,var(--foreground) ${shade.toFixed(2)}%,var(--background))`);
      ordered.push({element:c.poly, depth:c.depth});
    }
    const expansion = Math.max(0,(amount-.9)/.1);
    for (const p of populations) {
      let x = p.x*(1-amount*.38)+p.side*amount*.16, y=p.y;
      if(Math.abs(p.x)<.4)x+=p.side*expansion*.42;
      x = Math.max(-.92,Math.min(.92,x));
      const pos = point(x,y,elevation(x,y,amount));
      const species=speciesAt(p.leaf,n), [kind,inset]=shapeFor(species);
      const size = width<450 ? 3.8 : 4.8;
      const [sx,sy] = [pos[0],pos[1]-size*.8];
      p.shape.setAttribute('d',markerPath(sx,sy,size,kind));
      p.shape.setAttribute('fill',colors[species]);
      p.shape.setAttribute('data-species',String(species+1));
      ordered.push({element:p.shape,depth:x*.22+y*.37+.014});
      if(inset) {
        p.inset.setAttribute('cx',sx);p.inset.setAttribute('cy',sy);p.inset.setAttribute('r',1.35);p.inset.setAttribute('fill','var(--background)');
        ordered.push({element:p.inset,depth:x*.22+y*.37+.0141});
      }
    }
    ordered.sort((a,b)=>a.depth-b.depth);
    terrain.replaceChildren(...ordered.map(item=>item.element));
    renderFamily(n);
    migration.replaceChildren();
    if (expansion>.05) {
      const a=point(.1,.58,elevation(.1,.58,amount)+.12), b=point(.89,.67,elevation(.89,.67,amount)+.12);
      const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2-height*.12];
      const angle=Math.atan2(b[1]-mid[1],b[0]-mid[0]);
      const h=7;
      const path=`M ${a[0]},${a[1]} Q ${mid[0]},${mid[1]} ${b[0]},${b[1]} M ${b[0]-h*Math.cos(angle-.55)},${b[1]-h*Math.sin(angle-.55)} L ${b[0]},${b[1]} L ${b[0]-h*Math.cos(angle+.55)},${b[1]-h*Math.sin(angle+.55)}`;
      migration.append(node('path',{d:path,fill:'none',stroke:'var(--foreground)','stroke-width':'1.4','stroke-linecap':'round','stroke-linejoin':'round'}));
    }
  }
  function updateLabels() {
    const index=stageIndex(value), [name,text]=stages[index];
    stageOutput.textContent=name;
    stageButtons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
    slider.setAttribute('aria-valuetext',name);
    if(index!==lastStage) {detail.textContent=text;lastStage=index;}
    const active=[...new Set(Array.from({length:8},(_,i)=>speciesAt(i,value)+1))];
    description.textContent=`Illustrative sequence, not model output. ${name}. ${text} Each color identifies one species; related shades and branching lines show ancestry. Species labels in this example: ${active.join(', ')}.`;
    familyDescription.textContent=`Illustrative genealogy. Currently shown species: ${active.join(', ')}. Connected branches show shared ancestry. Matching colors and symbols identify these species in the landscape. This is not a predicted species count.`;
  }
  function setValue(next,animate=false) {
    if(!Number.isFinite(Number(next)))return;
    value=clamp(next);slider.value=String(value);updateLabels();cancelAnimationFrame(frame);
    if(!animate||reducedMotion.matches) {displayed=value;render(displayed);return;}
    const start=displayed, target=value, started=performance.now();
    const step=now=>{const f=Math.min(1,(now-started)/180);displayed=start+(target-start)*(1-Math.pow(1-f,3));render(displayed);if(f<1)frame=requestAnimationFrame(step);};
    frame=requestAnimationFrame(step);
  }

  slider.addEventListener('input',()=>setValue(slider.value,true));

  new ResizeObserver(entries=>{
    const w=entries[0].contentRect.width;
    if(!w||Math.abs(w-width)<1)return;
    width=w;height=Math.max(230,Math.min(365,width*.52));
    svg.setAttribute('viewBox',`0 0 ${width} ${height}`);svg.style.height=`${height}px`;render(displayed);
  }).observe(root);
  setValue(45);
  }
  // Build the scene once, only when it is near the viewport. No idle animation loop.
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect();
        initialize();
      }
    }, {rootMargin:'200px'});
    observer.observe(root);
  } else initialize();
})();
