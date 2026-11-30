import * as THREE from 'three';

export const gfx = { anisotropy: 4 };

export const FONT = '"DM Sans", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
export const DISPLAY = '"Bowlby One", "DM Sans", system-ui, sans-serif';

// ── maths ────────────────────────────────────────────────────────────────────
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export function dampAngle(a, b, k, dt) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * (1 - Math.exp(-k * dt));
}
export const easeOutBack = (t) => { const c1 = 1.4, c3 = c1 + 1; return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2; };
export const easeOutCubic = (t) => 1 - (1 - t) ** 3;
export const headingTo = (fx, fz, tx, tz) => Math.atan2(tx - fx, tz - fz);

// Deterministic random numbers, so the village looks the same on every visit.
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(x, y) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
export function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, octaves = 4) {
  let sum = 0, amp = 0.5, f = 1, norm = 0;
  for (let i = 0; i < octaves; i++) { sum += amp * noise2(x * f, y * f); norm += amp; amp *= 0.5; f *= 2; }
  return sum / norm;
}

// ── colours ──────────────────────────────────────────────────────────────────
export function shade(hex, amount) {
  const c = new THREE.Color(hex);
  const hsl = {};
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, clamp(hsl.l + amount, 0, 1));
  return '#' + c.getHexString();
}

// ── geometry ─────────────────────────────────────────────────────────────────
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
export function mat4(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  _e.set(rx, ry, rz);
  _q.setFromEuler(_e);
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q, new THREE.Vector3(sx, sy, sz));
}

// Bakes many small coloured pieces into one flat-shaded mesh: one draw call per model.
// parts: [geometry, colour, matrix?][]
export function merge(parts) {
  const list = [];
  let count = 0;
  for (const [geo, color, matrix] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (matrix) g.applyMatrix4(matrix);
    g.computeVertexNormals();
    const n = g.attributes.position.count;
    list.push({ g, c: new THREE.Color(color), n });
    count += n;
  }
  const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), col = new Float32Array(count * 3);
  let o = 0;
  for (const { g, c, n } of list) {
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    for (let i = 0; i < n; i++) { const k = (o + i) * 3; col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b; }
    o += n;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

export const vcMat = new THREE.MeshLambertMaterial({ vertexColors: true });

export function vcMesh(parts, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(merge(parts), vcMat);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

export function archShape(w, h) {
  const r = w / 2;
  const s = new THREE.Shape();
  s.moveTo(-r, 0);
  s.lineTo(r, 0);
  s.lineTo(r, h - r);
  s.absarc(0, h - r, r, 0, Math.PI, false);
  s.lineTo(-r, 0);
  return s;
}

// ── canvas text ──────────────────────────────────────────────────────────────
export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

export function texFrom(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = gfx.anisotropy;
  return t;
}

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function wrapText(ctx, text, maxW, maxLines = 3) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    let last = kept[maxLines - 1];
    while (ctx.measureText(last + '…').width > maxW && last.length) last = last.slice(0, -1);
    kept[maxLines - 1] = last + '…';
    return kept;
  }
  return lines;
}

// Fits text on one line by shrinking the font size.
export function fitFont(ctx, text, weight, size, family, maxW, min = 20) {
  let s = size;
  ctx.font = `${weight} ${s}px ${family}`;
  while (ctx.measureText(text).width > maxW && s > min) { s -= 2; ctx.font = `${weight} ${s}px ${family}`; }
  return s;
}

// A floating name tag that always faces the camera.
export function labelSprite(text, { bg = '#FFF8EC', fg = '#2B211C', dot = null, height = 2.2, font = DISPLAY, weight = 400 } = {}) {
  const H = 160, fs = 76, pad = 52;
  const [m, mctx] = makeCanvas(8, 8);
  mctx.font = `${weight} ${fs}px ${font}`;
  const tw = Math.ceil(mctx.measureText(text).width);
  const dotW = dot ? 56 : 0;
  const W = tw + pad * 2 + dotW;
  const [c, ctx] = makeCanvas(W, H);
  ctx.fillStyle = 'rgba(43,33,28,0.28)';
  rr(ctx, 6, 22, W - 12, H - 30, (H - 30) / 2); ctx.fill();
  ctx.fillStyle = bg;
  rr(ctx, 6, 8, W - 12, H - 30, (H - 30) / 2); ctx.fill();
  if (dot) { ctx.fillStyle = dot; ctx.beginPath(); ctx.arc(pad + 12, 8 + (H - 30) / 2, 16, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = fg;
  ctx.font = `${weight} ${fs}px ${font}`;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, pad + dotW, 8 + (H - 30) / 2 + 4);
  m.width = m.height = 0;
  const mat = new THREE.SpriteMaterial({ map: texFrom(c), transparent: true, depthWrite: false });
  const s = new THREE.Sprite(mat);
  s.center.set(0.5, 0);
  s.scale.set((W / H) * height, height, 1);
  s.renderOrder = 2;
  return s;
}

// Text painted flat on the ground (road years, district names).
export function groundText(text, { width = 9, color = 'rgba(255,252,242,0.92)', font = DISPLAY, weight = 400 } = {}) {
  const [c, ctx] = makeCanvas(1024, 256);
  const s = fitFont(ctx, text, weight, 190, font, 980);
  ctx.font = `${weight} ${s}px ${font}`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 512, 136);
  const g = new THREE.PlaneGeometry(width, width / 4);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.MeshLambertMaterial({
    map: texFrom(c), transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  return mesh;
}
