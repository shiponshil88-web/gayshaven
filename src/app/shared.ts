import {bridgeLift} from "./bridge";
import {trackX,trackZ} from "./circuit";
import type {Tune,Circuit} from "./circuit";
import {sx,sz,type Match} from "./football";
export const skin = [
  "#ffe0c1",
  "#edb989",
  "#cb895a",
  "#a9633e",
  "#75402a",
  "#42271e",
];
export const hair = [
  "#18181c",
  "#58372a",
  "#915436",
  "#e6be7a",
  "#d2cfca",
  "#a66385",
];
export const outfits = [
  "Streetwear",
  "Alpine Green",
  "Midnight Blue",
  "Crimson",
  "Stone",
  "Violet",
];
export const colors = [
  "#27262a",
  "#427859",
  "#365990",
  "#ae373a",
  "#cbc3ad",
  "#825eb4",
];
export const base = { name: "", body: 0, skin: 2, hair: 0, shirt: 0 };
export type Look = typeof base;
export const forestCenter = 56 - 5000, forest = forestCenter + 128;
export const inForest = (z: number) => z <= forest && z >= forest - 380;
export const mountain = 56 - 6000, northEdge = mountain - 2000;
export const dealer = -71, gym = 124, fuelStation = 24, fuelZ = -238, hospital = 27, cinemaX = -145;
export const station = 139, districtZ = 165, stationRoad = 184, southRoad = 226;
export const cellX = (index: number) => station - 9 + index * 6;
export const fillSeconds=10, cityUnits=6;
export const highway = (x:number,z:number) => z <= -142 && z > forest && Math.abs(x) <= 5;
export const towerX = -25, towerZ = 143, roofY = 85;
export const mallX = 309, mallZ = 36;
export const parkX = 235, parkZ = 38;
export const onRoof = (x:number,z:number) => Math.abs(x-towerX)<10.8 && Math.abs(z-towerZ)<9.8;
export const places: [string, number, number][] = [
  ["Sasrutha Hils", 0, 56],
  ["Kanti Palace", 0, -94],
  ["Car Garage", -34, -94],
  ["Bonnie’s Puh", -113, 76],
  ["Qasim Avenue", 0, 163],
  ["Car Dealership", dealer, 91],
  ["Fuel Station", fuelStation, fuelZ],
  ["Siraj Gym", gym, 91],
  ["The Mountains", 0, mountain],
  ["Poop Elisha Forest", 0, forestCenter],
  ["Hospital", hospital, 91],
  ["Cinema", cinemaX, districtZ+12],
  ["Police Station", station, stationRoad-6],
  ["Qasim Real Estates", towerX, towerZ+14],
  ["Ittihad Square Park", parkX, parkZ+45],
  ["Football Stadium",sx,sz+71],
  ["Ahsan Mall",mallX,mallZ+41],
  ["Racing Circuit",trackX+80,trackZ-575],
];
export const lots = Array.from({ length: 30 }, (_, i) => [
  (i % 6 < 3 ? -1 : 1) * (20 + (i % 3) * 29),
  Math.floor(i / 6) * 24 - 48,
]);
export function insideVilla(p: Peer, lot: number) {
  const site = lots[lot];
  return !!site && !p.drive && !p.ride && p.hp > 0 && Math.abs(p.x-site[0]) < 9.3 && Math.abs(p.z-site[1]) < 4.9;
}
export type Invitation = { id: string; host: string; name: string; lot: number; expires: number };
export type VillaEvent = { id: string; lot: number; text: string; until: number };
export function onGravel(x: number,z: number) {
  const dz=Math.abs(z-forestCenter);
  return x>5 && x<=55 && (dz<=3 || (x<13 && dz<11 && (13-x)**2+(11-dz)**2>=64));
}
export const fleet = [
  "Street sedan",
  "Sprint GT",
  "Velocity RS",
  "Apex Sport",
  "Summit SUV",
  "Trail SUV",
];
export function eventTime(now: number) {
  const cycle = Math.floor(now / 3600000),
    hour = (now / 150000) % 24;
  return {
    cycle,
    hour,
    camping: new Date(now).getUTCDay() === 6 && hour >= 18,
  };
}
export type ThrowTarget = { x: number; z: number; at: number };
export type Message = { id: string; text: string };
export type Bout = {
  ids: string[];
  hp: number[];
  end: number;
  result?: string;
};
// Both ridge roads split north of the mountain sign and return to the valley.
export const passStart=mountain-24, passLength=1920;
const smooth=(v:number)=>{const t=Math.max(0,Math.min(1,v));return t*t*(3-2*t)};
export function passProfile(z:number,side:number){
  const t=Math.max(0,Math.min(1,(passStart-z)/passLength))*Math.PI;
  const rise=Math.sin(t)**2, wave=6*t+side*.8;
  const span=218+52*Math.sin(wave);
  const dx=(Math.sin(2*t)*span+rise*312*Math.cos(wave))*Math.PI/passLength;
  const scale=Math.hypot(1,dx);
  const climb=smooth((Math.min(t,Math.PI-t)/Math.PI-.14)/.36);
  return {x:side*rise*span,scale,grade:climb*(46+side*3),bank:side*climb*.032*Math.sin(wave)};
}
export const passPath=[-1,1].map(side=>Array.from({length:passLength/4+1},(_,i)=>{
  const z=passStart-i*4;
  return `${i?'L':'M'}${passProfile(z,side).x.toFixed(2)} ${z}`;
}).join('')).join('');
export function nearPass(x:number,z:number){
  const p=passProfile(z,Math.sign(x));
  return Math.abs(x)<16 || Math.abs(x-p.x)<18*p.scale;
}
export function height(x:number,z:number){return terrainHeight(x,z)+bridgeLift(x,z);}
export function terrainHeight(x: number, z: number) {
  const hill = Math.min(9, Math.max(0, (-z - 60) * 0.3));
  if (z >= mountain || Math.abs(x)<=8) return hill;
  const fade = Math.min(1, (mountain-z)/350);
  const ridge = (1-Math.exp(-(Math.abs(x)-8)/260)) * (104 + 22*Math.sin(z/90) + 16*Math.cos(x/73+z/140));
  const natural=fade*(ridge+.032*Math.sin(z*.81)+.022*Math.sin(x*1.2+z*.51));
  const p=passProfile(z,Math.sign(x)), offset=(x-p.x)/p.scale;
  // Flat junctions and a wide graded shoulder keep coarse terrain triangles off the lane.
  const deck=p.grade+offset*p.bank;
  const blend=smooth((Math.abs(offset)-10)/54);
  return hill+smooth((Math.abs(x)-8)/14)*(deck+(natural-deck)*blend);
}
export function suspension(x:number,z:number,a:number,big:boolean) {
  const w = big ? 1.03 : 0.91, d = big ? 1.55 : 1.32;
  const c = Math.cos(a), s = Math.sin(a);
  const wheel = (u:number,v:number) => height(x+c*u+s*v,z-s*u+c*v);
  const fl=wheel(-w,-d),fr=wheel(w,-d),rl=wheel(-w,d),rr=wheel(w,d);
  return {y:(fl+fr+rl+rr)/4, pitch:Math.atan2(fl+fr-rl-rr,4*d), roll:Math.atan2(fr+rr-fl-rl,4*w)};
}
export type Peer = Look & {
  tune?:Tune;
  rooftop?: boolean;
  resting?: { lot: number; side: number; until: number };
  pitch?: number;
  yaw?: number;
  variant?: number;
  park?: { x: number; z: number; a: number };
  camp?: { x: number; z: number };
  armed?: boolean;
  punchAt?: number;
  jump?: number;
  speed?: number;
  x: number;
  z: number;
  a: number;
  id: string;
  drive: boolean;
  ride: string;
  suv?: boolean;
  model?: string;
  team: number;
  hp: number;
  shot: number;
};
export type Account = {
  garage?:Record<number,Tune>;
  fillUntil?: number;
  wantedUntil?: number;
  jail?: {cell:number;until:number;stage:0|1|2;entered?:number};
  variant?: number;
  event?: { cycle: number; hits: number; camped: boolean; hospital?: boolean };
  suv?: boolean;
  model?: string;
  look: Look;
  coins: number;
  car: boolean;
  fuel: number;
  xp: number;
  homes: number[];
};
export type State = {
  circuit?:Circuit;
  match?:Match;
  busted?:number;
  invite?: Invitation;
  events?: VillaEvent[];
  me: Account;
  players: Peer[];
  online: number;
  chat: Message[];
  projectile?: ThrowTarget;
  locked?: number[];
  admin?: boolean;
  bout?: Bout;
  admitted?: boolean;
  now: number;
  owned: number[];
  id: string;
  notice: string;
  scores: number[];
};
export const book = [
  `This game is strictly for Yr 11B.`,
  `In order to buy a house or buy food, fuel, you must dig into Bonnie's Puh.`,
  `Cum-Coins are the game currency.`,
  `A Gym is provided for MMA. The more you train, the better you get in the ring.`,
  `Please don't abuse loopholes in the code, it ruins my hard work.`,
  `Saturday (UTC), 18:00–24:00 in game: camp in Poop Elisha Forest under the aurora. Dodge Elisha! Five hits send you to hospital. Surviving campers get heavy weapons for the next game day. First team to 10 wins 1,000 Cum-Coins.`,
];
