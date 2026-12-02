import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Level, MissionPack } from '../mission/schema';
import { batteryFraction, type SimState } from '../engine/state';
import { fmtNumber } from '../core/format';
import type { Palette } from './charts';
import { iconPath } from './icons';
import { esc } from './scene';
import { ambienceModel, ease, readAmbience, type Ambience, type AmbienceModel } from './ambience';
import type { TwinView } from './view';

/*
 * Vue 3D de l'objet (Three.js, géométrie 100 % procédurale : aucun modèle à charger).
 * Chaque effet porte une information de la simulation, lue sur les capteurs (voir ambience.ts) :
 *  - mise sous tension : un balayage laser révèle l'objet couche par couche ;
 *  - LED + halo + lumières de la pièce : état (couleur qui glisse d'un état à l'autre, rythme lent / 1 Hz / rapide) ;
 *  - onde double + paquet depuis l'antenne : une émission radio réelle (rouge = paquet perdu) ;
 *  - halo des capteurs : ils « respirent », s'allument à chaque lecture et prennent la couleur de leur alerte ;
 *  - surcharge : arcs électriques et anneaux de courant qui remontent le boîtier, au prorata du courant mesuré ;
 *  - chaleur : boîtier qui rougeoie, brume de chaleur qui monte ;
 *  - eau : gouttes qui éclaboussent le sol et le capot, brume au sol, boîtier qui devient brillant (mouillé) ;
 *  - panne capteur : parasites (glitch) tant que l'objet est dupé, atténués une fois la panne soupçonnée ;
 *  - ventilation : filets d'air qui contournent l'objet ; coupure : le local s'éteint, la balise reste allumée ;
 *  - retour à la normale : onde de stabilisation au sol, la grille s'illumine, l'objet se pose.
 * Les étiquettes restent en HTML (nettes, accessibles) et suivent les capteurs projetés à l'écran.
 */

const BODY = { w: 1.3, h: 2.15, d: 0.7 };
const FRONT_Z = BODY.d / 2;
const ANT_BASE = new THREE.Vector3(0.36, BODY.h - 0.05, 0);
const ANT_TIP = new THREE.Vector3(0.56, BODY.h + 0.8, 0);
const HOVER = 0.08;
const SLOTS = [
  new THREE.Vector3(-2.1, 0, 0.1),
  new THREE.Vector3(2.1, 0, 0.1),
  new THREE.Vector3(-1.6, 0, -1.5),
  new THREE.Vector3(1.6, 0, -1.5),
  new THREE.Vector3(-0.2, 0, 1.5),
];
const PARTICLES = 26;
const ARC_PTS = 12;
const DROPS = 48;
const STREAKS = 40;
const BOOT_MS = 1900;

interface PortRefs {
  pos: THREE.Vector3;
  ring: THREE.MeshStandardMaterial;
  halo: THREE.Sprite;
  cover: THREE.Group;
  open: number;
  side: 'left' | 'right';
  tag: HTMLDivElement;
  val: HTMLElement;
  note: HTMLElement;
  line: SVGPathElement;
  decimals: number;
  shown: number | null;
  phase: number;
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

interface Arc {
  line: THREE.Line;
  life: number;
}

interface Wave {
  mesh: THREE.Mesh;
  born: number;
  dur: number;
  from: number;
  to: number;
  alpha: number;
  billboard: boolean;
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

const easeOut = (u: number) => 1 - (1 - u) ** 3;
const smooth = (a: number, b: number, x: number) => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

export class Scene3D implements TwinView {
  readonly el: HTMLDivElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private overlay: HTMLDivElement;
  private lines: SVGSVGElement;
  private obj = new THREE.Group();
  private bodyMat!: THREE.MeshStandardMaterial;
  private led!: THREE.MeshStandardMaterial;
  private glow!: THREE.Sprite;
  private ledLight!: THREE.PointLight;
  private tipMat!: THREE.MeshStandardMaterial;
  private battFill!: THREE.Mesh;
  private battMat!: THREE.MeshStandardMaterial;
  private battTxt: HTMLDivElement;
  private ports: Record<string, PortRefs> = {};
  private emitters = new Map<string, Emitter>();
  private waves: Wave[] = [];
  private packets: { s: THREE.Sprite; born: number; lost: boolean }[] = [];
  private level: Level | null = null;
  private visible = true;
  private ro: ResizeObserver;
  private io: IntersectionObserver;
  private clock = new THREE.Clock();
  private ledFlashUntil = 0;
  private raycaster = new THREE.Raycaster();
  private down: { x: number; y: number } | null = null;
  private size = { w: 1, h: 1 };
  private disposables: { dispose(): void }[] = [];

  // Ambiance (lumières, sol, grille).
  private model: AmbienceModel;
  private amb!: Ambience;
  private hemi!: THREE.HemisphereLight;
  private key!: THREE.DirectionalLight;
  private rim!: THREE.DirectionalLight;
  private grid!: THREE.PolarGridHelper;
  private gridMat!: THREE.Material;
  private shadow!: THREE.Mesh;
  private shadowMat!: THREE.MeshBasicMaterial;
  private floorGlow!: THREE.MeshBasicMaterial;
  private moodCol = new THREE.Color();
  private power = 1;
  private heat = 0;
  private surge = 0;
  private wet = 0;
  private cool = 0;
  private gridFlash = 0;
  private settle = 0;
  private animT = 0;
  private timeScale = 1;
  private slowTarget = 1;
  private glitchUntil = 0;
  private readFlash = 0;
  private dotTex: THREE.CanvasTexture;
  private softTex: THREE.CanvasTexture;
  private ringGeo: THREE.RingGeometry;

  // Effets.
  private arcs: Arc[] = [];
  private arcMat!: THREE.LineBasicMaterial;
  private currentRings: THREE.Mesh[] = [];
  private currentMat!: THREE.MeshBasicMaterial;
  private haze: { s: THREE.Sprite; ph: number }[] = [];
  private hazeMat!: THREE.SpriteMaterial;
  private drops!: THREE.Points;
  private dropData = new Float32Array(DROPS * 4); // x, z, phase, dernier u
  private mist: THREE.Sprite[] = [];
  private mistMat!: THREE.SpriteMaterial;
  private ripples: { mesh: THREE.Mesh; born: number }[] = [];
  private rippleMat!: THREE.MeshBasicMaterial;
  private streaks!: THREE.LineSegments;
  private streakMat!: THREE.LineBasicMaterial;

  // Mise sous tension.
  private bootStart = 0;
  private booted = false;
  private bootPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 100);
  private scanRing!: THREE.Mesh;
  private scanMat!: THREE.MeshBasicMaterial;
  private camHome = new THREE.Vector3(2.6, 2.6, 6.4);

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
    this.renderer.localClippingEnabled = true;

    this.model = ambienceModel(pack);
    this.dotTex = this.track(radialTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)', 32));
    this.softTex = this.track(radialTexture('rgba(255,255,255,0.9)', 'rgba(255,255,255,0)'));
    this.ringGeo = this.track(new THREE.RingGeometry(0.94, 1, 96));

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
    this.camera.position.copy(this.camHome);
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
    this.buildEffects();
    this.bindPointer();
    this.moodCol.set(this.pal.ok);

    if (!reduced) {
      this.bootStart = performance.now();
      this.el.classList.add('booting');
      this.obj.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.Material | undefined;
        if (m) m.clippingPlanes = [this.bootPlane];
      });
      this.bootPlane.constant = -1;
    } else {
      this.booted = true;
      this.scanRing.visible = false;
    }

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
    this.hemi = new THREE.HemisphereLight(0xffffff, new THREE.Color(p.line), 1.4);
    this.scene.add(this.hemi);
    this.key = new THREE.DirectionalLight(0xffffff, 1.7);
    this.key.position.set(3, 5, 4);
    this.scene.add(this.key);
    this.rim = new THREE.DirectionalLight(new THREE.Color(p.accent), 1.4);
    this.rim.position.set(-4, 3, -3);
    this.scene.add(this.rim);

    this.grid = new THREE.PolarGridHelper(3.2, 12, 5, 72, new THREE.Color(p.muted), new THREE.Color(p.muted));
    this.gridMat = this.grid.material as THREE.Material;
    this.gridMat.transparent = true;
    this.gridMat.opacity = 0.16;
    this.scene.add(this.grid);
    this.track(this.grid.geometry);
    this.track(this.gridMat);

    // Lueur au sol : la « pièce » prend la couleur de l'état de l'objet.
    this.floorGlow = this.track(new THREE.MeshBasicMaterial({ map: this.softTex, color: new THREE.Color(p.ok), transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending }));
    const glow = new THREE.Mesh(this.track(new THREE.PlaneGeometry(5.2, 5.2)), this.floorGlow);
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.003;
    this.scene.add(glow);

    // Ombre de contact : elle se resserre et fonce quand l'objet redescend.
    const shadowTex = this.track(radialTexture('rgba(0,0,0,0.6)', 'rgba(0,0,0,0)'));
    this.shadowMat = this.track(new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
    this.shadow = new THREE.Mesh(this.track(new THREE.CircleGeometry(1.25, 48)), this.shadowMat);
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.005;
    this.scene.add(this.shadow);
  }

  private buildObject() {
    const p = this.pal;
    const obj = this.obj;
    obj.position.y = HOVER;
    this.scene.add(obj);

    this.bodyMat = this.track(new THREE.MeshStandardMaterial({ color: new THREE.Color(p.muted).lerp(new THREE.Color(p.line), 0.55), roughness: 0.55, metalness: 0.15, emissive: new THREE.Color(p.crit), emissiveIntensity: 0 }));
    const body = new THREE.Mesh(this.track(new RoundedBoxGeometry(BODY.w, BODY.h, BODY.d, 6, 0.24)), this.bodyMat);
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
    this.glow = new THREE.Sprite(this.track(new THREE.SpriteMaterial({ map: this.softTex, color: new THREE.Color(p.ok), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
    this.glow.position.copy(ledMesh.position).add(new THREE.Vector3(0, 0, 0.12));
    this.glow.scale.setScalar(0.9);
    obj.add(this.glow);
    this.ledLight = new THREE.PointLight(new THREE.Color(p.ok), 1.2, 3, 2);
    this.ledLight.position.copy(ledMesh.position).add(new THREE.Vector3(0, 0, 0.5));
    obj.add(this.ledLight);

    // Antenne : la pointe s'allume à chaque émission.
    const dir = ANT_TIP.clone().sub(ANT_BASE);
    const antMat = this.track(new THREE.MeshStandardMaterial({ color: new THREE.Color(p.muted), roughness: 0.4, metalness: 0.6 }));
    const ant = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.025, 0.035, dir.length(), 12)), antMat);
    ant.position.copy(ANT_BASE).add(dir.clone().multiplyScalar(0.5));
    ant.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    obj.add(ant);
    this.tipMat = this.track(new THREE.MeshStandardMaterial({ color: new THREE.Color(p.muted), roughness: 0.4, metalness: 0.6, emissive: new THREE.Color(p.accent), emissiveIntensity: 0 }));
    const tip = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.055, 16, 12)), this.tipMat);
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

    // Capteurs : port coloré selon l'alerte qui le concerne, halo vivant, capot qui s'ouvre si l'objet le juge suspect.
    const portGeo = this.track(new THREE.TorusGeometry(0.075, 0.022, 12, 32));
    const holeGeo = this.track(new THREE.CircleGeometry(0.06, 24));
    const holeMat = this.track(new THREE.MeshBasicMaterial({ color: 0x050608 }));
    const coverGeo = this.track(new RoundedBoxGeometry(0.22, 0.22, 0.025, 2, 0.04));
    // Volet d'alerte : invisible tant que le capteur est jugé fiable, il s'ouvre vers l'avant s'il est suspect.
    const coverMat = this.track(new THREE.MeshStandardMaterial({ color: new THREE.Color(p.warn), emissive: new THREE.Color(p.warn), emissiveIntensity: 0.35, roughness: 0.4, metalness: 0.2 }));
    let i = 0;
    for (const [k, def] of Object.entries(this.pack.sensors)) {
      const pos = new THREE.Vector3((def.pos.x / 100 - 0.5) * BODY.w, BODY.h * (1 - def.pos.y / 100), FRONT_Z + 0.03);
      const ring = this.track(new THREE.MeshStandardMaterial({ color: new THREE.Color(p.ok), emissive: new THREE.Color(p.ok), emissiveIntensity: 0.6, roughness: 0.4 }));
      const port = new THREE.Mesh(portGeo, ring);
      port.position.copy(pos);
      obj.add(port);
      const hole = new THREE.Mesh(holeGeo, holeMat);
      hole.position.copy(pos).add(new THREE.Vector3(0, 0, -0.005));
      obj.add(hole);
      const halo = new THREE.Sprite(this.track(new THREE.SpriteMaterial({ map: this.softTex, color: new THREE.Color(p.ok), transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending })));
      halo.position.copy(pos).add(new THREE.Vector3(0, 0, 0.04));
      halo.scale.setScalar(0.4);
      obj.add(halo);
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
        pos, ring, halo, cover, open: 0, side: def.pos.side, tag,
        val: tag.querySelector('b')!, note: tag.querySelector('.note')!, line, decimals: def.decimals,
        shown: null, phase: i++ * 1.7,
      };
    }
  }

  /** Effets d'ambiance : créés une fois, invisibles tant que leur intensité est nulle. */
  private buildEffects() {
    const p = this.pal;
    const spark = new THREE.Color(p.accent).lerp(new THREE.Color('#ffffff'), 0.55);

    // Surcharge : arcs électriques (segments brisés régénérés à chaque décharge).
    this.arcMat = this.track(new THREE.LineBasicMaterial({ color: spark, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    for (let i = 0; i < 4; i++) {
      const geo = this.track(new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ARC_PTS * 3), 3));
      const line = new THREE.Line(geo, this.arcMat);
      line.visible = false;
      line.frustumCulled = false;
      this.scene.add(line);
      this.arcs.push({ line, life: 0 });
    }
    // Surcharge : anneaux de courant qui remontent le long du boîtier.
    this.currentMat = this.track(new THREE.MeshBasicMaterial({ color: spark, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(this.ringGeo, this.currentMat);
      m.rotation.x = -Math.PI / 2;
      m.scale.set(0.82, 0.52, 1);
      m.visible = false;
      this.obj.add(m);
      this.currentRings.push(m);
    }

    // Chaleur : brume qui monte au-dessus du boîtier.
    this.hazeMat = this.track(new THREE.SpriteMaterial({ map: this.softTex, color: new THREE.Color(p.crit).lerp(new THREE.Color(p.warn), 0.35), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    for (let i = 0; i < 8; i++) {
      const s = new THREE.Sprite(this.hazeMat.clone());
      this.track(s.material);
      s.visible = false;
      this.obj.add(s);
      this.haze.push({ s, ph: i / 8 });
    }

    // Eau : gouttes, éclaboussures, brume au sol.
    const water = new THREE.Color(p.a).lerp(new THREE.Color('#ffffff'), 0.25);
    for (let i = 0; i < DROPS; i++) {
      const a = i * 2.39996;
      const r = 0.25 + ((i * 0.618) % 1) * 1.15;
      this.dropData[i * 4] = Math.cos(a) * r;
      this.dropData[i * 4 + 1] = Math.sin(a) * r * 0.8;
      this.dropData[i * 4 + 2] = (i * 0.7548776662) % 1;
      this.dropData[i * 4 + 3] = 0;
    }
    const dgeo = this.track(new THREE.BufferGeometry());
    dgeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DROPS * 3), 3));
    this.drops = new THREE.Points(dgeo, this.track(new THREE.PointsMaterial({ color: water, size: 0.085, map: this.dotTex, transparent: true, depthWrite: false, opacity: 0.9, blending: THREE.AdditiveBlending })));
    this.drops.frustumCulled = false;
    this.drops.visible = false;
    this.scene.add(this.drops);
    this.rippleMat = this.track(new THREE.MeshBasicMaterial({ color: water, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.mistMat = this.track(new THREE.SpriteMaterial({ map: this.softTex, color: new THREE.Color(p.a).lerp(new THREE.Color(p.ink), 0.5), transparent: true, opacity: 0, depthWrite: false }));
    for (let i = 0; i < 5; i++) {
      const s = new THREE.Sprite(this.mistMat);
      s.visible = false;
      this.scene.add(s);
      this.mist.push(s);
    }

    // Ventilation : filets d'air (tête lumineuse, queue qui s'efface).
    const sgeo = this.track(new THREE.BufferGeometry());
    sgeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(STREAKS * 6), 3));
    const cols = new Float32Array(STREAKS * 6);
    const air = new THREE.Color(p.a);
    for (let i = 0; i < STREAKS; i++) {
      cols.set([air.r, air.g, air.b, 0, 0, 0], i * 6);
    }
    sgeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    this.streakMat = this.track(new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.streaks = new THREE.LineSegments(sgeo, this.streakMat);
    this.streaks.frustumCulled = false;
    this.streaks.visible = false;
    this.scene.add(this.streaks);

    // Mise sous tension : anneau laser qui balaie l'objet de bas en haut.
    this.scanMat = this.track(new THREE.MeshBasicMaterial({ color: new THREE.Color(p.accent).lerp(new THREE.Color('#ffffff'), 0.3), transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.scanRing = new THREE.Mesh(this.ringGeo, this.scanMat);
    this.scanRing.rotation.x = -Math.PI / 2;
    this.scene.add(this.scanRing);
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

  setSlow(slow: boolean) {
    this.slowTarget = slow ? 0.25 : 1;
  }

  update(s: SimState, sensorLevel: Record<string, Level | null>) {
    const dt = Math.min(this.clock.getDelta(), 0.1);
    const now = performance.now();
    const p = this.pal;
    this.timeScale = this.reduced ? 1 : ease(this.timeScale, this.slowTarget, dt, 3);
    this.animT += dt * this.timeScale;
    const t = this.animT;
    const a = (this.amb = readAmbience(this.model, s));

    // Transitions d'état : onde au sol (montée = couleur d'alerte, retour au calme = onde de stabilisation).
    if (s.level !== this.level) {
      const prev = this.level;
      this.level = s.level;
      if (prev && !this.reduced && this.booted) {
        if (s.level === 'normal') this.recover();
        else this.shockwave(lvlColor(p, s.level), 1, 0.55);
      }
    }

    // Intensités lissées : rien ne « saute », tout monte et redescend progressivement.
    const r = this.reduced ? 100 : 1;
    this.heat = ease(this.heat, a.heat, dt, 2.5 * r);
    this.surge = ease(this.surge, a.surge, dt, 4 * r);
    this.wet = ease(this.wet, a.wet, dt, 2 * r);
    this.cool = ease(this.cool, a.cooling, dt, 1.6 * r);
    this.power = ease(this.power, a.powerOff ? 0.25 : 1, dt, 1.4 * r);
    this.gridFlash = Math.max(0, this.gridFlash - dt * 0.9);
    this.settle = Math.max(0, this.settle - dt * 0.6);
    this.readFlash = Math.max(0, this.readFlash - dt * 3);

    this.updateBoot(now);
    this.updateMood(dt, t);
    this.updateFloat(t, now);
    this.updateLed(t, now);
    this.updateBattery(s);
    this.updatePorts(s, sensorLevel, t, dt);

    this.syncEmitters(s.causes);
    this.animateEmitters(t);
    this.updateSurge(dt, t);
    this.updateHeat(t);
    this.updateWater(t, now);
    this.updateAir(t);
    this.updateGlitch(now);
    this.animateWaves(now);

    this.controls.update();
    if (this.visible) this.renderer.render(this.scene, this.camera);
    this.placeOverlay();
  }

  /** Mise sous tension : la grille se déploie, un anneau laser révèle l'objet, puis la LED s'allume. */
  private updateBoot(now: number) {
    if (this.booted) return;
    const e = now - this.bootStart;
    const top = ANT_TIP.y + HOVER + 0.12;
    const u = smooth(250, 1450, e);
    const h = -0.05 + u * (top + 0.05);
    this.bootPlane.constant = h;
    this.scanRing.position.y = h;
    // Large autour du boîtier, l'anneau se resserre autour de l'antenne une fois le boîtier dépassé.
    const narrow = smooth(BODY.h + HOVER - 0.1, BODY.h + HOVER + 0.25, h);
    this.scanRing.position.x = narrow * ANT_TIP.x * smooth(BODY.h, top, h);
    this.scanRing.scale.set(0.95 - 0.83 * narrow, 0.62 - 0.5 * narrow, 1);
    this.scanMat.opacity = 0.95 * smooth(150, 350, e) * (1 - smooth(1400, 1650, e));
    this.grid.scale.setScalar(Math.max(0.001, easeOut(smooth(0, 700, e))));
    if (!this.down) this.camera.position.copy(this.camHome).multiplyScalar(1 + 0.22 * (1 - easeOut(smooth(0, BOOT_MS, e))));
    if (e >= 1500 && this.el.classList.contains('booting')) {
      this.el.classList.remove('booting');
      this.ledFlashUntil = now + 700;
      this.pulse(false, false);
    }
    if (e >= BOOT_MS) {
      this.booted = true;
      this.bootPlane.constant = 100;
      this.scanRing.visible = false;
      this.grid.scale.setScalar(1);
    }
  }

  /** Lumières de la pièce : couleur d'état, chaleur, ventilation, coupure. */
  private updateMood(dt: number, t: number) {
    const p = this.pal;
    const target = new THREE.Color(lvlColor(p, this.level));
    this.moodCol.lerp(target, 1 - Math.exp(-dt * (this.reduced ? 100 : 2.5)));
    const rank = this.level === 'critical' ? 2 : this.level === 'incident' ? 1 : 0;
    const flicker = rank === 2 && !this.reduced ? 0.85 + 0.15 * Math.sin(t * 9) : 1;

    const rimCol = new THREE.Color(p.accent).lerp(this.moodCol, 0.25 + 0.25 * rank);
    rimCol.lerp(new THREE.Color(p.crit), this.heat * 0.5).lerp(new THREE.Color(p.a), this.cool * 0.45);
    this.rim.color.copy(rimCol);
    this.rim.intensity = 1.4 * (0.45 + 0.55 * this.power) * flicker;
    this.hemi.intensity = 1.4 * this.power;
    this.key.intensity = 1.7 * (0.15 + 0.85 * this.power);

    this.floorGlow.color.copy(this.moodCol).lerp(new THREE.Color(p.crit), this.heat * 0.6).lerp(new THREE.Color(p.a), this.cool * 0.4);
    this.floorGlow.opacity = (0.1 + 0.08 * rank + 0.18 * this.heat + 0.25 * this.gridFlash) * (0.4 + 0.6 * this.power) * flicker;
    this.gridMat.opacity = (0.05 + 0.11 * this.power) + 0.35 * this.gridFlash;

    // Boîtier : rougeoie avec la chaleur, devient brillant quand il est mouillé.
    const throb = this.reduced ? 1 : 0.85 + 0.15 * Math.sin(t * 2.2);
    this.bodyMat.emissiveIntensity = this.heat * 0.5 * throb + this.surge * 0.08 * (Math.random() > 0.5 ? 1 : 0.3);
    this.bodyMat.roughness = 0.55 - 0.38 * this.wet;
    this.bodyMat.metalness = 0.15 + 0.3 * this.wet;
  }

  /** L'objet flotte (lévitation douce) ; il tremble en surcharge et se pose au retour à la normale. */
  private updateFloat(t: number, now: number) {
    if (this.reduced) {
      this.obj.position.set(0, HOVER, 0);
    } else {
      const amp = 0.045 * (1 - 0.7 * this.settle);
      const y = HOVER + amp * Math.sin(t * 1.15) + 0.012 * Math.sin(t * 2.7);
      const shake = this.surge > 0.05 ? this.surge * 0.012 : 0;
      this.obj.position.set((Math.random() - 0.5) * shake, y, (Math.random() - 0.5) * shake);
      this.obj.rotation.y = 0.05 * Math.sin(t * 0.42);
      this.obj.rotation.z = 0.012 * Math.sin(t * 0.8 + 1);
      this.obj.rotation.x = 0.008 * Math.sin(t * 0.63);
      if (now < this.glitchUntil && Math.random() < 0.5) this.obj.position.x += (Math.random() - 0.5) * 0.09 * this.amb.glitch;
    }
    // Ombre dynamique : plus l'objet monte, plus elle s'élargit et s'estompe.
    const lift = (this.obj.position.y - HOVER + 0.06) / 0.12;
    this.shadow.scale.setScalar(0.92 + 0.14 * lift);
    this.shadowMat.opacity = (1 - 0.3 * lift) * (0.55 + 0.45 * this.power);
  }

  private updateLed(t: number, now: number) {
    this.led.emissive.copy(this.moodCol);
    this.glow.material.color.copy(this.moodCol);
    this.ledLight.color.copy(this.moodCol);
    // Rythme de la LED = état : respiration lente, clignotement 1 Hz, clignotement rapide.
    let k = 1;
    if (!this.reduced) {
      if (this.level === 'normal') k = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin((t * 2 * Math.PI) / 4));
      else if (this.level === 'incident') k = Math.sin(t * 2 * Math.PI) > 0 ? 1 : 0.15;
      else k = Math.sin(t * 2 * Math.PI * 2.8) > 0 ? 1 : 0.1;
    }
    if (!this.booted && this.el.classList.contains('booting')) k = 0;
    if (now < this.glitchUntil && Math.random() < 0.3) k *= 0.2;
    const flash = now < this.ledFlashUntil ? 1.8 : 1;
    this.led.emissiveIntensity = 0.4 + 2.4 * k * flash;
    this.glow.material.opacity = 0.25 + 0.6 * k;
    this.glow.scale.setScalar((0.7 + 0.5 * k) * flash);
    this.ledLight.intensity = 0.3 + 1.6 * k;
    this.tipMat.emissiveIntensity = Math.max(0, this.tipMat.emissiveIntensity - 0.06);
  }

  private updateBattery(s: SimState) {
    const p = this.pal;
    const bat = batteryFraction(s, this.pack);
    this.battFill.scale.x = Math.max(0.001, bat);
    const bc = new THREE.Color(bat < 0.2 ? p.crit : p.ok);
    this.battMat.color.copy(bc);
    this.battMat.emissive.copy(bc);
    this.battTxt.textContent = `${fmtNumber(bat * 100, bat < 0.995 ? 1 : 0)} %`;
  }

  private updatePorts(s: SimState, sensorLevel: Record<string, Level | null>, t: number, dt: number) {
    const p = this.pal;
    for (const [k2, ref] of Object.entries(this.ports)) {
      const st = s.sensors[k2];
      const lvl = sensorLevel[k2];
      const reading = s.lastMsg?.readings[k2];
      // Les valeurs glissent vers la nouvelle lecture au lieu de sauter.
      if (reading === undefined) {
        ref.shown = null;
        ref.val.textContent = '—';
      } else {
        ref.shown = ref.shown === null || this.reduced ? reading : ease(ref.shown, reading, dt, 7);
        if (Math.abs(ref.shown - reading) < 0.5 * 10 ** -ref.decimals) ref.shown = reading;
        ref.val.textContent = fmtNumber(ref.shown, ref.decimals);
      }
      const glitching = this.amb.glitchSensor === k2 && this.amb.glitch > 0;
      const cls = `${st.suspect ? 'suspect' : lvl === 'critical' ? 'crit' : lvl === 'incident' ? 'warn' : ''}${glitching ? ' glitch' : ''}`;
      if (ref.tag.dataset.state !== cls) {
        ref.tag.dataset.state = cls;
        ref.tag.className = `tag3d ${cls}`;
        ref.note.textContent = st.suspect ? 'SUSPECT ?' : '';
      }
      const col = new THREE.Color(st.suspect ? p.warn : lvlColor(p, lvl));
      ref.ring.color.copy(col);
      ref.ring.emissive.copy(col);
      ref.ring.emissiveIntensity = st.suspect && !this.reduced ? (Math.sin(t * 8) > 0 ? 1.2 : 0.1) : lvl ? 0.9 : 0.35;
      // Halo : respiration lente, éclat à chaque lecture, plus intense si le capteur est en alerte.
      const breathe = this.reduced ? 0.5 : 0.5 + 0.5 * Math.sin(t * 1.6 + ref.phase);
      const alert = lvl === 'critical' ? 1 : lvl === 'incident' ? 0.6 : 0;
      ref.halo.material.color.copy(col);
      ref.halo.material.opacity = ((0.18 + 0.14 * breathe + 0.3 * alert + 0.5 * this.readFlash) * (0.5 + 0.5 * this.power)) * (glitching && Math.random() < 0.35 ? 0.1 : 1);
      ref.halo.scale.setScalar(0.32 + 0.1 * breathe + 0.18 * alert + 0.25 * this.readFlash);
      const target = st.suspect ? 1 : 0;
      ref.open = this.reduced ? target : ref.open + (target - ref.open) * Math.min(1, dt * 5);
      ref.cover.rotation.x = -ref.open * 1.9;
      ref.cover.visible = ref.open > 0.02;
    }
  }

  /** Étiquettes HTML : colonnes à gauche et à droite, reliées aux capteurs projetés à l'écran. */
  private placeOverlay() {
    const { w, h } = this.size;
    this.obj.updateMatrixWorld();
    const proj = (v: THREE.Vector3) => {
      const q = v.clone().project(this.camera);
      return { x: ((q.x + 1) / 2) * w, y: ((1 - q.y) / 2) * h };
    };
    const world = (v: THREE.Vector3) => this.obj.localToWorld(v.clone());
    const camDir = this.camera.position.clone();
    for (const side of ['left', 'right'] as const) {
      const items = Object.values(this.ports)
        .filter((r) => r.side === side)
        .map((r) => ({ r, wp: world(r.pos) }))
        .map((o) => ({ ...o, s: proj(o.wp) }))
        .sort((a, b) => a.s.y - b.s.y);
      let prev = -Infinity;
      for (const { r, s, wp } of items) {
        const th = r.tag.offsetHeight || 60;
        const tw = r.tag.offsetWidth || 150;
        let y = Math.max(s.y - th / 2, prev + 8, 8);
        y = Math.min(y, h - th - 8);
        prev = y + th;
        const x = side === 'left' ? 10 : w - tw - 10;
        r.tag.style.transform = `translate(${x}px, ${y}px)`;
        const edgeX = side === 'left' ? x + tw : x;
        const front = camDir.clone().sub(wp).z > 0;
        r.line.setAttribute('d', `M${edgeX} ${y + th / 2} L${s.x} ${s.y}`);
        const glitching = r.tag.classList.contains('glitch');
        r.line.setAttribute('class', `${front ? '' : 'behind'}${glitching ? ' glitch' : ''}`);
      }
    }
    const bw = world(this.battFill.position.clone().add(new THREE.Vector3(0.62, 0, 0)));
    const b = proj(bw);
    this.battTxt.style.transform = `translate(${b.x}px, ${b.y - 9}px)`;
    this.battTxt.style.opacity = camDir.clone().sub(bw).z > 0 ? '1' : '0';
    for (const em of this.emitters.values()) {
      const q = proj(em.group.position.clone().add(new THREE.Vector3(0, -0.02, 0)));
      em.label.style.transform = `translate(calc(${q.x}px - 50%), ${q.y + 6}px)`;
    }
  }

  // ------------------------------------------------------------ Réactions aux perturbations

  private bodyPoint(out = new THREE.Vector3()): THREE.Vector3 {
    const side = Math.random() < 0.5 ? -1 : 1;
    if (Math.random() < 0.65) out.set(side * BODY.w * 0.5, 0.25 + Math.random() * (BODY.h - 0.5), (Math.random() - 0.5) * BODY.d * 0.8);
    else out.set((Math.random() - 0.5) * BODY.w * 0.8, 0.25 + Math.random() * (BODY.h - 0.5), side * BODY.d * 0.5);
    return this.obj.localToWorld(out);
  }

  private fireArc(arc: Arc, from: THREE.Vector3, to: THREE.Vector3) {
    const arr = (arc.line.geometry.getAttribute('position') as THREE.BufferAttribute).array as Float32Array;
    const dir = to.clone().sub(from);
    const len = dir.length();
    const a = dir.clone().cross(new THREE.Vector3(0, 1, 0));
    if (a.lengthSq() < 1e-6) a.set(1, 0, 0);
    a.normalize();
    const b = dir.clone().cross(a).normalize();
    for (let i = 0; i < ARC_PTS; i++) {
      const u = i / (ARC_PTS - 1);
      const amp = len * 0.13 * Math.sin(Math.PI * u);
      const q = from.clone().addScaledVector(dir, u).addScaledVector(a, (Math.random() - 0.5) * 2 * amp).addScaledVector(b, (Math.random() - 0.5) * 2 * amp);
      arr.set([q.x, q.y, q.z], i * 3);
    }
    arc.line.geometry.getAttribute('position').needsUpdate = true;
    arc.life = 0.06 + Math.random() * 0.09;
    arc.line.visible = true;
  }

  /** Surcharge : décharges vers le socle de la perturbation ou le long du boîtier, anneaux de courant. */
  private updateSurge(dt: number, t: number) {
    const sg = this.reduced ? 0 : this.surge;
    for (const arc of this.arcs) {
      arc.life -= dt;
      if (arc.life <= 0) arc.line.visible = false;
    }
    if (sg > 0.04 && Math.random() < dt * (1.5 + 16 * sg)) {
      const arc = this.arcs.find((x) => !x.line.visible);
      if (arc) {
        const from = this.bodyPoint();
        const em = [...this.emitters.values()].find((e) => e.kind === 'bolt');
        let to: THREE.Vector3;
        if (em && Math.random() < 0.6) to = em.group.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.3, 0.35 + Math.random() * 0.3, 0));
        else to = from.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.9));
        this.fireArc(arc, from, to);
      }
    }
    this.arcMat.opacity = 0.45 + 0.55 * sg;
    const speed = 0.5 + 1.4 * sg;
    this.currentRings.forEach((m, i) => {
      const u = (t * speed + i / 3) % 1;
      m.visible = sg > 0.03;
      m.position.y = 0.1 + u * (BODY.h - 0.2);
    });
    this.currentMat.opacity = sg * 0.75 * (0.7 + 0.3 * Math.sin(t * 20));
  }

  /** Chaleur : brume ondulante qui monte, d'autant plus dense qu'il fait chaud. */
  private updateHeat(t: number) {
    const ht = this.reduced ? 0 : this.heat;
    for (const { s, ph } of this.haze) {
      s.visible = ht > 0.03;
      if (!s.visible) continue;
      const u = (t * (0.22 + 0.25 * ht) + ph) % 1;
      s.position.set(Math.sin(u * 7 + ph * 11) * 0.28, BODY.h * 0.55 + u * 1.9, Math.cos(u * 5 + ph * 7) * 0.15);
      const sc = 0.45 + u * 1.3;
      s.scale.set(sc * (1 + 0.15 * Math.sin(t * 3 + ph * 9)), sc, 1);
      s.material.opacity = ht * 0.45 * Math.sin(Math.PI * u);
    }
  }

  /** Eau : la pluie tombe autour de l'objet, éclabousse le sol et le capot ; brume au ras du sol. */
  private updateWater(t: number, now: number) {
    const wt = this.reduced ? 0 : this.wet;
    const count = Math.round(DROPS * Math.min(1, wt * 1.3));
    this.drops.visible = count > 0;
    this.drops.geometry.setDrawRange(0, count);
    const arr = (this.drops.geometry.getAttribute('position') as THREE.BufferAttribute).array as Float32Array;
    const top = 3.6;
    for (let i = 0; i < count; i++) {
      const x = this.dropData[i * 4];
      const z = this.dropData[i * 4 + 1];
      const ph = this.dropData[i * 4 + 2];
      const u = (t * (0.55 + 0.6 * wt) + ph) % 1;
      const onLid = Math.abs(x) < BODY.w * 0.45 && Math.abs(z) < BODY.d * 0.45;
      const floor = onLid ? BODY.h + this.obj.position.y : 0.01;
      arr.set([x, top - (top - floor) * u * u, z], i * 3);
      if (u < this.dropData[i * 4 + 3]) this.splash(x, floor + 0.005, z, now);
      this.dropData[i * 4 + 3] = u;
    }
    this.drops.geometry.getAttribute('position').needsUpdate = true;
    this.ripples = this.ripples.filter((r) => {
      const u = (now - r.born) / 650;
      if (u >= 1) {
        this.scene.remove(r.mesh);
        return false;
      }
      r.mesh.scale.setScalar(0.03 + 0.22 * easeOut(u));
      return true;
    });
    this.rippleMat.opacity = 0.7 * wt;
    this.mistMat.opacity = wt * 0.22;
    this.mist.forEach((s, i) => {
      s.visible = wt > 0.03;
      const a = (i / this.mist.length) * Math.PI * 2 + t * 0.06;
      s.position.set(Math.cos(a) * 1.1, 0.28 + 0.05 * Math.sin(t * 0.5 + i), Math.sin(a) * 0.8);
      s.scale.set(2.4, 0.9, 1);
    });
  }

  private splash(x: number, y: number, z: number, now: number) {
    if (this.ripples.length >= 10) return;
    const m = new THREE.Mesh(this.ringGeo, this.rippleMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.scale.setScalar(0.03);
    this.scene.add(m);
    this.ripples.push({ mesh: m, born: now });
  }

  /** Ventilation : des filets d'air traversent la scène et contournent le boîtier. */
  private updateAir(t: number) {
    const c = this.reduced ? 0 : this.cool;
    this.streaks.visible = c > 0.02;
    if (!this.streaks.visible) return;
    this.streakMat.opacity = Math.min(1, c * 1.1);
    const arr = (this.streaks.geometry.getAttribute('position') as THREE.BufferAttribute).array as Float32Array;
    const zAt = (x: number, z0: number, y: number) => {
      const over = y > BODY.h + 0.1 ? 0.15 : 1;
      const push = Math.abs(z0) < 1 ? 0.6 * over : 0.15;
      return z0 + Math.sign(z0 || 1) * push * Math.exp(-(x * x) / 0.45);
    };
    for (let i = 0; i < STREAKS; i++) {
      const ph = (i * 0.618034) % 1;
      const y = 0.15 + ((i * 7) % 11) / 11 * 2.6;
      const z0 = (((i * 0.381966) % 1) - 0.5) * 2.6;
      const u = (t * (0.18 + 0.5 * c) * (0.8 + 0.4 * ph) + ph) % 1;
      const hx = -3.3 + 6.6 * u;
      const tx = hx - 0.25 - 0.35 * c;
      const yy = y + 0.05 * Math.sin(hx * 2 + i);
      arr.set([hx, yy, zAt(hx, z0, y), tx, yy, zAt(tx, z0, y)], i * 6);
    }
    this.streaks.geometry.getAttribute('position').needsUpdate = true;
  }

  /** Panne capteur : rafales de parasites (image qui décroche, LED et halo qui sautent). */
  private updateGlitch(now: number) {
    const g = this.reduced ? 0 : this.amb.glitch;
    if (g > 0 && now > this.glitchUntil && Math.random() < 0.02 + 0.05 * g) {
      this.glitchUntil = now + 80 + Math.random() * 160;
    }
    const on = now < this.glitchUntil;
    this.el.classList.toggle('glitching', on);
  }

  private shockwave(color: string, alpha: number, dur: number, delay = 0) {
    const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(color), transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.01;
    m.scale.setScalar(0.5);
    this.scene.add(m);
    this.waves.push({ mesh: m, born: performance.now() + delay * 1000, dur: dur * 1000 + 700, from: 0.6, to: 4.4, alpha, billboard: false });
  }

  /** Retour à la normale : double onde de stabilisation, grille illuminée, l'objet se pose. */
  private recover() {
    this.shockwave(this.pal.ok, 0.9, 0.6);
    this.shockwave(this.pal.ok, 0.5, 0.8, 0.22);
    this.gridFlash = 1;
    this.settle = 1;
    this.readFlash = 1;
    this.ledFlashUntil = performance.now() + 900;
  }

  private animateWaves(now: number) {
    this.waves = this.waves.filter((w) => {
      const u = (now - w.born) / w.dur;
      if (u < 0) return true;
      const m = w.mesh.material as THREE.MeshBasicMaterial;
      if (u >= 1) {
        this.scene.remove(w.mesh);
        if (w.billboard) w.mesh.geometry.dispose();
        m.dispose();
        return false;
      }
      if (w.billboard) w.mesh.lookAt(this.camera.position);
      w.mesh.scale.setScalar(w.from + (w.to - w.from) * easeOut(u));
      m.opacity = w.alpha * (1 - u) ** 1.5;
      return true;
    });
    this.packets = this.packets.filter((k) => {
      const u = (now - k.born) / 900;
      if (u >= 1) {
        this.scene.remove(k.s);
        k.s.material.dispose();
        return false;
      }
      k.s.position.y += 0.022;
      k.s.material.opacity = (k.lost ? 1 - Math.min(1, u * 2.5) : 1 - u) * 0.95;
      return true;
    });
  }

  // ------------------------------------------------------------ Perturbations (socles au sol)

  private syncEmitters(causes: string[]) {
    for (const [id, em] of this.emitters) {
      if (causes.includes(id)) continue;
      this.scene.remove(em.group);
      em.group.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material as THREE.Material | undefined;
        if (mat && 'map' in mat && (mat as THREE.SpriteMaterial).map !== this.dotTex) (mat as THREE.SpriteMaterial).map?.dispose();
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
    const points = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ color: accent, size: icon === 'water' ? 0.07 : 0.09, map: this.dotTex, transparent: true, depthWrite: false, opacity: 0.9, blending: THREE.AdditiveBlending }),
    );
    group.add(points);
    this.scene.add(group);
    // Apparition : le socle surgit du sol avec une onde.
    if (!this.reduced) {
      group.scale.setScalar(0.01);
      const w = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
      w.rotation.x = -Math.PI / 2;
      w.position.copy(group.position).setY(0.01);
      this.scene.add(w);
      this.waves.push({ mesh: w, born: performance.now(), dur: 800, from: 0.3, to: 1.4, alpha: 0.9, billboard: false });
    }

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
    for (const em of this.emitters.values()) {
      if (em.group.scale.x < 1) em.group.scale.setScalar(Math.min(1, em.group.scale.x + 0.06 + (1 - em.group.scale.x) * 0.12));
      this.animateEmitter(em, this.reduced ? 0.35 : t);
    }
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

  /** Une émission : deux ondes concentriques + un paquet qui s'envole (rouge et brisé s'il est perdu). */
  pulse(lost: boolean, reduced: boolean) {
    if (reduced) return;
    const now = performance.now();
    this.obj.updateMatrixWorld();
    const tipW = this.obj.localToWorld(ANT_TIP.clone());
    const color = new THREE.Color(lost ? this.pal.crit : this.pal.accent);
    for (const [i, delay] of [0, 170].entries()) {
      const mesh = new THREE.Mesh(
        new THREE.RingGeometry(0.1, i ? 0.11 : 0.125, 48),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
      );
      mesh.position.copy(tipW);
      this.scene.add(mesh);
      this.waves.push({ mesh, born: now + delay, dur: 1400, from: 1, to: 6, alpha: i ? 0.35 : 0.75, billboard: true });
    }
    const pk = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.dotTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    pk.position.copy(tipW);
    pk.scale.setScalar(0.16);
    this.scene.add(pk);
    this.packets.push({ s: pk, born: now, lost });
    this.tipMat.emissive.copy(color);
    this.tipMat.emissiveIntensity = 2.5;
    if (!lost) this.readFlash = 1;
    if (lost) {
      const l = document.createElement('div');
      l.className = 'lost3d';
      l.textContent = 'paquet perdu';
      const q = tipW.clone().project(this.camera);
      l.style.transform = `translate(${((q.x + 1) / 2) * this.size.w + 14}px, ${((1 - q.y) / 2) * this.size.h - 26}px)`;
      this.overlay.appendChild(l);
      setTimeout(() => l.remove(), 1500);
    }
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
    for (const w of this.waves) {
      this.scene.remove(w.mesh);
      if (w.billboard) w.mesh.geometry.dispose();
      (w.mesh.material as THREE.Material).dispose();
    }
    this.waves = [];
    for (const k of this.packets) {
      this.scene.remove(k.s);
      k.s.material.dispose();
    }
    this.packets = [];
    for (const r of this.ripples) this.scene.remove(r.mesh);
    this.ripples = [];
    for (const a of this.arcs) a.line.visible = false;
    this.level = null;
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
