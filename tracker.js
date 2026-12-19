(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const KEY = 'division2-polar-light-checklist-v1';
  const dayId = (now = Date.now()) => Math.floor((now - 8 * 3600000) / 86400000);
  let tracker = { polarizers: {}, bounties: {}, caches: {}, bosses: {}, locations: {}, daily: true, day: dayId() };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && typeof saved === 'object') {
      for (const key of ['polarizers', 'bounties', 'caches', 'bosses', 'locations']) if (saved[key] && typeof saved[key] === 'object' && !Array.isArray(saved[key])) tracker[key] = saved[key];
      tracker.daily = saved.daily !== false;
      if (Number.isFinite(saved.day)) tracker.day = saved.day;
    }
  } catch {}
  let selected = 11, undo = null, camera = { x: 0, y: 0, w: 1080, h: 665 }, drag = null;
  let placingBounty = null, bountyCamera = { x: 0, y: 0, w: 1080, h: 665 }, bountyDrag = null;
  const colors = { 'Battery Park': '#80bfff', 'Financial District': '#f5c773', 'Civic Center': '#cfb1ff', 'Two Bridges': '#66e0cb' };
  const bountyData = [
    ['spark', 'Curious Spark', '1 · First bounty — can drop from Freeze Followers.'],
    ['shipment', 'Frozen Shipment', '2 · Follow-up bounty after Curious Spark.'],
    ['cash', 'Cold Cash', '3 · Final bounty — leads to the Treasury Caches.']
  ];
  const bountyGuide = {
    spark: { district: 'Two Bridges', time: 51 },
    shipment: { district: 'Financial District', time: 495 },
    cash: { district: 'Financial District', time: 682 }
  };
  const travelPoints = [
    { id: 'T1', name: 'Residential Building', kind: 'Safe house', district: 'Two Bridges', x: 934 * 1080 / 1400, y: 336 * 665 / 1009 },
    { id: 'T2', name: 'D-Railed', kind: 'Control point', district: 'Two Bridges', x: 1134 * 1080 / 1400, y: 296 * 665 / 1009 },
    { id: 'T3', name: 'The Food Bank', kind: 'Safe house', district: 'Financial District', x: 664 * 1080 / 1400, y: 676 * 665 / 1009 },
    { id: 'T4', name: 'Celebration Hotel', kind: 'Control point', district: 'Financial District', x: 562 * 1080 / 1400, y: 726 * 665 / 1009 }
  ];
  function travelAdvice(id) {
    const pin = tracker.locations[id]?.streetPin;
    if (validBountyPin(pin)) {
      const nearest = [...travelPoints].sort((a, b) => Math.hypot(a.x - pin.x, a.y - pin.y) - Math.hypot(b.x - pin.x, b.y - pin.y))[0];
      return 'Closest listed travel point to your saved start: ' + nearest.id + ' · ' + nearest.name + ' (' + nearest.kind + '). Approximate straight-line comparison; check your in-game route.';
    }
    return 'Travel options in this district: ' + travelPoints.filter(p => p.district === bountyGuide[id].district).map(p => p.id + ' · ' + p.name + ' (' + p.kind + ')').join(' or ') + '. Follow the active bounty marker from there; closest entrance is not verified.';
  }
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
  function save() { try { localStorage.setItem(KEY, JSON.stringify(tracker)); return true; } catch { const warning = 'Browser storage is unavailable. Progress will last only while this page remains open.'; message(warning); get('directoryStatus').textContent = warning; return false; } }
  function rollover() {
    const today = dayId();
    if (tracker.day !== today) {
      if (tracker.daily) { tracker.polarizers = {}; message('Daily 08:00 UTC reset: Polarizers cleared. Bounties and caches kept.'); }
      tracker.day = today; save(); return true;
    }
    return false;
  }
  function activateTab(name, focus = false) {
    for (const item of ['timer', 'map', 'bounty']) {
      const active = item === name;
      get(item + 'Tab').setAttribute('aria-selected', String(active));
      get(item + 'Tab').tabIndex = active ? 0 : -1;
      get(item + 'Panel').hidden = !active;
    }
    if (focus) get(name + 'Tab').focus();
    if (name === 'map' || name === 'bounty') { rollover(); render(); live(); }

  }
  for (const name of ['timer', 'map', 'bounty']) {
    get(name + 'Tab').addEventListener('click', () => activateTab(name));
    get(name + 'Tab').addEventListener('keydown', e => {
      if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
        e.preventDefault();
        const tabs = ['timer', 'map', 'bounty'], index = tabs.indexOf(name);
        activateTab(e.key === 'Home' ? tabs[0] : e.key === 'End' ? tabs[2] : tabs[(index + (e.key === 'ArrowRight' ? 1 : 2)) % 3], true);
      }
    });
  }
  for (const id of ['backToTimer', 'bountyBackTimer']) get(id).addEventListener('click', () => { activateTab('timer'); get('clock').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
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
  function scaleMapPins(layer, width) { for (const group of layer.children) { const transform = group.getAttribute('transform').replace(/ scale\([^)]*\)/, ''); group.setAttribute('transform', transform + ` scale(${Math.min(1, width / 400)})`); } }
  function applyCamera() { get('polarizerMap').setAttribute('viewBox', `${camera.x} ${camera.y} ${camera.w} ${camera.h}`); scaleMapPins(get('mapPins'), camera.w); }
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
    scaleMapPins(layer, camera.w);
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
  function validBountyPin(pin) { return pin && Number.isFinite(pin.x) && Number.isFinite(pin.y) && pin.x >= 0 && pin.x <= 1080 && pin.y >= 0 && pin.y <= 665; }
  function renderBountyPins() {
    const layer = get('bountyStartPins'); layer.replaceChildren();
    for (const p of travelPoints) {
      const group = svg('g', { transform: `translate(${p.x} ${p.y})`, 'aria-label': p.id + ': ' + p.name + ' ' + p.kind });
      group.append(svg('rect', { x: -16, y: -16, width: 32, height: 32, rx: 5, fill: p.kind === 'Safe house' ? '#72d6ff' : '#a1efa8', stroke: '#101416', 'stroke-width': 2 }));
      group.append(svg('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central', fill: '#101416', 'font-size': 12, 'font-weight': 700 }, p.id));
      group.append(svg('title', {}, p.name + ' · ' + p.kind)); layer.append(group);
    }
    bountyData.forEach(([id, name], index) => {
      const savedPin = tracker.locations[id]?.streetPin;
      const exact = validBountyPin(savedPin);
      const pin = exact ? savedPin : (id === 'spark' ? { x: 690, y: 282 } : id === 'shipment' ? { x: 330, y: 455 } : { x: 410, y: 505 });
      const group = svg('g', { transform: `translate(${pin.x} ${pin.y})`, role: 'button', tabindex: 0, 'aria-label': (exact ? 'Saved bounty start B' : 'Bounty district B') + (index + 1) + ': ' + name, 'data-bounty-pin': id, class: 'map-pin' });
      if (!exact) group.append(svg('circle', { r: 31, fill: 'none', stroke: '#edbe5f', 'stroke-dasharray': '4 4', 'stroke-width': 2 }));
      group.append(svg('title', {}, exact ? name + ' · your saved start' : name + ' · district only, not an exact entrance'));
      group.append(svg('circle', { r: 20, fill: tracker.bounties[id] ? '#205235' : '#edbe5f', stroke: '#fff', 'stroke-width': 2 }));
      group.append(svg('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central', fill: tracker.bounties[id] ? '#c5fbd4' : '#101416', 'font-size': 13, 'font-weight': 700, 'pointer-events': 'none' }, 'B' + (index + 1)));
      group.addEventListener('click', e => { e.stopPropagation(); get('bounty-card-' + id).scrollIntoView({ behavior: 'smooth', block: 'center' }); });
      group.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); get('bounty-card-' + id).scrollIntoView({ behavior: 'smooth', block: 'center' }); } });
      layer.append(group);
    });
    scaleMapPins(layer, bountyCamera.w);
  }
  function renderBountyDirectory() {
    const directory = get('bountyDirectory'); directory.replaceChildren();
    get('directoryProgress').textContent = bountyData.filter(p => tracker.bounties[p[0]]).length + ' / 3 completed';
    for (const [index, [id, name, detail]] of bountyData.entries()) {
      const card = document.createElement('article'); card.className = 'panel bounty-card'; card.id = 'bounty-card-' + id;
      const title = document.createElement('h3'); title.textContent = `${index + 1}. ${name}`;
      const help = document.createElement('p'); help.className = 'map-help'; help.textContent = detail;
      const completion = document.createElement('label'); completion.className = 'task-check';
      const check = document.createElement('input'); check.type = 'checkbox'; check.checked = !!tracker.bounties[id];
      check.setAttribute('aria-label', 'Completed ' + name); check.addEventListener('change', () => setDone('bounties', id, check.checked));
      const text = document.createElement('span'); text.textContent = 'Completed'; completion.append(check, text);
      const travel = document.createElement('p'); travel.className = 'map-help'; travel.textContent = travelAdvice(id);
      card.append(title, help, travel, completion);
      const saved = tracker.locations[id] && typeof tracker.locations[id] === 'object' ? tracker.locations[id] : {};
      for (const [key, labelText, placeholder] of [['district', 'Assigned district', 'e.g. Financial District'], ['landmark', 'Location / landmark', 'Street, building, or entrance from your bounty marker'], ['coordinates', 'In-game coordinates', 'Copy the coordinates shown in your game'], ['notes', 'Route notes', 'Entrance, nearby fast-travel point, or other details']]) {
        const label = document.createElement('label'); label.textContent = labelText;
        const field = document.createElement('input'); field.type = 'text'; field.maxLength = key === 'notes' ? 300 : 160; field.value = typeof saved[key] === 'string' ? saved[key] : (key === 'district' ? bountyGuide[id].district : ''); field.placeholder = placeholder;
        field.setAttribute('aria-label', name + ' — ' + labelText);
        field.addEventListener('input', () => { if (!tracker.locations[id] || typeof tracker.locations[id] !== 'object') tracker.locations[id] = {}; tracker.locations[id][key] = field.value; if (save()) get('directoryStatus').textContent = 'Saved location notes for ' + name + '.'; });
        label.append(field); card.append(label);
      }
      const actions = document.createElement('div'); actions.className = 'bounty-card-actions';
      const place = document.createElement('button'); place.textContent = 'Mark start on map';
      place.addEventListener('click', () => { placingBounty = id; get('bountyPlacementStatus').textContent = 'Tap the map at the confirmed start of ' + name + '. Drag to pan, or cancel.'; get('cancelBountyPlacement').hidden = false; get('bountyStartMap').classList.add('placing-marker'); get('bountyStartMap').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
      actions.append(place);
      if (validBountyPin(saved.streetPin)) { const clear = document.createElement('button'); clear.textContent = 'Remove start marker'; clear.addEventListener('click', () => { delete tracker.locations[id].streetPin; save(); render(); }); actions.append(clear); }
      card.append(actions); directory.append(card);
    }
  }
  function render() {
    get('polarizerProgress').textContent = POLARIZERS.filter(p => tracker.polarizers[p.id]).length + ' / 20';
    get('bountyProgress').textContent = bountyData.filter(p => tracker.bounties[p[0]]).length + ' / 3';
    get('cacheProgress').textContent = cacheData.filter(p => tracker.caches[p[0]]).length + ' / 4';
    get('bossProgress').textContent = bossData.filter(p => tracker.bosses[p[0]]).length + ' / ' + bossData.length;
    get('dailyReset').checked = tracker.daily;
    renderPins(); renderSelected(); renderPolarizers(); renderTasks('bountyList', 'bounties', bountyData); renderTasks('cacheList', 'caches', cacheData); renderTasks('bossList', 'bosses', bossData); renderBountyDirectory(); renderBountyPins();
  }
  function reset(kind, text) {
    undo = JSON.parse(JSON.stringify(tracker)); tracker[kind] = {}; tracker.day = dayId(); save(); render();
    message(text); get('undoTracker').hidden = false;
  }
  get('resetPolarizers').addEventListener('click', () => reset('polarizers', 'Polarizers reset. Undo is available.'));
  for (const id of ['resetBounties', 'directoryReset']) get(id).addEventListener('click', () => { reset('bounties', 'Bounty checklist reset for a new run.'); get('directoryStatus').textContent = 'New run started. Saved location notes kept.'; });
  get('resetCaches').addEventListener('click', () => reset('caches', 'Treasury Cache checklist reset.'));
  get('resetBosses').addEventListener('click', () => reset('bosses', 'Boss checks reset for a new hunt. Undo is available.'));
  get('undoTracker').addEventListener('click', () => { if (!undo) return; tracker = undo; undo = null; save(); rollover(); render(); get('undoTracker').hidden = true; message('Reset undone.'); });
  get('districtFilter').addEventListener('change', () => { camera = { x: 0, y: 0, w: 1080, h: 665 }; applyCamera(); render(); });
  get('hideCollected').addEventListener('change', render);
  get('dailyReset').addEventListener('change', () => { tracker.daily = get('dailyReset').checked; tracker.day = dayId(); save(); });
  function zoom(factor) { const w = Math.max(60, Math.min(1600, camera.w * factor)), h = w * 665 / 1080; camera.x += (camera.w - w) / 2; camera.y += (camera.h - h) / 2; camera.w = w; camera.h = h; applyCamera(); }
  get('zoomIn').addEventListener('click', () => zoom(.75)); get('zoomOut').addEventListener('click', () => zoom(1.3333));
  get('fitMap').addEventListener('click', () => { camera = { x: 0, y: 0, w: 1080, h: 665 }; applyCamera(); });
  const map = get('polarizerMap');
  bindMapPinch(map, () => camera, value => { camera = value; applyCamera(); }, () => { drag = null; });
  map.addEventListener('pointerdown', e => { if (e.target.closest('[data-pin]')) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, camera: { ...camera } }; map.setPointerCapture(e.pointerId); });
  map.addEventListener('pointermove', e => { if (!drag || drag.id !== e.pointerId) return; const rect = map.getBoundingClientRect(); camera.x = drag.camera.x - (e.clientX - drag.x) * drag.camera.w / rect.width; camera.y = drag.camera.y - (e.clientY - drag.y) * drag.camera.h / rect.height; applyCamera(); });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) map.addEventListener(event, () => { drag = null; });
  function applyBountyCamera() { get('bountyStartMap').setAttribute('viewBox', `${bountyCamera.x} ${bountyCamera.y} ${bountyCamera.w} ${bountyCamera.h}`); scaleMapPins(get('bountyStartPins'), bountyCamera.w); }
  function zoomBounty(factor) { const w = Math.max(60, Math.min(1600, bountyCamera.w * factor)), h = w * 665 / 1080; bountyCamera.x += (bountyCamera.w - w) / 2; bountyCamera.y += (bountyCamera.h - h) / 2; bountyCamera.w = w; bountyCamera.h = h; applyBountyCamera(); }
  get('bountyZoomIn').addEventListener('click', () => zoomBounty(.75)); get('bountyZoomOut').addEventListener('click', () => zoomBounty(1.3333));
  get('bountyFitMap').addEventListener('click', () => { bountyCamera = { x: 0, y: 0, w: 1080, h: 665 }; applyBountyCamera(); });
  get('cancelBountyPlacement').addEventListener('click', () => { placingBounty = null; get('cancelBountyPlacement').hidden = true; get('bountyStartMap').classList.remove('placing-marker'); get('bountyPlacementStatus').textContent = 'Marker placement cancelled.'; });
  const bountyMap = get('bountyStartMap');
  bindMapPinch(bountyMap, () => bountyCamera, value => { bountyCamera = value; applyBountyCamera(); }, () => { bountyDrag = null; });
  bountyMap.addEventListener('pointerdown', e => { if (e.target.closest('[data-bounty-pin]')) return; bountyDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, camera: { ...bountyCamera } }; bountyMap.setPointerCapture(e.pointerId); });
  bountyMap.addEventListener('pointermove', e => { if (!bountyDrag || bountyDrag.id !== e.pointerId) return; const dx = e.clientX - bountyDrag.x, dy = e.clientY - bountyDrag.y; if (Math.hypot(dx, dy) > 6) bountyDrag.moved = true; if (!bountyDrag.moved) return; const rect = bountyMap.getBoundingClientRect(); bountyCamera.x = bountyDrag.camera.x - dx * bountyDrag.camera.w / rect.width; bountyCamera.y = bountyDrag.camera.y - dy * bountyDrag.camera.h / rect.height; applyBountyCamera(); });
  bountyMap.addEventListener('pointerup', e => {
    const action = bountyDrag; bountyDrag = null;
    if (!action || action.id !== e.pointerId || action.moved || !placingBounty) return;
    const point = bountyMap.createSVGPoint(); point.x = e.clientX; point.y = e.clientY; const transform = bountyMap.getScreenCTM(); if (!transform) return; const local = point.matrixTransform(transform.inverse());
    if (local.x < 0 || local.x > 1080 || local.y < 0 || local.y > 665) return;
    const id = placingBounty, name = bountyData.find(b => b[0] === id)[1];
    if (!tracker.locations[id] || typeof tracker.locations[id] !== 'object') tracker.locations[id] = {};
    tracker.locations[id].streetPin = { x: local.x, y: local.y }; placingBounty = null;
    const saved = save(); get('cancelBountyPlacement').hidden = true; bountyMap.classList.remove('placing-marker');
    get('bountyPlacementStatus').textContent = saved ? 'Saved start marker for ' + name + '.' : 'Marker is available in this session; browser storage is unavailable.'; render();
  });
  for (const event of ['pointercancel', 'lostpointercapture']) bountyMap.addEventListener(event, () => { bountyDrag = null; });
  function live() {
    get('mapTimerClock').textContent = get('clock').textContent;
    get('mapTimerLabel').textContent = get('status').textContent + ' · ' + get('label').textContent;
    get('bountyTimerClock').textContent = get('clock').textContent;
    get('bountyTimerLabel').textContent = get('mapTimerLabel').textContent;
    const now = Date.now(), next = (dayId(now) + 1) * 86400000 + 8 * 3600000;
    get('dailyResetInfo').textContent = 'Next 08:00 UTC reset: ' + new Date(next).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' (your local time).';
  }
  rollover(); render(); live();
  setInterval(() => { if (rollover()) render(); if (!get('mapPanel').hidden || !get('bountyPanel').hidden) live(); }, 1000);
})();
