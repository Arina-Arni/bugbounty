// Smooth Canvas 2D cursor glitter trail ("ছোট ছোট ঝিলিমিলি") across all pages.
// Runs only while particles are alive (0% CPU when mouse is idle) and respects reduced motion.
import { useEffect, useRef } from 'react';

const DARK_COLORS = ['#a78bfa', '#f472b6', '#67e8f9', '#fde047', '#f5d0fe', '#34d399'];
const LIGHT_COLORS = ['#7c3aed', '#db2777', '#0891b2', '#d97706', '#9333ea', '#059669'];

export default function CursorSparkles() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return undefined;

    const ctx = canvas.getContext('2d');
    let W = window.innerWidth;
    let H = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const particles = [];
    let raf = 0;
    let lastTime = performance.now();
    let lastX = -999;
    let lastY = -999;
    let lastSpawn = 0;

    const palette = () => (document.documentElement.dataset.theme === 'light' ? LIGHT_COLORS : DARK_COLORS);

    const spawn = (x, y, count = 2) => {
      const colors = palette();
      for (let i = 0; i < count; i += 1) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 12 + Math.random() * 28;
        particles.push({
          x: x + (Math.random() - 0.5) * 8,
          y: y + (Math.random() - 0.5) * 8,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed + 10,
          size: 2.2 + Math.random() * 3.8,
          life: 0.45 + Math.random() * 0.4,
          age: 0,
          rot: Math.random() * Math.PI,
          rotSpeed: (Math.random() - 0.5) * 5,
          twPhase: Math.random() * Math.PI * 2,
          color: colors[Math.floor(Math.random() * colors.length)],
          star: Math.random() < 0.65,
        });
      }
      if (particles.length > 90) particles.splice(0, particles.length - 90);
    };

    const drawStar = (x, y, r, rot) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.beginPath();
      const inner = r * 0.34;
      for (let i = 0; i < 8; i += 1) {
        const rad = i % 2 === 0 ? r : inner;
        const a = (i * Math.PI) / 4;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const tick = (now) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      ctx.clearRect(0, 0, W, H);

      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.age += dt;
        if (p.age >= p.life) {
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.96;
        p.vy += 18 * dt;
        p.rot += p.rotSpeed * dt;

        const progress = p.age / p.life;
        const fade = progress < 0.2 ? progress / 0.2 : 1 - (progress - 0.2) / 0.8;
        const twinkle = 0.55 + 0.45 * Math.sin(p.age * 24 + p.twPhase);
        const alpha = Math.max(0, Math.min(1, fade * twinkle));

        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 6;
        if (p.star) {
          drawStar(p.x, p.y, p.size * (0.7 + 0.3 * fade), p.rot);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;

      if (particles.length > 0) {
        raf = requestAnimationFrame(tick);
      } else {
        raf = 0;
      }
    };

    const startLoop = () => {
      if (!raf) {
        lastTime = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };

    const onMove = (e) => {
      if (e.pointerType === 'touch') return;
      const now = performance.now();
      const dist = Math.hypot(e.clientX - lastX, e.clientY - lastY);
      if (dist < 6 && now - lastSpawn < 24) return;
      lastX = e.clientX;
      lastY = e.clientY;
      lastSpawn = now;
      spawn(e.clientX, e.clientY, dist > 28 ? 3 : 2);
      startLoop();
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
    };
  }, []);

  return <canvas ref={ref} className="cursor-sparkles-canvas" aria-hidden="true" />;
}
