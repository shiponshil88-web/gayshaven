import { traffic } from "./traffic";
import { body } from "./physics";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { box, group, sign, person, city, car, suv } from "./city";
import { base, height, lots, places, State } from "./shared";
import { cockpit, sky } from "./vehicle";
interface UI {
  send: (data: Record<string, unknown>) => void;
  open: (s: string) => void;
  ping: (f: number) => void;
  toast: (s: string) => void;
  state: () => State;
  paused: () => boolean;
  sensitivity: () => number;
  info: (hint: string, zone: string, clock: string) => void;
}
export type Engine = ReturnType<typeof start>;
export function start(root: HTMLDivElement, ui: UI, spawn: number) {
  const scene = new T.Scene(),
    renderer = new T.WebGLRenderer({ antialias: true }),
    cam = new T.PerspectiveCamera(75, 1, 0.035, 650),
    canvas = renderer.domElement;
  root.replaceChildren(canvas);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.4));
  function resize() {
    renderer.setSize(innerWidth, innerHeight);
    cam.aspect = innerWidth / innerHeight;
    cam.updateProjectionMatrix();
  }
  resize();
  const sun = new T.DirectionalLight(0xffe1bc, 2),
    ambient = new T.HemisphereLight(0xe7edff, 0xb2a19a, 1.6),
    headlamp = new T.PointLight(0xffeaca, 12, 23);
  scene.add(sun, ambient, headlamp, cam);
  const fog = (scene.fog = new T.FogExp2(0xd3b7af, 0.0035));
  const land = city(scene),
    cab = cockpit(scene, renderer),
    skyBox = sky(scene);
  const pos = { jump: 0, speed: 0, x: 0, z: 0, a: 0, drive: false, ride: "" },
    pressed = new Set<string>(),
    { sin, cos, abs, min, max, PI } = Math;
  const clamp = (x: number, a: number, b: number) => max(a, min(b, x));
  let vertical = 0,
    landing = 0,
    shake = 0,
    lastImpact = -500,
    slideX = 0,
    slideZ = 0;
  function resetMotion() {
    pos.jump = pos.speed = vertical = landing = slideX = slideZ = speed = 0;
    pressed.clear();
  }
  let speed = 0,
    pitch = 0,
    look = 0,
    bob = 0,
    hasPick = false,
    interact = () => {},
    last = performance.now(),
    frame = 0,
    previous = "",
    finish = 0,
    ring = 0,
    punch = "",
    hits = 0,
    life = 5,
    lastPunch = 0,
    flash = 0,
    throwTime = 0,
    splat = 0,
    parked = car(scene, "#3356aa"),
    raceTime = 0,
    queued = false;
  parked.position.set(-64, 0, 90);
  const held = group(cam);
  box(held, "#774532", 0, 0, 0, 0.033, 0.65, 0.034);
  box(held, "#777f91", 0, 0.32, 0, 0.36, 0.067, 0.05);
  held.position.set(0.32, -0.39, -0.56);
  held.rotation.z = -0.34;
  const fist = box(
    cam,
    "#b93334",
    0.21,
    -0.29,
    -0.32,
    0.185,
    0.18,
    0.23,
    new T.SphereGeometry(0.5, 10, 8),
  );
  const gun = box(cam, "#37383e", 0.18, -0.18, -0.44, 0.072, 0.095, 0.32);
  const phantom = person(scene, { ...base, skin: 5 });
  phantom.children.forEach((v) => {
    (v as T.Mesh).material = new T.MeshBasicMaterial({ color: "#060509" });
  });
  box(phantom, "#09070a", 0, 1.37, -0.06, 0.54, 1, 0.43);
  sign(phantom, "Hesandu Hansaka", 0, 2.3, 0, 3);
  const elisha = person(scene, { ...base, shirt: 1 });
  sign(elisha, "Elisha", 0, 2.26, 0, 1.8);
  const poop = box(
    scene,
    "#713d1b",
    0,
    0,
    0,
    0.4,
    0.4,
    0.4,
    new T.DodecahedronGeometry(0.5),
  );
  const dirt = box(
    cam,
    "#673713",
    0,
    0,
    -0.21,
    0.27,
    0.24,
    0.012,
    new T.DodecahedronGeometry(0.5),
  );
  const bots = Array.from({ length: 14 }, (_, i) =>
    i < 5
      ? car(scene, ["#663b55", "#dcdcdc", "#5682b5", "#af6637", "#a4ac98"][i])
      : person(scene, { ...base, skin: i % 6, shirt: i % 6 }),
  );
  const simulate = traffic(
    bots,
    land.residents,
    land.showcase,
    phantom,
    elisha,
  );
  const stock = parked.clone(),
    utility = suv(new T.Group());
  let exterior = "";
  const cache = new Map<string, T.Group | null>();
  async function parse(data: ArrayBuffer) {
    const manager = new T.LoadingManager();
    manager.setURLModifier((url) => {
      if (!/^(blob:|data:)/.test(url)) throw Error();
      return url;
    });
    const gltf = await new GLTFLoader(manager).parseAsync(data, "");
    const mesh = gltf.scene,
      bb = new T.Box3().setFromObject(mesh),
      size = bb.getSize(new T.Vector3()),
      center = bb.getCenter(new T.Vector3());
    if (!size.length() || !Math.max(size.x, size.z)) throw Error();
    mesh.position.sub(center);
    mesh.position.y += size.y / 2;
    const body = new T.Group(),
      holder = group(body);
    holder.add(mesh);
    holder.scale.setScalar(4.2 / max(size.x, size.z));
    if (size.x > size.z) holder.rotation.y = PI / 2;
    return body;
  }
  function display(model: T.Group) {
    const old = parked;
    scene.remove(old);
    parked = model.clone();
    parked.position.copy(old.position);
    parked.rotation.copy(old.rotation);
    scene.add(parked);
  }
  function load(v: string) {
    if (cache.has(v)) return;
    cache.set(v, null);
    fetch("/api/model?v=" + encodeURIComponent(v))
      .then((r) => r.arrayBuffer())
      .then(parse)
      .then((g) => {
        cache.set(v, g);
        if (ui.state().me.model === v && !ui.state().me.suv) display(g);
      })
      .catch(() => ui.toast("Unable to load a shared car exterior"));
  }
  const others = new Map<string, { g: T.Group; key: string }>();
  function travel(i: number) {
    const [, x, z] = places[i];
    pos.x = x;
    pos.z = z;
    pos.a = 0;
    pos.ride = "";
    resetMotion();
    look = pitch = 0;
    raceTime = 0;
    if (i === 1 || i === 2 || i === 3 || i === 7) pos.drive = false;
  }
  travel(spawn);
  function lock() {
    try {
      canvas.requestPointerLock?.()?.catch(() => {});
    } catch {}
  }
  const near = (x: number, z: number, r = 5.75) =>
    Math.hypot(x - pos.x, z - pos.z) < r;
  const down = (k: string) => Number(pressed.has(k));
  function mouse(e: MouseEvent) {
    if (ui.paused() || (document.pointerLockElement !== canvas && !e.buttons))
      return;
    const k = ui.sensitivity() * 0.0022;
    if (pos.drive || pos.ride)
      look = clamp(look - e.movementX * k, -1.45, 1.45);
    else pos.a -= e.movementX * k;
    pitch = clamp(pitch - e.movementY * k, -1.36, 1.36);
  }
  function click() {
    if (ui.paused()) return;
    if (!document.pointerLockElement) {
      lock();
      return;
    }
    if (gun.visible) {
      ui.send({ act: "shoot" });
      ui.ping(80);
      flash = performance.now();
    }
  }
  function blur() {
    pressed.clear();
  }
  function keydown(e: KeyboardEvent) {
    if (
      ui.paused() ||
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement
    )
      return;
    if (e.key.startsWith("Arrow") || e.key === " ") e.preventDefault();
    if (e.repeat) return;
    const key = e.key.toLowerCase(),
      s = ui.state();
    if (ring === 1 && key === punch.toLowerCase()) {
      hits += 1 + Math.floor(s.me.xp / 6);
      flash = performance.now();
      ui.ping(130);
      lastPunch = flash;
      punch = ["J", "K", "L", "I"][Math.floor(Math.random() * 4)];
      if (hits >= 12) {
        ring = 2;
        ui.toast("Knockout! Leave the ring to fight again");
      }
      return;
    }
    if (key === " " && !pos.drive) {
      if (!pos.ride && pos.jump === 0 && vertical === 0) vertical = 7.1;
      return;
    }
    pressed.add(key);
    if (key === "e") interact();
    if (key === "v") {
      if (pos.drive || pos.ride || (s.me.car && s.me.fuel)) resetMotion();
      if (pos.drive || pos.ride) {
        if (pos.drive) {
          parked.position.set(pos.x, height(pos.x, pos.z), pos.z);
          parked.rotation.y = pos.a;
          pos.x -= 2 * cos(pos.a);
          pos.z += 2 * sin(pos.a);
        } else {
          pos.x += 2 * cos(pos.a);
          pos.z -= 2 * sin(pos.a);
        }
        pos.drive = false;
        pos.ride = "";
        speed = look = 0;
      } else if (!s.me.car)
        ui.toast("Buy a car at the dealership · 200 Cum-Coins");
      else if (!s.me.fuel) ui.toast("Empty tank · Travel to the fuel station");
      else {
        pos.drive = true;
        pitch = 0;
        parked.visible = false;
      }
    }
    if (key === "f" && !pos.drive && !pos.ride) {
      const driver = s.players.find(
        (v) =>
          v.drive &&
          v.id !== s.id &&
          near(v.x, v.z, 6) &&
          s.players.filter((r) => r.ride === v.id).length < 1,
      );
      if (driver) {
        resetMotion();
        pos.ride = driver.id;
        look = pitch = 0;
      } else ui.toast("No nearby driver with a free seat");
    }
  }
  function keyup(e: KeyboardEvent) {
    pressed.delete(e.key.toLowerCase());
  }
  window.addEventListener("keydown", keydown);
  window.addEventListener("keyup", keyup);
  window.addEventListener("mousemove", mouse);
  window.addEventListener("blur", blur);
  canvas.addEventListener("click", click);
  window.addEventListener("resize", resize);
  function valid(x: number, z: number) {
    const r = pos.drive ? (ui.state().me.suv ? 1.22 : 1.06) : 0.36;
    if (
      abs(x) > 290 ||
      z > 238 ||
      z < -1020 ||
      (x < -14 && x > -62 && z < -148 && z > -357)
    )
      return false;
    return !land.blocks.some(
      ([a, b, w, d]) => abs(a - x) < w + r && abs(b - z) < d + r,
    );
  }
  function loop(t: number) {
    frame = requestAnimationFrame(loop);
    const dt = clamp((t - last) / 1000, 0, 0.055);
    last = t;
    const s = ui.state(),
      now = s.now,
      me = s.players.find((v) => v.id === s.id),
      hour = (now % 3600000) / 150000,
      angle = ((hour - 6) / 12) * PI,
      day = clamp(sin(angle) * 3 + 0.45, 0, 1),
      sat = new Date(now).getUTCDay() === 6;
    const waiting = s.racers.includes(s.id) && s.race > now && !s.winner;
    if (waiting && pos.drive) {
      raceTime = s.race;
      pos.x = 139 + 4 * s.racers.indexOf(s.id);
      pos.z = 91;
      pos.a = 0;
      speed = 0;
    }
    const paused = ui.paused() || waiting || me?.hp === 0;
    if (paused) blur();
    if (!s.me.fuel && pos.drive) {
      parked.position.set(pos.x, height(pos.x, pos.z), pos.z);
      parked.rotation.y = pos.a;
      pos.drive = false;
      resetMotion();
    }
    const forward =
        (down("w") || down("arrowup")) - (down("s") || down("arrowdown")),
      turn =
        (down("a") || down("arrowleft")) - (down("d") || down("arrowright"));
    const driver = s.players.find((v) => v.id === pos.ride && v.drive);
    const big = !!(pos.ride ? driver?.suv : s.me.suv);
    const eye = big ? 1.77 : 1.38;
    const selection = s.me.suv ? "suv" : s.me.model || "sedan";
    if (selection !== exterior) {
      exterior = selection;
      display(s.me.suv ? utility : cache.get(selection) || stock);
    }
    if (s.me.model && !s.me.suv) load(s.me.model);
    parked.visible = !pos.drive;
    const visible = s.players.filter(
      (v) => v.id !== s.id && v.id !== pos.ride && !v.ride,
    );
    let dx = 0,
      dz = 0;
    if (pos.ride) {
      if (
        driver &&
        !s.players.some(
          (v) =>
            v.ride === pos.ride && v.id !== s.id && (!me?.ride || v.id < s.id),
        )
      ) {
        pos.x = driver.x;
        pos.z = driver.z;
        pos.a = driver.a;
      } else {
        pos.ride = "";
        look = 0;
      }
    } else if (pos.drive) {
      speed = paused
        ? 0
        : clamp(
            speed + forward * dt * (speed * forward < 0 ? 23 : big ? 8.5 : 10),
            -10,
            big ? 44 : 52,
          );
      speed *= Math.exp(-dt * (down(" ") ? 6 : forward ? 0.07 : 0.78));
      const yaw = turn * dt * clamp(speed * 0.25, -1, 1) * (big ? 1.36 : 1.64);
      const oldHeading = pos.a;
      pos.a += yaw * (down(" ") ? 1.55 : 1);
      if (down(" ")) {
        slideX += (sin(pos.a) - sin(oldHeading)) * speed;
        slideZ += (cos(pos.a) - cos(oldHeading)) * speed;
      }
      dx = -sin(pos.a) * speed * dt;
      dz = -cos(pos.a) * speed * dt;
    } else {
      const dist =
        (dt * (down("shift") ? 8.1 : 4.4)) / max(1, Math.hypot(turn, forward));
      dx = (-sin(pos.a) * forward - cos(pos.a) * turn) * dist;
      dz = (-cos(pos.a) * forward + sin(pos.a) * turn) * dist;
      bob += Math.hypot(dx, dz) * 2.5;
    }
    const actor = body(
      pos.x,
      pos.z,
      pos.drive ? (big ? "suv" : "car") : "walk",
      pos.a,
    );
    const drag = Math.exp(-dt * (pos.drive ? (down(" ") ? 2 : 7) : 5));
    const inputX = dt ? dx / dt : 0,
      inputZ = dt ? dz / dt : 0;
    actor.vx = inputX + slideX * drag;
    actor.vz = inputZ + slideZ * drag;
    if (waiting && pos.drive) actor.inv = 0;
    const impact = simulate(
      actor,
      parked,
      !!s.me.suv,
      visible,
      dt,
      valid,
      hour >= 3 && hour < 4 && pos.z < -690,
      !!pos.ride,
    );
    if (!pos.ride) {
      pos.x = actor.x;
      pos.z = actor.z;
      if (pos.drive) {
        speed = clamp(-sin(pos.a) * actor.vx - cos(pos.a) * actor.vz, -15, 52);
        slideX = actor.vx + speed * sin(pos.a);
        slideZ = actor.vz + speed * cos(pos.a);
      } else {
        slideX = actor.vx - inputX;
        slideZ = actor.vz - inputZ;
        if (!paused && (vertical !== 0 || pos.jump > 0)) {
          pos.jump += vertical * dt - 10 * dt * dt;
          vertical -= 20 * dt;
          if (pos.jump <= 0) {
            pos.jump = vertical = 0;
            landing = 1;
          }
        }
      }
    }
    pos.speed = pos.drive ? speed : 0;
    landing *= Math.exp(-dt * 12);
    shake *= Math.exp(-dt * 10);
    if (impact > 5 && (pos.drive || impact > 8) && t - lastImpact > 260) {
      lastImpact = t;
      shake = min(0.11, impact * 0.005);
      ui.ping(58);
    }
    const { x, z, a } = pos,
      ground = height(x, z),
      inside = !!(pos.drive || pos.ride),
      stride = inside || pos.jump ? 0 : min(1, Math.hypot(dx, dz) * 9),
      rise = inside
        ? Math.atan2(height(x - sin(a), z - cos(a)) - ground, 1)
        : 0,
      seat = pos.ride ? 0.36 : -0.36;
    cam.position.set(
      x + cos(a) * (inside ? seat : sin(bob) * 0.034 * stride),
      ground +
        (inside
          ? eye
          : 1.72 +
            pos.jump -
            0.32 * landing * (1 - landing) +
            sin(2 * bob) * 0.059 * stride) +
        shake * sin(t * 0.092),
      z - (inside ? seat * sin(a) : 0),
    );
    cam.rotation.set(
      pitch + rise + shake * 0.45 * cos(t * 0.074),
      a + (inside ? look : 0),
      sin(bob) * 0.014 * stride,
      "YXZ",
    );
    skyBox.dome.position.copy(cam.position);
    skyBox.uniforms.day.value = day;
    skyBox.uniforms.time.value = angle;
    fog.color.setRGB(0.014 + 0.7 * day, 0.018 + 0.64 * day, 0.06 + 0.57 * day);
    sun.position.set(cos(angle), max(0.1, sin(angle)), -0.46);
    sun.intensity = day * 2.4;
    ambient.intensity = 0.49 + day * 1.39;
    land.pool.opacity = (1 - day) * 0.35;
    land.glass.emissiveIntensity = (1 - day) * 1.6;
    land.light.emissiveIntensity = (1 - day) * 3;
    headlamp.position.set(x - 4 * sin(a), ground + 2, z - 4 * cos(a));
    headlamp.intensity = (1 - day) * (inside ? 70 : 16);
    for (const [id, v] of others)
      if (!visible.some((p) => p.id === id)) {
        scene.remove(v.g);
        others.delete(id);
      }
    for (const p of visible) {
      if (p.drive && !p.suv && p.model) load(p.model);
      const custom = cache.get(p.model || "");
      const key = [
        p.suv,
        custom?.uuid,
        p.drive,
        p.name,
        p.skin,
        p.body,
        p.shirt,
        p.hair,
      ].join();
      let v = others.get(p.id);
      if (!v || v.key !== key) {
        if (v) scene.remove(v.g);
        const g = p.drive
          ? p.suv
            ? suv(scene)
            : custom
              ? custom.clone()
              : car(scene)
          : person(scene, p);
        scene.add(g);
        sign(g, p.name, 0, p.drive && p.suv ? 2.72 : 2.22, 0, 2.1);
        g.position.set(p.x, height(p.x, p.z) + (p.jump || 0), p.z);
        others.set(p.id, (v = { g, key }));
      }
      v.g.position.lerp(
        new T.Vector3(p.x, height(p.x, p.z) + (p.jump || 0), p.z),
        min(1, dt * 10),
      );
      v.g.rotation.y = p.a + (p.drive ? 0 : PI);
      v.g.children
        .at(-1)!
        .quaternion.copy(v.g.quaternion)
        .invert()
        .multiply(cam.quaternion);
    }
    let hint = "",
      zone =
        z < -690
          ? "Poop Elisha Forest"
          : z < -340
            ? "The Mountains"
            : z < -132
              ? "Highway"
              : z < -60 && z > -91 && x < 120
                ? "Green Hill"
                : x < -100 && z < 80
                  ? "Bonnie’s Puh"
                  : x > 130
                    ? "Drag Strip"
                    : z > 110
                      ? "Qasim Avenue"
                      : "Susrutha Hills";
    interact = () => {};
    function prompt(txt: string, act: string, lot?: number) {
      hint = "E  ·  " + txt;
      interact = () => {
        ui.send({ act, lot });
        flash = performance.now();
        ui.ping(240);
      };
    }
    if (near(-113, 73))
      prompt(hasPick ? "Pickaxe equipped" : "Take wall pickaxe", "pick");
    if (near(-113, 18, 9.8)) {
      if (hasPick) prompt("Mine crystals · +50 Cum-Coins", "mine");
      else hint = "Collect the pickaxe at the entrance";
    }
    if (near(-57, 91)) {
      if (!inside) {
        hint =
          "E  ·  Car dealership" +
          (s.me.car ? "   /   V  ·  Drive" : "   /   200 CC");
        interact = () => ui.open("dealer");
      }
    }
    if (near(47, 91, 9.8)) {
      if (s.me.car) prompt("Shuhaib · Fill tank · 20 CC", "fuel");
      else hint = "Buy a car first";
    }
    if (near(10, 163)) prompt("Eat · 5 CC", "food");
    if (near(91, 84)) prompt("Train MMA · " + s.me.xp + " XP", "train");
    if (near(104, 72, 4)) {
      hint = "E  ·  Set Coach Siraj photo";
      interact = () => ui.open("coach");
    }
    lots.forEach(([u, v], i) => {
      if (near(u, v + 7, 5)) {
        if (s.owned.includes(i))
          hint =
            (s.me.homes.includes(i) ? "Your villa " : "Owned villa ") + (i + 1);
        else prompt("Buy villa " + (i + 1) + " · 400 CC", "house", i);
      }
    });
    if (abs(x - 96) < 4.5 && abs(z - 73) < 4.5 && !inside) {
      if (!ring) {
        ring = 1;
        hits = 0;
        life = 5;
        punch = "J";
        lastPunch = t;
      }
      if (ring === 1 && t - lastPunch > 1900) {
        life--;
        lastPunch = t;
        if (life <= 0) ring = 3;
      }
      hint =
        ring === 1
          ? `[ ${punch} ]  ${punch === "J" ? "Jab" : punch === "K" ? "Cross" : punch === "L" ? "Hook" : "Uppercut"}  ·  Opponent ${12 - hits} HP  ·  You ${life} HP`
          : (ring === 2 ? "Victory" : "Defeat") + " · Step out to reset";
    } else ring = 0;
    if (!near(145, 94, 11) || !pos.drive) queued = false;
    if (near(145, 94, 11)) {
      if (
        pos.drive &&
        !queued &&
        !waiting &&
        !paused &&
        (!s.race || now > s.race + 45000 || s.winner || now < s.race)
      ) {
        ui.send({ act: "race" });
        queued = true;
        speed = 0;
      }
      if (!pos.drive) hint = "V  ·  Get in your car to race";
      else if (!waiting && raceTime !== s.race)
        prompt("Join drag race", "race");
      else if (!s.race) prompt("Join drag race", "race");
    }
    if (waiting)
      hint = `Starting in ${Math.ceil((s.race - now) / 1000)} · ${s.racers.length}/4 racers`;
    else if (raceTime === s.race && raceTime && pos.drive) {
      if (s.winner) hint = "Winner · " + s.winner;
      else if (now - raceTime < 45000) {
        hint = `Race · ${max(0, Math.round(z + 115))} m remaining`;
        if (z < -115 && finish !== raceTime) {
          ui.send({ act: "finish" });
          finish = raceTime;
        }
      }
      if ((s.winner || now - raceTime >= 45000) && near(145, 94, 11))
        prompt("New drag race", "race");
    }
    phantom.visible = z < -340 && z > -690;

    phantom.lookAt(x, phantom.position.y, z);
    elisha.visible = z < -690;
    poop.visible = false;
    dirt.visible = t < splat;
    if (elisha.visible) {
      const chase = hour >= 3 && hour < 4;

      const v = elisha.position;
      elisha.lookAt(x, v.y, z);
      if (chase) {
        hint = "RUN!  ·  Elisha is throwing poop";

        if (t - throwTime > 1900) {
          throwTime = t;
          poop.position.set(v.x, v.y + 1.4, v.z);
          poop.userData.dest = cam.position.clone();
        }
        if (poop.userData.dest) {
          const f = (t - throwTime) / 1200;
          poop.visible = f < 1;
          poop.position.copy(v).lerp(poop.userData.dest, f);
          poop.position.y += 1.35 * (1 - f) + sin(f * PI) * 3;
          if (f >= 1) {
            if (cam.position.distanceTo(poop.position) < 2.5) {
              splat = t + 1500;
              ui.toast("Hit by Elisha!");
            }
            poop.userData.dest = null;
          }
        }
      }
    }
    if (me?.hp === 0) hint = "Knocked out · Recovering…";
    if (!hint && !inside && visible.some((v) => v.drive && near(v.x, v.z, 6)))
      hint = "F  ·  Ride with driver";
    if (inside && !hint)
      hint = pos.ride
        ? "Passenger · V to exit"
        : `${Math.round(abs(speed) * 3.6)} km/h · Fuel ${Math.ceil(s.me.fuel / 72)}% · V to exit`;
    const clock = `${String(Math.floor(hour)).padStart(2, "0")}:${String(Math.floor(hour * 60) % 60).padStart(2, "0")}`;
    if (previous !== hint + zone + clock) {
      previous = hint + zone + clock;
      ui.info(hint, zone, clock);
    }
    held.visible = hasPick && x < -100 && z < 82 && !inside;
    held.rotation.x = -max(0, 1 - (t - flash) / 320);
    fist.visible = ring === 1;
    fist.position.z = -0.32 - max(0, 1 - (t - flash) / 280) * 0.36;
    gun.visible = sat && !inside && !ring && !held.visible;
    gun.rotation.x = max(0, 1 - (t - flash) / 120) * 0.21;
    cab.g.visible = inside;
    if (inside) {
      cab.g.position.set(x, ground + eye, z);
      cab.g.rotation.set(rise, a, 0, "YXZ");
      cab.draw(driver?.speed ?? speed, turn, !!pos.ride, big);
    }
    renderer.render(scene, cam);
  }
  frame = requestAnimationFrame(loop);
  return {
    pos,
    travel,
    lock,
    photo: land.photo,
    result: (n: string) => {
      if (n.includes("Pickaxe")) hasPick = true;
    },
    async model(f: File) {
      try {
        if (f.size > 16000000) throw Error();
        const data = await f.arrayBuffer(),
          body = await parse(data);
        if (document.querySelector("[data-local-game]")) {
          const version = crypto.randomUUID();
          cache.set(version, body);
          display(body);
          ui.send({ act: "model", version });
          return;
        }
        const r = await fetch("/api/model", {
          method: "POST",
          headers: { "x-player": localStorage.ghKey },
          body: data,
        });
        if (!r.ok) throw Error();
        const { version } = await r.json();
        cache.set(version, body);
        display(body);
        parked.position.set(
          pos.x - 5 * sin(pos.a),
          height(pos.x, pos.z),
          pos.z - 5 * cos(pos.a),
        );
        ui.send({ act: "model" });
      } catch {
        ui.toast("Use a self-contained GLB up to 16 MB");
      }
    },
    dispose() {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("keyup", keyup);
      window.removeEventListener("mousemove", mouse);
      window.removeEventListener("resize", resize);
      window.removeEventListener("blur", blur);
      canvas.removeEventListener("click", click);
      cab.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
