import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Level, MissionPack } from '../mission/schema';
import { batteryFraction, type SimState } from '../engine/state';
import { fmtNumber } from '../core/format';
import type { Palette } from './charts';
import { iconPath } from './icons';
import { esc } from './scene';
import type { TwinView } from './view';

/*
 * Vue 3D de l'objet (Three.js, géométrie 100 % procédurale : aucun modèle à charger).
 * Chaque effet porte une information de la simulation :
 *  - LED + halo + lumière : état (rythme lent / 1 Hz / rapide) ;
 *  - onde depuis l'antenne : une émission radio réelle (rouge = paquet perdu) ;
 *  - capot qui s'ouvre : capteur jugé suspect par l'objet ;
 *  - jauge en relief : batterie ;
 *  - socles au sol : perturbations actives, avec des particules selon leur nature.
 * Les étiquettes restent en HTML (nettes, accessibles) et suivent les capteurs projetés à l'écran.
 */

const BODY = { w: 1.3, h: 2.15, d: 0.7 };
const FRONT_Z = BODY.d / 2;
const ANT_BASE = new THREE.Vector3(0.36, BODY.h - 0.05, 0);
const ANT_TIP = new THREE.Vector3(0.56, BODY.h + 0.8, 0);
const SLOTS = [
  new THREE.Vector3(-2.1, 0, 0.1),
  new THREE.Vector3(2.1, 0, 0.1),
  new THREE.Vector3(-1.6, 0, -1.5),
  new THREE.Vector3(1.6, 0, -1.5),
  new THREE.Vector3(-0.2, 0, 1.5),
];
const PARTICLES = 26;

interface PortRefs {
  pos: THREE.Vector3;
  ring: THREE.MeshStandardMaterial;
  cover: THREE.Group;
  open: number;
  side: 'left' | 'right';
  tag: HTMLDivElement;
  val: HTMLElement;
  note: HTMLElement;
  line: SVGPathElement;
  decimals: number;
}

interface Emitter {
  group: THREE.Group;
  pedestal: THREE.Mesh;
  points: THREE.Points;
  phases: Float32Array;
  kind: string;
  slot: number;
  label: HTMLButtonElement;
}

function radialTexture(inner: string, outer: string, size = 128): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, inner);
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function iconTexture(name: string, color: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.scale(128 / 24, 128 / 24);
  g.strokeStyle = color;
  g.lineWidth = 1.9;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.stroke(new Path2D(iconPath(name)));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function textTexture(text: string, color: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 80;
  const g = c.getContext('2d')!;
  g.fillStyle = color;
  g.font = '600 44px ui-monospace, Consolas, monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text.split('').join(String.fromCharCode(8202)), 256, 42);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function lvlColor(p: Palette, l: Level | null): string {
  return l === 'critical' ? p.crit : l === 'incident' ? p.warn : p.ok;
}

export class Scene3D implements TwinView {
  readonly el: HTMLDivElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private overlay: HTMLDivElement;
  private lines: SVGSVGElement;
  private led!: THREE.MeshStandardMaterial;
  private glow!: THREE.Sprite;
  private ledLight!: THREE.PointLight;
  private battFill!: THREE.Mesh;
  private battMat!: THREE.MeshStandardMaterial;
  private battTxt: HTMLDivElement;
  private ports: Record<string, PortRefs> = {};
  private emitters = new Map<string, Emitter>();
  private pulses: { mesh: THREE.Mesh; born: number }[] = [];
  private level: Level = 'normal';
  private visible = true;
  private ro: ResizeObserver;
  private io: IntersectionObserver;
  private clock = new THREE.Clock();
  private ledFlashUntil = 0;
  private raycaster = new THREE.Raycaster();
  private down: { x: number; y: number } | null = null;
  private size = { w: 1, h: 1 };
  private disposables: { dispose(): void }[] = [];

  constructor(
    private pack: MissionPack,
    private onRemoveCause: (id: string) => void,
    private pal: Palette,
    private reduced: boolean,
  ) {
    // Lève une exception si WebGL est indisponible : l'appelant revient alors à la 2D.
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor(0x000000, 0);

    this.el = document.createElement('div');
    this.el.className = 'v3d';
    this.el.setAttribute('role', 'img');
    this.el.setAttribute('aria-label', `Jumeau numérique en 3D : ${pack.meta.objectName}. Fais glisser pour tourner autour.`);
    this.renderer.domElement.setAttribute('aria-hidden', 'true');
    this.el.appendChild(this.renderer.domElement);

    this.lines = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.lines.setAttribute('class', 'v3d-lines');
    this.lines.setAttribute('aria-hidden', 'true');
    this.el.appendChild(this.lines);

    this.overlay = document.createElement('div');
    this.overlay.className = 'v3d-overlay';
    this.el.appendChild(this.overlay);

    this.battTxt = document.createElement('div');
    this.battTxt.className = 'batt3d';
    this.overlay.appendChild(this.battTxt);

    this.camera = new THREE.PerspectiveCamera(32, 16 / 10, 0.1, 50);
    this.camera.position.set(2.6, 2.6, 6.4);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 1.2, 0);
    this.controls.enablePan = false;
    this.controls.enableDamping = !reduced;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 4.5;
    this.controls.maxDistance = 10;
    this.controls.minPolarAngle = 0.55;
    this.controls.maxPolarAngle = 1.48;
    this.controls.zoomToCursor = false;
    this.controls.update();

    this.buildWorld();
    this.buildObject();
    this.bindPointer();

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.el);
    this.io = new IntersectionObserver((e) => (this.visible = e[0]?.isIntersecting ?? true));
    this.io.observe(this.el);
  }

  // ------------------------------------------------------------ Construction

  private track<T extends { dispose(): void }>(x: T): T {
    this.disposables.push(x);
    return x;
  }

  private buildWorld() {
    const p = this.pal;
    this.scene.add(new THREE.HemisphereLight(0xffffff, new THREE.Color(p.line), 1.4));
    const key = new THREE.DirectionalLight(0xffffff, 1.7);
    key.position.set(3, 5, 4);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(new THREE.Color(p.accent), 1.4);
    rim.position.set(-4, 3, -3);
    this.scene.add(rim);

    const grid = new THREE.PolarGridHelper(3.2, 12, 5, 72, new THREE.Color(p.muted), new THREE.Color(p.muted));
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.16;
    this.scene.add(grid);
    this.track(grid.geometry);
    this.track(grid.material as THREE.Material);

    const shadowTex = this.track(radialTexture('rgba(0,0,0,0.55)', 'rgba(0,0,0,0)'));
    const shadow = new THREE.Mesh(
      this.track(new THREE.CircleGeometry(1.25, 48)),
      this.track(new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.002;
    this.scene.add(shadow);
  }

  private buildObject() {
    const p = this.pal;
    const obj = new THREE.Group();
    this.scene.add(obj);

    const bodyMat = this.track(new THREE.MeshStandardMaterial({ color: new THREE.Color(p.muted).lerp(new THREE.Color(p.line), 0.55), roughness: 0.55, metalness: 0.15 }));
    const body = new THREE.Mesh(this.track(new RoundedBoxGeometry(BODY.w, BODY.h, BODY.d, 6, 0.24)), bodyMat);
    body.position.y = BODY.h / 2;
    obj.add(body);

    // Façade (plaque) : là où sont les capteurs.
    const plateTop = BODY.h * (1 - 0.27);
    const plateBot = BODY.h * (1 - 0.75);
    const plate = new THREE.Mesh(
      this.track(new RoundedBoxGeometry(BODY.w - 0.3, plateTop - plateBot, 0.04, 4, 0.1)),
      this.track(new THREE.MeshStandardMaterial({ color: new THREE.Color(p.line).lerp(new THREE.Color('#000'), 0.35), roughness: 0.35, metalness: 0.2 })),
    );
    plate.position.set(0, (plateTop + plateBot) / 2, FRONT_Z);
    obj.add(plate);

    // LED d'état + halo + lumière colorée.
    this.led = this.track(new THREE.MeshStandardMaterial({ color: 0x111111, emissive: new THREE.Color(p.ok), emissiveIntensity: 2, roughness: 0.3 }));
    const ledMesh = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.12, 32, 16)), this.led);
    ledMesh.position.set(0, BODY.h * (1 - 0.14), FRONT_Z - 0.02);
    obj.add(ledMesh);
    const glowTex = this.track(radialTexture('rgba(255,255,255,0.9)', 'rgba(255,255,255,0)'));
    this.glow = new THREE.Sprite(this.track(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(p.ok), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
    this.glow.position.copy(ledMesh.position).add(new THREE.Vector3(0, 0, 0.12));
    this.glow.scale.setScalar(0.9);
    obj.add(this.glow);
    this.ledLight = new THREE.PointLight(new THREE.Color(p.ok), 1.2, 3, 2);
    this.ledLight.position.copy(ledMesh.position).add(new THREE.Vector3(0, 0, 0.5));
    obj.add(this.ledLight);

    // Antenne.
    const dir = ANT_TIP.clone().sub(ANT_BASE);
    const ant = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.025, 0.035, dir.length(), 12)),
      this.track(new THREE.MeshStandardMaterial({ color: new THREE.Color(p.muted), roughness: 0.4, metalness: 0.6 })),
    );
    ant.position.copy(ANT_BASE).add(dir.clone().multiplyScalar(0.5));
    ant.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    obj.add(ant);
    const tip = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.055, 16, 12)), ant.material);
    tip.position.copy(ANT_TIP);
    obj.add(tip);

    // Nom de l'objet et jauge de batterie.
    const name = new THREE.Mesh(
      this.track(new THREE.PlaneGeometry(0.9, 0.14)),
      this.track(new THREE.MeshBasicMaterial({ map: this.track(textTexture(this.pack.device.id.toUpperCase(), p.ink)), transparent: true, opacity: 0.75 })),
    );
    name.position.set(0, 0.4, FRONT_Z + 0.001);
    obj.add(name);
    const battBg = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.56, 0.1, 0.02)),
      this.track(new THREE.MeshStandardMaterial({ color: new THREE.Color(p.line).lerp(new THREE.Color('#000'), 0.4) })),
    );
    battBg.position.set(-0.06, 0.2, FRONT_Z + 0.01);
    obj.add(battBg);
    const fillGeo = this.track(new THREE.BoxGeometry(0.52, 0.065, 0.03));
    fillGeo.translate(0.26, 0, 0);
    this.battMat = this.track(new THREE.MeshStandardMaterial({ color: new THREE.Color(p.ok), emissive: new THREE.Color(p.ok), emissiveIntensity: 0.5 }));
    this.battFill = new THREE.Mesh(fillGeo, this.battMat);
    this.battFill.position.set(-0.34, 0.2, FRONT_Z + 0.015);
    obj.add(this.battFill);

    // Capteurs : port coloré selon l'alerte qui le concerne, capot qui s'ouvre si l'objet le juge suspect.
    const portGeo = this.track(new THREE.TorusGeometry(0.075, 0.022, 12, 32));
    const holeGeo = this.track(new THREE.CircleGeometry(0.06, 24));
    const holeMat = this.track(new THREE.MeshBasicMaterial({ color: 0x050608 }));
    const coverGeo = this.track(new RoundedBoxGeometry(0.22, 0.22, 0.025, 2, 0.04));
    // Volet d'alerte : invisible tant que le capteur est jugé fiable, il s'ouvre vers l'avant s'il est suspect.
    const coverMat = this.track(new THREE.MeshStandardMaterial({ color: new THREE.Color(p.warn), emissive: new THREE.Color(p.warn), emissiveIntensity: 0.35, roughness: 0.4, metalness: 0.2 }));
    for (const [k, def] of Object.entries(this.pack.sensors)) {
      const pos = new THREE.Vector3((def.pos.x / 100 - 0.5) * BODY.w, BODY.h * (1 - def.pos.y / 100), FRONT_Z + 0.03);
      const ring = this.track(new THREE.MeshStandardMaterial({ color: new THREE.Color(p.ok), emissive: new THREE.Color(p.ok), emissiveIntensity: 0.6, roughness: 0.4 }));
      const port = new THREE.Mesh(portGeo, ring);
      port.position.copy(pos);
      obj.add(port);
      const hole = new THREE.Mesh(holeGeo, holeMat);
      hole.position.copy(pos).add(new THREE.Vector3(0, 0, -0.005));
      obj.add(hole);
      const cover = new THREE.Group();
      cover.position.copy(pos).add(new THREE.Vector3(0, 0.12, 0.03));
      const lid = new THREE.Mesh(coverGeo, coverMat);
      lid.position.set(0, -0.12, 0);
      cover.add(lid);
      cover.visible = false;
      obj.add(cover);

      const tag = document.createElement('div');
      tag.className = 'tag3d';
      tag.dataset.side = def.pos.side;
      tag.innerHTML = `<span class="lab">${esc(def.label)}</span><span class="note"></span><span class="v"><b>—</b><span class="unit">${esc(def.unit)}</span></span>`;
      this.overlay.appendChild(tag);
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      this.lines.appendChild(line);
      this.ports[k] = {
        pos, ring, cover, open: 0, side: def.pos.side, tag,
        val: tag.querySelector('b')!, note: tag.querySelector('.note')!, line, decimals: def.decimals,
      };
    }
  }

  private bindPointer() {
    const c = this.renderer.domElement;
    const pick = (e: PointerEvent): string | null => {
      const r = c.getBoundingClientRect();
      const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      this.raycaster.setFromCamera(ndc, this.camera);
      const hits = this.raycaster.intersectObjects([...this.emitters.values()].map((m) => m.pedestal), false);
      if (!hits.length) return null;
      for (const [id, em] of this.emitters) if (em.pedestal === hits[0].object) return id;
      return null;
    };
    c.addEventListener('pointerdown', (e) => (this.down = { x: e.clientX, y: e.clientY }));
    c.addEventListener('pointermove', (e) => {
      if (e.buttons) return;
      c.style.cursor = pick(e) ? 'pointer' : 'grab';
    });
    c.addEventListener('pointerup', (e) => {
      if (this.down && Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) < 5) {
        const id = pick(e);
        if (id) this.onRemoveCause(id);
      }
      this.down = null;
    });
  }

  // ------------------------------------------------------------ Mise à jour

  private resize() {
    const w = this.el.clientWidth;
    const h = this.el.clientHeight;
    if (!w || !h) return;
    this.size = { w, h };
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Sur un format étroit, on recule pour garder l'objet et les étiquettes dans le cadre.
    this.camera.fov = w / h < 1.3 ? 40 : 32;
    this.camera.updateProjectionMatrix();
    this.lines.setAttribute('viewBox', `0 0 ${w} ${h}`);
  }

  update(s: SimState, sensorLevel: Record<string, Level | null>) {
    const dt = Math.min(this.clock.getDelta(), 0.1);
    const t = this.clock.elapsedTime;
    const p = this.pal;

    if (s.level !== this.level) {
      this.level = s.level;
      const col = new THREE.Color(lvlColor(p, s.level));
      this.led.emissive.copy(col);
      this.glow.material.color.copy(col);
      this.ledLight.color.copy(col);
    }
    // Rythme de la LED = état : respiration lente, clignotement 1 Hz, clignotement rapide.
    let k = 1;
    if (!this.reduced) {
      if (this.level === 'normal') k = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin((t * 2 * Math.PI) / 4));
      else if (this.level === 'incident') k = Math.sin(t * 2 * Math.PI) > 0 ? 1 : 0.15;
      else k = Math.sin(t * 2 * Math.PI * 2.8) > 0 ? 1 : 0.1;
    }
    const flash = performance.now() < this.ledFlashUntil ? 1.8 : 1;
    this.led.emissiveIntensity = 0.4 + 2.4 * k * flash;
    this.glow.material.opacity = 0.25 + 0.6 * k;
    this.glow.scale.setScalar((0.7 + 0.5 * k) * flash);
    this.ledLight.intensity = 0.3 + 1.6 * k;

    const bat = batteryFraction(s, this.pack);
    this.battFill.scale.x = Math.max(0.001, bat);
    const bc = new THREE.Color(bat < 0.2 ? p.crit : p.ok);
    this.battMat.color.copy(bc);
    this.battMat.emissive.copy(bc);
    this.battTxt.textContent = `${fmtNumber(bat * 100, bat < 0.995 ? 1 : 0)} %`;

    for (const [k2, ref] of Object.entries(this.ports)) {
      const st = s.sensors[k2];
      const lvl = sensorLevel[k2];
      const reading = s.lastMsg?.readings[k2];
      ref.val.textContent = reading === undefined ? '—' : fmtNumber(reading, ref.decimals);
      const cls = st.suspect ? 'suspect' : lvl === 'critical' ? 'crit' : lvl === 'incident' ? 'warn' : '';
      if (ref.tag.dataset.state !== cls) {
        ref.tag.dataset.state = cls;
        ref.tag.className = `tag3d ${cls}`;
        ref.note.textContent = st.suspect ? 'SUSPECT ?' : '';
      }
      const col = new THREE.Color(st.suspect ? p.warn : lvlColor(p, lvl));
      ref.ring.color.copy(col);
      ref.ring.emissive.copy(col);
      ref.ring.emissiveIntensity = st.suspect && !this.reduced ? (Math.sin(t * 8) > 0 ? 1.2 : 0.1) : lvl ? 0.9 : 0.35;
      const target = st.suspect ? 1 : 0;
      ref.open = this.reduced ? target : ref.open + (target - ref.open) * Math.min(1, dt * 5);
      ref.cover.rotation.x = -ref.open * 1.9;
      ref.cover.visible = ref.open > 0.02;
    }

    this.syncEmitters(s.causes);
    this.animateEmitters(t);
    this.animatePulses();

    this.controls.update();
    if (this.visible) this.renderer.render(this.scene, this.camera);
    this.placeOverlay();
  }

  /** Étiquettes HTML : colonnes à gauche et à droite, reliées aux capteurs projetés à l'écran. */
  private placeOverlay() {
    const { w, h } = this.size;
    const proj = (v: THREE.Vector3) => {
      const q = v.clone().project(this.camera);
      return { x: ((q.x + 1) / 2) * w, y: ((1 - q.y) / 2) * h };
    };
    const camDir = this.camera.position.clone();
    for (const side of ['left', 'right'] as const) {
      const items = Object.values(this.ports)
        .filter((r) => r.side === side)
        .map((r) => ({ r, s: proj(r.pos) }))
        .sort((a, b) => a.s.y - b.s.y);
      let prev = -Infinity;
      for (const { r, s } of items) {
        const th = r.tag.offsetHeight || 60;
        const tw = r.tag.offsetWidth || 150;
        let y = Math.max(s.y - th / 2, prev + 8, 8);
        y = Math.min(y, h - th - 8);
        prev = y + th;
        const x = side === 'left' ? 10 : w - tw - 10;
        r.tag.style.transform = `translate(${x}px, ${y}px)`;
        const edgeX = side === 'left' ? x + tw : x;
        const front = camDir.clone().sub(r.pos).z > 0;
        r.line.setAttribute('d', `M${edgeX} ${y + th / 2} L${s.x} ${s.y}`);
        r.line.setAttribute('class', front ? '' : 'behind');
      }
    }
    const b = proj(this.battFill.position.clone().add(new THREE.Vector3(0.62, 0, 0)));
    this.battTxt.style.transform = `translate(${b.x}px, ${b.y - 9}px)`;
    this.battTxt.style.opacity = camDir.clone().sub(this.battFill.position).z > 0 ? '1' : '0';
    for (const em of this.emitters.values()) {
      const q = proj(em.group.position.clone().add(new THREE.Vector3(0, -0.02, 0)));
      em.label.style.transform = `translate(calc(${q.x}px - 50%), ${q.y + 6}px)`;
    }
  }

  // ------------------------------------------------------------ Perturbations

  private syncEmitters(causes: string[]) {
    for (const [id, em] of this.emitters) {
      if (causes.includes(id)) continue;
      this.scene.remove(em.group);
      em.group.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material as THREE.Material | undefined;
        if (mat && 'map' in mat) (mat as THREE.SpriteMaterial).map?.dispose();
        mat?.dispose();
      });
      em.label.remove();
      this.emitters.delete(id);
    }
    for (const id of causes) {
      if (this.emitters.has(id)) continue;
      const def = this.pack.causes[id];
      if (!def) continue;
      const used = new Set([...this.emitters.values()].map((e) => e.slot));
      const slot = Math.max(0, SLOTS.findIndex((_, i) => !used.has(i)));
      this.emitters.set(id, this.makeEmitter(id, def.icon, def.label, slot));
    }
  }

  private makeEmitter(id: string, icon: string, label: string, slot: number): Emitter {
    const p = this.pal;
    const group = new THREE.Group();
    group.position.copy(SLOTS[slot]);
    const accent = new THREE.Color(p.accent);
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.36, 0.14, 40),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(p.line), emissive: accent, emissiveIntensity: 0.25, roughness: 0.5 }),
    );
    pedestal.position.y = 0.07;
    group.add(pedestal);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.33, 0.015, 8, 48),
      new THREE.MeshBasicMaterial({ color: accent }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.145;
    group.add(ring);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: iconTexture(icon, p.accent), transparent: true, depthWrite: false }));
    sprite.position.y = 0.5;
    sprite.scale.setScalar(0.42);
    group.add(sprite);

    const pos = new Float32Array(PARTICLES * 3);
    const phases = new Float32Array(PARTICLES);
    for (let i = 0; i < PARTICLES; i++) phases[i] = (i * 0.6180339887) % 1;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const dot = radialTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)', 32);
    const points = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ color: accent, size: icon === 'water' ? 0.07 : 0.09, map: dot, transparent: true, depthWrite: false, opacity: 0.9, blending: THREE.AdditiveBlending }),
    );
    group.add(points);
    this.scene.add(group);

    const btn = document.createElement('button');
    btn.className = 'elab3d';
    btn.dataset.target = `cause:${id}`;
    btn.setAttribute('aria-label', `Retirer la perturbation « ${label} »`);
    btn.innerHTML = `${esc(label)}<small>retirer</small>`;
    btn.addEventListener('click', () => this.onRemoveCause(id));
    this.overlay.appendChild(btn);

    const em: Emitter = { group, pedestal, points, phases, kind: icon, slot, label: btn };
    this.animateEmitter(em, 0);
    return em;
  }

  private animateEmitters(t: number) {
    for (const em of this.emitters.values()) this.animateEmitter(em, this.reduced ? 0.35 : t);
  }

  /** Chaleur : volutes qui montent. Eau : gouttes qui tombent. Courant : étincelles erratiques. */
  private animateEmitter(em: Emitter, t: number) {
    const arr = (em.points.geometry.getAttribute('position') as THREE.BufferAttribute).array as Float32Array;
    for (let i = 0; i < PARTICLES; i++) {
      const ph = em.phases[i];
      const a = ph * Math.PI * 2;
      let x: number;
      let y: number;
      let z: number;
      if (em.kind === 'water') {
        const u = (t * 0.7 + ph) % 1;
        x = Math.cos(a * 3) * 0.22;
        z = Math.sin(a * 3) * 0.22;
        y = 1.25 - u * 1.1;
      } else if (em.kind === 'bolt') {
        const u = (t * 2.2 + ph) % 1;
        const r = 0.2 + 0.35 * u;
        x = Math.cos(a * 5 + t * 9) * r;
        z = Math.sin(a * 5 + t * 9) * r;
        y = 0.25 + Math.abs(Math.sin(a * 7 + t * 13)) * 0.6;
      } else {
        const u = (t * 0.45 + ph) % 1;
        x = Math.cos(a * 2) * 0.18 + Math.sin(u * 9 + a) * 0.06;
        z = Math.sin(a * 2) * 0.18;
        y = 0.25 + u * 1.3;
      }
      arr[i * 3] = x;
      arr[i * 3 + 1] = y;
      arr[i * 3 + 2] = z;
    }
    em.points.geometry.getAttribute('position').needsUpdate = true;
    if (em.kind === 'bolt' && !this.reduced) (em.points.material as THREE.PointsMaterial).opacity = Math.sin(t * 31) > -0.2 ? 0.95 : 0.15;
  }

  // ------------------------------------------------------------ Radio

  pulse(lost: boolean, reduced: boolean) {
    if (reduced) return;
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.1, 0.12, 48),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(lost ? this.pal.crit : this.pal.accent), transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    );
    mesh.position.copy(ANT_TIP);
    this.scene.add(mesh);
    this.pulses.push({ mesh, born: performance.now() });
    if (lost) {
      const l = document.createElement('div');
      l.className = 'lost3d';
      l.textContent = 'paquet perdu';
      const q = ANT_TIP.clone().project(this.camera);
      l.style.transform = `translate(${((q.x + 1) / 2) * this.size.w + 14}px, ${((1 - q.y) / 2) * this.size.h - 26}px)`;
      this.overlay.appendChild(l);
      setTimeout(() => l.remove(), 1500);
    }
  }

  private animatePulses() {
    const now = performance.now();
    this.pulses = this.pulses.filter(({ mesh, born }) => {
      const u = (now - born) / 1400;
      if (u >= 1) {
        this.scene.remove(mesh);
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
        return false;
      }
      mesh.lookAt(this.camera.position);
      mesh.scale.setScalar(1 + u * 5);
      (mesh.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - u) ** 1.5;
      return true;
    });
  }

  // ------------------------------------------------------------ Divers

  highlight(target: string) {
    let el: HTMLElement | null = null;
    if (target === 'led') this.ledFlashUntil = performance.now() + 900;
    else if (target.startsWith('sensor:')) el = this.ports[target.slice(7)]?.tag ?? null;
    else if (target.startsWith('cause:')) el = this.emitters.get(target.slice(6))?.label ?? null;
    if (!el) return;
    el.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('flash');
    setTimeout(() => el!.classList.remove('flash'), 900);
  }

  reset() {
    this.syncEmitters([]);
    for (const { mesh } of this.pulses) this.scene.remove(mesh);
    this.pulses = [];
  }

  dispose() {
    this.reset();
    this.ro.disconnect();
    this.io.disconnect();
    this.controls.dispose();
    for (const d of this.disposables) d.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.el.remove();
  }
}
