import { useEffect, useRef } from "react";
import * as THREE from "three";
import { HEROES, createHero, type HeroId } from "../game/heroes";
import { animateHuman, placeHuman, disposeHuman } from "../game/human";
import { equipGun } from "../game/models";

/** Small self-contained 3D viewer used by the lobby and the store. */
export default function HeroPreview({ heroId, className = "" }: { heroId: HeroId; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    } catch {
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.setClearColor(0x000000, 0);
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x4a4a68, 1.7));
    const key = new THREE.DirectionalLight(0xfff0d8, 2.8);
    key.position.set(3, 5, 4);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x7aa8ff, 2.2);
    rim.position.set(-4, 2.5, -3);
    scene.add(rim);

    const def = HEROES[heroId];
    const model = createHero(heroId);
    scene.add(model.group);
    if (heroId === "gangster") equipGun(model, "rifle");
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.9, 32), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35 }));
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.01;
    scene.add(disc);

    const s = def.scale;
    cam.position.set(0, 1.15 * s, 5.2 * s);
    cam.lookAt(0, 0.95 * s, 0);

    const resize = () => {
      const w = canvas.clientWidth || 300,
        h = canvas.clientHeight || 300;
      renderer.setSize(w, h, false);
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let raf = 0;
    const t0 = performance.now();
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const t = (performance.now() - t0) / 1000;
      const yaw = t * 0.7;
      if (def.fly) {
        animateHuman(model, 0, 0, 0, { pose: "fly", t });
        placeHuman(model, 0, 0.55 + Math.sin(t * 2) * 0.08, 0, yaw, 1.15);
        disc.visible = false;
      } else if (def.alt === "swing") {
        animateHuman(model, 0, 0, 0, { pose: "swing", t });
        placeHuman(model, 0, 0.45 + Math.sin(t * 2) * 0.05, 0, yaw, 0.3);
        disc.visible = false;
      } else {
        animateHuman(model, 0, 0, heroId === "gangster" ? 1 : 0, { pitch: 0.05, t });
        placeHuman(model, 0, 0, 0, yaw, 0);
      }
      renderer.render(scene, cam);
    };
    loop();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      disposeHuman(model);
      disc.geometry.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    };
  }, [heroId]);

  return <canvas key={heroId} ref={ref} className={`block h-full w-full ${className}`} />;
}
