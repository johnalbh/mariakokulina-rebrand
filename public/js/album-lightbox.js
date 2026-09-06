/* Lightbox de álbum: window.AlbumLightbox.open({ title, meta, url, photos:[{src,thumb,alt}] }, startIndex) */
(function () {
  const el = document.getElementById('albumLb');
  if (!el) return;
  const img = document.getElementById('albLbImg'), thumbs = document.getElementById('albLbThumbs'), counter = document.getElementById('albLbCounter');
  const title = document.getElementById('albLbTitle'), meta = document.getElementById('albLbMeta');
  const stage = document.getElementById('albLbStage');
  let album = null, i = 0, lastFocus = null;
  const pad = (n) => String(n).padStart(2, '0');
  const preload = (k) => { if (!album) return; const p = album.photos[(k + album.photos.length) % album.photos.length]; if (p) { const im = new Image(); im.src = p.src; } };
  function render() {
    thumbs.innerHTML = album.photos.map((p, k) =>
      `<li><button type="button" class="alb-lb-thumb${k === i ? ' is-active' : ''}" data-i="${k}" aria-label="${k + 1} / ${album.photos.length}"><img src="${p.thumb}" alt="" loading="lazy" decoding="async"/><span class="alb-num">${pad(k + 1)}</span></button></li>`
    ).join('');
  }
  function show(k) {
    const n = album.photos.length; i = ((k % n) + n) % n;
    const p = album.photos[i];
    img.src = p.src; img.alt = p.alt || album.title || '';
    counter.textContent = `${i + 1} / ${n}`;
    thumbs.querySelectorAll('.alb-lb-thumb').forEach((t, k2) => t.classList.toggle('is-active', k2 === i));
    const active = thumbs.querySelector('.alb-lb-thumb.is-active'); if (active) active.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    preload(i + 1); preload(i - 1);
  }
  function open(a, start) {
    album = a; i = start || 0;
    title.textContent = a.title || ''; meta.textContent = a.meta || '';
    render(); show(i);
    el.classList.add('is-open'); el.setAttribute('aria-hidden', 'false'); document.body.style.overflow = 'hidden';
    lastFocus = document.activeElement; document.getElementById('albLbClose').focus();
  }
  function close() {
    el.classList.remove('is-open'); el.setAttribute('aria-hidden', 'true'); document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  document.getElementById('albLbPrev').addEventListener('click', () => show(i - 1));
  document.getElementById('albLbNext').addEventListener('click', () => show(i + 1));
  document.getElementById('albLbClose').addEventListener('click', close);
  thumbs.addEventListener('click', (e) => { const b = e.target.closest('.alb-lb-thumb'); if (b) show(+b.dataset.i); });
  stage.addEventListener('click', (e) => { if (e.target === stage) close(); });
  document.addEventListener('keydown', (e) => {
    if (!el.classList.contains('is-open')) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft') show(i - 1);
    if (e.key === 'ArrowRight') show(i + 1);
  });
  let tx = null;
  stage.addEventListener('touchstart', (e) => { tx = e.touches[0].clientX; }, { passive: true });
  stage.addEventListener('touchend', (e) => { if (tx === null) return; const dx = e.changedTouches[0].clientX - tx; tx = null; if (Math.abs(dx) > 45) show(dx < 0 ? i + 1 : i - 1); });
  window.AlbumLightbox = { open, close, isOpen: () => el.classList.contains('is-open') };
})();
