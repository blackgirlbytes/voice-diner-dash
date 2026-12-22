import { names } from "./levels";
import "./service.css";

// A table's part in the visit: seated guests read the menu, raise a hand when
// they're ready to order, wait for food, eat, then leave plates to bus.
export type Phase =
  "empty" | "deciding" | "ready" | "waiting" | "eating" | "dirty";
export type Booth = {
  phase: () => Phase;
  food: () => number;
  select: (on: boolean) => void;
  reveal: (show: boolean) => void;
  // Each takes a callback for the moment Rizel reaches the table.
  serve: (arrived: () => void) => void;
  bus: (arrived: () => void) => void;
};
export type Ticket = { table: number; food: number; remaining: number };
// Table 0-3, the kitchen pass (-1) or the dish tub (-2).
type Move = (table: number, done: () => void, pause: number) => void;
export const KITCHEN = -1,
  TUB = -2;
// Rizel has two hands: each holds one dish or one table's dirty plates.
export const HANDS = 2;
// How long Rizel lingers at each stop before the next step.
const PAUSE = { order: 900, send: 450, pickup: 450, drop: 400 };
export const COOK_SECONDS = 5;
const describe = (t: Ticket) => names[t.food] + " · Table " + (t.table + 1);
const tables = (list: Ticket[]) =>
  "Table" +
  (list.length > 1 ? "s " : " ") +
  list.map((t) => t.table + 1).join(", ");

export class Service {
  booths: Booth[] = [];
  notes: Ticket[] = [];
  line: Ticket[] = [];
  ready: Ticket[] = [];
  // Dishes in Rizel's hands, and how many hands hold dirty plates.
  hands: Ticket[] = [];
  plates = 0;
  moving = false;
  // Save the destination until the errand commits. A restored shift can
  // replay the unfinished walk without charging for the same dish twice.
  pending?: number | "send" | "pickup" | "drop";
  // Guests waiting at the door, and how the scene leads one to a table.
  queue = () => 0;
  // True while the mic is on, so prompts name the words to say.
  listening = () => false;
  private couldSeat = false;
  seat: (table: number, done: () => void, guest: number) => void = (_, done) =>
    done();
  // How each guest in line looks, front first, so voice players can describe one.
  lineup = (): { id: number; looks: string; secondsLeft: number }[] => [];
  occupants = new Map<number, { id: number; looks: string }>();
  escort?: { id: number; looks: string; target: number; locked: boolean };
  private button = document.querySelector<HTMLButtonElement>("#kitchen")!;
  private caption = document.getElementById("caption")!;
  constructor(
    private move: Move,
    // The next dish on the counter, and what each hand holds: a dish or "plates".
    private display: (counter?: number, hands?: (number | "plates")[]) => void,
  ) {
    this.button.onclick = () => this.kitchen();
    this.render();
  }
  get free() {
    return HANDS - this.hands.length - this.plates;
  }
  private message(text: string) {
    this.caption.textContent = text;
  }
  refresh() {
    this.render();
  }
  private render() {
    const b = this.button;
    const next = this.ready[0];
    const cooking = this.line[0];
    const held = this.hands;
    const notes = this.notes;
    // The button does whatever a kitchen trip would do next.
    const pickup = next && this.free + this.plates > 0;
    const action = notes.length
      ? "Send to chef"
      : pickup
        ? "Pick up"
        : this.plates
          ? "Drop dishes"
          : held.length
            ? "Serve"
            : cooking
              ? "Cooking"
              : this.canSeat()
                ? "Seat a guest"
                : this.first("dirty") >= 0 && this.first("ready") < 0
                  ? "Clear a table"
                  : "Take an order";
    const detail = notes.length
      ? tables(notes)
      : pickup
        ? this.ready.length > 1 && this.free + this.plates > 1
          ? tables(this.ready.slice(0, 2))
          : describe(next)
        : this.plates
          ? this.plates > 1
            ? "Two sets of plates"
            : "Plates to the tub"
          : held.length
            ? held.length > 1
              ? tables(held)
              : describe(held[0])
            : cooking
              ? describe(cooking) + " · " + Math.ceil(cooking.remaining) + "s"
              : this.canSeat()
                ? this.listening()
                  ? "Say “Seat table " + this.freeTable() + "”"
                  : "Tap an empty table"
                : this.first("ready") >= 0
                  ? "Table " + (this.first("ready") + 1) + " is ready"
                  : this.first("dirty") >= 0
                    ? (this.listening() ? "Say “Clear table " : "Tap table ") +
                      (this.first("dirty") + 1) +
                      (this.listening() ? "”" : "")
                    : this.listening()
                      ? "Say a table number"
                      : "Waiting on guests";
    // Announce a waiting guest once, when seating becomes possible.
    const seatable = !held.length && !notes.length && !next && this.canSeat();
    if (seatable && !this.couldSeat && this.listening())
      this.message(
        "A guest is waiting · Say “Seat table " + this.freeTable() + "”",
      );
    this.couldSeat = seatable;
    b.dataset.action = action;
    b.disabled = this.moving;
    b.innerHTML = "<b>" + action + "</b><span>" + detail + "</span>";
    this.display(next?.food, [
      ...held.map((t) => t.food),
      ...Array<"plates">(this.plates).fill("plates"),
    ]);
  }
  first(phase: Phase) {
    return this.booths.findIndex((b) => b.phase() === phase);
  }
  private freeTable() {
    return this.first("empty") + 1;
  }
  private canSeat() {
    return this.queue() > 0 && this.first("empty") >= 0;
  }
  // A guest put down the menu and wants to order.
  raised(i: number) {
    if (!this.moving && !this.hands.length)
      this.message(
        "Table " +
          (i + 1) +
          " is ready to order" +
          (this.listening() ? " · Say “Table " + (i + 1) + "”" : ""),
      );
    this.render();
  }
  // Guests finished and left their plates behind.
  left(i: number) {
    this.occupants.delete(i);
    if (!this.moving)
      this.message(
        "Table " +
          (i + 1) +
          " left a tip · " +
          (this.listening()
            ? "Say “Clear table " + (i + 1) + "”"
            : "Bus their plates"),
      );
    this.render();
  }
  returned() {
    this.pending = undefined;
    this.moving = false;
    this.render();
  }
  tick(dt: number) {
    const t = this.line[0];
    if (!t) return;
    const previous = Math.ceil(t.remaining);
    t.remaining -= dt;
    if (t.remaining <= 0) {
      this.ready.push(this.line.shift()!);
      this.render();
    } else if (previous !== Math.ceil(t.remaining)) this.render();
  }
  depart(i: number) {
    this.notes = this.notes.filter((t) => t.table !== i);
    this.line = this.line.filter((t) => t.table !== i);
    this.ready = this.ready.filter((t) => t.table !== i);
    this.hands = this.hands.filter((t) => t.table !== i);
    this.render();
    this.message("Table " + (i + 1) + " left early");
  }
  private go(i: number, done: () => void, pause: number) {
    this.moving = true;
    this.button.disabled = true;
    this.message("");
    if (i >= 0) this.pending = i;
    this.move(
      i,
      () => {
        this.moving = false;
        done();
        if (!this.moving) this.pending = undefined;
        this.render();
      },
      pause,
    );
  }
  // Any trip to the kitchen stops at the tub first to drop plates.
  private viaTub(then?: () => void) {
    if (!this.plates) return then?.();
    this.go(
      TUB,
      () => {
        this.plates = 0;
        if (then) {
          this.moving = true;
          queueMicrotask(then);
        }
      },
      PAUSE.drop,
    );
  }
  drop() {
    if (this.moving) return;
    if (!this.plates) return this.message("No dishes to drop");
    this.pending = "drop";
    this.viaTub();
  }
  kitchen(intent: "send" | "pickup" | "auto" | "drop" = "auto") {
    if (this.moving) return;
    if (intent === "drop") return this.drop();
    const send = intent !== "pickup" && this.notes.length > 0;
    const pickup =
      !send &&
      intent !== "send" &&
      this.ready.length > 0 &&
      this.free + this.plates > 0;
    if (send || pickup) this.pending = send ? "send" : "pickup";
    if (send)
      this.viaTub(() =>
        this.go(
          KITCHEN,
          () => {
            this.line.push(...this.notes);
            this.notes = [];
          },
          PAUSE.send,
        ),
      );
    else if (pickup)
      this.viaTub(() =>
        this.go(
          KITCHEN,
          // Grab as many ready dishes as there are free hands.
          () => this.hands.push(...this.ready.splice(0, this.free)),
          PAUSE.pickup,
        ),
      );
    else if (intent === "auto" && this.plates) this.drop();
    else
      this.message(
        intent !== "send" && this.ready.length && this.hands.length
          ? "Hands full · Serve " + tables(this.hands) + " first"
          : this.hands.length
            ? "Serve " + tables(this.hands)
            : this.line.length
              ? "Chef is cooking · Take another order"
              : this.first("ready") >= 0
                ? "Table " + (this.first("ready") + 1) + " is ready to order"
                : "Tap an empty table to seat a guest",
      );
  }
  table(
    i: number,
    onOrder: (table: number) => void,
    serveOnly = false,
    replay = false,
    guest = 0,
  ) {
    if (this.moving) return;
    const booth = this.booths[i];
    const phase = booth.phase();
    const food = booth.food();
    const held = this.hands;
    const mine = held.find((t) => t.table === i);
    if (phase === "empty") {
      if (held.length)
        return this.message("That dish is for " + tables(held).toLowerCase());
      if (serveOnly)
        return this.message("Pick up the dish from the chef before serving");
      if (!this.queue()) return this.message("No one is waiting to be seated");
      // The guest sits down with a menu; the order comes once they're ready.
      this.moving = true;
      this.button.disabled = true;
      this.message("");
      const { id, looks } = this.lineup()[guest];
      const escort = (this.escort = { id, looks, target: i, locked: false });
      this.seat(
        i,
        () => {
          i = escort.target;
          this.escort = undefined;
          this.occupants.set(i, { id, looks });
          this.moving = false;
          this.message("Table " + (i + 1) + " is reading the menu");
          this.render();
        },
        guest,
      );
      return;
    }
    if (phase === "deciding")
      return this.message("Table " + (i + 1) + " is still deciding");
    if (phase === "eating")
      return this.message("Table " + (i + 1) + " is eating");
    if (phase === "dirty") {
      if (serveOnly)
        return this.message("Table " + (i + 1) + " needs clearing");
      if (!this.free)
        return this.message(
          "Hands full · " +
            (held.length ? "Serve " + tables(held) : "Drop the dishes") +
            " first",
        );
      // Rizel collects the plates and tip in one free hand.
      this.moving = true;
      this.button.disabled = true;
      this.message("");
      this.pending = i;
      booth.bus(() => {
        this.pending = undefined;
        this.plates++;
        this.render();
      });
      this.render();
      return;
    }
    if (mine && phase === "waiting") {
      this.message("");
      this.moving = true;
      this.pending = i;
      booth.serve(() => {
        this.pending = undefined;
        this.hands = this.hands.filter((t) => t !== mine);
        this.render();
      });
      this.render();
      return;
    }
    if (serveOnly)
      return this.message(
        held.length
          ? "That dish is for " + tables(held).toLowerCase()
          : "Pick up the dish from the chef before serving",
      );
    const ticket = [...this.notes, ...this.line, ...this.ready].find(
      (t) => t.table === i,
    );
    if (ticket) {
      if (replay) return onOrder(i);
      return this.message(
        describe(ticket) +
          (this.notes.includes(ticket)
            ? " · Send to chef"
            : this.ready.includes(ticket)
              ? " · Ready"
              : " · Cooking"),
      );
    }
    if (phase !== "ready") return;
    // Orders go on the notepad, so taking one never needs a free hand.
    this.go(
      i,
      () => {
        if (booth.phase() !== "ready" || booth.food() !== food) return;
        this.notes.push({ table: i, food, remaining: COOK_SECONDS });
        booth.reveal(true);
        onOrder(i);
      },
      PAUSE.order,
    );
  }
}
