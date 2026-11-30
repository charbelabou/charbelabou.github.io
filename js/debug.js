// Collider check: loaded only when the page is opened with ?colliders.
// Draws every collision shape, lets you flag the wrong ones, and copies a report to paste into a chat.
import * as THREE from 'three';
import { labelSprite } from './util.js';
import { CENTER, BOUNDS } from './world.js';

const WALL_R = BOUNDS + 0.92;           // where the car's body meets the valley wall
const STORE = 'village-collider-flags';

export function startColliderCheck({ scene, camera, canvas, car, world }) {
  document.body.classList.add('debug');
  world.revealAll();
  const cols = world.colliders;

  // ── outlines ──────────────────────────────────────────────────────────────
  const outline = (c, y, grow = 0) => {
    const pts = [];
    const seg = (ax, az, bx, bz) => pts.push(ax, y, az, bx, y, bz);
    if (c.t === 0) {
      const r = c.r + grow;
      for (let i = 0; i < 24; i++) {
        const a0 = (i / 24) * Math.PI * 2, a1 = ((i + 1) / 24) * Math.PI * 2;
        seg(c.x + Math.cos(a0) * r, c.z + Math.sin(a0) * r, c.x + Math.cos(a1) * r, c.z + Math.sin(a1) * r);
      }
    } else {
      const hw = c.hw + grow, hd = c.hd + grow;
      const w = (lx, lz) => [c.x + lx * c.c + lz * c.s, c.z - lx * c.s + lz * c.c];
      const k = [w(-hw, -hd), w(hw, -hd), w(hw, hd), w(-hw, hd)];
      for (let i = 0; i < 4; i++) seg(...k[i], ...k[(i + 1) % 4]);
    }
    return pts;
  };
  const lines = (pts, color) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, depthTest: false }));
    l.renderOrder = 10;
    return l;
  };
  const all = [];
  for (const c of cols) all.push(...outline(c, 0.3));
  for (let i = 0; i < 160; i++) {
    const a0 = (i / 160) * Math.PI * 2, a1 = ((i + 1) / 160) * Math.PI * 2;
    all.push(CENTER.x + Math.cos(a0) * WALL_R, 0.3, CENTER.z + Math.sin(a0) * WALL_R, CENTER.x + Math.cos(a1) * WALL_R, 0.3, CENTER.z + Math.sin(a1) * WALL_R);
  }
  scene.add(lines(all, '#FF2BB0'));
  car.group.add(car.debugShape());

  // ── flags ─────────────────────────────────────────────────────────────────
  let flags = [];
  try { flags = JSON.parse(localStorage.getItem(STORE) || '[]'); } catch { flags = []; }
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(flags)); } catch { /* private mode */ } };
  let marks = new THREE.Group();
  scene.add(marks);

  const where = (f) => (f.kind === 'collider' ? cols[f.idx] : f);
  const fmt = (n) => (Math.round(n * 10) / 10).toFixed(1);
  const degrees = (rad) => ((Math.round((rad * 180) / Math.PI) % 360) + 360) % 360;
  const shapeText = (c) => (c.t === 0 ? `circle r ${fmt(c.r)}` : `box ${fmt(c.hw * 2)} × ${fmt(c.hd * 2)}, turned ${degrees(c.rot || 0)}°`);
  const distTo = (c, x, z) => {
    const dx = x - c.x, dz = z - c.z;
    if (c.t === 0) return Math.max(0, Math.hypot(dx, dz) - c.r);
    const lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c;
    return Math.hypot(lx - Math.max(-c.hw, Math.min(c.hw, lx)), lz - Math.max(-c.hd, Math.min(c.hd, lz)));
  };
  const nearby = (x, z, within) => cols
    .map((c, idx) => ({ idx, d: distTo(c, x, z) }))
    .filter((o) => o.d < within)
    .sort((a, b) => a.d - b.d)
    .slice(0, 4);

  function redraw() {
    scene.remove(marks);
    marks.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
    marks = new THREE.Group();
    const pts = [];
    flags.forEach((f, i) => {
      const p = where(f);
      if (f.kind === 'collider') { pts.push(...outline(p, 0.32), ...outline(p, 0.32, 0.12)); }
      else {
        const s = 0.8;
        pts.push(p.x - s, 0.32, p.z - s, p.x + s, 0.32, p.z + s, p.x - s, 0.32, p.z + s, p.x + s, 0.32, p.z - s);
      }
      const tag = labelSprite(String(i + 1), { bg: '#FFD400', fg: '#2B211C', height: 1.5 });
      tag.position.set(p.x, 3, p.z);
      tag.material.depthTest = false;
      tag.renderOrder = 11;
      marks.add(tag);
    });
    if (pts.length) marks.add(lines(pts, '#FFD400'));
    scene.add(marks);
    renderList();
    save();
  }

  // ── panel ─────────────────────────────────────────────────────────────────
  const style = document.createElement('style');
  style.textContent = `
    .debug .card, .debug .road { display: none !important; }
    .dbg { position: fixed; z-index: 8; left: calc(12px + env(safe-area-inset-left, 0px)); top: calc(76px + env(safe-area-inset-top, 0px)); width: 330px;
      max-height: calc(100dvh - 260px); overflow: auto; padding: 14px 16px 16px; border-radius: 20px; background: #FFF8EC; color: #2B211C;
      box-shadow: 0 1px 2px rgba(43,33,28,.14), 0 16px 36px -16px rgba(43,33,28,.5); border-top: 6px solid #FF2BB0; font: 500 14px/1.45 "DM Sans", system-ui, sans-serif; display: grid; gap: 10px; }
    .dbg-head { display: flex; align-items: center; gap: 10px; }
    .dbg-head strong { font-size: 15px; }
    .dbg-pos { margin-left: auto; font-variant-numeric: tabular-nums; color: #74655A; font-size: 13px; }
    .dbg button { min-height: 38px; padding: 0 12px; border: 0; border-radius: 11px; background: #F4E9D5; font: 700 13px "DM Sans", system-ui, sans-serif; color: inherit; cursor: pointer; }
    .dbg button.primary { background: #2B211C; color: #FFF8EC; }
    .dbg button[aria-pressed="true"] { background: #FF2BB0; color: #fff; }
    .dbg-row { display: flex; flex-wrap: wrap; gap: 6px; }
    .dbg-help { color: #74655A; font-size: 13px; margin: 0; }
    .dbg-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
    .dbg-list li { display: grid; grid-template-columns: auto 1fr auto; gap: 10px; align-items: start; padding: 8px 10px; border-radius: 12px; background: #F4E9D5; }
    .dbg-n { display: grid; place-items: center; width: 24px; height: 24px; border-radius: 50%; background: #FFD400; font-weight: 700; font-size: 12px; }
    .dbg-list small { display: block; color: #74655A; font-size: 12px; }
    .dbg-list input { width: 100%; margin-top: 6px; padding: 6px 8px; border: 1px solid rgba(43,33,28,.18); border-radius: 8px; background: #FFF8EC; font: 500 13px "DM Sans", system-ui, sans-serif; }
    .dbg-list .x { min-height: 28px; width: 28px; padding: 0; border-radius: 50%; }
    .dbg textarea { width: 100%; min-height: 120px; border-radius: 10px; border: 1px solid rgba(43,33,28,.18); font: 12px/1.4 ui-monospace, Menlo, monospace; padding: 8px; }
    .dbg-toast { color: #2E7D32; font-weight: 700; font-size: 13px; min-height: 0; }
    .dbg-toast:empty { display: none; }
    .dbg.min .dbg-body { display: none; }
    .dbg-body { display: grid; gap: 10px; }
    @media (max-width: 720px) {
      .dbg { left: 12px; right: 12px; width: auto; top: calc(70px + env(safe-area-inset-top, 0px)); max-height: 46dvh; padding: 10px 12px 12px; gap: 8px; }
      .dbg button { min-height: 36px; padding: 0 10px; }
    }
  `;
  document.head.appendChild(style);
  const panel = document.createElement('section');
  panel.className = 'dbg';
  panel.setAttribute('aria-label', 'Collider check');
  panel.innerHTML = `
    <div class="dbg-head"><strong>Collider check</strong><span class="dbg-pos"></span></div>
    <div class="dbg-row">
      <button type="button" data-a="top" aria-pressed="false">Top view</button>
      <button type="button" data-a="out" aria-label="Zoom out">−</button>
      <button type="button" data-a="in" aria-label="Zoom in">+</button>
      <button type="button" data-a="spot">Flag car spot</button>
      <button type="button" class="primary" data-a="copy">Copy report</button>
      <button type="button" data-a="min" aria-expanded="true">List</button>
    </div>
    <span class="dbg-toast" role="status"></span>
    <div class="dbg-body">
      <p class="dbg-help">Click or tap a pink outline that shouldn't be there to flag it (tap again to unflag). If the car stops on nothing, press <b>Flag car spot</b>. Then <b>Copy report</b> and paste it in the chat.</p>
      <ol class="dbg-list"></ol>
      <div class="dbg-row"><button type="button" data-a="clear">Clear all</button></div>
      <textarea readonly hidden aria-label="Report"></textarea>
    </div>`;
  document.body.appendChild(panel);
  const $ = (s) => panel.querySelector(s);
  const narrow = () => innerWidth <= 720;
  const fold = (on) => {
    panel.classList.toggle('min', on);
    $('[data-a="min"]').setAttribute('aria-expanded', String(!on));
  };
  if (narrow()) fold(true);                       // phones: keep the scene visible

  function renderList() {
    $('.dbg-list').innerHTML = flags.map((f, i) => {
      const p = where(f);
      const title = f.kind === 'collider' ? p.name || 'unnamed collider' : f.kind === 'wall' ? 'valley wall' : 'car stopped here';
      const sub = f.kind === 'collider' ? `x ${fmt(p.x)} · z ${fmt(p.z)} · ${shapeText(p)}` : `x ${fmt(p.x)} · z ${fmt(p.z)}`;
      return `<li><span class="dbg-n">${i + 1}</span><div><strong>${title}</strong><small>${sub}</small><input data-i="${i}" placeholder="What's wrong? (optional)" value="${(f.note || '').replace(/"/g, '&quot;')}"></div><button type="button" class="x" data-rm="${i}" aria-label="Remove flag ${i + 1}">×</button></li>`;
    }).join('');
    $('[data-a="copy"]').textContent = flags.length ? `Copy report (${flags.length})` : 'Copy report';
    $('[data-a="min"]').textContent = flags.length ? `List (${flags.length})` : 'List';
  }

  function report() {
    const lines = [`Collider report from ${location.host}${location.pathname} (${flags.length} item${flags.length === 1 ? '' : 's'})`];
    flags.forEach((f, i) => {
      const p = where(f);
      const note = f.note ? ` — "${f.note}"` : '';
      if (f.kind === 'collider') lines.push(`${i + 1}. ${p.name || 'unnamed'} #${f.idx} · x ${fmt(p.x)}, z ${fmt(p.z)} · ${shapeText(p)}${note}`);
      else if (f.kind === 'wall') lines.push(`${i + 1}. valley wall · x ${fmt(p.x)}, z ${fmt(p.z)}${note}`);
      else {
        const near = (f.near || []).map((o) => `${cols[o.idx].name || 'unnamed'} #${o.idx} ${fmt(o.d)} away`).join('; ') || 'nothing within 3.5';
        lines.push(`${i + 1}. car stopped at x ${fmt(p.x)}, z ${fmt(p.z)}, heading ${degrees(f.h || 0)}° · nearby: ${near}${note}`);
      }
    });
    return lines.join('\n');
  }

  const toast = (t) => { $('.dbg-toast').textContent = t; clearTimeout(toast.t); toast.t = setTimeout(() => { $('.dbg-toast').textContent = ''; }, 3500); };

  let top = false, height = 40;
  panel.addEventListener('click', async (e) => {
    const rm = e.target.closest('[data-rm]');
    if (rm) { flags.splice(+rm.dataset.rm, 1); redraw(); return; }
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'min') fold(!panel.classList.contains('min'));
    if (a === 'top') { top = !top; e.target.setAttribute('aria-pressed', String(top)); if (!top) camera.up.set(0, 1, 0); }
    if (a === 'in') { height = Math.max(14, height / 1.3); if (!top) $('[data-a="top"]').click(); }
    if (a === 'out') { height = Math.min(160, height * 1.3); if (!top) $('[data-a="top"]').click(); }
    if (a === 'spot') {
      const x = car.pos.x, z = car.pos.z;
      flags.push({ kind: 'spot', x, z, h: car.heading, near: nearby(x, z, 3.5) });
      redraw();
      toast('Flagged the car’s spot');
    }
    if (a === 'clear' && flags.length && confirm('Remove all flags?')) { flags = []; redraw(); }
    if (a === 'copy') {
      if (!flags.length) { toast('Flag something first'); return; }
      const text = report();
      const ta = $('textarea');
      try { await navigator.clipboard.writeText(text); toast('Copied! Paste it into the chat.'); ta.hidden = true; }
      catch { fold(false); ta.hidden = false; ta.value = text; ta.focus(); ta.select(); toast('Copy the text below'); }
    }
  });
  panel.addEventListener('input', (e) => {
    const i = e.target.dataset?.i;
    if (i !== undefined) { flags[+i].note = e.target.value; save(); }
  });

  // ── picking in the 3D view ────────────────────────────────────────────────
  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.3);
  const hitPoint = new THREE.Vector3();
  let down = null;
  canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) return;
    down = null;
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    if (!ray.ray.intersectPlane(ground, hitPoint)) return;
    const { x, z } = hitPoint;
    const reach = Math.max(0.8, camera.position.distanceTo(hitPoint) * 0.025);
    const best = nearby(x, z, reach)[0];
    if (best) {
      const at = flags.findIndex((f) => f.kind === 'collider' && f.idx === best.idx);
      if (at >= 0) { flags.splice(at, 1); toast('Flag removed'); } else { flags.push({ kind: 'collider', idx: best.idx }); toast(`Flagged ${cols[best.idx].name || 'collider'}`); }
      redraw();
      return;
    }
    const rw = Math.hypot(x - CENTER.x, z - CENTER.z);
    if (Math.abs(rw - WALL_R) < reach) { flags.push({ kind: 'wall', x, z }); redraw(); toast('Flagged the valley wall'); return; }
    toast('No outline there');
  });

  redraw();

  return {
    // Top view: straight down over the car.
    cameraOverride() {
      if (!top) return false;
      const lift = narrow() ? height * Math.tan((camera.fov * Math.PI) / 360) * 0.4 : 0;
      camera.up.set(0, 0, -1);
      camera.position.set(car.pos.x, height, car.pos.z - lift);
      camera.lookAt(car.pos.x, 0, car.pos.z - lift);
      return true;
    },
    update() { $('.dbg-pos').textContent = `x ${fmt(car.pos.x)} · z ${fmt(car.pos.z)}`; },
  };
}
