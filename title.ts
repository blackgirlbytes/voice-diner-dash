import { recoverSolo, soloMenu } from "./saves";
import { booth, g, lamp, person, svg, table, tray, windowArt } from "./art";
import { burger } from "./dish-art";
import { customize } from "./customize";
import { chosen, load, server } from "./look";
import { challenge, invited } from "./match";
import "./title.css";

const diners = (i: number) =>
  booth +
  g(-152, -28, person(i)) +
  g(152, -28, person(i + 1)) +
  g(0, 20, table(i === 2 ? 2 : 3));
const sparkle =
  '<path d="M0 -23Q3 -3 17 0Q3 3 0 23Q-3 3 -17 0Q-3 -3 0 -23" fill="#ffdb61" stroke-width="3"/>';
const diningRoom = svg(
  1440,
  640,
  g(-110, 0, windowArt, 1.5) +
    g(970, 0, windowArt, 1.5) +
    g(330, 0, lamp, 1.2) +
    g(1110, 0, lamp, 1.2) +
    '<path d="M0 412H1440V640H0Z" fill="#df8155" stroke-width="5"/>' +
    g(216, 515, diners(2), 1.1) +
    g(1224, 515, diners(4), 1.1) +
    '<g class="server">' +
    g(666, 510, '<g id="you">' + server(load()) + "</g>", 2.65) +
    g(891, 590, tray, 2.28) +
    g(891, 514, burger, 1.98) +
    '<g class="steam" fill="none" stroke="#fff4d3" stroke-width="7"><path d="M854 400q-14 -14 0 -29t0 -29M891 398q-14 -14 0 -29t0 -29"/></g></g>' +
    g(436, 134, sparkle, 1.4) +
    g(997, 67, sparkle) +
    g(1030, 109, sparkle, 0.6) +
    g(459, 342, sparkle, 0.8) +
    g(978, 375, sparkle, 0.85),
);
const title = document.createElement("section");
title.id = "title-screen";
title.innerHTML = `
  <div class="dining-room" aria-hidden="true">${diningRoom}</div>
  <h1>Bite Blitz</h1>
  <nav aria-label="Play mode">
    <a href="/?tour" id="solo">
      <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20"/><ellipse cx="24" cy="24" rx="9" ry="20"/><path d="M4 24h40M9 12q15 7 30 0M9 36q15 -7 30 0"/></svg>
      <span>Single Player<small>Travel the world and earn stamps</small></span>
    </a>
    <button id="challenge">
      <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M12 5h24v10q0 13-12 15-12-2-12-15ZM12 9H4q0 13 11 14M36 9h8q0 13-11 14M24 30v8M17 38h14l4 5H13Z"/></svg>
      <span>Challenge a Friend<small>Race to earn the most money</small></span>
    </button>
    <div class="more">
      <button id="look">Change your look</button>
      <button id="settings">Settings</button>
    </div>
  </nav>
  <dialog class="match" aria-labelledby="settings-title">
    <h2 id="settings-title">Settings</h2>
    <form method="dialog">
      <label>Multiplayer name<input maxlength="16" autocomplete="nickname"></label>
      <label>Guest arrival bell<select><option value="on">On when using voice</option><option value="off">Off</option></select></label>
      <button>Save</button><button type="button" class="quiet">Cancel</button>
    </form>
  </dialog>`;
document.body.append(title);
const settings = title.querySelector("dialog")!;
const name = settings.querySelector("input")!;
const bell = settings.querySelector("select")!;
title.querySelector("#settings")!.addEventListener("click", () => {
  name.value = localStorage.getItem("bite-blitz-name") ?? "";
  bell.value = localStorage.getItem("bite-blitz-bell") ?? "on";
  settings.showModal();
});
settings.querySelector("form")!.onsubmit = () => {
  localStorage.setItem("bite-blitz-name", name.value.trim());
  localStorage.setItem("bite-blitz-bell", bell.value);
};
settings
  .querySelector(".quiet")!
  .addEventListener("click", () => settings.close());
const repaint = () => (title.querySelector("#you")!.innerHTML = server(load()));
// Everyone picks a look before their first game, then plays straight away.
const dressed = (then: () => void) =>
  chosen()
    ? then()
    : customize("Let’s go", () => {
        repaint();
        then();
      });
title
  .querySelector("#look")!
  .addEventListener("click", () => customize("Save", repaint));
title.querySelector("#solo")!.addEventListener("click", (event) => {
  event.preventDefault();
  dressed(soloMenu);
});
title
  .querySelector("#challenge")!
  .addEventListener("click", () => dressed(() => challenge()));
if (invited) dressed(() => challenge(invited));
if (!invited) recoverSolo();
