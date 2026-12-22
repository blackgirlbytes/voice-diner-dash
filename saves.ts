import type { Phase, Ticket, Service } from "./service";
import { route } from "./progress";

export type Guest = { id: number; character: string; waited: number };
export type Table = {
  phase: Phase;
  character: string;
  order: number;
  waited: number;
  tip: number;
  remaining: number;
  occupant?: { id: number; looks: string };
};
export type Shift = {
  version: 1;
  level: string;
  seconds: number;
  score: number;
  walkouts: number;
  arrivals: number;
  sinceArrival: number;
  dishes: number;
  nextGuest: number;
  guests: Guest[];
  tables: Table[];
  x: number;
  y: number;
  direction: number;
  notes: Ticket[];
  line: Ticket[];
  hands: Ticket[];
  ready: Ticket[];
  plates: number;
  escort?: Guest & { target: number };
  random: string;
  pending?: Service["pending"];
};
const key = "bite-blitz-shift";
export function savedShift(): Shift | undefined {
  try {
    const s = JSON.parse(localStorage.getItem(key)!);
    if (
      s?.version === 1 &&
      s.seconds > 0 &&
      s.tables?.length === 4 &&
      route.some((l) => l.name === s.level)
    )
      return s;
  } catch {
    /* Ignore incomplete saves. */
  }
}
export function best(name: string) {
  return Number(localStorage.getItem("bite-best:" + name)) || 0;
}
export function record(name: string, score: number) {
  localStorage.setItem(
    "bite-best:" + name,
    String(Math.max(best(name), score)),
  );
}

// One solo slot per browser. The lobby keeps a copy alongside the passport.
const guestKey = "bite-blitz-guest";
const guest = localStorage.getItem(guestKey) || crypto.randomUUID();
localStorage.setItem(guestKey, guest);
let socket: WebSocket | undefined;
let retryAfter = 0;
function stamps() {
  const cookies = document.cookie.split("; ");
  return route
    .filter((s) => cookies.includes("sunnyWin" + s.id + "=1"))
    .map((s) => s.id);
}
function sync() {
  // Keep local play available even when the lobby is offline.
  const send = () => {
    const updated = Number(localStorage.getItem("bite-solo-local"));
    socket!.send(
      JSON.stringify({
        type: "solo",
        guest,
        ...(updated
          ? {
              updated,
              shift: savedShift() ?? null,
              stamps: stamps(),
            }
          : {}),
      }),
    );
  };
  if (socket?.readyState === WebSocket.OPEN) return send();
  if (socket?.readyState === WebSocket.CONNECTING || Date.now() < retryAfter)
    return;
  socket = new WebSocket(
    (location.protocol === "https:" ? "wss://" : "ws://") +
      location.host +
      "/ws/match",
  );
  socket.onopen = send;
  socket.onclose = () => {
    retryAfter = Date.now() + 30000;
  };
  socket.onmessage = ({ data }) => {
    const saved = JSON.parse(data);
    if (
      saved.type !== "solo" ||
      !saved.updated ||
      localStorage.getItem("bite-solo-local")
    )
      return;
    if (saved.shift) localStorage.setItem(key, JSON.stringify(saved.shift));
    for (const id of saved.stamps)
      if (route.some((l) => l.id === id))
        document.cookie =
          "sunnyWin" + id + "=1; Max-Age=31536000; Path=/; SameSite=Lax";
    localStorage.setItem("bite-solo-local", String(saved.updated));
  };
}
export function saveShift(shift?: Shift, flush = true) {
  if (shift) localStorage.setItem(key, JSON.stringify(shift));
  else localStorage.removeItem(key);
  localStorage.setItem("bite-solo-local", String(Date.now()));
  if (flush) sync();
}
export function recoverSolo() {
  if (!localStorage.getItem("bite-solo-local") && stamps().length)
    saveShift(savedShift());
  else sync();
}
export function soloMenu() {
  const saved = savedShift();
  const won = stamps();
  const count = won.length;
  const stop =
    route.find((l) => l.name === saved?.level) ??
    route.find((l) => !won.includes(l.id)) ??
    route[0];
  if (!saved && !count) return location.assign("/?tour");
  const dialog = document.createElement("dialog");
  dialog.className = "match save-card";
  dialog.innerHTML = `<h2>Single Player</h2>
    <div class="receipt"><img src="/flags/${stop.flag}.svg" alt="">
    <b>${stop.place}</b><span>${stop.restaurant}</span>
    <small></small></div>
    <button data-play>Continue game</button><button class="quiet" data-map>World map</button>
    <button class="quiet" data-new>New game</button><button class="quiet" data-back>Back to menu</button>`;
  dialog.querySelector("small")!.textContent = saved
    ? "$" +
      saved.score +
      " earned · " +
      Math.floor(saved.seconds / 60) +
      ":" +
      String(saved.seconds % 60).padStart(2, "0") +
      " left"
    : count + " of " + route.length + " stamps";
  document.body.append(dialog);
  dialog.querySelector("button")!.onclick = () =>
    location.assign("/?level=" + stop.name.toLowerCase());
  dialog.querySelector<HTMLButtonElement>("[data-map]")!.onclick = () =>
    location.assign("/?tour");
  dialog.querySelector<HTMLButtonElement>("[data-back]")!.onclick = () =>
    dialog.close();
  dialog.querySelector<HTMLButtonElement>("[data-new]")!.onclick = () => {
    if (
      !confirm(
        "Start again in Brooklyn? This clears your solo stamps and current shift. Personal bests and rivalries stay.",
      )
    )
      return;
    for (const l of route)
      document.cookie = "sunnyWin" + l.id + "=; Max-Age=0; Path=/";
    saveShift();
    location.assign("/?tour");
  };
  dialog.onclose = () => dialog.remove();
  dialog.showModal();
}
