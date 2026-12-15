// A restaurant drawn as a little shop in its own booth and trim colours.
// Locked shops have their shutters down; stamped ones carry a red check.
const ink = "#492630";

export function storefront(colors: string[], open: boolean, won: boolean) {
  const [seat, trim, , sky] = open
    ? colors.map((c) => "#" + c)
    : ["#cfc6b4", "#e4dccb", "", "#cfc6b4"];
  const stripes = [0, 1, 2]
    .map(
      (n) =>
        `<rect x="${9 + n * 12}" y="9" width="6" height="8" fill="#fffaf0" stroke="none"/>`,
    )
    .join("");
  const scallop = `<path d="M3 16.5h42v1.5${"q-3.5 5 -7 0".repeat(6)}z" fill="${seat}"/>`;
  const front = open
    ? `<rect x="10" y="22" width="14" height="10" rx="1.5" fill="#fff6d8"/><rect x="28" y="25" width="9" height="17" fill="${sky}"/>`
    : `<path d="M10 22h27v20H10z" fill="#bdb4a2"/><path d="M10 26h27M10 30h27M10 34h27M10 38h27" fill="none" stroke-width="1"/>`;
  const stamp = won
    ? `<g transform="rotate(-14 41 7)"><circle cx="41" cy="7" r="7" fill="#fffaf0" stroke="#c9302c" stroke-width="2"/><path d="M37.5 7l2.5 2.5 4.5-5" fill="none" stroke="#c9302c" stroke-width="2"/></g>`
    : "";
  return `<svg viewBox="0 0 48 44" stroke="${ink}" stroke-width="2" stroke-linejoin="round" aria-hidden="true">
<rect x="6" y="15" width="36" height="27" fill="${trim}"/>
<rect x="3" y="8" width="42" height="9" fill="${seat}"/>${stripes}${scallop}${front}
<path d="M2 42h44"/>${stamp}</svg>`;
}
