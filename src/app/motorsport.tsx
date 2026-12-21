import { useState } from "react";
import { CarFront, Flag, ArrowRight, Check } from "lucide-react";
import {
  current,
  defaults,
  laps,
  length,
  nearLine,
  stamp,
  type Tune,
} from "./circuit";
import { fleet, type State } from "./shared";
import type { Engine } from "./world";
type Send = (data: Record<string, unknown>) => void;
export function Garage({
  state,
  equip,
}: {
  state: State;
  equip: (i: number) => string;
}) {
  const [error, set] = useState("");
  return (
    <>
      <p>
        Select an owned car to spawn and drive. Visit the dealership to add more
        vehicles.
      </p>
      {fleet.map((name, i) => {
        const t = state.me.garage?.[i];
        if (!t) return null;
        return (
          <button
            key={name}
            className="vehicleChoice"
            onClick={() => set(equip(i))}
          >
            <CarFront style={{ color: t.paint }} />
            <span>
              {name}
              <small>
                {["Gloss", "Matte", "Metallic"][t.finish]} · Power {t.power} ·
                Grip {t.grip}
              </small>
            </span>
            {!state.me.model && i === current(state.me) ? (
              <Check />
            ) : (
              <ArrowRight />
            )}
          </button>
        );
      })}
      {error && (
        <p role="alert" style={{ color: "#ffaf87" }}>
          {error}
        </p>
      )}
      <p>
        Drive into the pit garage at the Racing Circuit to tune your car. Press
        P to view it in photo mode.
      </p>
    </>
  );
}
export function Tuning({
  state,
  send,
  close,
}: {
  state: State;
  send: Send;
  close: () => void;
}) {
  const i = current(state.me),
    [t, set] = useState<Tune>(state.me.garage?.[i] ?? defaults(i));
  const bars = {
    power: "Acceleration",
    top: "Top speed",
    brakes: "Brakes",
    grip: "Handling / grip",
    stiffness: "Suspension",
    height: "Ride height",
    tint: "Window tint",
  };
  return (
    <>
      <div className="row">
        <b>{fleet[i]}</b>
        <button onClick={() => set(defaults(i))}>Reset to stock</button>
      </div>
      <div className="adjust">
        {(Object.keys(bars) as (keyof typeof bars)[]).map((k) => (
          <label key={k}>
            {bars[k]} <strong>{t[k]}</strong>
            <input
              type="range"
              min="0"
              max="100"
              value={t[k]}
              onChange={(e) => set({ ...t, [k]: +e.target.value })}
            />
          </label>
        ))}
        {(["paint", "metal"] as const).map((k) => (
          <label key={k}>
            {k === "paint" ? "Body color" : "Rim color"}
            <input
              type="color"
              value={t[k]}
              onChange={(e) => set({ ...t, [k]: e.target.value })}
            />
          </label>
        ))}
        {(["finish", "rim", "wing"] as const).map((k) => (
          <label key={k}>
            {k === "rim"
              ? "Wheel style"
              : k === "wing"
                ? "Rear spoiler"
                : "Paint finish"}
            <select
              value={t[k]}
              onChange={(e) => set({ ...t, [k]: +e.target.value })}
            >
              {{
                finish: ["Gloss", "Matte", "Metallic"],
                rim: ["Classic", "Six spoke", "Ten spoke"],
                wing: ["Stock", "Body color", "Carbon"],
              }[k].map((n, j) => (
                <option key={n} value={j}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <button
        className="primary"
        onClick={() => {
          send({ act: "tune", tune: t });
          close();
        }}
      >
        Save setup <Check />
      </button>
    </>
  );
}
export function RacePanel({
  state,
  pos,
  send,
}: {
  state: State;
  pos: Engine["pos"];
  send: Send;
}) {
  const m = state.circuit?.meet;
  const action = (act: string, title: string) => (
    <button onClick={() => send({ act })}>{title}</button>
  );
  if (!m)
    return nearLine(pos) && pos.drive ? (
      <aside className="timing">
        <b>
          <Flag /> Circuit · {laps} laps
        </b>
        {action("quickLap", "R · Quick race")}
        {action("inviteLap", "I · Invite online players")}
      </aside>
    ) : null;
  const me = m.rows.find((r) => r.id === state.id);
  if (!m.start)
    return (
      <aside className="timing">
        <b>
          <Flag /> {m.rows[0]?.name}’s race
        </b>
        <div>
          {m.rows.length}/6 drivers ·{" "}
          {Math.ceil((m.expires - state.now) / 1000)}s
        </div>
        {me
          ? m.host === state.id
            ? action("launchLap", "R · Start grid")
            : "Joined · Waiting for start"
          : pos.drive && m.rows.length < 6
            ? action("joinLap", "Y · Join race")
            : m.rows.length === 6
              ? "Grid full"
              : "Enter a car to join"}
        {action("quitLap", me ? "X · Leave" : "N · Decline")}
      </aside>
    );
  const rows = [...m.rows].sort(
      (a, b) =>
        Number(!!a.out) - Number(!!b.out) ||
        (a.time ?? Infinity) - (b.time ?? Infinity) ||
        b.meters - a.meters,
    ),
    rank = rows.findIndex((r) => r.id === state.id) + 1;
  const remaining = m.start - state.now;
  return (
    <>
      {me && !me.out && remaining > -1000 && (
        <div className="lights">
          {remaining <= 0 ? "GO!" : Math.ceil(remaining / 1000)}
        </div>
      )}
      <aside className="timing">
        <b>
          <Flag />{" "}
          {m.end
            ? "Final standings"
            : me?.out
              ? "Retired"
              : me
                ? `${rank}${["th", "st", "nd", "rd"][rank] ?? "th"} / ${rows.length} · ${me.time ? "Finished" : `Lap ${Math.max(1, Math.min(laps, 1 + Math.floor(me.meters / length)))}/${laps}`}`
                : "Circuit in use"}
        </b>
        {rows.map((r, i) => (
          <div className={me === r ? "mine" : ""} key={r.id}>
            {i + 1}　{r.name}
            <strong>
              {r.out
                ? "DNF"
                : r.time
                  ? stamp(r.time)
                  : `${Math.max(0, Math.floor(r.meters))} m`}
            </strong>
          </div>
        ))}
        {me && !me.out && !me.time && !m.end && action("quitLap", "X · Retire")}
      </aside>
    </>
  );
}
