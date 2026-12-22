/// <reference types="vite/client" />
import "./match.css";
// Two players, each in their own diner, racing for the most money.
type Seat = { code: string; token: string };
type Side = { ready: boolean; here: boolean; sprite: string | null };
type Entry = { name: string; score: number; walkouts: number };
type State = {
  phase: "waiting" | "countdown" | "playing" | "over";
  you: 0 | 1;
  code: string;
  round: number;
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
  begin: (seed: string) => void;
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

// The world map's way in: start a match here, or join one with a code.
export function challenge(level: string, place: string) {
  const dialog = card();
  const name = make("input", "", {
    maxLength: 16,
    autocomplete: "nickname",
    value: localStorage.getItem("bite-blitz-name") ?? "",
  });
  const code = make("input", "", {
    maxLength: 4,
    autocomplete: "off",
    value: invited,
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
  const create = make("button", "Start a match in " + place);
  const join = make("button", "Join match", { type: "submit" });
  const close = make("button", "Back to map", { type: "button" });
  close.className = "quiet";
  create.type = "button";
  const form = make("form");
  form.append(field("Match code", code), join);
  dialog.append(
    make("h2", invited ? "You’re invited" : "Play a friend"),
    make("p", "Three minutes, two diners. The most money wins."),
    field("Your name", name),
  );
  if (!invited) dialog.append(create, make("p", "or join your friend"));
  dialog.append(form, note, close);

  let socket: WebSocket | undefined;
  const send = (message: object) => {
    const who = name.value.trim();
    if (!who) {
      note.textContent = "Add your name first.";
      return name.focus();
    }
    localStorage.setItem("bite-blitz-name", who);
    create.disabled = join.disabled = true;
    note.textContent = "Connecting…";
    const line = JSON.stringify({ ...message, name: who });
    if (socket?.readyState === WebSocket.OPEN) return socket.send(line);
    const ws = (socket = connect());
    ws.onopen = () => ws.send(line);
    ws.onmessage = (event) => {
      const reply = JSON.parse(event.data);
      create.disabled = join.disabled = false;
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
      create.disabled = join.disabled = false;
      note.textContent = "Couldn’t reach the match server. Try again.";
    };
  };
  create.onclick = () => send({ type: "create", level });
  form.onsubmit = (event) => {
    event.preventDefault();
    if (code.value.trim().length !== 4) {
      note.textContent = "Match codes have four characters.";
      return code.focus();
    }
    send({ type: "join", code: code.value });
  };
  close.onclick = () => dialog.close();
  dialog.onclose = () => {
    if (socket) socket.onclose = null;
    socket?.close();
    dialog.remove();
    if (invited) history.replaceState(null, "", "/");
  };
  dialog.showModal();
  (name.value ? (invited ? join : create) : name).focus();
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
    this.view.append(bar, this.picture);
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
  report(score: number, walkouts: number) {
    if (!this.running || this.state?.phase !== "playing") return;
    const line = JSON.stringify({
      type: "score",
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
  // Leaving is the only option mid-match; the clock can't pause for one player.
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
      this.tries = 0;
      this.state = state;
      this.deadline = performance.now() + state.left;
      this.sync();
    };
    ws.onclose = ({ code }) => {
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
      scene.end();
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
      this.played = round;
      this.sent = "";
      scene.begin(state.seed);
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
      return this.fill(
        "Leave the match?",
        [make("p", "The clock is still running. Leaving gives up the win.")],
        [stay, this.leaving()],
      );
    }
    if (phase === "countdown") {
      const big = make("p", "3");
      big.className = "count";
      return this.fill(
        `${me.name} vs ${rival.name}`,
        [big, make("p", "Most money in three minutes wins.")],
        [],
      );
    }
    const go = make(
      "button",
      me.ready
        ? "Waiting for " + (rival?.name ?? "your friend")
        : phase === "over"
          ? "Rematch"
          : "I’m ready",
      { disabled: me.ready },
    );
    go.onclick = () => this.send('{"type":"ready"}');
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
      const notes: Node[] = [table];
      if (result.quit) notes.push(make("p", "Your opponent left the match."));
      else if (!rival) notes.push(make("p", "Your opponent has gone home."));
      else if (rival.ready && !me.ready)
        notes.push(make("p", rival.name + " wants a rematch."));
      return this.fill(title, notes, [
        ...(rival ? [go] : []),
        this.leaving(rival ? "Leave match" : "Back to map"),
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
    this.fill(
      `${me.name} vs ${rival.name}`,
      [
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
