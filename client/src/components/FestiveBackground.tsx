import { useEffect, useRef } from 'react';
import { useThemeSeason } from '../context/ThemeSeasonContext';

type Season = 'tet' | 'noel';

const TAU = Math.PI * 2;
const rand = (a: number, b: number) => a + Math.random() * (b - a);
function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

interface Petal {
  x: number;
  y: number;
  size: number;
  vy: number;
  drift: number;
  phase: number;
  swayAmp: number;
  swayFreq: number;
  rot: number;
  rotSpeed: number;
  tilt: number;
  tiltSpeed: number;
  alpha: number;
  color: string;
  highlight: string;
}

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  phase: number;
  sway: number;
  freq: number;
  alpha: number;
  layer: number;
}

interface Spark {
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  rgb: string;
  size: number;
  gravity: number;
  drag: number;
  glitter: boolean;
}

interface Rocket {
  x: number;
  y: number;
  vy: number;
  ty: number;
  rgb: string;
  trail: Array<{ x: number; y: number }>;
}

interface Twinkle {
  x: number;
  y: number;
  size: number;
  phase: number;
  speed: number;
}

interface Shooting {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

interface Hanging {
  x: number;
  len: number;
  scale: number;
  phase: number;
  freq: number;
  kind: number;
}

const HANGING_BASE = [
  { len: 78, scale: 1.05, phase: 0, freq: 1, kind: 0 },
  { len: 40, scale: 0.88, phase: 1.3, freq: 1.15, kind: 1 },
  { len: 96, scale: 1.12, phase: 2.6, freq: 0.9, kind: 2 },
  { len: 92, scale: 1.12, phase: 0.7, freq: 1, kind: 3 },
  { len: 44, scale: 0.88, phase: 2.1, freq: 1.1, kind: 4 },
  { len: 80, scale: 1.05, phase: 3.4, freq: 0.95, kind: 5 },
] as const;

const GLYPHS = ['福', '春', '祿', '壽', '喜', '發'] as const;

const BAUBLES = [
  ['#fecaca', '#ef4444', '#7f1d1d'],
  ['#fef9c3', '#facc15', '#a16207'],
  ['#bfdbfe', '#3b82f6', '#1e3a8a'],
  ['#bbf7d0', '#22c55e', '#14532d'],
  ['#fbcfe8', '#ec4899', '#831843'],
  ['#e9d5ff', '#a855f7', '#4c1d95'],
] as const;

const FW_DARK = [
  '255,214,102',
  '255,99,99',
  '255,160,122',
  '255,120,180',
  '255,244,190',
] as const;
const FW_LIGHT = [
  '217,119,6',
  '220,38,38',
  '219,39,119',
  '194,65,12',
  '161,98,7',
] as const;
const ICE_DARK = ['186,230,253', '255,255,255', '253,230,138', '167,243,208'] as const;
const ICE_LIGHT = ['37,99,235', '14,165,233', '217,119,6', '5,150,105'] as const;

const BULBS_TET = ['255,76,76', '255,205,70', '255,140,60'] as const;
const BULBS_NOEL = ['255,82,82', '255,214,92', '90,220,150', '110,190,255'] as const;

function startEngine(canvas: HTMLCanvasElement, season: Season): () => void {
  const context = canvas.getContext('2d');
  if (!context) return () => undefined;
  const g = context;

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let w = 0;
  let h = 0;
  let raf = 0;
  let last = performance.now();
  let time = 0;
  let nextRocket = 900;
  let nextShoot = 4500;

  let hangings: Hanging[] = [];
  let petals: Petal[] = [];
  let flakes: Flake[] = [];
  let twinkles: Twinkle[] = [];
  const sparks: Spark[] = [];
  const rockets: Rocket[] = [];
  const shooting: Shooting[] = [];

  const isSmall = () => w < 768;
  const isDark = () => document.documentElement.classList.contains('dark');

  const garlandBase = () => (isSmall() ? 56 : 62);
  const garlandY = (x: number) => {
    const seg = Math.max(150, w / 7);
    const t = (((x % seg) + seg) % seg) / seg;
    return garlandBase() + Math.sin(Math.PI * t) * 15;
  };

  const petalPalette = [
    ['#f9a8d4', '#fdf2f8'],
    ['#f472b6', '#fce7f3'],
    ['#fde047', '#fefce8'],
    ['#fbbf24', '#fef9c3'],
  ] as const;

  const makePetal = (_: unknown, i: number): Petal => {
    const [color, highlight] = petalPalette[i % petalPalette.length];
    const depth = 0.6 + Math.random() * 0.8;
    return {
      x: Math.random() * w,
      y: Math.random() * h,
      size: (6 + Math.random() * 6) * depth,
      vy: (0.5 + Math.random() * 0.6) * depth,
      drift: -0.12 + Math.random() * 0.24,
      phase: Math.random() * TAU,
      swayAmp: 0.45 + Math.random() * 0.7,
      swayFreq: 0.0009 + Math.random() * 0.0012,
      rot: Math.random() * TAU,
      rotSpeed: (Math.random() - 0.5) * 0.02,
      tilt: Math.random() * TAU,
      tiltSpeed: 0.012 + Math.random() * 0.018,
      alpha: 0.5 + depth * 0.4,
      color,
      highlight,
    };
  };

  const makeFlake = (): Flake => {
    const layer = Math.floor(Math.random() * 3);
    const base = [
      { r: [1, 1.8], vy: [0.25, 0.5], a: 0.4 },
      { r: [1.8, 3], vy: [0.5, 0.95], a: 0.6 },
      { r: [3, 5.2], vy: [1, 1.6], a: 0.75 },
    ][layer];
    return {
      x: Math.random() * w,
      y: Math.random() * h,
      r: rand(base.r[0], base.r[1]),
      vy: rand(base.vy[0], base.vy[1]),
      phase: Math.random() * TAU,
      sway: rand(0.2, 0.55),
      freq: rand(0.0008, 0.0016),
      alpha: base.a,
      layer,
    };
  };

  const makeTwinkle = (): Twinkle => ({
    x: Math.random() * w,
    y: Math.random() * h * 0.5,
    size: rand(2.2, 5),
    phase: Math.random() * TAU,
    speed: rand(0.002, 0.005),
  });

  const layoutHangings = () => {
    const margin = (w - 1152) / 2;
    let xs: number[];
    let sc = 1;
    let idxs: number[];
    if (margin >= 120) {
      xs = [
        margin * 0.2,
        margin * 0.52,
        margin * 0.84,
        w - margin * 0.84,
        w - margin * 0.52,
        w - margin * 0.2,
      ];
      idxs = [0, 1, 2, 3, 4, 5];
    } else if (margin >= 56) {
      xs = [margin * 0.5, w - margin * 0.5];
      sc = 0.85;
      idxs = [0, 3];
    } else {
      hangings = [];
      return;
    }
    hangings = xs.map((x, i) => {
      const b = HANGING_BASE[idxs[i]];
      return {
        x,
        len: b.len * (sc < 1 ? 0.7 : 1),
        scale: b.scale * sc,
        phase: b.phase,
        freq: b.freq,
        kind: b.kind,
      };
    });
  };

  const populate = () => {
    const small = isSmall();
    layoutHangings();
    petals =
      season === 'tet' ? Array.from({ length: small ? 10 : 30 }, makePetal) : [];
    flakes =
      season === 'noel' ? Array.from({ length: small ? 26 : 100 }, makeFlake) : [];
    twinkles = Array.from({ length: small ? 8 : 26 }, makeTwinkle);
  };

  const resize = () => {
    w = window.innerWidth;
    h = window.innerHeight;
    const dpr = isSmall() ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    populate();
  };

  /* ---------- Vẽ các thành phần ---------- */

  const drawTwinkles = (dk: boolean) => {
    const rgb =
      season === 'tet'
        ? dk
          ? '255,214,102'
          : '217,119,6'
        : dk
          ? '220,240,255'
          : '59,130,246';
    for (const t of twinkles) {
      const a = 0.5 + 0.5 * Math.sin(time * t.speed + t.phase);
      const alpha = a * a;
      if (alpha < 0.05) continue;
      g.strokeStyle = `rgba(${rgb},${(alpha * 0.9).toFixed(3)})`;
      g.lineWidth = 1;
      const s = t.size * (0.6 + a * 0.6);
      g.beginPath();
      g.moveTo(t.x - s, t.y);
      g.lineTo(t.x + s, t.y);
      g.moveTo(t.x, t.y - s);
      g.lineTo(t.x, t.y + s);
      g.stroke();
      g.fillStyle = `rgba(${rgb},${(alpha * 0.9).toFixed(3)})`;
      g.beginPath();
      g.arc(t.x, t.y, 1.1, 0, TAU);
      g.fill();
    }
  };

  const drawGarland = (dk: boolean) => {
    g.lineWidth = 1.4;
    g.strokeStyle = dk ? 'rgba(255,255,255,0.2)' : 'rgba(80,50,30,0.38)';
    g.beginPath();
    for (let x = 0; x <= w; x += 8) {
      const y = garlandY(x);
      if (x === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();

    const palette = season === 'tet' ? BULBS_TET : BULBS_NOEL;
    const gap = isSmall() ? 38 : 46;
    for (let x = gap / 2, i = 0; x < w; x += gap, i++) {
      const y = garlandY(x) + 5;
      const rgb = palette[i % palette.length];
      const flick = 0.65 + 0.35 * Math.sin(time * 0.004 * (1 + (i % 3) * 0.4) + i * 1.7);
      const glow = g.createRadialGradient(x, y, 0, x, y, 13);
      glow.addColorStop(0, `rgba(${rgb},${(0.55 * flick).toFixed(3)})`);
      glow.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = glow;
      g.beginPath();
      g.arc(x, y, 13, 0, TAU);
      g.fill();
      g.fillStyle = `rgba(${rgb},${(0.75 + 0.25 * flick).toFixed(3)})`;
      g.beginPath();
      g.ellipse(x, y, 2.6, 3.6, 0, 0, TAU);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.65)';
      g.beginPath();
      g.arc(x - 0.8, y - 1, 0.9, 0, TAU);
      g.fill();
    }
  };

  const swing = (hg: Hanging) =>
    Math.sin(time * 0.0011 * hg.freq + hg.phase) * 0.07 +
    Math.sin(time * 0.0003 + hg.phase) * 0.03;

  const drawLantern = (hg: Hanging, dk: boolean) => {
    const ay = garlandY(hg.x) + 3;
    g.save();
    g.translate(hg.x, ay);
    g.rotate(swing(hg));

    const s = hg.scale;
    g.strokeStyle = 'rgba(251,191,36,0.95)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, hg.len);
    g.stroke();
    g.translate(0, hg.len);

    const bw = 19 * s;
    const bh = 23 * s;
    const flick = 0.82 + 0.18 * Math.sin(time * 0.006 + hg.phase * 3);
    const y0 = 5 * s;
    const y1 = bh * 2 - 5 * s;
    const mid = bh;

    // quầng sáng
    g.save();
    if (dk) g.globalCompositeOperation = 'lighter';
    const glow = g.createRadialGradient(0, mid, 2, 0, mid, bw * 3.6);
    glow.addColorStop(0, `rgba(255,176,60,${((dk ? 0.42 : 0.3) * flick).toFixed(3)})`);
    glow.addColorStop(1, 'rgba(255,176,60,0)');
    g.fillStyle = glow;
    g.beginPath();
    g.arc(0, mid, bw * 3.6, 0, TAU);
    g.fill();
    g.restore();

    // nắp trên
    const gold = g.createLinearGradient(-bw * 0.5, 0, bw * 0.5, 0);
    gold.addColorStop(0, '#92400e');
    gold.addColorStop(0.5, '#fde047');
    gold.addColorStop(1, '#92400e');
    g.fillStyle = gold;
    g.fillRect(-bw * 0.5, 0, bw, y0);

    // thân đèn
    const body = g.createLinearGradient(-bw, 0, bw, 0);
    body.addColorStop(0, '#7f1d1d');
    body.addColorStop(0.38, '#f0483a');
    body.addColorStop(0.55, '#ff7a5c');
    body.addColorStop(1, '#8f1111');
    g.fillStyle = body;
    g.beginPath();
    g.moveTo(-bw * 0.5, y0);
    g.bezierCurveTo(
      -bw * 1.4,
      y0 + (mid - y0) * 0.15,
      -bw * 1.4,
      y1 - (y1 - mid) * 0.15,
      -bw * 0.5,
      y1
    );
    g.lineTo(bw * 0.5, y1);
    g.bezierCurveTo(
      bw * 1.4,
      y1 - (y1 - mid) * 0.15,
      bw * 1.4,
      y0 + (mid - y0) * 0.15,
      bw * 0.5,
      y0
    );
    g.closePath();
    g.fill();

    // ánh sáng bên trong
    const inner = g.createRadialGradient(0, mid, 1, 0, mid, bw * 1.25);
    inner.addColorStop(0, `rgba(255,220,130,${(0.55 * flick).toFixed(3)})`);
    inner.addColorStop(1, 'rgba(255,220,130,0)');
    g.fillStyle = inner;
    g.fill();

    // gân đèn
    g.strokeStyle = 'rgba(255,214,120,0.42)';
    g.lineWidth = 1;
    for (const r of [0.45, 0.88]) {
      for (const sign of [-1, 1]) {
        g.beginPath();
        g.moveTo(sign * r * bw * 0.5, y0);
        g.bezierCurveTo(
          sign * r * bw * 1.4,
          y0 + (mid - y0) * 0.15,
          sign * r * bw * 1.4,
          y1 - (y1 - mid) * 0.15,
          sign * r * bw * 0.5,
          y1
        );
        g.stroke();
      }
    }

    // chữ
    g.font = `700 ${Math.round(15 * s)}px "Noto Serif SC","Songti SC","SimSun","Microsoft YaHei",serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = 'rgba(255,226,140,0.95)';
    g.fillText(GLYPHS[hg.kind % GLYPHS.length], 0, mid + 0.5);

    // nắp dưới + tua rua
    g.fillStyle = gold;
    g.fillRect(-bw * 0.5, y1, bw, 5 * s);
    const sway = Math.sin(time * 0.003 + hg.phase) * 3 * s;
    g.strokeStyle = '#f59e0b';
    g.lineWidth = 1.5;
    g.beginPath();
    for (const dx of [-3, 0, 3]) {
      g.moveTo(dx * s * 0.6, y1 + 5 * s);
      g.quadraticCurveTo(
        dx * s + sway * 0.5,
        y1 + 14 * s,
        dx * s * 1.4 + sway,
        y1 + 26 * s
      );
    }
    g.stroke();
    g.fillStyle = '#fbbf24';
    g.beginPath();
    g.arc(0, y1 + 8 * s, 2.4 * s, 0, TAU);
    g.fill();

    g.restore();
  };

  const drawBauble = (hg: Hanging, dk: boolean) => {
    const ay = garlandY(hg.x) + 3;
    g.save();
    g.translate(hg.x, ay);
    g.rotate(swing(hg));

    const s = hg.scale;
    g.strokeStyle = dk ? 'rgba(255,255,255,0.5)' : 'rgba(71,85,105,0.55)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, hg.len);
    g.stroke();
    g.translate(0, hg.len);

    const [c0, c1, c2] = BAUBLES[hg.kind % BAUBLES.length];
    const r = 15 * s;
    const cy = 5 * s + r;

    g.fillStyle = '#fbbf24';
    g.fillRect(-3 * s, 0, 6 * s, 5 * s);

    if (dk) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      const glow = g.createRadialGradient(0, cy, r * 0.5, 0, cy, r * 2.6);
      glow.addColorStop(0, 'rgba(255,220,150,0.2)');
      glow.addColorStop(1, 'rgba(255,220,150,0)');
      g.fillStyle = glow;
      g.beginPath();
      g.arc(0, cy, r * 2.6, 0, TAU);
      g.fill();
      g.restore();
    }

    const ball = g.createRadialGradient(-r * 0.35, cy - r * 0.4, r * 0.1, 0, cy, r * 1.05);
    ball.addColorStop(0, c0);
    ball.addColorStop(0.55, c1);
    ball.addColorStop(1, c2);
    g.fillStyle = ball;
    g.beginPath();
    g.arc(0, cy, r, 0, TAU);
    g.fill();

    g.strokeStyle = 'rgba(255,255,255,0.38)';
    g.lineWidth = 1.6 * s;
    g.beginPath();
    g.ellipse(0, cy, r * 0.98, r * 0.3, 0, 0, TAU);
    g.stroke();

    g.fillStyle = 'rgba(255,255,255,0.6)';
    g.beginPath();
    g.ellipse(-r * 0.35, cy - r * 0.42, r * 0.22, r * 0.13, -0.6, 0, TAU);
    g.fill();

    g.restore();
  };

  const drawPetal = (p: Petal) => {
    g.save();
    g.translate(p.x, p.y);
    g.rotate(p.rot);
    g.scale(Math.max(0.28, Math.abs(Math.cos(p.tilt))), 1);
    g.globalAlpha = p.alpha;
    const s = p.size;
    const grad = g.createRadialGradient(0, -s * 0.2, s * 0.1, 0, 0, s * 1.15);
    grad.addColorStop(0, p.highlight);
    grad.addColorStop(0.55, p.color);
    grad.addColorStop(1, p.color);
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(0, -s);
    g.bezierCurveTo(s * 0.85, -s * 0.55, s * 0.78, s * 0.55, 0, s);
    g.bezierCurveTo(-s * 0.78, s * 0.55, -s * 0.85, -s * 0.55, 0, -s);
    g.closePath();
    g.fill();
    g.restore();
  };

  const updatePetals = (dt: number) => {
    const wind = Math.sin(time * 0.0004) * 0.5;
    for (const p of petals) {
      p.y += p.vy * dt;
      p.x += (p.drift + wind * 0.5 + Math.sin(time * p.swayFreq + p.phase) * p.swayAmp) * dt;
      p.rot += p.rotSpeed * dt;
      p.tilt += p.tiltSpeed * dt;
      if (p.y > h + 24) {
        p.y = -24;
        p.x = Math.random() * w;
      }
      if (p.x < -30) p.x = w + 30;
      if (p.x > w + 30) p.x = -30;
    }
  };

  const drawFlakes = (dt: number, dk: boolean) => {
    const wind = Math.sin(time * 0.0004) * 0.6;
    const rgb = dk ? '255,255,255' : '96,165,250';
    for (const f of flakes) {
      f.y += f.vy * dt;
      f.x += (Math.sin(time * f.freq + f.phase) * f.sway + wind * (0.3 + f.layer * 0.3)) * dt;
      if (f.y > h + 16) {
        f.y = -16;
        f.x = Math.random() * w;
      }
      if (f.x < -20) f.x = w + 20;
      if (f.x > w + 20) f.x = -20;

      if (f.layer === 2) {
        const grad = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 2);
        grad.addColorStop(0, `rgba(${rgb},${f.alpha})`);
        grad.addColorStop(0.5, `rgba(${rgb},${(f.alpha * 0.45).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${rgb},0)`);
        g.fillStyle = grad;
        g.beginPath();
        g.arc(f.x, f.y, f.r * 2, 0, TAU);
        g.fill();
      } else {
        g.fillStyle = `rgba(${rgb},${f.alpha})`;
        g.beginPath();
        g.arc(f.x, f.y, f.r, 0, TAU);
        g.fill();
      }
    }
  };

  const updateShooting = (dt: number, dk: boolean) => {
    if (!reduce) {
      nextShoot -= dt * 16.667;
      if (nextShoot <= 0) {
        nextShoot = rand(7000, 13000);
        shooting.push({
          x: rand(w * 0.3, w * 0.95),
          y: rand(h * 0.04, h * 0.3),
          vx: -rand(9, 13),
          vy: rand(3.5, 6),
          life: 1,
        });
      }
    }
    for (let i = shooting.length - 1; i >= 0; i--) {
      const s = shooting[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= 0.018 * dt;
      if (s.life <= 0) {
        shooting.splice(i, 1);
        continue;
      }
      const rgb = dk ? '255,255,255' : '37,99,235';
      const grad = g.createLinearGradient(s.x, s.y, s.x - s.vx * 12, s.y - s.vy * 12);
      grad.addColorStop(0, `rgba(${rgb},${s.life.toFixed(3)})`);
      grad.addColorStop(1, `rgba(${rgb},0)`);
      g.strokeStyle = grad;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(s.x, s.y);
      g.lineTo(s.x - s.vx * 12, s.y - s.vy * 12);
      g.stroke();
    }
  };

  /* ---------- Pháo hoa & tia lấp lánh ---------- */

  const explode = (x: number, y: number, main: string, dk: boolean) => {
    const pal = dk ? FW_DARK : FW_LIGHT;
    const accent = pick(pal);
    const style = pick(['sphere', 'ring', 'willow'] as const);
    const count = Math.round(
      (style === 'ring' ? 46 : style === 'willow' ? 54 : 64) * (isSmall() ? 0.65 : 1)
    );
    for (let i = 0; i < count; i++) {
      const ang = style === 'ring' ? (i / count) * TAU : Math.random() * TAU;
      const sp =
        style === 'ring'
          ? 3.1
          : rand(0.6, 1) * (style === 'willow' ? 2.6 : 3.8);
      sparks.push({
        x,
        y,
        px: x,
        py: y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        life: style === 'willow' ? rand(95, 130) : rand(60, 92),
        max: style === 'willow' ? 130 : 92,
        rgb: i % 3 === 0 ? accent : main,
        size: style === 'willow' ? 1.5 : rand(1.6, 2.4),
        gravity: style === 'willow' ? 0.028 : 0.045,
        drag: style === 'willow' ? 0.988 : 0.982,
        glitter: Math.random() < 0.35,
      });
    }
    for (let i = 0; i < 10; i++) {
      const ang = Math.random() * TAU;
      const sp = rand(3.5, 5.5);
      sparks.push({
        x,
        y,
        px: x,
        py: y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        life: rand(10, 18),
        max: 18,
        rgb: dk ? '255,255,255' : main,
        size: 1.4,
        gravity: 0,
        drag: 0.9,
        glitter: false,
      });
    }
  };

  const updateFireworks = (dt: number, dk: boolean) => {
    if (season === 'tet' && !reduce && !isSmall()) {
      nextRocket -= dt * 16.667;
      if (nextRocket <= 0 && rockets.length < 3) {
        nextRocket = rand(2200, 4200);
        rockets.push({
          x: rand(w * 0.12, w * 0.88),
          y: h + 10,
          vy: -rand(8, 11),
          ty: rand(h * 0.12, h * 0.42),
          rgb: pick(dk ? FW_DARK : FW_LIGHT),
          trail: [],
        });
      }
    }

    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.trail.push({ x: r.x, y: r.y });
      if (r.trail.length > 10) r.trail.shift();
      r.y += r.vy * dt;
      r.vy *= Math.pow(0.985, dt);
      if (r.y <= r.ty || r.vy > -1.4) {
        explode(r.x, r.y, r.rgb, dk);
        rockets.splice(i, 1);
      }
    }

    let write = 0;
    for (let i = 0; i < sparks.length; i++) {
      const s = sparks[i];
      s.px = s.x;
      s.py = s.y;
      const d = Math.pow(s.drag, dt);
      s.vx *= d;
      s.vy = s.vy * d + s.gravity * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      if (s.life > 0) sparks[write++] = s;
    }
    sparks.length = Math.min(write, 520);
  };

  const drawFireworks = (dk: boolean) => {
    g.save();
    if (dk) g.globalCompositeOperation = 'lighter';

    for (const r of rockets) {
      for (let i = 0; i < r.trail.length; i++) {
        const t = r.trail[i];
        const a = (i / r.trail.length) * 0.8;
        g.fillStyle = `rgba(${r.rgb},${a.toFixed(3)})`;
        g.beginPath();
        g.arc(t.x, t.y, 1.2 + (i / r.trail.length) * 1.2, 0, TAU);
        g.fill();
      }
      g.fillStyle = `rgba(${r.rgb},1)`;
      g.beginPath();
      g.arc(r.x, r.y, 2.4, 0, TAU);
      g.fill();
    }

    for (const s of sparks) {
      const ratio = Math.max(0, s.life / s.max);
      let alpha = Math.pow(ratio, 1.2) * (dk ? 0.95 : 0.8);
      if (s.glitter) alpha *= 0.6 + 0.4 * Math.sin(time * 0.05 + s.x);
      if (alpha <= 0.02) continue;
      g.strokeStyle = `rgba(${s.rgb},${(alpha * 0.55).toFixed(3)})`;
      g.lineWidth = s.size * 0.8;
      g.beginPath();
      g.moveTo(s.px, s.py);
      g.lineTo(s.x, s.y);
      g.stroke();
      g.fillStyle = `rgba(${s.rgb},${alpha.toFixed(3)})`;
      g.beginPath();
      g.arc(s.x, s.y, s.size * (0.6 + 0.4 * ratio), 0, TAU);
      g.fill();
    }
    g.restore();
  };

  const onPointerDown = (e: PointerEvent) => {
    if (reduce || isSmall()) return;
    const target = e.target as HTMLElement | null;
    if (
      target?.closest('button, a, input, textarea, select, label, [role="button"]')
    ) {
      return;
    }
    const dk = isDark();
    const pal =
      season === 'tet' ? (dk ? FW_DARK : FW_LIGHT) : dk ? ICE_DARK : ICE_LIGHT;
    for (let i = 0; i < 16; i++) {
      const ang = Math.random() * TAU;
      const sp = rand(1.2, 3.4);
      sparks.push({
        x: e.clientX,
        y: e.clientY,
        px: e.clientX,
        py: e.clientY,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        life: rand(26, 44),
        max: 44,
        rgb: pick(pal),
        size: rand(1.3, 2.1),
        gravity: 0.05,
        drag: 0.95,
        glitter: true,
      });
    }
  };

  /* ---------- Vòng lặp ---------- */

  const render = (dt: number) => {
    const dk = isDark();
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, w, h);

    drawTwinkles(dk);
    drawGarland(dk);
    for (const hg of hangings) {
      if (season === 'tet') drawLantern(hg, dk);
      else drawBauble(hg, dk);
    }

    if (season === 'tet') {
      if (dt > 0) updatePetals(dt);
      for (const p of petals) drawPetal(p);
    } else {
      drawFlakes(dt, dk);
      updateShooting(dt, dk);
    }

    if (dt > 0) updateFireworks(dt, dk);
    drawFireworks(dk);
  };

  const frame = (now: number) => {
    raf = window.requestAnimationFrame(frame);
    if (document.hidden) {
      last = now;
      return;
    }
    if (isSmall() && now - last < 32) {
      return;
    }
    const dtMs = Math.min(now - last, 50);
    last = now;
    time += dtMs;
    render(dtMs / 16.667);
  };

  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('pointerdown', onPointerDown, { passive: true });

  if (reduce) {
    render(0);
  } else {
    raf = window.requestAnimationFrame(frame);
  }

  return () => {
    if (raf) window.cancelAnimationFrame(raf);
    window.removeEventListener('resize', resize);
    window.removeEventListener('pointerdown', onPointerDown);
  };
}

function FestiveCanvas({ season }: { season: Season }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    return startEngine(canvas, season);
  }, [season]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
}

export function FestiveBackground() {
  const { season, reducedEffects } = useThemeSeason();

  if (season === 'none') {
    return null;
  }

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        {season === 'tet' ? (
          <>
            <div className="absolute inset-0 bg-gradient-to-b from-amber-50/80 via-rose-50/35 to-stone-50 dark:from-[#1f0809] dark:via-[#150a0b] dark:to-[#0f0c0b]" />
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_45%_at_50%_-8%,rgba(239,68,68,0.2),transparent)] dark:bg-[radial-gradient(ellipse_80%_45%_at_50%_-8%,rgba(220,38,38,0.28),transparent)]" />
            <div
              style={{ animation: 'auroraFloat 16s ease-in-out infinite' }}
              className="animate-aurora-float absolute -top-32 -right-24 h-[32rem] w-[32rem] rounded-full bg-amber-300/25 blur-3xl dark:bg-amber-600/14"
            />
            <div
              style={{ animation: 'auroraFloat 19s ease-in-out -6s infinite' }}
              className="animate-aurora-float absolute -bottom-24 -left-24 h-[28rem] w-[28rem] rounded-full bg-rose-300/22 blur-3xl dark:bg-red-800/16"
            />
          </>
        ) : (
          <>
            <div className="absolute inset-0 bg-gradient-to-b from-sky-100/80 via-slate-50/40 to-stone-50 dark:from-[#06101f] dark:via-[#0a1220] dark:to-[#0e1016]" />
            <div
              style={{ animation: 'auroraFloat 14s ease-in-out infinite' }}
              className="animate-aurora-float absolute -top-24 left-1/4 h-72 w-[46rem] -rotate-6 rounded-full bg-gradient-to-r from-emerald-300/30 via-sky-300/25 to-transparent blur-3xl dark:from-emerald-400/16 dark:via-sky-400/14"
            />
            <div
              style={{ animation: 'auroraFloat 18s ease-in-out -5s infinite' }}
              className="animate-aurora-float absolute top-10 -right-20 h-72 w-[40rem] rotate-12 rounded-full bg-gradient-to-l from-violet-300/25 via-sky-200/20 to-transparent blur-3xl dark:from-violet-500/14 dark:via-sky-500/10"
            />
            <div
              style={{ animation: 'auroraFloat 17s ease-in-out -8s infinite' }}
              className="animate-aurora-float absolute -bottom-24 -left-24 h-[26rem] w-[26rem] rounded-full bg-amber-200/25 blur-3xl dark:bg-amber-500/10"
            />
          </>
        )}
      </div>
      {!reducedEffects && <FestiveCanvas season={season} />}
    </>
  );
}
