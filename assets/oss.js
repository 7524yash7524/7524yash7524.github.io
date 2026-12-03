(() => {
  const pills = [...document.querySelectorAll('[data-pr]')];
  if (!pills.length) return;
  const nums = [...new Set(pills.map(p => p.dataset.pr))];
  nums.forEach(n => {
    fetch(`https://api.github.com/repos/sktime/sktime/pulls/${n}`, { headers: { Accept: 'application/vnd.github+json' } })
      .then(r => r.ok ? r.json() : Promise.reject(r.status))
      .then(pr => {
        const merged = !!pr.merged_at, closed = pr.state === 'closed' && !merged;
        const text = merged ? 'merged' : closed ? 'closed' : 'open, in review';
        pills.filter(p => p.dataset.pr === n).forEach(p => {
          p.textContent = text;
          p.className = 'pill ' + (merged ? 'merged' : 'open');
          p.title = 'Status read live from GitHub';
        });
      })
      .catch(() => {});
  });
})();
