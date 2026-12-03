(() => {
  const cv = document.getElementById('fan');
  if (!cv) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cx = cv.getContext('2d');
  let W, H;
  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize(); addEventListener('resize', resize);

  const randn = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const Z80 = 1.2816, Z50 = 0.6745, HOR = 60, DX = () => W < 720 ? 4 : 6;
  let path = [0], origin = 0, hits = 0, total = 0, mid = 0, misses = [];
  for (let k = 0; k < 8000; k++) path.push(path[path.length - 1] + randn());
  for (let j = HOR + 1; j < path.length; j++) for (let k = 1; k <= HOR; k++) { total++; if (Math.abs(path[j] - path[j - k]) <= Z80 * Math.sqrt(k)) hits++; }
  path = path.slice(-200); origin = path.length - 1;
  const unit = () => Math.max(5, H / 110);

  const covEl = document.getElementById('cov'), barEl = document.getElementById('covbar'), nEl = document.getElementById('covn');
  const updateReadout = () => {
    if (!total) return;
    const c = 100 * hits / total;
    covEl.textContent = c.toFixed(1) + '%';
    barEl.style.width = Math.min(100, c) + '%';
    nEl.textContent = `${hits.toLocaleString()} of ${total.toLocaleString()} checks landed inside`;
  };
  function step() {
    const v = path[path.length - 1] + randn(); path.push(v);
    const last = path.length - 1, hh = last - origin;
    for (let k = 1; k <= HOR && last - k >= 0; k++) { total++; if (Math.abs(v - path[last - k]) <= Z80 * Math.sqrt(k)) hits++; }
    if (hh >= 1 && hh <= HOR && Math.abs(v - path[origin]) > Z80 * Math.sqrt(hh)) misses.push(last);
    if (hh >= HOR) origin = path.length - 1;
    if (path.length > 2000) { const cut = 1000; path = path.slice(cut); origin -= cut; misses = misses.map(x => x - cut).filter(x => x >= 0); }
    updateReadout();
  }
  function draw() {
    const dx = DX(), u = unit(), nowX = W * (W < 720 ? 0.55 : 0.62);
    const last = path.length - 1, xOf = i => nowX - (last - i) * dx;
    const first = Math.max(0, Math.ceil(last - nowX / dx) - 1);
    let s = 0, n = 0; for (let i = first; i <= last; i++) { s += path[i]; n++; }
    mid += ((s / n + path[origin]) / 2 - mid) * 0.04;
    const yOf = v => H * 0.55 - (v - mid) * u;
    cx.clearRect(0, 0, W, H);
    cx.strokeStyle = 'rgba(36,64,77,.55)'; cx.lineWidth = 1;
    for (let y = (H * 0.55) % 60; y < H; y += 60) { cx.beginPath(); cx.moveTo(0, y); cx.lineTo(W, y); cx.stroke(); }
    const ox = xOf(origin), oy = yOf(path[origin]);
    const band = (z, col) => {
      cx.beginPath(); cx.moveTo(ox, oy);
      for (let k = 1; k <= HOR; k++) cx.lineTo(ox + k * dx, yOf(path[origin] + z * Math.sqrt(k)));
      for (let k = HOR; k >= 1; k--) cx.lineTo(ox + k * dx, yOf(path[origin] - z * Math.sqrt(k)));
      cx.closePath(); cx.fillStyle = col; cx.fill();
    };
    const grd = cx.createLinearGradient(ox, 0, ox + HOR * dx, 0);
    grd.addColorStop(0, 'rgba(45,212,191,.28)'); grd.addColorStop(1, 'rgba(45,212,191,.08)');
    band(Z80, grd); band(Z50, 'rgba(45,212,191,.16)');
    cx.setLineDash([4, 6]); cx.strokeStyle = 'rgba(45,212,191,.7)'; cx.beginPath(); cx.moveTo(ox, oy); cx.lineTo(ox + HOR * dx, oy); cx.stroke(); cx.setLineDash([]);
    cx.strokeStyle = 'rgba(214,199,161,.35)'; cx.beginPath(); cx.moveTo(ox, 0); cx.lineTo(ox, H); cx.stroke();
    cx.fillStyle = 'rgba(214,199,161,.85)'; cx.font = '11px JetBrains Mono, monospace'; cx.fillText('forecast made here', ox + 8, 28);
    cx.lineWidth = 2; cx.lineJoin = 'round';
    const lg = cx.createLinearGradient(0, 0, nowX, 0);
    lg.addColorStop(0, 'rgba(238,241,244,0)'); lg.addColorStop(.35, 'rgba(238,241,244,.55)'); lg.addColorStop(1, 'rgba(238,241,244,1)');
    cx.strokeStyle = lg; cx.beginPath();
    for (let i = first; i <= last; i++) { const x = xOf(i), y = yOf(path[i]); i === first ? cx.moveTo(x, y) : cx.lineTo(x, y); }
    cx.stroke();
    for (const i of misses) { if (i < first) continue; cx.fillStyle = '#E0787A'; cx.beginPath(); cx.arc(xOf(i), yOf(path[i]), 3, 0, 7); cx.fill(); }
    const hx = xOf(last), hy = yOf(path[last]);
    cx.fillStyle = 'rgba(45,212,191,.25)'; cx.beginPath(); cx.arc(hx, hy, 10 + 3 * Math.sin(performance.now() / 250), 0, 7); cx.fill();
    cx.fillStyle = '#EEF1F4'; cx.beginPath(); cx.arc(hx, hy, 4, 0, 7); cx.fill();
    const vg = cx.createLinearGradient(0, 0, W < 720 ? W : W * 0.66, 0);
    vg.addColorStop(0, 'rgba(16,24,32,.94)'); vg.addColorStop(.55, 'rgba(16,24,32,.6)'); vg.addColorStop(1, 'rgba(16,24,32,0)');
    cx.fillStyle = vg; cx.fillRect(0, 0, W, H);
  }
  let lastT = 0, acc = 0, visible = true;
  new IntersectionObserver(([e]) => visible = e.isIntersecting).observe(cv);
  function loop(t) {
    const dt = t - lastT; lastT = t;
    if (visible && !document.hidden) { acc += Math.min(dt, 100); while (acc > 85) { step(); acc -= 85; } draw(); }
    requestAnimationFrame(loop);
  }
  updateReadout(); draw();
  if (reduce) { for (let k = 0; k < 200; k++) step(); draw(); } else requestAnimationFrame(loop);
  const hero = document.querySelector('.hero');
  const reset = e => { if (e.target.closest('a,button')) return; origin = path.length - 1; };
  hero.addEventListener('click', reset);
})();
