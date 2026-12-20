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
export const places: [string, number, number][] = [
  ["Sasrutha Hils", 0, 56],
  ["Palace", 0, -94],
  ["Car Garage", -34, -94],
  ["Bonnie’s Puh", -113, 76],
  ["Qasim Avenue", 0, 163],
  ["Car Dealership", -57, 91],
  ["Fuel Station", 47, 91],
  ["Siraj Gym", 96, 91],
  ["Drag Strip", 145, 94],
  ["The Mountains", 0, -10505],
  ["Poop Elisha Forest", 0, -10818],
  ["Hospital", -134, 91],
  ["Cinema", 121, 91],
];
export const lots = Array.from({ length: 30 }, (_, i) => [
  (i % 6 < 3 ? -1 : 1) * (20 + (i % 3) * 29),
  Math.floor(i / 6) * 24 - 48,
]);
export const mountain = -10340,
  forest = -10690;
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
export function height(x: number, z: number) {
  const edge = Math.max(0, Math.min(1, (Math.abs(x - 145) - 10) / 5));
  const hill =
    Math.min(9, Math.max(0, (-z - 60) * 0.3)) *
    Math.max(edge, Math.min(1, Math.max(0, (-z - 185) / 10)));
  if (z >= mountain) return hill;
  const fade = Math.min(1, (mountain - z) / 60),
    rugged = Math.max(0, Math.min(1, (z - forest) / 55));
  return (
    hill +
    fade *
      (0.09 * Math.sin(z * 1.1) +
        0.05 * Math.sin(x * 1.7 + z * 0.64) +
        Math.min(1, Math.max(0, (Math.abs(x) - 6) / 50)) *
          (2 + 35 * rugged) *
          (1 + Math.sin(x * 0.052) * Math.sin(z * 0.06)))
  );
}
export type Peer = Look & {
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
  me: Account;
  players: Peer[];
  online: number;
  chat: Message[];
  projectile?: ThrowTarget;
  wonAt?: number;
  locked?: number[];
  admin?: boolean;
  bout?: Bout;
  admitted?: boolean;
  now: number;
  race: number;
  racers: string[];
  winner: string;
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
