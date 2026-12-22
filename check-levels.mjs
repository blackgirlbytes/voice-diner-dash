import { complete } from "./check-service.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const levels = JSON.parse(readFileSync("levels.json"));
const chapters = JSON.parse(readFileSync("chapters.json"));
const route = Object.values(chapters).flat();
assert.equal(new Set(route).size, levels.length);
assert.equal(levels.length, 31);
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({
    viewport: { width: 1152, height: 720 },
    reducedMotion: "reduce",
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(12000);
  await p.goto("http://127.0.0.1:5173/?level=american");
  await p.waitForTimeout(800);
  for (let i = 0; i < 4; i++) {
    const visit = () => p.mouse.click(i % 2 ? 947 : 414, i < 2 ? 300 : 470);
    await visit();
    await complete(p, visit);
    await p.getByText("$" + 25 * (i + 1), { exact: true }).waitFor();
    await p.waitForTimeout(250);
  }
  await p.click("#advance");
  await p.waitForURL("http://127.0.0.1:5173/?tour");
  assert.equal(await p.locator("#stops button:enabled").count(), 2);
  await p
    .context()
    .addCookies(
      levels.map((_, i) => ({
        name: "sunnyWin" + i,
        value: "1",
        url: "http://127.0.0.1:5173/",
      })),
    );
  await p.click("#start");
  await p.click("#begin");
  await p.waitForURL("**/?level=canadian");
  for (const port of [5173, 5174]) {
    for (const [i, l] of levels.entries()) {
      await p.waitForSelector(port === 5173 ? "canvas" : ".booth");

      await p.click("#pause");
      await p.click("#levels");
      await p.waitForSelector("#list button");
      if (i === 0)
        assert.match(await p.locator("#total").innerText(), /31 of 31/);
      const region = Object.keys(chapters).find((k) =>
        chapters[k].includes(l.name),
      );
      await p.locator("#chapters button").filter({ hasText: region }).click();
      if (i === 0) await p.screenshot({ path: "/tmp/list" + port + ".png" });
      await p
        .locator("#list button")
        .nth(chapters[region].indexOf(l.name))
        .click();
      await p.waitForFunction(
        (n) => document.querySelector(".sign small").textContent === n,
        l.restaurant.toUpperCase(),
      );
      await p.waitForSelector(port === 5173 ? "canvas" : ".booth");
      await p.waitForTimeout(220);
      if (port === 5174)
        assert.deepEqual(
          await p.locator(".order strong").allTextContents(),
          l.menu.map(() => "Order?"),
        );
      await p.screenshot({ path: "/tmp/l" + port + i + ".png" });
      await p.evaluate(
        async ({ i, l }) => {
          const { Service } = await import("/service.ts");
          const { Voice } = await import("/voice.ts");
          for (const [j, [name]] of l.menu.entries()) {
            let served = -1,
              id = "";
            const service = new Service(
              (_, done) => done(),
              () => {},
            );
            const v = new Voice(() => false, service);
            v.ready = true;
            v.socket = { send: (x) => (id = x) };
            service.booths = l.menu.map((_, n) => ({
              food: () => n,
              select: () => {},
              reveal: () => {},
              serve: () => (served = n),
            }));
            v.command("Table " + (j + 1));
            if (id !== String(4 * i + j)) throw Error(name + " order " + id);
            v.speaking = false;
            v.command("Serve the " + name);
            if (served !== -1) throw Error("premature delivery");
            v.command("Send to chef");
            service.tick(3);
            v.command("Pick up");
            v.command("Serve the " + name);
            if (served !== j) throw Error(name + " mismatch");
            clearTimeout(v.timer);
          }
        },
        { i, l },
      );
      console.log(port, l.name, errors);
    }
    if (port === 5173) {
      await p.click("#pause");
      await p.click("#switch-mode");
      await p.waitForURL(
        (u) =>
          u.port === "5174" &&
          u.searchParams.get("level") === levels.at(-1).name.toLowerCase(),
      );
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
