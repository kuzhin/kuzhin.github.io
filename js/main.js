/* KUZHIN PORTFOLIO — zero-dependency interactions.
   Signal data is SYNTHETIC. The display uses a simple moving-average smoother,
   not a claim that the production DSP algorithm or real data are shown. */
(() => {
  'use strict';

  const $ = (selector) => document.querySelector(selector);
  const year = $('#year');
  if (year) year.textContent = String(new Date().getFullYear());

  const navToggle = $('#nav-toggle');
  const nav = $('#site-nav');
  const closeNav = () => {
    if (!navToggle || !nav) return;
    nav.classList.remove('open');
    navToggle.setAttribute('aria-expanded', 'false');
    navToggle.setAttribute('aria-label', 'Открыть меню');
  };
  navToggle?.addEventListener('click', () => {
    const open = !nav.classList.contains('open');
    nav.classList.toggle('open', open);
    navToggle.setAttribute('aria-expanded', String(open));
    navToggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
  });
  nav?.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeNav));
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeNav(); });

  const progress = $('#progress-bar');
  let scrollQueued = false;
  const updateScrollProgress = () => {
    if (!progress) return;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.width = `${max <= 0 ? 100 : Math.max(0, Math.min(100, 100 * scrollY / max))}%`;
    scrollQueued = false;
  };
  window.addEventListener('scroll', () => {
    if (!scrollQueued) { scrollQueued = true; requestAnimationFrame(updateScrollProgress); }
  }, { passive: true });
  window.addEventListener('resize', updateScrollProgress);
  updateScrollProgress();

  const slider = $('#comparison-slider');
  const comparison = $('#comparison');
  slider?.addEventListener('input', () => {
    comparison?.style.setProperty('--reveal', `${slider.value}%`);
    slider.setAttribute('aria-valuetext', `Показано ${slider.value}% изображения с разметкой`);
  });

  const dialog = $('#pdf-dialog');
  $('#zoom-pdf')?.addEventListener('click', () => {
    if (dialog?.showModal) dialog.showModal();
    else window.open('assets/isometry-after.pdf', '_blank', 'noopener');
  });
  $('#close-pdf-dialog')?.addEventListener('click', () => dialog?.close());
  dialog?.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });

  // Animated sample: deterministic mathematical waveform plus seeded pseudo-noise.
  // Low-pass visualization is made with a moving average for illustration only.
  const sampleCount = 2600;
  let seed = 24852;
  const random = () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const clean = new Float32Array(sampleCount);
  const noisy = new Float32Array(sampleCount);
  const smoothed = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    const t = i / 62;
    const envelope = 0.83 + 0.19 * Math.sin(t * 0.48);
    clean[i] = envelope * (0.57 * Math.sin(t * 2.1) + 0.2 * Math.sin(t * 4.05 + 0.6))
      + 0.15 * Math.sin(t * 0.54);
    noisy[i] = clean[i] + 0.18 * Math.sin(t * 19.8) + 0.10 * Math.sin(t * 28.7)
      + 0.30 * (random() - 0.5);
  }
  const kernelRadius = 10;
  for (let i = 0; i < sampleCount; i++) {
    let sum = 0, count = 0;
    for (let k = -kernelRadius; k <= kernelRadius; k++) {
      const j = Math.max(0, Math.min(sampleCount - 1, i + k));
      sum += noisy[j]; count++;
    }
    smoothed[i] = sum / count;
  }

  const chartSpecs = [
    { el: $('#hero-noisy'), data: noisy, stroke: '#d29a7d', amp: 1.20, grid: '#31473d', lineWidth: 1.65 },
    { el: $('#hero-clean'), data: smoothed, stroke: '#a0dcaf', amp: 1.20, grid: '#31473d', lineWidth: 2.4 },
    { el: $('#signal-raw'), data: noisy, stroke: '#e3a283', amp: 1.20, grid: '#345044', lineWidth: 1.9 },
    { el: $('#signal-filtered'), data: smoothed, stroke: '#a4e3b5', amp: 1.20, grid: '#345044', lineWidth: 2.5 }
  ].filter((item) => item.el);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let manuallyPaused = false;
  let visible = true;
  let frame = 0;
  let phase = 120;
  let lastTime = 0;
  let resizeObserver;

  const fitCanvas = (canvas) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { context, width: rect.width, height: rect.height };
  };
  const drawChart = (spec, offset) => {
    const fitted = fitCanvas(spec.el);
    if (!fitted) return;
    const { context: ctx, width: w, height: h } = fitted;
    ctx.clearRect(0, 0, w, h);
    const pad = 4;
    ctx.strokeStyle = spec.grid;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let v = 1; v <= 3; v++) { const y = h * v / 4; ctx.moveTo(0, y); ctx.lineTo(w, y); }
    for (let v = 1; v <= 7; v++) { const x = w * v / 8; ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    ctx.stroke();
    ctx.strokeStyle = '#607b6d'; ctx.setLineDash([2, 5]); ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke(); ctx.setLineDash([]);
    const visibleSamples = 340;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 1.5) {
      const sample = Math.floor(offset + x / w * visibleSamples) % sampleCount;
      const y = h / 2 - spec.data[sample] / spec.amp * (h / 2 - pad);
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = spec.stroke;
    ctx.lineWidth = spec.lineWidth;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
  };
  const renderAll = () => chartSpecs.forEach((spec) => drawChart(spec, Math.floor(phase)));
  const animate = (time) => {
    frame = 0;
    const delta = lastTime ? Math.min(time - lastTime, 80) : 16;
    lastTime = time;
    if (!reducedMotion.matches && !manuallyPaused && visible && !document.hidden) {
      phase = (phase + delta * 0.035) % (sampleCount - 400);
      renderAll();
      frame = requestAnimationFrame(animate);
    }
  };
  const syncAnimation = () => {
    cancelAnimationFrame(frame); frame = 0; lastTime = 0;
    renderAll();
    if (!manuallyPaused && !reducedMotion.matches && visible && !document.hidden) frame = requestAnimationFrame(animate);
  };

  const pauseButton = $('#signal-pause');
  pauseButton?.addEventListener('click', () => {
    manuallyPaused = !manuallyPaused;
    pauseButton.setAttribute('aria-pressed', String(manuallyPaused));
    pauseButton.setAttribute('aria-label', manuallyPaused ? 'Возобновить анимацию сигнала' : 'Остановить анимацию сигнала');
    const label = pauseButton.querySelector('.pause-label');
    const icon = pauseButton.querySelector('.pause-icon');
    if (label) label.textContent = manuallyPaused ? 'Продолжить' : 'Пауза';
    if (icon) icon.textContent = manuallyPaused ? '▶' : 'Ⅱ';
    syncAnimation();
  });
  reducedMotion.addEventListener?.('change', syncAnimation);
  document.addEventListener('visibilitychange', syncAnimation);
  resizeObserver = new ResizeObserver(syncAnimation);
  chartSpecs.forEach(({el}) => resizeObserver.observe(el));
  syncAnimation();

  // Content is deliberately always visible. Important details are not
  // gated behind on-scroll animation or IntersectionObserver support.

})();
