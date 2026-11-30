// Shared mutable input state. Written by touch controls / keyboard, read by the game loop.
export const input = {
  moveX: 0,
  moveY: 0,
  lookDX: 0,
  lookDY: 0,
  fire: false,
  sprint: false,
  brake: false,
  jump: false,
  action: false,
  reload: false,
  weaponNext: false,
  heroNext: false,
  web: false,
  up: false,
  down: false,
  sens: 1, // look sensitivity (settings)
  keys: {} as Record<string, boolean>,
};

export function resetInput() {
  input.moveX = 0;
  input.moveY = 0;
  input.lookDX = 0;
  input.lookDY = 0;
  input.fire = false;
  input.sprint = false;
  input.brake = false;
  input.jump = false;
  input.action = false;
  input.reload = false;
  input.weaponNext = false;
  input.heroNext = false;
  input.web = false;
  input.up = false;
  input.down = false;
  input.sens = 1;
  input.keys = {};
}

export function readMove() {
  const k = input.keys;
  const kx = (k["KeyD"] ? 1 : 0) - (k["KeyA"] ? 1 : 0);
  const ky = (k["KeyW"] ? 1 : 0) - (k["KeyS"] ? 1 : 0);
  let x = input.moveX + kx;
  let y = input.moveY + ky;
  const m = Math.hypot(x, y);
  if (m > 1) {
    x /= m;
    y /= m;
  }
  return { x, y };
}

export function readFire() {
  return input.fire || !!input.keys["KeyJ"];
}
export function readSprint() {
  return input.sprint || !!input.keys["ShiftLeft"] || !!input.keys["ShiftRight"];
}
export function readBrake() {
  return input.brake || !!input.keys["Space"];
}

export function readUp() {
  return input.up || !!input.keys["Space"];
}
export function readDown() {
  return input.down || !!input.keys["KeyC"] || !!input.keys["ControlLeft"];
}

export function readWeb() {
  return input.web || !!input.keys["KeyE"];
}

export function consume(name: "jump" | "action" | "reload" | "weaponNext" | "heroNext") {
  const v = input[name];
  input[name] = false;
  return v;
}

export function consumeLook(dt: number) {
  let dx = input.lookDX * input.sens;
  let dy = input.lookDY * input.sens;
  input.lookDX = 0;
  input.lookDY = 0;
  const k = input.keys;
  dx += ((k["ArrowRight"] ? 1 : 0) - (k["ArrowLeft"] ? 1 : 0)) * 420 * dt;
  dy += ((k["ArrowDown"] ? 1 : 0) - (k["ArrowUp"] ? 1 : 0)) * 300 * dt;
  return { dx, dy };
}

export function attachKeyboard() {
  const down = (e: KeyboardEvent) => {
    if (e.repeat) return;
    input.keys[e.code] = true;
    if (e.code === "Space") input.jump = true;
    if (e.code === "KeyF" || e.code === "Enter") input.action = true;
    if (e.code === "KeyR") input.reload = true;
    if (e.code === "KeyH") input.heroNext = true;
    if (e.code === "KeyQ" || e.code === "KeyE" || e.code === "Tab") {
      input.weaponNext = true;
      if (e.code === "Tab") e.preventDefault();
    }
    if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault();
  };
  const up = (e: KeyboardEvent) => {
    input.keys[e.code] = false;
  };
  window.addEventListener("keydown", down);
  window.addEventListener("keyup", up);
  return () => {
    window.removeEventListener("keydown", down);
    window.removeEventListener("keyup", up);
  };
}
