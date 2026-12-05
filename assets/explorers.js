(() => {
  'use strict';
  const data = window.ATLAS_CONTENT, ui = window.ATLAS_UI;
  if (!data || !ui) return;
  const outputs = new Map(data.outputs.map(p => [p.id, p]));
  const root = document.body.dataset.root || '';
  const connections = data.atlasConnections || [];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  function link(text, href, external = false) {
    const node = element('a', 'text-link', text);
    node.href = href;
    if (external) { node.target = '_blank'; node.rel = 'noopener noreferrer'; }
    return node;
  }
  function launchFigure(id) {
    const figure = data.publishedFigures[id];
    if (!figure?.guide || outputs.get(figure.sourceId)?.status !== 'Published') return;
    ui.openFigure({label:figure.title, figure:{...figure, src:root + figure.src}});
  }

  // Zoom and pan the original image and its guide as a single coordinate system.
  document.addEventListener('atlas:figure-open', event => {
    const {figure, dialog} = event.detail;
    const container = dialog.querySelector('figure');
    const img = container.querySelector('img'), caption = container.querySelector('figcaption');
    const guide = figure.guide;
    dialog.classList.toggle('has-figure-guide', Boolean(guide));
    dialog.classList.add('has-figure-viewer');

    const layout = element('div', 'figure-viewer-layout');
    const main = element('div', 'figure-viewer-main');
    const toolbar = element('div', 'figure-viewer-toolbar');
    toolbar.setAttribute('role', 'group');
    toolbar.setAttribute('aria-label', 'Figure magnification');
    const button = (label, action, className = '') => {
      const node = element('button', 'viewer-button ' + className, label);
      node.type = 'button'; node.addEventListener('click', action); return node;
    };
    const zoomOut = button('−', () => zoom(scale / 1.4));
    const zoomIn = button('+', () => zoom(scale * 1.4));
    zoomOut.setAttribute('aria-label', 'Zoom out');
    zoomIn.setAttribute('aria-label', 'Zoom in');
    const level = element('output', 'viewer-level', '100%');
    level.setAttribute('aria-live', 'polite');
    level.setAttribute('aria-label', 'Magnification relative to fitted figure');
    const fit = button('Fit figure', () => {setFocus(-1); dialog.scrollTop = 0;});
    toolbar.append(zoomOut, level, zoomIn, fit);

    const viewport = element('div', 'figure-viewport');
    viewport.tabIndex = 0;
    viewport.setAttribute('role', 'region');
    viewport.setAttribute('aria-label', 'Zoomable figure. Use plus and minus to zoom, arrow keys to pan, and zero to fit.');
    const stage = element('div', 'figure-pan-stage');
    const artwork = element('div', 'guide-artwork');
    img.draggable = false;
    artwork.append(img); stage.append(artwork); viewport.append(stage);
    const hint = element('p', 'viewer-hint', 'Drag or swipe to pan when enlarged · + / − to zoom · 0 to fit');
    main.append(toolbar, viewport, hint);
    layout.append(main);

    let scale = 1, baseW = 0, baseH = 0, offsetX = 0, offsetY = 0, selected = -1;
    let focusZoom = false, lastWidth = 0, lastHeight = 0;
    const ns = 'http://www.w3.org/2000/svg';
    const overlay = document.createElementNS(ns, 'svg');
    overlay.setAttribute('viewBox', '0 0 100 100');
    overlay.setAttribute('preserveAspectRatio', 'none');
    overlay.setAttribute('aria-hidden', 'true');
    overlay.classList.add('guide-overlay');
    const frames = ['guide-focus-halo', 'guide-focus-frame'].map(className => {
      const rect = document.createElementNS(ns, 'rect');
      rect.setAttribute('class', className); rect.setAttribute('fill', 'none');
      rect.setAttribute('vector-effect', 'non-scaling-stroke'); overlay.append(rect); return rect;
    });
    overlay.hidden = true; overlay.setAttribute('hidden', ''); artwork.append(overlay);
    let choices, explanation, heading, description, detailZoom;
    const buttons = [];
    if (guide) {
      const aside = element('details', 'figure-guide viewer-guide');
      aside.open = !matchMedia('(max-width: 760px)').matches;
      aside.append(element('summary', '', 'Read the figure'));
      aside.append(element('p', 'guide-question', guide.question));
      choices = element('div', 'guide-choices');
      choices.setAttribute('role', 'group'); choices.setAttribute('aria-label', 'Choose a figure focus');
      explanation = element('div', 'guide-explanation');
      explanation.setAttribute('aria-live', 'polite'); explanation.setAttribute('aria-atomic', 'true');
      heading = element('h3'); description = element('p');
      explanation.append(heading, description);
      ['Whole figure', ...guide.steps.map(step => step.label)].forEach((label, i) => {
        const choice = button(label, () => setFocus(i - 1), 'guide-choice');
        choices.append(choice); buttons.push(choice);
      });
      detailZoom = button('Zoom to this detail', () => {
        focusZoom = true; zoomToFocus();
        dialog.scrollTop = 0;
      }, 'viewer-detail-zoom');
      detailZoom.hidden = true;
      aside.append(choices, explanation, detailZoom);
      layout.append(aside);
    }
    container.replaceChildren(layout, caption);

    function paint() {
      const vw = viewport.clientWidth, vh = viewport.clientHeight;
      const aw = baseW * scale, ah = baseH * scale;
      const sw = Math.max(vw, aw + 24), sh = Math.max(vh, ah + 24);
      stage.style.width = sw + 'px'; stage.style.height = sh + 'px';
      offsetX = (sw - aw) / 2; offsetY = (sh - ah) / 2;
      Object.assign(artwork.style, {width:aw+'px', height:ah+'px', left:offsetX+'px', top:offsetY+'px'});
      level.textContent = Math.round(scale * 100) + '%';
      zoomOut.disabled = scale <= 1.001; zoomIn.disabled = scale >= 7.999;
      viewport.classList.toggle('is-enlarged', scale > 1.001);
    }
    function zoom(next, anchor) {
      if (!baseW) return;
      const at = anchor || {x:viewport.clientWidth/2, y:viewport.clientHeight/2};
      const x = (viewport.scrollLeft + at.x - offsetX) / scale;
      const y = (viewport.scrollTop + at.y - offsetY) / scale;
      scale = Math.max(1, Math.min(8, next)); focusZoom = false; paint();
      viewport.scrollLeft = x * scale + offsetX - at.x;
      viewport.scrollTop = y * scale + offsetY - at.y;
    }
    function fitFigure() {
      scale = 1; focusZoom = false; paint(); viewport.scrollLeft = 0; viewport.scrollTop = 0;
    }
    function zoomToFocus() {
      if (selected < 0 || !baseW) return;
      const [x, y, w, h] = guide.steps[selected].focus;
      scale = Math.max(1.6, Math.min(8, .85 * Math.min(viewport.clientWidth/(baseW*w/100), viewport.clientHeight/(baseH*h/100))));
      paint();
      viewport.scrollLeft = offsetX + baseW * scale * (x + w/2) / 100 - viewport.clientWidth/2;
      viewport.scrollTop = offsetY + baseH * scale * (y + h/2) / 100 - viewport.clientHeight/2;
    }
    function setFocus(index) {
      selected = index; fitFigure();
      buttons.forEach((b,i) => b.setAttribute('aria-pressed', String(i - 1 === index)));
      overlay.toggleAttribute('hidden', index < 0);
      if (!guide) return;
      explanation.hidden = index < 0; detailZoom.hidden = index < 0;
      if (index < 0) return;
      const step = guide.steps[index];
      heading.textContent = step.title; description.textContent = step.text;
      frames.forEach(rect => ['x','y','width','height'].forEach((attr,i) => rect.setAttribute(attr, String(step.focus[i]))));
    }
    function measure() {
      if (!dialog.open) return;
      const vw = viewport.clientWidth, vh = viewport.clientHeight;
      const iw = figure.width || img.naturalWidth, ih = figure.height || img.naturalHeight;
      if (!vw || !vh || !iw || !ih || (vw === lastWidth && vh === lastHeight && baseW)) return;
      const cx = baseW ? (viewport.scrollLeft + lastWidth/2 - offsetX) / (baseW * scale) : .5;
      const cy = baseH ? (viewport.scrollTop + lastHeight/2 - offsetY) / (baseH * scale) : .5;
      const f = Math.min((vw - 24)/iw, (vh - 24)/ih);
      baseW = iw * f; baseH = ih * f; lastWidth = vw; lastHeight = vh;
      paint();
      if (focusZoom) zoomToFocus();
      else {viewport.scrollLeft = offsetX + cx*baseW*scale - vw/2; viewport.scrollTop = offsetY + cy*baseH*scale - vh/2;}
    }
    viewport.addEventListener('keydown', event => {
      if (['+', '=', '-', '0', 'Home'].includes(event.key)) {
        event.preventDefault();
        if (event.key === '0' || event.key === 'Home') setFocus(-1);
        else zoom(scale * (event.key === '-' ? 1/1.4 : 1.4));
      }
    });
    let drag;
    viewport.addEventListener('pointerdown', event => {
      // Touch uses native scrolling; mouse and pen gain grab-to-pan.
      if (event.pointerType === 'touch' || event.button !== 0 || scale <= 1) return;
      drag = {x:event.clientX, y:event.clientY, left:viewport.scrollLeft, top:viewport.scrollTop};
      focusZoom = false; viewport.setPointerCapture(event.pointerId); viewport.classList.add('is-dragging');
      event.preventDefault(); viewport.focus({preventScroll:true});
    });
    viewport.addEventListener('pointermove', event => {
      if (!drag) return;
      viewport.scrollLeft = drag.left + drag.x - event.clientX;
      viewport.scrollTop = drag.top + drag.y - event.clientY;
    });
    viewport.addEventListener('lostpointercapture', () => {drag = null; viewport.classList.remove('is-dragging');});
    const resize = new ResizeObserver(measure); resize.observe(viewport);
    img.addEventListener('load', measure, {once:true});
    dialog.addEventListener('close', () => resize.disconnect(), {once:true});
    setFocus(-1);
    requestAnimationFrame(measure);
  });


  const diagram = document.querySelector('.atlas-diagram');
  const panel = document.querySelector('#atlas-connections');
  const detail = document.querySelector('#topic-detail');
  if (!diagram || !panel || !detail) return;
  let currentTopic = document.querySelector('.atlas-node[aria-pressed="true"]')?.dataset.topic || 'mountains';
  let currentConnection = null;
  const svg = diagram.querySelector('.atlas-lines');
  const ns = 'http://www.w3.org/2000/svg';
  const paths = document.createElementNS(ns, 'g');
  paths.setAttribute('class', 'connection-paths');
  paths.setAttribute('fill', 'none');
  svg.append(paths);

  function updateDiagram() {
    const related = connections.filter(c => c.topics.includes(currentTopic));
    const connectedTopics = new Set(related.flatMap(c => c.topics));
    document.querySelectorAll('.atlas-node').forEach(node => {
      node.classList.toggle('is-connected', connectedTopics.has(node.dataset.topic) && node.dataset.topic !== currentTopic);
      node.classList.toggle('is-context', node.dataset.topic === 'mars');
    });
    paths.replaceChildren();
    const bounds = diagram.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const position = id => {
      const rect = diagram.querySelector('[data-topic="' + id + '"]').getBoundingClientRect();
      return [(rect.left + rect.width / 2 - bounds.left) / bounds.width * 600, (rect.top + rect.height / 2 - bounds.top) / bounds.height * 480];
    };
    related.forEach(connection => {
      const [a,b] = connection.topics.map(position);
      let cx = (a[0]+b[0])/2, cy = (a[1]+b[1])/2;
      cx += (cx-300)*0.65; cy += (cy-240)*0.65;
      if (connection.id === 'mountain-soils') { cx = 370; cy = 65; }
      if (connection.id === 'earth-mars') { cx = 275; cy = 410; }
      const path = document.createElementNS(ns,'path');
      path.setAttribute('d','M'+a.join(' ')+' Q'+cx+' '+cy+' '+b.join(' '));
      path.setAttribute('class','connection-path'+(connection.contextOnly?' context-path':'')+(currentConnection===connection.id?' is-active':''));
      path.dataset.connectionPath = connection.id;
      paths.append(path);
    });
  }

  function renderConnections(topicId) {
    currentTopic = topicId; currentConnection = null;
    panel.replaceChildren();
    const related = connections.filter(c => c.topics.includes(topicId));
    const heading = element('h3', 'connection-list-heading', 'Connections from ' + data.topics[topicId].shortLabel);
    panel.append(heading);
    related.forEach(connection => {
      const other = connection.topics.find(id => id !== topicId);
      const button = element('button', 'connection-choice');
      button.type = 'button'; button.dataset.connection = connection.id;
      button.setAttribute('aria-controls', 'topic-detail');
      button.setAttribute('aria-pressed','false');
      button.append(element('span','connection-destination',data.topics[other].shortLabel),element('span','connection-label',connection.label));
      if (connection.contextOnly) button.append(element('span','connection-context','Published Earth context'));
      button.addEventListener('click', () => selectConnection(connection, true));
      panel.append(button);
    });
    updateDiagram();
  }

  function figureCaption(figure) {
    const caption = element('figcaption');
    caption.append(element('p','',figure.caption));
    const source = outputs.get(figure.sourceId);
    caption.append(link(figure.credit + ' · ' + source.journal, source.url, true));
    const rights = element('p','figure-rights',figure.rights.copyright + ' · ');
    const license = link(figure.rights.label, figure.rights.url, true);
    license.className = '';
    const fullCredit = link('Full credit',root + 'credits.html#' + figure.sourceId);
    fullCredit.className = '';
    rights.append(license,document.createTextNode(' · '),fullCredit);
    caption.append(rights);
    return caption;
  }

  function selectConnection(connection, updateUrl) {
    if (!connection.topics.includes(currentTopic)) return;
    currentConnection = connection.id;
    panel.querySelectorAll('[data-connection]').forEach(button => button.setAttribute('aria-pressed',String(button.dataset.connection === connection.id)));
    updateDiagram();
    detail.replaceChildren();
    detail.classList.add('showing-connection');
    const back = element('button','connection-back','Back to ' + data.topics[currentTopic].shortLabel + ' overview');
    back.type = 'button';
    back.addEventListener('click',() => {
      ui.selectTopic(currentTopic);
      const overviewTitle=detail.querySelector('h3');
      overviewTitle.tabIndex=-1;
      overviewTitle.focus({preventScroll:true});
    });
    const header = element('div','topic-header');
    header.append(element('span','topic-label',connection.topics.map(id=>data.topics[id].shortLabel).join(' & ')),element('span','status',connection.contextOnly?'Earth context':'Published research'));
    const title = element('h3','',connection.title);
    title.tabIndex = -1;
    detail.append(back,header,title,element('p','connection-evidence-kind',connection.kind),element('p','',connection.text));
    const figure = data.publishedFigures[connection.figureId];
    const view = element('figure','topic-figure scientific connection-figure');
    view.dataset.publishedSource = figure.sourceId;
    const expand = element('button','connection-figure-open');
    expand.type = 'button';
    expand.setAttribute('aria-label','Explore figure: '+figure.title);
    const img = element('img'); img.src = root + (figure.previewSrc || figure.src); img.alt = figure.alt; img.width = figure.width; img.height = figure.height;
    if (figure.previewSrcSet) {
      img.srcset = figure.previewSrcSet.map(preview => root + preview.src + ' ' + preview.width + 'w').join(', ');
      img.sizes = '(max-width: 800px) calc(100vw - 68px), (max-width: 1200px) 580px, 450px';
    }
    img.loading = 'lazy'; img.decoding = 'async';
    expand.append(img,element('span','figure-enlarge','Explore figure'));
    expand.addEventListener('click',()=>launchFigure(connection.figureId));
    view.append(expand,figureCaption(figure));
    detail.append(view);
    const sources = element('div','connection-sources');
    sources.append(element('p','eyebrow',connection.sourceIds.length>1?'The published studies':'The published study'));
    connection.sourceIds.forEach(id => {
      const paper = outputs.get(id);
      sources.append(link(paper.displayTitle || paper.title,root+paper.detailPath));
    });
    detail.append(sources);
    if (updateUrl) {
      const url = new URL(location.href);
      url.searchParams.set('topic',currentTopic); url.searchParams.set('connection',connection.id);
      try {history.replaceState(null,'',url);} catch {}
      if (matchMedia('(max-width: 900px)').matches) {
        title.focus({preventScroll:true});
        detail.scrollIntoView({behavior:reducedMotion.matches?'auto':'smooth',block:'start'});
      }
    }
  }

  document.addEventListener('atlas:topic-change',event => {
    detail.classList.remove('showing-connection');
    renderConnections(event.detail.id);
  });
  renderConnections(currentTopic);
  const initial = connections.find(c => c.id === new URLSearchParams(location.search).get('connection') && c.topics.includes(currentTopic));
  if (initial) selectConnection(initial,false);
  if ('ResizeObserver' in window) new ResizeObserver(updateDiagram).observe(diagram);
})();
