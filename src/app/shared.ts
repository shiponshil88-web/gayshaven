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
  ["Susrutha Hills", 0, 56],
  ["Palace", 0, -94],
  ["Car Garage", -34, -94],
  ["Bonnie’s Puh", -113, 76],
  ["Qasim Avenue", 0, 163],
  ["Car Dealership", -57, 91],
  ["Fuel Station", 47, 91],
  ["Siraj Gym", 96, 91],
  ["Drag Strip", 145, 94],
  ["The Mountains", 0, -505],
  ["Poop Elisha Forest", 0, -818],
];
export const lots = Array.from({ length: 30 }, (_, i) => [
  (i % 6 < 3 ? -1 : 1) * (20 + (i % 3) * 29),
  Math.floor(i / 6) * 24 - 48,
]);
export function height(x: number, z: number) {
  return (
    Math.min(9, Math.max(0, (-z - 60) * 0.3)) +
    (z < -340
      ? Math.min(1, Math.max(0, (Math.abs(x) - 7) / 48)) *
        Math.min(1, (-340 - z) / 75) *
        (z > -690 ? 10 : 2) *
        (1 + Math.sin(x * 0.052) * Math.sin(z * 0.06))
      : 0)
  );
}
export type Peer = Look & {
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
  chat: string[];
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
  `Every Saturday, the players will be split into teams. They will be provided with weapons to cause mass destruction. Winning team receives 1,000 Cum-Coins.`,
];
