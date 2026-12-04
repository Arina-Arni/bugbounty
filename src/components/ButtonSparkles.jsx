// Button click glow + twinkling sparkle burst ("জ্বলজ্বল করে ঝিকিমিকি") across the entire app.
import { useEffect, useState } from 'react';

const COLORS = ['#a78bfa', '#ec4899', '#67e8f9', '#fde047', '#f5d0fe', '#34d399'];
let sparkId = 0;

export default function ButtonSparkles() {
  const [sparks, setSparks] = useState([]);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return undefined;

    const trigger = (el, clientX, clientY) => {
      if (!el || el.disabled) return;
      el.classList.remove('bb-sparkle-active');
      // Force reflow so rapid consecutive clicks replay the glow + shimmer sweep.
      void el.offsetWidth;
      el.classList.add('bb-sparkle-active');
      window.setTimeout(() => el.classList.remove('bb-sparkle-active'), 720);

      const rect = el.getBoundingClientRect();
      const cx = clientX && clientX > 0 ? clientX : rect.left + rect.width / 2;
      const cy = clientY && clientY > 0 ? clientY : rect.top + rect.height / 2;

      // Also ripple a soft pulse in the global ReviewBackdrop behind all pages.
      window.dispatchEvent(new CustomEvent('bb:wave', { detail: { x: cx, y: cy } }));

      const count = 11;
      const batch = Array.from({ length: count }, (_, i) => {
        sparkId += 1;
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
        const dist = 20 + Math.random() * 34;
        const ox = (Math.random() - 0.5) * Math.min(rect.width * 0.65, 56);
        const oy = (Math.random() - 0.5) * Math.min(rect.height * 0.5, 16);
        return {
          id: sparkId,
          x: cx + ox,
          y: cy + oy,
          dx: Math.cos(angle) * dist,
          dy: Math.sin(angle) * dist - 6,
          size: 7 + Math.random() * 8,
          color: COLORS[Math.floor(Math.random() * COLORS.length)],
          delay: Math.random() * 90,
          star: i % 2 === 0,
        };
      });

      setSparks((prev) => [...prev.slice(-36), ...batch]);
      const ids = new Set(batch.map((b) => b.id));
      window.setTimeout(() => {
        setSparks((prev) => prev.filter((s) => !ids.has(s.id)));
      }, 820);
    };

    const onClick = (e) => {
      const target = e.target?.closest?.('button, .btn, .nav-link, .sample-card, .challenge-card, .chip');
      if (target) trigger(target, e.clientX, e.clientY);
    };

    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  if (!sparks.length) return null;

  return (
    <div className="sparkle-overlay" aria-hidden="true">
      {sparks.map((s) => (
        <span
          key={s.id}
          className={`spark-particle ${s.star ? 'spark-star' : 'spark-dot'}`}
          style={{
            left: `${s.x}px`,
            top: `${s.y}px`,
            width: `${s.size}px`,
            height: `${s.size}px`,
            color: s.color,
            '--dx': `${s.dx}px`,
            '--dy': `${s.dy}px`,
            '--delay': `${s.delay}ms`,
          }}
        />
      ))}
    </div>
  );
}
