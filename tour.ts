import { best, savedShift } from "./saves";
import { route, current, count, available } from "./progress";
import stories from "./stories.json";
import { drawDish } from "./dish-art";
import { readStory, stopReading } from "./read-story";
import { storefront } from "./storefront";

type Stop = (typeof route)[number];
const pad = (n: number) => String(n + 1).padStart(2, "0");
const el = (id: string) => document.getElementById(id)!;
const port = el("switch-mode").dataset.port;
const ink = "#492630";
const atlas = document.createElement("section");
atlas.id = "atlas";
document.body.append(atlas);
document.title = "Bite Blitz · World Tour";

// Map frames as [west, north, east, south] in degrees. The base map is an
// equirectangular 1080×450 drawing, 3 units per degree, starting at 84°N.
const frames: Record<string, number[]> = {
  World: [-172, 80, 180, -50],
  "North America": [-126, 52, -58, 13],
  "South America": [-90, 5, -30, -35],
  Caribbean: [-81, 22, -55, 3.5],
  Europe: [-12, 53, 32, 33],
  Africa: [-24, 22, 46, 0],
  Asia: [64, 44, 144, 8],
};
// Where each region's sticker sits on the world view.
const stickers: Record<string, number[]> = {
  "North America": [-100, 42],
  "South America": [-60, -24],
  Caribbean: [-68, 13],
  Europe: [14, 60],
  Africa: [16, 12],
  Asia: [104, 42],
};
const unit = ([lon, lat]: number[]) => [(lon + 180) * 3, (84 - lat) * 3];
// Honolulu sits in an inset off California, the way US maps draw Hawaii.
// The southern stops are spread a little so their storefronts don't overlap.
const drawnAt: Record<string, number[]> = {
  Honolulu: [-119, 24],
  Montréal: [-66, 47.5],
  Chicago: [-88, 44.5],
  Nashville: [-82, 36.5],
  "New Orleans": [-90.5, 29.5],
  Austin: [-100.5, 30.5],
};
const spot = (s: Stop) => drawnAt[s.place] ?? s.point;
const regions = [...new Set(route.map((s) => s.region))];
const unlocked = (i: number) => available(route[i].id);

atlas.innerHTML = `
<header class="mast">
  <h1>Bite Blitz</h1>
  <p id="stamps">${count} of ${route.length} stamps</p>
  <button id="home">Main menu</button>
  <a href="${location.protocol}//${location.hostname}:${port}/">Play in ${port === "5174" ? "3D" : "2D"}</a>
</header>
<div id="board">
  <div id="placemat">
    <nav id="views" aria-label="Map view"></nav>
    <div id="globe">
      <div id="world"></div>
      <svg id="route" aria-hidden="true">
        <filter id="crayon"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="2.6"/></filter>
        <g id="trail"></g>
      </svg>
      <div id="regions"></div>
      <div id="inset" aria-hidden="true"><span>Hawaii</span></div>
      <div id="stops" aria-label="Tour stops"></div>
      <div id="rizel" aria-hidden="true"></div>
    </div>
  </div>
  <aside id="check" aria-labelledby="check-name">
    <header><b>Guest check</b><span id="check-no"></span></header>
    <h2 id="check-name"></h2>
    <p id="check-where"></p>
    <ul id="check-items"></ul>
    <p class="total"><span>Sales goal</span><b id="check-goal"></b></p>
    <p id="check-note"></p>
    <div id="check-stamp" aria-hidden="true"></div>
    <button id="start"></button>
  </aside>
</div>
<dialog id="intro" aria-labelledby="food-name">
<div id="story-head"><button id="back-map">Back to map</button><span id="restaurant"></span></div>
<div id="feature"></div>
<h2 id="food-name"></h2>
<p id="story"></p>
<button id="listen">Read aloud</button>
<div id="choices"></div>
<a id="begin">Start shift</a>
</dialog>`;

const intro = el("intro") as HTMLDialogElement;
const globe = el("globe");
const world = el("world");
const stops = el("stops");
const rizel = el("rizel");
let chosen = current;
// After a winning shift, crayon in the leg to the newly opened stop.
const freshName = sessionStorage.getItem("bite-blitz-fresh");
sessionStorage.removeItem("bite-blitz-fresh");
const fresh = current > 0 && route[current - 1].name === freshName;
let drawFresh = fresh;
let view =
  fresh && route[current - 1].region !== route[current].region
    ? "World"
    : route[current].region;

fetch("/tour.svg")
  .then((r) => r.text())
  .then((svg) => (world.innerHTML = svg));

// Rizel, as she looks in the diner: curls, bun and the red bow.
rizel.innerHTML = `<svg viewBox="-34 -46 68 70" stroke="${ink}" stroke-width="3" stroke-linejoin="round">
<circle cx="0" cy="-30" r="11" fill="#362031"/>
<ellipse cx="0" cy="-2" rx="25" ry="23" fill="#362031"/>
<rect x="-19" y="-12" width="38" height="32" rx="15" fill="#ac5b38"/>
<path d="M-19 -6q8 -12 19 -10q11 -2 19 10" fill="#362031" stroke="none"/>
<path d="M-12 -40l-9 -6v12zM12 -40l9 -6v12z" fill="#ca3436"/><circle cy="-40" r="4" fill="#ca3436"/>
<ellipse cx="-8" cy="2" rx="2.4" ry="3.6" fill="${ink}" stroke="none"/><ellipse cx="8" cy="2" rx="2.4" ry="3.6" fill="${ink}" stroke="none"/>
<path d="M-5 10q5 5 10 0" fill="none" stroke-width="2.5"/>
<ellipse cx="-13" cy="9" rx="4" ry="2.5" fill="#fc6f6480" stroke="none"/><ellipse cx="13" cy="9" rx="4" ry="2.5" fill="#fc6f6480" stroke="none"/>
</svg>`;

route.forEach((stop, i) => {
  const open = unlocked(i);
  const b = document.createElement("button");
  b.className = "stop";
  b.disabled = !open;
  b.dataset.region = stop.region;
  b.title = open ? stop.restaurant + ", " + stop.place : "Locked";
  b.setAttribute(
    "aria-label",
    open
      ? `${stop.restaurant}, ${stop.place}${stop.won ? ", stamped" : ""}`
      : `Stop ${pad(i)}, locked`,
  );
  b.innerHTML =
    storefront(stop.colors, open, stop.won) +
    (open ? `<span>${stop.place}</span>` : "");
  b.onclick = () => {
    select(i);
    openStory();
  };
  stops.append(b);
});

const views = el("views");
for (const name of ["World", ...regions]) {
  const ids = route.flatMap((s, i) => (s.region === name ? [i] : []));
  const won = ids.filter((i) => route[i].won).length;
  const tab = document.createElement("button");
  tab.dataset.view = name;
  tab.innerHTML =
    name + (name === "World" ? "" : `<small>${won} of ${ids.length}</small>`);
  tab.onclick = () => show(name);
  views.append(tab);
  if (name === "World") continue;
  const sticker = document.createElement("button");
  sticker.className = "sticker";
  sticker.dataset.region = name;
  sticker.innerHTML = `<span>${name}<small>${won} of ${ids.length} stamps</small></span>`;
  sticker.onclick = () => show(name);
  el("regions").append(sticker);
}

function layout() {
  const w = globe.clientWidth;
  const h = globe.clientHeight;
  const u = w / 1080;
  const [x0, y0] = unit(frames[view].slice(0, 2));
  const [x1, y1] = unit(frames[view].slice(2));
  const k = Math.min(w / ((x1 - x0) * u), h / ((y1 - y0) * u)) / (view === "World" ? 1 : 1.12);
  const tx = w / 2 - k * u * (x0 + x1) / 2;
  const ty = h / 2 - k * u * (y0 + y1) / 2;
  world.style.transform = `translate(${tx}px, ${ty}px) scale(${k})`;
  world.style.setProperty("--k", String(k));
  const at = (p: number[]) => {
    const [x, y] = unit(p);
    return [tx + k * u * x, ty + k * u * y];
  };
  const place = (node: HTMLElement, p: number[]) => {
    const [x, y] = at(p);
    node.style.transform = `translate(${x}px, ${y}px)`;
  };
  const points: number[][] = [];
  Array.from(stops.children as HTMLCollectionOf<HTMLElement>).forEach(
    (b, i) => {
      place(b, spot(route[i]));
      if (route[i].region === view) points.push(at(spot(route[i])));
    },
  );
  const marks = Array.from(
    el("regions").children as HTMLCollectionOf<HTMLElement>,
  );
  marks.forEach((s) => place(s, stickers[s.dataset.region!]));
  place(el("inset"), drawnAt.Honolulu);
  const here = route[current];
  place(rizel, view === "World" ? stickers[here.region] : spot(here));
  rizel.classList.toggle("away", view !== "World" && here.region !== view);

  // The crayon line covers the stops already cleared.
  const path = (pts: number[][]) =>
    pts
      .map(([x, y], j) => {
        if (!j) return `M${x} ${y}`;
        const [px, py] = pts[j - 1];
        const bend = 0.18;
        const cx = (px + x) / 2 - (y - py) * bend;
        const cy = (py + y) / 2 + (x - px) * bend;
        return `Q${cx} ${cy} ${x} ${y}`;
      })
      .join("");
  let line = points;
  let done = route.filter((s) => s.region === view && s.won).length;
  if (view === "World") {
    line = regions.map((r) => at(stickers[r]));
    done = regions.findIndex((r) => route.some((s) => s.region === r && !s.won));
    if (done < 0) done = regions.length;
  }
  const solid = line.slice(0, done + 1);
  // Only the next hop is pencilled in, so the way ahead stays a surprise.
  const dashed = line.slice(Math.max(0, done), done + 2);
  const drawn = drawFresh ? solid.slice(0, -1) : solid;
  el("trail").innerHTML =
    (dashed.length > 1 ? `<path class="ahead" d="${path(dashed)}"/>` : "") +
    (drawn.length > 1 ? `<path class="crayon" d="${path(drawn)}"/>` : "") +
    (drawFresh && solid.length > 1
      ? `<path class="crayon fresh" pathLength="1" d="${path(solid.slice(-2))}"/>`
      : "");
}

function show(name: string) {
  if (name !== view) drawFresh = false;
  view = name;
  atlas.dataset.view = name;
  for (const tab of views.children)
    tab.setAttribute("aria-pressed", String((tab as HTMLElement).dataset.view === name));
  for (const b of stops.children as HTMLCollectionOf<HTMLElement>)
    b.classList.toggle("shown", b.dataset.region === name);
  el("route").classList.add("moving");
  layout();
  clearTimeout(settle);
  settle = window.setTimeout(() => el("route").classList.remove("moving"), 620);
}
let settle = 0;

function select(i: number) {
  chosen = i;
  const stop = route[i];
  Array.from(stops.children).forEach((b, j) =>
    b.setAttribute("aria-current", String(i === j)),
  );
  atlas.style.setProperty("--cloth", "#" + stop.colors[0]);
  el("check-no").textContent = "No. " + pad(i);
  el("check-name").textContent = stop.restaurant;
  el("check-where").innerHTML =
    `<img src="/flags/${stop.flag}.svg" alt="">${stop.place}, ${stop.country}`;
  el("check-items").innerHTML = stop.menu
    .map(
      (dish) =>
        `<li><svg viewBox="-79 -79 158 144" stroke="${ink}" stroke-linecap="round" stroke-linejoin="round">${drawDish(dish)}</svg>${dish[0]}</li>`,
    )
    .join("");
  el("check-goal").textContent = "$" + stop.goal;
  el("check-note").textContent = stop.won
    ? best(stop.name)
      ? "Personal best · $" + best(stop.name)
      : "You earned this stamp. Play again any time."
    : "Reach the goal in three minutes to earn this stamp and open the next stop.";
  el("check-stamp").innerHTML = stop.won ? `<span>${stop.place}</span>` : "";
  el("check").classList.toggle("stamped", stop.won);
  const saved = savedShift();
  const active = route.find((l) => l.name === saved?.level);
  if (active && active !== stop)
    el("check-note").textContent =
      "Playing here replaces your saved shift in " + active.place + ".";
  el("start").textContent =
    (active === stop ? "Resume " : stop.won ? "Revisit " : "Visit ") + stop.place;
}

function openStory() {
  const stop = route[chosen];
  if (savedShift()?.level === stop.name)
    return location.assign("/?level=" + stop.name.toLowerCase());
  el("restaurant").textContent = "Rizel’s " + stop.restaurant;
  el("begin").setAttribute("href", "/?level=" + stop.name.toLowerCase());
  el("choices").replaceChildren();
  stop.menu.forEach(([name], j) => {
    const b = document.createElement("button");
    b.textContent = name;
    b.onclick = () => showFood(j);
    el("choices").append(b);
  });
  intro.showModal();
  showFood(stop.featured);
}

function showFood(j: number) {
  stopReading();
  const stop = route[chosen];
  const dish = stop.menu[j];
  const name = dish[0];
  const story = stories[name as keyof typeof stories];
  Array.from(el("choices").children).forEach((b, k) =>
    b.setAttribute("aria-pressed", String(j === k)),
  );
  el("feature").innerHTML =
    `<svg viewBox="-79 -79 158 144" stroke="${ink}" stroke-linecap="round" stroke-linejoin="round">${drawDish(dish)}</svg><img alt="${stop.country}" src="/flags/${stop.flag}.svg">`;
  el("food-name").textContent = name;
  el("story").replaceChildren();
  for (const word of story.split(" ")) {
    const span = document.createElement("span");
    span.textContent = word;
    el("story").append(span, " ");
  }
  const listen = el("listen");
  listen.textContent = "Read aloud";
  listen.onclick = () => readStory(name, story);
}

select(current);
show(view);
if (fresh) {
  rizel.classList.add("arriving");
  setTimeout(() => (drawFresh = false), 2500);
}
new ResizeObserver(layout).observe(globe);
requestAnimationFrame(() =>
  requestAnimationFrame(() => atlas.classList.add("ready")),
);
el("start").onclick = openStory;
el("home").onclick = () => location.assign("/");
el("back-map").onclick = () => intro.close();
intro.onclose = stopReading;
el("begin").onclick = () => {
  stopReading();
  intro.close();
};
window.addEventListener("pagehide", stopReading);
window.addEventListener("pageshow", () => {
  if (
    count !==
    document.cookie.split("; ").filter((s) => /^sunnyWin\d+=1$/.test(s)).length
  )
    location.reload();
});
