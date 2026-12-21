import {inArena,trackZ} from "./circuit";
import {
  at,
  delta,
  gridSpot,
  laps,
  length,
  locate,
  nearLine,
  type Meet,
  type Entry,
} from "./circuit";
import type { Peer } from "./shared";
const names = ["Nova · Casual", "Cruz · Mid-tier", "Rex · Fast"];
const makeBots = () =>
  names.map((_, i) => ({ meters: 40 + i * 45, lane: (i - 1) * 4, speed: 20 }));
const entry = (p: Peer): Entry => ({ id: p.id, name: p.name, meters: 0 });
export class Championship {
  bots = makeBots();
  meet?: Meet;
  last = 0;
  deadline = 0;
  declined = new Set<string>();
  private launch(now: number) {
    const m = this.meet!;
    m.start = now + 4200;
    this.deadline = m.start + 300000;
    const count = m.rows.length;
    this.bots.forEach((b, i) => {
      b.meters = -6 - 8 * Math.ceil(count / 3);
      b.speed = 0;
      b.lane = (i - 1) * 4;
      m.rows.push({ id: "cpu" + i, name: names[i], meters: b.meters });
    });
    m.rows.slice(0, count).forEach((r, i) => (r.meters = trackZ - 590 - gridSpot(i).z));
  }
  tick(
    players: Peer[],
    p: Peer,
    now: number,
    act: string | undefined,
    eligible: boolean,
  ) {
    let m = this.meet;
    if (m?.end && now - m.end > 16000) m = this.meet = undefined;
    const driver = eligible && p.drive && p.hp > 0 && !p.ride;
    if (
      !m &&
      driver &&
      nearLine(p) &&
      (act === "quickLap" || act === "inviteLap")
    ) {
      this.declined.clear();
      m = this.meet = {
        host: p.id,
        start: 0,
        expires: now + 30000,
        end: 0,
        rows: [entry(p)],
      };
      if (act === "quickLap") this.launch(now);
    }
    if (m && !m.start) {
      m.rows = m.rows.filter(
        (r) =>
          players.some((v) => v.id === r.id && v.drive) &&
          !(act === "quitLap" && r.id === p.id),
      );
      if (act === "quitLap") this.declined.add(p.id);
      if (!m.rows.some((r) => r.id === m!.host)) m = this.meet = undefined;
      else {
        if (
          act === "joinLap" &&
          driver &&
          m.rows.length < 6 &&
          !m.rows.some((r) => r.id === p.id)
        )
          m.rows.push(entry(p));
        if (now >= m.expires || (act === "launchLap" && p.id === m.host))
          this.launch(now);
      }
    }
    const live = !!(m?.start && !m.end),
      start = live ? m!.start : 0;
    if (live && m) {
      m.rows.forEach((r, i) => {
        if (r.id.startsWith("cpu") || r.time || r.out) return;
        const v = players.find((q) => q.id === r.id);
        if (!v?.drive || (r.id === p.id && (!driver || act === "quitLap"))) {
          r.out = true;
          return;
        }
        if (now < start) {
          Object.assign(v, gridSpot(i), { speed: 0 });
          return;
        }
        if (v !== p) return;
        const t = locate(p),
          move = delta(t.s - r.meters);
        if (t.d > 10 || Math.abs(move) > 48) {
          r.out = true;
          return;
        }
        r.meters += move;
        if (r.meters >= laps * length) r.time = now - start;
      });
    }
    const traffic = players
      .filter((v) => v.drive && inArena(v.x,v.z))
      .map((v) => {
        const t = locate(v),
          line = at(t.s);
        return {
          meters: t.s,
          lane:
            (v.x - line.x) * Math.cos(line.a) -
            (v.z - line.z) * Math.sin(line.a),
          speed: Math.max(0, v.speed || 0),
        };
      });
    const elapsed = Math.min(
      0.6,
      Math.max(0, (now - Math.max(this.last, start)) / 1000),
    );
    this.last = now;
    const steps = Math.ceil(elapsed * 30);
    for (let j = 0; j < steps; j++)
      this.bots.forEach((b, i) => {
        const dt = elapsed / steps;
        let goal = [31, 40, 50][i];
        for (let k = 0; k <= 80; k += 10) {
          const turn = Math.abs(
            Math.sin(at(b.meters + k + 12).a - at(b.meters + k).a),
          );
          goal = Math.min(
            goal,
            Math.sqrt((115 + 36 * i) / Math.max(0.01, turn) + k * 22),
          );
        }
        const cars = [...traffic, ...this.bots.filter((o) => o !== b)];
        let lane = (i - 1) * 4;
        const blocked = cars.find(
          (o) =>
            Math.abs(o.lane - b.lane) < 3 &&
            delta(o.meters - b.meters) > 0 &&
            delta(o.meters - b.meters) < 24,
        );
        const clear = (l: number) =>
          !cars.some(
            (o) =>
              Math.abs(o.lane - l) < 3 &&
              Math.abs(delta(o.meters - b.meters)) < 24,
          );
        if (blocked)
          lane =
            [-4, 0, 4].filter(
              (l) => Math.abs(l - b.lane) <= 4.1 && clear(l),
            )[0] ?? b.lane;
        if (!clear(lane)) lane = b.lane;
        b.lane += Math.max(-dt * 4, Math.min(dt * 4, lane - b.lane));
        let room = Infinity;
        for (const o of cars) {
          const gap = delta(o.meters - b.meters);
          if (gap > 0 && Math.abs(o.lane - b.lane) < 2.95) {
            room = Math.min(room, gap - 5.7);
            goal = Math.min(goal, Math.max(0, o.speed + (gap - 9) * 1.8));
          }
        }
        b.speed = Math.min(
          Math.max(0, room / dt),
          b.speed +
            Math.max(-dt * 21, Math.min(dt * (6 + i * 2.4), goal - b.speed)),
        );
        b.meters += dt * b.speed;
        if (live) {
          const row = m!.rows.find((r) => r.id === "cpu" + i)!;
          if (!row.time) {
            row.meters = b.meters;
            if (b.meters >= laps * length)
              row.time = now - start - 1000 * dt * (steps - j - 1);
          }
        }
      });
    if (live && m) {
      if (m.rows.some((r) => r.time))
        this.deadline = Math.min(this.deadline, now + 90000);
      if (
        now >= this.deadline ||
        m.rows.every((r) => r.out || r.time) ||
        m.rows.filter((r) => !r.id.startsWith("cpu")).every((r) => r.out)
      ) {
        m.end = now;
        for (const r of m.rows) if (!r.time) r.out = true;
      }
    }
    const show =
      m &&
      (m.rows.some((r) => r.id === p.id) ||
        (!m.start && !this.declined.has(p.id)) ||
        nearLine(p));
    return { bots: this.bots, meet: show ? m : undefined };
  }
}
