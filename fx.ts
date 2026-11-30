import * as THREE from "three";

const vert = /* glsl */ `
attribute vec4 aColor; attribute float aSize; attribute float aAdd;
uniform float uScale;
varying vec4 vColor; varying float vAdd;
void main(){
  vColor = aColor; vAdd = aAdd;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(aSize * uScale / max(0.1, -mv.z), 1.0, 600.0);
}`;
const frag = /* glsl */ `
varying vec4 vColor; varying float vAdd;
void main(){
  vec2 d = gl_PointCoord - 0.5;
  float r = length(d) * 2.0;
  if (r > 1.0) discard;
  float a = 1.0 - r; a = a * a * (3.0 - 2.0 * a);
  float al = vColor.a * a;
  gl_FragColor = vec4(vColor.rgb * al, al * (1.0 - vAdd));
  #include <colorspace_fragment>
}`;

const STRIDE = 18;

export class Particles {
  points: THREE.Points;
  private max: number;
  private count = 0;
  private st: Float32Array;
  private pos: Float32Array;
  private col: Float32Array;
  private size: Float32Array;
  private add: Float32Array;
  private geo: THREE.BufferGeometry;
  uniforms = { uScale: { value: 800 } };

  constructor(max = 900) {
    this.max = max;
    this.st = new Float32Array(max * STRIDE);
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 4);
    this.size = new Float32Array(max);
    this.add = new Float32Array(max);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("aColor", new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("aSize", new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("aAdd", new THREE.BufferAttribute(this.add, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setDrawRange(0, 0);
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: vert,
      fragmentShader: frag,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      fog: false,
    });
    this.points = new THREE.Points(this.geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
  }

  emit(
    x: number, y: number, z: number,
    vx: number, vy: number, vz: number,
    life: number, s0: number, s1: number,
    r: number, g: number, b: number, a0: number,
    add = 0, grav = 0, drag = 0
  ) {
    if (this.count >= this.max) return;
    const o = this.count * STRIDE;
    const s = this.st;
    s[o] = x; s[o + 1] = y; s[o + 2] = z;
    s[o + 3] = vx; s[o + 4] = vy; s[o + 5] = vz;
    s[o + 6] = 0; s[o + 7] = life;
    s[o + 8] = s0; s[o + 9] = s1;
    s[o + 10] = r; s[o + 11] = g; s[o + 12] = b; s[o + 13] = a0;
    s[o + 14] = add; s[o + 15] = grav; s[o + 16] = drag;
    this.count++;
  }

  update(dt: number) {
    const s = this.st;
    let i = 0;
    while (i < this.count) {
      const o = i * STRIDE;
      s[o + 6] += dt;
      if (s[o + 6] >= s[o + 7]) {
        const l = (this.count - 1) * STRIDE;
        for (let k = 0; k < STRIDE; k++) s[o + k] = s[l + k];
        this.count--;
        continue;
      }
      const drag = Math.max(0, 1 - s[o + 16] * dt);
      s[o + 3] *= drag; s[o + 4] *= drag; s[o + 5] *= drag;
      s[o + 4] -= s[o + 15] * dt;
      s[o] += s[o + 3] * dt; s[o + 1] += s[o + 4] * dt; s[o + 2] += s[o + 5] * dt;
      if (s[o + 1] < 0.05 && s[o + 15] > 0) { s[o + 1] = 0.05; s[o + 4] *= -0.3; s[o + 3] *= 0.6; s[o + 5] *= 0.6; }
      const k = s[o + 6] / s[o + 7];
      this.pos[i * 3] = s[o]; this.pos[i * 3 + 1] = s[o + 1]; this.pos[i * 3 + 2] = s[o + 2];
      this.size[i] = s[o + 8] + (s[o + 9] - s[o + 8]) * k;
      this.col[i * 4] = s[o + 10]; this.col[i * 4 + 1] = s[o + 11]; this.col[i * 4 + 2] = s[o + 12];
      this.col[i * 4 + 3] = s[o + 13] * (1 - k) * Math.min(1, k * 12 + 0.25);
      this.add[i] = s[o + 14];
      i++;
    }
    this.geo.setDrawRange(0, this.count);
    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.attributes.aColor as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.attributes.aAdd as THREE.BufferAttribute).needsUpdate = true;
  }
}

interface Tracer {
  mesh: THREE.Mesh;
  life: number;
}

export class Fx {
  group = new THREE.Group();
  particles = new Particles();
  private tracers: Tracer[] = [];
  private tracerIdx = 0;
  flash: THREE.PointLight;
  boom: THREE.PointLight;
  private flashT = 0;
  private boomT = 0;
  shake = 0;

  constructor(scene: THREE.Scene) {
    scene.add(this.group);
    this.group.add(this.particles.points);
    const geo = new THREE.BoxGeometry(0.035, 0.035, 1);
    for (let i = 0; i < 28; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
      const m = new THREE.Mesh(geo, mat);
      m.visible = false;
      this.group.add(m);
      this.tracers.push({ mesh: m, life: 0 });
    }
    this.flash = new THREE.PointLight(0xffc27a, 0, 18, 2);
    this.boom = new THREE.PointLight(0xff8a30, 0, 90, 1.6);
    scene.add(this.flash, this.boom);
  }

  tracer(a: THREE.Vector3, b: THREE.Vector3, color = 0xffe2a0, thick = 1, life = 0.07) {
    const t = this.tracers[this.tracerIdx++ % this.tracers.length];
    const len = a.distanceTo(b);
    if (len < 0.5) return;
    t.mesh.position.copy(a).lerp(b, 0.5);
    t.mesh.lookAt(b);
    t.mesh.scale.set(thick, thick, len);
    (t.mesh.material as THREE.MeshBasicMaterial).color.setHex(color);
    t.mesh.visible = true;
    t.life = life;
  }

  muzzle(x: number, y: number, z: number, dx: number, dy: number, dz: number, big = 1) {
    const p = this.particles;
    p.emit(x + dx * 0.1, y + dy * 0.1, z + dz * 0.1, dx * 3, dy * 3, dz * 3, 0.06, 0.5 * big, 0.2, 1, 0.75, 0.3, 1, 1);
    p.emit(x + dx * 0.25, y + dy * 0.25, z + dz * 0.25, dx * 2, dy * 2, dz * 2, 0.04, 0.9 * big, 0.3, 1, 0.9, 0.55, 0.8, 1);
    for (let i = 0; i < 2; i++)
      p.emit(x, y, z, dx * 6 + (Math.random() - 0.5) * 3, dy * 6 + Math.random() * 2, dz * 6 + (Math.random() - 0.5) * 3, 0.25, 0.05, 0.02, 1, 0.8, 0.4, 1, 1, 9);
    this.flash.position.set(x, y, z);
    this.flash.intensity = 40 * big;
    this.flashT = 0.06;
  }

  sparks(x: number, y: number, z: number, nx: number, ny: number, nz: number, n = 5) {
    const p = this.particles;
    for (let i = 0; i < n; i++)
      p.emit(x, y, z, nx * 3 + (Math.random() - 0.5) * 4, ny * 3 + Math.random() * 3, nz * 3 + (Math.random() - 0.5) * 4, 0.3 + Math.random() * 0.2, 0.06, 0.02, 1, 0.8, 0.4, 1, 1, 12);
    p.emit(x, y, z, nx, ny, nz, 0.5, 0.2, 0.9, 0.5, 0.5, 0.5, 0.35, 0, 0, 1);
  }

  dust(x: number, y: number, z: number, n = 4) {
    for (let i = 0; i < n; i++)
      this.particles.emit(x, y, z, (Math.random() - 0.5) * 2, 0.5 + Math.random(), (Math.random() - 0.5) * 2, 0.8, 0.4, 1.8, 0.45, 0.42, 0.38, 0.35, 0, 0, 1.5);
  }

  tireSmoke(x: number, z: number) {
    this.particles.emit(x, 0.2, z, (Math.random() - 0.5) * 1.5, 0.6, (Math.random() - 0.5) * 1.5, 0.9, 0.5, 2.2, 0.7, 0.7, 0.7, 0.35, 0, 0, 1.2);
  }

  smoke(x: number, y: number, z: number, dark = 0.2, size = 1) {
    this.particles.emit(x + (Math.random() - 0.5) * 0.4, y, z + (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.6, 1.8 + Math.random(), (Math.random() - 0.5) * 0.6, 1.8 + Math.random(), 0.5 * size, 3 * size, dark, dark, dark, 0.55, 0, 0, 0.3);
  }

  fire(x: number, y: number, z: number, size = 1) {
    this.particles.emit(x + (Math.random() - 0.5) * 0.5, y, z + (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.8, 2 + Math.random() * 1.5, (Math.random() - 0.5) * 0.8, 0.6 + Math.random() * 0.3, 0.9 * size, 0.2, 1, 0.45, 0.1, 0.9, 1, 0, 0.5);
  }

  explosion(x: number, y: number, z: number, scale = 1) {
    const p = this.particles;
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2;
      const u = Math.random() * 2 - 0.3;
      const sp = (3 + Math.random() * 9) * scale;
      p.emit(x, y + 0.5, z, Math.cos(a) * sp * (1 - Math.abs(u) * 0.3), u * sp * 0.8 + 2, Math.sin(a) * sp * (1 - Math.abs(u) * 0.3), 0.5 + Math.random() * 0.6, 1.6 * scale, 5 * scale, 1, 0.5 + Math.random() * 0.3, 0.1, 0.95, 1, 0, 2.5);
    }
    for (let i = 0; i < 22; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (1 + Math.random() * 5) * scale;
      p.emit(x, y + 1, z, Math.cos(a) * sp, 2 + Math.random() * 5, Math.sin(a) * sp, 2 + Math.random() * 1.8, 2 * scale, 8 * scale, 0.12, 0.12, 0.12, 0.7, 0, 0, 0.6);
    }
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 6 + Math.random() * 16;
      p.emit(x, y + 0.5, z, Math.cos(a) * sp, 4 + Math.random() * 12, Math.sin(a) * sp, 0.8 + Math.random() * 0.8, 0.12, 0.04, 1, 0.7, 0.2, 1, 1, 14);
    }
    this.boom.position.set(x, y + 3, z);
    this.boom.intensity = 900 * scale;
    this.boomT = 0.5;
    this.shake = Math.max(this.shake, 0.9 * scale);
  }

  update(dt: number, renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera) {
    this.particles.uniforms.uScale.value = renderer.domElement.height * 0.5 * camera.projectionMatrix.elements[5];
    this.particles.update(dt);
    for (const t of this.tracers) {
      if (t.life > 0) {
        t.life -= dt;
        if (t.life <= 0) t.mesh.visible = false;
      }
    }
    if (this.flashT > 0) {
      this.flashT -= dt;
      if (this.flashT <= 0) this.flash.intensity = 0;
    }
    if (this.boomT > 0) {
      this.boomT -= dt;
      this.boom.intensity = Math.max(0, this.boom.intensity * Math.exp(-dt * 7));
      if (this.boomT <= 0) this.boom.intensity = 0;
    }
    this.shake = Math.max(0, this.shake - dt * 1.8);
  }
}
