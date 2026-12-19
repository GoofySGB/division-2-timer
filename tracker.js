(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const KEY = 'division2-polar-light-checklist-v1';
  const dayId = (now = Date.now()) => Math.floor((now - 8 * 3600000) / 86400000);
  let tracker = { polarizers: {}, bounties: {}, caches: {}, bosses: {}, daily: true, day: dayId() };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && typeof saved === 'object') {
      for (const key of ['polarizers', 'bounties', 'caches', 'bosses']) if (saved[key] && typeof saved[key] === 'object' && !Array.isArray(saved[key])) tracker[key] = saved[key];
      tracker.daily = saved.daily !== false;
      if (Number.isFinite(saved.day)) tracker.day = saved.day;
    }
  } catch {}
  let selected = 11, undo = null, camera = { x: 0, y: 0, w: 1080, h: 665 }, drag = null;
  const colors = { 'Battery Park': '#80bfff', 'Financial District': '#f5c773', 'Civic Center': '#cfb1ff', 'Two Bridges': '#66e0cb' };
  const bountyData = [
    ['spark', 'Curious Spark', '1 · First bounty — can drop from Freeze Followers.'],
    ['shipment', 'Frozen Shipment', '2 · Follow-up bounty after Curious Spark.'],
    ['cash', 'Cold Cash', '3 · Final bounty — leads to the Treasury Caches.']
  ];
  const cacheData = [
    ['ravenous', 'Ravenous', 'Bounty-chain target: Jökull · Key source: Polar Light bounties · Featured Exotic cache'],
    ['steel', 'Steel & Sons', 'Bounty-chain target: Jökull · Key source: Polar Light bounties · Featured Exotic cache'],
    ['vindicator', 'Vindicator', 'Bounty-chain target: Jökull · Key source: Polar Light bounties · Featured Exotic cache'],
    ['prima', 'Prima Donna', 'Bounty-chain target: Jökull · Key source: Polar Light bounties · Featured Exotic cache']
  ];
  const bossData = [
    ['drifa', 'Drífa', 'Polar Light event boss'],
    ['jokull', 'Jökull', 'Polar Light event boss / bounty-chain target'],
    ['hunter', 'Coldblooded Hunter', 'Hunter encounter'],
    ['drifa-unleashed', 'Drífa Unleashed', 'Special challenge · Civic Center · solo Heroic']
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
  function point(p) { return { x: p.mapLeft * 10.8, y: p.mapTop * 6.65 }; }
  function svg(tag, attrs, text) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function visible(p) { return (get('districtFilter').value === 'all' || get('districtFilter').value === p.district) && (!get('hideCollected').checked || !tracker.polarizers[p.id]); }
  function select(id, center = false) {
    selected = id;
    if (center) { const pos = point(POLARIZERS.find(p => p.id === id)); camera = { x: pos.x - 200, y: pos.y - 123.15, w: 400, h: 246.3 }; applyCamera(); }
    render();
  }
  function applyCamera() { get('polarizerMap').setAttribute('viewBox', `${camera.x} ${camera.y} ${camera.w} ${camera.h}`); }
  function renderPins() {
    const layer = get('mapPins'); layer.replaceChildren();
    for (const p of POLARIZERS.filter(visible).sort((a,b)=>a.mapId-b.mapId)) {
      const pos = point(p), done = !!tracker.polarizers[p.id];
      const group = svg('g', { transform: `translate(${pos.x} ${pos.y})`, role: 'button', tabindex: 0, 'aria-label': `Polarizer ${p.mapId}, ${p.name}, ${done ? 'collected' : 'available'}`, 'aria-pressed': String(selected === p.id), 'data-pin': p.id, class: 'map-pin' });
      if (selected === p.id) group.append(svg('circle', { r: 20, fill: 'none', stroke: '#fff', 'stroke-width': 2 }));
      group.append(svg('circle', { r: 13, fill: done ? '#173d2b' : '#091216', 'fill-opacity': done ? '.9' : '.2', stroke: done ? '#7ae9aa' : colors[p.district], 'stroke-width': 2 }));
      group.append(svg('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central', fill: done ? '#a0f5bc' : '#091216', 'font-size': 14, 'font-weight': 700, 'pointer-events': 'none' }, done ? '✓' : ''));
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
    const title = document.createElement('h3'); title.textContent = `Map #${p.mapId} · ${p.name}`;
    const detail = document.createElement('p'); detail.textContent = `${p.district} · ${p.hint} · Coordinates ${p.x}, ${p.y}`;
    const button = document.createElement('button'); button.className = 'primary'; button.textContent = tracker.polarizers[p.id] ? 'Mark as not collected' : 'Mark collected';
    button.addEventListener('click', () => setDone('polarizers', p.id, !tracker.polarizers[p.id]));
    box.append(title, detail, button);
  }
  function renderPolarizers() {
    const list = get('polarizerList'); list.replaceChildren();
    const items = POLARIZERS.filter(visible).sort((a,b)=>a.mapId-b.mapId);
    get('visibleCount').textContent = items.length + ' shown';
    if (!items.length) { const empty = document.createElement('p'); empty.className = 'map-help'; empty.textContent = 'No locations match. Show collected or choose another district.'; list.append(empty); }
    for (const p of items) {
      const row = document.createElement('div'); row.className = 'polarizer-row' + (selected === p.id ? ' selected' : '') + (tracker.polarizers[p.id] ? ' collected' : '');
      const check = document.createElement('input'); check.type = 'checkbox'; check.checked = !!tracker.polarizers[p.id]; check.setAttribute('aria-label', `Collected Polarizer ${p.mapId}, ${p.name}`); check.addEventListener('change', () => setDone('polarizers', p.id, check.checked));
      const button = document.createElement('button'); button.className = 'location-link';
      const name = document.createElement('strong'); name.textContent = `${p.mapId}. ${p.name}`;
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
    get('bossProgress').textContent = bossData.filter(p => tracker.bosses[p[0]]).length + ' / ' + bossData.length;
    get('dailyReset').checked = tracker.daily;
    renderPins(); renderSelected(); renderPolarizers(); renderTasks('bountyList', 'bounties', bountyData); renderTasks('cacheList', 'caches', cacheData); renderTasks('bossList', 'bosses', bossData);
  }
  function reset(kind, text) {
    undo = JSON.parse(JSON.stringify(tracker)); tracker[kind] = {}; tracker.day = dayId(); save(); render();
    message(text); get('undoTracker').hidden = false;
  }
  get('resetPolarizers').addEventListener('click', () => reset('polarizers', 'Polarizers reset. Undo is available.'));
  get('resetBounties').addEventListener('click', () => reset('bounties', 'Bounty checklist reset for a new run.'));
  get('resetCaches').addEventListener('click', () => reset('caches', 'Treasury Cache checklist reset.'));
  get('resetBosses').addEventListener('click', () => reset('bosses', 'Boss checks reset for a new hunt. Undo is available.'));
  get('undoTracker').addEventListener('click', () => { if (!undo) return; tracker = undo; undo = null; save(); rollover(); render(); get('undoTracker').hidden = true; message('Reset undone.'); });
  get('districtFilter').addEventListener('change', () => { camera = { x: 0, y: 0, w: 1080, h: 665 }; applyCamera(); render(); });
  get('hideCollected').addEventListener('change', render);
  get('dailyReset').addEventListener('change', () => { tracker.daily = get('dailyReset').checked; tracker.day = dayId(); save(); });
  function zoom(factor) { const w = Math.max(240, Math.min(1600, camera.w * factor)), h = w * 665 / 1080; camera.x += (camera.w - w) / 2; camera.y += (camera.h - h) / 2; camera.w = w; camera.h = h; applyCamera(); }
  get('zoomIn').addEventListener('click', () => zoom(.75)); get('zoomOut').addEventListener('click', () => zoom(1.3333));
  get('fitMap').addEventListener('click', () => { camera = { x: 0, y: 0, w: 1080, h: 665 }; applyCamera(); });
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
  rollover(); render(); live();
  setInterval(() => { if (rollover()) render(); if (!get('mapPanel').hidden) live(); }, 1000);
})();
