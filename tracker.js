(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const KEY = 'division2-polar-light-checklist-v1';
  const dayId = (now = Date.now()) => Math.floor((now - 8 * 3600000) / 86400000);
  let tracker = { polarizers: {}, bounties: {}, caches: {}, daily: true, day: dayId() };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && typeof saved === 'object') {
      for (const key of ['polarizers', 'bounties', 'caches']) if (saved[key] && typeof saved[key] === 'object' && !Array.isArray(saved[key])) tracker[key] = saved[key];
      tracker.daily = saved.daily !== false;
      if (Number.isFinite(saved.day)) tracker.day = saved.day;
    }
  } catch {}
  let selected = 1, undo = null, camera = { x: 0, y: 0, w: 920, h: 720 }, drag = null;
  const colors = { 'Battery Park / border': '#80bfff', 'Financial District': '#f5c773', 'Civic Center': '#cfb1ff', 'Two Bridges': '#66e0cb' };
  const bountyData = [
    ['spark', 'Curious Spark', '1 · First bounty — can drop from Freeze Followers.'],
    ['shipment', 'Frozen Shipment', '2 · Follow-up bounty after Curious Spark.'],
    ['cash', 'Cold Cash', '3 · Final bounty — leads to the Treasury Caches.']
  ];
  const cacheData = [
    ['ravenous', 'Ravenous', 'Treasury Cache · featured Exotic'],
    ['steel', 'Steel & Sons', 'Treasury Cache · featured Exotic'],
    ['vindicator', 'Vindicator', 'Treasury Cache · featured Exotic'],
    ['prima', 'Prima Donna', 'Treasury Cache · featured Exotic']
  ];
  function message(text) { get('trackerStatus').textContent = text; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(tracker)); } catch { message('Browser storage is unavailable. Progress will last only while this page remains open.'); } }
  function rollover() {
    const today = dayId();
    if (tracker.day !== today) {
      if (tracker.daily) { tracker.polarizers = {}; message('Daily 08:00 UTC reset: Polarizers cleared. Bounties and caches kept.'); }
      tracker.day = today; save(); return true;
    }
    return false;
  }
  function activateTab(name, focus = false) {
    for (const item of ['timer', 'map']) {
      const active = item === name;
      get(item + 'Tab').setAttribute('aria-selected', String(active));
      get(item + 'Tab').tabIndex = active ? 0 : -1;
      get(item + 'Panel').hidden = !active;
    }
    if (focus) get(name + 'Tab').focus();
    if (name === 'map') { rollover(); render(); live(); }
  }
  for (const name of ['timer', 'map']) {
    get(name + 'Tab').addEventListener('click', () => activateTab(name));
    get(name + 'Tab').addEventListener('keydown', e => {
      if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
        e.preventDefault();
        activateTab(e.key === 'Home' ? 'timer' : e.key === 'End' ? 'map' : name === 'map' ? 'timer' : 'map', true);
      }
    });
  }
  get('backToTimer').addEventListener('click', () => { activateTab('timer'); get('clock').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
  function point(p) { return { x: 20 + (p.x + 800) * .38, y: 20 + (1100 - p.y) * .36 }; }
  function svg(tag, attrs, text) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function buildAxes() {
    const axes = get('mapAxes');
    for (const x of [-500, 0, 500, 1000]) {
      const px = point({ x, y: 0 }).x;
      axes.append(svg('line', { x1: px, y1: 20, x2: px, y2: 690, stroke: '#344d59', 'stroke-dasharray': '4 8' }));
      axes.append(svg('text', { x: px + 6, y: 695, fill: '#8299a5', 'font-size': 12 }, 'X ' + x));
    }
    for (const y of [-500, 0, 500, 1000]) {
      const py = point({ x: 0, y }).y;
      axes.append(svg('line', { x1: 20, y1: py, x2: 900, y2: py, stroke: '#344d59', 'stroke-dasharray': '4 8' }));
      axes.append(svg('text', { x: 22, y: py - 6, fill: '#8299a5', 'font-size': 12 }, 'Y ' + y));
    }
    for (const [text, x, y, color] of [['BATTERY PARK', 84, 490, '#80bfff'], ['FINANCIAL DISTRICT', 310, 540, '#f5c773'], ['CIVIC CENTER', 440, 72, '#cfb1ff'], ['TWO BRIDGES', 685, 390, '#66e0cb']]) get('mapDistricts').append(svg('text', { x, y, fill: color, opacity: '.65', 'font-size': 14, 'letter-spacing': 2, 'pointer-events': 'none' }, text));
  }
  function visible(p) { return (get('districtFilter').value === 'all' || get('districtFilter').value === p.district) && (!get('hideCollected').checked || !tracker.polarizers[p.id]); }
  function select(id, center = false) {
    selected = id;
    if (center) { const pos = point(POLARIZERS.find(p => p.id === id)); camera = { x: pos.x - 240, y: pos.y - 190, w: 480, h: 380 }; applyCamera(); }
    render();
  }
  function applyCamera() { get('polarizerMap').setAttribute('viewBox', `${camera.x} ${camera.y} ${camera.w} ${camera.h}`); }
  function renderPins() {
    const layer = get('mapPins'); layer.replaceChildren();
    for (const p of POLARIZERS.filter(visible)) {
      const pos = point(p), done = !!tracker.polarizers[p.id];
      const group = svg('g', { transform: `translate(${pos.x} ${pos.y})`, role: 'button', tabindex: 0, 'aria-label': `Polarizer ${p.id}, ${p.name}, ${done ? 'collected' : 'available'}`, 'aria-pressed': String(selected === p.id), 'data-pin': p.id, class: 'map-pin' });
      if (selected === p.id) group.append(svg('circle', { r: 25, fill: 'none', stroke: '#fff', 'stroke-width': 2 }));
      group.append(svg('circle', { r: 19, fill: done ? '#274336' : colors[p.district], stroke: done ? '#7ae9aa' : '#091216', 'stroke-width': 2 }));
      group.append(svg('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central', fill: done ? '#a0f5bc' : '#091216', 'font-size': 14, 'font-weight': 700, 'pointer-events': 'none' }, done ? '✓' : String(p.id)));
      group.addEventListener('click', () => select(p.id));
      group.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(p.id); } });
      layer.append(group);
    }
  }
  function setDone(kind, id, checked) { tracker[kind][id] = checked; save(); render(); }
  function renderSelected() {
    const box = get('selectedLocation'); box.replaceChildren();
    const p = POLARIZERS.find(p => p.id === selected);
    if (!p) return;
    const title = document.createElement('h3'); title.textContent = `#${p.id} · ${p.name}`;
    const detail = document.createElement('p'); detail.textContent = `${p.district} · ${p.hint} · Coordinates ${p.x}, ${p.y}`;
    const button = document.createElement('button'); button.className = 'primary'; button.textContent = tracker.polarizers[p.id] ? 'Mark as not collected' : 'Mark collected';
    button.addEventListener('click', () => setDone('polarizers', p.id, !tracker.polarizers[p.id]));
    box.append(title, detail, button);
  }
  function renderPolarizers() {
    const list = get('polarizerList'); list.replaceChildren();
    const items = POLARIZERS.filter(visible);
    get('visibleCount').textContent = items.length + ' shown';
    if (!items.length) { const empty = document.createElement('p'); empty.className = 'map-help'; empty.textContent = 'No locations match. Show collected or choose another district.'; list.append(empty); }
    for (const p of items) {
      const row = document.createElement('div'); row.className = 'polarizer-row' + (selected === p.id ? ' selected' : '') + (tracker.polarizers[p.id] ? ' collected' : '');
      const check = document.createElement('input'); check.type = 'checkbox'; check.checked = !!tracker.polarizers[p.id]; check.setAttribute('aria-label', `Collected Polarizer ${p.id}, ${p.name}`); check.addEventListener('change', () => setDone('polarizers', p.id, check.checked));
      const button = document.createElement('button'); button.className = 'location-link';
      const name = document.createElement('strong'); name.textContent = `${p.id}. ${p.name}`;
      const coords = document.createElement('small'); coords.textContent = `${p.district} · ${p.x}, ${p.y}`;
      button.append(name, coords); button.addEventListener('click', () => { select(p.id, true); if (window.matchMedia('(max-width: 850px)').matches) get('polarizerMap').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
      row.append(check, button); list.append(row);
    }
  }
  function renderTasks(target, kind, data) {
    const list = get(target); list.replaceChildren();
    for (const [id, name, detail] of data) {
      const label = document.createElement('label'); label.className = 'task-check' + (tracker[kind][id] ? ' task-done' : '');
      const check = document.createElement('input'); check.type = 'checkbox'; check.checked = !!tracker[kind][id];
      check.addEventListener('change', () => setDone(kind, id, check.checked));
      const text = document.createElement('span'); const title = document.createElement('strong'); title.textContent = name;
      const sub = document.createElement('small'); sub.textContent = detail;
      text.append(title, sub); label.append(check, text); list.append(label);
    }
  }
  function render() {
    get('polarizerProgress').textContent = POLARIZERS.filter(p => tracker.polarizers[p.id]).length + ' / 20';
    get('bountyProgress').textContent = bountyData.filter(p => tracker.bounties[p[0]]).length + ' / 3';
    get('cacheProgress').textContent = cacheData.filter(p => tracker.caches[p[0]]).length + ' / 4';
    get('dailyReset').checked = tracker.daily;
    renderPins(); renderSelected(); renderPolarizers(); renderTasks('bountyList', 'bounties', bountyData); renderTasks('cacheList', 'caches', cacheData);
  }
  function reset(kind, text) {
    undo = JSON.parse(JSON.stringify(tracker)); tracker[kind] = {}; tracker.day = dayId(); save(); render();
    message(text); get('undoTracker').hidden = false;
  }
  get('resetPolarizers').addEventListener('click', () => reset('polarizers', 'Polarizers reset. Undo is available.'));
  get('resetBounties').addEventListener('click', () => reset('bounties', 'Bounty checklist reset for a new run.'));
  get('resetCaches').addEventListener('click', () => reset('caches', 'Treasury Cache checklist reset.'));
  get('undoTracker').addEventListener('click', () => { if (!undo) return; tracker = undo; undo = null; save(); rollover(); render(); get('undoTracker').hidden = true; message('Reset undone.'); });
  get('districtFilter').addEventListener('change', () => { camera = { x: 0, y: 0, w: 920, h: 720 }; applyCamera(); render(); });
  get('hideCollected').addEventListener('change', render);
  get('dailyReset').addEventListener('change', () => { tracker.daily = get('dailyReset').checked; tracker.day = dayId(); save(); });
  function zoom(factor) { const w = Math.max(240, Math.min(1600, camera.w * factor)), h = w * 720 / 920; camera.x += (camera.w - w) / 2; camera.y += (camera.h - h) / 2; camera.w = w; camera.h = h; applyCamera(); }
  get('zoomIn').addEventListener('click', () => zoom(.75)); get('zoomOut').addEventListener('click', () => zoom(1.3333));
  get('fitMap').addEventListener('click', () => { camera = { x: 0, y: 0, w: 920, h: 720 }; applyCamera(); });
  const map = get('polarizerMap');
  map.addEventListener('pointerdown', e => { if (e.target.closest('[data-pin]')) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, camera: { ...camera } }; map.setPointerCapture(e.pointerId); });
  map.addEventListener('pointermove', e => { if (!drag || drag.id !== e.pointerId) return; const rect = map.getBoundingClientRect(); camera.x = drag.camera.x - (e.clientX - drag.x) * drag.camera.w / rect.width; camera.y = drag.camera.y - (e.clientY - drag.y) * drag.camera.h / rect.height; applyCamera(); });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) map.addEventListener(event, () => { drag = null; });
  function live() {
    get('mapTimerClock').textContent = get('clock').textContent;
    get('mapTimerLabel').textContent = get('status').textContent + ' · ' + get('label').textContent;
    const now = Date.now(), next = (dayId(now) + 1) * 86400000 + 8 * 3600000;
    get('dailyResetInfo').textContent = 'Next 08:00 UTC reset: ' + new Date(next).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' (your local time).';
  }
  buildAxes(); rollover(); render(); live();
  setInterval(() => { if (rollover()) render(); if (!get('mapPanel').hidden) live(); }, 1000);
})();
