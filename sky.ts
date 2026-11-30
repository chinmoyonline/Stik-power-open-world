import * as THREE from "three";
import { smoothstep, mulberry32 } from "./util";
import { makeCloudTexture } from "./textures";

const vert = /* glsl */ `
varying vec3 vDir;
void main(){
  vDir = normalize(position);
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * p;
  gl_Position.z = gl_Position.w * 0.99999;
}`;
const frag = /* glsl */ `
uniform vec3 uZenith; uniform vec3 uHorizon; uniform vec3 uSunDir; uniform vec3 uSunColor; uniform float uNight;
varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir);
  float h = clamp(d.y, 0.0, 1.0);
  vec3 col = mix(uHorizon, uZenith, pow(h, 0.45));
  col = mix(col, uHorizon * 0.75, clamp(-d.y * 5.0, 0.0, 1.0));
  float s = max(dot(d, uSunDir), 0.0);
  col += uSunColor * (pow(s, 900.0) * 10.0 + pow(s, 40.0) * 0.4 + pow(s, 6.0) * 0.18);
  float m = max(dot(d, -uSunDir), 0.0);
  col += vec3(0.75, 0.82, 1.0) * smoothstep(0.9993, 0.9997, m) * uNight * 1.5;
  gl_FragColor = vec4(col, 1.0);
}`;

export class Sky {
  mesh: THREE.Mesh;
  stars: THREE.Points;
  clouds: THREE.Group;
  uniforms = {
    uZenith: { value: new THREE.Color() },
    uHorizon: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunColor: { value: new THREE.Color(1, 0.9, 0.7) },
    uNight: { value: 0 },
  };
  sunDir = new THREE.Vector3(0, 1, 0);
  horizon = new THREE.Color();
  zenith = new THREE.Color();
  sunColor = new THREE.Color();
  dayF = 1;
  nightF = 0;
  private cloudMats: THREE.SpriteMaterial[] = [];
  private cloudSprites: THREE.Sprite[] = [];

  constructor() {
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: vert,
      fragmentShader: frag,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), mat);
    this.mesh.renderOrder = -10;
    this.mesh.frustumCulled = false;

    const rnd = mulberry32(31);
    const n = 700;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = rnd() * Math.PI * 2;
      const v = Math.acos(rnd() * 0.97);
      const r = 800;
      pos[i * 3] = Math.sin(v) * Math.cos(u) * r;
      pos[i * 3 + 1] = Math.cos(v) * r;
      pos[i * 3 + 2] = Math.sin(v) * Math.sin(u) * r;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.stars = new THREE.Points(
      sg,
      new THREE.PointsMaterial({ color: 0xffffff, size: 1.8, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false })
    );
    this.stars.frustumCulled = false;

    this.clouds = new THREE.Group();
    const ct = makeCloudTexture();
    for (let i = 0; i < 22; i++) {
      const m = new THREE.SpriteMaterial({ map: ct, transparent: true, depthWrite: false, fog: false, opacity: 0.85 });
      const s = new THREE.Sprite(m);
      const a = rnd() * Math.PI * 2;
      const d = 300 + rnd() * 450;
      s.position.set(Math.cos(a) * d, 130 + rnd() * 120, Math.sin(a) * d);
      const sc = 180 + rnd() * 200;
      s.scale.set(sc, sc * 0.5, 1);
      this.clouds.add(s);
      this.cloudMats.push(m);
      this.cloudSprites.push(s);
    }
  }

  update(hour: number, cam: THREE.Vector3, time: number) {
    const a = ((hour - 6) / 12) * Math.PI;
    this.sunDir.set(Math.cos(a), Math.sin(a), 0.28).normalize();
    const e = this.sunDir.y;
    const dayF = smoothstep(-0.12, 0.28, e);
    const duskF = Math.exp(-Math.pow((e - 0.02) / 0.16, 2));
    this.dayF = dayF;
    this.nightF = 1 - smoothstep(-0.2, 0.05, e);

    const zN = new THREE.Color(0.012, 0.02, 0.055);
    const hN = new THREE.Color(0.035, 0.05, 0.1);
    const zD = new THREE.Color(0.16, 0.4, 0.82);
    const hD = new THREE.Color(0.66, 0.8, 0.95);
    const zS = new THREE.Color(0.2, 0.3, 0.6);
    const hS = new THREE.Color(1.0, 0.52, 0.28);
    this.zenith.copy(zN).lerp(zD, dayF).lerp(zS, duskF * 0.6);
    this.horizon.copy(hN).lerp(hD, dayF).lerp(hS, duskF * 0.85);
    this.sunColor.set(1.0, 0.93, 0.78).lerp(new THREE.Color(1, 0.5, 0.2), duskF);
    this.uniforms.uZenith.value.copy(this.zenith);
    this.uniforms.uHorizon.value.copy(this.horizon);
    this.uniforms.uSunDir.value.copy(this.sunDir);
    this.uniforms.uSunColor.value.copy(this.sunColor).multiplyScalar(smoothstep(-0.15, 0.0, e));
    this.uniforms.uNight.value = this.nightF;

    this.mesh.position.copy(cam);
    this.stars.position.copy(cam);
    this.clouds.position.set(cam.x, 0, cam.z);
    (this.stars.material as THREE.PointsMaterial).opacity = this.nightF * 0.9;
    const cc = new THREE.Color(1, 1, 1).lerp(new THREE.Color(0.12, 0.14, 0.2), 1 - dayF).lerp(new THREE.Color(1, 0.7, 0.55), duskF * 0.6);
    for (let i = 0; i < this.cloudMats.length; i++) {
      this.cloudMats[i].color.copy(cc);
      const s = this.cloudSprites[i];
      s.position.x += 0.006;
      if (s.position.x > 800) s.position.x -= 1600;
      void time;
    }
  }
}
