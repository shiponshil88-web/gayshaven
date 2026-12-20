import { db } from "@/db";
import { sql, eq } from "drizzle-orm";
import { residents, villas, models } from "@/db/schema";
import { Account, base, Peer, lots } from "../../shared";

type Client = {
  p: Peer;
  m: Account;
  last: number;
  work: number;
  msg: number;
  fuel: number;
  dead: number;
  pick: boolean;
};
const clients = new Map<string, Client>(),
  homes = new Map<number, string>();
let chat: string[] = [],
  race = 0,
  racers: string[] = [],
  winner = "",
  scores = [0, 0],
  round = 0;
let ready: Promise<void> | undefined;
async function init() {
  await db.execute(
    sql`create table if not exists residents (key text primary key,data jsonb not null)`,
  );
  await db.execute(
    sql`create table if not exists villas (id integer primary key,owner text not null)`,
  );
  for (const v of await db.select().from(villas)) homes.set(v.id, v.owner);
}
const say = (s: string) => {
  chat = [...chat.slice(-24), s];
};
async function save(key: string, m: Account) {
  await db
    .insert(residents)
    .values({ key, data: m })
    .onConflictDoUpdate({ target: residents.key, set: { data: m } });
}
export async function POST(req: Request) {
  const b = await req.json(),
    key = String(b.key),
    now = Date.now();
  if (!/^[\da-f-]{36}$/.test(key)) return new Response(null, { status: 400 });
  await (ready ??= init());
  for (const [k, v] of clients)
    if (now - v.last > 12000) {
      clients.delete(k);
      await save(k, v.m);
    }
  let c = clients.get(key);
  if (!c) {
    if (clients.size >= 32) return new Response(null, { status: 503 });
    const [r] = await db.select().from(residents).where(eq(residents.key, key));
    const m = (r?.data as Account) || {
      look: base,
      coins: 0,
      xp: 0,
      fuel: 0,
      car: false,
      homes: [],
    };
    m.homes = Array.from(homes)
      .filter((v) => v[1] === key)
      .map((v) => v[0]);
    c = {
      p: {
        ...m.look,
        model: m.model,
        suv: m.suv,
        id: crypto.randomUUID().slice(0, 10),
        x: 0,
        z: 56,
        a: 0,
        drive: false,
        ride: "",
        team: clients.size % 2,
        hp: 100,
        shot: 0,
      },
      last: now,
      work: 0,
      fuel: now,
      msg: 0,
      dead: 0,
      m,
      pick: false,
    };
    clients.set(key, c);
  }
  const { p, m } = c,
    all = Array.from(clients.values());
  let notice = "",
    dirty = false;
  if (p.drive) {
    m.fuel = Math.max(0, m.fuel - (now - c.last) / 1000);
    if (now - c.fuel > 15000 || !m.fuel) {
      dirty = true;
      c.fuel = now;
    }
  }
  c.last = now;
  if (b.look) {
    const l = b.look,
      idx = (n: number) => (Number.isInteger(n) && n >= 0 && n < 6 ? n : 0);
    m.look = {
      name: String(l.name).trim().replace(/\s+/g, " ").slice(0, 18),
      body: l.body === 1 ? 1 : 0,
      skin: idx(l.skin),
      shirt: idx(l.shirt),
      hair: idx(l.hair),
    };
    Object.assign(p, m.look);
    dirty = true;
  }
  if (b.resume && !p.name && m.look.name) Object.assign(p, m.look);
  const players = all.map((v) => v.p).filter((v) => v.name);
  if (p.name && [b.x, b.z, b.a].every(Number.isFinite)) {
    p.x = b.x;
    p.z = b.z;
    p.a = b.a;
    p.drive = !!(b.drive && m.car && m.fuel > 0);
    p.speed =
      p.drive && Number.isFinite(b.speed)
        ? Math.max(-15, Math.min(55, b.speed))
        : 0;
    p.jump =
      !p.drive && Number.isFinite(b.jump)
        ? Math.max(0, Math.min(2, b.jump))
        : 0;
    const driver = players.find((v) => v.id === b.ride && v.drive && v !== p);
    p.ride =
      driver &&
      (p.ride === driver.id ||
        Math.hypot(p.x - driver.x, p.z - driver.z) < 7) &&
      !players.some((v) => v !== p && v.ride === driver.id)
        ? driver.id
        : "";
    if (p.ride && driver) {
      p.x = driver.x;
      p.z = driver.z;
      p.drive = false;
    }
  }
  const near = (x: number, z: number, r = 6) =>
    Math.hypot(x - p.x, z - p.z) < r;
  const act = b.act;
  if (act && p.name) {
    if (act === "car" && near(-57, 91) && (m.car || m.coins >= 200)) {
      m.suv = p.suv = b.suv === true;
      dirty = true;
      notice = m.suv
        ? "SUV selected · V to drive"
        : "Car selected · V to drive";
    }
    if (act === "model") {
      const [model] = await db
        .select({ v: models.version })
        .from(models)
        .where(eq(models.key, key));
      if (model) {
        m.suv = p.suv = false;
        m.model = p.model = model.v;
        dirty = true;
        notice = "Car model saved";
      }
    }
    if (act === "chat" && now - c.msg > 500) {
      say(`${p.name}: ${String(b.text).slice(0, 150)}`);
      c.msg = now;
    }
    if (act === "pick" && near(-113, 73)) {
      c.pick = true;
      notice = "Pickaxe equipped";
    }
    if (act === "mine" && c.pick && near(-113, 18, 10) && now - c.work > 550) {
      m.coins += 50;
      notice = "+50 Cum-Coins";
      c.work = now;
      dirty = true;
    }
    if (act === "train" && near(91, 84) && now - c.work > 450) {
      m.xp++;
      c.work = now;
      notice = `MMA training · ${m.xp} XP`;
      dirty = true;
    }
    const cost =
      act === "car" && near(-57, 91) && !m.car
        ? 200
        : act === "fuel" && near(47, 91, 10) && m.car
          ? 20
          : act === "food" && near(10, 163)
            ? 5
            : act === "house" &&
                lots[b.lot] &&
                near(lots[b.lot][0], lots[b.lot][1] + 7)
              ? 400
              : 0;
    if (cost) {
      if (m.coins < cost)
        notice = "Not enough Cum-Coins · Mine at Bonnie’s Puh";
      else {
        let ok = true;
        if (cost === 400) {
          ok = !!(
            await db
              .insert(villas)
              .values({ id: b.lot, owner: key })
              .onConflictDoNothing()
              .returning()
          ).length;
          if (ok) {
            m.homes.push(b.lot);
            homes.set(b.lot, key);
          }
        }
        if (ok) {
          m.coins -= cost;
          dirty = true;
          if (cost === 200) m.car = true;
          if (cost === 20 || cost === 200) m.fuel = 7200;
          if (cost === 5) p.hp = 100;
          notice = {
            400: "Villa purchased",
            200: "Car purchased · V to drive",
            20: "Tank filled",
            5: "Health restored",
          }[cost];
        } else notice = "Already owned";
      }
    }
    if (act === "race" && near(145, 94, 12) && p.drive) {
      if (winner || now > race + 45000) {
        race = now + 8000;
        racers = [];
        winner = "";
      }
      if (now < race && !racers.includes(p.id) && racers.length < 4)
        racers.push(p.id);
      else notice = "Next heat opens after this race";
    }
    if (
      act === "finish" &&
      racers.includes(p.id) &&
      now > race + 3000 &&
      p.z < -115 &&
      !winner
    ) {
      winner = p.name;
      say(`🏁 ${winner} won the drag race`);
    }
    if (
      act === "shoot" &&
      new Date(now).getUTCDay() === 6 &&
      now - p.shot > 400 &&
      p.hp > 0
    ) {
      p.shot = now;
      for (const t of all) {
        const q = t.p;
        if (
          q.team !== p.team &&
          q.hp > 0 &&
          near(q.x, q.z, 65) &&
          Math.cos(Math.atan2(p.x - q.x, p.z - q.z) - p.a) > 0.996
        ) {
          q.hp -= 25;
          notice = "Hit · " + q.name;
          if (q.hp <= 0) {
            scores[p.team]++;
            t.dead = now;
            say(`${p.name} knocked out ${q.name}`);
          }
        }
      }
    }
  }
  if (!p.hp && now - c.dead > 4000) p.hp = 100;
  if (scores.some((s) => s >= 10) && now - round > 5000) {
    round = now;
    const team = scores[0] >= 10 ? 0 : 1;
    scores = [0, 0];
    say(`Team ${team + 1} wins · +1,000 Cum-Coins`);
    for (const [k, v] of clients)
      if (v.p.team === team && v.p.name) {
        v.m.coins += 1000;
        await save(k, v.m);
      }
  }
  if (dirty) await save(key, m);
  return Response.json({
    me: m,
    id: p.id,
    players,
    online: clients.size,
    chat,
    now,
    owned: [...homes.keys()],
    notice,
    race,
    racers,
    winner,
    scores,
  });
}
