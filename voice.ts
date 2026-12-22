import { Service } from "./service";
import { names, index } from "./levels";
import { voiceSocket } from "./match";
const mic = document.querySelector<HTMLButtonElement>("#mic")!;
const micLabel = document.querySelector<HTMLElement>("#mic-label")!;
const caption = document.querySelector<HTMLElement>("#caption")!;
const rate = 16000;
const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .trim();
const aliases: Record<string, string> = {
  "Puff-puff": "puff *puff",
  "Cou-cou": "cou *cou|coo *coo",
  "Halo-halo": "halo *halo",
  Tacos: "tacos?",
  Crêpes: "crepes?",
  Tteokbokki: "tteokbokki|rice cakes",
  Thiéboudienne: "thieboudienne|fish and rice",
  "Mango sticky rice": "(?:mango )?sticky rice",
  "Jollof rice": "jollof(?: rice)?",
  "Pad Thai": "pad thai|pad tie",
  "Bagel and lox": "bagels?(?: (?:and|with|n) lox)?|lox",
  "Pastrami on rye": "pastrami(?: on rye)?",
  "Egg cream": "egg creams?",
  "Deep-dish pizza": "(?:deep *dish )?pizzas?",
  "Chicago dog": "(?:chicago )?(?:hot *)?dogs?",
  "Rainbow cone": "rainbow(?: cones?)?|ice cream",
  "Hot chicken": "(?:hot )?chicken",
  Biscuits: "biscuits?",
  "Mac and cheese": "mac(?:aroni)? (?:and |n )?cheese",
  "Po'boy": "po *boys?|poor boys?",
  Beignets: "beignets?|ben yays?",
  Sausage: "sausages?",
  Ribs: "ribs?",
  "Peach cobbler": "(?:peach )?cobbler",
  "Spam musubi": "(?:spam )?musubis?|spam",
  "Shave ice": "shaved? ice",
  Tostones: "tostones?",
  Flan: "flans?",
  Poutine: "poutines?",
  Pepperpot: "pepper *pot",
  "Cook-up rice": "cook *up *rice|rice",
  "Rice and peas": "rice (?:and |n )?peas|rice",
  "Maple latte": "(?:maple )?latte",
  Fungee: "fungee|fungi|funji",
  "Pão de queijo": "pao de queijo|cheese bread",
  "Tamarind juice": "tamarind(?: juice)?",
};
const foods = names.map(
  (name) => new RegExp("\\b(?:" + (aliases[name] ?? normalize(name)) + ")\\b"),
);
const offset = index * names.length;
const numbers: Record<string, number> = {
  one: 0,
  won: 0,
  two: 1,
  to: 1,
  too: 1,
  three: 2,
  four: 3,
  for: 3,
  "1": 0,
  "2": 1,
  "3": 2,
  "4": 3,
};
export class Voice {
  get booths() {
    return this.service.booths;
  }
  private socket?: WebSocket;
  private context?: AudioContext;
  private stream?: MediaStream;
  private capture?: AudioWorkletNode;
  private input?: "space" | "click";
  private request = 0;
  private pending: Int16Array[] = [];
  private readonly controls = new AbortController();
  private selected = -1;
  private speaking = false;
  private ready = false;
  // Pipecat decides what was meant; the browser only carries out its actions.
  private managed = false;
  private queue: { do: string; table: number; guest?: number }[] = [];
  // This Voice instance belongs to the shift, even when pause disconnects the mic.
  private turns: unknown[] = [];
  private pump = 0;
  private reporter = 0;
  private people: { name: string; personality: string }[] = [];
  private timer = 0;
  private until = 0;
  // Guests wait longer while the mic is on.
  get active() {
    return this.ready && !!this.capture;
  }
  constructor(
    private busy: () => boolean,
    private service: Service,
  ) {
    const options = { signal: this.controls.signal };
    mic.addEventListener(
      "click",
      () => (this.input ? this.stop() : this.start("click")),
      options,
    );
    window.addEventListener(
      "keydown",
      (event) => {
        if (
          event.code !== "Space" ||
          event.defaultPrevented ||
          event.isComposing ||
          event.ctrlKey ||
          event.metaKey ||
          event.altKey ||
          event.shiftKey ||
          document.querySelector("dialog[open]") ||
          (event.target instanceof HTMLElement &&
            (event.target.isContentEditable ||
              event.target.closest(
                "input, textarea, select, a, button:not(#mic):focus-visible",
              )))
        )
          return;
        event.preventDefault();
        if (!event.repeat && !this.input) void this.start("space");
      },
      options,
    );
    const release = () => {
      if (this.input !== "space") return;
      if (!this.capture) return this.stop();
      this.releaseMic();
      // Let speech detection finish the phrase without capturing any more audio.
      for (let i = 0; i < 3; i++) this.sendAudio(new Int16Array(rate / 4));
    };
    window.addEventListener(
      "keyup",
      (event) => {
        if (event.code === "Space") release();
      },
      options,
    );
    window.addEventListener("blur", release, options);
    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.hidden) release();
      },
      options,
    );
  }
  destroy() {
    this.controls.abort();
    this.stop();
  }
  private sendAudio(data: Int16Array) {
    if (!this.ready) this.pending.push(data);
    else if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(data);
  }
  private releaseMic() {
    this.request++;
    this.input = undefined;
    this.capture?.disconnect();
    this.capture?.port.close();
    this.capture = undefined;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = undefined;
    mic.removeAttribute("aria-busy");
    mic.setAttribute("aria-pressed", "false");
    micLabel.textContent = "Enable voice";
    this.service.refresh();
  }
  private message(text: string) {
    caption.textContent = text;
  }
  private focus(index: number) {
    this.selected = index;
    this.booths.forEach((b, i) => b.select(index === i));
  }
  private lastHeard = "";
  // What the model needs to know to fill in tables the player implies.
  private report() {
    const s = this.service;
    const tickets = [
      ...s.notes.map((t) => ({ t, status: "taken, not sent to chef" })),
      ...s.line.map((t) => ({ t, status: "cooking" })),
      ...s.ready.map((t) => ({ t, status: "ready to pick up" })),
      ...s.hands.map((t) => ({ t, status: "carried by the waiter" })),
    ];
    const state = {
      tables: this.booths.map((b, i) => {
        const found = tickets.find(({ t }) => t.table === i);
        const phase = b.phase();
        return {
          table: i + 1,
          ...s.occupants.get(i),
          customer: s.occupants.has(i) ? this.people[i]?.name : undefined,
          order: found ? names[found.t.food] : null,
          status: found
            ? found.status
            : {
                empty: "empty",
                deciding: "reading the menu",
                ready: "ready to order",
                waiting: "waiting to order",
                eating: "eating",
                dirty: "left, plates and tip to clear",
              }[phase],
        };
      }),
      carrying: [
        ...s.hands.map((t) => names[t.food] + " for table " + (t.table + 1)),
        ...Array<string>(s.plates).fill("dirty plates"),
      ],
      freeHands: s.free,
      escort: s.escort && {
        id: s.escort.id,
        looks: s.escort.looks,
        table: s.escort.target + 1,
        locked: s.escort.locked,
      },
      line: s.lineup().map((guest, k) => ({ place: k + 1, ...guest })),
    };
    const json = JSON.stringify({ type: "state", state });
    if (json !== this.lastState && this.socket?.readyState === WebSocket.OPEN) {
      this.lastState = json;
      this.socket.send(json);
    }
  }
  private lastState = "";
  private redirect(guest: number, table: number) {
    const escort = this.service.escort;
    if (!escort || escort.locked || guest !== escort.id)
      return this.message("That guest is no longer walking");
    if (this.booths[table - 1]?.phase() !== "empty")
      return this.message("Choose an empty table");
    escort.target = table - 1;
    this.message("Heading to table " + table);
  }
  // Carry out Pipecat's actions one at a time, as Rizel becomes free.
  private run() {
    clearTimeout(this.pump);
    if (!this.queue.length) return;
    if (this.busy() || this.service.moving || this.speaking) {
      this.pump = window.setTimeout(() => this.run(), 150);
      return;
    }
    const next = this.queue[0];
    const i = next.table >= 1 && next.table <= 4 ? next.table - 1 : -1;
    // "Seat table one and take her order": hold the order until she's ready.
    const later = this.queue.findIndex(
      (a, k) => k > 0 && a.do !== "take_order" && a.do !== "seat",
    );
    if (
      next.do === "take_order" &&
      i >= 0 &&
      this.booths[i].phase() === "deciding"
    ) {
      if (later > 0) this.queue.unshift(...this.queue.splice(later, 1));
      this.pump = window.setTimeout(() => this.run(), 300);
      return;
    }
    const { do: action, table, guest } = this.queue.shift()!;
    if (action === "seat") {
      // Seat the guest they described, or the front of the line.
      const free = this.service.first("empty");
      const target = i >= 0 ? i : free;
      const place = guest
        ? this.service.lineup().findIndex((g) => g.id === guest)
        : 0;
      if (place < 0) this.message("That guest is no longer in line");
      else if (!this.service.queue())
        this.message("No one is waiting to be seated");
      else if (target < 0) this.message("No tables are free");
      else if (this.booths[target].phase() !== "empty")
        this.message("Table " + (target + 1) + " is taken");
      else this.tap(target, false, false, place);
    } else if (
      action === "drop_dishes" ||
      (action === "clear" &&
        i < 0 &&
        this.service.first("dirty") < 0 &&
        this.service.plates)
    ) {
      this.focus(-1);
      this.service.drop();
    } else if (action === "send_to_chef" || action === "pick_up") {
      this.focus(-1);
      this.service.kitchen(action === "pick_up" ? "pickup" : "send");
    } else {
      const target =
        i >= 0
          ? i
          : action === "clear"
            ? this.service.first("dirty")
            : action === "take_order" && this.service.first("ready") >= 0
              ? this.service.first("ready")
              : (this.service.hands[0]?.table ?? this.selected);
      if (guest && this.service.occupants.get(target)?.id !== guest)
        this.message("That guest isn’t at this table");
      else if (target < 0)
        this.message(
          action === "clear" ? "No tables need clearing" : "Say a table number",
        );
      else if (action === "repeat" && this.booths[target].phase() !== "waiting")
        this.message("No order to repeat");
      else this.tap(target, action === "serve", action === "repeat");
    }
    this.report();
    this.pump = window.setTimeout(() => this.run(), 150);
  }
  stop(message = "") {
    clearTimeout(this.timer);
    clearTimeout(this.pump);
    clearInterval(this.reporter);
    this.queue = [];
    this.managed = false;
    this.lastState = "";
    this.socket?.close();
    this.socket = undefined;
    this.pending = [];
    void this.context?.close();
    this.context = undefined;
    this.speaking = this.ready = false;
    this.releaseMic();
    this.message(message);
  }
  private async start(input: "space" | "click") {
    this.input = input;
    const request = ++this.request;
    micLabel.textContent = "Cancel";
    mic.setAttribute("aria-busy", "true");
    this.message("Allow microphone access");
    try {
      const ctx = (this.context ??= new AudioContext({ sampleRate: rate }));
      await ctx.resume();
      if (request !== this.request) return;
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          channelCount: 1,
        },
      });
      if (request !== this.request) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.stream = stream;
      stream.getAudioTracks()[0].onended = () => {
        if (request === this.request) this.stop("Microphone disconnected");
      };
      if (!this.socket) await ctx.audioWorklet.addModule("/microphone.js");
      if (request !== this.request) return;
      const capture = new AudioWorkletNode(ctx, "microphone");
      ctx
        .createMediaStreamSource(stream)
        .connect(capture)
        .connect(ctx.destination);
      this.capture = capture;
      capture.port.onmessage = ({ data }) => {
        if (capture === this.capture && !this.speaking) this.sendAudio(data);
      };
      micLabel.textContent = "Mic on";
      mic.removeAttribute("aria-busy");
      mic.setAttribute("aria-pressed", "true");
      this.message(
        this.ready ? "Say “Seat table one” or tap a table" : "Connecting…",
      );
      if (this.socket) {
        this.service.refresh();
        return;
      }
      const socket = (this.socket = voiceSocket(String(index), 8765));
      socket.binaryType = "arraybuffer";
      this.timer = window.setTimeout(
        () => this.stop("Voice connection timed out"),
        // A sleeping Sprite can take a while to wake.
        30000,
      );
      socket.onclose = () => {
        if (socket === this.socket)
          this.stop("Voice unavailable · Check the server");
      };
      socket.onmessage = ({ data }) => {
        if (socket !== this.socket) return;
        if (data instanceof ArrayBuffer) {
          const pcm = new Int16Array(data);
          const buffer = ctx.createBuffer(1, pcm.length, rate);
          buffer
            .getChannelData(0)
            .set(Float32Array.from(pcm, (x) => x / 32768));
          const source = ctx.createBufferSource();
          source.buffer = buffer;
          source.connect(ctx.destination);
          this.until = Math.max(ctx.currentTime + 0.025, this.until);
          source.start(this.until);
          this.until += buffer.duration;
          return;
        }
        const { type, text } = JSON.parse(data);
        if (type === "ready") {
          clearTimeout(this.timer);
          this.ready = true;
          this.managed = !!JSON.parse(data).managed;
          if (this.managed) {
            if (this.turns.length)
              socket.send(
                JSON.stringify({ type: "resume", turns: this.turns }),
              );
            this.report();
            this.reporter = window.setInterval(() => this.report(), 700);
          }
          for (const chunk of this.pending) this.sendAudio(chunk);
          this.pending = [];
          this.message(this.input ? "Say “Seat table one” or tap a table" : "");
          this.service.refresh();
        } else if (type === "done") {
          clearTimeout(this.timer);
          this.timer = window.setTimeout(
            () => {
              this.speaking = false;
              if (this.selected >= 0) this.message("Say “Send to chef”");
            },
            Math.max(0, this.until - ctx.currentTime) * 1000 + 200,
          );
        } else if (type === "customers") {
          this.people = JSON.parse(data).customers;
        } else if (type === "actions") {
          const { actions, reply, turn } = JSON.parse(data);
          if (turn) {
            this.turns.push(turn);
            if (this.turns.length > 6) this.turns.shift();
          }
          if (!actions.length) this.message(reply || "Say a table number");
          for (const action of actions) {
            if (action.do === "redirect")
              this.redirect(action.guest, action.table);
            else this.queue.push(action);
          }
          this.report();
          this.run();
        } else if (type === "thinking") {
          if (!this.speaking) this.message(this.lastHeard + " …");
        } else if (!this.speaking) {
          if (type === "partial") this.message(text);
          if (type === "final") {
            this.lastHeard = text;
            if (this.managed) this.message(text);
            else this.command(text);
          }
        }
      };
    } catch {
      if (request === this.request) this.stop("Check microphone permission");
    }
  }
  depart(index: number) {
    this.service.depart(index);
    if (this.selected === index) this.focus(-1);
  }
  tap(index: number, serveOnly = false, replay = false, guest = 0) {
    if (this.busy() || this.service.moving || this.speaking) return;
    this.focus(-1);
    this.service.table(
      index,
      (index) => {
        if (this.managed) this.report();
        const food = this.booths[index].food();
        const who = this.people[index];
        this.message(
          "Table " +
            (index + 1) +
            (who ? " · " + who.name + ", " + who.personality : "") +
            " · " +
            names[food],
        );
        if (!this.active || this.speaking) return;
        this.focus(index);
        if (!replay) return;
        this.speaking = true;
        this.until = 0;
        this.socket?.send(
          this.managed
            ? JSON.stringify({ type: "order", id: offset + food, table: index })
            : String(offset + food),
        );
        this.timer = window.setTimeout(
          () => this.stop("Speech timed out"),
          12000,
        );
      },
      serveOnly,
      replay,
      guest,
    );
  }
  private command(text: string) {
    if (this.busy() || this.service.moving) return;
    const words = normalize(text);
    if (/\b(cancel|never mind|stop|don t)\b/.test(words)) {
      this.focus(-1);
      return this.message("Say a table number");
    }
    const table = words.match(
      /\btable\s*(?:number\s*)?(one|won|two|to|too|three|four|for|[1-4])\b/,
    );
    // "Clean up the table" names no number: the first dirty table is meant.
    const tidying = /\b(clear|clean|bus|wipe|tidy|plates?|dish(?:es)?)\b/.test(
      words,
    );
    if (/\btable\b/.test(words) && !table && !tidying)
      return this.message("Choose a table from 1 to 4");
    const food = foods.findIndex((re) => re.test(words));
    // "Pick up the plates" means busing, not the chef's counter.
    const plates = /\b(plates?|dish(?:es)?|mess)\b/.test(words);
    const pickup = !plates && /\b(pick *up|collect|grab)\b/.test(words);
    const send = /\b(chef|kitchen|send|cook(?! +up))\b/.test(words);
    const serve = /\b(serve|deliver|bring|give)\b/.test(words);
    // "Drop the dishes", "wash the plates": empty the plate hands at the tub.
    if (/\b(wash|tub|sink|drop)\b/.test(words) && !serve) {
      this.focus(-1);
      return this.service.drop();
    }
    const replay = /\b(repeat|again|say that|what did)\b/.test(words);
    const seat = /\b(seat|sit|seated|host)\b/.test(words);
    const clear = plates || /\b(clear|clean|bus|wipe|tidy)\b/.test(words);
    if (pickup || send) {
      const tickets = pickup
        ? this.service.ready.slice(0, 1)
        : this.service.notes;
      if (
        (table || food >= 0) &&
        !tickets.some(
          (t) =>
            (!table || t.table === numbers[table[1]]) &&
            (food < 0 || food === t.food),
        )
      )
        return this.message("Check the kitchen ticket");
      this.focus(-1);
      return this.service.kitchen(pickup ? "pickup" : "send");
    }
    const open = this.service.first("empty");
    if (seat && !table && open < 0) return this.message("No tables are free");
    if (clear && !table && this.service.first("dirty") < 0)
      return this.message("No tables need clearing");
    const i = table
      ? numbers[table[1]]
      : seat
        ? open
        : clear
          ? this.service.first("dirty")
          : (this.service.hands[0]?.table ?? this.selected);
    if (i < 0 || (!serve && !table && !replay && !seat && !clear && food < 0))
      return this.message("Say a table number");
    if (
      food >= 0 &&
      this.booths[i].phase() === "waiting" &&
      this.booths[i].food() !== food
    )
      return this.message("That order doesn’t match table " + (i + 1));
    this.tap(i, serve, replay);
  }
}
