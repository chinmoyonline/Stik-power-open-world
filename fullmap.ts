import { S, PLACES, DISTRICT_COLORS, districtOf, TRACK_Z } from "./world";

export interface MapInfo {
  px: number;
  pz: number;
  heading: number;
  wp: { x: number; z: number } | null;
}
export interface MapView {
  cx: number;
  cz: number;
  ext: number; // half extent in metres
}

export const MAP_LEGEND = PLACES.map((p) => [p.color, p.name] as [string, string]);

export function toWorld(nx: number, ny: number, v: MapView) {
  return { x: v.cx + (nx - 0.5) * 2 * v.ext, z: v.cz + (ny - 0.5) * 2 * v.ext };
}

export function drawFullMap(cv: HTMLCanvasElement, info: MapInfo, v: MapView) {
  const g = cv.getContext("2d");
  if (!g) return;
  const W = cv.width;
  const k = W / (2 * v.ext);
  const X = (x: number) => (x - v.cx + v.ext) * k;
  const Z = (z: number) => (z - v.cz + v.ext) * k;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = "#3c434b";
  g.fillRect(0, 0, W, W);
  const bi0 = Math.floor((v.cx - v.ext) / S) - 1,
    bi1 = Math.ceil((v.cx + v.ext) / S);
  const bj0 = Math.floor((v.cz - v.ext) / S) - 1,
    bj1 = Math.ceil((v.cz + v.ext) / S);
  for (let bi = bi0; bi <= bi1; bi++)
    for (let bj = bj0; bj <= bj1; bj++) {
      g.fillStyle = DISTRICT_COLORS[districtOf(bi, bj)];
      g.fillRect(X(bi * S + 12.6), Z(bj * S + 12.6), 74.8 * k + 0.5, 74.8 * k + 0.5);
    }
  // roads + railway
  g.strokeStyle = "rgba(190,194,200,0.55)";
  g.lineWidth = Math.max(0.8, 8 * k);
  g.beginPath();
  for (let i = bi0; i <= bi1 + 1; i++) {
    g.moveTo(X(i * S), 0);
    g.lineTo(X(i * S), W);
  }
  for (let j = bj0; j <= bj1 + 1; j++) {
    g.moveTo(0, Z(j * S));
    g.lineTo(W, Z(j * S));
  }
  g.stroke();
  g.strokeStyle = "#ffffff";
  g.lineWidth = Math.max(1.2, W / 300);
  g.setLineDash([6, 4]);
  g.beginPath();
  for (const tz of TRACK_Z) {
    g.moveTo(0, Z(tz));
    g.lineTo(W, Z(tz));
  }
  g.stroke();
  g.setLineDash([]);
  // places
  const fs = Math.max(10, W / 50);
  g.font = `900 ${fs}px sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  const dotR = Math.max(5, W / 110);
  const vis = PLACES.filter((p) => {
    const x = X(p.cx),
      z = Z(p.cz);
    return !(x < -20 || z < -20 || x > W + 20 || z > W + 20);
  });
  for (const p of vis) {
    g.fillStyle = p.color;
    g.strokeStyle = "#000000";
    g.lineWidth = 3;
    g.beginPath();
    g.arc(X(p.cx), Z(p.cz), dotR, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }
  // labels: nearest to the middle of the view first, skipping any that would overlap one already drawn
  const placed: [number, number, number, number][] = [];
  const byCentre = [...vis].sort((a, b) => Math.hypot(a.cx - v.cx, a.cz - v.cz) - Math.hypot(b.cx - v.cx, b.cz - v.cz));
  for (const p of byCentre) {
    const x = X(p.cx),
      y = Z(p.cz) - fs * 1.35;
    const tw = g.measureText(p.label).width / 2 + 3;
    const box: [number, number, number, number] = [x - tw, y - fs * 0.6, x + tw, y + fs * 0.6];
    if (placed.some((q) => box[0] < q[2] && box[2] > q[0] && box[1] < q[3] && box[3] > q[1])) continue;
    placed.push(box);
    g.lineWidth = 3;
    g.strokeStyle = "#000000";
    g.strokeText(p.label, x, y);
    g.fillStyle = "#ffffff";
    g.fillText(p.label, x, y);
  }
  // waypoint (clamped to the edge when off-screen)
  if (info.wp) {
    let x = X(info.wp.x),
      z = Z(info.wp.z);
    g.strokeStyle = "rgba(255,51,85,0.8)";
    g.lineWidth = 2;
    g.setLineDash([8, 6]);
    g.beginPath();
    g.moveTo(X(info.px), Z(info.pz));
    g.lineTo(x, z);
    g.stroke();
    g.setLineDash([]);
    const m = 16;
    const off = x < m || z < m || x > W - m || z > W - m;
    x = Math.min(W - m, Math.max(m, x));
    z = Math.min(W - m, Math.max(m, z));
    const r = Math.max(7, W / 70);
    g.fillStyle = "#ff3355";
    g.strokeStyle = "#ffffff";
    g.lineWidth = 3;
    g.beginPath();
    g.arc(x, off ? z : z - r * 1.2, r, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    if (!off) {
      g.beginPath();
      g.moveTo(x - r * 0.7, z - r * 0.7);
      g.lineTo(x, z + r * 0.3);
      g.lineTo(x + r * 0.7, z - r * 0.7);
      g.fill();
    }
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.arc(x, off ? z : z - r * 1.2, r * 0.38, 0, Math.PI * 2);
    g.fill();
  }
  // player arrow
  g.save();
  g.translate(Math.min(W - 10, Math.max(10, X(info.px))), Math.min(W - 10, Math.max(10, Z(info.pz))));
  g.rotate(Math.PI - info.heading);
  const a = Math.max(8, W / 64);
  g.fillStyle = "#ffffff";
  g.strokeStyle = "#000000";
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(0, -a * 1.4);
  g.lineTo(a, a);
  g.lineTo(0, a * 0.4);
  g.lineTo(-a, a);
  g.closePath();
  g.fill();
  g.stroke();
  g.restore();
  // scale bar
  const bar = v.ext > 1500 ? 1000 : v.ext > 600 ? 500 : 200;
  g.fillStyle = "rgba(0,0,0,0.6)";
  g.fillRect(10, W - 30, bar * k + 20, 22);
  g.fillStyle = "#ffffff";
  g.fillRect(20, W - 18, bar * k, 3);
  g.font = `700 ${Math.max(10, W / 60)}px sans-serif`;
  g.textAlign = "left";
  g.fillText(`${bar} m`, 20, W - 24);
  g.textAlign = "center";
  g.fillText("N", W / 2, 14);
}
