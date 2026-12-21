import { Championship } from '../../championship';
import { current,defaults,inBay,sanitize } from '../../circuit';
const championship=new Championship();
import { Football } from "../../football";
const football = new Football();
import { lawTick, type ContactLog } from "../../law";
import { db } from "@/db";
import { sql, eq } from "drizzle-orm";
import { residents, villas, models } from "@/db/schema";
import {
  Account,
  base,
  Peer,
  lots,
  Message,
  ThrowTarget,
  Bout,
  eventTime,
  inForest, onRoof, gym, dealer, hospital, cellX, insideVilla, Invitation, VillaEvent,
  mountain,
} from "../../shared";

type Client = {
  contacts:ContactLog;
  p: Peer;
  live?: boolean;
  invite?: Invitation;
  lastInvite?: number;
  m: Account;
  last: number;
  work: number;
  msg: number;
  fuel: number;
  dead: number;
  pick: boolean;
  projectile?: ThrowTarget;
  nextThrow?: number;
};
const clients = new Map<string, Client>(),
  homes = new Map<number, string>();
let events: VillaEvent[] = [];
const locked = new Set<number>();
let bout: Bout | undefined;
let chat: Message[] = [],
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
  await db.execute(
    sql`alter table villas add column if not exists locked boolean not null default false`,
  );
  await db.execute(sql`alter table villas
    add column if not exists villa_number integer generated always as (case when id >= 0 then id + 1 end) stored unique,
    add column if not exists owner_id text generated always as (owner) stored`);
  await refreshVillas();
}
async function refreshVillas() {
  const rows = await db.select().from(villas);
  locked.clear();
  for (const v of rows) {
    if (v.villaNumber && v.ownerId) homes.set(v.villaNumber-1, v.ownerId);
    if (v.locked) locked.add(v.id);
  }
}
const say = (s: string, id = String(crypto.randomUUID())) => {
  if (chat.some((m) => m.id === id)) return;
  chat = [...chat.slice(-24), { text: s, id }];
};
async function save(key: string, m: Account) {
  await db
    .insert(residents)
    .values({ key, data: m })
    .onConflictDoUpdate({ target: residents.key, set: { data: m } });
}
// Serialize the short state transitions so overlapping requests cannot double-book seats or spend twice.
let pending = Promise.resolve();
export async function POST(req: Request) {
  const data = await req.json();
  const result = pending.then(() => tick(data));
  pending = result.then(
    () => {},
    () => {},
  );
  return result;
}
async function tick(b: Record<string, any>) {
  const key = String(b.key),
    now = Date.now();
  if (!/^[\da-f-]{36}$/.test(key)) return new Response(null, { status: 400 });
  await (ready ??= init().catch((err) => {
    ready = undefined;
    throw err;
  }));
  const admin = !!process.env.GH_ADMIN_KEY && key === process.env.GH_ADMIN_KEY;
  for (const [k, v] of clients)
    if (now - v.last > 12000) {
      clients.delete(k);
      // Currency and XP are saved on mutation. Expiring a stale session must not overwrite them.
      await db
        .update(residents)
        .set({
          data: sql`jsonb_set(${residents.data},'{fuel}',to_jsonb(${v.m.fuel}::float8))`,
        })
        .where(eq(residents.key, k));
    }
  let c = clients.get(key);
  if (!c) {
    if (clients.size >= 32) return new Response(null, { status: 503 });
    const [r] = await db.select().from(residents).where(eq(residents.key, key));
    const m = (r?.data as Account) || {
      look: base,
      coins: 0,
      xp: 0,
      fuel: 7200,
      car: true,
      homes: [],
    };
    if (!Number.isFinite(m.coins) || !Number.isFinite(m.xp))
      return new Response(null, { status: 503 });
    if (!r || !m.car) {
      m.car = true;
      m.fuel = 7200;
      await save(key, m);
    }
    m.garage??={};
    m.garage[current(m)]??=defaults(current(m));
    await refreshVillas();
    m.homes = Array.from(homes)
      .filter((v) => v[1] === key)
      .map((v) => v[0]).sort((a,b)=>a-b);
    c = {
      contacts:[],
      p: {
        ...m.look,
        model: m.model,
        variant: m.variant,
        tune:m.model?undefined:m.garage[current(m)],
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
  if (p.drive && !m.fillUntil) {
    m.fuel = Math.max(0, m.fuel - (now - c.last) / 1000);
    if (now - c.fuel > 15000) {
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
  c.live = !!b.resume;
  const players = all.filter(v=>v.live && v.p.name).map(v=>v.p);
  events = events.filter(e=>e.until>now);
  const waking = p.resting && now >= p.resting.until;
  if (waking && p.resting) {
    const [x,z] = lots[p.resting.lot];
    p.x = x-2; p.z = z + p.resting.side; p.a = 0;
    delete p.resting;
  }
  if (p.resting || waking) b.act = undefined;
  if (!p.resting && !waking && p.name && [b.x, b.z, b.a].every(Number.isFinite)) {
    p.x = b.x;
    p.z = b.z;
    p.a = b.a;
    p.pitch = Number.isFinite(b.pitch)
      ? Math.max(-1.4, Math.min(1.4, b.pitch))
      : 0;
    p.yaw = Number.isFinite(b.yaw) ? Math.max(-1.5, Math.min(1.5, b.yaw)) : 0;
    if (b.park && [b.park.x, b.park.z, b.park.a].every(Number.isFinite))
      p.park = b.park;
    if (b.act === "exit") {
      p.drive = false;
      p.ride = "";
    }
    if (
      (b.act === "drive" ||
        (b.drive && !p.drive && !p.ride && b.resume && b.act !== "exit")) &&
      m.car &&
      !p.ride
    )
      p.drive = true;
    if (b.act === "ride" && !p.drive && !p.ride) {
      const driver = players.find(
        (q) => q !== p && q.id === b.target && q.drive,
      );
      if (
        driver &&
        Math.hypot(p.x - driver.x, p.z - driver.z) < 8 &&
        !players.some((q) => q.ride === driver.id)
      )
        p.ride = driver.id;
      else notice = "Passenger seat unavailable";
    }
    p.speed =
      p.drive && Number.isFinite(b.speed)
        ? Math.max(-15, Math.min(70, b.speed))
        : 0;
    p.rooftop = !!b.rooftop && !p.drive && !p.ride && onRoof(p.x,p.z);
    p.jump =
      !p.drive && Number.isFinite(b.jump)
        ? Math.max(0, Math.min(2, b.jump))
        : 0;
    for (const rider of players) {
      if (!rider.ride) continue;
      const owner = players.find((q) => q.id === rider.ride);
      const seat = owner?.drive ? owner : owner?.park;
      if (!seat) {
        rider.ride = "";
        continue;
      }
      rider.x = seat.x;
      rider.z = seat.z;
      rider.a = seat.a;
      rider.jump = 0;
    }
  }
  const near = (x: number, z: number, r = 6) =>
    Math.hypot(x - p.x, z - p.z) < r;
  const wasJailed = m.jail;
  const update = lawTick(m,p,b.act,now,c.contacts,b.contacts);
  if(update){notice=update;dirty=true;}
  if(m.jail){
    const {stage,cell}=m.jail, x=cellX(cell);
    if(!wasJailed || Math.abs(p.x-x)>2.6 || p.z>159.55 || p.z<(stage===2?147.9:154.5)){
      p.x=x;p.z=stage===2?153.4:stage===1?155.6:158.5;
    }
    delete p.resting; delete c.invite;
    p.drive=false;p.ride="";p.speed=0;
    for(const rider of players) if(rider.ride===p.id) rider.ride="";
  } else if(wasJailed){p.x=cellX(wasJailed.cell);p.z=147;}
  const act = (m.jail || m.fillUntil) && b.act!=="chat" ? undefined : b.act;
  const { cycle, camping } = eventTime(now);
  let admitted = false;
  if (m.event && m.event.cycle < cycle - 1) {
    delete m.event;
    dirty = true;
  }
  p.armed = !!(
    m.event?.camped &&
    m.event.cycle === cycle - 1 &&
    m.event.hits < 5
  );
  const fighters = players.filter(
    (q) =>
      !q.drive &&
      !q.ride &&
      Math.abs(q.x - gym) < 4.5 &&
      Math.abs(q.z - 73) < 4.5 &&
      q.hp > 0,
  );
  if (bout) {
    if (
      !bout.result &&
      (now >= bout.end ||
        bout.ids.some((id) => !fighters.some((q) => q.id === id)))
    ) {
      const missing = bout.ids.findIndex(
        (id) => !fighters.some((q) => q.id === id),
      );
      const win =
        missing >= 0
          ? 1 - missing
          : bout.hp[0] === bout.hp[1]
            ? -1
            : Number(bout.hp[1] > bout.hp[0]);
      bout.result =
        win < 0
          ? "Draw"
          : (players.find((q) => q.id === bout!.ids[win])?.name || "Opponent") +
            " wins";
      bout.end = now;
    }
    if (bout.result && now - bout.end > 5000) bout = undefined;
  }
  if (!bout && fighters.length >= 2)
    bout = {
      ids: fighters.slice(0, 2).map((q) => q.id),
      hp: [100, 100],
      end: now + 60000,
    };
  if (
    act === "punch" &&
    bout &&
    !bout.result &&
    bout.ids.includes(p.id) &&
    now - (p.punchAt || 0) > 360
  ) {
    p.punchAt = now;
    const other = 1 - bout.ids.indexOf(p.id),
      q = fighters.find((q) => q.id === bout!.ids[other]);
    if (
      q &&
      near(q.x, q.z, 2.65) &&
      Math.cos(Math.atan2(p.x - q.x, p.z - q.z) - p.a) > 0.35
    ) {
      bout.hp[other] = Math.max(
        0,
        bout.hp[other] - 10 - Math.min(8, Math.floor(m.xp / 6)),
      );
      if (!bout.hp[other]) {
        bout.result = p.name + " wins by KO";
        bout.end = now;
      }
    }
  }
  if (act === "camp" && p.name && !p.drive && !p.ride && (p.z < mountain || inForest(p.z))) {
    p.camp = { x: p.x, z: p.z };
    notice = "Camp set up";
    if (inForest(p.z) && camping) {
      if (m.event?.cycle !== cycle) m.event = { cycle, hits: 0, camped: true };
      m.event.camped = true;
      dirty = true;
      notice = "Aurora camp · Dodge Elisha until midnight";
    }
  }
  // Aim once at release. Movement during the flight is what dodges a hit.
  if (
    camping &&
    p.name &&
    inForest(p.z) &&
    !(m.event?.cycle === cycle && m.event.hits >= 5)
  ) {
    if (c.projectile && now >= c.projectile.at + 1200) {
      if (near(c.projectile.x, c.projectile.z, 2.5)) {
        if (m.event?.cycle !== cycle)
          m.event = { cycle, hits: 0, camped: false };
        m.event.hits++;
        dirty = true;
        notice = `Elisha · ${m.event.hits}/5 hits`;
        if (m.event.hits >= 5) {
          m.event.hospital = true;
          p.armed = false;
        }
      }
      c.projectile = undefined;
    }
    if (!c.projectile && now >= (c.nextThrow || 0)) {
      c.projectile = { x: p.x, z: p.z, at: now };
      c.nextThrow = now + 1900;
    }
  } else c.projectile = undefined;
  if (m.event?.hospital && !m.jail) {
    if (near(hospital, 79, 9)) {
      m.event.hospital = false;
      dirty = true;
    } else {
      admitted = true;
      p.drive = false;
      p.ride = "";
      p.x = hospital;
      p.z = 79;
      notice = "Five hits · Hospitalized with Jayden, Junaid and Haider · No weapons";
    }
  }
  function canHost(host: Client, lot: number) {
    return host.live && host.p.name && !host.p.resting && host.m.homes.includes(lot) && insideVilla(host.p,lot);
  }
  // Invitations are private to the recipient; only public session IDs leave the server.
  for (const guest of all) {
    const inv = guest.invite;
    if (!inv) continue;
    const host = all.find(v=>v.p.id===inv.host);
    if (inv.expires<=now || !host || !canHost(host,inv.lot) || guest.p.resting || !guest.live) delete guest.invite;
  }
  if (act === "invite" && canHost(c,b.lot) && homes.get(b.lot)===key) {
    const guest = all.find(v=>v.p.id===b.target && v.live && v.p.name && v!==c);
    if (!guest || guest.m.jail || guest.invite || guest.p.resting || !guest.p.hp) notice = "Player unavailable";
    else if (now-(c.lastInvite || 0)<1000) notice = "Please wait before inviting again";
    else {
      guest.invite = {id:crypto.randomUUID(), host:p.id, name:p.name, lot:b.lot, expires:now+30000};
      c.lastInvite = now;
      notice = `Invite sent to ${guest.p.name}`;
    }
  }
  if (act === "accept" || act === "decline") {
    const inv = c.invite;
    if (!inv || inv.id!==b.invitation) notice = "Invite expired";
    else {
      delete c.invite;
      const host = all.find(v=>v.p.id===inv.host);
      if (act === "accept" && host && canHost(host,inv.lot) && p.hp && !admitted) {
        const lot = inv.lot, [x,z] = lots[lot], until = now+12000;
        for (const member of [host,c]) {
          const side = member===host ? -1 : 1;
          const q = member.p;
          for(const rider of players) if(rider.ride===q.id) rider.ride="";
          Object.assign(q,{x:x-6+side*0.74,z:z-2,a:0,pitch:0,yaw:0,drive:false,ride:"",speed:0,jump:0,resting:{lot,side,until}});
          delete member.invite;
          delete member.projectile;
        }
        events.push({id:inv.id,lot,until:now+20000,text:`${host.p.name} and ${p.name} are cracking in Villa ${lot+1}`});
      }
    }
  }
  if (act === "lock" && p.name && Number.isInteger(b.lot)) {
    const id = b.lot,
      palace = id === -1;
    if (
      (palace && admin && near(0, -114, 5)) ||
      (!palace &&
        homes.get(id) === key &&
        near(lots[id][0], lots[id][1] + 5, 5))
    ) {
      const value = !locked.has(id);
      if (palace)
        await db
          .insert(villas)
          .values({ id, owner: key, locked: value })
          .onConflictDoUpdate({ target: villas.id, set: { locked: value } });
      else
        await db.update(villas).set({ locked: value }).where(eq(villas.id, id));
      if (value) locked.add(id);
      else locked.delete(id);
      notice = value ? "Door locked" : "Door unlocked";
    } else notice = "Owner access only";
  }
  if (act && p.name) {
    const garage=m.garage??={};
    if(act==='tune'&&p.drive&&inBay(p)&&b.tune&&typeof b.tune==='object'&&!m.model&&garage[current(m)]){
      garage[current(m)]=sanitize(current(m),b.tune);dirty=true;notice='Tuning saved to garage';
    }
    if ((act === "car" && near(dealer, 80, 22) && (m.car || m.coins >= 200)) || (act==='equip'&&Number.isInteger(b.variant)&&garage[b.variant]&&m.fuel&&!p.ride)) {
      m.variant = p.variant =
        Number.isInteger(b.variant) && b.variant >= 0 && b.variant < 6
          ? b.variant
          : 0;
      garage[current(m)]??=defaults(current(m));
      m.suv = p.suv = (m.variant ?? 0) >= 4;
      m.model = p.model = undefined;
      dirty = true;
      notice = act==="equip"?"Vehicle equipped":m.suv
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
      say(
        `${p.name}: ${String(b.text).slice(0, 150)}`,
        p.id + String(b.messageId || now),
      );
      c.msg = now;
    }
    if (act === "pick" && near(-113, 73)) {
      c.pick = true;
      notice = "Pickaxe equipped";
    }
    if (act === "mine" && c.pick && near(-113, 18, 10) && now - c.work > 550) {
      m.coins += 10;
      notice = "+10 Cum-Coins";
      c.work = now;
      dirty = true;
    }
    if (act === "train" && near(gym-5, 84) && now - c.work > 450) {
      m.xp++;
      c.work = now;
      notice = `MMA training · ${m.xp} XP`;
      dirty = true;
    }
    const cost =
      act === "car" && near(dealer, 80, 22) && !m.car
        ? 200
          : act === "food" && near(10, 163)
            ? 5
            : act === "house" &&
                Number.isInteger(b.lot) &&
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
          const updated = await db.transaction(async (tx) => {
            const [row] = await tx
              .select()
              .from(residents)
              .where(eq(residents.key, key))
              .for("update");
            const account = row.data as Account;
            if (!(account.coins >= 400)) return;
            const claimed = await tx
              .insert(villas)
              .values({ id: b.lot, owner: key })
              .onConflictDoNothing()
              .returning();
            if (!claimed.length) return;
            const next = {
              ...account,
              coins: account.coins - 400,
              homes: [...m.homes, b.lot],
              fuel: m.fuel,
            };
            await tx
              .update(residents)
              .set({ data: next })
              .where(eq(residents.key, key));
            return next;
          });
          ok = !!updated;
          if (!updated) await refreshVillas();
          if (updated) {
            Object.assign(m, updated);
            homes.set(b.lot, key);
          }
        }
        if (ok) {
          if (cost !== 400) {
            m.coins -= cost;
            dirty = true;
          } else dirty = false;
          if (cost === 200) m.car = true;
          if (cost === 200) m.fuel = 7200;
          if (cost === 5) p.hp = 100;
          notice = {
            400: "Villa purchased",
            200: "Car purchased · V to drive",
            5: "Health restored",
          }[cost];
        } else notice = "Already owned";
      }
    }
    if (
      act === "shoot" &&
      m.event?.cycle === cycle - 1 &&
      p.armed &&
      !p.drive &&
      !p.ride &&
      now - p.shot > 400 &&
      p.hp > 0
    ) {
      p.shot = now;
      for (const t of all) {
        const q = t.p;
        if (
          t.m.event?.cycle === cycle - 1 &&
          q.armed &&
          q.team !== p.team &&
          q.hp > 0 &&
          near(q.x, q.z, 65) &&
          Math.cos(Math.atan2(p.x - q.x, p.z - q.z) - p.a) > 0.996
        ) {
          q.hp -= 50;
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
      if (v.p.team === team && v.p.name && v.p.armed) {
        v.m.coins += 1000;
        await save(k, v.m);
      }
  }
  if (dirty) {
    try {
      await save(key, m);
    } catch (err) {
      clients.delete(key);
      throw err;
    }
  }
  const match=football.tick(players,p,now,b.act,b.move,!!(m.jail||m.fillUntil||m.wantedUntil||admitted||bout?.ids.includes(p.id)));
  p.tune=m.model?undefined:m.garage?.[current(m)];
  const circuit=championship.tick(players,p,now,act,!!(m.fuel&&!m.jail&&!m.fillUntil&&!m.wantedUntil&&!admitted&&!match?.roster[p.id]));
  return Response.json({
    circuit,match,
    me: m,
    busted: Math.max(0,...Array.from(c.contacts,h=>h?now-h.since:0)),
    projectile: c.projectile,
    locked: [...locked],
    admin,
    bout,
    admitted,
    id: p.id,
    players,
    online: players.length,
    invite: c.invite,
    events,
    chat,
    now,
    owned: [...homes.keys()],
    notice,
    scores,
  });
}
