import { names } from "./levels";
import "./service.css";

export type Booth = {
  food: () => number;
  select: (on: boolean) => void;
  reveal: (show: boolean) => void;
  serve: () => void;
};
type Ticket = { table: number; food: number; remaining: number };
type Move = (table: number, done: () => void) => void;
const describe = (t: Ticket) => names[t.food] + " · Table " + (t.table + 1);

export class Service {
  booths: Booth[] = [];
  notes: Ticket[] = [];
  line: Ticket[] = [];
  ready: Ticket[] = [];
  carried?: Ticket;
  moving = false;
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
    private display: (counter?: number, tray?: number) => void,
  ) {
    this.button.onclick = () => this.kitchen();
    this.render();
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
    const held = this.carried;
    const notes = this.notes;
    const action = held
      ? "Serve"
      : notes.length
        ? "Send to chef"
        : next
          ? "Pick up"
          : cooking
            ? "Cooking"
            : this.canSeat()
              ? "Seat a guest"
              : "Take an order";
    const detail = held
      ? describe(held)
      : notes.length
        ? "Table" +
          (notes.length > 1 ? "s " : " ") +
          notes.map((t) => t.table + 1).join(", ")
        : next
          ? describe(next)
          : cooking
            ? describe(cooking) + " · " + Math.ceil(cooking.remaining) + "s"
            : this.canSeat()
              ? this.listening()
                ? "Say “Seat table " + this.freeTable() + "”"
                : "Tap an empty table"
              : this.listening()
                ? "Say a table number"
                : "Tap a table";
    // Announce a waiting guest once, when seating becomes possible.
    const seatable = !held && !notes.length && !next && this.canSeat();
    if (seatable && !this.couldSeat && this.listening())
      this.message(
        "A guest is waiting · Say “Seat table " + this.freeTable() + "”",
      );
    this.couldSeat = seatable;
    b.dataset.action = action;
    b.disabled = this.moving;
    b.innerHTML = "<b>" + action + "</b><span>" + detail + "</span>";
    this.display(next?.food, held?.food);
  }
  private freeTable() {
    return this.booths.findIndex((b) => b.food() === -2) + 1;
  }
  private canSeat() {
    return this.queue() > 0 && this.booths.some((b) => b.food() === -2);
  }
  returned() {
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
    if (this.carried?.table === i) this.carried = undefined;
    this.render();
    this.message("Table " + (i + 1) + " left early");
  }
  private go(i: number, done: () => void) {
    this.moving = true;
    this.button.disabled = true;
    this.message("");
    this.move(i, () => {
      this.moving = false;
      done();
      this.render();
    });
  }
  kitchen(intent: "send" | "pickup" | "auto" = "auto") {
    if (this.moving) return;
    if (this.carried)
      return this.message("Serve table " + (this.carried.table + 1) + " first");
    if (intent !== "pickup" && this.notes.length) {
      this.go(-1, () => {
        this.line.push(...this.notes);
        this.notes = [];
      });
    } else if (intent !== "send" && this.ready.length) {
      const next = this.ready[0];
      this.go(-1, () => {
        if (this.ready[0] === next) this.carried = this.ready.shift();
      });
    } else
      this.message(
        this.line.length
          ? "Chef is cooking · Take another order"
          : this.notes.length
            ? "Send the order to the chef"
            : "Tap an empty table to seat a guest",
      );
  }
  table(
    i: number,
    speak: (table: number) => void,
    serveOnly = false,
    replay = false,
    guest = 0,
  ) {
    if (this.moving) return;
    const booth = this.booths[i];
    const food = booth.food();
    if (food === -2) {
      if (this.carried)
        return this.message(
          "That dish is for table " + (this.carried.table + 1),
        );
      if (serveOnly)
        return this.message("Pick up the dish from the chef before serving");
      if (!this.queue()) return this.message("No one is waiting to be seated");
      // Seating takes the new guest's order at the table in the same trip.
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
          const order = this.booths[i].food();
          if (order >= 0) {
            this.notes.push({ table: i, food: order, remaining: 3 });
            this.booths[i].reveal(true);
            speak(i);
          }
          this.render();
        },
        guest,
      );
      return;
    }
    if (food < 0) return this.message("Table " + (i + 1) + " is eating");
    if (this.carried) {
      if (this.carried.table !== i)
        return this.message(
          "That dish is for table " + (this.carried.table + 1),
        );
      this.carried = undefined;
      this.message("");
      this.moving = true;
      booth.serve();
      this.render();
      return;
    }
    if (serveOnly)
      return this.message("Pick up the dish from the chef before serving");
    const ticket = [...this.notes, ...this.line, ...this.ready].find(
      (t) => t.table === i,
    );
    if (ticket) {
      if (replay) return speak(i);
      return this.message(
        describe(ticket) +
          (this.notes.includes(ticket)
            ? " · Send to chef"
            : this.ready.includes(ticket)
              ? " · Ready"
              : " · Cooking"),
      );
    }
    this.go(i, () => {
      if (booth.food() !== food) return;
      this.notes.push({ table: i, food, remaining: 3 });
      booth.reveal(true);
      speak(i);
    });
  }
}
