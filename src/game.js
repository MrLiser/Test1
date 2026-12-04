import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  createSurface,
  projectPoint,
  moveOnSurface,
  randomSurfacePoint,
  buildSurfaceGeometry,
  transportVector,
  tangentBasis,
  initialScreenUp,
  SURFACE_LABELS,
} from './surface.js';
import { STATS } from './catalog.js';
import { makeShip, makeDroneMesh, makeUnit, BULLET_GEO, GEOM_GEO, PARTICLE_GEO, TRAIL_GEO } from './meshes.js';
import { updateEnemy, runScript } from './actors.js';
import { Sfx } from './audio.js';

const BOSS_NAMES = {
  bossGate: '闸门守卫',
  bossGravity: '重力泰坦',
  bossRhino: '犀王',
  bossSpinner: '母旋',
  bossCore: '维度核心',
  snake: '蛇头',
};

const VERT = `
varying vec2 vUv;
varying vec3 vN;
varying vec3 vW;
void main() {
  vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vN = mat3(modelMatrix) * normal;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAG = `
varying vec2 vUv;
varying vec3 vN;
varying vec3 vW;
uniform vec3 uLine;
uniform vec3 uBase;
uniform vec2 uMajor;
uniform vec2 uMinor;
uniform vec3 uCam;
uniform sampler2D uPaint;
uniform float uPaintAmt;
float lineGrid(vec2 uv) {
  vec2 g = abs(fract(uv - 0.5) - 0.5) / fwidth(uv);
  return 1.0 - min(min(g.x, g.y), 1.0);
}
void main() {
  float minor = lineGrid(vUv * uMinor);
  float major = lineGrid(vUv * uMajor);
  vec3 V = normalize(uCam - vW);
  float fres = pow(1.0 - clamp(abs(dot(normalize(vN), V)), 0.0, 1.0), 1.35);
  vec3 col = uBase * 0.45;
  col += uLine * minor * 0.5;
  col += uLine * major * 0.85;
  col += vec3(0.28, 0.62, 1.0) * fres * 0.48;
  float paint = texture2D(uPaint, vUv).r;
  col = mix(col, vec3(0.82, 0.12, 0.62), paint * uPaintAmt);
  gl_FragColor = vec4(col, 1.0);
}`;

function makePlayer(index) {
  return {
    index,
    active: false,
    down: false,
    lives: 3,
    pos: new THREE.Vector3(),
    moveHeading: new THREE.Vector3(1, 0, 0),
    aim: new THREE.Vector3(0, 0, -1),
    normal: new THREE.Vector3(0, 1, 0),
    screenUp: new THREE.Vector3(0, 0, -1),
    screenRight: new THREE.Vector3(1, 0, 0),
    radius: 0.42,
    fireCd: 0,
    fireHeld: false,
    superEdge: false,
    invuln: 2.6,
    shield: 0,
    boost: 0,
    multiplier: 1,
    super: 0,
    ammo: null,
    ix: 0,
    iy: 0,
    ax: 0,
    ay: 0,
    botAim: new THREE.Vector3(),
    botAiming: false,
    aimStick: false,
    droneAngle: 0,
    snipeCd: 0,
    kick: new THREE.Vector3(),
    mesh: null,
    droneMesh: null,
    shieldMesh: null,
  };
}

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.sfx = new Sfx();
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x02040c, 1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x02040c);
    this.camera = new THREE.PerspectiveCamera(58, 1, 0.08, 220);
    this.camera.position.set(0, 26, 8);
    this.quality = 'high';
    this.useBloom = true;
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.42, 0.18, 0.68);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.paintCanvas = document.createElement('canvas');
    this.paintCanvas.width = 64;
    this.paintCanvas.height = 40;
    this.paintCtx = this.paintCanvas.getContext('2d');
    this.paintTex = new THREE.CanvasTexture(this.paintCanvas);
    this.paintTex.magFilter = THREE.NearestFilter;
    this.paintTex.minFilter = THREE.NearestFilter;
    this.paintCells = new Uint8Array(64 * 40);
    this.paintCols = 64;
    this.paintRows = 40;

    this.surfaceMat = new THREE.ShaderMaterial({
      uniforms: {
        uLine: { value: new THREE.Color(0x7fd4ff) },
        uBase: { value: new THREE.Color(0x031018) },
        uMajor: { value: new THREE.Vector2(8, 5) },
        uMinor: { value: new THREE.Vector2(29, 19) },
        uCam: { value: new THREE.Vector3() },
        uPaint: { value: this.paintTex },
        uPaintAmt: { value: 0 },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
    });

    this.world = new THREE.Group();
    this.scene.add(this.world);
    this.sky = this.makeSky();
    this.scene.add(this.sky);
    this.stars = this.makeStars();
    this.scene.add(this.stars);

    const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.bulletMesh = new THREE.InstancedMesh(BULLET_GEO, white.clone(), 420);
    this.geomMesh = new THREE.InstancedMesh(GEOM_GEO, new THREE.MeshBasicMaterial({ color: 0xffffff }), 240);
    this.partMesh = new THREE.InstancedMesh(PARTICLE_GEO, new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    }), 520);
    this.trailMesh = new THREE.InstancedMesh(TRAIL_GEO, new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    }), 80);
    for (const m of [this.bulletMesh, this.geomMesh, this.partMesh, this.trailMesh]) {
      m.frustumCulled = false;
      m.count = 0;
      this.scene.add(m);
    }

    this.dummy = new THREE.Object3D();
    this.color = new THREE.Color();
    this.players = [makePlayer(0), makePlayer(1)];
    for (const p of this.players) {
      p.mesh = makeShip();
      p.shieldMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.72, 16, 12),
        new THREE.MeshBasicMaterial({ color: 0x9fffff, transparent: true, opacity: 0.22, depthWrite: false }),
      );
      p.mesh.add(p.shieldMesh);
      p.mesh.visible = false;
      this.scene.add(p.mesh);
    }
    this.reticle = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.28, 16),
      new THREE.MeshBasicMaterial({ color: 0xd9ffff, side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false }),
    );
    this.reticle.visible = false;
    this.scene.add(this.reticle);
    this.kingRing = new THREE.Mesh(
      new THREE.RingGeometry(3.85, 4.25, 64),
      new THREE.MeshBasicMaterial({ color: 0xffd56a, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false }),
    );
    this.kingRing.visible = false;
    this.scene.add(this.kingRing);

    this.ringPool = [];
    for (let i = 0; i < 8; i += 1) {
      const mesh = new THREE.Mesh(
        new THREE.TorusGeometry(1, 0.035, 6, 32),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      mesh.visible = false;
      this.scene.add(mesh);
      this.ringPool.push(mesh);
    }

    this.laserGeo = new THREE.BufferGeometry();
    this.laserPos = new Float32Array(48 * 2 * 3);
    this.laserGeo.setAttribute('position', new THREE.BufferAttribute(this.laserPos, 3));
    this.laserLines = new THREE.LineSegments(
      this.laserGeo,
      new THREE.LineBasicMaterial({ color: 0xd7f4ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending }),
    );
    this.scene.add(this.laserLines);
    this.ripples = [];
    this.shards = [];
    const shardGeo = new THREE.BufferGeometry();
    shardGeo.setAttribute('position', new THREE.Float32BufferAttribute([
      0, 0.85, 0, -0.5, -0.42, 0, 0.5, -0.42, 0,
    ], 3));
    for (let i = 0; i < 28; i += 1) {
      const mesh = new THREE.Mesh(shardGeo, new THREE.MeshBasicMaterial({
        color: 0xd8f7ff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.DoubleSide,
      }));
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      this.shards.push(mesh);
    }

    this.keys = new Set();
    this.superQueued = new Set();
    this.pointer = { x: 0, y: 0, down: false };
    this.touches = new Map();
    this.sticks = { lx: 0, ly: 0, rx: 0, ry: 0, left: false, right: false };
    this.raycaster = new THREE.Raycaster();
    this._ndc = new THREE.Vector2();
    this._plane = new THREE.Plane();
    this._hit = new THREE.Vector3();
    this._to = new THREE.Vector3();
    this._a = new THREE.Vector3();
    this._b = new THREE.Vector3();
    this._side = new THREE.Vector3();
    this._axis = new THREE.Vector3();
    this._up = new THREE.Vector3(0, 1, 0);
    this._y = new THREE.Vector3(0, 1, 0);
    this._q = new THREE.Quaternion();
    this._n0 = new THREE.Vector3();
    this._move = new THREE.Vector3();
    this._camDesired = new THREE.Vector3();
    this._camUp = new THREE.Vector3(0, 0, -1);
    this._nCam = new THREE.Vector3(0, 1, 0);
    this._focus = new THREE.Vector3();
    this._aimWant = new THREE.Vector3();
    this._flexP = new THREE.Vector3();
    this._best = new THREE.Vector3();

    this.enemies = [];
    this.enemyPool = [];
    this.meshPools = new Map();
    this.bullets = [];
    this.bulletPool = [];
    this.geoms = [];
    this.geomPool = [];
    this.particles = [];
    this.particlePool = [];
    this.trails = [];
    this.lasers = [];
    this.rings = [];
    this.floaters = [];
    this.relicGroups = new Map();

    this.mode = 'idle';
    this.paused = false;
    this.ready = false;
    this.level = null;
    this.surface = null;
    this.field = null;
    this.time = 0;
    this.score = 0;
    this.deaths = 0;
    this.gatesPassed = 0;
    this.gateCombo = 0;
    this.lastGate = -10;
    this.spawnAcc = 0;
    this.relicAcc = 0;
    this.relicSeq = 0;
    this.scriptState = {};
    this.waveLabel = 0;
    this.ending = null;
    this.endTimer = 0;
    this.result = null;
    this.shake = 0;
    this.hitFlash = 0;
    this.fps = 60;
    this._fpsAcc = 0;
    this._fpsN = 0;
    this.lowFps = 0;
    this.lastDt = 0;
    this.god = false;
    this.attract = false;
    this.bot = false;
    this.loadout = null;
    this.rules = {};
    this.spawns = [];
    this.zone = null;
    this.seenBoss = false;
    this.camUp = new THREE.Vector3(0, 0, -1);
    this.view = {};
    this.onEnd = null;
    this.onPauseChange = null;

    this.bindInput();
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  bindInput() {
    window.addEventListener('keydown', (e) => {
      const fresh = !this.keys.has(e.code);
      this.keys.add(e.code);
      if (fresh && (e.code === 'Space' || e.code === 'KeyU' || e.code === 'ShiftRight')) this.superQueued.add(e.code);
      if (fresh && e.code === 'Escape') this.togglePause();
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    this.canvas.addEventListener('pointerdown', (e) => {
      this.pointer.down = true;
      this.pointer.x = e.clientX;
      this.pointer.y = e.clientY;
      this.sfx.ensure();
    });
    window.addEventListener('pointerup', () => { this.pointer.down = false; });
    window.addEventListener('pointermove', (e) => {
      this.pointer.x = e.clientX;
      this.pointer.y = e.clientY;
    });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    const touchStart = (e) => {
      this.sfx.ensure();
      for (const t of e.changedTouches) {
        this.touches.set(t.identifier, {
          left: t.clientX < window.innerWidth * 0.5,
          ox: t.clientX,
          oy: t.clientY,
          x: t.clientX,
          y: t.clientY,
        });
      }
    };
    const touchMove = (e) => {
      for (const t of e.changedTouches) {
        const rec = this.touches.get(t.identifier);
        if (!rec) continue;
        rec.x = t.clientX;
        rec.y = t.clientY;
      }
      if (this.mode === 'play') e.preventDefault();
    };
    window.addEventListener('touchstart', touchStart, { passive: true });
    window.addEventListener('touchmove', touchMove, { passive: false });
    window.addEventListener('touchend', (e) => {
      for (const t of e.changedTouches) this.touches.delete(t.identifier);
    });
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const pr = Math.min(window.devicePixelRatio || 1, this.quality === 'high' ? 1.5 : 1);
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h);
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
    this.bloom.setSize(w, h);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  setQuality(q) {
    this.quality = q;
    this.useBloom = q === 'high';
    this.resize();
  }

  togglePause() {
    if (this.attract || this.mode !== 'play' || this.ending) return;
    this.paused = !this.paused;
    this.onPauseChange?.(this.paused);
  }

  makeSky() {
    const geo = new THREE.SphereGeometry(96, 40, 28);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uCam: { value: new THREE.Vector3(0, 20, 8) },
      },
      vertexShader: `
        varying vec3 vPos;
        void main() {
          vPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vPos;
        uniform float uTime;
        uniform vec3 uCam;
        void main() {
          vec3 dir = normalize(vPos);
          vec3 cam = normalize(uCam);
          vec3 side = cross(cam, vec3(0.0, 1.0, 0.0));
          if (dot(side, side) < 1e-4) side = cross(cam, vec3(1.0, 0.0, 0.0));
          side = normalize(side);
          vec3 up = normalize(cross(side, cam));
          float ang = atan(dot(dir, up), dot(dir, side));
          float back = clamp(-dot(dir, cam), 0.0, 1.0);
          float beam = pow(abs(cos(ang * 9.0 + uTime * 0.05)), 7.0);
          beam += 0.45 * pow(abs(cos(ang * 18.0 - 0.4)), 16.0);
          vec3 col = mix(vec3(0.0, 0.05, 0.18), vec3(0.04, 0.28, 0.82), pow(back, 0.55));
          col += vec3(0.62, 0.88, 1.0) * beam * (0.25 + back) * 0.7;
          vec2 gv = vec2(dot(dir, side), dot(dir, up)) * 4.2;
          vec2 id = floor(gv);
          vec2 f = fract(gv) - 0.5;
          float h = fract(sin(dot(id, vec2(27.13, 91.7))) * 43758.5453);
          vec2 o = vec2(fract(h * 17.1), fract(h * 9.3)) - 0.5;
          float rad = 0.06 + h * 0.2;
          float blob = smoothstep(rad, rad * 0.15, length(f - o * 0.55));
          col += vec3(0.45, 0.75, 1.0) * blob * (0.12 + 0.35 * back) * (0.35 + h);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = -2;
    return mesh;
  }

  makeStars() {
    const geo = new THREE.BufferGeometry();
    const arr = new Float32Array(500 * 3);
    for (let i = 0; i < 500; i += 1) {
      const v = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).normalize();
      v.multiplyScalar(55 + Math.random() * 30);
      arr[i * 3] = v.x;
      arr[i * 3 + 1] = v.y;
      arr[i * 3 + 2] = v.z;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x89a4c4, size: 0.18, sizeAttenuation: true }));
  }

  startAttract() {
    this.start({
      id: 'attract',
      name: '吸引模式',
      surface: { type: 'sphere', R: 8.3, camera: 9.2 },
      time: 0,
      lives: 5,
      relics: false,
      objective: { kind: 'none' },
      stars: [1e12, 1e12, 1e12],
      spawns: [
        { t: 0, type: 'wanderer', every: 1.1, cap: 8, until: 9999 },
        { t: 0, type: 'grunt', every: 2.4, cap: 6, until: 9999 },
        { t: 1, type: 'mayfly', every: 1.4, cap: 12, until: 9999 },
        { t: 6, type: 'rocket', every: 3.4, cap: 4, until: 9999 },
      ],
    }, {
      drone: 'sweep', rank: 4, super: 'bomb', bot: true, god: true, attract: true, hardcore: false, twoPlayer: false,
    });
  }

  start(level, options = {}) {
    this.clearField();
    this.level = level;
    this.loadout = options;
    this.attract = !!options.attract;
    this.bot = !!options.bot;
    this.god = !!options.god;
    this.mode = this.attract ? 'attract' : 'play';
    this.paused = false;
    this.ready = true;
    this.time = 0;
    this.score = 0;
    this.deaths = 0;
    this.gatesPassed = 0;
    this.gateCombo = 0;
    this.lastGate = -10;
    this.spawnAcc = 0;
    this.relicAcc = 4;
    this.scriptState = {};
    this.waveLabel = 0;
    this.ending = null;
    this.endTimer = 0;
    this.result = null;
    this.seenBoss = false;
    this.shake = 0;
    this.hitFlash = 0;
    this.surface = createSurface(level.surface || { type: 'arena' });
    this.rules = {
      pacifism: !!level.pacifism,
      king: !!level.king,
      shrink: !!level.shrink,
      scorpion: !!level.scorpion,
      rainbow: !!level.rainbow,
      weapon: level.weapon || 'spread',
      ammo: level.ammo ?? null,
      hardcore: !!(options.hardcore || level.hardcore),
    };
    this.spawns = (level.spawns || []).map((s) => ({ ...s, acc: s.once ? 0 : (s.every || 0), done: false }));
    this.clearPaint();
    this.surfaceMat.uniforms.uPaintAmt.value = this.rules.rainbow ? 1 : 0;
    const grid = this.surface.grid || [20, 12];
    this.surfaceMat.uniforms.uMinor.value.set(grid[0], grid[1]);
    this.surfaceMat.uniforms.uMajor.value.set(Math.max(3, grid[0] / 4), Math.max(2, grid[1] / 4));

    const geo = buildSurfaceGeometry(this.surface);
    this.attachFlex(geo);
    this.field = new THREE.Mesh(geo, this.surfaceMat);
    this.field.frustumCulled = false;
    this.world.add(this.field);

    const count = options.twoPlayer ? 2 : 1;
    const droneId = this.rules.hardcore ? null : (options.drone || 'attack');
    for (const p of this.players) {
      p.active = p.index < count;
      p.down = false;
      p.lives = level.lives ?? 3;
      p.multiplier = 1;
      p.super = 0;
      p.ammo = this.rules.ammo;
      p.invuln = 2.4;
      p.shield = 0;
      p.boost = 0;
      p.fireCd = 0;
      p.fireHeld = false;
      p.botAiming = false;
      p.aimStick = false;
      p.kick.set(0, 0, 0);
      p.snipeCd = 0.4;
      p.droneAngle = p.index;
      p.mesh.visible = p.active;
      p.shieldMesh.visible = false;
      if (p.droneMesh) {
        p.droneMesh.visible = false;
      }
      if (p.active) {
        randomSurfacePoint(this.surface, p.pos);
        if (p.index === 1) {
          p.pos.add(new THREE.Vector3(2, 0, 1));
          projectPoint(this.surface, p.pos, p.pos);
        }
        p.normal.copy(this.surface.result.normal);
        initialScreenUp(p.normal, p.screenUp);
        tangentBasis(p.normal, p.screenUp, p.screenRight);
        p.aim.copy(p.screenUp);
        p.moveHeading.copy(p.screenUp);
        if (droneId) {
          if (!p.droneMesh || p.droneMesh.userData.kind !== droneId) {
            if (p.droneMesh) this.scene.remove(p.droneMesh);
            p.droneMesh = makeDroneMesh(droneId);
            p.droneMesh.userData.kind = droneId;
            this.scene.add(p.droneMesh);
          }
          p.droneMesh.visible = true;
        }
      }
    }
    this.zone = this.rules.king ? {
      pos: this.players[0].pos.clone(),
      heading: this.players[0].screenUp.clone(),
      normal: this.players[0].normal.clone(),
      cd: 1,
    } : null;
    this.kingRing.visible = !!this.zone;
    this.reticle.visible = !this.attract;
    this.updateCamera(true);
    this.refreshView();
  }

  clearField() {
    for (const e of this.enemies) if (e.mesh) this.releaseMesh(e.type, e.mesh);
    this.enemies.length = 0;
    this.bullets.length = 0;
    this.geoms.length = 0;
    this.particles.length = 0;
    this.trails.length = 0;
    this.lasers.length = 0;
    this.ripples.length = 0;
    for (const shard of this.shards) shard.visible = false;
    this.rings.length = 0;
    this.floaters.length = 0;
    this.relicGroups.clear();
    if (this.field) {
      this.world.remove(this.field);
      this.field.geometry.dispose();
      this.field = null;
    }
  }

  clearPaint() {
    this.paintCells.fill(0);
    this.paintCtx.clearRect(0, 0, this.paintCols, this.paintRows);
    this.paintTex.needsUpdate = true;
  }

  update(dt) {
    this.lastDt = Math.min(0.033, Math.max(0, dt || 0));
    if (!this.ready) {
      this.render();
      return;
    }
    this._fpsAcc += this.lastDt;
    this._fpsN += 1;
    if (this._fpsAcc >= 0.5) {
      this.fps = this._fpsN / this._fpsAcc;
      this._fpsAcc = 0;
      this._fpsN = 0;
      if (this.fps < 30) this.lowFps += 0.5;
      else this.lowFps = 0;
      if (this.lowFps > 2 && this.quality === 'high') this.setQuality('low');
    }
    if ((this.mode === 'play' || this.mode === 'attract') && !this.paused) this.simulate(this.lastDt);
    this.render();
  }

  simulate(dt) {
    if (this.ending) {
      this.endTimer -= dt;
      this.updateParticles(dt);
      this.updateRings(dt);
      this.shake = Math.max(0, this.shake - dt);
      if (this.endTimer <= 0) this.finish();
      this.syncWorld(dt);
      return;
    }
    this.time += dt;
    this.surface.time = this.time;
    if (this.rules.shrink) {
      const t = Math.min(1, this.time / (this.level.time || 60));
      this.surface.hx = 14.5 + (4.1 - 14.5) * t;
      this.surface.hz = 9.5 + (3.1 - 9.5) * t;
    }
    this.readSticks();
    this.readInput();
    for (const p of this.players) if (p.active && !p.down) this.updatePlayer(p, dt);
    for (const p of this.players) if (p.active && !p.down) this.flexImpulse(p.pos, 4.5 * dt, 4.2);
    for (const p of this.players) if (p.active && !p.down) this.updateDrone(p, dt);
    if (this.zone) this.updateZone(dt);
    if (!this.attract) this.updateRelics(dt);
    if (this.level.script) runScript(this, this.level.script, dt);
    this.updateSpawnList(dt);
    this.updateTrail(dt);
    const enemyCount = this.enemies.length;
    for (let i = 0; i < enemyCount; i += 1) {
      const e = this.enemies[i];
      if (e.alive) updateEnemy(this, e, dt);
    }
    this.updateWells(dt);
    this.updateBullets(dt);
    this.updateGeoms(dt);
    this.separate();
    this.collide();
    this.updateParticles(dt);
    this.updateRings(dt);
    this.updateShards(dt);
    this.tickLasers(dt);
    this.checkObjective();
    this.shake = Math.max(0, this.shake - dt * 1.4);
    this.hitFlash = Math.max(0, this.hitFlash - dt * 2.2);
    this.compactEnemies();
    this.sfx.tickMusic(this.time);
    this.syncWorld(dt);
    this.refreshView();
  }

  readSticks() {
    let lx = 0; let ly = 0; let rx = 0; let ry = 0; let left = false; let right = false;
    for (const rec of this.touches.values()) {
      const dx = (rec.x - rec.ox) / 54;
      const dy = (rec.y - rec.oy) / 54;
      const mag = Math.hypot(dx, dy);
      const k = mag > 1 ? 1 / mag : 1;
      if (rec.left) { lx = dx * k; ly = -dy * k; left = mag > 0.12; }
      else { rx = dx * k; ry = -dy * k; right = mag > 0.18; }
    }
    this.sticks.lx = lx; this.sticks.ly = ly; this.sticks.rx = rx; this.sticks.ry = ry;
    this.sticks.left = left; this.sticks.right = right;
  }

  readInput() {
    const p1 = this.players[0];
    const p2 = this.players[1];
    const two = p2.active;
    const gp = navigator.getGamepads ? navigator.getGamepads()[0] : null;
    if (!this.bot) {
      let ix = (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0);
      let iy = (this.keys.has('KeyW') ? 1 : 0) - (this.keys.has('KeyS') ? 1 : 0);
      if (this.sticks.left) { ix = this.sticks.lx; iy = this.sticks.ly; }
      if (gp && (Math.abs(gp.axes[0]) > 0.2 || Math.abs(gp.axes[1]) > 0.2)) {
        ix = gp.axes[0];
        iy = -gp.axes[1];
      }
      p1.ix = ix;
      p1.iy = iy;
      p1.aimStick = false;
      if (!two && (this.keys.has('ArrowLeft') || this.keys.has('ArrowRight') || this.keys.has('ArrowUp') || this.keys.has('ArrowDown'))) {
        p1.ax = (this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('ArrowLeft') ? 1 : 0);
        p1.ay = (this.keys.has('ArrowUp') ? 1 : 0) - (this.keys.has('ArrowDown') ? 1 : 0);
        p1.aimStick = true;
        p1.fireHeld = true;
      } else if (this.sticks.right) {
        p1.ax = this.sticks.rx;
        p1.ay = this.sticks.ry;
        p1.aimStick = true;
        p1.fireHeld = true;
      } else if (gp && (Math.hypot(gp.axes[2] || 0, gp.axes[3] || 0) > 0.35)) {
        p1.ax = gp.axes[2];
        p1.ay = -(gp.axes[3] || 0);
        p1.aimStick = true;
        p1.fireHeld = true;
      } else {
        p1.fireHeld = this.pointer.down || this.keys.has('KeyJ') || this.keys.has('ControlLeft');
      }
      p1.superEdge = this.superQueued.has('Space') || !!(gp && (gp.buttons[7]?.pressed || gp.buttons[5]?.pressed) && !p1._gpSuper);
      p1._gpSuper = !!(gp && (gp.buttons[7]?.pressed || gp.buttons[5]?.pressed));
    }
    if (two && !p2.down) {
      p2.ix = (this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('ArrowLeft') ? 1 : 0);
      p2.iy = (this.keys.has('ArrowUp') ? 1 : 0) - (this.keys.has('ArrowDown') ? 1 : 0);
      const ax = (this.keys.has('KeyL') ? 1 : 0) - (this.keys.has('KeyJ') ? 1 : 0);
      const ay = (this.keys.has('KeyI') ? 1 : 0) - (this.keys.has('KeyK') ? 1 : 0);
      p2.aimStick = ax !== 0 || ay !== 0;
      p2.ax = ax;
      p2.ay = ay;
      p2.fireHeld = p2.aimStick;
      p2.superEdge = this.superQueued.has('KeyU') || this.superQueued.has('ShiftRight');
    }
    this.superQueued.clear();
  }

  updatePlayer(p, dt) {
    tangentBasis(p.normal, p.screenUp, p.screenRight);
    const autoAim = (this.bot && p.index === 0) || this.attract;
    if (autoAim) this.botThink(p);
    else p.botAiming = false;
    const mag = Math.hypot(p.ix, p.iy);
    const scale = mag > 1 ? 1 / mag : 1;
    const ix = p.ix * scale;
    const iy = p.iy * scale;
    this._n0.copy(p.normal);
    if (mag > 0.08) {
      p.moveHeading.copy(p.screenRight).multiplyScalar(ix).addScaledVector(p.screenUp, iy);
      p.moveHeading.projectOnPlane(p.normal).normalize();
      moveOnSurface(this.surface, p.pos, p.moveHeading, 9.5, dt, 'slide');
    } else {
      projectPoint(this.surface, p.pos, p.pos);
    }
    if (p.kick.lengthSq() > 0.05) {
      p.kick.projectOnPlane(this.surface.result.normal);
      const kickSpeed = Math.min(9, p.kick.length());
      if (kickSpeed > 0.2) {
        this._move.copy(p.kick).multiplyScalar(1 / p.kick.length());
        moveOnSurface(this.surface, p.pos, this._move, kickSpeed, dt, 'slide');
      }
      p.kick.multiplyScalar(Math.exp(-12 * dt));
      if (p.kick.lengthSq() < 0.04) p.kick.set(0, 0, 0);
    }
    transportVector(this._n0, this.surface.result.normal, p.screenUp);
    transportVector(this._n0, this.surface.result.normal, p.aim);
    p.normal.copy(this.surface.result.normal);
    tangentBasis(p.normal, p.screenUp, p.screenRight);
    this._aimWant.copy(p.aim);
    if (p.botAiming) this._aimWant.copy(p.botAim);
    else if (p.aimStick) {
      const am = Math.hypot(p.ax, p.ay) || 1;
      this._aimWant.copy(p.screenRight).multiplyScalar(p.ax / am).addScaledVector(p.screenUp, p.ay / am);
    } else if (p.index === 0) this.aimFromPointer(p, this._aimWant);
    this._aimWant.projectOnPlane(p.normal);
    if (this._aimWant.lengthSq() < 1e-6) this._aimWant.copy(p.screenUp);
    this._aimWant.normalize();
    if (autoAim) this.steerAim(p, this._aimWant, dt);
    else p.aim.copy(this._aimWant);
    if (p.invuln > 0) p.invuln -= dt;
    if (p.shield > 0) p.shield -= dt;
    if (p.boost > 0) p.boost -= dt;
    if (p.superEdge && !this.rules.hardcore && p.super >= 100 && !this.attract) {
      p.super = 0;
      this.castSuper(p);
    }
    p.superEdge = false;
    p.fireCd -= dt;
    const interval = (this.rules.weapon === 'sniper' ? 0.48 : 0.1) * (p.boost > 0 ? 0.72 : 1);
    if (p.fireHeld && p.fireCd <= 0 && this.canFire(p)) {
      p.fireCd = interval;
      this.fireBurst(p);
    }
    if (this.rules.scorpion) this.dropTrail(p, 1.15, true);
    else if (mag > 0.2 && Math.random() < 0.7) this.dropTrail(p, 0.22, false);
  }

  botThink(p) {
    const e = this.nearestEnemy(p.pos, (o) => o.hurts);
    p.botAiming = true;
    if (!e) {
      p.ix = Math.sin(this.time * 0.8);
      p.iy = Math.cos(this.time * 0.6);
      p.fireHeld = false;
      p.botAim.copy(p.screenUp);
      return;
    }
    this._to.copy(e.pos).sub(p.pos).projectOnPlane(p.normal);
    const dist = this._to.length();
    if (dist > 1e-4) this._to.multiplyScalar(1 / dist);
    p.botAim.copy(this._to);
    this._side.crossVectors(p.normal, this._to).normalize();
    if (dist < 2.15) this._move.copy(this._to).multiplyScalar(-1).addScaledVector(this._side, 1.1);
    else if (dist < 4.2) this._move.copy(this._side).addScaledVector(this._to, 0.35);
    else this._move.copy(this._to);
    this._move.projectOnPlane(p.normal);
    if (this._move.lengthSq() > 1e-6) this._move.normalize();
    p.ix = this._move.dot(p.screenRight);
    p.iy = this._move.dot(p.screenUp);
    p.fireHeld = dist < 18 && !this.rules.pacifism && !this.rules.scorpion;
    if (p.super >= 100 && dist < 3.4) p.superEdge = true;
  }

  aimFromPointer(p, out) {
    const rect = this.canvas.getBoundingClientRect();
    this._ndc.x = ((this.pointer.x - rect.left) / rect.width) * 2 - 1;
    this._ndc.y = -((this.pointer.y - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this._ndc, this.camera);
    this._plane.setFromNormalAndCoplanarPoint(p.normal, p.pos);
    if (!this.raycaster.ray.intersectPlane(this._plane, this._hit)) return;
    this._to.copy(this._hit).sub(p.pos).projectOnPlane(p.normal);
    if (this._to.lengthSq() > 0.04) out.copy(this._to);
  }

  steerAim(p, desired, dt) {
    p.aim.projectOnPlane(p.normal);
    if (p.aim.lengthSq() < 1e-8) {
      p.aim.copy(desired);
      return;
    }
    p.aim.normalize();
    const sin = this._axis.crossVectors(p.aim, desired).dot(p.normal);
    const cos = Math.min(1, Math.max(-1, p.aim.dot(desired)));
    const ang = Math.atan2(sin, cos);
    const step = Math.min(16 * dt, Math.max(-16 * dt, ang));
    if (Math.abs(step) < 1e-5) return;
    this._q.setFromAxisAngle(p.normal, step);
    p.aim.applyQuaternion(this._q).normalize();
  }

  canFire(p) {
    if (p.down) return false;
    if (this.rules.pacifism || this.rules.scorpion) return false;
    if (p.ammo != null && p.ammo <= 0) return false;
    if (this.rules.king && this.zone && p.pos.distanceTo(this.zone.pos) > 4.15) return false;
    return true;
  }

  fireBurst(p) {
    if (p.ammo != null) p.ammo -= 1;
    if (this.rules.weapon === 'sniper') {
      this.spawnBullet({
        pos: p.pos, normal: p.normal, heading: p.aim, speed: 50, life: 1.15,
        radius: 0.46, damage: 5, color: 0xfff1a8, friendly: true, owner: p,
      });
    } else {
      this.spawnBullet({
        pos: p.pos, normal: p.normal, heading: p.aim, speed: 36, life: 0.62,
        radius: 0.16, damage: 1, color: 0xfff6c8, friendly: true, owner: p, stretch: 6.2,
      });
      this.spawnBullet({
        pos: p.pos, normal: p.normal, heading: this.spread(p, 0.1), speed: 27, life: 0.42,
        radius: 0.14, damage: 1, color: 0xffe29a, friendly: true, owner: p, stretch: 4.2,
      });
      this.spawnBullet({
        pos: p.pos, normal: p.normal, heading: this.spread(p, -0.1), speed: 27, life: 0.42,
        radius: 0.14, damage: 1, color: 0xffe29a, friendly: true, owner: p, stretch: 4.2,
      });
    }
    p.kick.addScaledVector(p.aim, -4.6);
    if (p.kick.lengthSq() > 81) p.kick.setLength(9);
    this.flexImpulse(p.pos, 1.6, 4.6);
    this.addRipple(p.pos, 0.1, 11, 0.75);
    this.sfx.shoot();
    this.burst(p.pos, 0xcff8ff, 2, 1.2);
  }

  spread(p, amount) {
    this._side.crossVectors(p.normal, p.aim).normalize();
    return this._a.copy(p.aim).addScaledVector(this._side, amount).normalize();
  }

  spawnBullet(spec) {
    const b = this.bulletPool.pop() || {
      pos: new THREE.Vector3(), heading: new THREE.Vector3(), normal: new THREE.Vector3(),
    };
    b.alive = true;
    b.pos.copy(spec.pos).addScaledVector(spec.normal, 0.16);
    projectPoint(this.surface, b.pos, b.pos);
    b.normal.copy(this.surface.result.normal);
    b.heading.copy(spec.heading).projectOnPlane(b.normal).normalize();
    if (b.heading.lengthSq() < 1e-6) b.heading.copy(spec.heading).normalize();
    b.speed = spec.speed;
    b.life = spec.life;
    b.radius = spec.radius;
    b.damage = spec.damage;
    b.color = spec.color;
    b.friendly = !!spec.friendly;
    b.owner = spec.owner || null;
    b.reflected = !!spec.reflected;
    b.steer = spec.steer || 0;
    b.stretch = spec.stretch || 1;
    this.bullets.push(b);
    return b;
  }

  castSuper(p) {
    const id = this.loadout?.super || 'bomb';
    this.sfx.super();
    this.shake = Math.min(1, this.shake + 0.35);
    if (id === 'shield') {
      p.shield = 4.4;
      p.invuln = Math.max(p.invuln, 0.2);
      return;
    }
    if (id === 'turret') {
      const t = this.trySpawn('turret', { pos: p.pos.clone(), cap: 6, minDist: 0 });
      if (t) {
        t.duration = 8;
        t.owner = p;
        t.hurts = false;
      }
      return;
    }
    if (id === 'missiles') {
      for (let i = 0; i < 10; i += 1) {
        const dir = this.spread(p, (i - 4.5) * 0.18);
        this.spawnBullet({
          pos: p.pos, normal: p.normal, heading: dir, speed: 22, life: 2.4,
          radius: 0.2, damage: 1, color: 0xfff1a8, friendly: true, owner: p, steer: 4.5,
        });
      }
      return;
    }
    this.spawnRing(p.pos, p.normal, 0xbff7ff, 6.2);
    const victims = this.enemies.filter((e) => e.alive && e.hurts && e.pos.distanceTo(p.pos) < 6.2);
    for (const e of victims) this.killEnemy(e, { player: p });
  }

  updateDrone(p, dt) {
    if (this.rules.hardcore || !p.droneMesh || !this.loadout?.drone) {
      if (p.droneMesh) p.droneMesh.visible = false;
      return;
    }
    const rank = Math.max(1, Math.min(4, this.loadout.rank || 1));
    const kind = this.loadout.drone;
    p.droneMesh.visible = true;
    const pos = p.droneMesh.position;
    if (kind === 'collect') {
      const g = this.nearestGeom(p.pos, 6 + rank * 2.2);
      if (g) {
        this._to.copy(g.pos).sub(pos);
        if (this._to.lengthSq() > 1e-4) {
          this._to.normalize();
          pos.addScaledVector(this._to, (8 + rank * 2) * dt);
        }
      } else pos.lerp(p.pos, 1 - Math.exp(-2 * dt));
      projectPoint(this.surface, pos, pos);
      if (g && pos.distanceTo(g.pos) < 0.65 + rank * 0.12) this.collectGeom(g, p);
    } else if (kind === 'ram') {
      const target = this.nearestEnemy(p.pos, (o) => o.hurts && o.pos.distanceTo(p.pos) < 7 + rank * 2);
      if (target) {
        this._to.copy(target.pos).sub(pos).normalize();
        pos.addScaledVector(this._to, (13 + rank * 3) * dt);
        projectPoint(this.surface, pos, pos);
        if (pos.distanceTo(target.pos) < target.radius + 0.28) this.killEnemy(target, { player: p });
      } else {
        pos.copy(p.pos).addScaledVector(p.aim, -0.9);
        projectPoint(this.surface, pos, pos);
      }
    } else if (kind === 'sweep') {
      p.droneAngle += (2.3 + rank * 0.55) * dt;
      const rad = 1.15 + rank * 0.12;
      pos.copy(p.pos)
        .addScaledVector(p.screenRight, Math.cos(p.droneAngle) * rad)
        .addScaledVector(p.screenUp, Math.sin(p.droneAngle) * rad);
      projectPoint(this.surface, pos, pos);
      for (const e of this.enemies) {
        if (e.alive && e.hurts && e.pos.distanceTo(pos) < e.radius + 0.32) this.killEnemy(e, { player: p });
      }
      for (const g of this.geoms) {
        if (g.alive && g.pos.distanceTo(pos) < 0.55) this.collectGeom(g, p);
      }
    } else {
      const back = kind === 'defend' ? 1 : -0.85;
      pos.copy(p.pos).addScaledVector(p.aim, back);
      projectPoint(this.surface, pos, pos);
    }
    const n = this.surface.result.normal;
    this.align(p.droneMesh, pos, n, kind === 'sweep' ? p.screenRight : p.aim);
    if (kind === 'snipe') {
      p.snipeCd -= dt;
      const gap = [0.9, 0.72, 0.55, 0.5][rank - 1];
      const rays = rank >= 4 ? 3 : rank === 3 ? 2 : 1;
      if (p.snipeCd <= 0) {
        const targets = this.enemies.filter((e) => e.alive && e.hurts).sort((a, b) => a.pos.distanceToSquared(pos) - b.pos.distanceToSquared(pos));
        if (targets.length) {
          p.snipeCd = gap;
          for (let i = 0; i < Math.min(rays, targets.length); i += 1) {
            this.lasers.push({ a: pos.clone(), b: targets[i].pos.clone(), life: 0.08, max: 0.08 });
            this.killEnemy(targets[i], { player: p });
          }
        }
      }
    } else if ((kind === 'attack' || kind === 'defend') && p.fireHeld && this.canFire(p)) {
      p.snipeCd -= dt;
      const gap = Math.max(0.08, 0.18 - rank * 0.025);
      if (p.snipeCd <= 0) {
        p.snipeCd = gap;
        const dir = kind === 'defend' ? this._to.copy(p.aim).multiplyScalar(-1) : p.aim;
        const shots = rank;
        for (let i = 0; i < shots; i += 1) {
          const spread = (i - (shots - 1) / 2) * (kind === 'defend' ? 0.12 : 0.06);
          const heading = this._a.copy(dir);
          this._side.crossVectors(p.normal, dir).normalize();
          heading.addScaledVector(this._side, spread).normalize();
          this.spawnBullet({
            pos, normal: p.normal, heading, speed: 32, life: 0.5,
            radius: 0.14, damage: 1, color: kind === 'defend' ? 0xc7b7ff : 0xff8d9a,
            friendly: true, owner: p,
          });
        }
      }
    }
  }

  updateZone(dt) {
    this.zone.cd -= dt;
    if (this.zone.cd <= 0) {
      this.zone.cd = 1.4 + Math.random();
      this._q.setFromAxisAngle(this.zone.normal, (Math.random() - 0.5) * 2.2);
      this.zone.heading.applyQuaternion(this._q);
    }
    moveOnSurface(this.surface, this.zone.pos, this.zone.heading, 3.3, dt, 'reflect');
    this.zone.normal.copy(this.surface.result.normal);
  }

  updateRelics(dt) {
    if (this.rules.hardcore || this.rules.pacifism || this.level.relics === false) return;
    if (this.level.objective?.kind === 'gates') return;
    this.relicAcc += dt;
    if (this.relicAcc > 17) {
      this.relicAcc = 0;
      this.spawnRelic();
    }
    for (const [id, group] of this.relicGroups) {
      group.left -= dt;
      if (group.left <= 0) {
        this.relicGroups.delete(id);
        for (const e of this.enemies) {
          if (e.alive && e.relic === id) this.killEnemy(e, { silent: true });
        }
      }
    }
  }

  spawnRelic() {
    const id = ++this.relicSeq;
    const center = new THREE.Vector3();
    this.spawnAway(center, 5);
    projectPoint(this.surface, center, center);
    const n = this.surface.result.normal.clone();
    const u = new THREE.Vector3();
    initialScreenUp(n, u);
    const v = new THREE.Vector3().crossVectors(n, u).normalize();
    let made = 0;
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const pos = center.clone().addScaledVector(u, Math.cos(a) * 1.35).addScaledVector(v, Math.sin(a) * 1.35);
      const e = this.trySpawn('relic', { pos, cap: 24, minDist: 0 });
      if (e) {
        e.relic = id;
        e.hurts = false;
        made += 1;
      }
    }
    if (made) this.relicGroups.set(id, { need: made, left: 8 });
  }

  updateSpawnList(dt) {
    if (!this.spawns) return;
    for (const s of this.spawns) {
      if (this.time < s.t) continue;
      if (s.once) {
        if (!s.done) {
          s.done = true;
          this.trySpawn(s.type, s);
        }
        continue;
      }
      if (this.time > (s.until ?? 9999)) continue;
      s.acc += dt;
      let guard = 0;
      while (s.acc >= s.every && guard < 4) {
        s.acc -= s.every;
        guard += 1;
        this.trySpawn(s.type, s);
      }
    }
  }

  trySpawn(type, opts = {}) {
    const st = STATS[type];
    if (!st) return null;
    if (this.enemies.length > 84) this.compactEnemies();
    if (opts.cap && this.countAlive(type) >= opts.cap) return null;
    if (this.countAlive() >= 70 && !st.boss && !opts.boss) return null;
    const e = this.enemyPool.pop() || this.createEnemy();
    this.resetEnemy(e);
    e.type = type;
    e.alive = true;
    e.hp = opts.hp ?? st.hp;
    e.maxHp = e.hp;
    e.speed = st.speed;
    e.radius = st.radius;
    e.score = opts.score ?? st.score;
    e.geoms = st.geoms;
    e.hurts = st.hurts !== false;
    e.sep = !!st.sep && !opts.child;
    e.color = st.color;
    e.boss = !!(opts.boss || st.boss);
    e.child = !!opts.child;
    if (e.child) {
      e.score = 10;
      e.geoms = 1;
      e.radius = 0.3;
      e.speed = 8;
    }
    if (opts.pos) {
      e.pos.copy(opts.pos);
      projectPoint(this.surface, e.pos, e.pos);
    } else this.spawnAway(e.pos, opts.minDist ?? 4.8);
    e.normal.copy(this.surface.result.normal);
    e.heading.crossVectors(e.normal, this._up);
    if (e.heading.lengthSq() < 1e-6) e.heading.set(1, 0, 0);
    e.heading.normalize();
    this._q.setFromAxisAngle(e.normal, Math.random() * Math.PI * 2);
    e.heading.applyQuaternion(this._q).normalize();
    e.phase = Math.random() * Math.PI * 2;
    e.cd = 0.2 + Math.random() * 0.6;
    e.mesh = this.acquireMesh(type);
    const base = e.mesh.userData.baseScale || 1;
    e.mesh.scale.setScalar(base * (e.child ? 0.62 : 1));
    if (type === 'snake') {
      const count = Math.min(14, opts.segments || 8);
      e.segCount = count;
      if (!e.segments) e.segments = [];
      while (e.segments.length < count) {
        e.segments.push({ pos: new THREE.Vector3(), normal: new THREE.Vector3() });
      }
      for (let i = 0; i < count; i += 1) {
        e.segments[i].pos.copy(e.pos);
        e.segments[i].normal.copy(e.normal);
      }
    }
    if (type === 'bossGravity') e.active = true;
    if (type === 'mine') e.arm = 0.5;
    if (e.boss) this.seenBoss = true;
    this.enemies.push(e);
    return e;
  }

  createEnemy() {
    return {
      alive: false,
      type: '',
      pos: new THREE.Vector3(),
      heading: new THREE.Vector3(1, 0, 0),
      normal: new THREE.Vector3(0, 1, 0),
      mesh: null,
      segments: null,
    };
  }

  resetEnemy(e) {
    e.age = 0;
    e.fed = 0;
    e.stun = 0;
    e.coil = 0;
    e.active = false;
    e.consumed = 0;
    e.arm = 0;
    e.mode = 'aim';
    e.cd = 0;
    e.phase = 0;
    e.relic = 0;
    e.child = false;
    e.boss = false;
    e.slowT = 0;
    e.duration = 0;
    e.locked = false;
    e.hit = 0;
    e.segCount = 0;
    e.mark = 0;
    e.mark2 = 0;
    e.splitStage = 0;
    e.trailT = 0;
    e.owner = null;
  }

  countAlive(type) {
    let n = 0;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (!type || e.type === type) n += 1;
    }
    return n;
  }

  acquireMesh(type) {
    let pool = this.meshPools.get(type);
    if (!pool) {
      pool = [];
      this.meshPools.set(type, pool);
    }
    const mesh = pool.pop() || makeUnit(type);
    if (mesh.userData.baseScale == null) mesh.userData.baseScale = mesh.scale.x || 1;
    mesh.visible = true;
    mesh.userData.ang = Math.random() * Math.PI;
    if (!mesh.parent) this.world.add(mesh);
    return mesh;
  }

  releaseMesh(type, mesh) {
    mesh.visible = false;
    let pool = this.meshPools.get(type);
    if (!pool) {
      pool = [];
      this.meshPools.set(type, pool);
    }
    pool.push(mesh);
  }

  spawnAway(target, minDist) {
    let bestD = -1;
    for (let i = 0; i < 16; i += 1) {
      randomSurfacePoint(this.surface, this._to);
      let d = 99;
      for (const p of this.players) {
        if (!p.active || p.down) continue;
        d = Math.min(d, this._to.distanceTo(p.pos));
      }
      if (d >= minDist) {
        target.copy(this._to);
        return target;
      }
      if (d > bestD) {
        bestD = d;
        this._best.copy(this._to);
      }
    }
    target.copy(this._best);
    return target;
  }

  project(pos, target) {
    return projectPoint(this.surface, pos, target);
  }

  move(e, dt, bounce = 'reflect') {
    const bounced = moveOnSurface(this.surface, e.pos, e.heading, Math.max(0, e.speed || 0), dt, bounce);
    e.normal.copy(this.surface.result.normal);
    return bounced;
  }

  yaw(e, angle) {
    if (!angle) return;
    this._q.setFromAxisAngle(e.normal, angle);
    e.heading.applyQuaternion(this._q);
    e.heading.projectOnPlane(e.normal);
    if (e.heading.lengthSq() > 1e-8) e.heading.normalize();
  }

  seek(e, target, turn, dt) {
    this._to.copy(target).sub(e.pos).projectOnPlane(e.normal);
    if (this._to.lengthSq() < 1e-8) return;
    this._to.normalize();
    e.heading.lerp(this._to, 1 - Math.exp(-turn * dt));
    e.heading.projectOnPlane(e.normal);
    if (e.heading.lengthSq() < 1e-8) e.heading.copy(this._to);
    else e.heading.normalize();
  }

  cardinalToward(e, target) {
    this._axis.set(1, 0, 0).projectOnPlane(e.normal);
    if (this._axis.lengthSq() < 1e-4) this._axis.set(0, 0, 1).projectOnPlane(e.normal);
    this._axis.normalize();
    this._side.crossVectors(e.normal, this._axis).normalize();
    this._to.copy(target).sub(e.pos).projectOnPlane(e.normal);
    const cu = this._to.dot(this._axis);
    const cv = this._to.dot(this._side);
    if (Math.abs(cu) >= Math.abs(cv)) e.heading.copy(this._axis).multiplyScalar(Math.sign(cu) || 1);
    else e.heading.copy(this._side).multiplyScalar(Math.sign(cv) || 1);
  }

  radial(pos, normal, count, speed, color) {
    this._axis.crossVectors(normal, Math.abs(normal.y) > 0.85 ? new THREE.Vector3(1, 0, 0) : this._up);
    if (this._axis.lengthSq() < 1e-6) this._axis.set(1, 0, 0);
    this._axis.normalize();
    this._side.crossVectors(normal, this._axis).normalize();
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * Math.PI * 2;
      const heading = this._a.copy(this._axis).multiplyScalar(Math.cos(a)).addScaledVector(this._side, Math.sin(a));
      this.spawnBullet({
        pos, normal, heading, speed, life: 2.2, radius: 0.22, damage: 1,
        color, friendly: false, owner: null,
      });
    }
  }

  nearestPlayer(pos) {
    let best = null;
    let d = Infinity;
    for (const p of this.players) {
      if (!p.active || p.down) continue;
      const dd = p.pos.distanceToSquared(pos);
      if (dd < d) { d = dd; best = p; }
    }
    return best || this.players[0];
  }

  nearestEnemy(pos, pred) {
    let best = null;
    let d = Infinity;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (pred && !pred(e)) continue;
      const dd = e.pos.distanceToSquared(pos);
      if (dd < d) { d = dd; best = e; }
    }
    return best;
  }

  nearestGeom(pos, maxDist) {
    let best = null;
    let d = maxDist * maxDist;
    for (const g of this.geoms) {
      if (!g.alive || g.kind === 'ammo') continue;
      const dd = g.pos.distanceToSquared(pos);
      if (dd < d) { d = dd; best = g; }
    }
    return best;
  }

  playerNear(pos, radius) {
    const r2 = radius * radius;
    return this.players.some((p) => p.active && !p.down && p.pos.distanceToSquared(pos) <= r2);
  }

  updateWells(dt) {
    for (const w of this.enemies) {
      if (!w.alive || !w.active) continue;
      if (w.type !== 'well' && w.type !== 'bossGravity' && !(w.type === 'bossCore' && w.phase === 2)) continue;
      for (const e of this.enemies) {
        if (!e.alive || e === w || !e.hurts) continue;
        this.pull(e.pos, e.normal, w.pos, dt, 13);
        if (e.pos.distanceTo(w.pos) < 0.9) {
          w.consumed += 1;
          this.killEnemy(e, { silent: true });
        }
      }
      for (const p of this.players) {
        if (!p.active || p.down) continue;
        const n0 = this._n0.copy(p.normal);
        this.pull(p.pos, p.normal, w.pos, dt, 12);
        transportVector(n0, this.surface.result.normal, p.screenUp);
        transportVector(n0, this.surface.result.normal, p.aim);
        p.normal.copy(this.surface.result.normal);
      }
      for (const b of this.bullets) {
        if (!b.alive) continue;
        if (b.pos.distanceTo(w.pos) < 8) {
          this._to.copy(w.pos).sub(b.pos).projectOnPlane(b.normal);
          if (this._to.lengthSq() > 1e-6) {
            this._to.normalize();
            b.heading.lerp(this._to, 0.12).normalize();
          }
        }
      }
      for (const g of this.geoms) {
        if (!g.alive) continue;
        if (g.pos.distanceTo(w.pos) < 0.8) {
          g.alive = false;
          w.consumed += 1;
        } else this.pull(g.pos, g.normal || this._up, w.pos, dt, 10);
      }
    }
  }

  pull(pos, normal, target, dt, power) {
    const d = pos.distanceTo(target);
    if (d > 8 || d < 0.05) return;
    const speed = power * (1 - d / 8) ** 2;
    this._to.copy(target).sub(pos).projectOnPlane(normal);
    if (this._to.lengthSq() < 1e-6) return;
    this._to.normalize();
    moveOnSurface(this.surface, pos, this._to, speed, dt, 'slide');
  }

  updateBullets(dt) {
    let w = 0;
    for (let i = 0; i < this.bullets.length; i += 1) {
      const b = this.bullets[i];
      if (!b.alive) { this.bulletPool.push(b); continue; }
      b.life -= dt;
      if (b.steer) {
        const target = this.nearestEnemy(b.pos, (o) => o.hurts);
        if (target) {
          this._to.copy(target.pos).sub(b.pos).projectOnPlane(b.normal);
          if (this._to.lengthSq() > 1e-6) {
            this._to.normalize();
            b.heading.lerp(this._to, 1 - Math.exp(-b.steer * dt)).normalize();
          }
        }
      }
      const bounced = moveOnSurface(this.surface, b.pos, b.heading, b.speed, dt, 'slide');
      b.normal.copy(this.surface.result.normal);
      if (b.life <= 0 || bounced) b.alive = false;
      if (!b.alive) this.bulletPool.push(b);
      else this.bullets[w++] = b;
    }
    this.bullets.length = w;
  }

  updateGeoms(dt) {
    let w = 0;
    for (const g of this.geoms) {
      if (!g.alive) { this.geomPool.push(g); continue; }
      g.life -= dt;
      if (g.speed > 0) {
        moveOnSurface(this.surface, g.pos, g.heading, g.speed, dt, 'slide');
        g.normal.copy(this.surface.result.normal);
        g.speed *= Math.exp(-2.4 * dt);
      } else projectPoint(this.surface, g.pos, g.pos);
      if (g.life <= 0) g.alive = false;
      if (!g.alive) this.geomPool.push(g);
      else this.geoms[w++] = g;
    }
    this.geoms.length = w;
    if (this.geoms.length > 200) {
      const old = this.geoms.shift();
      old.alive = false;
      this.geomPool.push(old);
    }
  }

  separate() {
    const list = this.enemies;
    for (let i = 0; i < list.length; i += 1) {
      const a = list[i];
      if (!a.alive || !a.sep) continue;
      for (let j = i + 1; j < list.length; j += 1) {
        const b = list[j];
        if (!b.alive || !b.sep) continue;
        const min = (a.radius + b.radius) * 0.82;
        const dx = b.pos.x - a.pos.x;
        const dy = b.pos.y - a.pos.y;
        const dz = b.pos.z - a.pos.z;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > min * min || d2 < 1e-8) continue;
        const d = Math.sqrt(d2);
        const push = (min - d) * 0.35;
        a.pos.x -= (dx / d) * push;
        a.pos.y -= (dy / d) * push;
        a.pos.z -= (dz / d) * push;
        b.pos.x += (dx / d) * push;
        b.pos.y += (dy / d) * push;
        b.pos.z += (dz / d) * push;
      }
    }
  }

  collide() {
    for (const b of this.bullets) {
      if (!b.alive) continue;
      if (!b.friendly) {
        for (const p of this.players) {
          if (!p.active || p.down) continue;
          if (b.pos.distanceTo(p.pos) < p.radius + b.radius) {
            b.alive = false;
            if (p.shield > 0) this.burst(p.pos, 0xbff7ff, 4, 2);
            else this.killPlayer(p);
          }
        }
        continue;
      }
      for (const e of this.enemies) {
        if (!e.alive || !b.alive) continue;
        if (e.type === 'snake') {
          this.hitSnake(e, b);
          continue;
        }
        if (e.type === 'gate' || e.type === 'goldgate') {
          this.hitGateBullet(e, b);
          continue;
        }
        if (b.pos.distanceTo(e.pos) > e.radius + b.radius + 0.05) continue;
        if (e.type === 'well' || e.type === 'bossGravity' || (e.type === 'bossCore' && e.phase === 2)) {
          this.hitWell(e, b);
          continue;
        }
        if (e.type === 'repulsor' || e.type === 'bossRhino') {
          const along = this._to.copy(b.pos).sub(e.pos).dot(e.heading);
          if (along > -0.02) {
            b.alive = false;
            e.slowT = 0.28;
            e.hit = 0.06;
            continue;
          }
        }
        if (e.type === 'relic' || e.hurts || e.type === 'turret' || e.type === 'mine' || e.type === 'miner') {
          if (e.type === 'mine') {
            this.detonateMine(e, false);
            b.alive = false;
            continue;
          }
          if (!e.hurts && e.type !== 'relic' && e.type !== 'miner') continue;
          b.alive = false;
          e.hp -= b.damage;
          e.hit = 0.08;
          if (e.hp <= 0) this.killEnemy(e, { player: b.owner, reflected: b.reflected });
        }
      }
    }
    for (const p of this.players) {
      if (!p.active || p.down) continue;
      for (const e of this.enemies) {
        if (!e.alive) continue;
        if (e.type === 'gate' || e.type === 'goldgate') {
          this.touchGate(p, e);
          continue;
        }
        if (e.type === 'mine') {
          if (e.arm <= 0 && p.pos.distanceTo(e.pos) < p.radius + e.radius) this.detonateMine(e, true, p);
          continue;
        }
        if (e.type === 'snake') {
          let hit = p.pos.distanceTo(e.pos) < p.radius + e.radius;
          if (!hit && e.segments) {
            for (let i = 1; i < e.segCount; i += 1) {
              if (p.pos.distanceTo(e.segments[i].pos) < p.radius + 0.32) { hit = true; break; }
            }
          }
          if (hit) this.touchEnemy(p, e);
          continue;
        }
        if (!e.hurts) continue;
        if (p.pos.distanceTo(e.pos) < p.radius + e.radius * 0.86) this.touchEnemy(p, e);
      }
      const magnet = 0.7 + Math.min(1.3, p.multiplier * 0.012);
      for (const g of this.geoms) {
        if (!g.alive) continue;
        if (p.pos.distanceTo(g.pos) < p.radius + magnet) {
          if (g.kind === 'ammo') {
            g.alive = false;
            if (p.ammo != null) p.ammo += 10;
            this.sfx.geom(4);
          } else this.collectGeom(g, p);
        }
      }
      if (this.rules.scorpion) {
        for (const t of this.trails) {
          if (!t.hot || t.owner !== p) continue;
          for (const e of this.enemies) {
            if (e.alive && e.hurts && e.pos.distanceTo(t.pos) < e.radius + 0.28) this.killEnemy(e, { player: p });
          }
        }
      }
    }
    for (const e of this.enemies) {
      if (!e.alive || e.type !== 'gear') continue;
      for (const g of this.geoms) {
        if (!g.alive || g.kind === 'ammo') continue;
        if (e.pos.distanceTo(g.pos) < 0.62) {
          g.alive = false;
          e.fed += 1;
          e.hit = 0.05;
          if (e.fed >= 6) this.killEnemy(e, { player: this.nearestPlayer(e.pos) });
        }
      }
    }
  }

  hitSnake(e, b) {
    const n = e.segCount || 1;
    for (let i = 0; i < n; i += 1) {
      const pos = i === 0 ? e.pos : e.segments[i].pos;
      const rad = i === 0 ? e.radius : 0.34;
      if (b.pos.distanceTo(pos) < rad + b.radius) {
        b.alive = false;
        if (i === 0) {
          e.hp -= b.damage;
          e.hit = 0.08;
          if (e.hp <= 0) this.killEnemy(e, { player: b.owner, reflected: b.reflected });
        }
        return;
      }
    }
  }

  hitGateBullet(e, b) {
    const half = 1.35;
    const along = this._to.copy(b.pos).sub(e.pos).dot(e.heading);
    const axial = this._a.copy(e.pos).addScaledVector(e.heading, along);
    const lateral = b.pos.distanceTo(axial);
    if (Math.abs(along) > half + 0.3 || lateral > 0.55) return;
    if (Math.abs(along) > half * 0.72) {
      b.alive = false;
      return;
    }
    if (b.reflected) {
      b.alive = false;
      return;
    }
    const face = this._side.crossVectors(e.normal, e.heading).normalize();
    b.heading.reflect(face);
    b.heading.projectOnPlane(e.normal).normalize();
    b.reflected = true;
    b.color = 0xffe38a;
    b.pos.addScaledVector(b.heading, 0.25);
  }

  hitWell(e, b) {
    if (e.type === 'well' && !e.active) {
      e.active = true;
      b.alive = false;
      this.sfx.boom(false);
      return;
    }
    const close = this.playerNear(e.pos, 3.25);
    if (!close) {
      b.alive = false;
      e.consumed += 1;
      return;
    }
    b.alive = false;
    e.hp -= b.damage;
    e.hit = 0.08;
    e.consumed += 1;
    if (e.hp <= 0) this.killEnemy(e, { player: b.owner, reflected: b.reflected });
  }

  touchGate(p, e) {
    const half = 1.35;
    const endA = this._a.copy(e.pos).addScaledVector(e.heading, half);
    const endB = this._b.copy(e.pos).addScaledVector(e.heading, -half);
    if (p.pos.distanceTo(endA) < 0.5 || p.pos.distanceTo(endB) < 0.5) {
      this.killPlayer(p);
      return;
    }
    const along = this._to.copy(p.pos).sub(e.pos).dot(e.heading);
    const axial = this._axis.copy(e.pos).addScaledVector(e.heading, THREE.MathUtils.clamp(along, -half, half));
    if (Math.abs(along) < half * 0.58 && p.pos.distanceTo(axial) < 0.38) this.passGate(p, e);
  }

  passGate(p, e) {
    if (this.time - this.lastGate < 2.15) this.gateCombo += 1;
    else this.gateCombo = 1;
    this.lastGate = this.time;
    this.gatesPassed += 1;
    this.sfx.gate();
    this.spawnRing(e.pos, e.normal, e.color, 3.4);
    const near = this.enemies.filter((o) => o.alive && o !== e && o.hurts && o.pos.distanceTo(e.pos) < 3.35);
    this.killEnemy(e, { player: p, combo: this.gateCombo });
    for (const o of near) this.killEnemy(o, { player: p, combo: this.gateCombo });
    if (!this.rules.hardcore) p.super = Math.min(100, p.super + 16);
  }

  touchEnemy(p, e) {
    if (p.shield > 0) {
      this.killEnemy(e, { player: p });
      return;
    }
    if (p.invuln > 0) return;
    this.killPlayer(p);
  }

  detonateMine(e, harmPlayer, player) {
    if (!e.alive) return;
    const near = this.enemies.filter((o) => o.alive && o !== e && o.hurts && o.pos.distanceTo(e.pos) < 2.25);
    this.killEnemy(e, { silent: true });
    this.burst(e.pos, 0xff4455, 12, 4);
    this.sfx.boom(false);
    for (const o of near) this.killEnemy(o, { player: player || this.nearestPlayer(e.pos) });
    if (harmPlayer && player) this.killPlayer(player);
  }

  killPlayer(p) {
    if (!p.active || p.down) return;
    if (p.invuln > 0 || p.shield > 0) return;
    this.sfx.hurt();
    this.shake = 0.7;
    this.hitFlash = 1;
    this.burst(p.pos, 0xd9ffff, 16, 5);
    p.multiplier = 1;
    if (this.god) {
      p.invuln = 1.3;
      return;
    }
    p.lives -= 1;
    this.deaths += 1;
    p.invuln = 2.5;
    p.kick.set(0, 0, 0);
    this.spawnAway(p.pos, 6);
    p.normal.copy(this.surface.result.normal);
    initialScreenUp(p.normal, p.screenUp);
    if (p.lives <= 0) {
      p.down = true;
      p.mesh.visible = false;
      const anyone = this.players.some((o) => o.active && !o.down);
      if (!anyone) this.onAllDown();
    }
  }

  onAllDown() {
    if (this.attract) return;
    if (this.level.alwaysScore) this.endRun('win');
    else if (this.level.objective?.kind === 'score' && this.score >= (this.level.stars?.[0] || 0)) this.endRun('win');
    else this.endRun('lose');
  }

  killEnemy(e, ctx = {}) {
    if (!e || !e.alive) return;
    e.alive = false;
    if (e.relic && !ctx.silent) this.noteRelic(e);
    if (ctx.silent) return;
    const player = ctx.player || this.nearestPlayer(e.pos);
    const mult = Math.max(1, player?.multiplier || 1);
    const combo = ctx.combo || 1;
    let gained = (e.score || 0) * mult * combo * (ctx.reflected ? 4.5 : 1);
    if ((e.type === 'well' || e.type === 'bossGravity' || (e.type === 'bossCore' && e.active)) && e.consumed) {
      gained += e.consumed * 150 * mult;
    }
    if (gained) {
      this.score += gained;
      this.popup(e.pos, `+${Math.floor(gained)}`, ctx.reflected ? '#ffe38a' : '#e7fbff');
    }
    const gems = (e.type === 'well' || e.type === 'bossGravity')
      ? Math.min(28, 4 + (e.consumed || 0))
      : (e.geoms || 0);
    this.dropGeoms(e.pos, gems);
    this.burst(e.pos, e.color || 0xffffff, e.boss ? 26 : 9, e.boss ? 7 : 3.5);
    this.flexImpulse(e.pos, e.boss ? 3.2 : 2.1, e.boss ? 6.5 : 5.2);
    this.addRipple(e.pos, e.boss ? 0.24 : 0.15, 13, 1.15);
    this.spawnShards(e.pos, e.normal, e.boss ? 14 : 8, e.color || 0xd8f7ff);
    this.spawnRing(e.pos, e.normal, 0xc8f4ff, e.boss ? 7 : 2.8);
    if (e.boss || e.score >= 100) this.sfx.boom(true);
    else this.sfx.boom(false);
    if (player && !this.rules.hardcore && e.score) player.super = Math.min(100, player.super + 1.1);
    if (e.type === 'spinner' && !e.child) this.splitSpinner(e);
    if (e.type === 'painter') this.paintAt(e.pos, 0, 2);
    if ((e.type === 'well' || e.type === 'bossGravity' || (e.type === 'bossCore' && e.active))) {
      this.spawnRing(e.pos, e.normal, 0xff7a18, 5);
      const near = this.enemies.filter((o) => o.alive && o.hurts && o.pos.distanceTo(e.pos) < 4.8);
      for (const o of near) this.killEnemy(o, { silent: true });
    }
    if (this.rules.ammo != null && e.hurts && Math.random() < 0.38) this.dropAmmo(e.pos);
    if (this.level?.objective?.kind === 'score' && this.level.stars?.[2] && this.score >= this.level.stars[2]) {
      this.endRun('win');
    }
  }

  splitSpinner(e) {
    for (let i = 0; i < 3; i += 1) {
      const child = this.trySpawn('spinner', { child: true, pos: e.pos.clone(), cap: 40, minDist: 0 });
      if (!child) continue;
      child.heading.copy(e.heading);
      this.yaw(child, (i / 3) * Math.PI * 2);
      child.pos.addScaledVector(child.heading, 0.5);
      projectPoint(this.surface, child.pos, child.pos);
      child.normal.copy(this.surface.result.normal);
    }
  }

  noteRelic(e) {
    const group = this.relicGroups.get(e.relic);
    if (!group) return;
    group.need -= 1;
    if (group.need <= 0) {
      this.relicGroups.delete(e.relic);
      this.sfx.super();
      this.popup(e.pos, '超级状态', '#fff1a8');
      for (const p of this.players) {
        if (!p.active || p.down || this.rules.hardcore) continue;
        p.super = 100;
        p.boost = 2.4;
      }
    }
  }

  dropGeoms(pos, n) {
    for (let i = 0; i < n; i += 1) {
      const g = this.geomPool.pop() || {
        pos: new THREE.Vector3(), heading: new THREE.Vector3(), normal: new THREE.Vector3(),
      };
      g.alive = true;
      g.kind = 'geom';
      g.pos.copy(pos);
      g.heading.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5);
      projectPoint(this.surface, g.pos, g.pos);
      g.normal.copy(this.surface.result.normal);
      g.heading.projectOnPlane(g.normal).normalize();
      g.speed = 1.5 + Math.random() * 3;
      g.life = 16;
      this.geoms.push(g);
    }
  }

  dropAmmo(pos) {
    const g = this.geomPool.pop() || {
      pos: new THREE.Vector3(), heading: new THREE.Vector3(), normal: new THREE.Vector3(),
    };
    g.alive = true;
    g.kind = 'ammo';
    g.pos.copy(pos);
    projectPoint(this.surface, g.pos, g.pos);
    g.normal.copy(this.surface.result.normal);
    g.heading.set(1, 0, 0);
    g.speed = 0;
    g.life = 12;
    this.geoms.push(g);
  }

  collectGeom(g, p) {
    if (!g.alive) return;
    g.alive = false;
    p.multiplier += 1;
    this.score += p.multiplier;
    if (!this.rules.hardcore) p.super = Math.min(100, p.super + 4);
    this.popup(g.pos, `x${p.multiplier}`, '#7dffb0');
    this.sfx.geom(p.multiplier);
  }

  dropTrail(p, life, hot) {
    if (this.trails.length > 70) this.trails.shift();
    this.trails.push({
      pos: p.pos.clone().addScaledVector(p.normal, 0.2),
      normal: p.normal.clone(),
      life,
      max: life,
      hot,
      owner: p,
    });
  }

  updateTrail(dt) {
    let w = 0;
    for (const t of this.trails) {
      t.life -= dt;
      if (t.life > 0) this.trails[w++] = t;
    }
    this.trails.length = w;
  }

  burst(pos, color, n, speed) {
    for (let i = 0; i < n; i += 1) {
      if (this.particles.length > 500) return;
      const p = this.particlePool.pop() || { pos: new THREE.Vector3(), vel: new THREE.Vector3() };
      p.pos.copy(pos);
      p.vel.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.35 + Math.random()));
      p.life = 0.18 + Math.random() * 0.28;
      p.max = p.life;
      p.size = 0.12 + Math.random() * 0.28;
      p.color = color;
      this.particles.push(p);
    }
  }

  updateParticles(dt) {
    let w = 0;
    for (const p of this.particles) {
      p.life -= dt;
      p.pos.addScaledVector(p.vel, dt);
      p.vel.multiplyScalar(0.96);
      if (p.life > 0) this.particles[w++] = p;
      else this.particlePool.push(p);
    }
    this.particles.length = w;
  }

  spawnRing(pos, normal, color, maxR) {
    this.rings.push({
      pos: pos.clone(), normal: normal.clone(), color, life: 0.38, max: 0.38, maxR,
    });
  }

  updateRings(dt) {
    let w = 0;
    for (const r of this.rings) {
      r.life -= dt;
      if (r.life > 0) this.rings[w++] = r;
    }
    this.rings.length = w;
  }

  tickLasers(dt) {
    let w = 0;
    for (const l of this.lasers) {
      l.life -= dt;
      if (l.life > 0) this.lasers[w++] = l;
    }
    this.lasers.length = w;
  }

  popup(pos, text, color) {
    this.floaters.push({ pos: pos.clone(), text, color, life: 0.7, max: 0.7 });
    if (this.floaters.length > 18) this.floaters.shift();
  }

  paintAt(pos, value, radius = 0) {
    if (!this.rules.rainbow && value === 1) return;
    if (this.surface.type !== 'arena' && this.surface.type !== 'wave') return;
    const u = (pos.x / this.surface.hx + 1) / 2;
    const v = (pos.z / this.surface.hz + 1) / 2;
    const cx = Math.floor(u * this.paintCols);
    const cy = Math.floor((1 - v) * this.paintRows);
    const r = radius || 1;
    for (let y = cy - r; y <= cy + r; y += 1) {
      for (let x = cx - r; x <= cx + r; x += 1) {
        if (x < 0 || y < 0 || x >= this.paintCols || y >= this.paintRows) continue;
        this.paintCells[y * this.paintCols + x] = value ? 1 : 0;
      }
    }
    this.flushPaint();
  }

  flushPaint() {
    const img = this.paintCtx.createImageData(this.paintCols, this.paintRows);
    for (let i = 0; i < this.paintCells.length; i += 1) {
      const on = this.paintCells[i];
      img.data[i * 4] = on ? 255 : 0;
      img.data[i * 4 + 1] = 0;
      img.data[i * 4 + 2] = on ? 180 : 0;
      img.data[i * 4 + 3] = on ? 255 : 0;
    }
    this.paintCtx.putImageData(img, 0, 0);
    this.paintTex.needsUpdate = true;
  }

  paintRatio() {
    let n = 0;
    for (let i = 0; i < this.paintCells.length; i += 1) n += this.paintCells[i];
    return n / this.paintCells.length;
  }

  checkObjective() {
    if (this.ending || this.attract) return;
    const obj = this.level.objective || {};
    const limit = this.level.time || 0;
    if (obj.kind === 'boss' && this.seenBoss && this.time > 2 && this.bossesLeft() === 0) this.endRun('win');
    if (obj.kind === 'gates' && this.gatesPassed >= (obj.count || 8)) this.endRun('win');
    if (limit > 0 && this.time >= limit) {
      if (obj.kind === 'survive' || obj.kind === 'paint' || obj.kind === 'score' || this.level.alwaysScore) {
        if (obj.kind === 'paint' && this.paintRatio() >= 0.82) this.endRun('lose');
        else if (obj.kind === 'score' && !this.level.alwaysScore && this.score < (this.level.stars?.[0] || 0)) this.endRun('lose');
        else this.endRun('win');
      } else this.endRun(this.score >= (this.level.stars?.[0] || 0) ? 'win' : 'lose');
    }
    if (this.keys.has('Enter') && obj.kind === 'score' && this.score >= (this.level.stars?.[0] || 0)) this.endRun('win');
  }

  bossesLeft() {
    let n = 0;
    for (const e of this.enemies) if (e.alive && e.boss) n += 1;
    return n;
  }

  endRun(result) {
    if (this.ending || this.attract) return;
    this.ending = result;
    this.endTimer = 0.85;
  }

  finish() {
    const stars = this.computeStars();
    this.result = {
      id: this.level.id,
      name: this.level.name,
      score: Math.floor(this.score),
      stars,
      cleared: stars > 0,
      ending: this.ending,
      deaths: this.deaths,
      time: this.time,
    };
    this.mode = 'idle';
    this.paused = false;
    this.onEnd?.(this.result);
  }

  computeStars() {
    if (this.ending === 'lose') return 0;
    if (this.level.starMode === 'boss') {
      if (this.deaths === 0 && this.score >= (this.level.starScore || 20000)) return 3;
      if (this.deaths <= 1) return 2;
      return 1;
    }
    const s = this.level.stars || [0, Infinity, Infinity];
    const kind = this.level.objective?.kind;
    if (kind === 'survive' || kind === 'waves' || kind === 'gates' || kind === 'paint') {
      let n = 1;
      if (this.score >= s[1]) n = 2;
      if (this.score >= s[2]) n = 3;
      return n;
    }
    if (this.score < s[0]) return 0;
    let n = 1;
    if (this.score >= s[1]) n = 2;
    if (this.score >= s[2]) n = 3;
    return n;
  }

  compactEnemies() {
    let w = 0;
    for (const e of this.enemies) {
      if (e.alive) this.enemies[w++] = e;
      else {
        if (e.mesh) this.releaseMesh(e.type, e.mesh);
        e.mesh = null;
        this.enemyPool.push(e);
      }
    }
    this.enemies.length = w;
  }

  refreshView() {
    const p = this.players.find((o) => o.active && !o.down) || this.players[0];
    const bosses = [];
    for (const e of this.enemies) {
      if (!e.alive || !e.boss) continue;
      bosses.push({
        name: BOSS_NAMES[e.type] || '首领',
        hp: Math.max(0, e.hp),
        max: e.maxHp || e.hp,
      });
    }
    const outside = !!(this.rules.king && this.zone && p && p.pos.distanceTo(this.zone.pos) > 4.15);
    this.view = {
      score: Math.floor(this.score),
      multiplier: p ? p.multiplier : 1,
      lives: this.players.filter((o) => o.active).map((o) => o.lives),
      super: p ? p.super : 0,
      ammo: p ? p.ammo : null,
      shield: p ? p.shield : 0,
      objective: this.objectiveText(),
      time: this.time,
      timeLimit: this.level?.time || 0,
      bosses,
      drone: this.rules.hardcore ? null : this.loadout?.drone,
      rank: this.loadout?.rank || 1,
      hardcore: !!this.rules.hardcore,
      kingOutside: outside,
      pacifism: !!this.rules.pacifism,
      scorpion: !!this.rules.scorpion,
      wave: this.waveLabel,
      paint: this.rules.rainbow ? this.paintRatio() : 0,
      surface: SURFACE_LABELS[this.surface?.type] || '',
      attract: this.attract,
      paused: this.paused,
      fps: this.fps,
      names: this.players.filter((o) => o.active).length,
    };
    const w = window.innerWidth;
    const h = window.innerHeight;
    for (const f of this.floaters) {
      f.life -= this.lastDt;
      this._to.copy(f.pos).project(this.camera);
      f.sx = (this._to.x * 0.5 + 0.5) * w;
      f.sy = (-this._to.y * 0.5 + 0.5) * h;
      f.visible = this._to.z < 1;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
  }

  objectiveText() {
    const o = this.level?.objective || {};
    if (this.attract) return '';
    if (o.kind === 'boss') return o.text || '击破首领';
    if (o.kind === 'gates') return `穿过闸门 ${this.gatesPassed}/${o.count || 8}`;
    if (o.kind === 'waves') return `波次 ${this.waveLabel || 1}/8`;
    if (o.kind === 'paint') return `涂装 ${Math.floor(this.paintRatio() * 100)}%`;
    if (o.kind === 'survive') return '存活到时间结束';
    if (o.kind === 'endless') return '一条命，尽可能走远';
    if (this.level?.stars) return `下一档 ${Math.floor(this.level.stars[this.score >= this.level.stars[1] ? 2 : this.score >= this.level.stars[0] ? 1 : 0]).toLocaleString('en-US')}`;
    return o.text || '';
  }

  syncWorld(dt) {
    this.tickFlex(dt);
    for (const e of this.enemies) this.syncEnemy(e, dt);
    for (const p of this.players) this.syncPlayer(p);
    this.syncInstances();
    this.syncLasers();
    this.syncRings();
    this.updateCamera();
  }

  syncEnemy(e, dt) {
    const mesh = e.mesh;
    if (!mesh) return;
    if (e.type === 'snake') {
      mesh.position.set(0, 0, 0);
      mesh.quaternion.identity();
      mesh.visible = e.alive;
      const visuals = mesh.userData.segments || [];
      for (let i = 0; i < visuals.length; i += 1) {
        const vis = visuals[i];
        if (i < e.segCount) {
          vis.visible = true;
          vis.position.copy(e.segments[i].pos).addScaledVector(e.segments[i].normal, 0.16);
        } else vis.visible = false;
      }
      return;
    }
    if (e.type === 'gate' || e.type === 'goldgate') {
      mesh.visible = e.alive;
      mesh.position.copy(e.pos).addScaledVector(e.normal, 0.16);
      mesh.quaternion.identity();
      const parts = mesh.userData.parts;
      if (parts) {
        parts.left.position.copy(e.heading).multiplyScalar(-1.35);
        parts.right.position.copy(e.heading).multiplyScalar(1.35);
        parts.beam.position.set(0, 0, 0);
        parts.beam.scale.set(1, 2.7, 1);
        if (e.heading.lengthSq() > 1e-6) parts.beam.quaternion.setFromUnitVectors(this._y, e.heading.clone().normalize());
      }
      return;
    }
    mesh.visible = e.alive;
    const base = (mesh.userData.baseScale || 1) * (e.child ? 0.62 : 1) * (e.hit > 0 ? 1.25 : 1);
    mesh.scale.setScalar(base);
    this.align(mesh, e.pos.clone().addScaledVector(e.normal, 0.28), e.normal, e.heading);
    if (mesh.userData.spin) {
      mesh.userData.ang = (mesh.userData.ang || 0) + mesh.userData.spin * dt;
      mesh.rotateY(mesh.userData.ang);
    }
  }

  syncPlayer(p) {
    if (!p.active) {
      p.mesh.visible = false;
      if (p.droneMesh) p.droneMesh.visible = false;
      return;
    }
    const blink = p.invuln > 0 && p.shield <= 0 && Math.sin(this.time * 38) > 0;
    p.mesh.visible = !p.down && !blink;
    p.shieldMesh.visible = p.shield > 0;
    this.align(p.mesh, p.pos.clone().addScaledVector(p.normal, 0.32), p.normal, p.aim);
    if (p.index === 0) {
      if (!this.attract && !p.down) {
        this.reticle.visible = true;
        this._focus.copy(p.pos).addScaledVector(p.aim, 3.6).addScaledVector(p.normal, 0.22);
        this.reticle.position.copy(this._focus);
        this.reticle.up.copy(p.screenUp);
        this._hit.copy(this._focus).add(p.normal);
        this.reticle.lookAt(this._hit);
      } else this.reticle.visible = false;
    }
  }

  align(mesh, pos, normal, heading) {
    mesh.position.copy(pos);
    this._hit.copy(pos).add(heading);
    mesh.up.copy(normal);
    mesh.lookAt(this._hit);
  }

  syncInstances() {
    this.writeInstances(this.bulletMesh, this.bullets, (b, dummy) => {
      dummy.position.copy(b.pos).addScaledVector(b.normal, 0.24);
      dummy.up.copy(b.normal);
      dummy.lookAt(b.pos.x + b.heading.x, b.pos.y + b.heading.y, b.pos.z + b.heading.z);
      const stretch = b.stretch || (b.reflected ? 1.8 : 1);
      dummy.scale.set(stretch > 2 ? 0.45 : 1, stretch > 2 ? 0.45 : 1, stretch);
      this.color.setHex(b.color || 0xffffff);
    });
    this.writeInstances(this.geomMesh, this.geoms, (g, dummy) => {
      const bob = 0.12 + Math.sin(this.time * 7 + g.pos.x) * 0.05;
      dummy.position.copy(g.pos).addScaledVector(g.normal, bob);
      dummy.rotation.set(this.time * 2, this.time * 3, 0);
      dummy.scale.setScalar(g.kind === 'ammo' ? 1.15 : 1.45);
      this.color.setHex(g.kind === 'ammo' ? 0xffe38a : 0x39ff6a);
    });
    this.writeInstances(this.partMesh, this.particles, (p, dummy) => {
      dummy.position.copy(p.pos);
      const s = p.size * (p.life / p.max);
      dummy.scale.setScalar(s);
      dummy.rotation.set(0, 0, 0);
      this.color.setHex(p.color || 0xffffff);
    });
    this.writeInstances(this.trailMesh, this.trails, (t, dummy) => {
      dummy.position.copy(t.pos);
      dummy.scale.setScalar(0.35 * (t.life / t.max));
      dummy.rotation.set(0, 0, 0);
      this.color.setHex(t.hot ? 0xffb15a : 0x9eefff);
    });
  }

  writeInstances(mesh, list, fn) {
    const count = Math.min(list.length, mesh.instanceMatrix.count);
    for (let i = 0; i < count; i += 1) {
      fn(list[i], this.dummy);
      this.dummy.updateMatrix();
      mesh.setMatrixAt(i, this.dummy.matrix);
      mesh.setColorAt(i, this.color);
    }
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  syncLasers() {
    const attr = this.laserGeo.attributes.position;
    let n = 0;
    for (const l of this.lasers) {
      if (n >= 48) break;
      attr.setXYZ(n * 2, l.a.x, l.a.y, l.a.z);
      attr.setXYZ(n * 2 + 1, l.b.x, l.b.y, l.b.z);
      n += 1;
    }
    attr.needsUpdate = true;
    this.laserGeo.setDrawRange(0, n * 2);
  }

  syncRings() {
    for (let i = 0; i < this.ringPool.length; i += 1) {
      const mesh = this.ringPool[i];
      const r = this.rings[i];
      if (!r) { mesh.visible = false; continue; }
      mesh.visible = true;
      const k = 1 - r.life / r.max;
      mesh.position.copy(r.pos);
      mesh.scale.setScalar(0.2 + k * r.maxR);
      mesh.material.color.setHex(r.color);
      mesh.material.opacity = r.life / r.max;
      this._hit.copy(r.pos).add(r.normal);
      mesh.up.set(0, 0, 1);
      mesh.lookAt(this._hit);
    }
  }

  updateCamera(snap = false) {
    snap = snap === true;
    const active = this.players.filter((p) => p.active && !p.down);
    const focusP = active[0] || this.players[0];
    if (!focusP) return;
    const dist = this.surface.cameraDistance || 16;
    if (this.attract) {
      const reach = dist + (this.surface.R || 8);
      const a = this.time * 0.12;
      this._focus.set(0, 0, 0);
      this._camDesired.set(Math.sin(a) * reach * 0.22, reach, Math.cos(a) * reach * 0.22);
      this._camUp.set(0, 0, -1);
    } else {
      this._focus.copy(focusP.pos);
      this._nCam.copy(focusP.normal);
      let extra = 0;
      if (active.length >= 2) {
        this._to.copy(active[1].pos).sub(focusP.pos).projectOnPlane(focusP.normal);
        const span = this._to.length();
        if (span > 0.2) {
          this._focus.addScaledVector(this._to, Math.min(0.4, 5 / span));
          projectPoint(this.surface, this._focus, this._focus);
          if (this.surface.result.normal.dot(focusP.normal) > 0.5) this._nCam.copy(this.surface.result.normal);
          else this._focus.copy(focusP.pos);
        }
        extra = Math.min(8, span * 0.3);
      }
      this._camUp.copy(focusP.screenUp).projectOnPlane(this._nCam);
      if (this._camUp.lengthSq() < 1e-6) this._camUp.set(0, 0, -1).projectOnPlane(this._nCam);
      if (this._camUp.lengthSq() < 1e-6) this._camUp.set(1, 0, 0);
      this._camUp.normalize();
      this._camDesired.copy(this._focus).addScaledVector(this._nCam, dist + extra).addScaledVector(this._camUp, -(dist + extra) * 0.04);
    }
    if (this.shake > 0) {
      this._camDesired.x += (Math.random() - 0.5) * this.shake * 0.45;
      this._camDesired.y += (Math.random() - 0.5) * this.shake * 0.45;
      this._camDesired.z += (Math.random() - 0.5) * this.shake * 0.45;
    }
    const gap = this.camera.position.distanceTo(this._camDesired);
    if (snap || gap > dist * 0.85) this.camera.position.copy(this._camDesired);
    else this.camera.position.lerp(this._camDesired, 0.18);
    this.camera.up.copy(this._camUp);
    this.camera.lookAt(this._focus);
    if (this.zone) {
      this.kingRing.visible = true;
      this.kingRing.position.copy(this.zone.pos).addScaledVector(this.zone.normal, 0.2);
      this.kingRing.up.copy(this.zone.heading);
      this._hit.copy(this.kingRing.position).add(this.zone.normal);
      this.kingRing.lookAt(this._hit);
    } else this.kingRing.visible = false;
  }

  attachFlex(geo) {
    geo.computeVertexNormals();
    const pos = geo.attributes.position;
    const n = pos.count;
    const rest = new Float32Array(pos.array);
    geo.userData.rest = rest;
    geo.userData.restN = new Float32Array(geo.attributes.normal.array);
    geo.userData.flex = new Float32Array(n);
    geo.userData.flexV = new Float32Array(n);
    geo.userData.flexTmp = new Float32Array(n);
    let spacing = 1;
    for (let j = 1; j < n; j += 1) {
      const dx = rest[j * 3] - rest[0];
      const dy = rest[j * 3 + 1] - rest[1];
      const dz = rest[j * 3 + 2] - rest[2];
      const d = Math.hypot(dx, dy, dz);
      if (d > 1e-3 && d < spacing) spacing = d;
    }
    const r2 = (spacing * 1.9) * (spacing * 1.9);
    const neighbors = new Array(n);
    for (let i = 0; i < n; i += 1) neighbors[i] = [];
    for (let i = 0; i < n; i += 1) {
      const ax = rest[i * 3];
      const ay = rest[i * 3 + 1];
      const az = rest[i * 3 + 2];
      for (let j = i + 1; j < n; j += 1) {
        if (neighbors[i].length >= 8 && neighbors[j].length >= 8) continue;
        const dx = rest[j * 3] - ax;
        const dy = rest[j * 3 + 1] - ay;
        const dz = rest[j * 3 + 2] - az;
        if (dx * dx + dy * dy + dz * dz > r2) continue;
        if (neighbors[i].length < 8) neighbors[i].push(j);
        if (neighbors[j].length < 8) neighbors[j].push(i);
      }
    }
    geo.userData.neighbors = neighbors;
  }

  addRipple(point, amp, speed, width) {
    if (!point) return;
    this.ripples.push({
      pos: point.clone(), age: 0, amp, speed, width,
    });
    if (this.ripples.length > 10) this.ripples.shift();
  }

  rippleAt(point) {
    let wave = 0;
    for (let i = this.ripples.length - 1; i >= 0; i -= 1) {
      const rip = this.ripples[i];
      const radius = rip.age * rip.speed;
      const dx = point.x - rip.pos.x;
      const dy = point.y - rip.pos.y;
      const dz = point.z - rip.pos.z;
      const dist = Math.hypot(dx, dy, dz);
      const fade = Math.exp(-rip.age * 1.7);
      const d = dist - radius;
      const w = Math.exp(-(d * d) / (rip.width * rip.width));
      wave += rip.amp * fade * w;
    }
    if (wave > 0.26) return 0.26;
    if (wave < -0.05) return -0.05;
    return wave;
  }

  spawnShards(pos, normal, count, color) {
    const nrm = normal && normal.lengthSq() > 1e-6 ? normal : this._up;
    let left = count;
    for (const mesh of this.shards) {
      if (left <= 0) break;
      if (mesh.visible) continue;
      left -= 1;
      mesh.visible = true;
      mesh.material.color.setHex(color);
      mesh.material.opacity = 1;
      mesh.position.copy(pos).addScaledVector(nrm, 0.35);
      mesh.scale.setScalar(0.4 + Math.random() * 0.8);
      mesh.lookAt(pos.x + nrm.x, pos.y + nrm.y, pos.z + nrm.z);
      mesh.rotateZ(Math.random() * 6);
      const side = this._side.crossVectors(nrm, this._up);
      if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
      side.normalize();
      const up = this._axis.crossVectors(nrm, side);
      mesh.userData.vel = new THREE.Vector3()
        .addScaledVector(side, (Math.random() - 0.5) * 9)
        .addScaledVector(up, (Math.random() - 0.5) * 9)
        .addScaledVector(nrm, 1.5 + Math.random() * 3);
      mesh.userData.life = 0.28 + Math.random() * 0.22;
      mesh.userData.max = mesh.userData.life;
    }
  }

  updateShards(dt) {
    for (const rip of this.ripples) rip.age += dt;
    this.ripples = this.ripples.filter((rip) => rip.age < 1.25);
    for (const mesh of this.shards) {
      if (!mesh.visible) continue;
      mesh.userData.life -= dt;
      if (mesh.userData.life <= 0) {
        mesh.visible = false;
        continue;
      }
      mesh.position.addScaledVector(mesh.userData.vel, dt);
      mesh.scale.multiplyScalar(1 + dt * 3.2);
      mesh.material.opacity = Math.max(0, mesh.userData.life / mesh.userData.max);
    }
  }

  flexImpulse(point, power, radius) {
    const geo = this.field?.geometry;
    const ud = geo?.userData;
    if (!ud?.rest || !(power > 0) || !(radius > 0)) return;
    const rest = ud.rest;
    const vel = ud.flexV;
    const r2 = radius * radius;
    for (let i = 0; i < ud.flex.length; i += 1) {
      const i3 = i * 3;
      const dx = rest[i3] - point.x;
      const dy = rest[i3 + 1] - point.y;
      const dz = rest[i3 + 2] - point.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= r2) continue;
      const t = 1 - Math.sqrt(d2) / radius;
      const fall = t * t * (3 - 2 * t);
      vel[i] += power * fall;
    }
  }

  tickFlex(dt) {
    const geo = this.field?.geometry;
    const ud = geo?.userData;
    if (!ud?.rest) return;
    const step = Math.min(0.033, Math.max(0, dt || 0));
    const pos = geo.attributes.position;
    if ((this.surface.type === 'arena' || this.surface.type === 'wave') && ud.spec) {
      const uv = geo.attributes.uv;
      for (let i = 0; i < ud.flex.length; i += 1) {
        ud.spec.sample(uv.getX(i), uv.getY(i), this._flexP);
        const i3 = i * 3;
        ud.rest[i3] = this._flexP.x;
        ud.rest[i3 + 1] = this._flexP.y;
        ud.rest[i3 + 2] = this._flexP.z;
        pos.array[i3] = this._flexP.x;
        pos.array[i3 + 1] = this._flexP.y;
        pos.array[i3 + 2] = this._flexP.z;
      }
      geo.computeVertexNormals();
      ud.restN.set(geo.attributes.normal.array);
    }
    const rest = ud.rest;
    const restN = ud.restN;
    const flex = ud.flex;
    const vel = ud.flexV;
    const k = 26;
    const damp = 14;
    for (let i = 0; i < flex.length; i += 1) {
      vel[i] += (-k * flex[i] - damp * vel[i]) * step;
      flex[i] += vel[i] * step;
    }
    const tmp = ud.flexTmp;
    const neighbors = ud.neighbors;
    if (neighbors) {
      for (let pass = 0; pass < 2; pass += 1) {
        for (let i = 0; i < flex.length; i += 1) {
          const nb = neighbors[i];
          let sum = flex[i];
          for (let j = 0; j < nb.length; j += 1) sum += flex[nb[j]];
          tmp[i] = sum / (nb.length + 1);
        }
        flex.set(tmp);
      }
    }
    for (let i = 0; i < flex.length; i += 1) {
      if (flex[i] > 0.22) flex[i] = 0.22;
      else if (flex[i] < -0.04) flex[i] = -0.04;
      const i3 = i * 3;
      this._flexP.set(rest[i3], rest[i3 + 1], rest[i3 + 2]);
      const lift = flex[i] + this.rippleAt(this._flexP);
      pos.array[i3] = rest[i3] + restN[i3] * lift;
      pos.array[i3 + 1] = rest[i3 + 1] + restN[i3 + 1] * lift;
      pos.array[i3 + 2] = rest[i3 + 2] + restN[i3 + 2] * lift;
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }

  render() {
    this.surfaceMat.uniforms.uCam.value.copy(this.camera.position);
    if (this.sky) {
      this.sky.material.uniforms.uTime.value = this.time || 0;
      this.sky.material.uniforms.uCam.value.copy(this.camera.position);
    }
    if (this.useBloom) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }
}
