(() => {
  const root = document.documentElement;
  const KEY = 'yc-theme';
  const read = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
  const save = v => { try { localStorage.setItem(KEY, v); } catch (e) {} };
  const saved = read();
  if (saved === 'light' || saved === 'dark') root.setAttribute('data-theme', saved);

  const btn = document.querySelector('.theme');
  if (btn) {
    const isDark = () => {
      const t = root.getAttribute('data-theme');
      if (t) return t === 'dark';
      return matchMedia('(prefers-color-scheme: dark)').matches;
    };
    const label = () => {
      btn.setAttribute('aria-label', isDark() ? 'Switch to light theme' : 'Switch to dark theme');
      btn.textContent = isDark() ? '☀' : '☾';
    };
    label();
    btn.addEventListener('click', () => {
      const next = isDark() ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      save(next);
      label();
      document.dispatchEvent(new CustomEvent('themechange'));
    });
  }

  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { threshold: 0.12 }) : null;
  document.querySelectorAll('.reveal').forEach(el => io ? io.observe(el) : el.classList.add('in'));

  const clk = document.getElementById('clock');
  if (clk) {
    const tick = () => clk.textContent = new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' });
    tick(); setInterval(tick, 30000);
  }
  const yr = document.getElementById('yr');
  if (yr) yr.textContent = new Date().getFullYear();
})();
