import { g, svg, tray } from "./art";
import { burger } from "./dish-art";
import {
  choices,
  load,
  save,
  server,
  meet,
  surprise,
  swatch,
  values,
  type Look,
  type Part,
} from "./look";
import "./customize.css";

const groups: Record<string, Part[]> = {
  Character: ["character"],
  Face: ["skin", "eyes", "beard"],
  Hair: ["hair", "hairColor"],
  Clothes: ["outfit", "outfitColor"],
  Extras: ["hat", "hatColor", "glasses"],
};
const whole = (look: Look) =>
  svg(
    230,
    300,
    g(
      86,
      158,
      '<ellipse cy="126" rx="66" ry="13" fill="#49263040" stroke-width="0"/>' +
        server(look) +
        g(85, 33, tray, 0.86) +
        g(85, 4, burger, 0.75),
    ),
  );
// Clothes need the full figure; everything else reads best up close.
const closeUp = (look: Look, part: Part) =>
  part === "outfit" || part === "character"
    ? svg(150, 170, g(72, 90, server(look), 0.65))
    : svg(170, 170, g(85, 122, server(look), 0.9));

// Dress the player's server. `done` runs once the look is saved.
export function customize(action: string, done?: () => void) {
  let look = load();
  let group = "Character";
  // Picking someone puts them in their own clothes.
  const wearing = (part: Part, value: string): Look =>
    part === "character" && value !== look.character
      ? meet(value)
      : { ...look, [part]: value };
  const dialog = document.createElement("dialog");
  dialog.className = "match customize";
  dialog.setAttribute("aria-labelledby", "customize-title");
  dialog.innerHTML = `
    <h2 id="customize-title">Choose your character</h2>
    <div class="fitting">
      <div class="mirror"><b></b><div aria-hidden="true"></div>
        <button type="button" class="quiet">Surprise me</button></div>
      <div class="wardrobe">
        <div class="groups" role="group" aria-label="What to change"></div>
        <div class="parts"></div>
      </div>
    </div>
    <div class="row"><button type="button" class="quiet back">Back</button>
      <button type="button" class="done"></button></div>`;
  const find = <T extends HTMLElement>(selector: string) =>
    dialog.querySelector<T>(selector)!;
  const mirror = find(".mirror div");
  const parts = find(".parts");
  const tabs = Object.keys(groups).map((name) => {
    const tab = document.createElement("button");
    tab.type = "button";
    tab.textContent = name;
    tab.onclick = () => {
      group = name;
      draw();
      parts.scrollTop = 0;
    };
    return tab;
  });
  find(".groups").append(...tabs);

  const option = (part: Part, value: string) => {
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "radio";
    input.name = part;
    input.value = value;
    input.checked = look[part] === value;
    input.onchange = () => {
      look = wearing(part, value);
      refresh();
    };
    const face = document.createElement("span");
    if ("swatches" in choices[part]) {
      label.className = "swatch";
      label.title = value;
      input.setAttribute("aria-label", value);
      face.style.background = swatch(part, value);
      label.append(input, face);
    } else {
      face.className = "picture";
      face.dataset.part = part;
      face.dataset.value = value;
      label.append(input, face, value);
    }
    return label;
  };
  // Repaint in place, so the chosen option keeps keyboard focus.
  const refresh = () => {
    find(".mirror b").textContent = look.character;
    mirror.innerHTML = whole(look);
    parts.querySelectorAll<HTMLElement>(".picture").forEach((face) => {
      const part = face.dataset.part as Part;
      face.innerHTML = closeUp(wearing(part, face.dataset.value!), part);
    });
    const hatColor = parts.querySelector<HTMLElement>("[data-row=hatColor]");
    if (hatColor) hatColor.hidden = look.hat === "None";
    const hairColor = parts.querySelector<HTMLElement>("[data-row=hairColor]");
    if (hairColor)
      hairColor.hidden = look.hair === "Bald" && look.beard === "None";
  };
  const draw = () => {
    tabs.forEach((tab) =>
      tab.setAttribute("aria-pressed", String(tab.textContent === group)),
    );
    parts.replaceChildren(
      ...groups[group].map((part) => {
        const row = document.createElement("fieldset");
        row.dataset.row = part;
        const legend = document.createElement("legend");
        legend.textContent = choices[part].label;
        const list = document.createElement("div");
        list.append(...values(part).map((value) => option(part, value)));
        row.append(legend, list);
        return row;
      }),
    );
    refresh();
  };
  find(".mirror button").onclick = () => {
    look = surprise(look.character);
    draw();
  };
  find(".back").onclick = () => dialog.close();
  const finish = find<HTMLButtonElement>(".done");
  finish.textContent = action;
  finish.onclick = () => {
    save(look);
    dialog.close();
    done?.();
  };
  dialog.onclose = () => dialog.remove();
  draw();
  document.body.append(dialog);
  dialog.showModal();
  finish.focus();
}
