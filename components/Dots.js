'use client';

import { useEffect, useRef } from 'react';

// The wave of dots behind every header. Each dot grows and shrinks as the crest passes, from the lower left
// to the upper right. The biggest dots are 70% of the space each one has, so they never touch.
function wave(w, h, t) {
  const wide = w > 700;
  const step = wide ? 14 : 11;
  const most = step * 0.35;
  const long = wide ? 450 : 290;
  const list = [];
  for (let y = h - step / 2, row = 0; y > -step; y -= step * 0.866, row += 1) {
    for (let x = step / 2 + ((row % 2) * step) / 2; x < w + step; x += step) {
      const far = (x + h - y) / Math.SQRT2;
      const now = 0.5 + 0.5 * Math.cos(2 * Math.PI * (far / long - (t === null ? 0 : t / 6)));
      list.push([x, y, most * (0.22 + 0.78 * now)]);
    }
  }
  return list;
}

export default function Dots({ dark = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    const ctx = el?.getContext?.('2d');
    if (!ctx) return undefined;
    let raf = 0;
    let away = false;
    const draw = (t) => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      const sharp = Math.min(2, window.devicePixelRatio || 1);
      if (el.width !== Math.round(w * sharp) || el.height !== Math.round(h * sharp)) {
        el.width = Math.round(w * sharp);
        el.height = Math.round(h * sharp);
      }
      ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = dark ? 'rgba(255, 255, 255, 0.075)' : 'rgba(0, 0, 0, 0.2)';
      ctx.beginPath();
      for (const [x, y, r] of wave(w, h, t)) {
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, 2 * Math.PI);
      }
      ctx.fill();
    };
    // Standing still for anyone who has turned motion off.
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const go = () => {
      cancelAnimationFrame(raf);
      if (calm.matches) {
        draw(null);
        return;
      }
      let last = 0;
      const next = (now) => {
        raf = requestAnimationFrame(next);
        if (away || now - last < 32) return;
        last = now;
        draw(now / 1000);
      };
      draw(performance.now() / 1000);
      raf = requestAnimationFrame(next);
    };
    const size = new ResizeObserver(go);
    size.observe(el);
    const seen = window.IntersectionObserver && new IntersectionObserver((all) => { away = !all[all.length - 1].isIntersecting; });
    seen?.observe(el);
    calm.addEventListener('change', go);
    go();
    return () => {
      cancelAnimationFrame(raf);
      size.disconnect();
      seen?.disconnect();
      calm.removeEventListener('change', go);
    };
  }, [dark]);
  return <canvas ref={ref} className="dots" aria-hidden="true" />;
}
