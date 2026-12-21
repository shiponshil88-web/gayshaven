"use client";
import {Garage,Tuning,RacePanel} from './motorsport';
import {path,at,trackX,trackZ,inArena} from './circuit';
import {bridgeMap,closures} from './bridge';
import {CarFront,Flag} from 'lucide-react';
import {sx,sz,atStadium,sides} from "./football";
import masculine from "./masculine.webp";
import feminine from "./feminine.webp";
import { useEffect, useRef, useState } from "react";
import {
  Camera,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Coins,
  MapPin,
  Map as MapIcon,
  Shuffle,
  Users,
  Volume2,
  VolumeX,
  X,
  Mars,
  Venus,
  Shirt,
  MessageSquare,
  Settings,
  UserRound,
  LocateFixed,
} from "lucide-react";
import {
  Look,
  base,
  book,
  skin,
  hair,
  colors,
  outfits,
  places, mallX,mallZ,passPath, cinemaX, station, stationRoad, southRoad, parkX, parkZ, fuelStation, fuelZ,
  fleet,
  eventTime,
  mountain,
  forest, forestCenter, northEdge, lots, insideVilla,
  State,
} from "./shared";
import { localWorld } from "./local";
import type { Engine, Quality } from "./world";
function Portrait({ look: l }: { look: Look }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const im = new Image();
    let gone = false;


    im.onload = () => {
      if (gone) return;
      const c = ref.current!,
        w = (c.width = im.width),
        h = (c.height = im.height),
        ctx = c.getContext("2d")!;
      ctx.drawImage(im, 0, 0);
      const img = ctx.getImageData(0, 0, w, h),
        d = img.data;
      const rgb = (s: string) =>
          s
            .slice(1)
            .match(/../g)!
            .map((n) => parseInt(n, 16)),
        cloth = rgb(colors[l.shirt]),
        dye = rgb(hair[l.hair]),
        tone = rgb(skin[l.skin]);
      for (let i = 0; i < d.length; i += 4) {
        if (!d[i + 3]) continue;
        const y = i / 4 / w / h,
          x = ((i / 4) % w) / w,
          r = d[i],
          g = d[i + 1],
          b = d[i + 2];
        const top = y<.3 && (x<.41||y<.124||x>.59);
        if (top && l.hair && r < 140 && g < 85) {
          for (let j = 0; j < 3; j++) d[i + j] += dye[j] * (0.26 + g / 115);
        } else if (r > g * 1.23 && r > b * 1.32 && r > 52 && l.skin !== 2) {
          for (let j = 0; j < 3; j++)
            d[i + j] *= Math.pow(tone[j] / [203, 137, 90][j], 0.8);
        } else if (
          y > .29 &&
          y < (l.body ? .69 : .78) &&
          l.shirt &&
          r < g * 1.3 + 6 &&
          r < 145
        ) {
          for (let j = 0; j < 3; j++) d[i + j] += cloth[j] * (0.25 + g / 47);
        }
      }
      ctx.putImageData(img, 0, 0);
    };
    const source=l.body?feminine:masculine;
    im.src = source.width>1 ? source.src : `/avatar-${l.body?'f':'m'}.webp`;
    return () => {
      gone = true;
    };
  }, [l.body, l.shirt, l.hair, l.skin]);
  return <canvas className="portrait" ref={ref} />;
}
function Logo() {
  return (
    <div className="logo">
      <svg viewBox="0 0 60 44" fill="currentColor">
        <path d="M0 40 24 3 36 21 43 11 60 40H47l-5-9-6 9-12-19L12 40Z" />
        <path d="m18 40 6-10 6 10Z" />
      </svg>
      Gays<i>Haven</i>
    </div>
  );
}
const names = [
  "Alex West",
  "Sam Riley",
  "Drew Stone",
  "Kai Reed",
  "Jamie Fox",
  "Max Cruz",
  "Sky Parker",
  "Ash Rivers",
];
const controls = [
  ["WASD / ↑↓←→", "Move / drive"],
  ["Space", "Jump / handbrake while driving"],
  ["Mouse", "Look around"],
  ["Shift", "Sprint / accelerate past highway cruise"],
  ["E", "Interact"],
  ["G", "Virtual garage"],
  ["R / I", "Race / invite at circuit"],
  ["V", "Enter / exit car"],
  ["F", "Join nearby driver"],
  ["M", "Live GPS"],
  ["P", "Photo Mode · drag to orbit, scroll to zoom"],
  ["B", "Instructions"],
  ["C", "Character"],
  ["T", "Chat"],
  ["Esc", "Release mouse / menu"],
  ["L", "Lock or unlock your door"],
  ["Click", "Punch in a match / fire event weapon"],
];
const blank = { x: 0, z: 56, a: 0, drive: false, ride: "" };
export default function Page() {
  const [look, L] = useState(base),
    [menu, M] = useState("creator"),
    [spawn, S] = useState(0),
    [picker, showPicker] = useState(false),
    [dismissed, dismiss] = useState<string[]>([]),
    [target, destination] = useState(-1),
    [drop, D] = useState(false),
    [sound, A] = useState(true),
    [state, U] = useState<State>(),
    [error, E] = useState(""),
    [chat, T] = useState(""),
    [hint, H] = useState(""),
    [notice, N] = useState(""),
    [quality,setQuality]=useState<Quality>('High'),
    [showFPS,setShowFPS]=useState(false),
    [sens, Q] = useState(1),
    [playing, P] = useState(false),
    [clock, K] = useState(""),
    [zone, Z] = useState(""),
    [busy, B] = useState(false),
    [connection, O] = useState("Connecting"),
    [qasim,setQasim]=useState(""),
    [coach, I] = useState(""),
    [chatAt, J] = useState(0);
  const game = useRef<Engine | null>(null),
    root = useRef<HTMLDivElement>(null),
    ui = useRef(menu),
    session = useRef<State | null>(null),
    live = useRef(false),
    audio = useRef<AudioContext | null>(null),
    enabled = useRef(true),
    timer = useRef(0),
    queue = useRef<Record<string, unknown>[]>([]),
    started = useRef(false),
    sensitivity = useRef(1);
  function ping(freq = 440) {
    if (!enabled.current || !window.AudioContext) return;
    const a = (audio.current ??= new AudioContext());
    if (a.state === "suspended") void a.resume();
    const osc = a.createOscillator(),
      g = a.createGain();
    osc.frequency.value = freq;
    if (freq === 58) {
      osc.type = "triangle";
      osc.frequency.exponentialRampToValueAtTime(24, a.currentTime + 0.15);
      g.gain.value = 0.36;
    }
    osc.connect(g);
    g.connect(a.destination);
    if (freq !== 58) g.gain.value = 0.04;
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.16);
    osc.start();
    osc.stop(a.currentTime + 0.17);
  }
  function toast(s: string) {
    clearTimeout(timer.current);
    N(s);
    timer.current = window.setTimeout(() => N(""), 3200);
  }
  function send(b: Record<string, unknown>) {
    queue.current.push(
      b.act === "chat" ? { ...b, messageId: crypto.randomUUID() } : b,
    );
  }
  function open(s: string) {
    D(false);
    if (s && document.pointerLockElement) document.exitPointerLock();
    if(s==="photo" || ui.current==="photo") game.current?.photoView(s==="photo");
    ui.current = s;
    M(s);
    if (!s) game.current?.lock();
  }
  function close() {
    open(live.current ? "" : "creator");
  }
  useEffect(() => {
    let stopped = false,
      timeout = 0;
    const key = (localStorage.ghKey ??= crypto.randomUUID());
    const saved=localStorage.ghQuality;
    if(saved==='Low'||saved==='Medium')setQuality(saved);
    setShowFPS(localStorage.ghFPS==='true');
    I(localStorage.ghPhoto || "");
    setQasim(localStorage.ghQasim || "");
    const local = document.querySelector("[data-local-game]")
      ? localWorld()
      : null;
    let first = true;
    async function sync() {
      let next = queue.current[0];
      try {
        let s: State;
        if (local) s = local.tick(game.current?.pos || blank, next);
        else {
          const r = await fetch("/api/world", {
            method: "POST",
            body: JSON.stringify({
              key,
              resume: live.current,
              ...(game.current?.pos || blank),
              ...next,
            }),
            signal: AbortSignal.timeout(5000),
          });
          if (!r.ok) throw Error(r.status === 503 ? "Server full" : "Offline");
          s = await r.json();
        }
        if (stopped) return;
        if (
          !s.me ||
          !Number.isFinite(s.me.coins) ||
          !Number.isFinite(s.me.xp) ||
          !s.me.look
        )
          throw Error("Incomplete account");
        if (
          session.current &&
          !s.me.look.name &&
          session.current.me.look.name
        ) {
          s.me = session.current.me;
        }
        s.chat = Array.from(new Map(s.chat.map((m) => [m.id, m])).values());
        if (next) queue.current.shift();
        if (first) {
          if (s.me.look.name && !started.current) L(s.me.look);
          first = false;
        }
        if (s.notice) {
          toast(s.notice);
          game.current?.result(s.notice);
        }
        if (session.current?.chat.at(-1)?.id !== s.chat.at(-1)?.id)
          J(Date.now());
        session.current = s;
        U(s);
        O(local ? "Local play" : "Online");
      } catch (e) {
        O((e as Error).message === "Server full" ? "Server full" : "Offline");
      }
      if (!stopped) timeout = window.setTimeout(sync, live.current ? 70 : 1000);
    }
    sync();
    function keys(e: KeyboardEvent) {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      if(ui.current==='garage'&&k==='g'){e.stopImmediatePropagation();close();return;}
      if(ui.current==="photo"){
        if(k==="p" || k==="escape")close();
        else if(k==="enter"){e.preventDefault();game.current?.capture();}
        return;
      }
      if (k === "alt" && live.current && !ui.current) {
        e.preventDefault();
        document.exitPointerLock?.();
        return;
      }
      if (k === "escape" && ui.current) {
        close();
        return;
      }
      if (e.target instanceof HTMLInputElement) return;
      if (!ui.current || (!live.current && k === "b")) {
        const m = (
          {
            b: "book",
            m: "map",
            p: "photo",
            c: "creator",
            t: "chat",
            escape: "settings",
          } as Record<string, string>
        )[k];
        if (m) {
          e.preventDefault();
          open(ui.current === m ? "creator" : m);
        }
      } else if (
        k ===
          ({ book: "b", map: "m", creator: "c" } as Record<string, string>)[
            ui.current
          ] &&
        live.current
      )
        close();
    }
    window.addEventListener("keydown", keys);
    return () => {
      stopped = true;
      local?.close();
      clearTimeout(timeout);
      window.removeEventListener("keydown", keys);
      game.current?.dispose();
    };
  }, []);
  function submit() {
    if (!look.name.trim()) {
      E("Enter a display name");
      return;
    }
    if (!state || !["Local play", "Online"].includes(connection)) {
      E("Waiting for server connection");
      return;
    }
    started.current = true;
    if (playing) {
      send({ look });
      close();
    } else open("intro");
  }
  async function enter() {
    B(true);
    try {
      const { start } = await import("./world");
      send({ look });
      game.current = start(
        root.current!,
        {
          send,
          open,
          ping,
          toast,
          state: () => session.current!,
          paused: () => !!ui.current || !!session.current?.players.find(p=>p.id===session.current?.id)?.resting,
          sensitivity: () => sensitivity.current,
          info: (a, b, c) => {
            H(a);
            Z(b);
            K(c);
          },
        },
        spawn,
      );
      live.current = true;
      P(true);
      open("");
    } catch (err) {
      console.error(err);
      toast("Unable to start 3D. Enable WebGL 2 and reload.");
    } finally {
      B(false);
    }
  }
  const update = (v: Partial<Look>) => {
    L({ ...look, ...v });
    E("");
  };
  const random = () => Math.floor(Math.random() * 6);
  function swatches(field: "skin" | "hair", arr: string[]) {
    return (
      <div>
        <label>{field === "skin" ? "Skin tone" : "Hair color"}</label>
        <div className="swatches">
          {arr.map((v, i) => (
            <button
              type="button"
              key={v}
              style={{ backgroundColor: v }}
              aria-label={`${field} ${i + 1}`}
              aria-pressed={look[field] === i}
              onClick={() => update({ [field]: i })}
            >
              {look[field] === i && (
                <Check
                  color={
                    field === "skin"
                      ? i < 3
                        ? "#23201d"
                        : "white"
                      : i === 3 || i === 4
                        ? "black"
                        : "white"
                  }
                  strokeWidth={3}
                />
              )}
            </button>
          ))}
        </div>
      </div>
    );
  }
  const self = state?.players.find((v) => v.id === state.id),
    pos = game.current?.pos,
    bout = state?.bout,
    seconds =
      bout && state ? Math.max(0, Math.ceil((bout.end - state.now) / 1000)) : 0;
  const deadline=state?.me.jail?.until || state?.me.wantedUntil || state?.me.fillUntil;
  const remaining=deadline && state ? Math.max(0,Math.ceil((deadline-state.now)/1000)):0;
  const countdown=[Math.floor(remaining/60),remaining%60].map(n=>String(n).padStart(2,"0")).join(":");
  const checkout=!!state?.me.fillUntil && remaining===0;
  const ownedLot = state?.me.homes[0];
  const hosting = self && !self.resting ? state?.me.homes.find(i=>insideVilla(self,i)) : undefined;
  const match=state?.match;
  const member=state&&match?.roster[state.id];
  const invite = state?.invite;
  const guests = state?.players.filter(p=>p.id!==state.id) || [];
  const alerts = state?.events?.filter(e=>!dismissed.includes(e.id)) || [];
  useEffect(()=>{
    showPicker(false);
    if (playing && (invite || hosting!==undefined) && document.pointerLockElement) document.exitPointerLock();
  },[playing,invite?.id,hosting]);
  const home = !playing || menu === "creator";
  return (
    <main
      onClickCapture={(e) => {
        if ((e.target as HTMLElement).closest("button")) ping(510);
      }}
    >
      <div ref={root} className="world" />
      {home && (
        <div className="scene">
          <Portrait look={look} />
          <div className="shade" />
        </div>
      )}
      {home && (
        <header>
          <Logo />
          <nav>
            <div className="status">
              <b className={state ? "on" : ""} />
              {connection === "Online" ? `${state?.online} online` : connection}
            </div>
            <span className="sep" />
            <button className="booklink" onClick={() => open("book")}>
              <BookOpen />
              Instructions<kbd>B</kbd>
            </button>
            <button
              aria-label="Toggle audio"
              onClick={() => {
                enabled.current = !sound;
                A(!sound);
              }}
            >
              {sound ? <Volume2 /> : <VolumeX />}
            </button>
            <button aria-label="Settings" onClick={() => open("settings")}>
              <Settings />
            </button>
          </nav>
        </header>
      )}
      {menu === "creator" && (
        <>
          <form
            className="panel maker"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <div className="row">
              <h1>
                <i className="slashes" />
                {playing ? "Edit" : "Create"} character
              </h1>
              <button
                type="button"
                className="shuffle"
                title="Randomize appearance"
                onClick={() =>
                  update({
                    body: random() % 2,
                    shirt: random(),
                    hair: random(),
                    skin: random(),
                    name: look.name || names[Math.floor(Math.random() * 8)],
                  })
                }
              >
                <Shuffle />
              </button>
            </div>
            <div>
              <label htmlFor="name">Display name</label>
              <div className="input">
                <UserRound />
                <input
                  id="name"
                  placeholder="Enter your name"
                  autoComplete="off"
                  maxLength={18}
                  value={look.name}
                  onChange={(e) => update({ name: e.target.value })}
                />
              </div>
              {error && <small>{error}</small>}
            </div>
            <div>
              <label>Body type</label>
              <div className="types">
                {["Male", "Female"].map((v, i) => (
                  <button
                    type="button"
                    key={v}
                    aria-pressed={look.body === i}
                    onClick={() => update({ body: i })}
                  >
                    {i ? <Venus /> : <Mars />}
                    {v}
                  </button>
                ))}
              </div>
            </div>
            <fieldset>
              {swatches("skin", skin)}
              {swatches("hair", hair)}
            </fieldset>
            <div>
              <label>Outfit</label>
              <div className="outfit">
                <button
                  type="button"
                  aria-label="Previous outfit"
                  onClick={() => update({ shirt: (look.shirt + 5) % 6 })}
                >
                  <ChevronLeft />
                </button>
                <span>
                  <Shirt />
                  {outfits[look.shirt]}
                </span>
                <button
                  type="button"
                  aria-label="Next outfit"
                  onClick={() => update({ shirt: (look.shirt + 1) % 6 })}
                >
                  <ChevronRight />
                </button>
              </div>
            </div>
            <button className="primary">
              {playing ? "Save character" : "Enter world"}
              <ArrowRight strokeWidth={2.5} />
            </button>
          </form>
          {!playing ? (
            <div className="location">
              {ownedLot===undefined&&spawn!==places.length-1&&<button className="circuitJump" onClick={()=>{S(places.length-1);D(false)}}><Flag/> Racing Circuit</button>}
              {drop && (
                <div className="list panel">
                  {places.map(([n], i) => (
                    <button
                      key={n}
                      onClick={() => {
                        S(i);
                        D(false);
                      }}
                    >
                      {n}
                      {i === spawn && <Check />}
                    </button>
                  ))}
                </div>
              )}
              <button className="place" disabled={ownedLot!==undefined} onClick={() => D(!drop)}>
                <MapPin />
                <div>
                  <label>Spawn location</label>
                  {ownedLot!==undefined ? `Villa ${ownedLot+1}` : places[spawn][0]}
                </div>
                {ownedLot===undefined && <ChevronDown />}
              </button>
            </div>
          ) : (
            <button className="location" onClick={close}>
              Cancel
            </button>
          )}
        </>
      )}
      {playing && !menu && state && (
        <div className={state.me.wantedUntil?"hud wanted":"hud"}>
          {deadline && <div className="lawStatus">
            {checkout ? <>
              <span>Tank full · 20 CC</span>
              <button disabled={state.me.coins<20} title={state.me.coins<20?"Not enough Cum-Coins":"Pay 20 CC"} onClick={()=>send({act:"pay"})}>Pay</button>
              <button onClick={()=>send({act:"steal"})}>Steal</button>
            </> : <span>{state.me.jail?`Cell ${state.me.jail.cell+1} · Sentence`:state.me.wantedUntil?"Police pursuit":"Filling tank"} · {countdown}</span>}
            {!!state.me.wantedUntil && !!state.busted && <span>Busted <progress max={5000} value={state.busted}/></span>}
          </div>}
          <div className="top">
            <span>
              <MapPin />
              {zone} · {clock}{showFPS && ` · ${game.current?.fps??0} FPS`}
            </span>
            <button onClick={()=>open('garage')}><CarFront/> Garage <kbd>G</kbd></button>
            <span>
              <Users />
              {state.online} <Coins />
              {state.me.coins} Cum-Coins · {state.me.xp} MMA XP ·{" "}
              {self?.hp ?? 100} HP
            </span>
          </div>
          {match && (match.invite || (pos&&atStadium(pos))) && <div className="footballHud" aria-live="polite">
            {match.invite ? <><b>{match.invite} invited you to play football</b><span>Y · Join at stadium　 N · Decline</span></> : <>
              <b>Blue　{match.score[0]} : {match.score[1]}　Red</b>
              {member && <span>{sides[member.side]} · {member.keeper?'Goalkeeper':'Outfield'} · Attack {member.side?'south ↓':'north ↑'}</span>}
              {match.until>state.now&&<strong>{match.announcement}</strong>}
            </>}
          </div>}
          {pos && <RacePanel state={state} pos={pos} send={send}/>}
          {pos && <Gps pos={pos} state={state} target={target} />}
          {(hosting!==undefined || invite || !!alerts.length) && <aside className="villaHud">
            {document.pointerLockElement && <small>Alt · Release cursor</small>}
            {invite && <div role="dialog" aria-label="Villa invitation">
              <p>{invite.name} invited you to crack in Villa {invite.lot+1}</p>
              <section>{["Accept","Decline"].map(action=><button key={action} onClick={()=>{
                send({act:action.toLowerCase(),invitation:invite.id});
                game.current?.lock();
              }}>{action}</button>)}</section>
            </div>}
            {hosting!==undefined && <div>
              <button aria-expanded={picker} onClick={()=>showPicker(!picker)}>Invite to crack</button>
              {picker && (guests.length ? guests.map(q=><section key={q.id}>{q.name}
                <button disabled={!!q.resting} onClick={()=>{
                  send({act:"invite",lot:hosting,target:q.id}); showPicker(false);
                }}>Invite</button></section>) : <p>No other players online</p>)}
            </div>}
            {alerts.map(event=><div role="status" key={event.id}>
              <p>{event.text}</p>
              <section><button onClick={()=>{
                destination(places.length+event.lot);
                dismiss(ids=>[...ids.slice(-31),event.id]);
                game.current?.lock();
              }}>Check it out</button>
              <button aria-label="Dismiss" onClick={()=>dismiss(ids=>[...ids.slice(-31),event.id])}>X</button></section>
            </div>)}
          </aside>}
          {!self?.resting && <div className="dot" />}
          {!checkout && !document.pointerLockElement && (
            <button className="capture" onClick={() => game.current?.lock()}>
              Click to look around · Esc for menu
            </button>
          )}
          <div className={hint.includes("\n") ? "hint activity" : hint.includes("Fuel ") ? "hint fuel" : "hint"}>
            {hint}
          </div>
          <div className="bottom">
            <div>
              {Date.now() - chatAt < 10000 &&
                state.chat.slice(-3).map((m) => <p key={m.id}>{m.text}</p>)}
              <button onClick={() => open("chat")}>
                <MessageSquare /> T · Chat
              </button>
            </div>
            <span>P · Photo　 M · Live GPS　 B · Book　 C · Character　 Esc · Menu</span>
          </div>
          {bout?.ids.includes(state.id) ? (
            <div className="teams fight">
              {bout.ids.map((id, i) => (
                <div key={id}>
                  {state.players.find((q) => q.id === id)?.name} · {bout.hp[i]}{" "}
                  HP
                  <progress max="100" value={bout.hp[i]} />
                </div>
              ))}
              <strong>
                {Math.floor(seconds / 60)}:
                {String(seconds % 60).padStart(2, "0")}
              </strong>
            </div>
          ) : eventTime(state.now).camping ? (
            <div className="teams">
              Saturday · Aurora camp · Poop Elisha Forest ·{" "}
              {state.me.event?.cycle === eventTime(state.now).cycle
                ? state.me.event.hits
                : 0}
              /5 hits
            </div>
          ) : (
            self?.armed && (
              <div className="teams">
                Team {1 + (self?.team || 0)} · {state.scores.join(" : ")} ·
                Click to fire · First to 10
              </div>
            )
          )}
        </div>
      )}
      {menu==="photo" && <div className="photoTools">
        <span>Drag to orbit · Scroll to zoom</span>
        <button aria-label="Save PNG" title="Save PNG · Enter" onClick={()=>game.current?.capture()}><Camera /></button>
        <button onClick={close}><X /> Exit · P</button>
      </div>}
      {menu && menu !== "photo" && menu !== "creator" && (
        <div className={menu === "chat" ? "overlay corner" : "overlay"}>
          <section className={"panel modal " + menu}>
            <div className="row">
              <h1>
                <i className="slashes" />
                {
                  (
                    {
                      garage:"Virtual garage",tuning:"Tuning bay",
                      dealer: "Car dealership",
                      book: "Instructions",
                      intro: "Instructions",
                      settings: "Settings",
                      map: "Live GPS",
                      chat: "Live chat",
                      coach: "Coach Siraj",
                      qasim: "Qasim Real Estates",
                    } as Record<string, string>
                  )[menu]
                }
              </h1>
              <button onClick={close}>
                <X />
              </button>
            </div>
            {menu==='garage'&&state&&<Garage state={state} equip={i=>{const msg=game.current?.equip(i)??'Cannot spawn';if(!msg)close();return msg}}/>}
            {menu==='tuning'&&state&&<Tuning state={state} send={send} close={close}/>}
            {["book", "intro"].includes(menu) && (
              <>
                <p>Racing Circuit · Take the road beside Ittihad Square Park and follow it to the pit gate. Press G for your garage, R for a two-lap race or I to invite drivers near the gantry. Enter the pit bay on the right to tune.</p>
                {book.map((v) => (
                  <p key={v}>{v}</p>
                ))}
                <details>
                  <summary>Keyboard & mouse controls</summary>
                  <Controls />
                </details>
                <button
                  className="primary"
                  disabled={busy}
                  onClick={menu === "intro" ? enter : close}
                >
                  {busy
                    ? "Loading world…"
                    : menu === "intro"
                      ? "Start playing"
                      : "Back"}
                  <ArrowRight />
                </button>
              </>
            )}
            {menu === "dealer" && state && (
              <>
                <p>
                  {state.me.car
                    ? "Add a vehicle to your garage at no charge."
                    : "200 CC unlocks both vehicles and a full tank."}{" "}
                  Balance: {state.me.coins} CC
                </p>
                {fleet.map((title, variant) => (
                  <button
                    key={title}
                    className="vehicleChoice"
                    onClick={() => {
                      send({ act: "car", suv: variant >= 4, variant });
                      close();
                    }}
                  >
                    <span>
                      {title}
                      <small>
                        {variant >= 4
                          ? "High clearance · Roof rack · 2 seats"
                          : "Low stance · Sport handling · 2 seats"}
                      </small>
                    </span>
                    {!state.me.model &&
                    (state.me.variant ?? (state.me.suv ? 4 : 0)) === variant ? (
                      <Check />
                    ) : (
                      <ArrowRight />
                    )}
                  </button>
                ))}
                <p>V to drive or exit · F to ride with a nearby driver</p>
              </>
            )}
            {menu === "settings" && (
              <>
                <section className="graphics">
                  <strong>Graphics Quality</strong>
                  <div role="group" aria-label="Graphics Quality">
                    {(['Low','Medium','High'] as const).map(level=><button key={level} aria-pressed={level===quality} onClick={()=>{
                      game.current?.setQuality(level);
                      setQuality(level);localStorage.ghQuality=level;
                    }}>{level}</button>)}
                  </div>
                  <button className="fpsToggle" aria-pressed={showFPS} onClick={()=>{
                    localStorage.ghFPS=String(!showFPS);setShowFPS(!showFPS);
                  }}>FPS counter <strong>{showFPS?(playing?`${game.current?.fps??0} FPS`:'On'):'Off'}</strong></button>
                </section>
                <label>Mouse sensitivity · {sens.toFixed(1)}</label>
                <input
                  type="range"
                  min="0.2"
                  max="3"
                  step="0.1"
                  value={sens}
                  onChange={(e) => {
                    sensitivity.current = +e.target.value;
                    Q(+e.target.value);
                  }}
                />
                <button
                  onClick={() => {
                    enabled.current = !sound;
                    A(!sound);
                  }}
                >
                  <Volume2 /> Sounds: {sound ? "On" : "Off"}
                </button>
                {playing && (
                  <>
                    <button onClick={() => open("map")}>
                      <MapIcon /> Live GPS
                    </button>
                    <button onClick={() => open("creator")}>
                      <UserRound /> Edit character
                    </button>
                    <label>
                      Shared car exterior · embedded GLB up to 16 MB
                    </label>
                    <input
                      type="file"
                      accept=".glb"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) game.current?.model(f);
                      }}
                    />
                  </>
                )}
                <Controls />
                <button className="primary" onClick={close}>
                  {playing ? "Resume" : "Back"}
                </button>
              </>
            )}
            {menu === "map" && (
              <>
                {pos && state && (
                  <Gps pos={pos} state={state} target={target} expanded />
                )}
                <div className="mapgrid">
                  {places.map(([name, x, z], i) => (
                    <button
                      key={name}
                      onClick={() => {
                        destination(i === target ? -1 : i);
                        close();
                      }}
                    >
                      <LocateFixed />
                      {name}
                      <em>
                        {Math.round(Math.hypot(x - pos!.x, z - pos!.z))} m
                      </em>
                    </button>
                  ))}
                </div>
                <p>
                  Select a player dot for their name and distance. Edge dots point to players beyond the map. Press Alt to use the minimap.
                  Select a waypoint to follow on the GPS. Select it again to
                  clear. Take either side road around the palace for the
                  northbound highway. During a pursuit, take the west bridge 200 m past the Fuel Station to return to Kanti Palace.
                </p>
              </>
            )}
            {menu === "chat" && (
              <>
                <div className="messages">
                  {state?.chat
                    .slice(-10)
                    .reverse()
                    .map((s) => (
                      <p key={s.id}>{s.text}</p>
                    ))}
                </div>
                <input
                  autoFocus
                  placeholder="Type a message and press Enter"
                  maxLength={150}
                  value={chat}
                  onChange={(e) => T(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && chat.trim()) {
                      send({ act: "chat", text: chat });
                      T("");
                      close();
                    }
                  }}
                />
              </>
            )}
            {(menu === "coach" || menu === "qasim") && (
              <>
                {menu==="qasim" && qasim && <img alt="Qasim" width="180" src={qasim}/> }
                {menu==="coach" && coach && <img alt="Coach Siraj" width="180" src={coach} />}
                <label>Choose a local photo (under 2 MB)</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f || f.size > 2000000)
                      return toast("Choose a smaller photo");
                    const reader = new FileReader();
                    reader.onload = () => {
                      try {
                        if(menu==="qasim"){
                          localStorage.ghQasim=reader.result;
                          setQasim(String(reader.result));
                          game.current?.portrait();
                        }else{
                          localStorage.ghPhoto=reader.result;
                          I(String(reader.result));
                          game.current?.photo();
                        }
                      }catch{toast("Not enough local space · choose a smaller image");}
                    };
                    reader.readAsDataURL(f);
                  }}
                />
              </>
            )}
          </section>
        </div>
      )}
      {menu!=="photo" && notice && <div className="toast">{notice}</div>}
      <div className="mobile">
        <Logo />
        Play on a PC with a keyboard and mouse.
      </div>
    </main>
  );
}
function Controls() {
  return (
    <div className="controls">
      {controls.map(([k, v]) => (
        <div key={k}>
          <kbd>{k}</kbd> {v}
        </div>
      ))}
    </div>
  );
}

function Gps({
  pos,
  state,
  target,
  expanded = false,
}: {
  pos: Engine["pos"];
  state: State;
  target: number;
  expanded?: boolean;
}) {
  const [selected,select]=useState('');
  const lot = target - places.length;
  const goal: [string,number,number] = lots[lot] ? [`Villa ${lot+1}`,lots[lot][0],lots[lot][1]+7] : places[target],
    r = expanded ? 165 : 74;
  const x = pos.x,
    z = pos.z;
  const radius=r*(expanded?.022:.048), bound=r-3*radius;
  const occupied=[[0,0]];
  const markers=state.players.filter(p=>p.id!==state.id).map(p=>{
    const dx=p.x-x,dz=p.z-z,distance=Math.hypot(dx,dz);
    const factor=bound/Math.max(bound,Math.abs(dx),Math.abs(dz));
    const u=dx*factor,v=dz*factor;
    let a=u,b=v;
    // Fan out passengers and players sharing a bearing at the map edge.
    for(let i=1;i<200 && occupied.some(([h,k])=>Math.hypot(h-a,k-b)<radius*3.1);i++){
      const offset=radius*2.1*Math.sqrt(i);
      a=Math.max(-bound,Math.min(bound,u+Math.cos(i*2.4)*offset));
      b=Math.max(-bound,Math.min(bound,v+Math.sin(i*2.4)*offset));
    }
    occupied.push([a,b]);
    const team=state.match?.roster[p.id];
    const hue=Array.from(p.id).reduce((h,c)=>(h*31+c.charCodeAt(0))%360,0);
    const color=team?(team.side?'#ff565c':'#529aff'):`hsl(${hue} 94% 67%)`;
    return {p,cx:x+a,cz:z+b,tx:x+u,tz:z+v,color,edge:factor<1,meters:Math.round(distance)};
  });
  const picked=markers.find(m=>m.p.id===selected);
  // Use the nearest bypass to route around the palace, then follow the highway.
  const bypass = x < 0 ? -54 : 54;
  let wx = goal?.[1] ?? x,
    wz = goal?.[2] ?? z;
  if (goal && wz < -150 && z > -147) {
    if (z > -90) {
      wx = 0;
      wz = -94;
    } else if (z > -136) {
      wx = bypass;
      wz = Math.abs(x - bypass) < 7 ? -142 : -94;
    } else {
      wx = 0;
      wz = Math.abs(x) < 6 ? goal[2] : -142;
    }
  } else if (goal && wz > -132 && z < -100) {
    if (z < -149) {
      wx = 0;
      wz = -142;
    } else {
      wx = bypass;
      wz = Math.abs(x - bypass) < 7 ? -94 : -142;
    }
  }
  if(goal && (goal[1]===cinemaX || goal[1]===station) && z>=-100){
    const turn=goal[1]===cinemaX ? -127 : x>station ? 175 : 95;
    if(z<stationRoad-5 && (Math.abs(x-turn)<7 || z<150 || Math.abs(x-goal[1])>17)){
      wx=turn;
      wz=Math.abs(x-turn)<7 ? stationRoad : 96;
    }else if(Math.abs(x-goal[1])>6) wz=stationRoad;
  }
  if(goal?.[1]===mallX && z>=-100 && Math.abs(x-mallX)>20){
    wx=z<85 && x<170?96:mallX; wz=96;
  }
  if(goal?.[0]==='Racing Circuit'){
    if(inArena(x,z)){wx=goal[1];wz=goal[2];}
    else if(x>155&&x<195&&z<90){wx=z< -222?212:175;wz=-250;}
    else if(z>=-100){wx=175;wz=96;}
    else if(z< -149){wx=0;wz=-142;}
    else {wx=bypass;wz=-94;}
  }
  const scale = Math.min(
    1,
    (r * 0.82) / Math.max(1, Math.hypot(wx - x, wz - z)),
  );
  return (
    <div className={expanded ? "gps expanded" : "gps"}>
      <svg onClick={()=>select('')} viewBox={`${x - r} ${z - r} ${2 * r} ${2 * r}`}>
        <rect
          x="-400"
          y={forest-380}
          width="800"
          height={380}
          fill="#234735"
        />
        <rect
          x="-900"
          y={northEdge}
          width="1800"
          height={mountain-northEdge}
          fill="#665444"
        />
        <g stroke="#737786" strokeWidth="7" fill="none">
          <path d="M175 96V-226A24 24 0 0 1 199 -250H224"/>
          <g transform={`translate(${trackX} ${trackZ})`}>
          <path d="M32 -536V-910H294V-370H32V-522" stroke="#bdc1d2" strokeWidth="2"/>
          <path d="M64 -519L80 -543V-641L64 -664"/>
          <polyline points={path} strokeWidth="13"/>
          <path d="M55 -590H73" stroke="white" strokeWidth="3"/>
          <rect x="86" y="-598" width="10" height="16" stroke="none" fill="#cbff43"/>
          </g>
          {state.circuit?.bots.map((b,i)=>{const v=at(b.meters,b.lane);return <circle key={i} cx={v.x} cy={v.z} r={2} stroke="none" fill="#ff7755"/>})}
          <path d={`M0 ${fuelZ}H${fuelStation+11}`}/>
          <path d={`M0 ${northEdge}V-142 M5 ${forestCenter}H55 M-54 -94V-142H54V-94H-54 M0 -94V${southRoad} M-96 -60V107C-96 118 -95 118 -95 129V216A10 10 0 0 0 -85 ${southRoad}H85A10 10 0 0 0 95 216V129C95 118 96 118 96 107V-60 M-48 96V${southRoad} M48 96V${southRoad} M-48 140A23 23 0 0 0 -25 163 M-127 163H105A10 10 0 0 1 115 173V${stationRoad} M-790 96H680 M-357 96V170A14 14 0 0 0 -343 184H-138A11 11 0 0 0 -127 173V96 M95 ${stationRoad}H163A12 12 0 0 0 175 172V96 M${station} ${stationRoad}v-8`} />
          {[-60, -36, -12, 12, 36, 60].map((u) => (
            <path key={u} d={`M-100 ${u}H100`} />
          ))}
        </g>
        <g fill="none" strokeLinejoin="round" strokeLinecap="round">
          {bridgeMap.map((points,i)=><polyline key={i} points={points} stroke={state.me.wantedUntil?'#caff48':'#a4adbf'} strokeWidth="10"/>)}
          <path d="M-54 -159V-142" stroke="#a4adbf" strokeWidth="9"/>
          {state.me.wantedUntil&&closures.map(v=><path key={v} d={`M-8 ${v}h16`} stroke="#ff3b49" strokeWidth="5"/>)}
        </g>
        <path d={passPath} stroke="#737786" fill="none" strokeWidth="9" />
        <g transform={`translate(${mallX},${mallZ})`}>
          <rect x="-20" y="30" width="40" height="25" fill="#737786"/>
          <rect x="-20" y="-30" width="40" height="60" fill="#426884" stroke="#d6d9df" rx="2"/>
          <path d="M-7 30H7" stroke="#cbff43" strokeWidth="3"/>
        </g>
        <circle cx={parkX} cy={parkZ} r="50" fill="#366c44" />
        <circle cx={parkX} cy={parkZ} r="18" fill="#3c93be" stroke="#ded1ac" strokeWidth="5" />
        <g transform={`translate(${sx},${sz})`}>
          <rect x="-48" y="-65" width="96" height="130" rx="9" fill="#30434d" />
          <g stroke="#dfede1" strokeWidth=".8" fill="#408554">
            <rect x="-34" y="-52.5" width="68" height="105" />
            <circle r="9"/><path d="M-34 0H34 M-20 -52V-36H20V-52 M-20 52V36H20V52" fill="none"/>
          </g>
          {state.match&&<circle cx={state.match.ball.x} cy={state.match.ball.z} r={r*.025} fill="white"/>}
        </g>
        {[["Police Station",station,stationRoad-13],["Racing Circuit",trackX+80,trackZ-606],["Tuning",trackX+108,trackZ-590],["Pit gate",192,-261],["Kanti Bridge",-116,-350],["Ahsan Mall",mallX,mallZ+3],["Football Stadium",sx,sz+61],["Ittihad Square Park",parkX,parkZ+29],["Fuel Station",fuelStation,fuelZ+13]].map(([label,u,v])=>(
          <text key={label} x={u} y={v} textAnchor="middle" fontSize={r*.11} fontWeight="bold" stroke="#121b28" paintOrder="stroke" strokeWidth={r*.035} fill="white">{label}</text>
        ))}
        {places.map(([n, u, v]) => (
          <circle key={n} cx={u} cy={v} r={r * 0.025} fill="white" />
        ))}
        {goal && (
          <g stroke="#cbff43" strokeWidth={r * 0.022}>
            <path d={`M${x} ${z}L${wx} ${wz}`} strokeDasharray="4 3" />
            <circle
              cx={x + (wx - x) * scale}
              cy={z + (wz - z) * scale}
              r={r * 0.045}
            />
          </g>
        )}
        <path
          transform={`translate(${x} ${z}) rotate(${(-pos.a * 180) / Math.PI}) scale(${r / 75})`}
          d="M0 -10L7 8L0 5L-7 8Z"
          fill="#cbff43"
          stroke="#111"
        />
        {markers.map(({p,cx,cz,tx,tz,color,edge,meters})=>(
          <g className="liveDot" key={p.id} role="button" tabIndex={0} aria-label={`${p.name}, ${meters} m`} aria-pressed={selected===p.id}
            onClick={e=>{e.stopPropagation();select(selected===p.id?'':p.id);}}
            onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(selected===p.id?'':p.id);}}}>
            <title>{p.name} · {meters} m</title>
            <path d={`M${tx} ${tz}L${cx} ${cz}`} stroke={color} strokeWidth={radius*.33}/>
            <circle cx={cx} cy={cz} r={radius*1.8} fill="transparent"/>
            <circle cx={cx} cy={cz} r={radius} fill={color} stroke="#101520" strokeWidth={radius*.38}/>
            {edge && <circle cx={cx} cy={cz} r={radius*.38} fill="#101520"/>}
          </g>
        ))}
      </svg>
      <b>N</b>
      {picked && <button className="playerCard" onClick={()=>select('')} title="Dismiss player details">
        <i style={{background:picked.color}}/>
        <strong>{picked.p.name}</strong> {picked.meters} m ×
      </button>}
      {goal && (
        <div>
          {goal[0]} · {Math.round(Math.hypot(goal[1] - x, goal[2] - z))} m
        </div>
      )}
    </div>
  );
}
