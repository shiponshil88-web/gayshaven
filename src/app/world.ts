import {inArena} from "./circuit";
import {fillSeconds} from "./shared";
import {buildTrack,modify} from './track';
import {at,defaults,delta,gridSpot,inBay,length,locate,nearLine,stamp} from './circuit';
import {contact} from './physics';
import {output,reflections} from './lighting';
import {mallFloor} from "./mall";
import {actions,atStadium,duration,formation,sides,sx,sz} from './football';
import {animateFootball,ballView} from './stadium';
import {Race,grid,racers} from './race';
import {patrol,roadblocks} from "./pursuit";
import { traffic } from "./traffic";
import { body } from "./physics";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { grounded, box, group, sign, person, strideLegs, walkingSurface, city, car, suv, vehicle } from "./city";
import {
  base,
  height,
  lots,
  places,
  State,
  mountain,
  mallX,mallZ,inForest, forestCenter, districtZ, dealer, station, cellX, northEdge, gym, fuelStation, fuelZ, parkX, parkZ, towerX, towerZ, roofY, onRoof, hospital, cinemaX, suspension, onGravel,
  eventTime,
  Peer,
} from "./shared";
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
export type Quality="Low"|"Medium"|"High";
export type Engine = ReturnType<typeof start>;
export function start(root: HTMLDivElement, ui: UI, spawn: number) {
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(75, 1, 0.035, 1150);
  const saved=localStorage.ghQuality;
  let quality:Quality=saved==='Low'||saved==='Medium'?saved:'High';
  function createRenderer(){
    const gl=new T.WebGLRenderer({antialias:quality!=='Low',preserveDrawingBuffer:true});
    gl.toneMapping=T.ACESFilmicToneMapping;
    gl.toneMappingExposure=1.03;
    gl.outputColorSpace=T.SRGBColorSpace;
    gl.shadowMap.type=T.PCFShadowMap;
    root.replaceChildren(gl.domElement);
    return gl;
  }
  let renderer=createRenderer(), canvas=renderer.domElement;
  let post:ReturnType<typeof output>;
  let fps=0,frames=0,sampleTime=performance.now();
  function resize() {
    renderer.setSize(innerWidth, innerHeight);
    post?.resize();
    cam.aspect = innerWidth / innerHeight;
    cam.updateProjectionMatrix();
  }
  const sun = new T.DirectionalLight(0xffe1bc, 2),
    ambient = new T.HemisphereLight(0xc4dbff, 0xb18d73, 1),
    rim = new T.DirectionalLight(0xb4d5ff,.3),
    headlamp = new T.PointLight(0xffeaca, 12, 23);
  rim.position.set(-.7,.45,.75);
  scene.add(sun, sun.target, ambient, rim, headlamp, cam);
  sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-66,right:66,top:66,bottom:-66,near:1,far:460});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=.047;
  sun.shadow.bias=-.000075;
  sun.shadow.radius=1.65;
  sun.shadow.intensity=.78;
  sun.shadow.autoUpdate=false;
  let lastShadow=-Infinity;
  const fog = (scene.fog = new T.Fog(0xd3b7af, 34, 620));
  const land = city(scene),
    cab = cockpit(scene), skyBox = sky(scene);
  let environment=reflections(renderer,scene,skyBox.dome);
  function configure(){
    const low=quality==='Low', high=quality==='High';
    renderer.setPixelRatio(low?1:Math.min(devicePixelRatio,high?2:1.35));
    renderer.shadowMap.enabled=!low;
    sun.castShadow=!low;
    sun.shadow.needsUpdate=true;
    cam.far=low?700:high?1150:930;
    // Keep the original sky inside the shorter frustum.
    skyBox.stars.scale.setScalar(cam.far/1150);
    skyBox.stars.geometry.setDrawRange(0,low?245:high?980:600);
    post=high?output(renderer,scene,cam):undefined;
    resize();
  }
  configure();
  function setQuality(next:Quality){
    if(next===quality)return;
    const replace=(next==='Low')!==(quality==='Low');
    quality=next;
    post?.dispose();
    if(replace){
      // MSAA is a WebGL context attribute. Swap only the renderer, not the world.
      canvas.removeEventListener('click',click);
      canvas.removeEventListener('wheel',wheel);
      environment.dispose();
      sun.shadow.dispose();sun.shadow.map=null;
      renderer.dispose();renderer.forceContextLoss();
      renderer=createRenderer();canvas=renderer.domElement;
      canvas.addEventListener('click',click);
      canvas.addEventListener('wheel',wheel,{passive:false});
      environment=reflections(renderer,scene,skyBox.dome);
    }
    configure();
  }
  const noon=new T.Color(.69,.82,1.03), sunset=new T.Color(1.12,.48,.24),
    midnight=new T.Color(.014,.025,.072), warm=new T.Color(0xffa16a), daylight=new T.Color(0xfff2da);
  const pos = {
      rooftop: false,
      contacts: [0,0,0],
      park: { x: 0, z: 0, a: 0 },
      pitch: 0,
      yaw: 0,
      jump: 0,
      speed: 0,
      x: 0,
      z: 0,
      a: 0,
      drive: false,
      ride: "",
    },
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
    ring = 0,
    punch = "",
    hits = 0,
    life = 5,
    lastPunch = 0,
    flash = 0,
    throwTime = 0,
    splat = 0,
    parked = car(scene, "#3356aa");
  parked.position.set(dealer-7, 0, 90);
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
  gun.scale.set(0.14, 0.16, 0.8);
  gun.position.set(0.23, -0.22, -0.67);
  const barrel = box(
    cam,
    "#272631",
    0.23,
    -0.18,
    -1.13,
    0.115,
    0.115,
    0.5,
    new T.CylinderGeometry(0.5, 0.5, 1, 12),
  );
  barrel.rotation.x = Math.PI / 2;
  const phantom = person(scene, { ...base, skin: 5 });
  phantom.traverse((v) => {
    if (!(v instanceof T.Mesh) || v.name==='contact') return;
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
  const bots = Array.from({ length: 30 }, (_, i) =>
    i < 21
      ? car(scene, ["#663b55", "#dcdcdc", "#5682b5", "#af6637", "#a4ac98"][i%5])
      : person(scene, { ...base, skin: i % 6, shirt: i % 6 }),
  );
  const updateGate=buildTrack(scene,land.rails);
  let gateClosed=true;
  const pack=[1,2,3].map(i=>vehicle(scene,i));
  let bay=false,onGrid=0,lap=0,lapStart=0,prevS=0,meters=0,lastLap=0,bestLap=0;
  const drawBall=ballView(scene);
  let teamAvatar:T.Group|undefined,kit='',joined=0,keeper=false;
  let race:Race|undefined;
  const rivals=racers.map((_,i)=>{const g=vehicle(scene,i+1);g.visible=false;return g;});
  const blockade=roadblocks(scene);
  const patrolCars:ReturnType<typeof body>[]=[];
  const pursue=patrol(scene,land.blocked,patrolCars);
  const struck=new Set<object>();
  let sentence=0, stage=-1, escapeRetry=0, filling=0;
  const simulate = traffic(
    land.blocks,patrolCars,
    land.rails,
    land.rocks,
    land.sidewalks,
    pedestrian=>{
      const account=ui.state().me;
      if(!pos.drive || account.wantedUntil || account.fillUntil || account.jail) return;
      struck.add(pedestrian);
      if(struck.size>=2){
        ui.send({act:"sidewalk"});
        struck.clear();
      }
    },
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
    return grounded(body);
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
  let exiting = false,
    lockId: number | undefined,
    lastState: State | undefined,
    received = 0,
    bodyYaw = 0;
  const parkedPeers = new Map<string, T.Group>(),
    camps = new Map<string, T.Group>();
  let companion: T.Group | undefined;
  const video = document.createElement("video");
  video.crossOrigin = "anonymous";
  video.loop = true;
  video.muted = true;
  video.playsInline = true;
  function cinema(active: boolean) {
    const screen = land.screen;
    if (active && !screen.map) {
      video.src =
        process.env.NEXT_PUBLIC_CINEMA_URL ||
        "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4";
      screen.map = new T.VideoTexture(video);
      screen.map.colorSpace = T.SRGBColorSpace;
      screen.needsUpdate = true;
      void video.play().catch(() => {
        if (screen.map) ui.toast("Cinema stream unavailable");
      });
    } else if (!active && screen.map) {
      video.pause();
      video.removeAttribute("src");
      video.load();
      screen.map.dispose();
      screen.map = null;
      screen.needsUpdate = true;
    }
  }
  function head(g: T.Group, p: Peer) {
    const pivot = g.getObjectByName("head");
    if (pivot) pivot.rotation.set(-(p.pitch || 0), p.yaw || 0, 0, "YXZ");
  }
  function punchPeer() {
    ui.send({ act: "punch" });
    flash = performance.now();
    ui.ping(130);
  }
  function spawnAt(i: number) {
    const [, x, z] = places[i];
    pos.x = x;
    pos.z = z;
    pos.a = 0;
    pos.ride = "";
    resetMotion();
    look = 0;
    pitch = x===parkX ? .15 : 0;
    if (x===mallX || i === 1 || i === 2 || i === 3 || i === 7) pos.drive = false;
  }
  spawnAt(spawn);
  const home = lots[ui.state().me.homes[0]];
  if (home) {
    pos.x = home[0]; pos.z = home[1]+7;
  }
  let chassis: ReturnType<typeof suspension> | undefined;
  let sleeper: T.Group | undefined;
  let wasResting = false;
  function lieDown(g:T.Group, p:Peer) {
    const rest = p.resting!;
    const [x,z] = lots[rest.lot];
    const f = clamp((ui.state().now - rest.until + 12000)/650,0,1);
    g.position.set(x-6+rest.side*0.74,1.07,z-1.06);
    g.rotation.set(-PI/2*f,0,0,"YXZ");
  }
  parked.position.set(pos.x + 3.6, height(pos.x + 3.6, pos.z), pos.z);
  Object.assign(pos.park, { x: parked.position.x, z: pos.z });
  function lock() {
    try {
      canvas.requestPointerLock?.()?.catch(() => {});
    } catch {}
  }
  const near = (x: number, z: number, r = 5.75) =>
    Math.hypot(x - pos.x, z - pos.z) < r;
  const down = (k: string) => Number(pressed.has(k));
  let photoMode=false, orbit=0, elevation=.24, zoom=5, distance=5;
  let subject:T.Group|undefined, subjectKey="";
  function photoView(enabled:boolean){
    photoMode=enabled;
    blur();
    if(enabled){
      orbit=pos.a; elevation=near(parkX,parkZ,52)?.07:.24;
      zoom=distance=pos.drive||pos.ride?8:4.5;
    }else if(subject) subject.visible=false;
  }
  function wheel(e:WheelEvent){
    if(!photoMode)return;
    e.preventDefault();
    zoom=clamp(zoom*Math.exp(e.deltaY*.0014),pos.drive||pos.ride?4:1.6,32);
  }
  canvas.addEventListener('wheel',wheel,{passive:false});
  function mouse(e: MouseEvent) {
    if(photoMode){
      if(e.buttons&1){
        orbit-=e.movementX*.006;
        elevation=clamp(elevation+e.movementY*.005,-.38,1.49);
      }
      return;
    }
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
    if (ring === 4) {
      punchPeer();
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
    if(s.me.fillUntil || (s.me.jail && !["w","a","s","d","arrowup","arrowdown","arrowleft","arrowright","e"].includes(key))) return;
    const player=s.match?.roster[s.id];
    if(s.match?.invite && ['y','n'].includes(key)){
      if(key==='y'&&(pos.drive||pos.ride||s.me.wantedUntil))return ui.toast('Exit your vehicle and lose the police first');
      ui.send({act:key==='y'?'acceptBall':'declineBall'});return;
    }
    if(atStadium(pos)&&!pos.drive&&!pos.ride){
      if(key==='i'||key==='e'){
        if(s.me.wantedUntil)return ui.toast('Lose the police first');
        ui.send({act:key==='i'?'inviteBall':player?'leaveBall':'joinBall'});
        if(key==='i')ui.toast('Inviting online players · 45 s to join');
        return;
      }
      if(player){
        if(key==='v'||key==='f')return ui.toast('E · Leave football first');
        if(key==='g'){
          if(Object.values(s.match!.roster).some(q=>q!==player&&q.side===player.side&&q.keeper))return ui.toast('Your team already has a keeper');
          ui.send({act:'keeper'});return;
        }
        if(actions[key]){
          if(!player.keeper && ['q','r'].includes(key))return ui.toast('G · Become goalkeeper');
          ui.send({act:'football',move:actions[key]});ui.ping(180);return;
        }
      }
    }
    const meet=s.circuit?.meet,entered=meet?.rows.some(r=>r.id===s.id&&!r.out);
    if(!player&&key==='g'){ui.open('garage');return;}
    if(meet&&!meet.end&&entered&&key==='x'){ui.send({act:'quitLap'});return;}
    if(meet&&!meet.start&&!entered&&['y','n'].includes(key)){
      if(key==='y'&&(!pos.drive||s.me.wantedUntil||!s.me.fuel))return ui.toast('Enter a fueled car and lose the police first');
      ui.send({act:key==='y'?'joinLap':'quitLap'});return;
    }
    if(meet&&!meet.start&&s.id===meet.host&&key==='r'){ui.send({act:'launchLap'});return;}
    if(!meet&&nearLine(pos)&&['r','i'].includes(key)){
      if(!pos.drive||s.me.wantedUntil||!s.me.fuel)return ui.toast('Enter a fueled car and lose the police first');
      ui.send({act:key==='r'?'quickLap':'inviteLap'});return;
    }
    if(!race && near(fuelStation,fuelZ,13) && /^[123]$/.test(key)){
      if(pos.ride||!s.me.car||!s.me.fuel||s.me.wantedUntil)return ui.toast('A fueled car and no police pursuit required');
      race=new Race(Number(key)-1);resetMotion();
      Object.assign(pos,{x:2.55,z:grid,a:0,drive:true,rooftop:false});
      look=pitch=0;parked.visible=false;ui.send({act:'drive'});return;
    }
    if(race && key==='x'){race=undefined;ui.toast('Race cancelled');return;}
    if (key === "l" && lockId !== undefined) {
      ui.send({ act: "lock", lot: lockId });
      return;
    }
    if (ring === 4 && ["j", "k", "l", "i"].includes(key)) {
      punchPeer();
      return;
    }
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
    if ((key==="v" || key==="f") && (pos.rooftop || (!pos.drive && !pos.ride && (near(towerX,towerZ,12.8) || (abs(pos.x-mallX)<22.6 && abs(pos.z-mallZ)<32.6))))) return ui.toast("Step outside to drive");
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
        exiting = true;
        ui.send({ act: "exit" });
        speed = look = 0;
      } else if (!s.me.car)
        ui.toast("Buy a car at the dealership · 200 Cum-Coins");
      else if (!s.me.fuel) ui.toast("Empty tank · Travel to the fuel station");
      else {
        if (
          land.doors.some(
            (d) =>
              abs(pos.x - d.x) < d.w / 2 && pos.z < d.z && pos.z > d.z - d.d,
          )
        )
          return ui.toast("Step outside to drive");
        if (near(parked.position.x, parked.position.z, 6)) {
          pos.x = parked.position.x;
          pos.z = parked.position.z;
          pos.a = parked.rotation.y;
        }
        pos.drive = true;
        ui.send({ act: "drive" });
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
        ui.send({ act: "ride", target: driver.id });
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
    if(pos.rooftop) return onRoof(x,z);
    const jail=ui.state().me.jail;
    if(jail && (jail.stage || abs(x-cellX(jail.cell))>2.5 || z<154.55 || z>159.5))return false;
    const r = pos.drive ? (ui.state().me.suv ? 1.22 : 1.06) : 0.36;
    if (
      abs(x) > (z < mountain || z > -145 ? 825 : x>0 && z>=-645 ? 470 : 290) ||
      z > 238 ||
      z < northEdge
    )
      return false;
    if(pos.drive && abs(x-mallX)<22.6 && abs(z-mallZ)<32.6)return false;
    if(pos.drive && Math.hypot(x-towerX,z-towerZ)<13.7)return false;
    if(gateClosed && abs(x-192)<r+.2 && abs(z+249)<7)return false;
    return !land.blocked(x, z, r);
  }
  function loop(t: number) {
    frame = requestAnimationFrame(loop);
    const dt = clamp((t - last) / 1000, 0, 0.055);
    last = t;
    frames++;
    if(t-sampleTime>=500){fps=Math.round(frames*1000/(t-sampleTime));frames=0;sampleTime=t;}
    const s = ui.state(),
      now = s.now,
      me = s.players.find((v) => v.id === s.id),
      hour = (now % 3600000) / 150000,
      angle = ((hour - 6) / 12) * PI,
      day = clamp(sin(angle) * 3 + 0.45, 0, 1),
      event = eventTime(now).camping;
    const match=s.match,football=match?.roster[s.id];
    if(match&&football && (joined!==football.joined || keeper!==football.keeper)){
      joined=football.joined;keeper=football.keeper;
      resetMotion();Object.assign(pos,formation(match,s.id),{rooftop:false,drive:false,ride:''});
      pitch=look=0;
    }
    if(race&&(!pos.drive||!s.me.fuel||s.me.jail||pos.z>grid+45)){
      race=undefined;ui.toast('Race ended');
    }
    if (lastState !== s) {
      received = t;
      lastState = s;
      if (s.admitted) {
        exiting = true;
        pos.x = hospital;
        pos.z = 79;
        pos.a = 0;
        pos.drive = false;
        pos.ride = "";
        resetMotion();
      }
      if (!me?.ride) exiting = false;
      if (!exiting && me?.ride && !pos.drive && me.ride !== pos.ride) {
        pos.ride = me.ride;
        pos.x = me.x;
        pos.z = me.z;
        pos.a = me.a;
        resetMotion();
      }
      if (
        pos.ride &&
        me &&
        !me.ride &&
        !s.players.some((p) => p.id === pos.ride)
      ) {
        pos.ride = "";
        look = 0;
      }
    }
    if (!me?.resting && sleeper) {
      scene.remove(sleeper);
      sleeper = undefined;
    }
    if (me?.resting || wasResting) {
      if (me) {
        pos.drive = false; pos.ride = "";
        pos.x = me.x; pos.z = me.z; pos.a = 0;
        resetMotion();
        if (me.resting) lieDown(sleeper ??= person(scene,me),me);
      }
      wasResting = !!me?.resting;
    }
    const jail=s.me.jail;
    if(jail && (sentence!==jail.until || stage!==jail.stage)){
      if(pos.drive){parked.position.set(pos.x,height(pos.x,pos.z),pos.z);parked.rotation.y=pos.a;}
      sentence=jail.until;stage=jail.stage;
      resetMotion();pos.drive=false;pos.ride="";
      pos.x=cellX(jail.cell);pos.z=stage===2?153.45:stage===1?155.6:158.5;
      pitch=look=pos.a=0;
      escapeRetry=0;
    } else if(!jail && sentence){
      sentence=0; stage=-1;resetMotion();
      pos.z=147;pos.a=pitch=look=0;
    }
    if(s.me.fillUntil && !filling){resetMotion();filling=s.me.fillUntil;}
    if(!s.me.fillUntil)filling=0;
    if(filling && s.now>=filling && document.pointerLockElement)document.exitPointerLock();
    if(s.me.wantedUntil || !pos.drive)struck.clear();
    const activeBout = s.bout?.ids.includes(s.id);
    land.trainer.visible = !s.bout;
    phantom.visible = pos.z < mountain;
    elisha.visible = inForest(pos.z);
    for (const d of land.doors) {
      const allowed =
        !s.locked?.includes(d.id) ||
        (d.id === -1 ? s.admin : s.me.homes.includes(d.id));
      const open =
        !pos.drive &&
        !pos.ride &&
        near(d.x, d.z, 3.25) &&
        (allowed || pos.z < d.z);
      const other = s.players.some(
        (q) =>
          q.id !== s.id &&
          !q.drive &&
          !q.ride &&
          Math.hypot(q.x - d.x, q.z - d.z) < 3,
      );
      d.mesh.position.x +=
        ((open || (other && !s.locked?.includes(d.id)) ? d.x + 2.25 : d.x) -
          d.mesh.position.x) *
        min(1, dt * 13);
      d.block[2] = open ? -5 : 1.15;
    }
    if(pos.rooftop && (!onRoof(pos.x,pos.z) || pos.drive || pos.ride || jail)) pos.rooftop=false;
    const paused = !!filling || ui.paused() || !!me?.resting || me?.hp === 0;
    if (paused) blur();
    const matchTime=now+t-received;
    const meet=s.circuit?.meet,slot=meet?.rows.findIndex(v=>v.id===s.id&&!v.out)??-1;
    const staged=!!(meet?.start&&!meet.end&&slot>=0&&matchTime<meet.start);
    if(meet?.start&&!meet.end&&slot>=0&&pos.drive&&(onGrid!==meet.start||staged)){
      onGrid=meet.start;resetMotion();look=pitch=0;Object.assign(pos,gridSpot(slot));lap=meters=0;
    }
    if(!inBay(pos)||!pos.drive)bay=false;
    else if(!bay&&!paused){bay=true;resetMotion();if(!s.me.model)ui.open('tuning');else ui.toast('Equip a dealership car to tune it');}
    if (!s.me.fuel && pos.drive) speed = 0;
    const forward =
        (down("w") || down("arrowup")) - (down("s") || down("arrowdown")),
      turn =
        (down("a") || down("arrowleft")) - (down("d") || down("arrowright"));
    const owner = s.players.find((v) => v.id === pos.ride);
    const driver = owner?.drive
      ? owner
      : owner?.park
        ? { ...owner, ...owner.park, speed: 0 }
        : undefined;
    const big = !!(pos.ride ? driver?.suv : s.me.suv);
    const eye = big ? 1.77 : 1.38;
    const variant = s.me.variant ?? (s.me.suv ? 4 : 0);
    const tune=(!s.me.model&&s.me.garage?.[variant])||defaults(variant);
    const vmax=(big?44:52)*(1+(tune.top-50)*.005);
    const selection = s.me.model || String(variant)+JSON.stringify(tune);
    if (selection !== exterior) {
      exterior = selection;
      display(
        cache.get(selection) ||
          (variant === 0
            ? stock
            : variant === 4
              ? utility
              : vehicle(new T.Group(), variant)),
      );
    }
    if(!s.me.model&&parked.userData.setup!==selection){modify(parked,variant,s.me.garage?.[variant]);parked.userData.setup=selection;}
    if (s.me.model && !s.me.suv) load(s.me.model);
    parked.visible = !pos.drive;
    const visible = s.players.filter(
      (v) => v.id !== s.id && v.id !== pos.ride && !v.ride,
    );
    let dx = 0,
      dz = 0;
    if (pos.ride) {
      if (driver) {
        const dtNet = min(0.15, (t - received) / 1000),
          lead = (driver.speed || 0) * dtNet;
        const f = 1 - Math.exp(-dt * 17);
        pos.x += (driver.x - sin(driver.a) * lead - pos.x) * f;
        pos.z += (driver.z - cos(driver.a) * lead - pos.z) * f;
        pos.a += Math.atan2(sin(driver.a - pos.a), cos(driver.a - pos.a)) * f;
      }
    } else if (pos.drive) {
      speed =
        paused || staged || !s.me.fuel || (race&&race.time<0)
          ? 0
          : clamp(
              speed +
                forward * dt * (speed * forward < 0 ? 23*(.5+tune.brakes*.01) : (big ? 8.5 : 10)*(.6+tune.power*.008)),
              -10,
              vmax,
            );
      speed *= Math.exp(-dt * (down(" ") ? 3+tune.brakes*.06 : forward ? 0.07 : 0.78));
      if (onGravel(pos.x,pos.z)) speed *= Math.exp(-dt*0.28);
      const yaw = turn * dt * clamp(speed * 0.25, -1, 1) * (big ? 1.36 : 1.64)*(.75+tune.grip*.005);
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
      if(football&&!paused){
        const phase=(matchTime-football.at)/duration(football.move);
        if(phase>=0 && phase<1 && ['slide','left','right'].includes(football.move)){
          const angle=pos.a+(football.move==='slide'?0:football.move==='left'?PI/2:-PI/2);
          const burst=dt*8.4*sin(phase*PI);
          dx=-sin(angle)*burst;dz=-cos(angle)*burst;
        }
      }
      bob += Math.hypot(dx, dz) * 2.5;
    }
    const actor = body(
      pos.x,
      pos.z,
      pos.drive ? (big ? "suv" : "car") : "walk",
      pos.a,
    );
    const drag = Math.exp(-dt * (pos.drive ? (down(" ") ? 2 : 3+tune.grip*.08) : 5));
    const inputX = dt ? dx / dt : 0,
      inputZ = dt ? dz / dt : 0;
    actor.vx = inputX + slideX * drag;
    actor.vz = inputZ + slideZ * drag;
    if (me?.resting || filling || jail?.stage) actor.inv = 0;
    const cpu:Peer[]=(s.circuit?.bots??[]).map((b,i)=>{
      const sample=at(b.meters+b.speed*min(.18,(t-received)/1000),b.lane),g=pack[i];
      g.position.set(sample.x,9.06,sample.z);g.rotation.y=sample.a;
      return {...sample,...base,id:'cpu'+i,speed:b.speed,drive:true,ride:'',team:0,hp:100,shot:0};
    });
    if(staged)actor.inv=0;
    const wanted=!!s.me.wantedUntil && now+t-received<s.me.wantedUntil;
    const closures=blockade(wanted,t);
    gateClosed=updateGate(pos.x,pos.z,dt);
    const impact = simulate(
      actor,
      parked,
      !!s.me.suv,
      visible.filter(p=>!p.rooftop).concat(cpu),
      dt,
      valid,
      (event || (hour >= 3 && hour < 4)) && inForest(pos.z),
      !!pos.ride || pos.rooftop,
      race,closures,quality==="Low",
    );
    for(const [i,g] of rivals.entries()){
      g.visible=race?.tier===i;
      if(race && g.visible){const b=race.rival;g.position.set(b.x,height(b.x,b.z)+.11,b.z);g.rotation.y=b.a;}
    }
    if(race?.result){ui.toast(race.result);ui.ping(660);race=undefined;}
    if(pos.rooftop){
      if(valid(actor.x+dx,actor.z))actor.x+=dx;
      if(valid(actor.x,actor.z+dz))actor.z+=dz;
    }
    if (!pos.ride) {
      pos.x = actor.x;
      pos.z = actor.z;
      if (pos.drive) {
        speed = clamp(-sin(pos.a) * actor.vx - cos(pos.a) * actor.vz, -15, vmax);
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
    if(jail){
      if(stage===2){
        pos.a=0; pitch=clamp(pitch,-0.25,0.25);
        pos.z=clamp(pos.z-forward*dt*2.1,148,153.45);
        if(pos.z<=148 && t>=escapeRetry){escapeRetry=t+1000;ui.send({act:"escape"});}
      } else if(stage===0 && !valid(pos.x,pos.z)){
        pos.x=cellX(jail.cell);pos.z=158.5;resetMotion();
      }
    }
    const target=pos.ride ? body(pos.x,pos.z,big?"suv":"car",pos.a) : actor;
    pos.contacts=pursue(target,wanted,dt,t);
    if (!pos.drive) {
      pos.park.x = parked.position.x;
      pos.park.z = parked.position.z;
      pos.park.a = parked.rotation.y;
    }
    const diff = Math.atan2(sin(pos.a - bodyYaw), cos(pos.a - bodyYaw));
    bodyYaw =
      pos.a -
      clamp(diff, -0.95, 0.95) * Math.exp(-dt * (forward || turn ? 9 : 0.55));
    pos.pitch = pitch;
    pos.yaw = pos.drive || pos.ride ? look : pos.a - bodyYaw;
    pos.speed = pos.drive ? speed : 0;
    landing *= Math.exp(-dt * 12);
    shake *= Math.exp(-dt * 10);
    if (impact > 5 && (pos.drive || impact > 8) && t - lastImpact > 260) {
      lastImpact = t;
      shake = min(0.11, impact * 0.005);
      ui.ping(58);
    }
    const { x, z, a } = pos,
      inside = !!(pos.drive || pos.ride),
      stride = inside || pos.jump ? 0 : min(1, Math.hypot(dx, dz) * 9),
      seat = pos.ride ? 0.36 : -0.36;
    if (inside) {
      const wheels = suspension(x,z,a,big);
      if (!chassis || abs(chassis.y-wheels.y)>2) chassis = wheels;
      const stiffness=.4+tune.stiffness*.012;
      wheels.y+=(tune.height-50)*.002;
      const response = 1-Math.exp(-dt*8*stiffness);
      chassis.y += (wheels.y-chassis.y)*(1-Math.exp(-dt*14*stiffness));
      chassis.pitch += (wheels.pitch-chassis.pitch)*response;
      chassis.roll += (wheels.roll-chassis.roll)*response;
    } else chassis = undefined;
    const ground = pos.rooftop ? roofY+.06 : chassis?.y ?? height(x,z)+mallFloor(x,z), rise = chassis?.pitch ?? 0, roll = chassis?.roll ?? 0;
    cam.position.set(
      x + cos(a) * (inside ? seat : sin(bob) * 0.034 * stride),
      ground +
        (inside
          ? eye
          : (stage===2?3:stage===1?2.67:1.72) +
            pos.jump -
            0.32 * landing * (1 - landing) +
            sin(2 * bob) * 0.059 * stride) +
        shake * sin(t * 0.092),
      z - (inside ? seat * sin(a) : 0),
    );
    cam.rotation.set(
      pitch + rise + shake * 0.45 * cos(t * 0.074),
      a + (inside ? look : 0),
      roll + sin(bob) * 0.014 * stride,
      "YXZ",
    );
    if(match)drawBall(match.ball,dt,clamp((t-received)/1000,0,.125));
    if(teamAvatar)teamAvatar.visible=false;
    if(football&&!inside&&!photoMode){
      const key=[football.side,football.keeper,s.me.look.body,s.me.look.skin,s.me.look.hair].join();
      if(!teamAvatar||kit!==key){
        if(teamAvatar)scene.remove(teamAvatar);kit=key;
        teamAvatar=person(scene,{...s.me.look,shirt:football.keeper?1:football.side+2});
      }
      teamAvatar.visible=true;teamAvatar.position.set(x,.06+pos.jump,z);
      teamAvatar.rotation.set(0,a+PI,0,'YXZ');strideLegs(teamAvatar,Math.hypot(dx,dz),dt);
      for(const arm of ['leftArm','rightArm'])teamAvatar.getObjectByName(arm)!.rotation.x=0;
      animateFootball(teamAvatar,football,matchTime);
      cam.position.set(x+sin(a)*4.3,3.15+pos.jump,z+cos(a)*4.3);
      cam.rotation.set(clamp(pitch-.35,-.85,.1),a,0,'YXZ');
    }
    if (me?.resting) {
      const [u,v] = lots[me.resting.lot];
      cam.position.set(u-3.4,3.25,v+1.35);
      cam.lookAt(u-6,1,v-2);
    }
    if(photoMode){
      const lookNow=me??s.me.look;
      const model=pos.ride ? owner?.model : s.me.model;
      const custom=cache.get(model||'');
      const carType=pos.ride ? owner?.variant??(big?4:0) : variant;
      if(model && !custom)load(model);
      const key=inside ? [carType,custom?.uuid,parked.uuid,pos.ride].join() : [lookNow.body,lookNow.skin,lookNow.hair,lookNow.shirt].join();
      if(!subject || key!==subjectKey){
        if(subject)scene.remove(subject);
        subjectKey=key;
        subject=inside ? pos.drive ? parked.clone() : custom?.clone()??vehicle(scene,carType) : person(scene,lookNow);
        scene.add(subject);
      }
      subject.visible=true;
      const surface=pos.rooftop || inside ? 0 : walkingSurface(land.sidewalks,x,z);
      subject.position.set(x,ground+(inside?0:pos.jump+surface),z);
      subject.rotation.set(rise,a+(inside?0:PI),roll,'YXZ');
      distance=T.MathUtils.damp(distance,zoom,10,dt);
      const radius=distance*cos(elevation), focus=subject.position.y+1;
      const cx=x+sin(orbit)*radius, cz=z+cos(orbit)*radius;
      cam.position.set(cx,max((pos.rooftop?roofY:height(cx,cz))+.22,focus+distance*sin(elevation)),cz);
      cam.lookAt(x,focus,z);
    }
    land.updatePlants(cam.position);
    skyBox.dome.position.copy(cam.position);
    skyBox.uniforms.day.value = day;
    skyBox.uniforms.time.value = angle;
    skyBox.stars.material.opacity = (1 - day) * 0.85;
    skyBox.uniforms.aurora.value = event && inForest(z) ? 1 : 0;
    skyBox.uniforms.drift.value = t * 0.00044;
    land.illuminate(x, z);
    cinema(abs(x - cinemaX) < 9.8 && z > districtZ-7.88 && z < districtZ+7.95);
    const altitude=abs(sin(angle)), phase=sin(angle)>=0?1:-1;
    const dusk=1-T.MathUtils.smoothstep(altitude,.01,.43);
    // Ease out of city haze along the highway, independently of encounter triggers.
    const openSky=T.MathUtils.smoothstep(-z,80,790);
    const ridge=T.MathUtils.smoothstep(-z,-forestCenter-80,-mountain+240);
    const reach=pos.rooftop?1100:620+370*openSky+110*ridge;
    fog.near=T.MathUtils.damp(fog.near,34+62*openSky+24*ridge,3,dt);
    const draw=quality==='Low'?.62:quality==='Medium'?.82:1;
    fog.far=Math.min(cam.far-12,T.MathUtils.damp(fog.far,draw*(reach-64*(1-day)-35*dusk),3,dt));
    fog.color.copy(noon).lerp(sunset,dusk).lerp(midnight,1-day);
    skyBox.uniforms.horizon.value.copy(fog.color);
    environment.update(angle,day);
    if(t-lastShadow>65 || abs(x-sun.target.position.x)+abs(z-sun.target.position.z)>8){
      sun.target.position.set(Math.round(x*4)/4,ground,Math.round(z*4)/4);
      sun.position.set(phase*cos(angle),max(.08,altitude),-.46*phase).normalize().multiplyScalar(215).add(sun.target.position);
      sun.shadow.needsUpdate=true;
      lastShadow=t;
    }
    sun.color.setHex(0x9bbcff).lerp(daylight,day).lerp(warm,dusk*day);
    sun.intensity=.42*(1-day)+day*(1.95+1.06*altitude);
    ambient.intensity=.47+day*.58;
    rim.intensity=.13+.23*day;
    for(const pane of land.facadeLights) pane.emissiveIntensity=.025+1.95*(1-day);
    land.pool.opacity = (1 - day) * .38;
    land.glass.emissiveIntensity = (1 - day) * .85;
    land.light.emissiveIntensity = (1 - day) * 4.2;
    headlamp.position.set(x - 4 * sin(a), ground + 2, z - 4 * cos(a));
    headlamp.intensity = (1 - day) * (inside ? 70 : 16);
    for (const [id, g] of parkedPeers)
      if (
        !s.players.some(
          (q) => q.id === id && !q.drive && q.park && q.id !== pos.ride,
        )
      ) {
        scene.remove(g);
        parkedPeers.delete(id);
      }
    for (const [id, g] of camps)
      if (!s.players.some((q) => q.id === id && q.camp)) {
        scene.remove(g);
        camps.delete(id);
      }
    for (const q of s.players) {
      if (q.camp) {
        const u = q.camp.x + 3,
          v = q.camp.z - 3;
        let g = camps.get(q.id);
        if (!g) {
          g = group(scene);
          camps.set(q.id, g);
          box(g, "#e87d2e", 0, 1, 0, 4, 3, 4, new T.ConeGeometry(0.5, 1, 4));
          box(
            g,
            "!#ff932a",
            -2,
            0.54,
            2,
            0.82,
            1.2,
            0.82,
            new T.ConeGeometry(0.5, 1, 7),
          );
        }
        g.position.set(u, height(u, v), v);
        g.children[1].scale.y = 1.1 + 0.23 * sin(t * 0.015);
        g.children[1].position.y = height(u - 2, v + 2) - g.position.y + 0.5;
      }
      if (q.id === s.id || q.drive || !q.park || q.id === pos.ride) continue;
      let g = parkedPeers.get(q.id);
      const k = [
        q.model,JSON.stringify(q.tune),
        q.variant,
        q.suv,
        cache.get(q.model || "")?.uuid,
      ].join();
      if (q.model) load(q.model);
      if (!g || g.name !== k) {
        if (g) scene.remove(g);
        g =
          cache.get(q.model || "")?.clone() ||
          vehicle(scene, q.variant ?? (q.suv ? 4 : 0));
        if(!q.model)modify(g,q.variant??(q.suv?4:0),q.tune);
        g.name = k;
        scene.add(g);
        parkedPeers.set(q.id, g);
      }
      g.position.set(q.park.x, height(q.park.x, q.park.z), q.park.z);
      g.rotation.y = q.park.a;
    }
    const seatmate = pos.drive
      ? s.players.find((q) => q.ride === s.id)
      : pos.ride && owner?.drive
        ? owner
        : undefined;
    if (!seatmate || seatmate.id !== companion?.name) {
      if (companion) cab.g.remove(companion);
      companion = undefined;
    }
    if (seatmate) {
      if (!companion) {
        companion = person(cab.g, seatmate);
        companion.name = seatmate.id;
        companion.rotation.y = PI;
      }
      companion.position.set(pos.drive ? 0.36 : -0.36, -1.6, 0);
      head(companion, seatmate);
    }
    for (const [id, v] of others)
      if (!visible.some((p) => p.id === id)) {
        scene.remove(v.g);
        others.delete(id);
      }
    for (const p of visible) {
      if (p.drive && !p.suv && p.model) load(p.model);
      const custom = cache.get(p.model || "");
      const teammate=match?.roster[p.id];
      const key = [
        teammate?.side,teammate?.keeper,
        p.suv,
        p.variant,JSON.stringify(p.tune),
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
            ? vehicle(scene, p.variant ?? 4)
            : custom
              ? custom.clone()
              : vehicle(scene, p.variant)
          : person(scene, teammate?{...p,shirt:teammate.keeper?1:teammate.side+2}:p);
        scene.add(g);
        if(p.drive&&!p.model)modify(g,p.variant??(p.suv?4:0),p.tune);
        sign(g, teammate?`${sides[teammate.side]} · ${p.name}`:p.name, 0, p.drive && p.suv ? 2.72 : 2.22, 0, 2.1);
        g.position.set(p.x, (p.rooftop ? roofY+.06 : height(p.x, p.z)+mallFloor(p.x,p.z)) + (p.jump || 0), p.z);
        others.set(p.id, (v = { g, key }));
      }
      const oldX=v.g.position.x, oldZ=v.g.position.z;
      if(!!p.rooftop!==!!v.g.userData.rooftop){
        v.g.userData.rooftop=p.rooftop;
        v.g.position.set(p.x,p.rooftop?roofY+.06:height(p.x,p.z)+mallFloor(p.x,p.z),p.z);
      }
      v.g.position.lerp(
        new T.Vector3(p.x, (p.rooftop ? roofY+.06 : height(p.x, p.z)+mallFloor(p.x,p.z)) + (p.jump || 0), p.z),
        min(1, dt * 10),
      );
      const slope = p.drive ? suspension(p.x,p.z,p.a,!!p.suv) : undefined;
      v.g.rotation.set(slope?.pitch || 0, p.a + (p.drive ? 0 : PI - (p.yaw || 0)),slope?.roll || 0,"YXZ");
      if (p.resting) lieDown(v.g,p);
      if (!p.drive) {
        head(v.g, p);
        strideLegs(v.g,p.jump||p.resting?0:Math.hypot(v.g.position.x-oldX,v.g.position.z-oldZ),dt);
        const arm = v.g.getObjectByName("leftArm")!;
        arm.rotation.x = now - (p.punchAt || 0) < 230 ? -1.5 : 0;
        if(teammate){
          v.g.getObjectByName('rightArm')!.rotation.x=0;
          v.g.position.y=.06+(p.jump||0);animateFootball(v.g,teammate,matchTime);
        }
      }
      v.g.children.at(-1)!.visible=!photoMode;
      v.g.children
        .at(-1)!
        .quaternion.copy(v.g.quaternion)
        .invert()
        .multiply(cam.quaternion);
    }
    let hint = "",
      zone =
        abs(x-mallX)<21 && abs(z-mallZ)<55?"Ahsan Mall":near(parkX,parkZ,52)?"Ittihad Square Park":near(towerX,towerZ,15)?"Qasim Real Estates":near(fuelStation,fuelZ,16)?"Fuel Station":
        abs(x-station)<13 && abs(z-districtZ)<12 ? "Police Station" : inForest(z)
          ? "Poop Elisha Forest"
          : z <= mountain
            ? "The Mountains"
            : z < forestCenter ? "Mountain pass" : z < -132
              ? "Highway"
              : z < -60 && z > -91 && x < 120
                ? "Green Hill"
                : x < -100 && x > -125 && z < 80
                  ? "Bonnie’s Puh"
                  : z > 110
                      ? "Qasim Avenue"
                      : "Sasrutha Hils";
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
      if (hasPick) prompt("Mine crystals · +10 Cum-Coins", "mine");
      else hint = "Collect the pickaxe at the entrance";
    }
    if (abs(x - dealer) < 17.5 && z > 69 && z < 94) {
      if (!inside) {
        hint =
          "E  ·  Car dealership" +
          (s.me.car ? "   /   V  ·  Drive" : "   /   200 CC");
        interact = () => ui.open("dealer");
      }
    }
    if (near(fuelStation, fuelZ, 12)) {
      if (s.me.wantedUntil) hint="Lose the police before refueling";
      else if(pos.ride) hint="Driver only";
      else if (s.me.car) prompt(`Shuhaib · Fill tank · ${fillSeconds} s · 20 CC`, "fuel");
      else hint = "Buy a car first";
    }
    if (near(10, 163)) prompt("Eat · 5 CC", "food");
    if (near(gym-5, 84)) prompt("Train MMA · " + s.me.xp + " XP", "train");
    if (near(gym+8, 72, 4)) {
      hint = "E  ·  Set Coach Siraj photo";
      interact = () => ui.open("coach");
    }
    if(!inside && !pos.rooftop && near(towerX+4.5,towerZ+3,2.8) && z>towerZ+2){
      hint="E  ·  Set Qasim photo";
      interact=()=>ui.open("qasim");
    }
    if(!inside && (pos.rooftop ? near(towerX,towerZ+8.65,3) : z>towerZ+2 && near(towerX,towerZ+3,2.65))){
      hint=pos.rooftop ? "E  ·  Lift to lobby" : "E  ·  Lift to helipad";
      interact=()=>{
        pos.rooftop=!pos.rooftop;
        resetMotion();
        pos.x=towerX; pos.z=towerZ+(pos.rooftop?8.4:4.4);
        pos.a=pos.rooftop?0:PI; pitch=pos.rooftop?-.28:0;
        ui.ping(420);
      };
    }
    lockId = undefined;
    if (!inside && (z < mountain || inForest(z)))
      prompt(
        event && inForest(z)
          ? "Join Saturday aurora camp"
          : "Set up tent & campfire",
        "camp",
      );
    if (!inside && near(0, -114, 4.9)) {
      if (s.admin) {
        lockId = -1;
        hint =
          "Admin Palace · L to " + (s.locked?.includes(-1) ? "unlock" : "lock");
      } else if (s.locked?.includes(-1))
        hint = "Palace locked · Admin access only";
    }
    lots.forEach(([u, v], i) => {
      if (
        near(u, v + 7, 5) ||
        (s.me.homes.includes(i) && near(u, v + 5, 4.9))
      ) {
        if (s.me.homes.includes(i) && near(u, v + 5, 4.9)) {
          lockId = i;
          hint =
            "Villa " +
            (i + 1) +
            " · L to " +
            (s.locked?.includes(i) ? "unlock" : "lock");
        } else if (s.locked?.includes(i)) hint = "Villa locked";
        else if (s.owned.includes(i))
          hint =
            (s.me.homes.includes(i) ? "Your villa " : "Owned villa ") + (i + 1);
        else prompt("Buy villa " + (i + 1) + " · 400 CC", "house", i);
      }
    });
    if (activeBout) {
      ring = 4;
      hint = s.bout?.result || "Click to punch · Face your opponent";
    } else if (abs(x - gym) < 4.5 && abs(z - 73) < 4.5 && !inside) {
      if (!ring || ring === 4) {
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
    phantom.visible = z < mountain;

    phantom.lookAt(x, phantom.position.y, z);
    elisha.visible = inForest(z);
    poop.visible = false;
    dirt.visible = t < splat;
    if (elisha.visible) {
      const chase = event || (hour >= 3 && hour < 4);

      const v = elisha.position;
      elisha.lookAt(x, v.y, z);
      if (chase) {
        if (!hint) hint = "RUN!  ·  Elisha is throwing poop";

        if (event) {
          const shot = s.projectile;
          if (shot) {
            const f = clamp((now + t - received - shot.at) / 1200, 0, 1);
            poop.visible = f < 1;
            poop.position
              .copy(v)
              .lerp(
                new T.Vector3(shot.x, height(shot.x, shot.z) + 1.55, shot.z),
                f,
              );
            poop.position.y += 1.35 * (1 - f) + sin(f * PI) * 3;
          }
        } else if (t - throwTime > 1900) {
          throwTime = t;
          poop.position.set(v.x, v.y + 1.4, v.z);
          poop.userData.dest = cam.position.clone();
        }
        if (!event && poop.userData.dest) {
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
    if (!inside && near(parked.position.x, parked.position.z, 6) && !hint)
      hint = "V  ·  Drive your car";
    if (inside && !hint)
      hint = pos.ride
        ? "Passenger · V to exit"
        : `${Math.round(abs(speed) * 3.6)} km/h · Fuel ${Math.ceil(s.me.fuel / 72)}% · V to exit`;
    if(atStadium(pos)){
      zone='Football Stadium';
      if(inside)hint='V · Exit vehicle to play football';
      else if(!football)hint='E · Join football     I · Join & invite everyone online';
      else hint='J · Pass    K · Shoot    L · Cross    H · Slide tackle\n'+(football.keeper?'Q · Dive left    R · Dive right    G · Outfield':'G · Goalkeeper')+'    I · Invite all    E · Leave';
    }
    if(!race && !pos.ride && near(fuelStation,fuelZ,13)){
      hint+='\nRace to Poop Elisha Forest · '+racers.map((r,i)=>`${i+1} · ${r.name} (${r.level})`).join('   ');
    }
    if(wanted && z< -152 && z> -566 && x> -8 && x<43)
      hint="Highway closed · Take the west bridge to Kanti Palace";
    if(race){
      const gap=Math.round(race.rival.z-z);
      hint=`Tier ${race.tier+1} · ${race.driver.name}  /  Poop Elisha Forest  /  X · Cancel\n`+(race.time<0?`Starting in ${Math.ceil(-race.time)}`:`${Math.round(abs(speed)*3.6)} km/h   ·   ${Math.max(0,Math.round(z-forestCenter))} m left   ·   ${abs(gap)} m ${gap>=0?'ahead':'behind'}   ·   ${race.time.toFixed(1)} s`);
    }
    if(inArena(x,z)){
      zone=inBay(pos)?'Tuning Bay':'Racing Circuit';
      const track=locate(pos);
      if(pos.drive&&track.d<=9.6&&!staged){
        const move=delta(track.s-prevS);
        if(abs(move)>8){lap=meters=0;}
        else if(lap){
          meters+=move;
          if(meters>=length){lastLap=t-lapStart;bestLap=bestLap?min(lastLap,bestLap):lastLap;lap++;meters-=length;lapStart=t;}
        }else if(prevS>length-8&&track.s<8&&move>0){lap=1;lapStart=t;meters=track.s;}
        hint+=meet?.rows[slot]?.time?`\nFinished ${stamp(meet.rows[slot].time)}    Last ${stamp(lastLap||undefined)}    Best ${stamp(bestLap||undefined)}`:`\nLap ${lap||1}   ${lap?stamp(t-lapStart):'0:00.00'}    Last ${stamp(lastLap||undefined)}    Best ${stamp(bestLap||undefined)}`;
      }else {lap=meters=0;}
      prevS=track.s;
      if(!pos.drive&&!pos.ride&&nearLine(pos))hint='G · Garage    V · Drive    Start a race under the gantry';
      if(pos.drive&&inBay(pos)&&!s.me.model){hint+='\nE · Tune car';interact=()=>ui.open('tuning');}
    }else {lap=meters=prevS=0;}
    if (me?.resting) hint = `Resting · Villa ${me.resting.lot+1}`;
    if(filling){hint="";interact=()=>{};}
    if(jail){
      interact=()=>{};
      if(stage===2) hint="Hold W / ↑ to crawl outside";
      else if(stage===1) prompt("Enter vent","vent");
      else if(near(cellX(jail.cell),155.6,2.85))prompt("Climb onto bed","climb");
      else hint="Approach the bed beneath the vent";
    }
    const clock = `${String(Math.floor(hour)).padStart(2, "0")}:${String(Math.floor(hour * 60) % 60).padStart(2, "0")}`;
    if (previous !== hint + zone + clock) {
      previous = hint + zone + clock;
      ui.info(hint, zone, clock);
    }
    held.visible = hasPick && x < -100 && x > -125 && z < 82 && !inside;
    held.rotation.x = -max(0, 1 - (t - flash) / 320);
    fist.visible = ring === 1 || ring === 4;
    fist.position.z = -0.32 - max(0, 1 - (t - flash) / 280) * 0.36;
    barrel.visible = gun.visible =
      !!me?.armed && !football && !jail && !me.resting && !inside && !ring && !held.visible;
    gun.rotation.x = max(0, 1 - (t - flash) / 120) * 0.21;
    if(photoMode) held.visible=fist.visible=gun.visible=barrel.visible=dirt.visible=false;
    cab.g.visible = inside && !photoMode;
    if (cab.g.visible) {
      cab.g.position.set(x, ground + eye, z);
      cab.g.rotation.set(rise, a, roll, "YXZ");
      cab.draw(renderer,driver?.speed ?? speed, turn, !!pos.ride, big);
    }
    if(post) post.draw(); else renderer.render(scene, cam);
  }
  frame = requestAnimationFrame(loop);
  return {
    pos, setQuality, get fps(){return fps;},
    equip(variant:number){
      const s=ui.state();
      if(!s.me.garage?.[variant]||!s.me.fuel||pos.ride||pos.rooftop||s.me.jail||s.me.fillUntil||s.me.wantedUntil||race||s.match?.roster[s.id]||s.circuit?.meet?.rows.some(r=>r.id===s.id&&!r.out&&!r.time)||abs(speed)>1||s.players.some(q=>q.ride===s.id||q.id===s.id&&(q.resting||!q.hp)))return 'Stop outside with fuel and leave active events first.';
      if(land.doors.some(d=>abs(pos.x-d.x)<d.w/2&&pos.z<d.z&&pos.z>d.z-d.d))return 'Step outside to spawn.';
      const occupied=[...bots.filter(g=>g.visible),...pack,...land.residents,land.showcase].map(g=>g.position);
      for(const q of s.players)if(q.id!==s.id){occupied.push(new T.Vector3(q.x,0,q.z));if(!q.drive&&q.park)occupied.push(new T.Vector3(q.park.x,0,q.park.z));}
      for(const [u,v] of [[0,0],[0,4],[0,-4],[4,0],[-4,0],[0,8],[0,-8]]){
        const x=pos.x+u*cos(pos.a)+v*sin(pos.a),z=pos.z-u*sin(pos.a)+v*cos(pos.a);
        if(!valid(x,z)||land.blocked(x,z,3)||occupied.some(q=>Math.hypot(q.x-x,q.z-z)<6)||abs(x-mallX)<24&&abs(z-mallZ)<35||Math.hypot(x-towerX,z-towerZ)<15)continue;
        const test=body(x,z,'suv',pos.a);
        if(land.rails.some(([a,b,w,d,r])=>abs(a-x)<w+d+4&&abs(b-z)<w+d+4&&contact(test,{...body(a,b,'car',r),w:w/2+.35,d:d/2+.35})))continue;
        resetMotion();Object.assign(pos,{x,z,drive:true});parked.visible=false;pitch=look=0;
        ui.send({act:'equip',variant});return '';
      }
      return 'Not enough clearance. Move to an open road.';
    },
    lock,
    photo: land.photo,
    portrait: land.portrait,
    photoView,
    capture(){
      if(!photoMode)return;
      const link=document.createElement('a');
      link.download=`GaysHaven-${Date.now()}.png`;
      link.href=renderer.domElement.toDataURL('image/png');
      link.click();
    },
    result: (n: string) => {
      if (n.includes("Pickaxe")) hasPick = true;
      if (n.startsWith("Elisha ·")) splat = performance.now() + 1500;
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
      canvas.removeEventListener("wheel",wheel);
      cinema(false);
      cab.dispose();
      post?.dispose();
      environment.dispose();
      sun.shadow.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
