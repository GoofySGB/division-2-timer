// Keep the screen awake only while this visible timer is running.
(() => {
  const toggle = document.getElementById('keepAwake');
  const status = document.getElementById('awakeStatus');
  let lock = null;
  let pending = false;
  try { toggle.checked = localStorage.getItem('freeze-keep-awake') !== 'false'; } catch { toggle.checked = true; }
  const supported = 'wakeLock' in navigator && window.isSecureContext;
  const wanted = () => supported && toggle.checked && state.anchor !== null && state.pausedAt === null && document.visibilityState === 'visible';
  const idleMessage = () => !toggle.checked ? 'Screen awake is off.' : state.anchor === null || state.pausedAt !== null ? 'Activates when the timer starts.' : document.visibilityState !== 'visible' ? 'Return to this tab to keep the screen awake.' : 'Screen awake was released. Toggle the option to retry.';
  async function update() {
    if (!supported) { toggle.disabled = true; status.textContent = 'Screen awake is unavailable in this browser. Try the timer in an up-to-date Chrome or Safari browser.'; return; }
    if (!wanted()) {
      const previous = lock;
      lock = null;
      if (previous) { try { await previous.release(); } catch {} }
      status.textContent = idleMessage();
      return;
    }
    if (lock && !lock.released) { status.textContent = 'Screen awake is active while this tab stays visible.'; return; }
    if (pending) return;
    pending = true;
    status.textContent = 'Requesting screen awake…';
    try {
      const acquired = await navigator.wakeLock.request('screen');
      if (!wanted()) { await acquired.release(); status.textContent = idleMessage(); return; }
      lock = acquired;
      acquired.addEventListener('release', () => {
        if (lock !== acquired) return;
        lock = null;
        status.textContent = idleMessage();
      });
      status.textContent = 'Screen awake is active while this tab stays visible.';
    } catch { status.textContent = 'Screen awake could not activate. Battery saver or browser settings may block it. Toggle the option to retry.'; }
    finally { pending = false; }
  }
  toggle.addEventListener('change', () => { try { localStorage.setItem('freeze-keep-awake', String(toggle.checked)); } catch {} update(); });
  for (const id of ['start', 'stop', 'reset', 'rain', 'dry']) document.getElementById(id).addEventListener('click', update);
  document.addEventListener('visibilitychange', update);
  window.addEventListener('pageshow', update);
  window.addEventListener('pagehide', async () => { const previous = lock; lock = null; if (previous) try { await previous.release(); } catch {} });
  update();
})();
