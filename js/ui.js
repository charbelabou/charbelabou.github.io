import { yearsOf, yearOf, roadYears, ROAD_W, LANE_W } from './world.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const safeUrl = (u) => (/^(https?:|mailto:)/i.test(String(u)) ? String(u) : '#');

const stroke = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const solid = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor"><path d="${d}"/></svg>`;
// Brand glyphs from Simple Icons (CC0). App Store, Google Play, GitHub and LinkedIn are trademarks of their owners.
export const ICONS = {
  github: solid('M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12'),
  linkedin: solid('M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.125 2.062 2.062 0 0 1 0 4.125zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z'),
  appstore: solid('M8.8086 14.9194l6.1107-11.0368c.0837-.1513.1682-.302.2437-.4584.0685-.142.1267-.2854.1646-.4403.0803-.3259.0588-.6656-.066-.9767-.1238-.3095-.3417-.5678-.6201-.7355a1.4175 1.4175 0 0 0-.921-.1924c-.3207.043-.6135.1935-.8443.4288-.1094.1118-.1996.2361-.2832.369-.092.1463-.175.2979-.259.4492l-.3864.6979-.3865-.6979c-.0837-.1515-.1667-.303-.2587-.4492-.0837-.1329-.1739-.2572-.2835-.369-.2305-.2353-.5233-.3857-.844-.429a1.4181 1.4181 0 0 0-.921.1926c-.2784.1677-.4964.426-.6203.7355-.1246.311-.1461.6508-.066.9767.038.155.0962.2984.1648.4403.0753.1564.1598.307.2437.4584l1.248 2.2543-4.8625 8.7825H2.0295c-.1676 0-.3351-.0007-.5026.0092-.1522.009-.3004.0284-.448.0714-.3108.0906-.5822.2798-.7783.548-.195.2665-.3006.5929-.3006.9279 0 .3352.1057.6612.3006.9277.196.2683.4675.4575.7782.548.1477.043.296.0623.4481.0715.1675.01.335.009.5026.009h13.0974c.0171-.0357.059-.1294.1-.2697.415-1.4151-.6156-2.843-2.0347-2.843zM3.113 18.5418l-.7922 1.5008c-.0818.1553-.1644.31-.2384.4705-.067.1458-.124.293-.1611.452-.0785.3346-.0576.6834.0645 1.0029.1212.3175.3346.583.607.7549.2727.172.5891.2416.9013.1975.3139-.044.6005-.1986.8263-.4402.1072-.1148.1954-.2424.2772-.3787.0902-.1503.1714-.3059.2535-.4612L6 19.4636c-.0896-.149-.9473-1.4704-2.887-.9218m20.5861-3.0056a1.4707 1.4707 0 0 0-.779-.5407c-.1476-.0425-.2961-.0616-.4483-.0705-.1678-.0099-.3352-.0091-.503-.0091H18.648l-4.3891-7.817c-.6655.7005-.9632 1.485-1.0773 2.1976-.1655 1.0333.0367 2.0934.546 3.0004l5.2741 9.3933c.084.1494.167.299.2591.4435.0837.131.1739.2537.2836.364.231.2323.5238.3809.8449.4232.3192.0424.643-.0244.9217-.1899.2784-.1653.4968-.4204.621-.7257.1246-.3072.146-.6425.0658-.9641-.0381-.1529-.0962-.2945-.165-.4346-.0753-.1543-.1598-.303-.2438-.4524l-1.216-2.1662h1.596c.1677 0 .3351.0009.5029-.009.1522-.009.3007-.028.4483-.0705a1.4707 1.4707 0 0 0 .779-.5407A1.5386 1.5386 0 0 0 24 16.452a1.539 1.539 0 0 0-.3009-.9158Z'),
  play: solid('M22.018 13.298l-3.919 2.218-3.515-3.493 3.543-3.521 3.891 2.202a1.49 1.49 0 0 1 0 2.594zM1.337.924a1.486 1.486 0 0 0-.112.568v21.017c0 .217.045.419.124.6l11.155-11.087L1.337.924zm12.207 10.065l3.258-3.238L3.45.195a1.466 1.466 0 0 0-.946-.179l11.04 10.973zm0 2.067l-11 10.933c.298.036.612-.016.906-.183l13.324-7.54-3.23-3.21z'),
  apps: stroke('<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>'),
  mail: stroke('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'),
  phone: stroke('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>'),
  link: stroke('<path d="M7 17 17 7M8 7h9v9"/>'),
  map: stroke('<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/>'),
  doc: stroke('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>'),
  keys: stroke('<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>'),
  close: stroke('<path d="M18 6 6 18M6 6l12 12"/>'),
  arrow: stroke('<path d="M5 12h14M13 6l6 6-6 6"/>'),
};

const KIND = { work: 'Experience', teaching: 'Teaching', certification: 'Certification', education: 'Education', origin: 'The beginning' };

export class UI {
  constructor(data) {
    this.data = data;
    this.$ = (id) => document.getElementById(id);
    this.zone = null;
    this.dismissed = null;
    this.touch = { x: 0, y: 0, boost: false };
    this.handlers = {};
    this.zoneById = new Map();

    const { profile } = data;
    document.querySelectorAll('[data-bind]').forEach((el) => {
      const v = { name: profile.name, role: profile.role, initials: profile.initials, roleLoc: `${profile.role} · ${profile.location}` }[el.dataset.bind];
      if (v) el.textContent = v;
    });

    this.buildResume();
    this.bindChrome();
    this.bindTouch();
  }

  // ── wiring ────────────────────────────────────────────────────────────────
  attach(world, handlers) {
    this.world = world;
    this.handlers = handlers;
    for (const z of world.zones) this.zoneById.set(z.id, z);
    this.buildPlaces();
    this.buildRoadHud();
    this.initMinimap(world.minimap);
  }

  go(id) {
    const z = this.zoneById.get(id);
    if (!z) return;
    for (const d of document.querySelectorAll('dialog[open]')) d.close();
    this.handlers.teleport?.(z);
  }

  bindChrome() {
    const $ = this.$;
    $('btn-places').addEventListener('click', () => this.open('places'));
    $('btn-resume').addEventListener('click', () => this.open('resume'));
    $('btn-help').addEventListener('click', () => this.open('help'));
    $('btn-cam').addEventListener('click', () => { this.handlers.cycleCamera?.(); this.handlers.focusScene?.(); });
    $('intro-cv').addEventListener('click', () => this.open('resume'));
    $('skip-cv').addEventListener('click', (e) => { e.preventDefault(); this.open('resume'); });
    $('start').addEventListener('click', () => this.handlers.start?.());
    document.addEventListener('click', (e) => {
      const go = e.target.closest('[data-go]');
      if (go) { e.preventDefault(); this.go(go.dataset.go); }
      const close = e.target.closest('[data-close]');
      if (close) close.closest('dialog')?.close();
    });
    for (const d of document.querySelectorAll('dialog')) {
      d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
      d.addEventListener('close', () => {
        if (d.id === 'resume' && location.hash === '#resume') history.replaceState(null, '', location.pathname + location.search);
        this.handlers.focusScene?.();
      });
    }
    $('card').addEventListener('click', (e) => {
      if (e.target.closest('.card-x')) { this.dismissed = this.zone?.id ?? null; this.hideCard(); }
      const more = e.target.closest('.card-more');
      if (more) {
        this.cardOpen = !this.cardOpen;
        $('card').classList.toggle('open', this.cardOpen);
        more.setAttribute('aria-expanded', String(this.cardOpen));
        more.textContent = this.cardOpen ? 'Less' : 'More';
        this._cw = 0;
      }
    });
  }

  open(id) {
    const d = this.$(id);
    if (!d || d.open) return;
    for (const o of document.querySelectorAll('dialog[open]')) o.close();
    d.showModal();
    if (id === 'resume') { d.scrollTop = 0; if (location.hash !== '#resume') history.replaceState(null, '', '#resume'); }
  }

  modalOpen() { return !!document.querySelector('dialog[open]'); }

  setReady() {
    const b = this.$('start');
    b.disabled = false;
    b.textContent = 'Start driving';
  }

  hideIntro() {
    const el = this.$('intro');
    el.classList.add('gone');
    setTimeout(() => { el.hidden = true; }, 500);
    document.body.classList.add('driving');
    this.$('hud').hidden = false;
  }

  noWebGL() {
    const b = this.$('start');
    b.hidden = true;
    this.$('intro-note').hidden = false;
    this.$('intro-cv').classList.remove('ghost');
    document.querySelectorAll('.intro .keys').forEach((k) => { k.hidden = true; });
  }

  fade(on) { this.$('fade').classList.toggle('on', on); }

  toast(text) {
    const t = this.$('toast');
    t.textContent = text;
    t.classList.add('on');
    clearTimeout(this._toast);
    this._toast = setTimeout(() => t.classList.remove('on'), 1400);
  }

  setCameraLabel(text) {
    this.$('cam-label').textContent = text;
    this.$('btn-cam').setAttribute('aria-label', `Change camera (now: ${text})`);
  }

  // ── zone cards ────────────────────────────────────────────────────────────
  setZone(z) {
    if (z === this.zone) return;
    this.zone = z;
    if (!z || z.id !== this.dismissed) this.dismissed = null;
    if (!z) { this.hideCard(); return; }
    if (this.dismissed) return;
    const card = this.$('card');
    const [head, body] = this.cardHTML(z);
    card.innerHTML = `<button class="card-x" type="button" aria-label="Close card">${ICONS.close}</button>
      <div class="card-head">${head}</div>
      ${body.trim() ? `<div class="card-body" id="card-body">${body}</div>
      <button class="card-more" type="button" aria-controls="card-body" aria-expanded="${this.cardOpen ? 'true' : 'false'}">${this.cardOpen ? 'Less' : 'More'}</button>` : ''}`;
    card.classList.toggle('open', !!this.cardOpen);
    card.style.setProperty('--c', z.accent || z.project?.colors.ui || z.project?.colors.wall || z.group?.color || '#C4532F');
    card.hidden = false;
    card.classList.remove('in');
    void card.offsetWidth;
    card.classList.add('in');
    card.scrollTop = 0;
    document.body.classList.add('has-card');
  }

  cardWidth() {
    const c = this.$('card');
    if (c.hidden || !c.getClientRects().length) return 0;
    if (!this._cw || this._cwAt !== innerWidth) { this._cw = c.offsetWidth + 12; this._cwAt = innerWidth; }
    return this._cw;
  }

  hideCard() {
    this.$('card').hidden = true;
    document.body.classList.remove('has-card');
  }

  // Each card has a short head (always visible) and a body that phones fold behind "More".
  cardHTML(z) {
    const { profile, timeline, projects, skills } = this.data;
    switch (z.kind) {
      case 'welcome': {
        const go = [['m0', 'Career road', '#55575E'], [`p-${projects[0]?.id}`, 'Projects', '#7C1428'], ['skills', 'Skills', '#3F7CAC'], ['about', 'About me', '#C4532F'], ['contact', 'Contact', '#2F5D8A']];
        return [
          `<p class="eyebrow"><span class="dot"></span>Village square</p>
          <h2>Hi, I'm ${esc(profile.firstName)}</h2>
          <p class="lede">${esc(profile.tagline)}</p>`,
          `<p class="muted">Drive anywhere, or jump straight to a place:</p>
          <div class="go">${go.map(([id, t, c]) => `<button type="button" class="chip-btn" data-go="${esc(id)}" style="--c:${c}"><span class="dot"></span>${esc(t)}</button>`).join('')}</div>`,
        ];
      }
      case 'about':
        return [
          `<div class="who"><span class="avatar big">${esc(profile.initials)}</span><div><h2>${esc(profile.name)}</h2><p class="muted">${esc(profile.role)} · ${esc(profile.location)}</p></div></div>`,
          `${profile.about.map((p) => `<p>${esc(p)}</p>`).join('')}
          <dl class="facts">${profile.facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
          ${this.linksHTML(profile.links)}`,
        ];
      case 'contact':
        return [
          `<p class="eyebrow"><span class="dot"></span>Contact</p>
          <h2>Say hello</h2>
          ${this.linksHTML(profile.links, true)}`,
          '<p>Questions, ideas or work: these are the best ways to reach me.</p>',
        ];
      case 'project': {
        const p = z.project;
        return [
          `<div class="proj">${this.iconHTML(p)}<div><p class="eyebrow">Project</p><h2>${esc(p.name)}</h2><p class="muted">${esc(p.tagline)}</p></div></div>`,
          `<p>${esc(p.description)}</p>
          ${this.tagsHTML(p.tags)}
          ${this.linksHTML(p.links)}
          ${p.note ? `<p class="muted small">${esc(p.note)}</p>` : ''}`,
        ];
      }
      case 'skills':
        return [
          `<p class="eyebrow"><span class="dot"></span>Skills</p><h2>The skills ring</h2>
          <p class="muted">Each pillar is a skill; the taller it is, the more I use it. Drive up to a group for details.</p>`,
          skills.map((g) => `<h3 style="--c:${g.color}"><span class="dot"></span>${esc(g.group)}</h3>${this.tagsHTML(g.items.map((s) => s.name))}`).join(''),
        ];
      case 'skill-group': {
        const g = z.group;
        return [
          `<p class="eyebrow"><span class="dot"></span>Skills</p><h2>${esc(g.group)}</h2>`,
          `<ul class="levels">${g.items.map((s) => this.levelHTML(s, g.color)).join('')}</ul>`,
        ];
      }
      case 'milestone': {
        const it = z.item, i = z.index, n = timeline.length;
        const nx = timeline[i + 1];
        const next = nx
          ? `<span>Next stop: ${esc(yearOf(nx.start || nx.end))} · ${esc(nx.title)}</span>${ICONS.arrow}`
          : 'This is where the road starts. Turn around to drive back to today.';
        return [
          `<p class="eyebrow"><span class="dot"></span>${KIND[it.type] || 'Milestone'} · ${i + 1} of ${n}</p>
          <p class="years">${esc(yearsOf(it))}</p>
          <h2>${esc(it.title)}</h2>
          <p class="muted">${esc([it.org, it.location].filter(Boolean).join(' · '))}</p>`,
          `${it.summary ? `<p>${esc(it.summary)}</p>` : ''}
          ${it.highlights?.length ? `<ul class="bullets">${it.highlights.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>` : ''}
          ${this.tagsHTML(it.tags)}
          <p class="next">${next}</p>`,
        ];
      }
      default:
        return [`<h2>${esc(z.title)}</h2>`, ''];
    }
  }

  iconHTML(p, cls = 'icon') {
    return p.icon
      ? `<img class="${cls}" src="${esc(p.icon)}" alt="" width="64" height="64">`
      : `<span class="${cls} icon-fallback" style="background:${p.colors.signBg};color:${p.colors.signText}">3D</span>`;
  }
  tagsHTML(tags) { return tags?.length ? `<ul class="tags">${tags.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''; }
  levelHTML(s, color) {
    const lvl = Math.max(1, Math.min(5, Math.round(s.level)));
    return `<li><span>${esc(s.name)}</span><span class="pips" style="--c:${color}" role="img" aria-label="${lvl} out of 5">${Array.from({ length: 5 }, (_, k) => `<i class="${k < lvl ? 'on' : ''}"></i>`).join('')}</span></li>`;
  }
  linksHTML(links, big = false) {
    if (!links?.length) return '';
    return `<div class="links${big ? ' big' : ''}">${links.map((l) => `<a class="btn ${big ? '' : 'small'}" href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener">${ICONS[l.icon] || ICONS.link}<span>${esc(l.label)}</span></a>`).join('')}</div>`;
  }

  // ── places menu ───────────────────────────────────────────────────────────
  buildPlaces() {
    const z = (id) => this.zoneById.get(id);
    const row = (zone, color, title, sub) => zone ? `<li><button type="button" data-go="${esc(zone.id)}" style="--c:${color}"><span class="dot"></span><span><strong>${esc(title)}</strong>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${ICONS.arrow}</button></li>` : '';
    const village = [
      row(z('welcome'), '#C4532F', 'Village square', 'Where you start'),
      ...this.data.projects.map((p) => row(z(`p-${p.id}`), p.colors.ui || p.colors.wall, p.name, `Project · ${p.tagline}`)),
      row(z('skills'), '#3F7CAC', 'Skills ring', this.data.skills.map((g) => g.group).join(', ')),
      row(z('about'), '#C4532F', 'About me', this.data.profile.role),
      row(z('contact'), '#2F5D8A', 'Contact', 'Say hello'),
    ].join('');
    const road = this.world.milestones.map((m) => row(z(`m${m.i}`), m.accent, m.item.title, `${yearsOf(m.item)} · ${m.item.org}`)).join('');
    this.$('places-list').innerHTML = `<h3>The village</h3><ul class="places">${village}</ul><h3>Career road <span class="muted">newest to oldest</span></h3><ul class="places">${road}</ul>`;
  }

  // ── résumé ────────────────────────────────────────────────────────────────
  buildResume() {
    const { profile, timeline, projects, skills } = this.data;
    const entry = (it) => `<li class="entry">
        <p class="when">${esc(yearsOf(it))}</p>
        <div><h4>${esc(it.title)}</h4><p class="muted">${esc([it.org, it.location].filter(Boolean).join(' · '))}</p>
        ${it.summary ? `<p>${esc(it.summary)}</p>` : ''}
        ${it.highlights?.length ? `<ul class="bullets">${it.highlights.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>` : ''}
        ${this.tagsHTML(it.tags)}</div></li>`;
    const work = timeline.filter((t) => t.type === 'work' || t.type === 'teaching');
    const edu = timeline.filter((t) => t.type === 'education');
    const certs = timeline.filter((t) => t.type === 'certification');
    this.$('resume-body').innerHTML = `
      <header class="cv-head">
        <span class="avatar big">${esc(profile.initials)}</span>
        <div><h1 id="resume-title">${esc(profile.name)}</h1><p class="muted">${esc(profile.role)} · ${esc(profile.location)}</p></div>
      </header>
      <p class="lede">${esc(profile.tagline)}</p>
      ${profile.about.map((p) => `<p>${esc(p)}</p>`).join('')}
      ${this.linksHTML(profile.links)}
      <section><h2>Experience</h2><ol class="entries">${work.map(entry).join('')}</ol></section>
      ${edu.length ? `<section><h2>Education</h2><ol class="entries">${edu.map(entry).join('')}</ol></section>` : ''}
      ${certs.length ? `<section><h2>Certifications</h2><ol class="entries">${certs.map(entry).join('')}</ol></section>` : ''}
      <section><h2>Projects</h2><ul class="cv-projects">${projects.map((p) => `<li>${this.iconHTML(p)}<div><h4>${esc(p.name)} <span class="muted">· ${esc(p.tagline)}</span></h4><p>${esc(p.description)}</p>${this.tagsHTML(p.tags)}${this.linksHTML(p.links)}${p.note ? `<p class="muted small">${esc(p.note)}</p>` : ''}</div></li>`).join('')}</ul></section>
      <section><h2>Skills</h2><div class="cv-skills">${skills.map((g) => `<div><h3 style="--c:${g.color}"><span class="dot"></span>${esc(g.group)}</h3><ul class="levels">${g.items.map((s) => this.levelHTML(s, g.color)).join('')}</ul></div>`).join('')}</div></section>
      ${profile.spoken?.length ? `<section><h2>Languages</h2><dl class="facts spoken">${profile.spoken.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></section>` : ''}`;
  }

  // ── career road progress ─────────────────────────────────────────────────
  buildRoadHud() {
    const ms = this.world.milestones;
    const n = ms.length;
    const labels = roadYears(ms.map((m) => m.item)).map((y) => (y === 'NOW' ? 'Now' : y));
    this.$('road-ticks').innerHTML = ms.map((m, i) => `<span class="tick" style="left:${n === 1 ? 0 : (i / (n - 1)) * 100}%;--c:${m.accent}" title="${esc(yearsOf(m.item))}">${labels[i] ? `<span>${esc(labels[i])}</span>` : ''}</span>`).join('');
    this.ticks = [...this.$('road-ticks').children];
    this.roadOn = false;
  }

  setRoad(on, f, milestones) {
    const el = this.$('road');
    if (on !== this.roadOn) { el.classList.toggle('on', on); this.roadOn = on; document.body.classList.toggle('on-road', on); }
    if (!on) return;
    el.style.setProperty('--f', `${(f * 100).toFixed(2)}%`);
    milestones.forEach((m, i) => this.ticks[i].classList.toggle('seen', m.revealed));
  }

  // ── minimap ───────────────────────────────────────────────────────────────
  initMinimap(mm) {
    const c = this.$('minimap');
    const W = 200, H = 150, dpr = Math.min(2, devicePixelRatio || 1);
    c.width = W * dpr; c.height = H * dpr;
    const xs = [], zs = [];
    for (const l of [...mm.lanes, mm.road]) for (const [x, z] of l) { xs.push(x); zs.push(z); }
    for (const p of mm.pois) { xs.push(p.x); zs.push(p.z); }
    const minX = Math.min(...xs) - 14, maxX = Math.max(...xs) + 14, minZ = Math.min(...zs) - 14, maxZ = Math.max(...zs) + 14;
    const s = Math.min(W / (maxX - minX), H / (maxZ - minZ));
    const ox = (W - (maxX - minX) * s) / 2 - minX * s, oz = (H - (maxZ - minZ) * s) / 2 - minZ * s;
    const map = (x, z) => [x * s + ox, z * s + oz];
    const st = document.createElement('canvas');
    st.width = c.width; st.height = c.height;
    const g = st.getContext('2d');
    g.scale(dpr, dpr);
    g.fillStyle = '#CFE3B1'; g.fillRect(0, 0, W, H);
    g.lineCap = 'round'; g.lineJoin = 'round';
    const line = (pts, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); pts.forEach(([x, z], i) => { const [a, b] = map(x, z); i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.stroke(); };
    for (const l of mm.lanes) line(l, Math.max(2, LANE_W * s), '#F4EBD6');
    line(mm.road, Math.max(3, ROAD_W * s), '#55575E');
    for (const p of mm.pois) {
      if (p.milestone !== undefined) continue;
      const [a, b] = map(p.x, p.z);
      g.fillStyle = p.color;
      if (p.house) { g.fillRect(a - 1.5, b - 1.5, 3, 3); continue; }
      g.beginPath(); g.arc(a, b, Math.max(3, p.r * s), 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#FFF8EC'; g.lineWidth = 1.5; g.stroke();
    }
    this.mm = { c, ctx: c.getContext('2d'), st, map, dpr, W, H };
  }

  drawMinimap(car, milestones) {
    const m = this.mm;
    if (!m || !m.c.getClientRects().length) return;
    const g = m.ctx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(m.st, 0, 0);
    g.scale(m.dpr, m.dpr);
    for (const ms of milestones) {
      const [a, b] = m.map(ms.x, ms.z);
      g.beginPath(); g.arc(a, b, 3.4, 0, Math.PI * 2);
      g.fillStyle = ms.revealed ? ms.accent : '#FFF8EC';
      g.fill();
      g.strokeStyle = ms.revealed ? '#FFF8EC' : ms.accent; g.lineWidth = 1.5; g.stroke();
    }
    let [x, y] = m.map(car.pos.x, car.pos.z);
    x = Math.min(m.W - 8, Math.max(8, x));          // off the map: pin the arrow to its edge
    y = Math.min(m.H - 8, Math.max(8, y));
    g.save();
    g.translate(x, y);
    g.rotate(Math.atan2(car.forwardZ, car.forwardX));
    g.beginPath(); g.moveTo(7, 0); g.lineTo(-5, -5); g.lineTo(-2.5, 0); g.lineTo(-5, 5); g.closePath();
    g.fillStyle = '#E4553A'; g.fill();
    g.strokeStyle = '#FFF8EC'; g.lineWidth = 1.5; g.stroke();
    g.restore();
  }

  // ── touch controls ────────────────────────────────────────────────────────
  bindTouch() {
    const stick = this.$('stick'), knob = stick.querySelector('.knob'), boost = this.$('boost');
    let pid = null;
    const R = 44;
    const set = (e) => {
      const r = stick.getBoundingClientRect();
      let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      const l = Math.hypot(dx, dy);
      if (l > R) { dx *= R / l; dy *= R / l; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.touch.x = dx / R;
      this.touch.y = dy / R;
    };
    const end = (e) => {
      if (e.pointerId !== pid) return;
      pid = null;
      this.touch.x = this.touch.y = 0;
      knob.style.transform = '';
    };
    stick.addEventListener('pointerdown', (e) => { pid = e.pointerId; stick.setPointerCapture(pid); set(e); e.preventDefault(); });
    stick.addEventListener('pointermove', (e) => { if (e.pointerId === pid) set(e); });
    stick.addEventListener('pointerup', end);
    stick.addEventListener('pointercancel', end);
    const b = (v) => (e) => { this.touch.boost = v; boost.classList.toggle('on', v); e.preventDefault(); };
    boost.addEventListener('pointerdown', b(true));
    boost.addEventListener('pointerup', b(false));
    boost.addEventListener('pointercancel', b(false));
    boost.addEventListener('pointerleave', b(false));
    window.addEventListener('touchstart', () => document.body.classList.add('touch'), { once: true, passive: true });
  }

  touchInput() {
    const { x, y, boost } = this.touch;
    const mag = Math.hypot(x, y);
    if (mag < 0.12) return { throttle: 0, steer: 0, boost: false };
    // push up to drive, pull down to reverse, push sideways to turn while rolling forward
    const throttle = y > 0.35 ? -y : Math.max(-y, mag * 0.85);
    return { throttle, steer: -x, boost };
  }
}
