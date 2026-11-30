import * as THREE from 'three';
import { profile, timeline, projects, skills } from './data.js';
import { gfx, damp, dampAngle, clamp } from './util.js';
import { buildWorld, CENTER } from './world.js';
import { Car, Dust } from './car.js';
import { UI } from './ui.js';

const data = { profile, timeline, projects, skills };
const ui = new UI(data);
if (location.hash === '#resume') ui.open('resume');

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

async function loadImage(src) {
  if (!src) return null;
  const img = new Image();
  img.src = src;
  try { await img.decode(); return img; } catch { return null; }
}

async function boot() {
  if (!hasWebGL()) { ui.noWebGL(); return; }

  // Signs are drawn on canvases, so the fonts must be ready first.
  await Promise.race([
    Promise.all(['700 40px "DM Sans"', '500 40px "DM Sans"', '40px "Bowlby One"', '40px "Titan One"'].map((f) => document.fonts.load(f))),
    new Promise((r) => setTimeout(r, 3000)),
  ]).catch(() => {});
  const images = {};
  await Promise.all(projects.map(async (p) => { images[p.id] = await loadImage(p.icon); }));

  const coarse = matchMedia('(pointer: coarse)').matches;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = document.getElementById('scene');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, coarse ? 1.75 : 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  gfx.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const scene = new THREE.Scene();
  const horizon = new THREE.Color('#D6ECF3');
  scene.background = horizon;
  scene.fog = new THREE.Fog(horizon, 160, 560);

  const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.5, 2000);

  scene.add(new THREE.HemisphereLight('#E3F1FF', '#9C8B66', 1.9));
  const sun = new THREE.DirectionalLight('#FFF1DC', 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(coarse ? 1536 : 2048, coarse ? 1536 : 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  const sc = sun.shadow.camera;
  sc.near = 1; sc.far = 260;
  const setShadowSize = (s) => { sc.left = -s; sc.right = s; sc.top = s; sc.bottom = -s; sc.updateProjectionMatrix(); };
  setShadowSize(55);
  scene.add(sun, sun.target);
  const SUN_OFFSET = new THREE.Vector3(45, 80, 35);

  const world = buildWorld(scene, data, images);
  const car = new Car();
  scene.add(car.group);
  const START = world.zones.find((z) => z.id === 'welcome').spawn;
  car.place(START.x, START.z, START.h);
  const dust = new Dust(scene);

  // Add ?colliders to the URL to see every collision shape drawn on the ground.
  if (new URLSearchParams(location.search).has('colliders')) {
    const pts = [];
    const seg = (ax, az, bx, bz) => pts.push(ax, 0.3, az, bx, 0.3, bz);
    for (const c of world.colliders) {
      if (c.t === 0) {
        for (let i = 0; i < 24; i++) {
          const a0 = (i / 24) * Math.PI * 2, a1 = ((i + 1) / 24) * Math.PI * 2;
          seg(c.x + Math.cos(a0) * c.r, c.z + Math.sin(a0) * c.r, c.x + Math.cos(a1) * c.r, c.z + Math.sin(a1) * c.r);
        }
      } else {
        const w = (lx, lz) => [c.x + lx * c.c + lz * c.s, c.z - lx * c.s + lz * c.c];
        const k = [w(-c.hw, -c.hd), w(c.hw, -c.hd), w(c.hw, c.hd), w(-c.hw, c.hd)];
        for (let i = 0; i < 4; i++) seg(...k[i], ...k[(i + 1) % 4]);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#FF00AA', depthTest: false }));
    lines.renderOrder = 10;
    scene.add(lines);
    if (car.debugShape) car.group.add(car.debugShape());
    world.revealAll();
  }

  // ── camera ────────────────────────────────────────────────────────────────
  let mode = 'intro';
  let camHeading = car.heading;
  let zoom = 1;
  let orbit = -0.6;
  const look = new THREE.Vector3();
  const want = new THREE.Vector3();
  const ORBIT_C = new THREE.Vector3(CENTER.x - 10, 0, CENTER.z + 5);

  function framing() {
    const portrait = camera.aspect < 0.8;
    return { dist: (portrait ? 13.5 : 10.5) * zoom, height: (portrait ? 8.2 : 5.6) * zoom, ahead: portrait ? 5 : 3.5 };
  }

  function followTarget(out) {
    const f = framing();
    out.set(car.pos.x - Math.sin(camHeading) * f.dist, f.height, car.pos.z - Math.cos(camHeading) * f.dist);
    return f;
  }

  function snapCamera() {
    camHeading = car.heading;
    const f = followTarget(camera.position);
    look.set(car.pos.x + Math.sin(camHeading) * f.ahead, 1.2, car.pos.z + Math.cos(camHeading) * f.ahead);
    camera.lookAt(look);
  }

  let introBlend = 0;
  function updateCamera(dt, time) {
    if (mode === 'intro') {
      if (!reduceMotion) orbit += dt * 0.05;
      const r = 120;
      camera.position.set(ORBIT_C.x + Math.cos(orbit) * r, 62, ORBIT_C.z + Math.sin(orbit) * r);
      look.copy(ORBIT_C);
      camera.lookAt(look);
      return;
    }
    introBlend = Math.min(1, introBlend + dt * 0.6);
    // follow the car's heading, but don't spin round when reversing
    if (car.speed > -2) camHeading = dampAngle(camHeading, car.heading, 2.8, dt);
    const f = followTarget(want);
    const k = 1.5 + introBlend * 4;
    camera.position.x = damp(camera.position.x, want.x, k, dt);
    camera.position.y = damp(camera.position.y, want.y, k, dt);
    camera.position.z = damp(camera.position.z, want.z, k, dt);
    look.x = damp(look.x, car.pos.x + Math.sin(camHeading) * f.ahead, k * 1.6, dt);
    look.y = damp(look.y, 1.2, k, dt);
    look.z = damp(look.z, car.pos.z + Math.cos(camHeading) * f.ahead, k * 1.6, dt);
    camera.lookAt(look);
  }

  // ── input ─────────────────────────────────────────────────────────────────
  const keys = new Set();
  const DRIVE = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyZ', 'KeyQ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'Space']);
  addEventListener('keydown', (e) => {
    if (mode !== 'drive' || ui.modalOpen() || e.metaKey || e.ctrlKey || e.altKey) return;
    if (DRIVE.has(e.code)) {
      const onControl = document.activeElement && document.activeElement !== document.body && document.activeElement !== canvas;
      if (e.code === 'Space' && onControl) return;
      keys.add(e.code);
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
      seen();
    }
    if (e.code === 'KeyR') { teleport(world.zones.find((z) => z.id === 'welcome')); }
    if (e.code === 'KeyM') { e.preventDefault(); ui.open('places'); }
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  canvas.addEventListener('wheel', (e) => { if (mode === 'drive') { zoom = clamp(zoom * (1 + e.deltaY * 0.0012), 0.6, 1.9); e.preventDefault(); } }, { passive: false });

  function readInput() {
    if (mode !== 'drive' || ui.modalOpen()) return { throttle: 0, steer: 0, boost: false };
    const k = (...c) => c.some((x) => keys.has(x));
    let throttle = (k('KeyW', 'KeyZ', 'ArrowUp') ? 1 : 0) - (k('KeyS', 'ArrowDown') ? 1 : 0);
    let steer = (k('KeyA', 'KeyQ', 'ArrowLeft') ? 1 : 0) - (k('KeyD', 'ArrowRight') ? 1 : 0);
    let boost = k('ShiftLeft', 'ShiftRight');
    const t = ui.touchInput();
    if (t.throttle || t.steer) { throttle = t.throttle; steer = t.steer; boost = boost || t.boost; seen(); }
    else if (ui.touch.boost) { throttle = 1; boost = true; }
    return { throttle, steer, boost, handbrake: k('Space') };
  }

  let hintTimer = 0;
  function seen() { if (!hintTimer) hintTimer = performance.now(); }

  // ── teleport ──────────────────────────────────────────────────────────────
  let busy = false;
  function teleport(zone) {
    if (!zone || busy) return;
    if (mode === 'intro') start();
    busy = true;
    ui.fade(true);
    setTimeout(() => {
      const s = zone.spawn;
      car.place(s.x, s.z, s.h);
      snapCamera();
      introBlend = 1;
      busy = false;
      ui.fade(false);
      canvas.focus({ preventScroll: true });
    }, 260);
  }

  function start() {
    if (mode === 'drive') return;
    mode = 'drive';
    ui.hideIntro();
    setShadowSize(55);
    canvas.focus({ preventScroll: true });
  }

  ui.attach(world, { start, teleport, focusScene: () => { if (mode === 'drive') canvas.focus({ preventScroll: true }); } });

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    appliedShift = -1;
  });

  // ── loop ─────────────────────────────────────────────────────────────────
  const clock = new THREE.Clock();
  let shift = 0, appliedShift = 0;
  let time = 0;
  setShadowSize(130);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();

  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 1 / 20);
    time += dt;

    car.update(dt, readInput(), world.colliders);
    if (mode === 'drive') dust.trail(car, dt);
    dust.update(dt);

    for (const m of world.update(time, dt, { pos: car.pos, camera }, mode === 'drive')) {
      dust.burst(m.lx, m.lz, 30, 7);
    }

    updateCamera(dt, time);
    // On wide screens, slide the picture left while a card covers the right side.
    const card = ui.cardWidth();
    const shiftTo = card && innerWidth > 720 ? Math.round(card * 0.42) : 0;
    shift = Math.abs(shiftTo - shift) < 0.5 ? shiftTo : damp(shift, shiftTo, 5, dt);
    if (shift !== appliedShift) {
      appliedShift = shift;
      if (shift) camera.setViewOffset(innerWidth, innerHeight, shift, 0, innerWidth, innerHeight);
      else camera.clearViewOffset();
    }

    const focus = mode === 'intro' ? ORBIT_C : car.pos;
    sun.target.position.set(focus.x, 0, focus.z);
    sun.position.copy(sun.target.position).add(SUN_OFFSET);

    if (mode === 'drive') {
      const rp = world.roadProgress(car.pos.x, car.pos.z);
      ui.setZone(world.findZone(car.pos.x, car.pos.z, rp));
      ui.setRoad(rp.dist < 26, rp.f, world.milestones);
      ui.drawMinimap(car, world.milestones);
      if (hintTimer && performance.now() - hintTimer > 9000) document.body.classList.add('hint-done');
    }

    renderer.render(scene, camera);
  });

  ui.setReady();
  document.body.classList.add('ready');
  // A tiny handle for debugging and for taking the social preview screenshot.
  window.__village = { scene, camera, car, world, renderer, start, teleport, ui, setOrbit: (a) => { orbit = a; }, setZoom: (z) => { zoom = z; } };
}

boot().catch((err) => {
  console.error(err);
  ui.noWebGL();
});
