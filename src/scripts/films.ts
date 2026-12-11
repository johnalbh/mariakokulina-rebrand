// Films (src/components/sections/FilmsSection.astro): cada reel se reproduce sin sonido mientras se ve
// y se para al salir de la pantalla; el botón activa o quita el sonido (solo uno suena a la vez).

const videos = [...document.querySelectorAll<HTMLVideoElement>('video[data-film]')];

const play = (v: HTMLVideoElement) => { void v.play().catch(() => undefined); };

if (videos.length && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const v = e.target as HTMLVideoElement;
      if (e.isIntersecting) play(v);
      else v.pause();
    }
  }, { threshold: 0.35 });
  videos.forEach((v) => io.observe(v));
}

function setSound(btn: HTMLButtonElement, video: HTMLVideoElement, on: boolean) {
  video.muted = !on;
  btn.setAttribute('aria-pressed', String(on));
  btn.setAttribute('aria-label', (on ? btn.dataset.off : btn.dataset.on) ?? '');
  btn.classList.toggle('is-on', on);
}

document.querySelectorAll<HTMLButtonElement>('[data-film-sound]').forEach((btn) => {
  const video = btn.closest('.film-frame')?.querySelector<HTMLVideoElement>('video[data-film]');
  if (!video) return;
  btn.addEventListener('click', () => {
    const on = video.muted;
    if (on) {
      document.querySelectorAll<HTMLButtonElement>('[data-film-sound].is-on').forEach((other) => {
        const ov = other.closest('.film-frame')?.querySelector<HTMLVideoElement>('video[data-film]');
        if (ov && other !== btn) setSound(other, ov, false);
      });
    }
    setSound(btn, video, on);
    if (on) play(video);
  });
});
