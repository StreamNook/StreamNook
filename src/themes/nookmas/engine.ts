// NookMas ASCII night engine: aurora curtains, stars, mountains, pines, a lit
// tree, a cabin with chimney smoke, and three layers of snow on monospace grids.
// Pure 2D canvas drawing with zero DOM or window access so it runs in a Worker.

export type NookMode = 'theme' | 'atmosphere' | 'rail' | 'vignette' | 'chat';

export interface NookScene {
  resize(w: number, h: number, dpr: number): void;
  draw(nowMs: number): void;
}

export interface NookSceneOptions {
  snow?: number;
  aurora?: boolean;
}

interface ModeSpec {
  cell: readonly [number, number, number];
  base: readonly [number, number];
  slope: number;
  amp: readonly [number, number];
  hk: readonly [number, number];
  land: boolean;
  mtn: number;
  layers: number;
  snowMul: number;
  auroraBottom: number;
  glowR: number;
  glowA?: number;
  stars: number;
  aurora?: boolean;
  small?: boolean;
}

const NOOK_MODES: Record<NookMode, ModeSpec> = {
  theme: {
    cell: [9, 16, 13],
    base: [0.4, 0.27],
    slope: 0.13,
    amp: [0.052, 0.022],
    hk: [0.28, 0.2],
    land: true,
    mtn: 1,
    layers: 3,
    snowMul: 1,
    auroraBottom: 0.6,
    glowR: 180,
    stars: 0.03,
  },
  atmosphere: {
    cell: [9, 16, 13],
    base: [0.57, 0.44],
    slope: 0.13,
    amp: [0.052, 0.022],
    hk: [0.28, 0.2],
    land: true,
    mtn: 0.55,
    layers: 3,
    snowMul: 1,
    auroraBottom: 0.8,
    glowR: 180,
    stars: 0.03,
  },
  rail: {
    cell: [9, 16, 13],
    base: [0, 0],
    slope: 0,
    amp: [0, 0],
    hk: [0, 0],
    aurora: false,
    land: false,
    mtn: 0,
    layers: 3,
    snowMul: 3.5,
    auroraBottom: 0,
    glowR: 0,
    stars: 0.02,
  },
  vignette: {
    cell: [9, 16, 13],
    base: [0.42, 0.3],
    slope: 0.1,
    amp: [0.06, 0.03],
    hk: [0.3, 0.22],
    land: true,
    mtn: 0,
    layers: 3,
    snowMul: 1.6,
    auroraBottom: 0.7,
    glowR: 90,
    stars: 0.03,
    small: true,
  },
  chat: {
    cell: [8, 13, 12],
    base: [0.56, 0.42],
    slope: 0.12,
    amp: [0.065, 0.025],
    hk: [0.42, 0.3],
    land: false,
    mtn: 0,
    layers: 3,
    snowMul: 0.9,
    auroraBottom: 0.85,
    glowR: 130,
    glowA: 0.95,
    stars: 0.015,
    aurora: false,
    small: true,
  },
};

const FONT_STACK = 'Consolas, "Cascadia Mono", ui-monospace, monospace';
const FROST_WHITE = [232, 242, 238] as const;
const PINE_MIST = [132, 204, 172] as const;
const SILVER_MIST = [178, 190, 208] as const;
const SOFT_SNOW = [224, 230, 240] as const;
const BAND = ' .:-=+*#%@';
const RAY = " .':;|!";
const LIGHTS = ['#ff4d5e', '#ffd166', '#6bb8ff', '#5ef2a0', '#ff8ad8'] as const;
const CABIN = [
  '      ||     ',
  '  ____||___  ',
  ' /_________\\ ',
  '  | [#] |"| |',
  '  |_____|_|_|',
] as const;
const SNOWMAN = [
  '  ___  ',
  ' [_=_] ',
  ' (o>o) ',
  '\\(===)/',
  ' ( : ) ',
] as const;
const SNOWMAN_WAVE = [
  '  ___  ',
  ' [_=_] ',
  ' (o>o) ',
  '/(===)\\',
  ' ( : ) ',
] as const;
const STREAMNOOK_LOGO = [
  '     ,_     ',
  '    /__\\o   ',
  '     /\\     ',
  '    /  \\    ',
  '   / /\\ \\   ',
  '  / /__\\ \\  ',
  ' / /____\\ \\ ',
  '/________\\_\\',
  '[STREAMNOOK]',
] as const;
const SLEIGH = [
  '   _o_        \\_/   \\_/  ',
  '__/___\\__----(   )-(   )>o',
  "'======='     / \\   / \\  ",
] as const;
const PEPE_GIFT_A = [
  '   ,_   ',
  '  /__\\o ',
  ' (O  O) ',
  '(  __  )',
  ' /|[+]|\\',
  '  /  \\  ',
] as const;
const PEPE_GIFT_B = [
  '   ,_   ',
  '  /__\\o ',
  ' (O  O) ',
  '(  __  )',
  ' /|[+]|\\',
  '  |  |  ',
] as const;
const PEPE_COCOA = [
  '   ,_      ',
  '  /__\\o  ~ ',
  ' (O  O) c[_]',
  '(  ww  )   ',
  '  /  \\     ',
] as const;
const PEPE_DANCE_A = [
  '   ,_   ',
  '  /__\\o ',
  '\\(O  O)/',
  ' ( __ ) ',
  '  /  \\  ',
] as const;
const PEPE_DANCE_B = [
  '   ,_   ',
  '  /__\\o ',
  '/(O  O)\\',
  ' ( __ ) ',
  '  |  |  ',
] as const;
const SNOW_GRIDS: ReadonlyArray<readonly [number, number, number]> = [
  [7, 12, 11],
  [9, 16, 13],
  [12, 22, 18],
];

const rnd = (s: number): number => {
  const x = Math.sin(s * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const mix = (
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  k: number,
): [number, number, number] => [
  Math.round(a[0] + (b[0] - a[0]) * k),
  Math.round(a[1] + (b[1] - a[1]) * k),
  Math.round(a[2] + (b[2] - a[2]) * k),
];
const rgbCss = (c: readonly [number, number, number]): string => `rgb(${c[0]},${c[1]},${c[2]})`;

const AUR: string[] = [];
for (let i = 0; i < 10; i++) {
  const k = i / 9;
  AUR.push(
    rgbCss(
      k < 0.35
        ? mix(PINE_MIST, FROST_WHITE, k / 0.35)
        : k < 0.72
          ? mix(FROST_WHITE, SILVER_MIST, (k - 0.35) / 0.37)
          : mix(SILVER_MIST, SOFT_SNOW, (k - 0.72) / 0.28),
    ),
  );
}

interface Star {
  c: number;
  r: number;
  ch: string;
  sp: number;
  ph: number;
}
interface Tree {
  c: number;
  h: number;
  hero?: boolean;
}
interface Flake {
  L: number;
  x: number;
  y: number;
  v: number;
  amp: number;
  f: number;
  ph: number;
  ch: string;
}
interface Smoke {
  x: number;
  y: number;
  age: number;
  ch: string;
}
interface Sparkle {
  x: number;
  y: number;
  age: number;
  ch: string;
  col: string;
}
interface SleighState {
  active: boolean;
  x: number;
  yRow: number;
  cooldown: number;
  sparkles: Sparkle[];
}
type PepeKind = 'gift' | 'cocoa' | 'dance';
interface PepeState {
  active: boolean;
  kind: PepeKind;
  age: number;
  duration: number;
  cooldown: number;
  homeC: number;
  targetC: number;
}

export function createScene(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  mode: NookMode,
  options: NookSceneOptions = {},
): NookScene {
  const P = NOOK_MODES[mode] ?? NOOK_MODES.theme;
  const [CW, CH, FONT_PX] = P.cell;
  const FONT = `${FONT_PX}px ${FONT_STACK}`;
  const snowDensity = clamp(options.snow ?? 60, 0, 100);
  const auroraEnabled = options.aurora !== false && P.aurora !== false;

  let W = 0;
  let H = 0;
  let cols = 0;
  let rows = 0;
  let ground = 0;
  let ridge: number[] = [];
  let trees: Tree[] = [];
  let cabin: { c: number } | null = null;
  let flakes: Flake[] = [];
  let smoke: Smoke[] = [];
  let stars: Star[] = [];
  let groundChars: string[] = [];
  const sleigh: SleighState = { active: false, x: -30, yRow: 6, cooldown: 7, sparkles: [] };
  const pepe: PepeState = {
    active: false,
    kind: 'gift',
    age: 0,
    duration: 10,
    cooldown: 3.5,
    homeC: 0,
    targetC: 0,
  };
  let t = 9;
  let lastMs: number | null = null;

  function newFlake(L: number, y: number): Flake {
    const sp = (
      [
        [14, 22],
        [26, 40],
        [50, 75],
      ] as const
    )[L];
    return {
      L,
      x: Math.random() * W,
      y,
      v: sp[0] + Math.random() * (sp[1] - sp[0]),
      amp: [5, 11, 18][L] * (0.5 + Math.random()),
      f: 0.3 + Math.random() * 0.6,
      ph: Math.random() * 6.28,
      ch: L === 0 ? '.' : L === 1 ? (Math.random() < 0.7 ? '*' : '·') : '*',
    };
  }

  function seedSnow(all: boolean): void {
    const area = ((W * H) / (1280 * 800)) * (P.snowMul || 1);
    const want = [1.6, 1.0, 0.35].map((k, L) => (L < P.layers ? Math.round(k * snowDensity * area) : 0));
    if (!all) {
      for (let L = 0; L < 3; L++) {
        const have = flakes.filter((f) => f.L === L).length;
        if (have !== want[L]) {
          all = true;
          break;
        }
      }
    }
    if (!all) return;
    flakes = [];
    for (let L = 0; L < 3; L++) {
      for (let i = 0; i < want[L]; i++) flakes.push(newFlake(L, Math.random() * H));
    }
  }

  function edge(k: number, x: number): number {
    return (
      rows * (P.base[k] - x * P.slope) +
      rows * P.amp[0] * Math.sin(x * 4.2 + t * 0.18 + k * 2) +
      rows * P.amp[1] * Math.sin(x * 11 - t * 0.29 + k)
    );
  }

  function auroraAt(c: number, r: number): [number, number, boolean, number] {
    if (!auroraEnabled || cols === 0 || rows === 0) return [0, 0, false, 0];
    const x = c / cols;
    let best = 0;
    let bestK = 0;
    let ray = false;
    let kk = 0;
    for (let k = 0; k < 2; k++) {
      const yb = edge(k, x);
      const hk = rows * P.hk[k] * (0.6 + 0.4 * (0.5 + 0.5 * Math.sin(x * 5.7 - t * 0.22 + k * 1.3)));
      const d = yb - r;
      if (d < -1.5 || d > hk) continue;
      const fold = Math.pow(
        0.5 + 0.5 * Math.sin(c * 0.42 + 2.4 * Math.sin(c * 0.045 - t * 0.25 + k * 3) + t * 0.7),
        1.6,
      );
      const s = 0.5 + 0.5 * Math.sin(x * 2.1 + t * 0.07 + k * 2.2);
      const env = k === 0 ? 0.4 + 0.6 * s : clamp((s - 0.25) / 0.45, 0, 1);
      const prof = d < 0 ? Math.exp(-(d * d) / 0.5) : d < 1.5 ? 1 : 0.85 * Math.exp(-((d - 1.5) / hk) * 1.6);
      const I = prof * (0.3 + 0.7 * fold) * env * (k === 0 ? 1 : 0.75);
      if (I > best) {
        best = I;
        bestK = clamp(d / hk, 0, 1);
        ray = d >= 1.5;
        kk = k;
      }
    }
    return [best, bestK, ray, kk];
  }

  function drawSnowLayer(L: number, dt: number): void {
    const grid = SNOW_GRIDS[L];
    ctx.font = `${grid[2]}px ${FONT_STACK}`;
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#f2f7ff';
    ctx.globalAlpha = [0.45, 0.7, 0.95][L];
    for (const f of flakes) {
      if (f.L !== L) continue;
      f.y += f.v * dt;
      f.x += 5 * dt;
      if (f.y > H + 20) Object.assign(f, newFlake(L, -20));
      if (f.x > W + 20) f.x -= W + 40;
      const x = f.x + f.amp * Math.sin(t * f.f + f.ph);
      ctx.fillText(f.ch, Math.round(x / grid[0]) * grid[0], Math.round(f.y / grid[1]) * grid[1]);
    }
    ctx.font = FONT;
    ctx.textBaseline = 'top';
  }

  function drawTree(tr: Tree): void {
    const top = ground - 1 - tr.h;
    if (tr.hero) {
      const glow = ctx.createRadialGradient(
        tr.c * CW + 4,
        (ground - tr.h / 2) * CH,
        0,
        tr.c * CW + 4,
        (ground - tr.h / 2) * CH,
        tr.h * CH * 0.9,
      );
      glow.addColorStop(0, 'rgba(255,200,120,0.10)');
      glow.addColorStop(1, 'rgba(255,200,120,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(tr.c * CW - 200, (ground - tr.h) * CH - 120, 400, tr.h * CH + 200);
      const star = ['*', '+', 'x', '+'][Math.floor(t * 3) % 4];
      ctx.fillStyle = '#ffd166';
      ctx.globalAlpha = 1;
      ctx.fillText(star, tr.c * CW, (top - 1) * CH);
    }
    for (let i = 0; i < tr.h; i++) {
      const r = top + i;
      ctx.globalAlpha = 1;
      ctx.fillStyle = i < 2 || i % 3 === 0 ? '#e9f2ff' : '#2f8f6a';
      ctx.fillText('/', (tr.c - i - 1) * CW, r * CH);
      ctx.fillStyle = '#2f8f6a';
      ctx.fillText('\\', (tr.c + i + 1) * CW, r * CH);
      for (let x = -i; x <= i; x++) {
        const h = rnd(tr.c * 31 + r * 7 + x * 3);
        if (tr.hero && h < 0.3) {
          const k = Math.floor(rnd(tr.c + r * 5 + x * 11) * LIGHTS.length);
          ctx.fillStyle = LIGHTS[k];
          ctx.globalAlpha = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * (1.4 + h * 4) + h * 40));
          ctx.fillText('o', (tr.c + x) * CW, r * CH);
        } else if (h < 0.42 && !tr.hero) {
          ctx.fillStyle = '#e9f2ff';
          ctx.globalAlpha = 0.55;
          ctx.fillText('.', (tr.c + x) * CW, r * CH);
        } else {
          ctx.fillStyle = '#1c5e47';
          ctx.globalAlpha = 1;
          ctx.fillText('^', (tr.c + x) * CW, r * CH);
        }
      }
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#7a5236';
    ctx.fillText('|', tr.c * CW - 2, (ground - 1) * CH);
    ctx.fillText('|', tr.c * CW + 2, (ground - 1) * CH);
  }

  function drawCabin(dt: number): void {
    if (!cabin) return;
    const c0 = cabin.c - 6;
    const r0 = ground - CABIN.length;
    const wx = (c0 + 5) * CW + 4;
    const wy = (r0 + 3) * CH + 8;
    const flick = 0.8 + 0.2 * Math.sin(t * 7.3) * Math.sin(t * 3.1 + 1);
    const g = ctx.createRadialGradient(wx, wy, 0, wx, wy, 110);
    g.addColorStop(0, `rgba(255,170,80,${0.22 * flick})`);
    g.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = g;
    ctx.fillRect(wx - 110, wy - 110, 220, 220);
    CABIN.forEach((line, i) => {
      for (let j = 0; j < line.length; j++) {
        const ch = line[j];
        if (ch === ' ') continue;
        // Leave eaves bulb cells and door wreath cell clean (drawn below) so glyphs never overlap.
        if (i === 2 && j >= 2 && j <= 10 && j % 2 === 0) continue;
        if (i === 3 && j === 9) continue;
        let col = '#9a6a48';
        let a = 1;
        if (ch === '#') {
          col = '#ffb454';
          a = flick;
        } else if ((i === 1 || i === 2) && ch === '_') {
          col = '#e9f2ff';
        } else if (i <= 1 && ch === '|') {
          col = '#6b4a35';
        }
        ctx.fillStyle = col;
        ctx.globalAlpha = a;
        ctx.fillText(ch, (c0 + j) * CW, (r0 + i) * CH);
      }
    });
    // Twinkling Christmas string lights along the cabin roof eaves.
    for (let j = 2; j <= 10; j += 2) {
      const k = (j / 2) % LIGHTS.length;
      ctx.fillStyle = LIGHTS[k];
      ctx.globalAlpha = 0.5 + 0.5 * (0.5 + 0.5 * Math.sin(t * 2.4 + j * 1.3));
      ctx.fillText('*', (c0 + j) * CW, (r0 + 2) * CH);
    }
    // Festive wreath on the cabin door (blinks green/red).
    ctx.fillStyle = Math.floor(t * 1.5) % 2 === 0 ? '#5ef2a0' : '#ff4d5e';
    ctx.globalAlpha = 0.95;
    ctx.fillText('o', (c0 + 9) * CW, (r0 + 3) * CH);

    // Striped candy-cane posts flanking the cabin path on wide desktop layouts.
    if (!P.small && cols >= 115) {
      for (const cc of [cabin.c - 9, cabin.c + 9]) {
        if (cc < 1 || cc >= cols - 1) continue;
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#ff4d5e';
        ctx.fillText(',', cc * CW, (ground - 3) * CH);
        ctx.fillStyle = '#f2f7ff';
        ctx.fillText('|', cc * CW, (ground - 2) * CH);
        ctx.fillStyle = '#ff4d5e';
        ctx.fillText('|', cc * CW, (ground - 1) * CH);
      }
    }
    if (dt > 0 && Math.random() < dt * 2.2) {
      smoke.push({
        x: (c0 + 6) * CW + 4,
        y: r0 * CH - 4,
        age: 0,
        ch: ['~', '(', ')', '.'][Math.floor(Math.random() * 4)],
      });
    }
    ctx.fillStyle = '#b9c6e6';
    smoke = smoke.filter((p) => (p.age += dt) < 4.5);
    for (const p of smoke) {
      p.y -= 14 * dt;
      p.x += 7 * dt + Math.sin(p.age * 2) * 4 * dt;
      ctx.globalAlpha = 0.55 * (1 - p.age / 4.5);
      ctx.fillText(p.ch, Math.round(p.x / CW) * CW, Math.round(p.y / CH) * CH);
    }
    ctx.globalAlpha = 1;
  }

  function drawPresent(c: number, wide: boolean, boxCol: string, ribCol: string): void {
    if (c < 1 || c >= cols - 5) return;
    ctx.globalAlpha = 1;
    if (wide) {
      const top = ' _v_ ';
      const bot = '[+|+]';
      for (let j = 0; j < top.length; j++) {
        const ch = top[j];
        if (ch === ' ') continue;
        ctx.fillStyle = ch === 'v' ? ribCol : boxCol;
        ctx.fillText(ch, (c + j) * CW, (ground - 2) * CH);
      }
      for (let j = 0; j < bot.length; j++) {
        const ch = bot[j];
        ctx.fillStyle = ch === '|' || ch === '+' ? ribCol : boxCol;
        ctx.fillText(ch, (c + j) * CW, (ground - 1) * CH);
      }
    } else {
      ctx.fillStyle = ribCol;
      ctx.fillText('v', (c + 1) * CW, (ground - 2) * CH);
      ctx.fillStyle = boxCol;
      ctx.fillText('[', c * CW, (ground - 1) * CH);
      ctx.fillStyle = ribCol;
      ctx.fillText('|', (c + 1) * CW, (ground - 1) * CH);
      ctx.fillStyle = boxCol;
      ctx.fillText(']', (c + 2) * CW, (ground - 1) * CH);
    }
  }

  function drawPresents(): void {
    const hero = trees.find((tr) => tr.hero);
    if (hero) {
      if (P.small || cols < 115) {
        drawPresent(hero.c - 6, true, '#ff4d5e', '#ffd166');
        drawPresent(hero.c + 2, false, '#4ade80', '#ff4d5e');
      } else {
        drawPresent(hero.c - 8, true, '#ff4d5e', '#ffd166');
        drawPresent(hero.c - 3, false, '#4ade80', '#ff4d5e');
        drawPresent(hero.c + 2, true, '#6bb8ff', '#ffd166');
        drawPresent(hero.c + 8, false, '#ff8ad8', '#ffd166');
      }
    }
    if (cabin && !P.small && cols >= 115) {
      drawPresent(cabin.c + 5, false, '#ff4d5e', '#ffd166');
    }
  }

  function drawSnowman(): void {
    if (P.small || cols < 115) return;
    const c0 = Math.round(cols * 0.42) - 3;
    const r0 = ground - SNOWMAN.length;
    const waving = Math.sin(t * 0.7) > 0.65 && Math.floor(t * 4) % 2 === 0;
    const art = waving ? SNOWMAN_WAVE : SNOWMAN;
    art.forEach((line, i) => {
      for (let j = 0; j < line.length; j++) {
        const ch = line[j];
        if (ch === ' ') continue;
        let col = '#eef6ff';
        if (i <= 1) {
          col = ch === '=' ? '#ff4d5e' : '#94a3b8';
        } else if (i === 2) {
          col = ch === '>' ? '#ff923c' : ch === 'o' ? '#93c5fd' : '#eef6ff';
        } else if (i === 3) {
          col = ch === '=' ? '#ff4d5e' : ch === '\\' || ch === '/' ? '#9a6a48' : '#eef6ff';
        } else if (i === 4) {
          col = ch === ':' ? '#ffd166' : '#eef6ff';
        }
        ctx.fillStyle = col;
        ctx.globalAlpha = 1;
        ctx.fillText(ch, (c0 + j) * CW, (r0 + i) * CH);
      }
    });
  }

  function drawStreamNookLogo(): void {
    if (P.small || cols < 65) return;
    const c0 = Math.round(cols * (cols < 115 ? 0.56 : 0.63)) - 6;
    const r0 = ground - STREAMNOOK_LOGO.length;
    const cx = (c0 + 6) * CW;
    const cy = (r0 + 5) * CH;
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, 96);
    glow.addColorStop(0, 'rgba(232,67,83,0.12)');
    glow.addColorStop(0.55, 'rgba(255,248,246,0.06)');
    glow.addColorStop(1, 'rgba(232,67,83,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 96, cy - 96, 192, 192);

    STREAMNOOK_LOGO.forEach((line, i) => {
      for (let j = 0; j < line.length; j++) {
        const ch = line[j];
        if (ch === ' ') continue;
        let col = '#f9f7f4';
        let a = 1;
        if (i === 0) {
          col = '#e84353';
        } else if (i === 1) {
          col = ch === '_' || ch === 'o' ? '#f9f7f4' : '#e84353';
        } else if (i === STREAMNOOK_LOGO.length - 1) {
          if (ch === '[' || ch === ']') {
            col = '#e84353';
            a = 0.92;
          } else {
            col = '#f9f7f4';
            a = 0.78 + 0.22 * (0.5 + 0.5 * Math.sin(t * 2.1 - j * 0.5));
          }
        } else if (ch === '/') {
          col = '#f25767';
        } else if (ch === '\\') {
          col = '#f4f4f6';
        } else if (ch === '_') {
          col = '#d4d8e2';
        }
        ctx.fillStyle = col;
        ctx.globalAlpha = a;
        ctx.fillText(ch, (c0 + j) * CW, (r0 + i) * CH);
      }
    });
    // Subtle corner twinkle on the Penrose peak.
    const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 3.4));
    ctx.fillStyle = '#ffd166';
    ctx.globalAlpha = tw;
    ctx.fillText(Math.floor(t * 2) % 2 === 0 ? '+' : '.', (c0 + 1) * CW, (r0 + 2) * CH);
    ctx.fillText(Math.floor(t * 2) % 2 === 0 ? '.' : '+', (c0 + 10) * CW, (r0 + 3) * CH);
    ctx.globalAlpha = 1;
  }

  function drawSleigh(dt: number): void {
    if (P.small || cols < 38 || rows < 14) return;
    if (!sleigh.active) {
      if (dt > 0) {
        sleigh.cooldown -= dt;
        if (sleigh.cooldown <= 0) {
          sleigh.active = true;
          sleigh.x = -28;
          sleigh.yRow = Math.max(3, Math.min(Math.round(rows * 0.14), Math.max(3, ground - 16)));
        }
      }
    } else {
      sleigh.x += 15 * dt;
      const bob = Math.sin(sleigh.x * 0.18) * 0.6;
      const baseC = Math.round(sleigh.x);
      const baseR = Math.round(sleigh.yRow + bob);

      // Rudolph's glowing red nose halo at the front of the sleigh.
      const rx = (baseC + 25) * CW + 4;
      const ry = (baseR + 1) * CH + 8;
      const pulse = 0.7 + 0.3 * Math.sin(t * 7);
      const rg = ctx.createRadialGradient(rx, ry, 0, rx, ry, 28);
      rg.addColorStop(0, `rgba(255,46,85,${0.45 * pulse})`);
      rg.addColorStop(1, 'rgba(255,46,85,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(rx - 28, ry - 28, 56, 56);

      SLEIGH.forEach((line, i) => {
        for (let j = 0; j < line.length; j++) {
          const ch = line[j];
          if (ch === ' ') continue;
          const cc = baseC + j;
          if (cc < 0 || cc >= cols) continue;
          let col = '#d8c5a8';
          if (i === 0 && j <= 6) {
            col = ch === 'o' ? '#ff4d5e' : '#f8fafc';
          } else if (i === 1 && j <= 8) {
            col = '#ef4444';
          } else if (i === 1 && j >= 9 && j <= 12) {
            col = '#94a3b8';
          } else if (i === 1 && j === 25) {
            col = '#ff2e55';
          } else if (i === 2 && j <= 9) {
            col = '#ffd166';
          }
          ctx.fillStyle = col;
          ctx.globalAlpha = i === 1 && j === 25 ? 0.75 + 0.25 * pulse : 0.92;
          ctx.fillText(ch, cc * CW, (baseR + i) * CH);
        }
      });

      if (dt > 0 && Math.random() < dt * 10) {
        sleigh.sparkles.push({
          x: (baseC + 1) * CW,
          y: (baseR + 1 + Math.random()) * CH,
          age: 0,
          ch: Math.random() < 0.5 ? '*' : '.',
          col: Math.random() < 0.7 ? '#ffd166' : '#5ef2e6',
        });
      }

      if (sleigh.x > cols + 6) {
        sleigh.active = false;
        sleigh.cooldown = 28 + Math.random() * 18;
      }
    }

    sleigh.sparkles = sleigh.sparkles.filter((sp) => (sp.age += dt) < 1.4);
    for (const sp of sleigh.sparkles) {
      sp.y += 6 * dt;
      ctx.fillStyle = sp.col;
      ctx.globalAlpha = 0.8 * (1 - sp.age / 1.4);
      ctx.fillText(sp.ch, Math.round(sp.x / CW) * CW, Math.round(sp.y / CH) * CH);
    }
    ctx.globalAlpha = 1;
  }

  function drawChatBanner(dt: number): void {
    // Clean, high-contrast chat backdrop: soft aurora glow and gentle falling
    // snow across the full canvas so `background-size: cover` scales cleanly for
    // 1-line and multi-line messages alike (the snowbank and candy cane pin to
    // the row's bottom-right edge in NookStillAtmosphere so tall rows never crop
    // them out).
    const a1 = ctx.createRadialGradient(W * 0.16, H * 0.22, 0, W * 0.16, H * 0.22, W * 0.34);
    a1.addColorStop(0, 'rgba(235, 242, 248, 0.08)');
    a1.addColorStop(1, 'rgba(235, 242, 248, 0)');
    ctx.fillStyle = a1;
    ctx.fillRect(0, 0, W, H);

    const a2 = ctx.createRadialGradient(W * 0.84, H * 0.3, 0, W * 0.84, H * 0.3, W * 0.34);
    a2.addColorStop(0, 'rgba(232, 67, 83, 0.16)');
    a2.addColorStop(1, 'rgba(232, 67, 83, 0)');
    ctx.fillStyle = a2;
    ctx.fillRect(0, 0, W, H);

    // Light sparse static snow dots so static/overlay surfaces still carry winter
    // texture while live in-app chat layers animated falling snow on top.
    const snowAlphas = [0.16, 0.24, 0.32];
    for (let L = 0; L < 3; L++) {
      const grid = SNOW_GRIDS[L];
      ctx.font = `${grid[2]}px ${FONT_STACK}`;
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#f8f9fb';
      ctx.globalAlpha = snowAlphas[L];
      for (const f of flakes) {
        if (f.L !== L) continue;
        f.y += f.v * dt;
        f.x += 5 * dt;
        if (f.y > H + 20) Object.assign(f, newFlake(L, -20));
        if (f.x > W + 20) f.x -= W + 40;
        const x = f.x + f.amp * Math.sin(t * f.f + f.ph);
        ctx.fillText(f.ch, Math.round(x / grid[0]) * grid[0], Math.round(f.y / grid[1]) * grid[1]);
      }
    }

    ctx.globalAlpha = 1;
  }

  function drawPepe(dt: number): void {
    if (P.small || cols < 40) return;
    if (!pepe.active) {
      if (dt > 0) {
        pepe.cooldown -= dt;
        if (pepe.cooldown <= 0) {
          const kinds: readonly PepeKind[] = cols < 115 ? ['cocoa', 'dance'] : ['gift', 'cocoa', 'dance'];
          const kind = kinds[Math.floor(Math.random() * kinds.length)];
          const cabC = cabin ? cabin.c : Math.round(cols * 0.22);
          pepe.active = true;
          pepe.kind = kind;
          pepe.age = 0;
          pepe.duration = kind === 'gift' ? 11 : 8.5;
          if (cols < 65) {
            // Compact panel: pop up cleanly in the middle clearing between cabin and hero tree.
            pepe.homeC = Math.round(cols * 0.5) - 4;
            pepe.targetC = pepe.homeC;
          } else if (cols < 115) {
            // 760px profile card: dedicated open snowy clearing between cabin (0.22) and StreamNook logo (0.56).
            pepe.homeC = Math.round(cols * 0.38) - 4;
            pepe.targetC = pepe.homeC;
          } else if (kind === 'gift') {
            pepe.homeC = cabC + 4;
            pepe.targetC = Math.round(cols * 0.33);
          } else if (kind === 'cocoa') {
            pepe.homeC = Math.max(3, cabC - 16);
            pepe.targetC = pepe.homeC;
          } else {
            pepe.homeC = Math.round(cols * 0.34) - 4;
            pepe.targetC = pepe.homeC;
          }
        }
      }
      return;
    }

    pepe.age += dt;
    if (pepe.age >= pepe.duration) {
      pepe.active = false;
      pepe.cooldown = 14 + Math.random() * 14;
      return;
    }

    const p = pepe.age / pepe.duration;
    let c0 = pepe.homeC;
    let riseRows = 0;
    let walking = false;

    if (pepe.kind === 'gift') {
      if (p < 0.22) {
        const k = p / 0.22;
        c0 = Math.round(pepe.homeC + (pepe.targetC - pepe.homeC) * k);
        walking = true;
      } else if (p > 0.78) {
        const k = (p - 0.78) / 0.22;
        c0 = Math.round(pepe.targetC + (pepe.homeC - pepe.targetC) * k);
        walking = true;
      } else {
        c0 = pepe.targetC;
      }
    } else {
      // Smoothly pop up from behind the snowbank and duck back down.
      const edgeFade = p < 0.12 ? p / 0.12 : p > 0.88 ? (1 - p) / 0.12 : 1;
      riseRows = Math.round((1 - edgeFade) * 3);
    }

    const step = Math.floor(t * 3.5) % 2 === 0;
    const blink = Math.sin(t * 1.9 + 0.8) > 0.94;
    const art =
      pepe.kind === 'gift'
        ? walking && !step
          ? PEPE_GIFT_B
          : PEPE_GIFT_A
        : pepe.kind === 'cocoa'
          ? PEPE_COCOA
          : step
            ? PEPE_DANCE_A
            : PEPE_DANCE_B;

    const r0 = ground - art.length + riseRows;
    const alpha =
      pepe.kind === 'gift'
        ? p < 0.08
          ? p / 0.08
          : p > 0.92
            ? (1 - p) / 0.08
            : 1
        : 1;

    art.forEach((line, i) => {
      const rr = r0 + i;
      if (rr >= ground) return;
      for (let j = 0; j < line.length; j++) {
        let ch = line[j];
        if (ch === ' ') continue;
        if (blink && ch === 'O') ch = '-';
        if (pepe.kind === 'cocoa' && i === 1 && ch === '~') {
          ch = Math.floor(t * 2.5) % 2 === 0 ? '~' : '(';
        }
        let col = '#4ade80';
        if (i === 0) {
          col = '#ff4d5e';
        } else if (i === 1) {
          if (ch === '~') {
            col = '#dbeafe';
          } else {
            col = ch === '_' || ch === 'o' ? '#f8fafc' : '#ff4d5e';
          }
        } else if (ch === 'O' || (blink && ch === '-' && i === 2)) {
          col = '#ffffff';
        } else if (ch === '_' && i === 3) {
          col = '#fb7185';
        } else if (pepe.kind === 'gift' && i === 4 && j >= 3 && j <= 5) {
          col = ch === '+' ? '#ffd166' : '#ff4d5e';
        } else if (pepe.kind === 'cocoa' && i === 2 && j >= 8) {
          col = '#d97706';
        } else if (ch === '(' || ch === ')' || ch === '/' || ch === '\\' || ch === '|') {
          col = '#22c55e';
        }
        ctx.fillStyle = col;
        ctx.globalAlpha = alpha;
        ctx.fillText(ch, (c0 + j) * CW, rr * CH);
      }
    });

    // Little festive emote float above Santa Peepo while celebrating!
    if (pepe.kind === 'dance' || (pepe.kind === 'gift' && !walking)) {
      const floatY = Math.round(Math.sin(t * 4) * 0.5);
      ctx.fillStyle = pepe.kind === 'gift' ? '#ff6b8b' : '#ffd166';
      ctx.globalAlpha = 0.85 * alpha;
      const badge = pepe.kind === 'gift' ? '<3' : step ? '*' : '+';
      ctx.fillText(badge, (c0 + 3) * CW, (r0 - 1 + floatY) * CH);
    }
    ctx.globalAlpha = 1;
  }

  return {
    resize(w: number, h: number, dpr: number): void {
      W = w > 0 ? w : 0;
      H = h > 0 ? h : 0;
      const scale = Math.min(Math.max(dpr || 1, 1), 2);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      if (W <= 0 || H <= 0) {
        cols = 0;
        rows = 0;
        ridge = [];
        stars = [];
        trees = [];
        flakes = [];
        groundChars = [];
        cabin = null;
        return;
      }
      cols = Math.ceil(W / CW);
      rows = Math.ceil(H / CH);
      ground = !P.land ? rows : mode === 'chat' ? Math.max(6, rows - 3) : rows - (P.small ? 3 : 4);
      ridge = [];
      const tri = (v: number) => 1 - Math.abs(2 * (v - Math.floor(v)) - 1);
      for (let c = 0; c < cols; c++) {
        const hVal = 3 + 9 * Math.pow(tri(c * 0.021 + 0.3), 1.4) + 4 * tri(c * 0.058 + 0.7) + 0.8 * Math.sin(c * 0.45);
        ridge.push(P.land ? Math.round(ground - hVal * P.mtn) : rows);
      }
      groundChars = [];
      for (let c = 0; c < cols; c++) {
        const r = rnd(c * 3.1);
        groundChars.push(r < 0.55 ? '_' : r < 0.75 ? '.' : r < 0.9 ? '-' : '~');
      }
      stars = [];
      for (let i = 0; i < Math.round(cols * rows * P.stars); i++) {
        const c = Math.floor(rnd(i * 1.7) * cols);
        const r = Math.floor(rnd(i * 2.9 + 4) * rows * 0.7);
        if (r >= (ridge[c] ?? rows) - 1) continue;
        const k = rnd(i * 5.3);
        stars.push({
          c,
          r,
          ch: k < 0.6 ? '.' : k < 0.88 ? '·' : '+',
          sp: 0.6 + rnd(i * 7.1) * 2.2,
          ph: rnd(i * 9.7) * 6.28,
        });
      }
      const at = (f: number) => Math.round(cols * f);
      trees = !P.land
        ? []
        : P.small
          ? [
              { c: at(0.08), h: 3 },
              { c: at(0.77), h: 6, hero: true },
              { c: at(0.97), h: 3 },
            ]
          : cols < 65
            ? [
                { c: at(0.07), h: 4 },
                { c: at(0.8), h: 7, hero: true },
                { c: at(0.96), h: 3 },
              ]
            : cols < 115
              ? [
                  { c: at(0.06), h: 4 },
                  { c: at(0.83), h: 8, hero: true },
                  { c: at(0.96), h: 3 },
                ]
              : [
                  { c: at(0.05), h: 5 },
                  { c: at(0.09), h: 6 },
                  { c: at(0.5), h: 5 },
                  { c: at(0.73), h: 4 },
                  { c: at(0.85), h: 9, hero: true },
                  { c: at(0.96), h: 4 },
                ];
      cabin = P.land ? { c: at(P.small ? 0.36 : 0.22) } : null;
      seedSnow(true);
    },

    draw(nowMs: number): void {
      if (W <= 0 || H <= 0) return;
      const dt = lastMs === null ? 0 : Math.min(Math.max((nowMs - lastMs) / 1000, 0), 0.25);
      lastMs = nowMs;
      t += dt;

      ctx.clearRect(0, 0, W, H);
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#060609');
      sky.addColorStop(0.55, '#0c0d13');
      sky.addColorStop(1, '#14151e');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      if (mode === 'chat') {
        drawChatBanner(dt);
        return;
      }

      if (auroraEnabled && P.glowR > 0) {
        ctx.globalCompositeOperation = 'lighter';
        const R = P.glowR;
        const n = Math.max(8, Math.round(W / (R * 1.6)));
        for (let k = 0; k < 2; k++) {
          for (let i = 0; i < n; i++) {
            const x = (i + 0.5) / n;
            const s = 0.5 + 0.5 * Math.sin(x * 2.1 + t * 0.07 + k * 2.2);
            const env = k === 0 ? 0.4 + 0.6 * s : clamp((s - 0.25) / 0.45, 0, 1);
            for (const [dy, col, a] of [
              [-0.02, '132,204,172', 0.09],
              [-0.14, '220,230,238', 0.07],
            ] as const) {
              const yc = (edge(k, x) + dy * rows) * CH;
              const g = ctx.createRadialGradient(x * W, yc, 0, x * W, yc, R);
              g.addColorStop(0, `rgba(${col},${a * env * (P.glowA || 1)})`);
              g.addColorStop(1, `rgba(${col},0)`);
              ctx.fillStyle = g;
              ctx.fillRect(x * W - R, yc - R, R * 2, R * 2);
            }
          }
        }
        ctx.globalCompositeOperation = 'source-over';
      }

      ctx.font = FONT;
      ctx.textBaseline = 'top';

      ctx.fillStyle = '#f8f7f4';
      for (const s of stars) {
        const a = auroraAt(s.c, s.r)[0];
        ctx.globalAlpha = clamp((0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * s.sp + s.ph))) * (1 - a * 1.4), 0, 1);
        if (ctx.globalAlpha > 0.03) ctx.fillText(s.ch, s.c * CW, s.r * CH);
      }

      if (auroraEnabled) {
        const top = Math.floor(rows * 0.02);
        const bottom = Math.ceil(rows * P.auroraBottom);
        for (let c = 0; c < cols; c++) {
          const limit = Math.min(bottom, ridge[c] ?? rows);
          for (let r = top; r < limit; r++) {
            const [I, k, ray, which] = auroraAt(c, r);
            if (I < 0.06) continue;
            const ramp = ray ? RAY : BAND;
            const ch = ramp[Math.min(ramp.length - 1, 1 + Math.floor(I * (ramp.length - 1)))];
            ctx.fillStyle = AUR[Math.min(9, Math.floor((which ? 0.35 + Math.pow(k, 0.7) * 0.65 : Math.pow(k, 0.7)) * 9.99))];
            ctx.globalAlpha = 0.3 + 0.7 * clamp(I * 1.15, 0, 1);
            ctx.fillText(ch, c * CW, r * CH);
          }
        }
      }
      ctx.globalAlpha = 1;

      drawSleigh(dt);

      if (!P.land) {
        for (let L = 0; L < 3; L++) drawSnowLayer(L, dt);
        ctx.globalAlpha = 1;
        return;
      }

      if (P.mtn) {
        ctx.fillStyle = '#0d0e14';
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let c = 0; c < cols; c++) ctx.lineTo(c * CW + CW / 2, ridge[c] * CH + CH / 2);
        ctx.lineTo(W, H);
        ctx.fill();
        for (let c = 0; c < cols; c++) {
          const r = ridge[c];
          const l = ridge[c - 1] ?? r;
          const n = ridge[c + 1] ?? r;
          const ch = n < r && l <= r ? '/' : n > r && l >= r ? '\\' : l > r && n > r ? '^' : '_';
          const high = ground - r > 16 * P.mtn * 0.55;
          ctx.fillStyle = high ? '#f6f6f8' : '#585e6e';
          ctx.globalAlpha = high ? 0.92 : 0.7;
          ctx.fillText(ch, c * CW, r * CH);
          for (let g = r + 1; g < Math.max(l, n); g++) {
            if (g >= ground) break;
            ctx.fillText(n > r ? '\\' : '/', c * CW, g * CH);
          }
          for (let g = r + 1; g < ground; g++) {
            const h = rnd(c * 17.3 + g * 5.9);
            const depth = g - r;
            if (high && depth <= 3 && h < 0.75 - depth * 0.18) {
              ctx.fillStyle = '#f6f6f8';
              ctx.globalAlpha = 0.55 - depth * 0.1;
              ctx.fillText(h < 0.3 ? ':' : '.', c * CW, g * CH);
            } else if (h < 0.09) {
              ctx.fillStyle = '#2d313d';
              ctx.globalAlpha = 0.8;
              ctx.fillText(h < 0.03 ? ';' : '.', c * CW, g * CH);
            }
          }
        }
      }
      ctx.globalAlpha = 1;

      drawSnowLayer(0, dt);

      ctx.fillStyle = '#12131a';
      ctx.fillRect(0, ground * CH + CH / 2, W, H);
      ctx.font = FONT;
      ctx.textBaseline = 'top';
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = '#f2f4f8';
        ctx.globalAlpha = 0.8;
        ctx.fillText(groundChars[c], c * CW, ground * CH);
        for (let r = ground + 1; r < rows; r++) {
          const h = rnd(c * 13.7 + r * 3.3);
          if (h < 0.18) {
            ctx.globalAlpha = 0.18 + h;
            ctx.fillText(h < 0.06 ? "'" : '.', c * CW, r * CH);
          }
        }
      }
      ctx.globalAlpha = 1;

      drawCabin(dt);
      drawSnowman();
      drawStreamNookLogo();
      for (const tr of trees) drawTree(tr);
      drawPresents();
      drawPepe(dt);

      drawSnowLayer(1, dt);
      drawSnowLayer(2, dt);
      ctx.globalAlpha = 1;
    },
  };
}
