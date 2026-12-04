// Hero background: a glowing wireframe brain made of ~300 connected neurons, slowly turning in 3D,
// with signals running along its connections, a neural network spreading out around it and soft
// bokeh lights. On load the neurons fly in from all sides and assemble the brain.
// Every few seconds one neuron flashes red (a bug) and then green (fixed).
// Canvas 2D, no libraries. Pauses when off screen; a still frame when reduced motion is on.
import { useEffect, useRef } from 'react';

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (t) => 1 - (1 - t) ** 3;
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// Dark theme: glowing light on black (additive). Light theme: ink-like teal and violet on white.
const PALETTES = {
  dark: {
    blend: 'lighter',
    cyan: '103,232,249',
    blue: '56,189,248',
    violet: '167,139,250',
    red: '248,113,113',
    green: '52,211,153',
    bokeh: ['251,146,60', '244,114,182', '34,211,238', '167,139,250', '56,189,248', '251,146,60'],
    neuron: '#e0fbff',
    glow: 1,
  },
  light: {
    blend: 'source-over',
    cyan: '8,145,178',
    blue: '37,99,235',
    violet: '124,58,237',
    red: '220,38,38',
    green: '5,150,105',
    bokeh: ['251,146,60', '236,72,153', '6,182,212', '139,92,246', '59,130,246', '251,146,60'],
    neuron: '#0e7490',
    glow: 0.55,
  },
};
const paletteNow = () => PALETTES[document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'];

// ---------- brain shape: side view, forehead on the left; units are brain half-widths ----------
const inCerebrum = (x, y) => {
  const bottom = 0.3 + 0.17 * Math.exp(-(((x + 0.05) / 0.38) ** 2)) - 0.1 * Math.max(0, -x - 0.45);
  return y <= bottom && Math.abs(x) ** 2.3 + Math.abs((y + 0.06) / 0.66) ** 2.1 <= 1;
};
const inCerebellum = (x, y) => ((x - 0.5) / 0.34) ** 2 + ((y - 0.47) / 0.2) ** 2 <= 1;
const inStem = (x, y) => {
  const left = 0.2 + (y - 0.35) * 0.15;
  return y > 0.35 && y < 0.86 && x > left && x < left + 0.16;
};
const partOf = (x, y) => (inCerebrum(x, y) ? 1 : inCerebellum(x, y) ? 2 : inStem(x, y) ? 3 : 0);
const depthOf = (x, y, part) => {
  if (part === 1) return 0.5 * Math.sqrt(Math.max(0.05, 1 - 0.85 * x * x - ((y + 0.06) / 0.72) ** 2));
  return part === 2 ? 0.26 : 0.1;
};

function outline(cx, cy, test, n) {
  const pts = [];
  for (let k = 0; k < n; k += 1) {
    const a = (k / n) * TAU;
    let r = 0;
    while (r < 1.6 && test(cx + Math.cos(a) * (r + 0.01), cy + Math.sin(a) * (r + 0.01))) r += 0.01;
    pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, z: 0 });
  }
  return pts;
}

function buildBrain() {
  const pts = [];
  for (let tries = 0; pts.length < 310 && tries < 40000; tries += 1) {
    const x = rand(-1, 1);
    const y = rand(-0.75, 0.88);
    const part = partOf(x, y);
    if (!part) continue;
    if (pts.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 < 0.0036)) continue;
    const d = depthOf(x, y, part);
    const z = (Math.random() < 0.55 ? 1 : -1) * d * rand(0.55, 1);
    pts.push({ x, y, z, part, tw: rand(0, TAU), big: Math.random() < 0.07, ox: rand(-3, 3), oy: rand(-2, 2), delay: rand(0, 0.55) });
  }
  const nbr = pts.map(() => []);
  const edges = [];
  pts.forEach((p, i) => {
    const near = [];
    pts.forEach((q, j) => {
      if (j === i) return;
      const d = (p.x - q.x) ** 2 + (p.y - q.y) ** 2 + (p.z - q.z) ** 2;
      if (d < 0.05) near.push([j, d]);
    });
    near.sort((a, b) => a[1] - b[1]);
    for (const [j] of near.slice(0, 3)) {
      if (nbr[i].includes(j)) continue;
      nbr[i].push(j);
      nbr[j].push(i);
      edges.push([i, j]);
    }
  });

  // gyri: wandering folds on the visible surface
  const folds = [];
  for (let f = 0; f < 34; f += 1) {
    let x;
    let y;
    do {
      x = rand(-0.95, 0.95);
      y = rand(-0.68, 0.38);
    } while (!inCerebrum(x, y));
    let ang = rand(0, TAU);
    const path = [];
    const len = Math.floor(rand(8, 17));
    for (let s = 0; s < len && inCerebrum(x, y); s += 1) {
      path.push({ x, y, z: depthOf(x, y, 1) * 0.97 });
      ang += rand(-0.95, 0.95);
      x += Math.cos(ang) * 0.045;
      y += Math.sin(ang) * 0.045;
    }
    if (path.length > 3) folds.push(path);
  }
  // cerebellum stripes
  for (let k = 1; k <= 4; k += 1) {
    const yy = 0.34 + k * 0.055;
    const path = [];
    for (let x = 0.16; x <= 0.86; x += 0.035) if (inCerebellum(x, yy + Math.sin(x * 9) * 0.012)) path.push({ x, y: yy + Math.sin(x * 9) * 0.012, z: 0.24 });
    if (path.length > 3) folds.push(path);
  }

  const shell = [outline(0, -0.08, inCerebrum, 140), outline(0.5, 0.47, inCerebellum, 70)];
  const front = pts.map((p, i) => (p.part === 1 && p.z > 0.25 ? i : -1)).filter((i) => i >= 0);
  return { pts, edges, nbr, folds, shell, front };
}

function sprite(rgb, size = 64, core = 0.4) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, `rgba(${rgb},1)`);
  grd.addColorStop(core, `rgba(${rgb},0.5)`);
  grd.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  return c;
}

function project(p, ca, sa, cb, sb) {
  const x1 = p.x * ca - p.z * sa;
  const z1 = p.x * sa + p.z * ca;
  const y1 = p.y * cb - z1 * sb;
  const z2 = p.y * sb + z1 * cb;
  const k = 3 / (3 - z2);
  return [x1 * k, y1 * k, z2];
}

export default function NeuralBrain({ replay = 0 }) {
  const ref = useRef(null);
  const t0 = useRef(0);

  useEffect(() => {
    t0.current = performance.now();
  }, [replay]);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const brain = buildBrain();
    const sprites = {};
    const spr = (c) => (sprites[c] ||= sprite(c, 64, 0.32));
    const bokeh = Array.from({ length: 26 }, () => ({
      fx: Math.random(),
      fy: Math.random(),
      vx: rand(-0.006, 0.006),
      vy: rand(-0.008, 0.002),
      r: rand(5, 26),
      ci: Math.floor(Math.random() * 6),
      a: rand(0.08, 0.32),
      sp: rand(0.4, 1.2),
      ph: rand(0, TAU),
    }));
    const net = Array.from({ length: 48 }, () => ({
      fx: 0.1 + 0.9 * Math.sqrt(Math.random()),
      fy: Math.random(),
      vx: rand(-0.008, 0.008),
      vy: rand(-0.01, 0.01),
      r: rand(0.8, 2.2),
    }));
    let pulses = [];
    let bugCycle = -1;
    let bugIndex = 0;
    let W = 0;
    let H = 0;
    let last = performance.now();
    let visible = true;
    let raf = 0;

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      W = r.width;
      H = r.height;
      const dpr = Math.min(window.devicePixelRatio || 1, W > 1500 ? 1.25 : 1.5);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (reduced) draw(performance.now(), true);
    };

    // Where the brain sits: centred over the code editor mock, its lower third behind the frosted editor.
    const anchor = () => {
      const visual = canvas.parentElement?.querySelector('.hero-visual');
      const vr = visual?.getBoundingClientRect();
      if (!vr || vr.width < 80) return null;
      const cr = canvas.getBoundingClientRect();
      return { cx: vr.left - cr.left + vr.width / 2, cy: vr.top - cr.top + 88, R: Math.min(185, vr.width * 0.4) };
    };

    function draw(now, still = false) {
      const t = still ? 12 : (now - t0.current) / 1000;
      const dt = still ? 0 : Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, W, H);
      const P = paletteNow();
      const { cyan: CYAN, blue: BLUE, violet: VIOLET, red: RED, green: GREEN } = P;
      ctx.globalCompositeOperation = P.blend;
      const A = anchor();
      const sideFade = (x) => 0.3 + 0.7 * smooth(W * 0.28, W * 0.62, x);
      const bgIn = smooth(0, 1.2, t);

      // bokeh
      for (const b of bokeh) {
        b.fx = (b.fx + b.vx * dt + 1.05) % 1.05;
        b.fy = (b.fy + b.vy * dt + 1.05) % 1.05;
        const x = b.fx * W;
        const y = b.fy * H;
        ctx.globalAlpha = b.a * (0.6 + 0.4 * Math.sin(t * b.sp + b.ph)) * bgIn;
        ctx.drawImage(spr(P.bokeh[b.ci]), x - b.r, y - b.r, b.r * 2, b.r * 2);
      }

      // surrounding neural network
      const np = net.map((n) => {
        n.fx = (n.fx + n.vx * dt + 1) % 1;
        n.fy = (n.fy + n.vy * dt + 1) % 1;
        return [n.fx * W, n.fy * H, n.r];
      });
      ctx.lineWidth = 0.7;
      for (let i = 0; i < np.length; i += 1) {
        for (let j = i + 1; j < np.length; j += 1) {
          const dx = np[i][0] - np[j][0];
          const dy = np[i][1] - np[j][1];
          const d2 = dx * dx + dy * dy;
          if (d2 > 140 * 140) continue;
          ctx.globalAlpha = (1 - Math.sqrt(d2) / 140) * 0.32 * sideFade((np[i][0] + np[j][0]) / 2) * bgIn;
          ctx.strokeStyle = `rgb(${VIOLET})`;
          ctx.beginPath();
          ctx.moveTo(np[i][0], np[i][1]);
          ctx.lineTo(np[j][0], np[j][1]);
          ctx.stroke();
        }
      }
      for (const [x, y, r] of np) {
        ctx.globalAlpha = 0.7 * sideFade(x) * bgIn;
        ctx.drawImage(spr(CYAN), x - r * 3, y - r * 3, r * 6, r * 6);
      }
      if (!A) return;

      // brain
      const { cx, cy, R } = A;
      const rotA = 0.22 * Math.sin(t * 0.3) + 0.1;
      const rotB = 0.06 * Math.sin(t * 0.21);
      const ca = Math.cos(rotA);
      const sa = Math.sin(rotA);
      const cb = Math.cos(rotB);
      const sb = Math.sin(rotB);
      for (const p of brain.pts) {
        const [X, Y, Z] = project(p, ca, sa, cb, sb);
        const q = ease(clamp01((t - p.delay) / 1.4));
        p.Z = Z;
        p.q = q;
        p.sx = cx + (p.ox * R * (1 - q) + X * R * q);
        p.sy = cy + (p.oy * R * (1 - q) + Y * R * q);
      }
      const lineIn = smooth(0.4, 1.6, t);
      const shapeIn = smooth(1.0, 2.0, t);

      // glow behind the brain
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.45);
      g.addColorStop(0, `rgba(${CYAN},${0.26 * P.glow})`);
      g.addColorStop(0.45, `rgba(${BLUE},${0.1 * P.glow})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = shapeIn;
      ctx.fillStyle = g;
      ctx.fillRect(cx - R * 1.5, cy - R * 1.5, R * 3, R * 3);

      // neurons connected to each other, brighter at the front
      const buckets = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
      for (const [i, j] of brain.edges) {
        const a = brain.pts[i];
        const b = brain.pts[j];
        const z = (a.Z + b.Z) / 2;
        const k = z > 0.22 ? 3 : z > 0 ? 2 : z > -0.22 ? 1 : 0;
        buckets[k].moveTo(a.sx, a.sy);
        buckets[k].lineTo(b.sx, b.sy);
      }
      ctx.strokeStyle = `rgb(${CYAN})`;
      ctx.lineWidth = 0.8;
      [0.08, 0.14, 0.24, 0.38].forEach((al, k) => {
        ctx.globalAlpha = al * lineIn;
        ctx.stroke(buckets[k]);
      });

      // folds and outline
      const curve = (path) => {
        const out = new Path2D();
        let prev = null;
        path.forEach((p, k) => {
          const [X, Y] = project(p, ca, sa, cb, sb);
          const x = cx + X * R;
          const y = cy + Y * R;
          if (!k) out.moveTo(x, y);
          else out.quadraticCurveTo(prev[0], prev[1], (prev[0] + x) / 2, (prev[1] + y) / 2);
          prev = [x, y];
        });
        return out;
      };
      const foldPath = new Path2D();
      brain.folds.forEach((f) => foldPath.addPath(curve(f)));
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = `rgb(${CYAN})`;
      ctx.globalAlpha = 0.12 * shapeIn;
      ctx.lineWidth = 4.5;
      ctx.stroke(foldPath);
      ctx.globalAlpha = 0.5 * shapeIn;
      ctx.lineWidth = 1.2;
      ctx.stroke(foldPath);
      const shellPath = new Path2D();
      brain.shell.forEach((s) => {
        const c = curve([...s, s[0], s[1]]);
        shellPath.addPath(c);
      });
      ctx.globalAlpha = 0.35 * shapeIn;
      ctx.lineWidth = 1.4;
      ctx.stroke(shellPath);
      ctx.globalAlpha = 0.08 * shapeIn;
      ctx.lineWidth = 7;
      ctx.stroke(shellPath);

      // lines from the brain out into the network
      ctx.lineWidth = 0.7;
      brain.shell[0].forEach((s, k) => {
        if (k % 10) return;
        const [X, Y] = project(s, ca, sa, cb, sb);
        const x = cx + X * R;
        const y = cy + Y * R;
        for (const [nx, ny] of np) {
          const d = Math.hypot(nx - x, ny - y);
          if (d > 220) continue;
          ctx.globalAlpha = (1 - d / 220) * 0.28 * shapeIn;
          ctx.strokeStyle = `rgb(${CYAN})`;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(nx, ny);
          ctx.stroke();
        }
      });

      // neurons
      ctx.fillStyle = P.neuron;
      for (const p of brain.pts) {
        const front = 0.25 + 0.75 * clamp01((p.Z + 0.5) / 1);
        const tw = 0.55 + 0.45 * Math.sin(t * 2.2 + p.tw);
        if (p.big) {
          ctx.globalAlpha = front * tw * p.q * 0.9;
          ctx.drawImage(spr(CYAN), p.sx - 6, p.sy - 6, 12, 12);
        } else {
          ctx.globalAlpha = front * tw * p.q;
          ctx.fillRect(p.sx - 0.9, p.sy - 0.9, 1.8, 1.8);
        }
      }

      // signals travelling along the connections
      if (!still && t > 1.4) {
        while (pulses.length < 24) {
          const from = Math.floor(Math.random() * brain.pts.length);
          if (!brain.nbr[from].length) continue;
          const to = brain.nbr[from][Math.floor(Math.random() * brain.nbr[from].length)];
          pulses.push({ from, to, k: 0, speed: rand(1.8, 3.4), hops: Math.floor(rand(3, 8)) });
        }
        pulses = pulses.filter((pl) => {
          pl.k += dt * pl.speed;
          if (pl.k >= 1) {
            const options = brain.nbr[pl.to].filter((j) => j !== pl.from);
            pl.hops -= 1;
            if (pl.hops <= 0 || !options.length) return false;
            pl.from = pl.to;
            pl.to = options[Math.floor(Math.random() * options.length)];
            pl.k = 0;
          }
          const a = brain.pts[pl.from];
          const b = brain.pts[pl.to];
          const x = a.sx + (b.sx - a.sx) * pl.k;
          const y = a.sy + (b.sy - a.sy) * pl.k;
          ctx.globalAlpha = 0.95 * (0.4 + 0.6 * clamp01((a.Z + b.Z + 1) / 1.6));
          ctx.drawImage(spr(CYAN), x - 6, y - 6, 12, 12);
          return true;
        });
      }

      // a bug: one neuron flashes red, then turns green (caught and fixed)
      if (!still && t > 3) {
        const cycle = Math.floor((t - 3) / 6);
        const phase = (t - 3) % 6;
        if (cycle !== bugCycle) {
          bugCycle = cycle;
          bugIndex = brain.front[Math.floor(Math.random() * brain.front.length)] ?? 0;
        }
        if (phase < 2) {
          const p = brain.pts[bugIndex];
          const red = phase < 1;
          const k = red ? phase : phase - 1;
          const col = red ? RED : GREEN;
          ctx.globalAlpha = 1 - k * 0.6;
          ctx.drawImage(spr(col), p.sx - 9, p.sy - 9, 18, 18);
          ctx.globalAlpha = (1 - k) * 0.9;
          ctx.strokeStyle = `rgb(${col})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, 5 + k * 16, 0, TAU);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    const loop = (now) => {
      if (visible && !document.hidden) draw(now);
      else last = now;
      raf = requestAnimationFrame(loop);
    };

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
    });
    io.observe(canvas);
    if (reduced) draw(performance.now(), true);
    else raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  return <canvas ref={ref} className="hero-canvas" aria-hidden="true" />;
}
