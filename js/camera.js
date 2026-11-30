// The driving camera: chase views that follow the car, a driver's view from the hood,
// and free look (drag to swing the camera round the car, like in open-world driving games).
import * as THREE from 'three';
import { damp, dampAngle, clamp } from './util.js';

export const VIEWS = [
  { id: 'near', label: 'Close chase', dist: 1, height: 1, fov: 55 },
  { id: 'far', label: 'Far chase', dist: 1.7, height: 1.8, fov: 55 },
  { id: 'hood', label: 'Driver view', fov: 68 },
];

const PIVOT_Y = 1.2;          // the point on the car the chase camera orbits
const RECENTER_AFTER = 1600;  // ms without looking before the camera drifts back behind the car
const EYE = { up: 1.3, fwd: 1.0 };        // hood camera: above the bonnet, ahead of the cabin

export class CameraRig {
  constructor(camera, car, canvas, { blocked = () => false, onView = () => {}, colliders = [] } = {}) {
    this.camera = camera;
    this.car = car;
    this.canvas = canvas;
    this.blocked = blocked;
    this.onView = onView;
    this.enabled = false;
    this.view = 0;
    this.zoom = 1;
    this.heading = car.heading;  // follows the car's heading, smoothed
    this.yaw = 0;                // free-look offsets, set by input
    this.pitch = 0;
    this.yawS = 0;               // ...and their smoothed values
    this.pitchS = 0;
    this.behind = false;
    this.dragging = false;
    this.lastLook = -Infinity;
    this.blend = 0;              // eases the first move from the intro shot
    this.reach = null;           // chase distance after pulling in for walls
    // only buildings and other large boxes block the camera; trees and lamps don't
    this.walls = colliders.filter((c) => c.t === 1 && c.br > 2.4);
    this.look = new THREE.Vector3();
    this.want = new THREE.Vector3();
    this.bind();
  }

  get current() { return VIEWS[this.view]; }

  cycle(dir = 1) {
    this.view = (this.view + dir + VIEWS.length) % VIEWS.length;
    this.yaw = this.pitch = 0;
    this.onView(this.current);
  }

  snap() {
    this.heading = this.car.heading;
    this.yaw = this.pitch = this.yawS = this.pitchS = 0;
    this.blend = 1;
    this.pose(0, true);
  }

  update(dt) {
    this.blend = Math.min(1, this.blend + dt * 0.6);
    // driving off after looking around: drift back behind the car
    const idle = !this.dragging && performance.now() - this.lastLook > RECENTER_AFTER;
    if (idle && Math.abs(this.car.speed) > 3) {
      this.yaw = dampAngle(this.yaw, 0, 1.8, dt);
      this.pitch = damp(this.pitch, 0, 1.8, dt);
    }
    this.pose(dt, false);
  }

  pose(dt, instant) {
    const cam = this.camera, car = this.car, v = this.current;
    const k = (rate) => (instant ? 1 : 1 - Math.exp(-rate * dt));
    if (car.speed > -2 || instant) this.heading = instant ? car.heading : dampAngle(this.heading, car.heading, 2.8, dt);

    const fov = damp(cam.fov, v.fov, instant ? 1e3 : 6, dt || 1);
    if (Math.abs(fov - cam.fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }

    if (v.id === 'hood') {
      this.pitch = clamp(this.pitch, -0.75, 0.9);
      this.yawS = instant ? this.yaw : dampAngle(this.yawS, this.yaw + (this.behind ? Math.PI : 0), 14, dt);
      this.pitchS = instant ? this.pitch : damp(this.pitchS, this.pitch, 14, dt);
      const h = car.heading, fx = Math.sin(h), fz = Math.cos(h);
      cam.position.set(car.pos.x + fx * EYE.fwd, EYE.up + car.body.position.y, car.pos.z + fz * EYE.fwd);
      const yaw = h + this.yawS, p = -0.06 - this.pitchS;
      this.look.set(cam.position.x + Math.sin(yaw) * Math.cos(p) * 10, cam.position.y + Math.sin(p) * 10, cam.position.z + Math.cos(yaw) * Math.cos(p) * 10);
      cam.up.set(0, 1, 0);
      cam.lookAt(this.look);
      return;
    }

    const portrait = cam.aspect < 0.8;
    const dist = (portrait ? 13.5 : 10.5) * v.dist * this.zoom;
    const height = (portrait ? 8.2 : 5.6) * v.height * this.zoom;
    const ahead = portrait ? 5 : 3.5;
    const R = Math.hypot(dist, height - PIVOT_Y);
    const base = Math.atan2(height - PIVOT_Y, dist);
    this.pitch = clamp(this.pitch, 0.04 - base, 1.35 - base);       // never under the ground, never past overhead
    this.yawS = instant ? this.yaw : dampAngle(this.yawS, this.yaw + (this.behind ? Math.PI : 0), 10, dt);
    this.pitchS = instant ? this.pitch : damp(this.pitchS, this.pitch, 10, dt);
    const elev = base + this.pitchS;
    const yaw = this.heading + this.yawS;
    const dx = -Math.sin(yaw) * Math.cos(elev), dy = Math.sin(elev), dz = -Math.cos(yaw) * Math.cos(elev);
    // pull in when a wall is between the car and the camera, ease back out when it clears
    const free = this.clear(dx, dy, dz, R);
    this.reach = instant || this.reach === null || free < this.reach ? free : damp(this.reach, free, 3, dt);
    this.want.set(car.pos.x + dx * this.reach, PIVOT_Y + dy * this.reach, car.pos.z + dz * this.reach);
    // looking ahead of the car when facing forward, at the car itself when looking around it
    const fwd = Math.max(0, Math.cos(this.yawS)) ** 2;
    const lx = car.pos.x + Math.sin(this.heading) * ahead * fwd, lz = car.pos.z + Math.cos(this.heading) * ahead * fwd;
    const looking = this.dragging || this.behind || performance.now() - this.lastLook < 400;
    const rate = looking ? 16 : 1.5 + this.blend * 4;
    cam.position.lerp(this.want, k(rate));
    this.look.x += (lx - this.look.x) * k(rate * 1.6);
    this.look.y += (PIVOT_Y - this.look.y) * k(rate);
    this.look.z += (lz - this.look.z) * k(rate * 1.6);
    cam.up.set(0, 1, 0);
    cam.lookAt(this.look);
  }

  // How far the camera can sit from the car along (dx, dy, dz) before entering a building.
  clear(dx, dy, dz, R) {
    const p = this.car.pos;
    let best = R;
    for (const c of this.walls) {
      const ox = p.x - c.x, oz = p.z - c.z;
      if (Math.abs(ox) > R + c.br || Math.abs(oz) > R + c.br) continue;
      const hw = c.hw + 0.6, hd = c.hd + 0.6;          // keep a little air between lens and wall
      for (let i = 1; i <= 28; i++) {
        const t = (i / 28) * best;
        if (PIVOT_Y + dy * t > 14) break;              // above the rooftops
        const x = ox + dx * t, z = oz + dz * t;
        const lx = x * c.c - z * c.s, lz = x * c.s + z * c.c;
        if (Math.abs(lx) < hw && Math.abs(lz) < hd) { best = Math.max(2.2, t - best / 28); break; }
      }
    }
    return best;
  }

  bind() {
    const c = this.canvas;
    const pts = new Map();
    let pinch = null;
    const live = () => this.enabled && !this.blocked();

    c.addEventListener('pointerdown', (e) => {
      if (!live() || (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { c.setPointerCapture(e.pointerId); } catch { /* not capturable */ }
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, zoom: this.zoom };
      }
    });
    c.addEventListener('pointermove', (e) => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      this.lastLook = performance.now();
      if (pts.size >= 2 && pinch) {
        const [a, b] = [...pts.values()];
        this.zoom = clamp(pinch.zoom * (pinch.d / (Math.hypot(a.x - b.x, a.y - b.y) || 1)), 0.6, 1.9);
        return;
      }
      if (Math.abs(dx) + Math.abs(dy) < 1) return;
      const s = e.pointerType === 'mouse' ? 0.0055 : 0.0075;
      this.yaw -= dx * s;            // drag right: look right
      this.pitch += dy * s * 0.8;    // drag up: look up
      this.dragging = true;
      c.classList.add('looking');
    });
    const end = (e) => {
      pts.delete(e.pointerId);
      if (pts.size < 2) pinch = null;
      if (!pts.size) { this.dragging = false; c.classList.remove('looking'); }
    };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('wheel', (e) => {
      if (!live()) return;
      this.zoom = clamp(this.zoom * (1 + e.deltaY * 0.0012), 0.6, 1.9);
      this.lastLook = performance.now();
      e.preventDefault();
    }, { passive: false });

    const typing = (e) => e.target.closest?.('input, textarea, select');
    addEventListener('keydown', (e) => {
      if (!live() || typing(e) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === 'KeyV' && !e.repeat) this.cycle(e.shiftKey ? -1 : 1);
      if (e.code === 'KeyC') { this.behind = true; this.lastLook = performance.now(); }
    });
    addEventListener('keyup', (e) => { if (e.code === 'KeyC') { this.behind = false; this.lastLook = performance.now(); } });
    addEventListener('blur', () => { this.behind = false; });
  }
}
