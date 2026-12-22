import {
  type Guest,
  type Shift,
  type Table,
  savedShift,
  saveShift,
  record,
} from "./saves";
import { Service, TUB, type Phase } from "./service";
import { setupLevels, finish, goal, names, level } from "./levels";
import { setupMode } from "./mode";
import { Voice } from "./voice";
import { match } from "./match";
import { load as loadLook, server as waiter } from "./look";
import Phaser from "phaser";
import "./style.css";
import {
  flagStand,
  room,
  floorTile,
  sideWall,
  plant,
  person,
  booth,
  table,
  bubble,
  foods,
  g,
  svg,
  tray,
  radio,
  heart,
  door,
  doormat,
  hostStand,
  post,
  menuCard,
  dirtyPlate,
  tipCash,
  dishTub,
} from "./art";
const el = (id: string) => document.getElementById(id)!;
const dialog = document.querySelector("dialog")!;
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
class Diner extends Phaser.Scene {
  preload() {
    const add = (key: string, w: number, h: number, body: string) =>
      this.load.image(
        key,
        "data:image/svg+xml;base64," + btoa(svg(w, h, g(w / 2, h / 2, body))),
      );
    this.load.svg("flag", "/flags/" + level.flag + ".svg", {
      width: 376,
      height: 282,
    });
    add("flagStand", 214, 176, flagStand);
    add("room", 1440, 900, g(-720, -450, room));
    add("floor", 224, 138, g(-112, -69, floorTile));
    add("wall", 408, 320, g(-204, -160, sideWall));
    add("plant", 260, 320, plant);
    add("seat", 490, 240, booth);
    for (let i = 0; i < 4; i++) add("table" + i, 270, 170, table(i));
    add("tray", 120, 36, tray);
    add("server", 180, 280, waiter(loadLook()));
    for (let i = 1; i < 6; i++) add("person" + i, 180, 280, person(i));
    for (let i = 2; i < 6; i++) {
      for (const mood of ["impatient", "angry"] as const)
        add("person" + i + mood, 180, 280, person(i, mood));
      add("stand" + i, 180, 280, person(i, "happy", true));
      for (const mood of ["impatient", "angry"] as const)
        add("stand" + i + mood, 180, 280, person(i, mood, true));
    }
    add("door", 200, 270, door);
    add("doormat", 180, 40, doormat);
    add("hostStand", 150, 180, hostStand);
    add("post", 40, 110, post);
    add("menu", 80, 100, menuCard);
    add("dirty", 130, 70, dirtyPlate);
    add("tip", 80, 50, tipCash);
    add("tub", 150, 110, dishTub);
    foods.forEach((food, i) => {
      const kind = level.menu[i][1];
      const tall = ["shake", "juice", "skewer"].includes(kind);
      const icon = g(
        0,
        tall
          ? 0
          : ["triangle", "stack", "pocket", "fish", "wrap", "tart"].includes(
                kind,
              )
            ? -20
            : -11,
        food,
        tall ? 0.69 : 0.81,
      );

      add("order" + i, 160, 140, bubble + icon);
      add("right" + i, 160, 140, g(0, 0, bubble, -1, 1) + icon);
      add("food" + i, 124, 160, food);
    });
    add("heart", 50, 44, heart);
    add("radio", 180, 270, radio);
  }
  create() {
    const pic = (key: string, x: number, y: number, s = 1) =>
      this.add.image(x, y, key).setScale(s / 2);
    const label = (x: number, y: number, value: string, size = 28) =>
      this.add
        .text(x, y, value, {
          fontFamily: "Lilita One",
          fontSize: size,
          color: "#fff8cf",
          resolution: 2,
        })
        .setOrigin(0.5);
    const bob = (
      obj: Phaser.GameObjects.Image,
      dy: number,
      duration: number,
    ) => {
      if (!reduce)
        this.tweens.add({
          targets: obj,
          y: obj.y + dy,
          duration,
          yoyo: true,
          repeat: -1,
          ease: "Sine.inOut",
        });
    };
    const floor = this.add
      .tileSprite(0, 304, 1440, 900, "floor")
      .setOrigin(0)
      .setTileScale(0.5)
      .setDepth(-2);
    const walls: Phaser.GameObjects.Image[] = [];
    pic("room", 720, 450);
    // A single layer of paper grain over the ink and paint.
    const paper = this.textures.exists("paper")
      ? this.textures.get("paper")
      : this.textures.createCanvas("paper", 256, 256)!;
    if (paper instanceof Phaser.Textures.CanvasTexture) {
      const ctx = paper.getContext(),
        image = ctx.createImageData(256, 256);
      for (let i = 0; i < image.data.length; i += 4) {
        const value = Math.random() < 0.5 ? 255 : 0;
        image.data.set([value, value, value, Math.random() * 16], i);
      }
      ctx.putImageData(image, 0, 0);
      paper.refresh();
    }
    const grain = this.add
      .tileSprite(720, 0, 1, 1, "paper")
      .setOrigin(0.5, 0)
      .setDepth(20);

    // Stand on the right windowsill, just inside the potted plant.
    pic("flagStand", 1200, 192);
    this.add.image(1252, 165, "flag").setDisplaySize(94, 70.5);
    const plants = [-1, 1].map((side) => ({
      side,
      back: pic(side === 1 ? "plant" : "radio", 0, 321, side < 0 ? 0.72 : 0.8),
      front: pic("plant", 0, 848, 1.23).setVisible(side === 1),
    }));
    // The view spans the entrance on the left through the dining room.
    const viewLeft = -320,
      viewWidth = 1760,
      viewCenter = viewLeft + viewWidth / 2;
    const overlay = document.querySelector("main")!.style;
    const layout = () => {
      const { width, height } = this.scale.gameSize;
      const zoom = Math.min(width / viewWidth, height / 900);
      if (!zoom) return;
      const half = width / (2 * zoom),
        bottom = height / zoom;
      this.cameras.main
        .setSize(width, height)
        .setZoom(zoom)
        .centerOn(viewCenter, bottom / 2);
      // The entrance shifts the camera left of the counter's world center.
      overlay.setProperty(
        "--counter-x",
        `${width / 2 + (720 - viewCenter) * zoom}px`,
      );
      overlay.setProperty("--room-unit", `${14.4 * zoom}px`);
      grain.setX(viewCenter).setSize(2 * half, Math.ceil(bottom));
      const left = Math.floor((viewCenter - half) / 224) * 224;
      floor
        .setPosition(left, 304)
        .setSize(
          Math.ceil((viewCenter + half - left) / 224 + 1) * 224,
          Math.ceil(bottom),
        );
      // Back wall pieces beyond the room on both sides.
      const reach = Math.max(
        720 - (viewCenter - half),
        viewCenter + half - 720,
      );
      // Each pair of pieces reaches 204 further out than the last.
      while (720 + (walls.length / 2) * 204 < reach) {
        const offset = 924 + (walls.length / 2) * 204;
        for (const side of [-1, 1])
          walls.push(pic("wall", 720 + side * offset, 160).setDepth(-1));
      }
      for (const { side, back, front } of plants) {
        back.x = side < 0 ? 34 : viewCenter + half - 52;
        front.setPosition(viewCenter + side * (half - 24), bottom - 52);
      }
    };
    layout();
    this.scale.on("resize", layout);
    this.events.once("shutdown", () => this.scale.off("resize", layout));
    const chef = pic("person1", 720, 188, 0.69);
    chef.setCrop(0, 0, 360, 335);
    bob(chef, -2, 1050);
    const player = this.add.container(720, 559).setDepth(8);
    const server = pic("server", 0, 0, 1.12);
    // Two hands: the tray on the right, a plate held in the left.
    const leftTray = pic("tray", -74, 44, 0.7).setVisible(false);
    const hands = [
      pic("food0", 87, 4, 0.69).setVisible(false),
      pic("food0", -74, 18, 0.58).setVisible(false),
    ];
    player.add([
      this.add.ellipse(0, 130, 143, 32, 0x612735, 0.25),
      leftTray,
      hands[1],
      server,
      pic("tray", 87, 36, 0.95),
      hands[0],
    ]);
    bob(server, -3, 840);
    let busy = false,
      score = 0,
      seconds = 180,
      started = false;
    let walkouts = 0;
    const counter = pic("food0", 950, 189, 0.7).setVisible(false);
    const tubSpot: [number, number] = [520, 457];
    const service = new Service(
      (i, done, pause) => {
        started = true;
        const side = i % 2 ? 1 : -1;
        const [tx, ty] =
          i === TUB
            ? tubSpot
            : i < 0
              ? [720, 457]
              : [720 + side * 85, i < 2 ? 462 : 684];
        walk(tx, ty, () => linger(pause, done));
      },
      (ready, held = []) => {
        counter.setVisible(ready !== undefined);
        if (ready !== undefined) counter.setTexture("food" + ready);
        hands.forEach((hand, k) => {
          const item = held[k];
          hand.setVisible(item !== undefined);
          if (item !== undefined)
            hand.setTexture(item === "plates" ? "dirty" : "food" + item);
        });
        leftTray.setVisible(held.length > 1);
      },
    );
    this.time.addEvent({
      delay: 100,
      loop: true,
      callback: () => {
        service.tick(0.1);
        if (!reduce)
          chef.angle = service.line.length
            ? Math.sin(this.time.now * 0.014) * 5
            : 0;
      },
    });
    const voice = new Voice(() => busy, service);
    this.events.once("shutdown", () => voice.destroy());
    const clock = () => {
      el("time").innerText =
        Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
      el("time").parentElement!.classList.toggle("hurry", seconds <= 30);
    };
    clock();
    el("money").innerText = "$0";
    el("fill").style.width = "0";
    this.time.addEvent({
      delay: 1000,
      loop: true,
      callback: () => {
        if (!started || match) return;
        seconds--;
        clock();
        if (!seconds) {
          endShift();
        }
      },
    });
    // In a match the server keeps the clock, and both players get the same guests.
    let dice = new Phaser.Math.RandomDataGenerator([crypto.randomUUID()]);
    if (match)
      this.time.addEvent({
        delay: 200,
        loop: true,
        callback: () => {
          seconds = match!.seconds;
          clock();
          match!.report(score, walkouts, snapshot());
          match!.share(this.game.canvas);
        },
      });
    // A beat at each stop: writing the order, handing over a ticket, lifting plates.
    const linger = (ms: number, done: () => void) =>
      reduce || !ms ? done() : this.time.delayedCall(ms, done);
    const walk = (x: number, y: number, done: () => void) => {
      if (Math.abs(x - player.x) > 1) player.setScale(x < player.x ? -1 : 1, 1);
      this.tweens.add({
        targets: player,
        x,
        y,
        duration: reduce
          ? 0
          : Phaser.Math.Distance.Between(player.x, player.y, x, y) * 1.85,
        ease: "Sine.inOut",
        onComplete: done,
      });
    };
    // Patience counts down from 75 seconds while the mic is on. Matches give
    // everyone that long, so voice and touch players compete evenly.
    const patience = (base: number) => (voice.active || match ? 75 : base);
    const drawMeter = (
      bar: Phaser.GameObjects.Graphics,
      count: Phaser.GameObjects.Text,
      waited: number,
      limit: number,
    ) => {
      const remaining = Math.max(0, limit - waited);
      const fraction = remaining / limit;
      const mood =
        fraction > 0.5 ? "happy" : fraction > 0.25 ? "impatient" : "angry";
      const color = { happy: 0x48c988, impatient: 0xffb52d, angry: 0xf04540 }[
        mood
      ];
      const width = 78 * fraction;
      bar
        .clear()
        .fillStyle(0x492630)
        .fillRoundedRect(-60, -16, 128, 32, 10)
        .fillStyle(0xfff3ca)
        .fillRoundedRect(-57, -13, 122, 26, 8)
        .fillStyle(0x68383a)
        .fillRoundedRect(-50, -6, 84, 12, 5)
        .fillStyle(color)
        .fillRoundedRect(-47, -4, width, 8, Math.min(width / 2, 4));
      count.setText(String(remaining));
      return mood;
    };

    // The entrance: a front door, rope posts and a host stand at the front of the line.
    const doorX = -150;
    pic("door", doorX, 188);
    pic("doormat", doorX, 344).setDepth(0.5);
    const lineX = (k: number) => -146 - (k % 2) * 16;
    const lineY = (k: number) => 856 - k * 128;
    const greet: [number, number] = [40, 862];
    const aisle: [number, number] = [108, 615];
    const rope = this.add.graphics().setDepth(1.05);
    const posts = [520, 650, 780];
    rope.lineStyle(7, 0x9c2238);
    posts.slice(1).forEach((y, k) => {
      const curve = new Phaser.Curves.QuadraticBezier(
        new Phaser.Math.Vector2(-62, posts[k] - 38),
        new Phaser.Math.Vector2(-62, (posts[k] + y) / 2 - 10),
        new Phaser.Math.Vector2(-62, y - 38),
      );
      curve.draw(rope);
    });
    posts.forEach((y) => pic("post", -62, y).setDepth(1 + y / 10000));
    pic("hostStand", -14, 918).setDepth(1 + 918 / 10000);
    label(-14, 846, "Please wait\nto be seated", 17)
      .setColor("#492630")
      .setAlign("center")
      .setLineSpacing(-4)
      .setBackgroundColor("#fff4d3")
      .setPadding(10, 6)
      .setDepth(1.2);

    // Bused dishes go in the wash tub at the end of the counter.
    pic("tub", 470, 318, 0.9).setDepth(1 + 318 / 10000);
    label(470, 362, "Dishes", 17)
      .setColor("#492630")
      .setBackgroundColor("#fff4d3")
      .setPadding(8, 3)
      .setDepth(1.04);

    type Waiting = {
      id: number;
      img: Phaser.GameObjects.Image;
      character: string;
      waited: number;
      meter: Phaser.GameObjects.Container;
      bar: Phaser.GameObjects.Graphics;
      count: Phaser.GameObjects.Text;
    };
    let nextGuest = 1;
    const queue: Waiting[] = [];
    let arrivals = 0,
      sinceArrival = 0,
      dishes = 0;
    let leading: Phaser.GameObjects.Image | undefined;
    service.queue = () => queue.length;
    service.listening = () => voice.active;
    // What each guest looks like, matching the 2D and 3D characters.
    const looks: Record<string, string> = {
      "2": "kid with red hair, round glasses and a teal shirt",
      "3": "curly black hair and a yellow shirt",
      "4": "dark hair with a pink clip and a purple shirt",
      "5": "green cap and a blue shirt",
    };
    service.lineup = () =>
      queue.map((g) => ({
        id: g.id,
        looks: looks[g.character],
        secondsLeft: Math.ceil(patience(35) - g.waited),
      }));
    const meterAt = (k: number): [number, number] => [
      lineX(k) - 84,
      lineY(k) - 52,
    ];
    const stepTo = (
      img: Phaser.GameObjects.Image,
      x: number,
      y: number,
      done?: () => void,
    ) =>
      this.tweens.add({
        targets: img,
        x,
        y,
        duration: reduce
          ? 0
          : Phaser.Math.Distance.Between(img.x, img.y, x, y) * 2.2,
        ease: "Sine.inOut",
        onUpdate: () => img.setDepth(1 + img.y / 10000),
        onComplete: done,
      });
    const shuffle = () =>
      queue.forEach((g, k) => {
        stepTo(g.img, lineX(k), lineY(k));
        const [mx, my] = meterAt(k);
        this.tweens.add({
          targets: g.meter,
          x: mx,
          y: my,
          duration: reduce ? 0 : 500,
        });
      });
    const drawLine = () =>
      queue.forEach((g) => {
        const mood = drawMeter(g.bar, g.count, g.waited, patience(35));
        g.img.setTexture(
          "stand" + g.character + (mood === "happy" ? "" : mood),
        );
      });
    // A soft two-note bell when someone walks in, so voice players hear it.
    let bell: AudioContext | undefined;
    const ding = () => {
      if (!voice.active || localStorage.getItem("bite-blitz-bell") === "off")
        return;
      bell ??= new AudioContext();
      [880, 660].forEach((hz, k) => {
        const tone = bell!.createOscillator(),
          gain = bell!.createGain(),
          at = bell!.currentTime + k * 0.22;
        tone.frequency.value = hz;
        gain.gain.setValueAtTime(0.08, at);
        gain.gain.exponentialRampToValueAtTime(0.001, at + 0.6);
        tone.connect(gain).connect(bell!.destination);
        tone.start(at);
        tone.stop(at + 0.6);
      });
    };
    const arrive = (already = false, saved?: Guest) => {
      if (!saved && queue.length >= 4) return;
      const character = saved?.character ?? String(2 + (arrivals++ % 4));
      const k = queue.length;
      const img = pic("stand" + character, doorX, 300, 0.84)
        .setAlpha(reduce || already ? 1 : 0)
        .setDepth(1.03);
      if (already)
        img.setPosition(lineX(k), lineY(k)).setDepth(1 + lineY(k) / 10000);
      else {
        this.tweens.add({ targets: img, alpha: 1, duration: reduce ? 0 : 300 });
        stepTo(img, lineX(k), lineY(k));
      }
      const bar = this.add.graphics();
      const count = label(47, 0, "", 20).setColor("#492630");
      const [mx, my] = meterAt(k);
      const meter = this.add
        .container(mx, my, [bar, count])
        .setScale(0.66)
        .setDepth(2);
      queue.push({
        id: saved?.id ?? nextGuest++,
        img,
        character,
        waited: saved?.waited ?? 0,
        meter,
        bar,
        count,
      });
      drawLine();
      if (!already) ding();
      service.refresh();
    };

    this.time.addEvent({
      delay: 1000,
      loop: true,
      callback: () => {
        if (!started || !seconds) return;
        if (++sinceArrival >= 11) {
          sinceArrival = 0;
          arrive();
        }
        for (const g of [...queue]) {
          if (++g.waited < patience(35)) continue;
          // Out of patience: back out the front door.
          walkouts++;
          queue.splice(queue.indexOf(g), 1);
          g.meter.destroy();
          const notice = label(g.img.x, g.img.y - 140, "Left", 26)
            .setStroke("#73303a", 6)
            .setDepth(3);
          g.img.setTexture("stand" + g.character + "angry");
          stepTo(g.img, doorX, 300, () =>
            this.tweens.add({
              targets: g.img,
              alpha: 0,
              duration: reduce ? 0 : 250,
              onComplete: () => g.img.destroy(),
            }),
          );
          this.time.delayedCall(2000, () => notice.destroy());
          shuffle();
          service.refresh();
        }
        drawLine();
      },
    });
    // The guest being shown to a table walks just behind Rizel.
    this.events.on("update", (_: number, dt: number) => {
      if (!leading) return;
      const tx = player.x - player.scaleX * 70,
        ty = player.y + 6;
      const t = Math.min(1, dt / 90);
      leading.setPosition(
        leading.x + (tx - leading.x) * t,
        leading.y + (ty - leading.y) * t,
      );
    });
    const route = (points: [number, number][], done: () => void) => {
      const [next, ...rest] = points;
      if (!next) return done();
      walk(next[0], next[1], () => route(rest, done));
    };

    let escort: Guest | undefined;
    const seats: {
      read: () => Table;
      restore: (t: Table) => void;
      sit: (character: string) => void;
      table: Phaser.GameObjects.Image;
      spot: [number, number];
    }[] = [];
    service.seat = (i, done, guest) => {
      started = true;
      const g = queue.splice(guest, 1)[0];
      escort = { id: g.id, character: g.character, waited: g.waited };
      g.meter.destroy();
      // Rizel greets the guest at the host stand, then leads them to the table.
      const start: [number, number][] =
        Math.abs(player.y - aisle[1]) > 20 ? [[player.x, aisle[1]]] : [];
      route([...start, aisle, greet], () => {
        this.tweens.killTweensOf(g.img);
        g.img.setDepth(7);
        leading = g.img;
        shuffle();
        const approach = () => {
          i = service.escort!.target;
          const side = i % 2 ? 1 : -1;
          const tableSpot: [number, number] = [
            720 + side * 85,
            i < 2 ? 462 : 684,
          ];
          route([aisle, [tableSpot[0], aisle[1]], tableSpot], () => {
            if (i !== service.escort!.target) return approach();
            service.escort!.locked = true;
            leading = undefined;
            player.setScale(side, 1);
            const [sx, sy] = seats[i].spot;
            g.img
              .setDepth(0)
              .setBelow(seats[i].table)
              .setFlipX(side > 0);
            this.tweens.add({
              targets: g.img,
              x: sx,
              y: sy,
              duration: reduce
                ? 0
                : Phaser.Math.Distance.Between(g.img.x, g.img.y, sx, sy) * 1.8,
              ease: "Sine.inOut",
              onComplete: () => {
                g.img.destroy();
                seats[i].sit("person" + g.character);
                escort = undefined;
                done();
              },
            });
          });
        };
        approach();
      });
    };

    // How long guests spend on each part of the visit, in seconds.
    const DECIDE = [4, 7],
      EAT = 8;
    const TIPS = { happy: 10, impatient: 5, angry: 0 };
    for (let i = 0; i < 4; i++) {
      const side = i % 2 ? 1 : -1,
        x = 720 + side * 407,
        y = i < 2 ? 483 : 747;
      pic("seat", x, y);
      let character = "person2";
      const guest = pic(character, x + side * 151, y - 48, 0.89).setVisible(
        false,
      );
      guest.setFlipX(side > 0);
      bob(guest, -3, 770 + i * 104);
      const tableImage = pic("table" + i, x, y);
      label(x, y + 51, String(i + 1), 24);
      let order = i;
      let phase: Phase = "empty";
      let tip = 0;
      let visitId = 0;
      const bubbleKey = side === 1 ? "right" : "order";
      // The open menu sits in front of the guest while they decide.
      const menu = pic("menu", guest.x - side * 46, guest.y + 8, 0.62)
        .setAngle(side * -12)
        .setVisible(false);
      const ask = pic(bubbleKey + order, x, y - 114, 0.74).setVisible(false);
      const tag = label(x, y - 122, "Order?", 24)
        .setStroke("#492630", 6)
        .setVisible(false);
      const readyBadge = label(x, y - 172, "Ready!", 25)
        .setStroke("#492630", 6)
        .setColor("#ffdf54")
        .setVisible(false);
      ask.setAngle([2, -2, -3, 1][i]);
      const plate = pic("food" + order, x + side * 57, y, 0.66).setVisible(
        false,
      );
      const cash = pic("tip", x - side * 44, y + 2, 0.7).setVisible(false);
      const hit = this.add
        .zone(x, y - 32, 440, 240)
        .setInteractive({ useHandCursor: true });
      hit
        .on("pointerover", () => ask.setScale(0.41))
        .on("pointerout", () => ask.setScale(0.37));
      const halo = this.add
        .ellipse(x, y + 3, 278, 130)
        .setStrokeStyle(7, 0xffed56)
        .setVisible(false);
      const base = [40, 46, 34, 52][i];
      let waited = 0;
      let delivering = false;
      let mood = "happy";
      let wave: Phaser.Tweens.Tween | undefined;
      const bar = this.add.graphics();
      const count = label(47, 0, "", 20).setColor("#492630");
      const meter = this.add
        .container(guest.x, y - 151, [bar, count])
        .setScale(0.88)
        .setVisible(false);
      const drawPatience = () => {
        mood = drawMeter(bar, count, waited, patience(base));
        guest.setTexture(mood === "happy" ? character : character + mood);
      };
      const stopWave = () => {
        wave?.stop();
        wave = undefined;
        readyBadge.setVisible(false).setY(y - 172);
      };
      // Everything that marks a guest at this table goes away.
      const clear = () => {
        service.occupants.delete(i);
        phase = "empty";
        stopWave();
        guest.setVisible(false).setAlpha(1);
        menu.setVisible(false);
        ask.setVisible(false);
        tag.setVisible(false);
        meter.setVisible(false);
        plate.setVisible(false);
        cash.setVisible(false);
        service.refresh();
      };
      let timer: Phaser.Time.TimerEvent | undefined;
      const finishEating = (ms: number) => {
        const eating = visitId;
        timer = this.time.delayedCall(ms, () => {
          if (phase !== "eating" || visitId !== eating) return;
          phase = "dirty";
          plate.setTexture("dirty").setScale(0.48);
          cash.setVisible(tip > 0);
          this.tweens.add({
            targets: guest,
            alpha: 0,
            duration: reduce ? 0 : 400,
            onComplete: () => guest.setVisible(false).setAlpha(1),
          });
          service.left(i);
        });
      };
      const showOrder = () => {
        menu.setVisible(false);
        ask.setTexture(bubbleKey + order).setVisible(true);
        tag
          .setText(names[order])
          .setY(y - 71)
          .setFontSize(21)
          .setVisible(true);
        if (phase !== "ready") return;
        readyBadge.setVisible(true);
        if (!reduce)
          wave = this.tweens.add({
            targets: readyBadge,
            y: "-=10",
            duration: 320,
            yoyo: true,
            repeat: -1,
            ease: "Sine.inOut",
          });
      };
      function decide(scene: Phaser.Scene, ms: number) {
        const seated = visitId;
        timer = scene.time.delayedCall(ms, () => {
          if (phase !== "deciding" || visitId !== seated) return;
          phase = "ready";
          showOrder();
          ding();
          service.raised(i);
        });
      }
      const restore = (t: Table) => {
        ({ character, order, phase, waited, tip } = t);
        visitId++;
        if (t.occupant) service.occupants.set(i, t.occupant);
        if (phase === "empty") return;
        guest
          .setTexture(character)
          .setVisible(phase !== "dirty")
          .setAlpha(1);
        if (phase === "eating" || phase === "dirty") {
          plate
            .setTexture(phase === "dirty" ? "dirty" : "food" + order)
            .setScale(phase === "dirty" ? 0.48 : 0.33)
            .setVisible(true);
          cash.setVisible(phase === "dirty" && tip > 0);
          if (phase === "eating") finishEating(t.remaining);
          return;
        }
        meter.setVisible(true);
        drawPatience();
        if (phase === "deciding") {
          menu.setVisible(true);
          tag
            .setText("…")
            .setY(y - 122)
            .setFontSize(30)
            .setVisible(true);
          decide(this, t.remaining);
        } else showOrder();
      };
      seats.push({
        table: tableImage,
        spot: [guest.x, guest.y],
        restore,
        read: () => ({
          phase,
          character,
          order,
          waited,
          tip,
          occupant: service.occupants.get(i),
          remaining:
            timer && (phase === "eating" || phase === "deciding")
              ? Math.max(1, timer.getRemaining())
              : 0,
        }),
        sit: (c) =>
          restore({
            phase: "deciding",
            character: c,
            order: dishes++ % foods.length,
            waited: 0,
            tip: 0,
            remaining: dice.between(DECIDE[0], DECIDE[1]) * 1000,
          }),
      });
      this.time.addEvent({
        delay: 1000,
        loop: true,
        callback: () => {
          // Patience only drains while the guest is waiting on Rizel.
          if (!started || !seconds || delivering) return;
          if (phase !== "ready" && phase !== "waiting") return;
          waited++;
          if (waited < patience(base)) return drawPatience();
          walkouts++;
          voice.depart(i);
          clear();
          const notice = label(x, y - 105, "Left early", 30).setStroke(
            "#73303a",
            7,
          );
          this.time.delayedCall(3000, () => notice.destroy());
        },
      });
      hit.on("pointerdown", () => voice.tap(i));
      const visit = (done: () => void) =>
        walk(720 + side * 85, i < 2 ? 462 : y - 63, done);
      // Rizel stays where she is, ready for the next errand.
      const free = () => {
        busy = false;
        service.returned();
      };
      const earn = (amount: number, text: string, at: number) => {
        score += amount;
        el("money").innerText = "$" + score;
        el("fill").style.width = Math.min(100, (score / goal) * 100) + "%";
        const shown = label(x, y - at, text, 36).setStroke("#512932", 8);
        this.tweens.add({
          targets: shown,
          y: "-=42",
          alpha: 0,
          delay: 550,
          duration: 950,
          onComplete: () => shown.destroy(),
        });
        if (!match && score >= goal) endShift();
      };
      voice.booths.push({
        phase: () => phase,
        food: () => (phase === "empty" || phase === "dirty" ? -1 : order),
        select: (active) => halo.setVisible(active),
        reveal: () => {
          phase = "waiting";
          stopWave();
          // Taking the order cheers them up a little.
          waited = Math.max(0, waited - Math.round(patience(base) / 4));
          drawPatience();
        },
        serve: (arrived) => {
          if (busy || phase !== "waiting") return;
          started = busy = delivering = true;
          visit(() => {
            arrived();
            meter.setVisible(false);
            tip = TIPS[mood as keyof typeof TIPS];
            guest.setTexture(character);
            delivering = false;
            phase = "eating";
            ask.setVisible(false);
            tag.setVisible(false);
            plate
              .setTexture("food" + order)
              .setScale(0.33)
              .setVisible(true);
            earn(25, "+$25", 99);
            const love = pic("heart", guest.x, guest.y - 90);
            this.tweens.add({
              targets: love,
              y: "-=42",
              alpha: 0,
              delay: 550,
              duration: 950,
              onComplete: () => love.destroy(),
            });
            // When they finish, they leave their plate and a tip behind.
            finishEating(EAT * 1000);
            match?.report(score, walkouts, snapshot());
            linger(250, free);
          });
        },
        bus: (arrived) => {
          if (busy || phase !== "dirty") return;
          started = busy = true;
          // Plates and tip go into a free hand; the tub comes later.
          visit(() =>
            linger(600, () => {
              plate.setVisible(false);
              cash.setVisible(false);
              if (tip) earn(tip, "+$" + tip + " tip", 70);
              tip = 0;
              phase = "empty";
              arrived();
              match?.report(score, walkouts, snapshot());
              linger(150, free);
            }),
          );
        },
      });
    }
    const snapshot = (): Shift => ({
      version: 1,
      level: level.name,
      score,
      seconds,
      walkouts,
      nextGuest,
      arrivals,
      sinceArrival,
      dishes,
      x: player.x,
      y: player.y,
      direction: player.scaleX,
      random: dice.state(),
      pending: service.pending,
      tables: seats.map((s) => s.read()),
      guests: queue.map(({ id, character, waited }) => ({
        id,
        character,
        waited,
      })),
      escort:
        escort && service.escort
          ? { ...escort, target: service.escort.target }
          : undefined,
      notes: service.notes,
      line: service.line,
      ready: service.ready,
      hands: service.hands,
      plates: service.plates,
    });
    const restoreShift = (s?: Shift) => {
      if (!s) {
        for (let k = 0; k < 3; k++) arrive(true);
      } else {
        started = true;
        ({
          score,
          seconds,
          walkouts,
          nextGuest,
          arrivals,
          sinceArrival,
          dishes,
        } = s);
        dice.state(s.random);
        player.setPosition(s.x, s.y).setScale(s.direction, 1);
        el("money").innerText = "$" + score;
        el("fill").style.width = Math.min(100, (score / goal) * 100) + "%";
        clock();
        service.notes = s.notes;
        service.line = s.line;
        service.ready = s.ready;
        service.hands = s.hands;
        service.plates = s.plates;
        s.tables.forEach((t, i) => seats[i].restore(t));
        if (s.escort) arrive(true, s.escort);
        s.guests.forEach((g) => arrive(true, g));
        if (s.escort) service.table(s.escort.target, () => {});
        else if (typeof s.pending === "number") {
          if (s.tables[s.pending]?.phase !== "empty") voice.tap(s.pending);
        } else if (s.pending) service.kitchen(s.pending);
      }
      service.refresh();
    };
    let ended = false;
    const endShift = () => {
      ended = true;
      record(level.name, score);
      finish(score, walkouts, pause);
      saveShift();
    };
    const pause = () => {
      voice.stop();
      this.scene.pause();
      if (!dialog.open) dialog.showModal();
    };
    el("pause").onclick = pause;
    setupLevels(() => started, pause);
    setupMode(
      () => started && seconds > 0,
      pause,
      () => voice.stop(),
    );
    el("resume").onclick = () => dialog.close();
    dialog.oncancel = (evt) => {
      if (!seconds || score >= goal) evt.preventDefault();
    };
    dialog.onclose = () => this.scene.resume();
    el("reset").onclick = () => {
      ended = true;
      if (savedShift()?.level === level.name) saveShift();
      el("advance").style.display = "none";
      el("summary").textContent = "";
      dialog.classList.remove("ended", "won", "lost");
      el("reset").textContent = "Restart";
      dialog.close();
      dialog.querySelector("h1")!.innerText = "Shift paused";
      el("resume").hidden = false;
      el("resume").style.display = "";
      this.scene.resume();
      this.scene.restart();
    };
    if (!match) {
      const s = savedShift();
      restoreShift(s?.level === level.name ? s : undefined);
      let ticks = 0;
      const persist = (flush = true) => {
        if (started && !ended) saveShift(snapshot(), flush);
      };
      this.time.addEvent({
        delay: 500,
        loop: true,
        callback: () => persist(++ticks % 6 === 0),
      });
      const hide = () => persist();
      window.addEventListener("pagehide", hide);
      this.events.once("shutdown", () =>
        window.removeEventListener("pagehide", hide),
      );
      el("save-quit").onclick = () => {
        persist();
        ended = true;
        location.assign("/");
      };
      el("discard").onclick = () => {
        ended = true;
        if (savedShift()?.level === level.name) saveShift();
        location.assign("/");
      };
      return;
    }
    el("pause").onclick = () => match!.menu();
    el("pause").setAttribute("aria-label", "Match menu");
    this.events.once("create", () => {
      this.scene.pause();
      match!.attach({
        backdrop: (ctx, image) => {
          const { width, height } = ctx.canvas;
          // Match the game camera, discarding only surplus wall or floor.
          const zoom = Math.min(width / viewWidth, height / 900);
          const sourceZoom = Math.min(
            image.naturalWidth / viewWidth,
            image.naturalHeight / 900,
          );
          const w = (image.naturalWidth * zoom) / sourceZoom;
          const h = (image.naturalHeight * zoom) / sourceZoom;
          ctx.drawImage(image, (width - w) / 2, 0, w, h);
          if (h >= height) return;

          // Continue the same checkerboard under the feed. Replace the old
          // corner plant with one anchored to the bottom of this viewport.
          ctx.save();
          ctx.scale(zoom, zoom);
          const right = width / zoom,
            bottom = height / zoom;
          const cut = h / zoom - 1;
          ctx.beginPath();
          ctx.rect(0, cut, right, bottom - cut);
          // On a short source screen the plant can overlap table four.
          const movePlant = cut > 1050;
          if (movePlant) ctx.rect(right - 190, cut - 225, 190, 226);
          ctx.clip();
          const texture = (key: string) =>
            this.textures.get(key).getSourceImage() as HTMLImageElement;
          const tiles = ctx.createPattern(texture("floor"), "repeat")!;
          tiles.setTransform(
            new DOMMatrix().translate(right / 2 - viewCenter, 304).scale(0.5),
          );
          ctx.fillStyle = tiles;
          ctx.fillRect(0, 0, right, bottom);
          if (movePlant)
            ctx.drawImage(
              texture("plant"),
              right - 24 - 130 * 1.23,
              bottom - 52 - 160 * 1.23,
              260 * 1.23,
              320 * 1.23,
            );
          ctx.fillStyle = ctx.createPattern(texture("paper"), "repeat")!;
          ctx.fillRect(0, 0, right, bottom);
          ctx.restore();
        },
        begin: (seed, saved, fresh) => {
          if (fresh) dice = new Phaser.Math.RandomDataGenerator([seed]);
          if (fresh) restoreShift(saved);
          started = true;
          seconds = match!.seconds;
          clock();
          this.scene.resume();
        },
        freeze: () => {
          voice.stop();
          this.scene.pause();
          return snapshot();
        },
        end: () => {
          voice.stop();
          seconds = 0;
          clock();
          this.scene.pause();
        },
        restart: () => {
          this.scene.resume();
          this.scene.restart();
        },
      });
    });
  }
}
document.fonts.load('28px "Lilita One"').then(
  () =>
    new Phaser.Game({
      type: Phaser.CANVAS,
      scale: { mode: Phaser.Scale.RESIZE },
      parent: "game",
      scene: Diner,
      backgroundColor: "#ffd995",
    }),
);
