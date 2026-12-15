import { index, sky, level } from "./levels";
// Painted window inserts, also mapped onto the kitchen windows in Three.
export function landscape() {
  if (level.scene !== "original") return cityscape();
  const path = (d: string, c: string) =>
    '<path stroke="none" fill="#' + c + '" d="' + d + '"/>';
  let s =
    '<rect width="380" height="266" fill="' +
    sky +
    '"/><circle cx="266" cy="122" r="32" fill="#fff2af"/>';
  s += path(
    [
      "",
      "M0 201Q120 120 260 195L380 144",
      "M0 202L112 85L161 152L210 106L330 197L380 127",
      "M0 197L136 85L300 197L380 153",
      "M0 160Q88 34 160 141T380 106",
      "M0 199Q58 103 135 172T380 142",
      "M0 190Q64 184 82 114Q114 37 144 143T240 189Q300 113 380 164",
    ][index] + "V266H0Z",
    "568892",
  );
  if (index === 2 || index === 3)
    s += path(
      "M74 123L" +
        (index === 2 ? "112" : "136") +
        " 85L187 129L142 114L120 131L107 115Z",
      "fff5e4",
    );
  s +=
    path("M0 200H380V266H0Z", "4cbcc0") +
    path("M35 224h120l-80 5ZM213 243h126l-83 6Z", "b9eee0");
  if (index === 2)
    for (const x of [30, 62, 310, 342])
      s += path("M" + x + " 119l-32 108h64Z", "296359");
  else if (index === 3) {
    for (const side of [0, 1]) {
      s +=
        '<g transform="' +
        (side ? "translate(380 20) scale(-1 1)" : "translate(0 0)") +
        '">';
      s += path(
        "M12 260Q52 201 46 131L64 193L138 152L69 206L38 260Z",
        "69404a",
      );
      for (let i = 0; i < 86; i++) {
        const x = (i * 53) % 157,
          y = 158 - x * 0.15 + Math.sin(i * 14) * 22 + Math.cos(i * 3) * 13;
        s +=
          '<circle cx="' +
          x +
          '" cy="' +
          y +
          '" r="' +
          (5 + (i % 12)) +
          '" fill="' +
          ["#ef8394", "#ffacaf", "#ffced1", "#ffe6db"][i % 4] +
          '"/>';
      }
      s += "</g>";
    }
  } else {
    if (index === 1)
      for (let i = 0; i < 3; i++)
        s +=
          '<g transform="translate(' +
          i * 107 +
          ' 0)">' +
          path("M0 154H105V246H0Z", ["ffbc53", "f48963", "76c89f"][i]) +
          path("M-3 158L52 114L110 158Z", "a24e37") +
          path("M17 168h24v38H17ZM61 168h24v38H61Z", "355a63") +
          "</g>";
    if (index === 5)
      s += path(
        "M213 221h84l-15 11h-51ZM252 145v70h-38ZM257 164l30 50h-30Z",
        "fff5d7",
      );
    for (const x of [64, 344])
      s +=
        '<g transform="translate(' +
        x +
        ' 111)">' +
        path("M-9 155Q21 61 0 0Q32 64 9 155Z", "925f40") +
        path(
          "M0 0Q-62 -23 -76 42L-10 7Q-50 30 -32 72L3 10Q39 22 55 59Q66 4 11 1L79 1Q43 -47 0 -9Q-45 -63 -68 -26Z",
          "256955",
        ) +
        "</g>";
  }
  return '<g stroke="none">' + s + "</g>";
}

function cityscape() {
  const [accent, trim] = level.colors;
  let s = `<rect width="380" height="266" fill="${sky}"/><circle cx="${index % 2 ? 94 : 264}" cy="128" r="33" fill="#fff4b9"/>`;
  const shape = (d: string, color: string) =>
    (s += `<path d="${d}" fill="#${color}"/>`);
  const box = (x: number, y: number, w: number, h: number, color: string) =>
    (s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#${color}"/>`);
  const { scene } = level;
  const water = ["coast", "bay", "city"].includes(scene);
  if (scene === "city") {
    for (let i = 0; i < 13; i++) {
      const y = 90 + Math.round(46 * Math.sin(i * index * 0.47));
      box(i * 30, y, 29, 200, i % 2 ? "414d69" : "586888");
      for (let j = 0; j < 12; j++)
        box(
          i * 30 + 6 + (j % 2) * 11,
          y + 9 + Math.floor(j / 2) * 18,
          6,
          9,
          (i + j) % 3 ? "ffda83" : "899bb1",
        );
    }
  } else {
    shape("M0 195L84 110L136 146L215 80L316 166L380 117V266H0Z", "789da1");
    shape("M0 178Q81 112 208 190T380 134V266H0Z", "417b76");
  }
  if (scene === "paris") {
    shape(
      "M99 222Q153 166 158 37H164Q171 166 223 222H202Q162 154 120 222Z",
      "524153",
    );
    box(124, 158, 75, 8, "524153");
    box(142, 109, 38, 6, "524153");
  }
  if (scene === "peaks")
    shape("M181 108L215 80L260 119L222 104L206 120L197 102Z", "fff4df");
  if (water) {
    box(0, 194, 380, 72, "3296aa");
    for (let i = 0; i < 11; i++)
      box((i * 97) % 340, 204 + ((i * 19) % 52), 31, 3, "abe2da");
    shape(
      "M248 223h78l-14 11h-52ZM283 143v74h-33ZM288 166l30 51h-30Z",
      "fff6cf",
    );
  }
  if (scene !== "city") {
    const width = scene === "plaza" ? 69 : 48;
    for (let i = 0; i < 8; i++) {
      if ((water && i >= 4) || (scene === "paris" && i >= 2 && i <= 4))
        continue;
      const x = i * width,
        y = 154 + Math.sin(i * index + 0.5) * 27;
      box(
        x,
        y,
        width,
        266 - y,
        level.name === "Greek"
          ? "fff7df"
          : ["ffd787", trim, "ffebc7", "ef937a"][i % 4],
      );
      shape(`M${x - 2} ${y}l${width / 2 + 2} -24l${width / 2 + 2} 24Z`, accent);
      for (let j = 0; j < 2; j++)
        box(x + 7 + (j * width) / 2, y + 12, width * 0.25, 22, "354764");
      box(x + width * 0.34, y + 48, width * 0.32, 70, accent);
    }
  }
  if (scene === "plaza" || scene === "city") {
    for (let i = 0; i < 13; i++) {
      const y = 83 + 36 * Math.sin(i * 0.258);
      shape(`M${i * 31} ${y}l14 28l15 -25Z`, [accent, "ffe8ac", trim][i % 3]);
    }
  }
  return '<g stroke="none">' + s + "</g>";
}
