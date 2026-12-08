/* Photo strips behind the home header and the live page: strips of different widths; every few seconds one
   stretches wide, springs back and shows the next photo. Photos in assets/bg/. */
(() => {
  // Photos in assets/bg/. Only the visible strips load at first; each later photo loads just before it's shown.
  // Data saver, the phone's own data-saving mode, or reduced motion: the strips stay still (no extra downloads).
  (function strips() {
    const box = document.getElementById('strips');
    if (!box) return;
    const saver = document.getElementById('saver') || {checked: false};
    const TOTAL = 17;
    const order = Array.from({length: TOTAL}, (_, i) => i + 1).sort(() => Math.random() - .5);
    const src = n => `assets/bg/bg-${String(n).padStart(2, '0')}.jpg`;
    const count = () => (innerWidth < 640 ? 3 : innerWidth < 1100 ? 5 : 7);
    const widths = [1, .6, 1.4, .8, 1.2, .7, 1.1];
    let next = 0;
    const take = () => order[next++ % TOTAL];
    const still = () => saver.checked || navigator.connection?.saveData || matchMedia('(prefers-reduced-motion: reduce)').matches;
    function build() {
      box.innerHTML = '';
      next = 0;
      for (let i = 0; i < count(); i++) {
        const s = document.createElement('div');
        s.className = 'strip';
        s.style.setProperty('--grow', widths[i % widths.length]);
        s.dataset.base = widths[i % widths.length];
        const im = new Image();
        im.alt = ''; im.decoding = 'async'; im.src = src(take());
        s.append(im);
        box.append(s);
      }
    }
    let last = -1;
    async function pulse() {
      if (document.hidden || still()) return;
      const all = [...box.children];
      if (!all.length) return;
      let i; do { i = Math.floor(Math.random() * all.length); } while (all.length > 1 && i === last);
      last = i;
      const s = all[i];
      const n = take();
      const pre = new Image(); pre.src = src(n);              // load the next photo while the strip stretches
      s.classList.remove('back'); s.classList.add('stretch');
      s.style.setProperty('--grow', Number(s.dataset.base) * 3.2);
      await new Promise(r => setTimeout(r, 1300));
      try { await pre.decode(); } catch {}
      const old = s.querySelector('img');
      const im = new Image(); im.alt = ''; im.src = pre.src; im.className = 'out';
      s.append(im);
      requestAnimationFrame(() => { im.classList.remove('out'); old.classList.add('out'); });
      setTimeout(() => old.remove(), 600);
      s.classList.remove('stretch'); s.classList.add('back');
      s.style.setProperty('--grow', s.dataset.base);
    }
    build();
    let n = count();
    addEventListener('resize', () => { if (count() !== n) { n = count(); build(); } });
    setInterval(pulse, 2600);
  })();
})();
