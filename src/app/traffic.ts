import type {Race} from "./race";
import { strideLegs, walkingSurface } from "./city";
import type { Group } from "three";
import { body, resolve, type Body } from "./physics";
import { dealer, height, forestCenter, mountain, forest, type Peer } from "./shared";

// NPC routes run parallel to Z. Project rotated bodies onto the lane and
// measure bumper clearance, rather than testing just the centre ray.
export function laneSpeed(car:Body, cruise:number, bodies:Body[], low:number, high:number){
  const dir=Math.sign(cruise);
  let limit=Math.abs(cruise);
  for(const other of bodies){
    const ahead=(other.z-car.z)*dir;
    if(ahead<=0 || ahead>85 || other.z<low-3 || other.z>high+3)continue;
    const c=Math.abs(Math.cos(other.a)), s=Math.abs(Math.sin(other.a));
    if(Math.abs(other.x-car.x)>car.w+c*other.w+s*other.d+.25)continue;
    const gap=ahead-car.d-c*other.d-s*other.w-1.65;
    const lead=Math.max(0,dir*other.vz);
    // Allow for a braking lead car and reserve a short reaction interval.
    const safe=Math.sqrt(lead*lead+12*Math.max(0,gap-.25*Math.abs(car.vz)));
    limit=Math.min(limit,safe,Math.max(0,lead+gap*1.6));
  }
  return limit<.05 ? 0 : dir*limit;
}

export function traffic(
  blocks:number[][],
  patrolCars:Body[],
  rails:number[][],
  rocks: number[][],
  sidewalks:Parameters<typeof walkingSurface>[0],
  onStrike:(pedestrian:Body)=>void,
  bots: Group[],
  residents: Group[],
  showcase: Group,
  phantom: Group,
  elisha: Group,
) {
  const obstacles = rocks.map(([x,z,r]) => ({...body(x,z,"walk"),w:r,d:r,inv:0}));
  const barriers=rails.map(([x,z,w,d,a=0])=>({...body(x,z,'car',a),inv:0,w:w/2,d:d/2}));
  // Only retain scenery capable of intersecting either through lane.
  const roadside = barriers.concat(blocks.map(([x,z,w,d])=>({...body(x,z,'car'),inv:0,w,d})),obstacles)
    .filter(b=>Math.abs(b.x)<5+b.w*Math.abs(Math.cos(b.a))+b.d*Math.abs(Math.sin(b.a)) && b.z>=forestCenter && b.z<216);
  const highwayCars = 18;
  const agents = bots.concat(residents, phantom, elisha).map((g, i) => {
    const k = i % 2 ? 1 : -1,
      moving = i < bots.length,
      car = i < highwayCars+3;
    const lane = moving
      ? car
        ? -k * 2.55
        : k * 5.6
      : g === phantom || g === elisha
        ? 9
        : g.position.x;
    const home =
      g === phantom
        ? mountain - 179
        : g === elisha
          ? forest - 136
          : g.position.z;
    const low = i < highwayCars ? forestCenter + 20 : car ? -85 : -57,
      high = i < highwayCars ? -150 : car ? 205 : 173;
    const cruise = car ? k * (i < highwayCars ? 21 + i%5 : 9) : moving ? 1.3 : 0;
    const z = i < highwayCars ? high - (i+0.5)*(high-low)/highwayCars : moving ? low + ((i * 53 + 72) % (high - low)) : home;
    const b = body(lane, z, car ? "car" : "walk", car && k === 1 ? Math.PI : 0);
    b.vz = cruise;
    return {
      g,
      b,
      lane,
      home,
      low,
      high,
      cruise, desired:cruise,
      lift: moving ? 0.11 : g.position.y,
    };
  });
  const pedestrians = new Set(agents.slice(highwayCars+3,bots.length).map(a=>a.b));
  const display = body(
    showcase.position.x,
    showcase.position.z,
    "suv",
    showcase.rotation.y,
  );
  let parked = body(dealer-7, 90, "car");
  const cap = (x: number, r: number) => Math.min(r, Math.max(-r, x));
  return function simulate(
    player: Body,
    park: Group,
    big: boolean,
    peers: Peer[],
    dt: number,
    validate: (x: number, z: number) => boolean,
    chase: boolean,
    riding: boolean,
    race?:Race,
    closures:Body[]=[],
    lowDetail=false,
  ) {
    if (
      parked.x !== park.position.x ||
      parked.z !== park.position.z ||
      big !== parked.w > 1.1
    )
      parked = body(
        park.position.x,
        park.position.z,
        big ? "suv" : "car",
        park.rotation.y,
      );
    // Keep remote traffic moving cheaply outside the interaction radius.
    for(let i=0;i<bots.length;i++){
      const {g,b,cruise,lane,low,high}=agents[i];
      const range=b.vehicle?220:(i%2?85:32);
      g.visible=!lowDetail || Math.hypot(b.x-player.x,b.z-player.z)<range;
      if(!g.visible){
        b.x=lane;b.vx=0;b.vz=cruise;b.z+=dt*cruise;
        if(b.z>high || b.z<low)b.z=cruise>0?low:high;
      }
    }
    const all = agents.filter(({ g }) => g.visible).map((a) => a.b);
    for (const agent of agents) {
      const { g, b } = agent;
      if (g === phantom && player.z < mountain) {
        if (
          Math.hypot(b.x - player.x, b.z - player.z) > 54 ||
          performance.now() > (g.userData.next ?? 0)
        ) {
          const a = Math.random() * 6.28,
            r = 10 + Math.random() * 28;
          agent.lane = b.x = player.x + Math.cos(a) * r;
          agent.home = b.z = player.z + Math.sin(a) * r;
          g.userData.next = performance.now() + 3500 + Math.random() * 3500;
        }
      }
      if (
        g === elisha &&
        chase &&
        Math.hypot(b.x - player.x, b.z - player.z) > 45
      ) {
        b.x = player.x + 12;
        b.z = player.z - 17;
      }
    }
    if(race)all.push(race.rival);
    all.push(display);
    if (park.visible) all.push(parked);
    if (!riding) all.push(player);
    const remote = peers.map((p) => {
      const b = body(p.x, p.z, p.drive ? (p.suv ? "suv" : "car") : "walk", p.a);
      b.inv = 0;
      b.vx = -Math.sin(p.a) * (p.speed || 0);
      b.vz = -Math.cos(p.a) * (p.speed || 0);
      return b;
    });
    for (const p of peers)
      if (!p.drive && p.park) {
        const b = body(p.park.x, p.park.z, p.suv ? "suv" : "car", p.park.a);
        b.inv = 0;
        remote.push(b);
      }
    all.push(
      ...remote.filter(
        (b) => Math.abs(b.x - player.x) < 125 && Math.abs(b.z - player.z) < 125,
      ),
    );
    const ahead=[...all,...remote.filter(b=>!all.includes(b)),...roadside,...closures,...patrolCars];
    for(const a of agents)if(a.g.visible && a.b.vehicle){
      a.desired=laneSpeed(a.b,a.cruise,ahead,a.low,a.high);
    }
    const contacts = all.filter(b => b.inv && b.z < mountain+16).map(b => ({
      b, nearby: obstacles.filter(r=>Math.abs(r.x-b.x)<16 && Math.abs(r.z-b.z)<16)
    }));
    const edges=all.filter(b=>b.inv && (b.vehicle || b===player) && b.z< -78 && (b.z>forestCenter-20 || b.z<mountain)).map(b=>{
      const near=barriers.filter(r=>Math.abs(r.z-b.z)<26 && Math.abs(r.x-b.x)<16);
      for(const r of closures)if(Math.abs(r.z-b.z)<32 && Math.abs(r.x-b.x)<32)near.push(r);
      return {b,near};
    });
    let impact = 0;
    const steps = Math.max(1, Math.ceil(dt * 150)),
      h = dt / steps;
    for (let n = 0; n < steps; n++) {
      const oldPlayer=player.z, oldRival=race?.rival.z??0;
      if(race && !race.result){
        race.time+=h;
        if(race.time>=0)race.steer(h,all);
        else {player.vx=player.vz=race.rival.vx=race.rival.vz=0;}
      }
      for (const { g, b, cruise, desired, low, high, lane, home } of agents) {
        if(!g.visible)continue;
        const hunting = g === elisha && chase;
        const targetX = hunting ? player.x : lane,
          targetZ = hunting ? Math.min(forest - 1, player.z) : home;
        const recovery = b.vehicle ? 2.4 : 4;
        const vx = cap(
          (targetX - b.x) * (hunting ? 0.45 : 1.4),
          hunting ? 12 : 2.1,
        );
        const vz = b.vehicle ? desired : cruise ||
          cap((targetZ - b.z) * (hunting ? 0.45 : 1.4), hunting ? 12 : 2.1);
        b.vx += cap((vx - b.vx) * recovery * h, 12 * h);
        if(b.vehicle){
          const braking=(b.vz-vz)*Math.sign(cruise)>0;
          b.vz+=cap(vz-b.vz,(braking?9:3.2)*h);
        }else b.vz+=cap((vz-b.vz)*recovery*h,16*h);
        if (
          cruise &&
          ((cruise > 0 && b.z > high) || (cruise < 0 && b.z < low))
        ) {
          const entry=cruise>0?low:high;
          if(b.vehicle && ahead.some(o=>o!==b && Math.abs(o.x-lane)<3 && Math.abs(o.z-entry)<8)){
            b.vz=0;continue;
          }
          b.z = entry;
          if(b.vehicle)b.vz=0;
          b.x = lane;
        }
      }
      for (const b of [display, parked]) {
        b.vx *= Math.exp(-3 * h);
        b.vz *= Math.exp(-3 * h);
      }
      for (const b of all) {
        if (!b.inv) continue;
        const x = b.x + h * b.vx,
          z = b.z + h * b.vz;
        if (b !== player || validate(x, b.z)) b.x = x;
        else {
          impact = Math.max(impact, Math.abs(b.vx));
          b.vx *= -0.18;
        }
        if (b !== player || validate(b.x, z)) b.z = z;
        else {
          impact = Math.max(impact, Math.abs(b.vz));
          b.vz *= -0.18;
        }
      }
      for (const {b, nearby} of contacts) for (const r of nearby) {
        const hit = resolve(b,r);
        if (b===player) impact = Math.max(impact,hit);
      }
      for (let pass = 0; pass < 3; pass++) {
        for (let i = 0; i < all.length; i++)
          for (let j = i + 1; j < all.length; j++) {
            const a = all[i],
              b = all[j];
            const hit = resolve(a, b);
            if(hit>0 && player.vehicle && (a===player || b===player)){
              const ped=a===player?b:a;
              if(pedestrians.has(ped) && sidewalks.bounds.some(([x,z,w,d])=>
                Math.abs(ped.x-x)<=w+ped.w && Math.abs(ped.z-z)<=d+ped.w &&
                Math.abs(player.x-x)<w+player.w*Math.abs(Math.cos(player.a))+player.d*Math.abs(Math.sin(player.a)) &&
                Math.abs(player.z-z)<d+player.d*Math.abs(Math.cos(player.a))+player.w*Math.abs(Math.sin(player.a)))) onStrike(ped);
            }
            if ((a === player || b === player) && (a.vehicle || b.vehicle))
              impact = Math.max(impact, hit);
          }
        for(const {b,near} of edges)for(const rail of near){
          const hit=resolve(b,rail);if(b===player)impact=Math.max(impact,hit);
        }
        if(race){
          // Close the station access gap behind the grid during competition.
          for(const b of [race.rival,player]){
            const limit=5.46-b.w*Math.abs(Math.cos(b.a))-b.d*Math.abs(Math.sin(b.a));
            if(Math.abs(b.x)>limit){b.x=cap(b.x,limit);if(b.x*b.vx>0)b.vx*=-.2;}
          }
        }
      }
      if(race && !race.result)race.finish(player,h,oldPlayer,oldRival);
    }
    for (const { g, b, lift, cruise } of agents) {
      if(!g.visible)continue;
      let floor = lift;
      if (!b.vehicle) {
        const dx=b.x-g.position.x, dz=b.z-g.position.z;
        const distance=Math.hypot(dx,dz);
        if(cruise) {
          floor=walkingSurface(sidewalks,b.x,b.z);
          if(distance>0.0001 && distance<1) g.rotation.y=Math.atan2(dx,dz);
        }
        strideLegs(g,distance,dt);
      } else if (cruise) g.rotation.y = b.a;
      g.position.set(b.x, height(b.x,b.z)+floor,b.z);
    }
    showcase.position.set(display.x, height(display.x, display.z), display.z);
    if (park.visible)
      park.position.set(parked.x, height(parked.x, parked.z), parked.z);
    return impact;
  };
}
