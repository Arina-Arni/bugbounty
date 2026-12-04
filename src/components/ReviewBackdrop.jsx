// Review page background, behind the glass panels: a slow network of neurons with signals running
// along its links, code symbols floating up, and soft colour clouds. It reacts to the work in front:
// every analysis sends a wave out from the editor, one node turns red per bug found (up to 6), and an
// applied fix sends a green wave that turns them green. Now and then a node flashes red, then green.
// Canvas 2D, ~30 fps, pauses in a hidden tab; one still frame when reduced motion is on.
// Listens for the window event 'bb:analyzed' (detail: { error, warning, info, fixed }).
import { useEffect, useRef } from 'react';

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const TOKENS = ['{ }', '</>', '=>', '( )', ';', '[ ]', '!==', 'if', 'null', 'await', 'def', '&&', '?.', '//', '===', 'try', 'None', 'fn()', '0x1F', 'return'];

const PALETTES = {
  dark: {
    blend: 'lighter',
    lineA: '139,92,246',
    lineB: '103,232,249',
    node: '103,232,249',
    token: '196,181,253',
    clouds: ['139,92,246', '236,72,153', '34,211,238'],
    red: '248,113,113',
    green: '52,211,153',
    wave: '167,139,250',
    k: { line: 0.42, node: 1, token: 0.16, cloud: 0.13, wave: 0.45 },
  },
  light: {
    blend: 'source-over',
    lineA: '124,58,237',
    lineB: '8,145,178',
    node: '99,102,241',
    token: '109,40,217',
    clouds: ['196,181,253', '251,207,232', '165,243,252'],
    red: '220,38,38',
    green: '5,150,105',
    wave: '124,58,237',
    k: { line: 0.3, node: 0.75, token: 0.13, cloud: 0.5, wave: 0.4 },
  },
};
const paletteNow = () => PALETTES[document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'];

function glowSprite(rgb, core = 0.32) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, `rgba(${rgb},1)`);
  grd.addColorStop(core, `rgba(${rgb},0.45)`);
  grd.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  return c;
}

export default function ReviewBackdrop() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sprites = {};
    const spr = (c) => (sprites[c] ||= glowSprite(c));
    const LINK = 150;
    let W = 0;
    let H = 0;
    let nodes = [];
    let tokens = [];
    let clouds = [];
    let pulses = [];
    let waves = [];
    let raf = 0;
    let last = performance.now();
    let lastDraw = 0;
    const start = performance.now();
    let nextAmbient = 4;

    const newToken = (anywhere) => ({
      text: pick(TOKENS),
      x: rand(0.03, 0.97) * W,
      y: anywhere ? rand(0, H) : H + rand(10, 80),
      vy: -rand(7, 16),
      size: rand(11, 19),
      life: rand(9, 16),
      age: anywhere ? rand(0, 8) : 0,
      rot: rand(-0.12, 0.12),
    });

    const populate = () => {
      const count = Math.max(34, Math.min(80, Math.round((W * H) / 21000)));
      nodes = Array.from({ length: count }, () => ({
        x: rand(0, W),
        y: rand(0, H),
        vx: rand(-9, 9),
        vy: rand(-9, 9),
        r: rand(0.9, 2.3),
        alt: Math.random() < 0.4,
        tw: rand(0, TAU),
        flash: 0,
        bug: 0,
        fix: 0,
        hitBy: -1,
      }));
      tokens = Array.from({ length: Math.round(count / 4) }, () => newToken(true));
      clouds = [0, 1, 2].map((i) => ({ fx: rand(0.1, 0.9), fy: rand(0.1, 0.9), r: rand(0.3, 0.45), ph: rand(0, TAU), sp: rand(0.04, 0.08), ci: i }));
      pulses = [];
    };

    const resize = () => {
      const oldW = W;
      const oldH = H;
      W = window.innerWidth;
      H = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!nodes.length) populate();
      else
        for (const n of nodes) {
          n.x *= W / oldW;
          n.y *= H / oldH;
        }
      if (reduced) draw(performance.now(), true);
    };

    // Analysis finished in front: wave from the editor, red nodes for bugs, green for fixes.
    let lastWave = 0;
    const onAnalyzed = (e) => {
      const d = e.detail || {};
      const now = performance.now();
      if (now - lastWave < 700 && !(d.fixed > 0)) return;
      lastWave = now;
      const pane = document.querySelector('.editor-pane')?.getBoundingClientRect();
      const x = pane ? pane.left + pane.width / 2 : W / 2;
      const y = pane ? pane.top + pane.height / 2 : H / 2;
      const fixed = d.fixed > 0;
      const id = now;
      waves.push({ id, x, y, t: 0, kind: fixed ? 'green' : 'scan' });
      if (fixed) {
        const sick = nodes.filter((n) => n.bug > 0);
        for (let i = 0; i < Math.min(d.fixed, 6); i += 1) {
          const n = sick[i] || pick(nodes);
          n.pendingFix = id;
        }
      } else {
        const bugs = Math.min(6, (d.error || 0) + (d.warning || 0));
        for (const n of nodes) if (n.bug > 0 && !n.pendingFix) n.bug = Math.min(n.bug, 0.6);
        for (let i = 0; i < bugs; i += 1) pick(nodes).pendingBug = id;
      }
      if (reduced) draw(performance.now(), true);
    };

    // Interactive button/page wave: clicking a button sends a soft ripple across the backdrop.
    const onWave = (e) => {
      const d = e.detail || {};
      const now = performance.now();
      if (now - lastWave < 180) return;
      lastWave = now;
      const x = typeof d.x === 'number' ? d.x : W / 2;
      const y = typeof d.y === 'number' ? d.y : H / 2;
      waves.push({ id: now, x, y, t: 0, kind: d.kind || 'scan' });
      if (reduced) draw(performance.now(), true);
    };

    function draw(now, still = false) {
      const dt = still ? 0 : Math.min(0.06, (now - last) / 1000);
      last = now;
      const t = (now - start) / 1000;
      const P = paletteNow();
      const { k } = P;
      const fadeIn = still ? 1 : Math.min(1, t / 1.2);
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = P.blend;

      // soft colour clouds
      for (const c of clouds) {
        const x = (c.fx + 0.06 * Math.sin(t * c.sp + c.ph)) * W;
        const y = (c.fy + 0.06 * Math.cos(t * c.sp * 0.8 + c.ph)) * H;
        const r = c.r * Math.max(W, H);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(${P.clouds[c.ci]},${k.cloud * fadeIn})`);
        g.addColorStop(1, `rgba(${P.clouds[c.ci]},0)`);
        ctx.fillStyle = g;
        ctx.globalAlpha = 1;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }

      // move nodes; waves light them up as they pass
      for (const w of waves) w.t += dt;
      waves = waves.filter((w) => w.t < 2.4);
      for (const n of nodes) {
        n.x += n.vx * dt;
        n.y += n.vy * dt;
        if (n.x < -20) n.x = W + 20;
        if (n.x > W + 20) n.x = -20;
        if (n.y < -20) n.y = H + 20;
        if (n.y > H + 20) n.y = -20;
        n.flash = Math.max(0, n.flash - dt * 1.4);
        n.bug = Math.max(0, n.bug - dt);
        n.fix = Math.max(0, n.fix - dt);
        for (const w of waves) {
          if (n.hitBy === w.id) continue;
          if (Math.hypot(n.x - w.x, n.y - w.y) <= w.t * 720) {
            n.hitBy = w.id;
            n.flash = 1;
            if (n.pendingBug === w.id) {
              n.bug = 5.5;
              n.fix = 0;
              n.pendingBug = 0;
            }
            if (n.pendingFix === w.id) {
              n.bug = 0;
              n.fix = 2.6;
              n.pendingFix = 0;
            }
          }
        }
      }

      // links, batched by colour and strength
      const paths = [[], []].map(() => [new Path2D(), new Path2D(), new Path2D()]);
      const near = nodes.map(() => []);
      for (let i = 0; i < nodes.length; i += 1) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j += 1) {
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          if (Math.abs(dx) > LINK || Math.abs(dy) > LINK) continue;
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d > LINK) continue;
          near[i].push(j);
          near[j].push(i);
          const s = d < LINK * 0.4 ? 2 : d < LINK * 0.7 ? 1 : 0;
          const p = paths[a.alt && b.alt ? 1 : 0][s];
          p.moveTo(a.x, a.y);
          p.lineTo(b.x, b.y);
        }
      }
      ctx.lineWidth = 0.8;
      [P.lineA, P.lineB].forEach((col, ci) => {
        ctx.strokeStyle = `rgb(${col})`;
        [0.25, 0.55, 1].forEach((m, s) => {
          ctx.globalAlpha = k.line * m * fadeIn;
          ctx.stroke(paths[ci][s]);
        });
      });

      // signals running along the links
      if (!still) {
        while (pulses.length < 10) {
          const from = Math.floor(Math.random() * nodes.length);
          if (!near[from].length) break;
          pulses.push({ from, to: pick(near[from]), p: 0, speed: rand(0.9, 1.6), hops: Math.floor(rand(3, 7)) });
        }
        pulses = pulses.filter((pl) => {
          pl.p += dt * pl.speed;
          if (pl.p >= 1) {
            pl.hops -= 1;
            const options = near[pl.to].filter((j) => j !== pl.from);
            if (pl.hops <= 0 || !options.length) return false;
            pl.from = pl.to;
            pl.to = pick(options);
            pl.p = 0;
          }
          const a = nodes[pl.from];
          const b = nodes[pl.to];
          if (Math.hypot(a.x - b.x, a.y - b.y) > LINK * 1.1) return false;
          const x = a.x + (b.x - a.x) * pl.p;
          const y = a.y + (b.y - a.y) * pl.p;
          ctx.globalAlpha = 0.85 * fadeIn;
          ctx.drawImage(spr(P.node), x - 5, y - 5, 10, 10);
          return true;
        });
      }

      // nodes
      for (const n of nodes) {
        const tw = 0.6 + 0.4 * Math.sin(t * 1.7 + n.tw);
        ctx.globalAlpha = Math.min(1, k.node * tw + n.flash * 0.6) * fadeIn;
        const s = n.r * (3 + n.flash * 3);
        ctx.drawImage(spr(P.node), n.x - s, n.y - s, s * 2, s * 2);
        if (n.bug > 0 || n.fix > 0) {
          const col = n.bug > 0 ? P.red : P.green;
          const life = n.bug > 0 ? Math.min(1, n.bug / 0.6) : Math.min(1, n.fix / 0.6);
          const beat = 0.5 + 0.5 * Math.sin(t * 5);
          ctx.globalAlpha = 0.9 * life;
          ctx.drawImage(spr(col), n.x - 8, n.y - 8, 16, 16);
          ctx.strokeStyle = `rgb(${col})`;
          ctx.lineWidth = 1.3;
          ctx.globalAlpha = 0.55 * life * (n.bug > 0 ? beat : 1);
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.bug > 0 ? 9 + beat * 4 : 8 + (2.6 - n.fix) * 7, 0, TAU);
          ctx.stroke();
        }
      }

      // waves
      for (const w of waves) {
        const r = w.t * 720;
        const a = Math.max(0, 1 - w.t / 2.4);
        const col = w.kind === 'green' ? P.green : P.wave;
        ctx.strokeStyle = `rgb(${col})`;
        ctx.globalAlpha = k.wave * a * 0.35;
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(w.x, w.y, r, 0, TAU);
        ctx.stroke();
        ctx.globalAlpha = k.wave * a;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      // floating code symbols
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = `rgb(${P.token})`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      tokens = tokens.map((tk) => {
        tk.age += dt;
        tk.y += tk.vy * dt;
        if (tk.age > tk.life || tk.y < -30) return newToken(false);
        const life = Math.sin(Math.PI * Math.min(1, tk.age / tk.life));
        ctx.globalAlpha = k.token * life * fadeIn;
        ctx.font = `600 ${tk.size}px 'JetBrains Mono Variable', ui-monospace, monospace`;
        ctx.save();
        ctx.translate(tk.x, tk.y);
        ctx.rotate(tk.rot);
        ctx.fillText(tk.text, 0, 0);
        ctx.restore();
        return tk;
      });

      // ambient: now and then a node catches a bug and gets it fixed
      if (!still && t > nextAmbient) {
        nextAmbient = t + rand(6, 9);
        const n = pick(nodes);
        n.bug = 1.6;
        setTimeout(() => {
          n.bug = 0;
          n.fix = 2.6;
        }, 1500);
      }
      ctx.globalAlpha = 1;
    }

    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      if (document.hidden) {
        last = now;
        return;
      }
      if (now - lastDraw < 31) return; // ~30 fps is plenty for slow drift, and cheaper under the blurred glass
      lastDraw = now;
      draw(now);
    };

    resize();
    window.addEventListener('resize', resize);
    // with reduced motion there is no loop, so redraw the still frame when the theme changes
    const mo = new MutationObserver(() => reduced && draw(performance.now(), true));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    window.addEventListener('bb:analyzed', onAnalyzed);
    window.addEventListener('bb:wave', onWave);
    if (reduced) draw(performance.now(), true);
    else raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      mo.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('bb:analyzed', onAnalyzed);
      window.removeEventListener('bb:wave', onWave);
    };
  }, []);

  return <canvas ref={ref} className="review-backdrop" aria-hidden="true" />;
}
