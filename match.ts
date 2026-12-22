/// <reference types="vite/client" />
import "./match.css";
import type { Shift } from "./saves";
import { route } from "./progress";
// Two players, each in their own diner, racing for the most money.
type Seat = { code: string; token: string };
type Side = {
  vote?: "resume" | "restart" | "save";
  ready: boolean;
  advance: boolean;
  wins: number;
  here: boolean;
  sprite: string | null;
};
type Entry = { name: string; score: number; walkouts: number };
type State = {
  phase:
    "waiting" | "countdown" | "playing" | "over" | "paused" | "away" | "saved";
  shift?: Shift;
  remaining: number;
  resuming: boolean;
  you: 0 | 1;
  code: string;
  round: number;
  level: string;
  stop: number;
  completed: number;
  seed: string;
  left: number;
  large: boolean;
  result: {
    winner: 0 | 1 | null;
    quit: boolean;
    players: Record<number, Entry>;
  } | null;
  players: Record<number, Entry & Side>;
};
type Scene = {
  backdrop: (ctx: CanvasRenderingContext2D, image: HTMLImageElement) => void;
  begin: (seed: string, saved: Shift | undefined, fresh: boolean) => void;
  freeze: () => Shift;
  end: () => void;
  restart: () => void;
};
const KEY = "bite-blitz-match";
const params = new URLSearchParams(location.search);
export const invited = params.get("match")?.toUpperCase() ?? "";

function saved(): Seat | undefined {
  try {
    const seat = JSON.parse(sessionStorage.getItem(KEY)!);
    return seat?.code === invited ? seat : undefined;
  } catch {
    return undefined;
  }
}
const seat = invited && params.get("level") ? saved() : undefined;
export const inMatch = !!seat;

const address = (path: string) =>
  (location.protocol === "https:" ? "wss://" : "ws://") + location.host + path;
const connect = () => new WebSocket(address("/ws/match"));
// Locally, voice runs beside the game. Online, the lobby passes it to this
// player's own Sprite.
export function voiceSocket(path: string, port: number) {
  if (import.meta.env.DEV)
    return new WebSocket("ws://127.0.0.1:" + port + "/" + path);
  const socket = new WebSocket(address("/ws/voice/" + path));
  socket.addEventListener("open", () =>
    socket.send(JSON.stringify(seat ?? {})),
  );
  return socket;
}
// The 3D edition only runs locally.
document.body.classList.toggle("online", !import.meta.env.DEV);
const make = <
  K extends
    | "h2"
    | "p"
    | "b"
    | "span"
    | "small"
    | "div"
    | "ol"
    | "li"
    | "code"
    | "img"
    | "input"
    | "label"
    | "button"
    | "form",
>(
  tag: K,
  text = "",
  props: Record<string, unknown> = {},
): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return Object.assign(node, props);
};

function card() {
  const dialog = document.createElement("dialog");
  dialog.className = "match";
  document.body.append(dialog);
  return dialog;
}

export function challenge(invite = "") {
  const dialog = card();
  const name = make("input", "", {
    maxLength: 16,
    autocomplete: "nickname",
    value: localStorage.getItem("bite-blitz-name") ?? "",
  });
  const code = make("input", "", {
    maxLength: 4,
    autocomplete: "off",
    value: invite,
  });
  code.className = "code";
  const field = (text: string, input: HTMLInputElement) => {
    const label = make("label", text);
    label.append(input);
    return label;
  };
  const note = make("p");
  note.className = "note";
  note.setAttribute("role", "status");
  const host = make("button", "Create match", { type: "button" });
  const guest = make("button", "Join with code", { type: "button" });
  const submit = make("button", "", { type: "submit" });
  const close = make("button", "Back to menu", { type: "button" });
  close.className = "quiet";
  const form = make("form");
  const entry = field("Match code", code);
  form.append(field("Your name", name), entry, submit);
  dialog.append(
    make("h2", invite ? "You’re invited" : "Challenge a Friend"),
    make(
      "p",
      "Start in Brooklyn together. Finish each round to unlock the next stop.",
    ),
  );
  if (!invite) {
    const modes = make("div");
    modes.className = "match-modes";
    modes.append(host, guest);
    dialog.append(modes);
  }
  // An invited friend lands here first, so they can dress up here too.
  const dress = make("button", "Change your look", { type: "button" });
  dress.className = "quiet";
  dress.onclick = () =>
    void import("./customize").then(({ customize }) => customize("Save"));
  dialog.append(form, note, dress, close);
  let hosting = !invite;
  const choose = (create: boolean) => {
    hosting = create;
    entry.hidden = create;
    host.setAttribute("aria-pressed", String(create));
    guest.setAttribute("aria-pressed", String(!create));
    submit.textContent = create ? "Start a match" : "Join match";
    note.textContent = "";
  };
  host.onclick = () => choose(true);
  guest.onclick = () => choose(false);
  choose(hosting);

  let socket: WebSocket | undefined;
  const send = (message: object) => {
    const who = name.value.trim();
    if (!who) {
      note.textContent = "Add your name first.";
      return name.focus();
    }
    localStorage.setItem("bite-blitz-name", who);
    host.disabled = guest.disabled = submit.disabled = true;
    note.textContent = "Connecting…";
    const key = "bite-blitz-player:" + who.toLowerCase();
    const profile = localStorage.getItem(key) ?? crypto.randomUUID();
    localStorage.setItem(key, profile);
    const line = JSON.stringify({ ...message, name: who, profile });
    if (socket?.readyState === WebSocket.OPEN) return socket.send(line);
    const ws = (socket = connect());
    ws.onopen = () => ws.send(line);
    ws.onmessage = (event) => {
      const reply = JSON.parse(event.data);
      host.disabled = guest.disabled = submit.disabled = false;
      if (reply.type === "error") return (note.textContent = reply.text);
      if (reply.type !== "joined") return;
      sessionStorage.setItem(
        KEY,
        JSON.stringify({ code: reply.code, token: reply.token }),
      );
      ws.onclose = null;
      location.assign(
        "/?" + new URLSearchParams({ level: reply.level, match: reply.code }),
      );
    };
    ws.onclose = () => {
      host.disabled = guest.disabled = submit.disabled = false;
      note.textContent = "Couldn’t reach the match server. Try again.";
    };
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    if (hosting) return send({ type: "create" });
    if (code.value.trim().length !== 4) {
      note.textContent = "Match codes have four characters.";
      return code.focus();
    }
    send({ type: "join", code: code.value });
  };
  const rivalries = make("div");
  rivalries.className = "rivalries";
  if (!invite) form.after(rivalries);
  let lookup: WebSocket | undefined;
  const list = () => {
    lookup?.close();
    rivalries.replaceChildren();
    const profile = localStorage.getItem(
      "bite-blitz-player:" + name.value.trim().toLowerCase(),
    );
    if (!profile || invite || !hosting) return;
    const ws = (lookup = connect());
    ws.onopen = () => ws.send(JSON.stringify({ type: "history", profile }));
    ws.onmessage = ({ data }) => {
      if (ws !== lookup) return;
      const { games } = JSON.parse(data);
      if (!games?.length) return;
      rivalries.append(make("b", "Resume a rivalry"));
      for (const game of games) {
        const button = make("button", "", {
          type: "button",
          className: "quiet",
        });
        button.append(
          make("b", game.name + " · " + game.mine + " – " + game.theirs),
          make(
            "span",
            route[game.stop].place +
              (game.left ? " · " + Math.ceil(game.left) + "s left" : ""),
          ),
        );
        button.onclick = () => {
          if (!submit.disabled) send({ type: "create", rival: game.id });
        };
        rivalries.append(button);
      }
    };
  };
  name.oninput = list;
  host.addEventListener("click", list);
  guest.addEventListener("click", list);
  list();
  close.onclick = () => dialog.close();
  dialog.onclose = () => {
    lookup?.close();
    if (socket) socket.onmessage = socket.onclose = null;
    socket?.close();
    dialog.remove();
    if (invite) history.replaceState(null, "", "/");
  };
  dialog.showModal();
  (name.value ? submit : name).focus();
}

class Match {
  private state?: State;
  private socket?: WebSocket;
  private scene?: Scene;
  private deadline = 0;
  private played = 0;
  private running = false;
  private tries = 0;
  private menuOpen = false;
  private sent = "";
  private drawn = "";
  private dialog = card();
  private view = make("button");
  private picture = make("img", "", { alt: "" });
  private expanded = document.createElement("canvas");
  private who = make("b");
  private money = make("span");
  private film = document.createElement("canvas");
  private filming = false;

  constructor(private seat: Seat) {
    document.body.classList.add("in-match");
    this.view.id = "rival";
    this.view.hidden = true;
    const bar = make("div");
    bar.append(this.who, this.money);
    this.view.append(bar, this.picture, this.expanded);
    const paint = () => {
      const { clientWidth: width, clientHeight: height } = this.expanded;
      if (!width || !height || !this.picture.naturalWidth) return;
      if (this.expanded.width !== width) this.expanded.width = width;
      if (this.expanded.height !== height) this.expanded.height = height;
      this.scene?.backdrop(this.expanded.getContext("2d")!, this.picture);
    };
    this.picture.onload = paint;
    new ResizeObserver(paint).observe(this.expanded);
    this.view.onclick = () => this.split();
    document.body.append(this.view);
    this.dialog.oncancel = (event) => {
      event.preventDefault();
      if (this.menuOpen) this.menu(false);
    };
    this.open();
    window.setInterval(() => this.count(), 100);
  }
  // Seconds left on the shared clock.
  get seconds() {
    const { phase } = this.state ?? {};
    if (phase === "over") return 0;
    if (phase !== "playing") return 180;
    return Math.max(0, Math.ceil((this.deadline - performance.now()) / 1000));
  }
  attach(scene: Scene) {
    this.scene = scene;
    this.running = false;
    this.played = 0;
    this.sync();
  }
  report(score: number, walkouts: number, shift: Shift) {
    if (!this.running || this.state?.phase !== "playing") return;
    const line = JSON.stringify({
      type: "score",
      shift,
      round: this.state.round,
      score,
      walkouts,
    });
    if (line === this.sent) return;
    if (this.send(line)) this.sent = line;
  }
  // A small picture of this diner for the opponent, larger when they ask.
  share(canvas: HTMLCanvasElement) {
    const ws = this.socket;
    if (
      this.filming ||
      this.state?.phase !== "playing" ||
      ws?.readyState !== WebSocket.OPEN ||
      ws.bufferedAmount > 100_000
    )
      return;
    const width = Math.min(canvas.width, this.state.large ? 960 : 440);
    this.film.width = width;
    this.film.height = Math.round((canvas.height / canvas.width) * width);
    this.film
      .getContext("2d")!
      .drawImage(canvas, 0, 0, this.film.width, this.film.height);
    this.filming = true;
    this.film.toBlob(
      (blob) => {
        this.filming = false;
        if (blob && blob.size < 190_000 && ws.readyState === WebSocket.OPEN)
          ws.send(blob);
      },
      "image/jpeg",
      0.6,
    );
  }

  menu(open = true) {
    this.menuOpen = open;
    this.draw();
  }

  private send(line: string) {
    if (this.socket?.readyState !== WebSocket.OPEN) return false;
    this.socket.send(line);
    return true;
  }
  private open() {
    const ws = (this.socket = connect());
    ws.binaryType = "blob";
    ws.onopen = () => {
      this.sent = "";
      ws.send(JSON.stringify({ type: "resume", ...this.seat }));
      if (document.body.classList.contains("split"))
        ws.send('{"type":"large","on":true}');
    };
    ws.onmessage = ({ data }) => {
      if (typeof data !== "string") return this.show(data);
      const state = JSON.parse(data);
      if (state.type !== "state") return;
      if (state.level !== params.get("level")) {
        location.replace(
          "/?" +
            new URLSearchParams({ level: state.level, match: this.seat.code }),
        );
        return;
      }
      if (this.tries && this.running && state.phase === "playing") {
        this.running = false;
      }
      this.tries = 0;
      this.state = state;
      this.deadline = performance.now() + state.left;
      this.sync();
    };
    ws.onclose = ({ code }) => {
      if (this.state?.phase === "saved") return;
      if (this.running) this.scene?.freeze();
      if (code === 4001) return this.stop("This match is open in another tab.");
      if (code === 4004 || ++this.tries > 20)
        return this.stop("This match has ended.");
      window.setTimeout(() => this.open(), 1000);
      this.draw();
    };
  }
  private stop(text: string) {
    if (this.running) this.scene?.end();
    this.running = false;
    this.state = undefined;
    this.view.hidden = true;
    this.fill("Match closed", [make("p", text)], [this.leaving()]);
  }
  private show(blob: Blob) {
    const old = this.picture.src;
    this.picture.src = URL.createObjectURL(blob);
    if (old) URL.revokeObjectURL(old);
  }
  private split() {
    const on = document.body.classList.toggle("split");
    this.view.setAttribute("aria-pressed", String(on));
    this.send(JSON.stringify({ type: "large", on }));
  }
  private count() {
    const big = this.dialog.querySelector(".count");
    if (big && this.state?.phase === "countdown")
      big.textContent = String(
        Math.max(1, Math.ceil((this.deadline - performance.now()) / 1000)),
      );
  }
  private sync() {
    const { state, scene } = this;
    if (!state || !scene) return;
    const { phase, round } = state;
    if (this.running && (phase !== "playing" || round !== this.played)) {
      this.running = false;
      this.menuOpen = false;
      if (phase === "paused" || phase === "away") {
        const shift = scene.freeze();
        this.send(
          JSON.stringify({
            type: "score",
            round,
            shift,
            score: shift.score,
            walkouts: shift.walkouts,
          }),
        );
      } else scene.end();
    }
    // A diner that has already been played needs a fresh start for a rematch.
    if (
      this.played &&
      this.played !== round &&
      (phase === "countdown" || phase === "playing")
    )
      return scene.restart();
    if (phase === "playing" && !this.running) {
      this.running = true;
      const fresh = this.played !== round;
      this.played = round;
      this.sent = "";
      scene.begin(state.seed, state.shift, fresh);
    }
    this.draw();
  }
  private kitchens(...sides: (Entry & Side)[]) {
    const list = make("p");
    list.className = "kitchens";
    for (const { name, sprite } of sides)
      list.append(make("span", name + "’s Sprite"), make("code", sprite!));
    return list;
  }
  private leaving(text = "Leave match") {
    const button = make("button", text);
    button.className = "quiet";
    button.onclick = () => {
      this.send('{"type":"leave"}');
      sessionStorage.removeItem(KEY);
      location.assign("/");
    };
    return button;
  }
  private fill(title: string, body: Node[], buttons: HTMLElement[]) {
    const row = make("div");
    row.className = "row";
    row.append(...buttons);
    this.dialog.replaceChildren(make("h2", title), ...body, row);
    if (!this.dialog.open) this.dialog.showModal();
  }
  private draw() {
    const { state } = this;
    if (!state) return;
    const { phase, you, players, result } = state;
    const me = players[you];
    const rival = players[1 - you];
    this.view.hidden = !rival || phase === "waiting";
    if (rival) {
      this.who.textContent = rival.here ? rival.name : rival.name + " · away";
      this.money.textContent = "$" + rival.score;
      this.view.dataset.lead =
        rival.score > me.score ? "them" : rival.score < me.score ? "me" : "";
      this.view.setAttribute(
        "aria-label",
        `${rival.name} has $${rival.score}. Compare diners side by side`,
      );
    }
    // Rebuild the card only when it says something new, so focus stays put.
    const online = this.socket?.readyState === WebSocket.OPEN;
    const face = JSON.stringify([
      phase,
      state.round,
      this.menuOpen,
      online,
      result,
      phase === "playing" ? 0 : [me, rival],
    ]);
    if (face === this.drawn) return;
    this.drawn = face;
    if (phase === "playing") {
      if (!online)
        return this.fill("Reconnecting…", [make("p", "Hold on.")], []);
      if (!this.menuOpen) return this.dialog.close();
      const stay = make("button", "Keep playing");
      stay.onclick = () => this.menu(false);
      const pause = make("button", "Pause match");
      pause.onclick = () =>
        this.send(JSON.stringify({ type: "pause", round: state.round }));
      return this.fill(
        "Match menu",
        [
          make(
            "p",
            "Pause for both players to restart or save together. Leaving forfeits the round.",
          ),
        ],
        [pause, stay, this.leaving()],
      );
    }
    if (phase === "saved") {
      sessionStorage.removeItem(KEY);
      const home = make("button", "Back to menu");
      home.onclick = () => location.replace("/");
      return this.fill(
        "Match saved",
        [
          make(
            "p",
            "Choose Challenge a Friend and invite your rival to finish this shift.",
          ),
        ],
        [home],
      );
    }
    if (phase === "away")
      return this.fill(
        "Match paused",
        [
          make(
            "p",
            "Waiting for your friend to reconnect. If they stay offline, we’ll save the shift for you both.",
          ),
        ],
        [],
      );
    if (phase === "paused") {
      const choices = {
        resume: "Resume",
        restart: "Restart shift",
        save: "Save & quit",
      };
      const actions = Object.entries(choices).map(([choice, label]) => {
        const b = make("button", label, { disabled: me.vote === choice });
        b.onclick = () =>
          this.send(
            JSON.stringify({ type: "vote", choice, round: state.round }),
          );
        return b;
      });
      return this.fill(
        "Match paused",
        [
          make(
            "p",
            rival.vote
              ? rival.name + " chose “" + choices[rival.vote] + "”."
              : me.vote
                ? "Waiting for " + rival.name + " to choose."
                : "Choose the same option to continue together.",
          ),
        ],
        [...actions, this.leaving()],
      );
    }
    if (phase === "countdown") {
      const big = make("p", "3");
      big.className = "count";
      return this.fill(
        `${me.name} vs ${rival.name}`,
        [big, make("p", "Most money at the end of the shift wins.")],
        [],
      );
    }
    const choose = (type: "ready" | "next") =>
      this.send(
        JSON.stringify({ type, level: state.level, round: state.round }),
      );
    const go = make(
      "button",
      phase === "over" ? "Rematch" : me.ready ? "Waiting…" : "I’m ready",
      {
        disabled: me.ready && !me.advance,
      },
    );
    go.onclick = () => choose("ready");
    const stop = route[state.stop];
    const next = route[state.stop + 1];
    const standings = make("p");
    standings.className = "standings";
    if (rival)
      standings.textContent = `Tour wins · ${players[0].name} ${players[0].wins} – ${players[1].wins} ${players[1].name}`;
    if (phase === "over" && result) {
      const title =
        result.winner === null
          ? "It’s a tie!"
          : result.players[result.winner].name + " wins!";
      const table = make("ol");
      table.className = "scores";
      Object.entries(result.players)
        .sort(
          ([a, x], [b, y]) =>
            Number(Number(b) === result.winner) -
              Number(Number(a) === result.winner) || y.score - x.score,
        )
        .forEach(([slot, p]) => {
          const row = make("li");
          row.classList.toggle("winner", Number(slot) === result.winner);
          row.append(
            make("span", p.name + (Number(slot) === you ? " (you)" : "")),
            make("small", p.walkouts + " left early"),
            make("b", "$" + p.score),
          );
          table.append(row);
        });
      const notes: Node[] = [make("p", stop.place), table];
      const actions: HTMLElement[] = [];
      if (result.quit) notes.push(make("p", "Your opponent left the match."));
      else if (!rival) notes.push(make("p", "Your opponent has gone home."));
      else {
        notes.push(
          standings,
          make("p", next ? next.place + " unlocked!" : "World tour complete!"),
        );
        if (next) {
          const advance = make("button", "Next stop", { disabled: me.advance });
          advance.onclick = () => choose("next");
          actions.push(advance);
        }
        actions.push(go);
        if (rival.ready)
          notes.push(
            make(
              "p",
              rival.name +
                (rival.advance
                  ? " wants to go to " + next.place + "."
                  : " wants a rematch."),
            ),
          );
        else if (me.ready)
          notes.push(make("p", "Waiting for " + rival.name + " to choose."));
      }
      return this.fill(title, notes, [
        ...actions,
        this.leaving(rival ? "Leave match" : "Back to menu"),
      ]);
    }
    if (!rival) {
      const code = make("p", state.code);
      code.className = "big-code";
      const copy = make("button", "Copy invite link");
      copy.onclick = async () => {
        const link = location.origin + "/?match=" + state.code;
        try {
          await navigator.clipboard.writeText(link);
          copy.textContent = "Link copied";
        } catch {
          copy.replaceWith(make("code", link));
        }
      };
      return this.fill(
        "Invite a friend",
        [make("p", "Share this code, or send the link."), code],
        [copy, this.leaving()],
      );
    }
    const map = make("div");
    map.className = "tour-map";
    const pins = route
      .slice(0, state.stop + 1)
      .map(({ point: [lon, lat] }) => [(lon + 180) * 3, (84 - lat) * 3]);
    const [x, y] = pins[state.stop];
    map.innerHTML = `<svg viewBox="0 0 1080 450" aria-hidden="true">
      <polyline points="${pins.join(" ")}" fill="none" stroke="#ca3436" stroke-width="6" stroke-dasharray="10 6"/>
      <g transform="translate(${x} ${y})">
        <path d="M0 0 Q-40 -38 -40 -60 A40 40 0 1 1 40 -60 Q40 -38 0 0" fill="#ca3436" stroke="#492630" stroke-width="6"/>
        <circle cy="-60" r="15" fill="#fff4d3"/>
      </g></svg>`;
    const destination = make("div");
    destination.className = "destination";
    destination.append(
      make("img", "", {
        src: "/flags/" + stop.flag + ".svg",
        alt: stop.country,
      }),
      make("b", stop.place),
    );
    this.fill(
      `${me.name} vs ${rival.name}`,
      [
        standings,
        ...(state.resuming
          ? [
              make(
                "p",
                "Saved shift · " +
                  state.remaining +
                  " seconds left · $" +
                  me.score +
                  " vs $" +
                  rival.score,
              ),
            ]
          : []),
        map,
        destination,
        make(
          "p",
          `Stop ${state.stop + 1} of ${route.length} · ${stop.restaurant}`,
        ),
        make(
          "p",
          next
            ? state.completed > state.stop
              ? next.place + " unlocked"
              : "Finish this round to unlock " + next.place + "."
            : "Last stop on your tour!",
        ),
        make(
          "p",
          rival.ready
            ? rival.name + " is ready."
            : "The match starts when you’re both ready.",
        ),
        ...(me.sprite && rival.sprite ? [this.kitchens(me, rival)] : []),
      ],
      [go, this.leaving()],
    );
  }
}
export const match = seat ? new Match(seat) : undefined;
