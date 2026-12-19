// A visible-page screen lock; a checked preference alone is not proof of a lock.
(() => {
  const toggle = document.getElementById('keepAwake');
  const status = document.getElementById('awakeStatus');
  const retry = document.getElementById('awakeRetry');
  const help = document.getElementById('awakeHelp');
  const supported = 'wakeLock' in navigator && window.isSecureContext;
  let lock = null, pending = false, pageActive = true, timer = null, autoRetries = 0, lastAttempt = 0;
  try { toggle.checked = localStorage.getItem('freeze-keep-awake') !== 'false'; } catch { toggle.checked = true; }
  const running = () => state.anchor !== null && state.pausedAt === null;
  const wanted = () => running() && supported && toggle.checked && pageActive && document.visibilityState === 'visible';
  function message(text, active = false) {
    status.textContent = text;
    if (retry) retry.hidden = !supported || !toggle.checked || !running() || active || !pageActive || document.visibilityState !== 'visible';
  }
  function cancelRetry() { if (timer !== null) { clearTimeout(timer); timer = null; } }
  async function update() {
    if (!supported) {
      toggle.disabled = true;
      if (help) help.open = true;
      message('This browser cannot keep the screen awake. Open the link directly in Safari or Chrome; see phone help.');
      return;
    }
    if (!wanted()) {
      cancelRetry();
      const previous = lock; lock = null;
      if (previous) try { await previous.release(); } catch {}
      message(!toggle.checked ? 'Screen awake is off.' : !running() ? 'Activates when the timer starts.' : 'Return to this app to keep the screen awake.');
      return;
    }
    if (lock && !lock.released) { message('Screen awake is active while this app stays visible.', true); return; }
    if (pending) return;
    pending = true; lastAttempt = Date.now();
    message('Activating screen awake…');
    try {
      const acquired = await navigator.wakeLock.request('screen');
      if (!wanted()) { await acquired.release(); message(!toggle.checked ? 'Screen awake is off.' : !running() ? 'Activates when the timer starts.' : 'Return to this app to keep the screen awake.'); return; }
      lock = acquired;
      acquired.addEventListener('release', () => {
        if (lock !== acquired) return;
        lock = null;
        message('Phone released screen awake. Reconnecting…');
        // Bound automatic retries: do not repeatedly fight an OS battery restriction.
        if (wanted() && autoRetries < 2) {
          autoRetries++;
          cancelRetry();
          timer = setTimeout(() => { timer = null; update(); }, 1500);
        } else if (wanted()) message('Phone released screen awake. Tap Reactivate; battery-saving mode may block it.');
      });
      message('Screen awake is active while this app stays visible.', true);
    } catch {
      message('Screen awake was blocked. Open in Safari or Chrome, turn off battery-saving mode, then tap Reactivate.');
      if (help) help.open = true;
    } finally { pending = false; }
  }
  function reactivate() { if (!toggle.checked) return; autoRetries = 0; cancelRetry(); update(); }
  toggle.addEventListener('change', () => {
    try { localStorage.setItem('freeze-keep-awake', String(toggle.checked)); } catch {}
    autoRetries = 0; cancelRetry(); update();
  });
  if (retry) retry.addEventListener('click', reactivate);
  for (const id of ['start', 'stop', 'reset', 'rain', 'dry']) document.getElementById(id).addEventListener('click', () => { autoRetries = 0; update(); });
  // A real tap provides another opportunity after a browser/OS rejection.
  const interaction = () => { if (wanted() && !lock && !pending && Date.now() - lastAttempt > 2000) reactivate(); };
  document.addEventListener('pointerup', interaction);
  document.addEventListener('touchend', interaction, {passive:true});
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') autoRetries = 0; update(); });
  window.addEventListener('focus', () => { if (wanted()) reactivate(); });
  window.addEventListener('pageshow', () => { pageActive = true; autoRetries = 0; update(); });
  window.addEventListener('pagehide', () => { pageActive = false; cancelRetry(); update(); });
  update();
})();
