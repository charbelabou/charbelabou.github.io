import * as THREE from 'three';
import {
  rng, merge, mat4, vcMat, vcMesh, archShape, noise2, fbm, smoothstep, clamp, shade, headingTo,
  makeCanvas, texFrom, rr, wrapText, fitFont, labelSprite, groundText, easeOutBack, FONT, DISPLAY,
} from './util.js';

export const ROAD_W = 7;              // career road width
export const LANE_W = 6;              // village lanes
export const CENTER = { x: 35, z: -25 };
export const BOUNDS = 150;            // the car stays inside this radius around CENTER
const FLAT = 165;                     // the ground is flat up to here, then rises into hills

const PAPER = '#FFF8EC', INK = '#2B211C', MUTED = '#7A6A5E', STONE = '#DCCDB0', WOOD = '#7A5236';
const WORK_COLORS = ['#3F7CAC', '#7A5EA8', '#C2553A', '#4E8C9E', '#B5651D'];   // one per employer, in order of appearance

export function heightAt(x, z) {
  const r = Math.hypot(x - CENTER.x, z - CENTER.z);
  const t = smoothstep(FLAT, FLAT + 150, r);
  if (t <= 0) return 0;
  return t * (fbm(x * 0.011, z * 0.011) * 75 + t * 30);
}

const matCache = new Map();
function mat(color, extra = {}) {
  const key = color + JSON.stringify(extra);
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshLambertMaterial({ color, ...extra }));
  return matCache.get(key);
}

// Dates as shown on signs and cards: "Jul 2025 – Present", "2024", or the entry's own `when`.
export function yearsOf(item) {
  if (item.when) return item.when;
  if (item.type === 'origin' || !item.end) return item.start;
  if (item.start === item.end) return item.start;
  return `${item.start} – ${item.end}`;
}
export const yearOf = (s) => (String(s).match(/\d{4}/) || [String(s)])[0];
// One short label per stop for the road and the progress bar; repeats of the previous year are left blank.
export function roadYears(items) {
  let prev = null;
  return items.map((it) => {
    const y = it.end === 'Present' ? 'NOW' : yearOf(it.start || it.end);
    const out = y === prev ? '' : y;
    prev = y;
    return out;
  });
}
export const KIND_COLORS = { teaching: '#5B9E6E', certification: '#E0A33B', education: '#2F5D8A', origin: '#C4532F' };

// ─────────────────────────────────────────────────────────────────────────────
export function buildWorld(scene, data, images) {
  const R = rng(20251130);
  const colliders = [];          // { t: 0 circle | 1 box, x, z, r | hw, hd, c, s, br }
  const blocks = [];             // keep-out circles for scattered props
  const roadSamples = [];        // keep-out along roads
  const zones = [];
  const bobbers = [];            // floating labels
  const skillLabels = [];        // pillar names, shown up close
  const milestones = [];
  const clouds = [];
  const minimap = { lanes: [], road: [], pois: [] };

  // `name` says what each collider belongs to, for the ?colliders report.
  const circleCol = (x, z, r, name) => colliders.push({ t: 0, x, z, r, br: r, name });
  const boxCol = (x, z, w, d, rot = 0, name) => colliders.push({ t: 1, x, z, hw: w / 2, hd: d / 2, c: Math.cos(rot), s: Math.sin(rot), br: Math.hypot(w, d) / 2, rot, name });
  const block = (x, z, r) => blocks.push({ x, z, r });
  const nearRoad = (x, z, pad) => {
    for (const s of roadSamples) { const dx = x - s.x, dz = z - s.z, r = s.hw + pad; if (dx * dx + dz * dz < r * r) return true; }
    return false;
  };
  const isFree = (x, z, pad) => {
    for (const b of blocks) { const dx = x - b.x, dz = z - b.z, r = b.r + pad; if (dx * dx + dz * dz < r * r) return false; }
    return !nearRoad(x, z, pad);
  };
  const place = (obj, x, z, rot = 0) => { obj.position.set(x, 0, z); obj.rotation.y = rot; scene.add(obj); return obj; };
  const label = (text, x, y, z, opts) => {
    const s = labelSprite(text, opts);
    s.position.set(x, y, z);
    s.userData.baseY = y;
    s.userData.phase = R() * 6;
    scene.add(s);
    bobbers.push(s);
    return s;
  };

  // ── sky, ground and the mountains around the valley ────────────────────────
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(900, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color('#4A9BDF') }, horizon: { value: new THREE.Color('#D6ECF3') } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: [
        'uniform vec3 top;',
        'uniform vec3 horizon;',
        'varying vec3 vDir;',
        'void main() {',
        '  float h = max(vDir.y, 0.0);',
        '  gl_FragColor = vec4(mix(horizon, top, pow(h, 0.55)), 1.0);',
        '  #include <colorspace_fragment>',
        '}',
      ].join('\n'),
    }),
  );
  sky.renderOrder = -1;
  scene.add(sky);

  {
    let g = new THREE.PlaneGeometry(1000, 1000, 150, 150);
    g.rotateX(-Math.PI / 2);
    g.translate(CENTER.x, 0, CENTER.z);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, heightAt(p.getX(i), p.getZ(i)));
    g = g.toNonIndexed();
    g.computeVertexNormals();
    const pos = g.attributes.position, nor = g.attributes.normal;
    const col = new Float32Array(pos.count * 3);
    const grass = ['#8CBF5A', '#86B954', '#93C463', '#7FB04D', '#9BC66A'].map((c) => new THREE.Color(c));
    const dry = new THREE.Color('#BDC06E'), rock = new THREE.Color('#A0968A'), snow = new THREE.Color('#F4F3EE');
    for (let i = 0; i < pos.count; i += 3) {
      const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
      const cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
      const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
      let c;
      if (cy > 68) c = snow;
      else if (cy > 38 || nor.getY(i) < 0.72) c = rock;
      else {
        c = grass[Math.min(grass.length - 1, Math.floor(noise2(cx * 0.045, cz * 0.045) * grass.length))];
        if (noise2(cx * 0.012 + 40, cz * 0.012) > 0.7) c = dry;
      }
      for (let k = 0; k < 3; k++) { col[(i + k) * 3] = c.r; col[(i + k) * 3 + 1] = c.g; col[(i + k) * 3 + 2] = c.b; }
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const ground = new THREE.Mesh(g, vcMat);
    ground.receiveShadow = true;
    scene.add(ground);

    const parts = [];
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + R() * 0.25;
      const r = 400 + R() * 60;
      const x = CENTER.x + Math.cos(a) * r, z = CENTER.z + Math.sin(a) * r;
      const h = 110 + R() * 90, rad = 70 + R() * 45, base = heightAt(x, z) - 12;
      const rot = R() * Math.PI;
      parts.push([new THREE.ConeGeometry(rad, h, 7), '#9C9384', mat4(x, base + h / 2, z, 0, rot, 0)]);
      const ch = h * 0.3;
      parts.push([new THREE.ConeGeometry(rad * 0.3 * 1.05, ch, 7), '#F5F4F0', mat4(x, base + h - ch / 2 + 0.4, z, 0, rot, 0)]);
    }
    scene.add(vcMesh(parts, { cast: false, receive: false }));
  }

  // ── roads ──────────────────────────────────────────────────────────────────
  function ribbon(curve, width, y, color, offset) {
    const len = curve.getLength();
    const n = Math.max(2, Math.ceil(len / 1.2));
    const pos = [], idx = [], nor = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const p = curve.getPointAt(u), t = curve.getTangentAt(u);
      const l = Math.hypot(t.x, t.z) || 1, sx = -t.z / l, sz = t.x / l;
      pos.push(p.x + sx * width / 2, y, p.z + sz * width / 2, p.x - sx * width / 2, y, p.z - sz * width / 2);
      nor.push(0, 1, 0, 0, 1, 0);
      if (i < n) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: offset, polygonOffsetUnits: offset }));
    m.receiveShadow = true;
    scene.add(m);
    return m;
  }
  function sampleRoad(curve, hw, into) {
    const len = curve.getLength();
    const n = Math.ceil(len / 2);
    for (let i = 0; i <= n; i++) {
      const p = curve.getPointAt(i / n);
      roadSamples.push({ x: p.x, z: p.z, hw });
      if (into) into.push([p.x, p.z]);
    }
  }
  function lane(points) {
    const curve = points.length === 2
      ? new THREE.LineCurve3(new THREE.Vector3(points[0][0], 0, points[0][1]), new THREE.Vector3(points[1][0], 0, points[1][1]))
      : new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
    ribbon(curve, LANE_W + 1.1, 0.03, '#C9B48E', -1);
    ribbon(curve, LANE_W, 0.05, '#E7D8B9', -2);
    const pts = [];
    sampleRoad(curve, LANE_W / 2, pts);
    minimap.lanes.push(pts);
    return curve;
  }
  function disc(x, z, r, y, color, offset, seg = 48) {
    const g = new THREE.CircleGeometry(r, seg);
    g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color, polygonOffset: true, polygonOffsetFactor: offset, polygonOffsetUnits: offset }));
    m.position.set(x, y, z);
    m.receiveShadow = true;
    scene.add(m);
    return m;
  }

  // ── village square ─────────────────────────────────────────────────────────
  disc(0, 0, 12.6, 0.06, '#C9B48E', -3);
  disc(0, 0, 11.8, 0.07, '#EADFC8', -4);
  disc(0, 0, 4.6, 0.08, '#D8C7A6', -5, 32);
  block(0, 0, 13);
  minimap.pois.push({ x: 0, z: 0, color: '#C4532F', r: 5, id: 'welcome' });

  {
    const parts = [
      [new THREE.CylinderGeometry(2.7, 2.9, 0.7, 20), STONE, mat4(0, 0.35, 0)],
      [new THREE.CylinderGeometry(2.35, 2.35, 0.1, 20), '#6CB4D4', mat4(0, 0.66, 0)],
      [new THREE.CylinderGeometry(0.34, 0.46, 1.7, 10), STONE, mat4(0, 1.35, 0)],
      [new THREE.CylinderGeometry(1.05, 0.5, 0.38, 14), STONE, mat4(0, 2.25, 0)],
      [new THREE.CylinderGeometry(0.85, 0.85, 0.06, 14), '#7CC2DE', mat4(0, 2.43, 0)],
      [new THREE.SphereGeometry(0.28, 8, 6), '#9AD3EA', mat4(0, 2.72, 0)],
    ];
    scene.add(vcMesh(parts));
    circleCol(0, 0, 2.9, 'fountain');
  }

  // benches and lamps around the square
  const benchParts = [], lampParts = [];
  const bench = (x, z, rot) => {
    const m = mat4(x, 0, z, 0, rot, 0);
    const add = (g, c, local) => benchParts.push([g, c, m.clone().multiply(local)]);
    add(new THREE.BoxGeometry(2.2, 0.12, 0.6), '#8A5A3A', mat4(0, 0.55, 0));
    add(new THREE.BoxGeometry(2.2, 0.5, 0.1), '#8A5A3A', mat4(0, 0.9, -0.28));
    for (const sx of [-0.9, 0.9]) add(new THREE.BoxGeometry(0.12, 0.55, 0.55), '#4A4A4F', mat4(sx, 0.27, 0));
    boxCol(x, z, 2.2, 0.8, rot, 'bench');
  };
  const lamp = (x, z) => {
    lampParts.push([new THREE.CylinderGeometry(0.22, 0.27, 0.35, 8), '#3B3B40', mat4(x, 0.17, z)]);
    lampParts.push([new THREE.CylinderGeometry(0.09, 0.13, 3.8, 6), '#3B3B40', mat4(x, 1.9, z)]);
    lampParts.push([new THREE.BoxGeometry(0.5, 0.55, 0.5), '#FFE7A0', mat4(x, 4.0, z)]);
    lampParts.push([new THREE.ConeGeometry(0.48, 0.35, 4), '#3B3B40', mat4(x, 4.45, z, 0, Math.PI / 4, 0)]);
    circleCol(x, z, 0.25, 'street lamp');
    block(x, z, 1);
  };
  bench(-7.6, 7.6, headingTo(-7.6, 7.6, 0, 0));
  bench(0, 10.2, Math.PI);
  for (const [x, z] of [[-9.8, 5], [5, 9.8], [9.8, -5], [-5, -9.8]]) lamp(x, z);

  // ── village lanes ─────────────────────────────────────────────────────────
  const SKILLS_C = { x: -40, z: -32 };
  const toSquare = (() => { const l = Math.hypot(SKILLS_C.x, SKILLS_C.z); return { x: -SKILLS_C.x / l, z: -SKILLS_C.z / l }; })();
  const HOME = { x: -31, z: 0 };
  const CONTACT = { x: 20, z: 32 };

  lane([[-11.5, 0], [-22.8, 0]]);
  lane([[11.5, 0], [74, 0]]);
  lane([[-toSquare.x * 11.5, -toSquare.z * 11.5], [SKILLS_C.x + toSquare.x * 4, SKILLS_C.z + toSquare.z * 4]]);
  lane([[8.2, 8.2], [15.8, 25.2]]);

  // ── the career road ───────────────────────────────────────────────────────
  const roadPts = [[0, -11.5], [0, -30], [6, -50], [22, -68], [46, -79], [72, -77], [94, -63], [107, -40], [111, -15], [109, 8]];
  const road = new THREE.CatmullRomCurve3(roadPts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  const roadLen = road.getLength();
  ribbon(road, ROAD_W + 1.4, 0.03, '#EDE6D4', -1);
  ribbon(road, ROAD_W, 0.05, '#55575E', -2);
  sampleRoad(road, ROAD_W / 2 + 0.7, minimap.road);
  // turnaround at the far end, and a lane back to Projects Street so the drive loops
  const endP = road.getPointAt(1);
  disc(endP.x, endP.z, 10.2, 0.04, '#EDE6D4', -1);
  disc(endP.x, endP.z, 9.4, 0.06, '#55575E', -3);
  block(endP.x, endP.z, 10);
  {
    const d = Math.hypot(74 - endP.x, 0 - endP.z);
    const ex = endP.x + (74 - endP.x) / d * 9.2, ez = endP.z + (0 - endP.z) / d * 9.2;
    lane([[74, 0], [ex, ez]]);
  }
  const roadSamplesFine = [];
  for (let i = 0; i <= 400; i++) { const p = road.getPointAt(i / 400); roadSamplesFine.push({ x: p.x, z: p.z, u: i / 400 }); }

  const pointOnRoad = (u) => {
    const p = road.getPointAt(clamp(u, 0, 1)), t = road.getTangentAt(clamp(u, 0, 1));
    const l = Math.hypot(t.x, t.z) || 1;
    return { x: p.x, z: p.z, tx: t.x / l, tz: t.z / l, sx: -t.z / l, sz: t.x / l };
  };

  // Gate at the start of the road
  {
    const u = 6 / roadLen;
    const p = pointOnRoad(u);
    const rot = Math.atan2(-p.tx, -p.tz);          // local +z faces back toward the square
    const g = new THREE.Group();
    const half = ROAD_W / 2 + 1.6;
    const parts = [];
    for (const sx of [-half, half]) {
      parts.push([new THREE.BoxGeometry(1.4, 9.6, 1.4), STONE, mat4(sx, 4.8, 0)]);
      parts.push([new THREE.BoxGeometry(1.8, 0.5, 1.8), shade(STONE, -0.1), mat4(sx, 0.25, 0)]);
      parts.push([new THREE.BoxGeometry(1.8, 0.4, 1.8), shade(STONE, -0.1), mat4(sx, 9.7, 0)]);
    }
    parts.push([new THREE.BoxGeometry(half * 2 + 2.4, 1.0, 1.2), '#C4532F', mat4(0, 10.4, 0)]);
    g.add(vcMesh(parts));
    const [c, ctx] = makeCanvas(1024, 256);
    ctx.fillStyle = PAPER; rr(ctx, 0, 0, 1024, 256, 28); ctx.fill();
    ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    fitFont(ctx, 'CAREER ROAD', 400, 118, DISPLAY, 920);
    ctx.fillText('CAREER ROAD', 512, 112);
    ctx.font = `700 40px ${FONT}`; ctx.fillStyle = MUTED;
    ctx.fillText('NOW  →  THE BEGINNING', 512, 205);
    const [c2, ctx2] = makeCanvas(1024, 256);
    ctx2.fillStyle = PAPER; rr(ctx2, 0, 0, 1024, 256, 28); ctx2.fill();
    ctx2.fillStyle = INK; ctx2.textAlign = 'center'; ctx2.textBaseline = 'middle';
    fitFont(ctx2, 'BACK TO THE VILLAGE', 400, 96, DISPLAY, 920);
    ctx2.fillText('BACK TO THE VILLAGE', 512, 128);
    const wood = mat(WOOD);
    const board = new THREE.Mesh(new THREE.BoxGeometry(8.4, 2.1, 0.25), [wood, wood, wood, wood, new THREE.MeshBasicMaterial({ map: texFrom(c) }), new THREE.MeshBasicMaterial({ map: texFrom(c2) })]);
    board.position.y = 8.85;
    board.castShadow = true;
    g.add(board);
    place(g, p.x, p.z, rot);
    for (const sx of [-half, half]) {
      const wx = p.x + Math.cos(rot) * sx, wz = p.z - Math.sin(rot) * sx;
      boxCol(wx, wz, 1.6, 1.6, rot, 'career road gate pillar');
    }
  }

  // ── milestones along the road ─────────────────────────────────────────────
  const items = data.timeline;
  const U0 = 0.1, U1 = 0.92;
  const uOf = (i) => (items.length === 1 ? U0 : U0 + (U1 - U0) * (i / (items.length - 1)));
  const workCount = items.filter((it) => it.type === 'work').length;
  let workIdx = 0;
  const orgColor = new Map();
  const decals = roadYears(items);

  items.forEach((item, i) => {
    const u = uOf(i);
    const p = pointOnRoad(u);
    const side = i % 2 === 0 ? 1 : -1;
    if (item.type === 'work' && !orgColor.has(item.org)) orgColor.set(item.org, WORK_COLORS[orgColor.size % WORK_COLORS.length]);
    const accent = item.type === 'work' ? orgColor.get(item.org) : KIND_COLORS[item.type] || '#C4532F';

    // landmark
    const off = ROAD_W / 2 + 11;
    const lx = p.x + p.sx * side * off, lz = p.z + p.sz * side * off;
    const face = headingTo(lx, lz, p.x, p.z);
    let landmark, height;
    if (item.type === 'work') {
      height = 7 + (workCount - workIdx) * 2.6;    // newer roles stand taller
      landmark = office({ w: 9, d: 7, h: height, wall: ['#EFE6D6', '#E4ECF0', '#F1E3CF', '#E8E8E2'][workIdx % 4], accent });
      boxCol(lx, lz, 9.4, 7.4, face, `office (${item.org})`);
      block(lx, lz, 8);
      workIdx++;
    } else if (item.type === 'education' || item.type === 'teaching') {
      height = 9;
      landmark = hall({ accent });
      boxCol(lx + Math.sin(face) * 0.4, lz + Math.cos(face) * 0.4, 13.6, 10.4, face, `${item.type === 'teaching' ? 'academy' : 'university'} (${item.org})`);
      block(lx, lz, 9);
    } else if (item.type === 'certification') {
      height = 8;
      landmark = badge({ accent });
      boxCol(lx, lz, 3.8, 3.8, face, `certification monument (${item.title})`);
      block(lx, lz, 4.5);
    } else {
      height = 6;
      landmark = origin(helloTex());
      boxCol(lx + Math.sin(face) * 0.6, lz + Math.cos(face) * 0.6, 4.2, 4.0, face, 'Hello World desk');
      circleCol(lx + Math.cos(face) * 3.4 - Math.sin(face) * 0.6, lz - Math.sin(face) * 3.4 - Math.cos(face) * 0.6, 0.45, 'cedar by the desk');
      block(lx, lz, 5);
    }
    place(landmark, lx, lz, face);

    // sign board beside the road, angled toward drivers coming from the village
    const so = ROAD_W / 2 + 3.2;
    const back = 3;
    const bx = p.x + p.sx * side * so - p.tx * back, bz = p.z + p.sz * side * so - p.tz * back;
    const boardRot = Math.atan2(-p.tx, -p.tz) + side * 0.55;
    const sign = signBoard(milestoneTex(item, i, items.length, accent));
    place(sign, bx, bz, boardRot);
    block(bx, bz, 4);
    circleCol(bx + Math.cos(boardRot) * 2.7, bz - Math.sin(boardRot) * 2.7, 0.4, `sign post (${item.org})`);
    circleCol(bx - Math.cos(boardRot) * 2.7, bz + Math.sin(boardRot) * 2.7, 0.4, `sign post (${item.org})`);

    // the year painted on the road just before the stop (only when it changes)
    if (decals[i]) {
      const yp = pointOnRoad(u - 9 / roadLen);
      const txt = groundText(decals[i], { width: 6.2 });
      txt.position.set(yp.x, 0.09, yp.z);
      txt.rotation.y = Math.atan2(-yp.tx, -yp.tz);
      scene.add(txt);
    }

    landmark.position.y = -(height + 2);
    sign.position.y = -7;
    milestones.push({ i, item, u, x: p.x, z: p.z, landmark, sign, height, revealed: false, t: 0, lx, lz, accent, decal: decals[i] });
    minimap.pois.push({ x: p.x, z: p.z, color: accent, r: 3.2, id: `m${i}`, milestone: i });

    zones.push({
      id: `m${i}`, kind: 'milestone', index: i, item, accent,
      title: item.title, sub: [item.org, yearsOf(item)].filter(Boolean).join(' · '),
      x: p.x + p.sx * side * 2, z: p.z + p.sz * side * 2, r: 17,
      spawn: (() => { const s = pointOnRoad(u - 14 / roadLen); return { x: s.x, z: s.z, h: Math.atan2(s.tx, s.tz) }; })(),
    });
  });

  {
    // centre dashes
    const pos = [], idx = [];
    const step = 4.5, dash = 2.2;
    let v = 0;
    const painted = milestones.filter((m) => m.decal).map((m) => m.u * roadLen - 9);
    for (let s = 8; s < roadLen - 4; s += step) {
      if (painted.some((y) => Math.abs(y - s) < 5.5)) continue;
      for (const d of [s, s + dash]) {
        const u = d / roadLen;
        const p = road.getPointAt(u), t = road.getTangentAt(u);
        const l = Math.hypot(t.x, t.z) || 1, sx = -t.z / l * 0.14, sz = t.x / l * 0.14;
        pos.push(p.x + sx, 0.07, p.z + sz, p.x - sx, 0.07, p.z - sz);
      }
      idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
      v += 4;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: '#F6F0E0', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    m.receiveShadow = true;
    scene.add(m);
  }
  // ── Personal projects street ───────────────────────────────────────────────────────
  label('Personal projects', 20, 8.5, 0, { dot: '#7C1428' });
  const shopSpots = [[26, -11.2, 0], [42, 11.2, Math.PI], [58, -11.2, 0], [74 - 2, 11.2, Math.PI], [86, -11.2, 0]];
  data.projects.forEach((proj, k) => {
    const [x, z, rot] = shopSpots[k % shopSpots.length];
    place(shop(proj, images[proj.id]), x, z, rot);
    boxCol(x, z, 10.4, 7.6, rot, `shop (${proj.name})`);
    block(x, z, 8.5);
    const zx = x, zz = z > 0 ? 3.2 : -3.2;
    zones.push({ id: `p-${proj.id}`, kind: 'project', project: proj, title: proj.name, sub: proj.tagline, x: zx, z: zz, r: 8, spawn: { x: x - 6, z: 0, h: Math.PI / 2 } });
    minimap.pois.push({ x, z, color: proj.colors.ui || proj.colors.wall, r: 3.4, id: `p-${proj.id}` });
  });
  // street lamps
  for (let x = 18; x <= 70; x += 13) { lamp(x, -4.6); lamp(x + 6.5, 4.6); }
  // every lamp and bench, on the square and along the street, as one mesh each
  scene.add(vcMesh(lampParts), vcMesh(benchParts));

  // ── Skills ring ───────────────────────────────────────────────────────────
  {
    const C = SKILLS_C;
    disc(C.x, C.z, 18.6, 0.04, '#C9B48E', -1);
    disc(C.x, C.z, 17.8, 0.06, '#E4D3AF', -3);
    block(C.x, C.z, 19);
    label('Skills', C.x, 7.5, C.z, { dot: '#3F7CAC' });
    minimap.pois.push({ x: C.x, z: C.z, color: '#3F7CAC', r: 4.5, id: 'skills' });
    zones.push({ id: 'skills', kind: 'skills', title: 'Skills', sub: `${data.skills.length} groups`, x: C.x, z: C.z, r: 3.5, spawn: { x: C.x + toSquare.x * 2, z: C.z + toSquare.z * 2, h: headingTo(toSquare.x, toSquare.z, 0, 0) } });

    // Each group gets an arc sized to its number of skills, leaving a clear opening for the lane.
    const gap = Math.atan2(toSquare.z, toSquare.x);
    const n = data.skills.length;
    const PITCH = 2.1, PAD = 2.6, OPENING = 9;
    const arcs = data.skills.map((g) => g.items.length * PITCH + PAD);
    const need = arcs.reduce((a, b) => a + b, 0) + OPENING;
    const ring = Math.min(15.5, Math.max(13, need / (Math.PI * 2)));
    const extra = Math.max(0, (Math.PI * 2 * ring - need) / n);
    let along = OPENING / 2;
    const parts = [];
    data.skills.forEach((grp, gi) => {
      const arc = arcs[gi] + extra;
      const a = gap + (along + arc / 2) / ring;
      along += arc;
      const dx = Math.cos(a), dz = Math.sin(a);
      const gx = C.x + dx * ring, gz = C.z + dz * ring;
      const tx = -dz, tz = dx;
      const top = Math.max(...grp.items.map((sk) => clamp(Math.round(sk.level), 1, 5)));
      grp.items.forEach((sk, k) => {
        const o = (k - (grp.items.length - 1) / 2) * 2.1;
        const px = gx + tx * o, pz = gz + tz * o;
        const lvl = clamp(Math.round(sk.level), 1, 5);
        for (let L = 0; L < lvl; L++) {
          parts.push([new THREE.BoxGeometry(1.35, 0.86, 1.35), shade(grp.color, -0.08 + L * 0.06), mat4(px, 0.45 + L * 0.95, pz, 0, -a, 0)]);
        }
        parts.push([new THREE.BoxGeometry(1.6, 0.18, 1.6), shade(grp.color, -0.22), mat4(px, 0.09, pz, 0, -a, 0)]);
        boxCol(px, pz, 1.6, 1.6, -a, `skill pillar (${sk.name})`);
        const s = labelSprite(sk.name, { height: 0.8, font: FONT, weight: 700 });
        s.position.set(px, top * 0.95 + 0.35 + (k % 2) * 0.95, pz);      // two staggered rows over the group, so long names never overlap
        s.visible = false;      // named only once the car is near the group
        scene.add(s);
        skillLabels.push({ s, x: gx, z: gz });
      });
      const gt = groundText(grp.group.toUpperCase(), { width: Math.min(7.5, arc * 0.85), color: shade(grp.color, -0.12) });
      gt.position.set(C.x + dx * (ring - 4.2), 0.1, C.z + dz * (ring - 4.2));
      gt.rotation.y = Math.atan2(-dx, -dz);
      scene.add(gt);
      zones.push({ id: `s-${gi}`, kind: 'skill-group', group: grp, title: grp.group, sub: `${grp.items.length} skills`, x: C.x + dx * (ring - 4.5), z: C.z + dz * (ring - 4.5), r: 5.5, spawn: { x: C.x + dx * 5.5, z: C.z + dz * 5.5, h: Math.atan2(dx, dz) } });
    });
    scene.add(vcMesh(parts));
  }

  // ── Home (about) ──────────────────────────────────────────────────────────
  {
    const rot = Math.PI / 2;
    const g = vcMesh(lebHouse({ w: 8, d: 7, floors: 2, wall: '#EFE3CB', roof: '#C4532F', balcony: true }));
    place(g, HOME.x, HOME.z, rot);
    boxCol(HOME.x, HOME.z, 8.4, 7.4, rot, 'About house');
    block(HOME.x, HOME.z, 9);
    // garden fence
    const fence = [];
    for (let k = -5; k <= 5; k++) {
      if (Math.abs(k) <= 2) continue;              // a wide gate facing the lane
      fence.push([new THREE.BoxGeometry(0.18, 0.9, 0.18), '#FFFFFF', mat4(HOME.x + 6.2, 0.45, HOME.z + k * 1.0)]);
    }
    fence.push([new THREE.BoxGeometry(0.1, 0.12, 2.4), '#FFFFFF', mat4(HOME.x + 6.2, 0.75, HOME.z - 4.0)]);
    fence.push([new THREE.BoxGeometry(0.1, 0.12, 2.4), '#FFFFFF', mat4(HOME.x + 6.2, 0.75, HOME.z + 4.0)]);
    scene.add(vcMesh(fence));
    boxCol(HOME.x + 6.2, HOME.z - 4.0, 0.4, 2.6, 0, 'About garden fence');
    boxCol(HOME.x + 6.2, HOME.z + 4.0, 0.4, 2.6, 0, 'About garden fence');
    label('About me', HOME.x, 11.5, HOME.z, { dot: '#C4532F' });
    zones.push({ id: 'about', kind: 'about', title: 'About me', sub: data.profile.role, x: HOME.x + 9.5, z: HOME.z, r: 6.5, spawn: { x: HOME.x + 13, z: HOME.z, h: -Math.PI / 2 } });
    minimap.pois.push({ x: HOME.x, z: HOME.z, color: '#C4532F', r: 3.6, id: 'about' });
  }

  // ── Contact (post office) ─────────────────────────────────────────────────
  {
    const rot = headingTo(CONTACT.x, CONTACT.z, 0, 0);
    const parts = lebHouse({ w: 7, d: 6, floors: 1, wall: '#F2E6CF', roof: '#2F5D8A' });
    place(vcMesh(parts), CONTACT.x, CONTACT.z, rot);
    boxCol(CONTACT.x, CONTACT.z, 7.4, 6.4, rot, 'Contact house');
    block(CONTACT.x, CONTACT.z, 8);
    // giant mailbox out front
    const fx = Math.sin(rot), fz = Math.cos(rot);
    const rx = Math.cos(rot), rz = -Math.sin(rot);
    const mx = CONTACT.x + fx * 5.4 + rx * 3.4, mz = CONTACT.z + fz * 5.4 + rz * 3.4;
    const mb = [
      [new THREE.BoxGeometry(0.3, 1.6, 0.3), '#4A4A4F', mat4(0, 0.8, 0)],
      [new THREE.BoxGeometry(1.5, 1.0, 2.2), '#D43C2C', mat4(0, 2.0, 0)],
      [new THREE.CylinderGeometry(0.75, 0.75, 2.2, 10, 1, false, -Math.PI / 2, Math.PI), '#D43C2C', mat4(0, 2.5, 0, -Math.PI / 2, 0, 0)],
      [new THREE.BoxGeometry(0.06, 0.8, 0.5), '#FFC83D', mat4(0.78, 3.0, -0.6)],
      [new THREE.BoxGeometry(0.4, 0.06, 0.06), '#FFFFFF', mat4(0, 2.25, 1.11)],
    ];
    place(vcMesh(mb), mx, mz, rot);
    boxCol(mx, mz, 1.5, 2.2, rot, 'mailbox');
    block(mx, mz, 2);
    label('Contact', CONTACT.x, 9, CONTACT.z, { dot: '#2F5D8A' });
    zones.push({ id: 'contact', kind: 'contact', title: 'Say hello', sub: 'Contact', x: CONTACT.x + fx * 8, z: CONTACT.z + fz * 8, r: 6.5, spawn: { x: CONTACT.x + fx * 12, z: CONTACT.z + fz * 12, h: rot + Math.PI } });
    minimap.pois.push({ x: CONTACT.x, z: CONTACT.z, color: '#2F5D8A', r: 3.4, id: 'contact' });
  }

  // ── signpost on the square ────────────────────────────────────────────────
  {
    const sx = 4.8, sz = -8.4;
    const g = new THREE.Group();
    g.add(vcMesh([[new THREE.CylinderGeometry(0.16, 0.2, 5.6, 6), WOOD, mat4(0, 2.8, 0)], [new THREE.ConeGeometry(0.28, 0.4, 6), '#C4532F', mat4(0, 5.8, 0)]]));
    const targets = [
      ['Career road', 0, -30, '#55575E'],
      ['Personal projects', 30, 0, '#7C1428'],
      ['Skills', SKILLS_C.x, SKILLS_C.z, '#3F7CAC'],
      ['About me', HOME.x, HOME.z, '#C4532F'],
      ['Contact', CONTACT.x, CONTACT.z, '#2F5D8A'],
    ];
    targets.forEach(([name, tx, tz, color], k) => {
      const dx = tx - sx, dz = tz - sz, l = Math.hypot(dx, dz);
      const ux = dx / l, uz = dz / l;
      const arm = new THREE.Group();
      const wood = mat('#F3E7CF');
      const b = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.62, 0.12), [wood, wood, wood, wood, new THREE.MeshBasicMaterial({ map: arrowTex(name, color, true) }), new THREE.MeshBasicMaterial({ map: arrowTex(name, color, false) })]);
      b.position.x = 1.75;
      b.castShadow = true;
      arm.add(b);
      arm.position.y = 2.2 + k * 0.72;
      arm.rotation.y = Math.atan2(-uz, ux);
      g.add(arm);
    });
    place(g, sx, sz, 0);
    circleCol(sx, sz, 0.35, 'signpost');
  }

  zones.push({ id: 'welcome', kind: 'welcome', title: 'Village square', sub: 'Start here', x: 0, z: 0, r: 12, spawn: { x: 0, z: -9, h: Math.PI } });

  // ── village houses ────────────────────────────────────────────────────────
  {
    const palettes = [['#EADCC0', '#C4532F'], ['#F0E6D2', '#B8472A'], ['#E3D2B2', '#C85A35'], ['#F3EBDD', '#A9432B'], ['#E9D8BC', '#D0623C']];
    let placed = 0;
    for (let tries = 0; tries < 900 && placed < 20; tries++) {
      const a = R() * Math.PI * 2, r = 20 + R() * 70;
      const x = Math.cos(a) * r + 10, z = Math.sin(a) * r - 5;
      if (!isFree(x, z, 6.5)) continue;
      if (Math.hypot(x - CENTER.x, z - CENTER.z) > BOUNDS - 12) continue;
      // face the nearest road
      let best = null, bd = Infinity;
      for (const s of roadSamples) { const d = (s.x - x) ** 2 + (s.z - z) ** 2; if (d < bd) { bd = d; best = s; } }
      const rot = best ? headingTo(x, z, best.x, best.z) : R() * Math.PI * 2;
      const [wall, roof] = palettes[Math.floor(R() * palettes.length)];
      const w = 5.5 + R() * 2.5, d = 5 + R() * 1.6, floors = R() < 0.35 ? 2 : 1;
      place(vcMesh(lebHouse({ w, d, floors, wall, roof, balcony: floors > 1 && R() < 0.6 })), x, z, rot);
      boxCol(x, z, w + 0.4, d + 0.4, rot, 'village house');
      block(x, z, Math.max(w, d) * 0.75 + 1.5);
      minimap.pois.push({ x, z, color: '#D8C8AA', r: 1.6, house: true });
      placed++;
    }
  }

  // ── dry-stone wall round the valley ───────────────────────────────────────
  {
    const parts = [];
    const RW = BOUNDS + 1.4;
    const n = Math.ceil((Math.PI * 2 * RW) / 2.4);
    const len = (Math.PI * 2 * RW) / n + 0.08;
    const unit = new THREE.BoxGeometry(1, 1, 1);
    const stones = ['#CDBFA4', '#BCAE93', '#D9CDB4', '#C4B69B'];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const x = CENTER.x + Math.cos(a) * RW, z = CENTER.z + Math.sin(a) * RW;
      const h = 0.8 + R() * 0.22, ry = -a - Math.PI / 2;
      parts.push([unit, stones[Math.floor(R() * stones.length)], mat4(x, h / 2, z, 0, ry, 0, len, h, 0.9)]);
      parts.push([unit, '#E2D7C1', mat4(x, h + 0.08, z, 0, ry, 0, len * 0.97, 0.16, 1.06)]);
    }
    scene.add(vcMesh(parts));
  }

  // ── trees, rocks, flowers ─────────────────────────────────────────────────
  {
    const types = [
      { geo: cedarGeo(), n: 0, max: 520, col: 0.5, name: 'cedar' },
      { geo: cypressGeo(), n: 0, max: 260, col: 0.7, name: 'cypress' },
      { geo: oliveGeo(), n: 0, max: 260, col: 0.38, name: 'olive tree' },
      { geo: roundTreeGeo(), n: 0, max: 220, col: 0.38, name: 'round tree' },
    ];
    const rocks = { geo: rockGeo(), max: 140 };
    const bushes = { geo: bushGeo(), max: 260 };
    const inst = types.map((t) => new THREE.InstancedMesh(t.geo, vcMat, t.max));
    const rockMesh = new THREE.InstancedMesh(rocks.geo, vcMat, rocks.max);
    const bushMesh = new THREE.InstancedMesh(bushes.geo, vcMat, bushes.max);
    const counts = [0, 0, 0, 0];
    let rc = 0, bc = 0;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3(), pv = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    const put = (mesh, idx, x, z, s, y = 0) => {
      q.setFromAxisAngle(up, R() * Math.PI * 2);
      sv.set(s, s * (0.85 + R() * 0.3), s);
      pv.set(x, y, z);
      m.compose(pv, q, sv);
      mesh.setMatrixAt(idx, m);
    };
    const pick = (x, z) => {
      const n = noise2(x * 0.02 + 11, z * 0.02 - 7);
      if (n < 0.3) return 2;              // olive groves
      if (n < 0.55) return 0;             // cedars
      if (n < 0.75) return 3;
      return 1;                            // cypress
    };
    // inside the valley: sparse, collidable
    for (let tries = 0; tries < 5000; tries++) {
      const a = R() * Math.PI * 2, r = Math.sqrt(R()) * (BOUNDS - 4);
      const x = CENTER.x + Math.cos(a) * r, z = CENTER.z + Math.sin(a) * r;
      const k = pick(x, z);
      if (counts[k] >= types[k].max * 0.5) continue;
      if (!isFree(x, z, 3.2)) continue;
      if (noise2(x * 0.03, z * 0.03) < 0.42) continue;   // clumps and clearings
      const s = 0.8 + R() * 0.55;
      put(inst[k], counts[k]++, x, z, s);
      circleCol(x, z, types[k].col * s, types[k].name);
      block(x, z, 2.2 * s);
    }
    // hills beyond: a forest that frames the valley
    for (let tries = 0; tries < 6000; tries++) {
      const a = R() * Math.PI * 2, r = BOUNDS + 8 + R() * 190;
      const x = CENTER.x + Math.cos(a) * r, z = CENTER.z + Math.sin(a) * r;
      const h = heightAt(x, z);
      if (h > 46) continue;
      const k = pick(x, z);
      if (counts[k] >= types[k].max) continue;
      if (noise2(x * 0.025, z * 0.025) < 0.3) continue;
      put(inst[k], counts[k]++, x, z, 1 + R() * 0.8, h - 0.4);
    }
    for (let tries = 0; tries < 2000 && rc < rocks.max; tries++) {
      const a = R() * Math.PI * 2, r = Math.sqrt(R()) * 300;
      const x = CENTER.x + Math.cos(a) * r, z = CENTER.z + Math.sin(a) * r;
      if (r > BOUNDS - 4 && r < BOUNDS + 6) continue;
      const inside = r < BOUNDS;
      if (inside && !isFree(x, z, 2.5)) continue;
      const s = inside ? 0.3 + R() * 0.35 : 1 + R() * 2.5;
      put(rockMesh, rc++, x, z, s, heightAt(x, z) - 0.2 * s);
    }
    for (let tries = 0; tries < 3000 && bc < bushes.max; tries++) {
      const a = R() * Math.PI * 2, r = Math.sqrt(R()) * (BOUNDS - 3);
      const x = CENTER.x + Math.cos(a) * r, z = CENTER.z + Math.sin(a) * r;
      if (!isFree(x, z, 1.6)) continue;
      put(bushMesh, bc++, x, z, 0.6 + R() * 0.6);
    }
    inst.forEach((im, k) => { im.count = counts[k]; im.castShadow = true; im.receiveShadow = true; im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); scene.add(im); });
    rockMesh.count = rc; rockMesh.castShadow = rockMesh.receiveShadow = true; rockMesh.computeBoundingSphere(); scene.add(rockMesh);
    bushMesh.count = bc; bushMesh.castShadow = true; bushMesh.receiveShadow = true; bushMesh.computeBoundingSphere(); scene.add(bushMesh);

    // flowers: little dots of colour by the lanes
    const flGeo = new THREE.OctahedronGeometry(0.13, 0);
    flGeo.scale(1, 0.55, 1);
    const fl = new THREE.InstancedMesh(flGeo, new THREE.MeshLambertMaterial(), 700);
    const fc = ['#F2D04B', '#FFFFFF', '#E8566B', '#B48FE0', '#F59A3E'].map((c) => new THREE.Color(c));
    let n = 0;
    for (let tries = 0; tries < 9000 && n < 700; tries++) {
      const a = R() * Math.PI * 2, r = Math.sqrt(R()) * 120;
      const x = Math.cos(a) * r + 20, z = Math.sin(a) * r - 15;
      if (!isFree(x, z, 0.6)) continue;
      if (noise2(x * 0.08 + 3, z * 0.08) < 0.62) continue;
      put(fl, n, x, z, 0.8 + R() * 0.6, 0.12);
      fl.setColorAt(n, fc[Math.floor(R() * fc.length)]);
      n++;
    }
    fl.count = n;
    fl.instanceColor.needsUpdate = true;
    fl.computeBoundingSphere();
    scene.add(fl);
  }

  // ── clouds ─────────────────────────────────────────────────────────────────
  {
    const cm = new THREE.MeshLambertMaterial({ color: '#FFFFFF', emissive: '#FFFFFF', emissiveIntensity: 0.45, flatShading: true });
    for (let i = 0; i < 16; i++) {
      const parts = [];
      const k = 3 + Math.floor(R() * 4);
      for (let j = 0; j < k; j++) {
        const s = 4 + R() * 5;
        parts.push([new THREE.IcosahedronGeometry(1, 0), '#FFFFFF', mat4(j * 5 - k * 2.5 + R() * 2, R() * 2, R() * 4 - 2, R(), R(), R(), s * 1.3, s * 0.8, s)]);
      }
      const mesh = new THREE.Mesh(merge(parts), cm);
      mesh.position.set(CENTER.x + (R() - 0.5) * 700, 55 + R() * 35, CENTER.z + (R() - 0.5) * 700);
      mesh.userData.v = 1.5 + R() * 2;
      scene.add(mesh);
      clouds.push(mesh);
    }
  }

  // ── runtime helpers ───────────────────────────────────────────────────────
  // On the career road the card follows your position: each stop's card opens just before its sign
  // and stays until the next one, so the story reads continuously in either direction.
  const findZone = (x, z, rp = roadProgress(x, z)) => {
    if (rp.dist < ROAD_W / 2 + 7) {
      let pick = null;
      for (const m of milestones) if (rp.u >= m.u - 17 / roadLen) pick = m;
      if (pick) return zones.find((zn) => zn.id === `m${pick.i}`);
    }
    let best = null, bs = Infinity;
    for (const zn of zones) {
      const d = Math.hypot(x - zn.x, z - zn.z);
      if (d < zn.r) { const s = d / zn.r; if (s < bs) { bs = s; best = zn; } }
    }
    return best;
  };

  const roadProgress = (x, z) => {
    let best = roadSamplesFine[0], bd = Infinity;
    for (const s of roadSamplesFine) { const d = (s.x - x) ** 2 + (s.z - z) ** 2; if (d < bd) { bd = d; best = s; } }
    const f = clamp((best.u - U0) / (U1 - U0), 0, 1);
    return { dist: Math.sqrt(bd), u: best.u, f };
  };

  const update = (time, dt, car, active) => {
    sky.position.copy(car.camera.position);
    const events = [];
    for (const l of skillLabels) l.s.visible = active && Math.hypot(car.pos.x - l.x, car.pos.z - l.z) < 11;
    for (const s of bobbers) s.position.y = s.userData.baseY + Math.sin(time * 1.6 + s.userData.phase) * 0.25;
    for (const c of clouds) {
      c.position.x += c.userData.v * dt;
      if (c.position.x > CENTER.x + 380) c.position.x -= 760;
    }
    for (const m of milestones) {
      if (!m.revealed && active) {
        const d = Math.min(Math.hypot(car.pos.x - m.x, car.pos.z - m.z), Math.hypot(car.pos.x - m.lx, car.pos.z - m.lz));
        if (d < 55) { m.revealed = true; events.push(m); }
      }
      if (m.revealed && m.t < 1) {
        m.t = Math.min(1, m.t + dt / 1.1);
        const e = easeOutBack(m.t);
        m.landmark.position.y = -(m.height + 2) * (1 - e);
        const e2 = easeOutBack(clamp(m.t * 1.4 - 0.2, 0, 1));
        m.sign.position.y = -7 * (1 - e2);
      }
    }
    return events;
  };

  const revealAll = () => { for (const m of milestones) { if (!m.revealed) m.revealed = true; } };

  return { colliders, zones, milestones, minimap, findZone, roadProgress, update, revealAll, road, roadLen };
}

// ─────────────────────────────────────────────────────────────────────────────
//  Models
// ─────────────────────────────────────────────────────────────────────────────

function lebHouse({ w = 6.5, d = 5.5, floors = 1, wall = '#EADCC0', roof = '#C4532F', glass = '#34475A', trim = '#FBF6EC', door = '#6D4C35', balcony = false }) {
  const fh = 3.3, h = floors * fh;
  const parts = [];
  parts.push([new THREE.BoxGeometry(w, h, d), wall, mat4(0, h / 2, 0)]);
  parts.push([new THREE.BoxGeometry(w + 0.3, 0.45, d + 0.3), shade(wall, -0.14), mat4(0, 0.22, 0)]);
  if (floors > 1) parts.push([new THREE.BoxGeometry(w + 0.16, 0.2, d + 0.16), trim, mat4(0, fh, 0)]);
  parts.push([new THREE.BoxGeometry(w + 0.7, 0.22, d + 0.7), trim, mat4(0, h + 0.11, 0)]);
  const rh = Math.min(w, d) * 0.42;
  const cone = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1);
  cone.rotateY(Math.PI / 4);
  parts.push([cone, roof, mat4(0, h + 0.22 + rh / 2, 0, 0, 0, 0, w + 0.9, rh, d + 0.9)]);

  // the triple arch, a signature of old Lebanese houses
  const aw = 0.62, ah = 1.85, ay = (floors - 1) * fh + 0.75;
  const frame = new THREE.ShapeGeometry(archShape(aw + 0.26, ah + 0.15), 8);
  const pane = new THREE.ShapeGeometry(archShape(aw, ah), 8);
  const ax = floors > 1 ? 0 : -w * 0.17;
  for (let k = -1; k <= 1; k++) {
    parts.push([frame, trim, mat4(ax + k * 0.88, ay - 0.08, d / 2 + 0.01)]);
    parts.push([pane, glass, mat4(ax + k * 0.88, ay, d / 2 + 0.02)]);
  }
  const dx = floors > 1 ? 0 : w * 0.3;
  parts.push([new THREE.BoxGeometry(1.15, 2.15, 0.14), door, mat4(dx, 0.45 + 1.07, d / 2 + 0.04)]);
  parts.push([new THREE.BoxGeometry(1.45, 0.16, 0.3), trim, mat4(dx, 2.7, d / 2 + 0.1)]);
  if (floors > 1) {
    const win = new THREE.ShapeGeometry(archShape(0.7, 1.3), 6);
    for (const sx of [-1, 1]) parts.push([win, glass, mat4(sx * w * 0.3, 0.95, d / 2 + 0.02)]);
  }
  const sw = new THREE.ShapeGeometry(archShape(0.6, 1.3), 6);
  for (let f = 0; f < floors; f++) {
    for (const s of [-1, 1]) parts.push([sw, glass, mat4(s * (w / 2 + 0.02), f * fh + 1.0, 0, 0, s * Math.PI / 2, 0)]);
  }
  if (balcony) {
    parts.push([new THREE.BoxGeometry(w * 0.6, 0.16, 1.1), trim, mat4(0, fh + 0.05, d / 2 + 0.55)]);
    parts.push([new THREE.BoxGeometry(w * 0.6, 0.08, 0.08), '#3B3B40', mat4(0, fh + 1.0, d / 2 + 1.06)]);
    for (let k = 0; k <= 8; k++) parts.push([new THREE.BoxGeometry(0.05, 0.9, 0.05), '#3B3B40', mat4(-w * 0.3 + (k / 8) * w * 0.6, fh + 0.55, d / 2 + 1.06)]);
  }
  return parts;
}

const winCache = new Map();
function windowTex(wall) {
  if (!winCache.has(wall)) {
    const [c, ctx] = makeCanvas(128, 128);
    ctx.fillStyle = wall; ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = shade(wall, -0.1); ctx.fillRect(20, 18, 88, 92);
    const g = ctx.createLinearGradient(24, 22, 104, 106);
    g.addColorStop(0, '#B9D7EA'); g.addColorStop(0.5, '#8DB6D2'); g.addColorStop(1, '#6E98B8');
    ctx.fillStyle = g; ctx.fillRect(24, 22, 80, 84);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.moveTo(30, 100); ctx.lineTo(60, 28); ctx.lineTo(72, 28); ctx.lineTo(42, 100); ctx.fill();
    ctx.fillStyle = shade(wall, -0.1); ctx.fillRect(62, 22, 4, 84);
    const t = texFrom(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    winCache.set(wall, t);
  }
  return winCache.get(wall);
}

function office({ w, d, h, wall, accent }) {
  const g = new THREE.Group();
  const lobby = 2.6;
  const bodyH = h - lobby;
  const tex = windowTex(wall);
  const front = tex.clone(); front.repeat.set(Math.max(2, Math.round(w / 2.3)), Math.max(1, Math.round(bodyH / 2.8))); front.needsUpdate = true;
  const side = tex.clone(); side.repeat.set(Math.max(2, Math.round(d / 2.3)), Math.max(1, Math.round(bodyH / 2.8))); side.needsUpdate = true;
  const fm = new THREE.MeshLambertMaterial({ map: front }), sm = new THREE.MeshLambertMaterial({ map: side }), top = mat(shade(wall, -0.12));
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, bodyH, d), [sm, sm, top, top, fm, fm]);
  body.position.y = lobby + bodyH / 2;
  body.castShadow = body.receiveShadow = true;
  g.add(body);
  const parts = [
    [new THREE.BoxGeometry(w - 0.4, lobby, d - 0.4), '#2F3C4A', mat4(0, lobby / 2, 0)],
    [new THREE.BoxGeometry(w + 0.2, 0.35, d + 0.2), accent, mat4(0, lobby, 0)],
    [new THREE.BoxGeometry(w + 0.4, 0.7, d + 0.4), accent, mat4(0, h + 0.35, 0)],
    [new THREE.BoxGeometry(4, 0.25, 1.8), accent, mat4(0, lobby + 0.05, d / 2 + 0.9)],
    [new THREE.BoxGeometry(1.8, 2.1, 0.1), '#9CC2DA', mat4(0, 1.05, d / 2 - 0.15)],
    // rooftop water tank, as on every Beirut roof
    [new THREE.CylinderGeometry(0.75, 0.75, 1.3, 10), '#F4F4F2', mat4(w / 2 - 1.6, h + 1.5, -d / 2 + 1.6)],
    [new THREE.BoxGeometry(1.7, 0.5, 1.7), '#6B6B70', mat4(w / 2 - 1.6, h + 0.95, -d / 2 + 1.6)],
    [new THREE.BoxGeometry(1.4, 0.9, 1.0), '#C9CCCF', mat4(-w / 2 + 1.5, h + 1.1, 0)],
  ];
  g.add(vcMesh(parts));
  return g;
}

function hall({ accent }) {
  const w = 12, d = 8, h = 5.2;
  const wall = '#F4ECDB', col = '#FFFFFF';
  const parts = [
    [new THREE.BoxGeometry(w + 1.8, 0.4, d + 2.6), shade(STONE, -0.05), mat4(0, 0.2, 0.4)],
    [new THREE.BoxGeometry(w + 1.0, 0.4, d + 1.8), STONE, mat4(0, 0.6, 0.4)],
    [new THREE.BoxGeometry(w - 1, h, d - 1.6), wall, mat4(0, 0.8 + h / 2, -0.8)],
    [new THREE.BoxGeometry(w + 0.6, 0.7, d + 1.2), col, mat4(0, 0.8 + h + 0.35, 0.2)],
    [new THREE.BoxGeometry(1.8, 3, 0.12), '#5A3E2B', mat4(0, 0.8 + 1.5, d / 2 - 1.55)],
  ];
  for (let k = 0; k < 6; k++) {
    const x = -w / 2 + 0.7 + k * ((w - 1.4) / 5);
    parts.push([new THREE.CylinderGeometry(0.34, 0.38, h, 10), col, mat4(x, 0.8 + h / 2, d / 2 + 0.2)]);
  }
  const tri = new THREE.Shape();
  tri.moveTo(-(w + 0.6) / 2, 0); tri.lineTo((w + 0.6) / 2, 0); tri.lineTo(0, 2.2); tri.lineTo(-(w + 0.6) / 2, 0);
  const ped = new THREE.ExtrudeGeometry(tri, { depth: d + 1.2, bevelEnabled: false });
  ped.translate(0, 0, -(d + 1.2) / 2);
  parts.push([ped, accent, mat4(0, 0.8 + h + 0.7, 0.2)]);
  // a mortarboard on the gable
  parts.push([new THREE.BoxGeometry(1.6, 0.12, 1.6), '#1F2A36', mat4(0, 0.8 + h + 3.2, d / 2 - 0.3, 0, Math.PI / 4, 0)]);
  parts.push([new THREE.CylinderGeometry(0.45, 0.55, 0.45, 8), '#1F2A36', mat4(0, 0.8 + h + 2.95, d / 2 - 0.3)]);
  const g = new THREE.Group();
  g.add(vcMesh(parts));
  return g;
}

// A medal on a stone plinth, with a little cloud above it.
function badge({ accent }) {
  const star = new THREE.Shape();
  for (let k = 0; k < 10; k++) {
    const r = k % 2 ? 0.32 : 0.75, a = Math.PI / 2 + (k * Math.PI) / 5;
    if (k) star.lineTo(Math.cos(a) * r, Math.sin(a) * r); else star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const parts = [
    [new THREE.BoxGeometry(3.6, 0.5, 3.6), shade(STONE, -0.06), mat4(0, 0.25, 0)],
    [new THREE.BoxGeometry(2.8, 1.6, 2.8), STONE, mat4(0, 1.3, 0)],
    [new THREE.BoxGeometry(3.1, 0.25, 3.1), '#E2D7C1', mat4(0, 2.2, 0)],
    [new THREE.BoxGeometry(0.7, 1.7, 0.12), '#2F5D8A', mat4(-0.5, 3.1, -0.1, 0, 0, 0.32)],
    [new THREE.BoxGeometry(0.7, 1.7, 0.12), '#2F5D8A', mat4(0.5, 3.1, -0.1, 0, 0, -0.32)],
    [new THREE.CylinderGeometry(1.55, 1.55, 0.4, 24), accent, mat4(0, 4.5, 0, Math.PI / 2, 0, 0)],
    [new THREE.CylinderGeometry(1.15, 1.15, 0.46, 24), shade(accent, 0.12), mat4(0, 4.5, 0, Math.PI / 2, 0, 0)],
    [new THREE.ExtrudeGeometry(star, { depth: 0.08, bevelEnabled: false }), '#FFFFFF', mat4(0, 4.5, 0.23)],
    [new THREE.IcosahedronGeometry(0.85, 0), '#FFFFFF', mat4(-0.75, 6.75, 0)],
    [new THREE.IcosahedronGeometry(1.05, 0), '#FFFFFF', mat4(0.15, 7.05, 0)],
    [new THREE.IcosahedronGeometry(0.75, 0), '#FFFFFF', mat4(0.95, 6.7, 0)],
  ];
  const g = new THREE.Group();
  g.add(vcMesh(parts));
  return g;
}

function origin(screenTex) {
  const g = new THREE.Group();
  const S = 1.7;
  const parts = [
    [new THREE.BoxGeometry(2.4, 0.12, 1.2), '#9A6B45', mat4(0, 0.9, 0)],
    [new THREE.BoxGeometry(0.1, 0.9, 0.1), '#6B4A33', mat4(-1.1, 0.45, -0.5)],
    [new THREE.BoxGeometry(0.1, 0.9, 0.1), '#6B4A33', mat4(1.1, 0.45, -0.5)],
    [new THREE.BoxGeometry(0.1, 0.9, 0.1), '#6B4A33', mat4(-1.1, 0.45, 0.5)],
    [new THREE.BoxGeometry(0.1, 0.9, 0.1), '#6B4A33', mat4(1.1, 0.45, 0.5)],
    [new THREE.BoxGeometry(1.0, 0.85, 0.9), '#E6DFCC', mat4(0, 1.4, -0.15)],
    [new THREE.BoxGeometry(0.7, 0.5, 0.5), '#D9D1BC', mat4(0, 1.35, -0.75)],
    [new THREE.BoxGeometry(0.9, 0.05, 0.32), '#D9D1BC', mat4(0, 0.99, 0.38)],
    [new THREE.BoxGeometry(0.75, 0.08, 0.7), '#C4532F', mat4(0, 0.55, 1.2)],
    [new THREE.BoxGeometry(0.75, 0.7, 0.08), '#C4532F', mat4(0, 0.9, 1.55)],
    [new THREE.BoxGeometry(2.8, 0.04, 2.6), '#B24A3A', mat4(0, 0.03, 0.3)],
  ];
  const model = vcMesh(parts);
  model.scale.setScalar(S);
  g.add(model);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.6), new THREE.MeshBasicMaterial({ map: screenTex }));
  screen.position.set(0, 1.42 * S, 0.31 * S);
  screen.scale.setScalar(S);
  g.add(screen);
  // a young cedar planted next to it
  const tree = new THREE.Mesh(cedarGeo(), vcMat);
  tree.position.set(3.4, 0, -0.6);
  tree.scale.setScalar(0.9);
  tree.castShadow = true;
  g.add(tree);
  return g;
}

function helloTex() {
  const [c, ctx] = makeCanvas(256, 200);
  ctx.fillStyle = '#0E2418'; ctx.fillRect(0, 0, 256, 200);
  ctx.fillStyle = '#7CF29A'; ctx.font = `700 30px ui-monospace, Menlo, Consolas, monospace`; ctx.textBaseline = 'top';
  ctx.fillText('> Hello,', 18, 40);
  ctx.fillText('  World!', 18, 82);
  ctx.fillRect(18, 128, 18, 30);
  return texFrom(c);
}

function shop(p, img) {
  const g = new THREE.Group();
  const W = 10, D = 7, H = 5.4;
  const { wall, accent, trim } = p.colors;
  const parts = [
    [new THREE.BoxGeometry(W, H, D), wall, mat4(0, H / 2, 0)],
    [new THREE.BoxGeometry(W + 0.4, 0.5, D + 0.4), shade(wall, -0.18), mat4(0, 0.25, 0)],
    [new THREE.BoxGeometry(W + 0.5, 0.6, D + 0.5), accent, mat4(0, H + 0.3, 0)],
    [new THREE.BoxGeometry(4.2, 2.4, 0.2), '#2D3C4C', mat4(-2.2, 1.95, D / 2 + 0.02)],
    [new THREE.BoxGeometry(4.5, 0.22, 0.3), trim, mat4(-2.2, 3.2, D / 2 + 0.06)],
    [new THREE.BoxGeometry(1.5, 2.6, 0.2), shade(wall, -0.3), mat4(2.7, 1.3 + 0.25, D / 2 + 0.02)],
    [new THREE.BoxGeometry(0.12, 0.12, 0.12), '#FFC83D', mat4(3.25, 1.5, D / 2 + 0.14)],
  ];
  // striped awning
  const n = 9, aw = (W - 0.8) / n;
  for (let k = 0; k < n; k++) parts.push([new THREE.BoxGeometry(aw, 0.12, 1.9), k % 2 ? trim : accent, mat4(-W / 2 + 0.4 + aw / 2 + k * aw, 3.75, D / 2 + 0.85, 0.32, 0, 0)]);
  // rooftop billboard legs
  parts.push([new THREE.BoxGeometry(0.2, 1.6, 0.2), '#3B3B40', mat4(-1.2, H + 1.2, -0.5)]);
  parts.push([new THREE.BoxGeometry(0.2, 1.6, 0.2), '#3B3B40', mat4(1.2, H + 1.2, -0.5)]);
  parts.push([new THREE.BoxGeometry(3.9, 3.9, 0.25), accent, mat4(0, H + 3.6, -0.5)]);
  g.add(vcMesh(parts));

  // name over the awning, set in the game's own typeface
  const [c, ctx] = makeCanvas(1024, 192);
  ctx.fillStyle = p.colors.signBg; rr(ctx, 0, 0, 1024, 192, 24); ctx.fill();
  ctx.fillStyle = p.colors.signText; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const fam = `"${p.font}", ${DISPLAY}`;
  fitFont(ctx, p.name.toUpperCase(), 400, 112, fam, 940);
  ctx.fillText(p.name.toUpperCase(), 512, 102);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 1.575), new THREE.MeshBasicMaterial({ map: texFrom(c) }));
  sign.position.set(0, 4.65, D / 2 + 0.05);
  g.add(sign);

  const icon = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 3.5), new THREE.MeshBasicMaterial({ map: iconTex(p, img), transparent: true }));
  icon.position.set(0, H + 3.6, -0.36);
  g.add(icon);
  return g;
}

export function iconTex(p, img) {
  const [c, ctx] = makeCanvas(512, 512);
  rr(ctx, 0, 0, 512, 512, 114);
  ctx.save();
  ctx.clip();
  if (img) ctx.drawImage(img, 0, 0, 512, 512);
  else {
    ctx.fillStyle = p.colors.signBg; ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (let k = 0; k < 18; k++) { ctx.beginPath(); ctx.moveTo(256, 256); ctx.arc(256, 256, 400, (k / 18) * Math.PI * 2, ((k + 0.5) / 18) * Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = p.colors.signText; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `400 210px ${DISPLAY}`;
    ctx.fillText('3D', 256, 270);
  }
  ctx.restore();
  return texFrom(c);
}

function signBoard(tex) {
  const g = new THREE.Group();
  const w = 6.4, h = 4, postH = 1.8;
  const wood = mat(WOOD);
  for (const sx of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.34, postH + h, 0.34), wood);
    m.position.set(sx * (w / 2 - 0.55), (postH + h) / 2, -0.2);
    m.castShadow = true;
    g.add(m);
  }
  const board = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.22), [wood, wood, wood, wood, new THREE.MeshBasicMaterial({ map: tex }), wood]);
  board.position.y = postH + h / 2;
  board.castShadow = true;
  g.add(board);
  return g;
}

function milestoneTex(item, i, n, accent) {
  const [c, ctx] = makeCanvas(1024, 640);
  ctx.fillStyle = PAPER; rr(ctx, 0, 0, 1024, 640, 30); ctx.fill();
  ctx.fillStyle = accent; rr(ctx, 0, 0, 1024, 116, 30); ctx.fill(); ctx.fillRect(0, 60, 1024, 56);
  const kind = { work: 'EXPERIENCE', teaching: 'TEACHING', certification: 'CERTIFICATION', education: 'EDUCATION' }[item.type] || 'THE BEGINNING';
  ctx.fillStyle = '#FFFFFF'; ctx.font = `700 44px ${FONT}`; ctx.textBaseline = 'middle';
  ctx.textAlign = 'left'; ctx.fillText(kind, 52, 60);
  ctx.textAlign = 'left'; ctx.fillStyle = INK;
  const years = yearsOf(item);
  fitFont(ctx, years, 400, 100, DISPLAY, 920);
  ctx.fillText(years, 50, 206);
  ctx.font = `700 58px ${FONT}`;
  const lines = wrapText(ctx, item.title, 920, 2);
  lines.forEach((l, k) => ctx.fillText(l, 52, 320 + k * 68));
  ctx.fillStyle = MUTED; ctx.font = `500 44px ${FONT}`;
  const sub = item.org;
  fitFont(ctx, sub, 500, 44, FONT, 920);
  ctx.fillText(sub, 52, 320 + lines.length * 68 + 46);
  return texFrom(c);
}

function arrowTex(text, color, pointRight) {
  const [c, ctx] = makeCanvas(512, 96);
  ctx.fillStyle = '#F3E7CF'; ctx.fillRect(0, 0, 512, 96);
  ctx.fillStyle = color;
  if (pointRight) ctx.fillRect(470, 0, 42, 96); else ctx.fillRect(0, 0, 42, 96);
  ctx.fillStyle = INK; ctx.textBaseline = 'middle';
  const label = pointRight ? `${text}  →` : `←  ${text}`;
  ctx.textAlign = pointRight ? 'right' : 'left';
  fitFont(ctx, label, 700, 50, FONT, 400);
  ctx.fillText(label, pointRight ? 452 : 60, 52);
  return texFrom(c);
}

function cedarGeo() {
  const p = [[new THREE.CylinderGeometry(0.22, 0.34, 2.4, 6), '#6B4A33', mat4(0, 1.2, 0)]];
  const tiers = [[2.7, 1.1, 2.2], [2.2, 1.0, 3.05], [1.6, 0.95, 3.85], [1.0, 0.95, 4.55], [0.5, 0.8, 5.1]];
  tiers.forEach(([r, h, y], i) => p.push([new THREE.ConeGeometry(r, h, 7), i % 2 ? '#2F6A3A' : '#3B7B45', mat4(0, y, 0, 0, i * 0.45, 0)]));
  return merge(p);
}
function cypressGeo() {
  return merge([
    [new THREE.CylinderGeometry(0.16, 0.22, 1.0, 5), '#6B4A33', mat4(0, 0.5, 0)],
    [new THREE.ConeGeometry(0.85, 5.6, 6), '#36643A', mat4(0, 3.6, 0)],
    [new THREE.ConeGeometry(0.95, 2.4, 6), '#3F7242', mat4(0, 1.9, 0, 0, 0.5, 0)],
  ]);
}
function oliveGeo() {
  return merge([
    [new THREE.CylinderGeometry(0.2, 0.32, 1.9, 5), '#7A6150', mat4(0, 0.95, 0, 0, 0, 0.12)],
    [new THREE.IcosahedronGeometry(1.15, 0), '#8FA36A', mat4(0.3, 2.3, 0, 0, 0, 0, 1.2, 0.8, 1.1)],
    [new THREE.IcosahedronGeometry(0.95, 0), '#9DB07A', mat4(-0.7, 2.05, 0.4, 0.4, 0, 0, 1.1, 0.8, 1.1)],
    [new THREE.IcosahedronGeometry(0.85, 0), '#869A60', mat4(0.1, 2.75, -0.5, 0, 0.6, 0, 1.1, 0.8, 1.0)],
  ]);
}
function roundTreeGeo() {
  return merge([
    [new THREE.CylinderGeometry(0.22, 0.3, 2.0, 6), '#6B4A33', mat4(0, 1.0, 0)],
    [new THREE.IcosahedronGeometry(1.7, 0), '#6FAE4F', mat4(0, 3.0, 0)],
    [new THREE.IcosahedronGeometry(1.1, 0), '#7DBA5A', mat4(0.8, 3.7, 0.3, 0.5, 0.2, 0)],
  ]);
}
function rockGeo() {
  return merge([
    [new THREE.DodecahedronGeometry(1, 0), '#A39A8C', mat4(0, 0.35, 0, 0, 0, 0, 1, 0.6, 0.85)],
    [new THREE.DodecahedronGeometry(0.55, 0), '#B3AA9C', mat4(0.8, 0.2, 0.3, 0.3, 0.4, 0, 1, 0.7, 1)],
  ]);
}
function bushGeo() {
  return merge([
    [new THREE.IcosahedronGeometry(0.8, 0), '#5F9C48', mat4(0, 0.45, 0, 0, 0, 0, 1, 0.75, 1)],
    [new THREE.IcosahedronGeometry(0.55, 0), '#6DAA52', mat4(0.6, 0.35, 0.2, 0, 0, 0, 1, 0.8, 1)],
  ]);
}
