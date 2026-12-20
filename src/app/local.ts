import {lawTick,type ContactLog} from "./law";
import {
  base,
  type Message,
  type State,
  type Peer,
  type Account,
} from "./shared";

// Enabled only by the static preview entry point, never on a failed server request.
export function localWorld() {
  const id = crypto.randomUUID(),
    key = "gh-preview";
  const me: Account = JSON.parse(localStorage.getItem(key) || "null") ?? {
    look: base,
    coins: 250,
    xp: 0,
    fuel: 7200,
    car: true,
    homes: [],
  };
  const contacts:ContactLog=[];
  const peers = new Map<string, { p: Peer; time: number }>();
  const channel =
    typeof BroadcastChannel === "function"
      ? new BroadcastChannel("gh-preview")
      : null;
  const chat: Message[] = [];
  let race = 0,
    winner = "",
    wonAt = 0,
    last = Date.now(),
    pick = false;
  if (channel)
    channel.onmessage = ({ data }) => {
      if (data.leave) peers.delete(data.leave);
      if (data.p) peers.set(data.p.id, { p: data.p, time: Date.now() });
      if (data.msg) chat.push(data.msg);
    };
  return {
    close() {
      channel?.postMessage({ leave: id });
      channel?.close();
    },
    tick(
      pos: { x: number; z: number; a: number; drive: boolean; ride: string; contacts?:number[] },
      next?: Record<string, unknown>,
    ): State {
      const now = Date.now();
      let notice = "";
      if (winner && now - wonAt >= 5000) {
        winner = "";
        race = 0;
      }
      if (pos.drive && !me.fillUntil) me.fuel = Math.max(0, me.fuel - (now - last) / 1000);
      last = now;
      notice=lawTick(me,pos,next?.act,now,contacts,pos.contacts);
      if (next) {
        if (next.look) me.look = next.look as typeof base;
        const act = (me.jail || me.fillUntil) ? undefined : next.act,
          lot = Number(next.lot);
        const cost =
          act === "car" && !me.car
            ? 200
              : act === "food"
                ? 5
                : act === "house"
                  ? 400
                  : 0;
        if (cost > me.coins) notice = "Not enough coins · Mine at Bonnie’s Puh";
        else {
          me.coins -= cost;
          if (act === "car") {
            if (!me.car) me.fuel = 7200;
            me.car = true;
            me.suv = !!next.suv;
            me.variant = Number(next.variant);
            notice = (me.suv ? "SUV" : "Car") + " selected · V to drive";
          }
          if (act === "pick") {
            pick = true;
            notice = "Pickaxe equipped";
          }
          if (act === "mine" && pick) {
            me.coins += 10;
            notice = "+10 coins";
          }
          if (act === "train") {
            me.xp++;
            notice = "MMA training · " + me.xp + " XP";
          }
          if (act === "house") {
            me.homes.push(lot);
            notice = "Villa purchased";
          }
          if (act === "food") notice = "Health restored";
          if (act === "race") {
            race = now + 4000;
            winner = "";
          }
          if (act === "finish") {
            winner = me.look.name;
            wonAt = now;
          }
          if (act === "chat") {
            const msg = {
              id: crypto.randomUUID(),
              text: me.look.name + ": " + next.text,
            };
            chat.push(msg);
            channel?.postMessage({ msg });
          }
          if (act === "model") {
            me.suv = false;
            me.model = String(next.version);
            notice = "Session car loaded";
          }
        }
      }
      if(next || notice){
        localStorage.setItem(key, JSON.stringify({ ...me, model: undefined }));
      }
      for (const [k, v] of peers) if (now - v.time > 4000) peers.delete(k);
      const players = Array.from(peers.values(), (v) => v.p);
      const p = {
        ...me.look,
        ...pos,
        id,
        hp: 100,
        shot: 0,
        team: 0,
        suv: me.suv,
      };
      if (p.name) {
        channel?.postMessage({ p });
        players.push(p);
      }
      return {
        me:structuredClone(me),
        busted: Math.max(0,...Array.from(contacts,h=>h?now-h.since:0)),
        players,
        online: players.length,
        now,
        chat: chat.slice(-24),
        race,
        racers: race ? [id] : [],
        winner,
        id,
        owned: me.homes,
        notice,
        scores: [0, 0],
      };
    },
  };
}
