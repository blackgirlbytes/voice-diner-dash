import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const levels = JSON.parse(readFileSync("levels.json"));
const chapters = JSON.parse(readFileSync("chapters.json"));
const route = Object.values(chapters).flat();
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const port of [5173, 5174]) {
    const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
    const base = "http://127.0.0.1:" + port + "/";
    p.setDefaultTimeout(12000);
    p.on("pageerror", console.error);
    let requests = 0;
    p.on("websocket", (s) => {
      if (s.url().includes("/story")) requests++;
    });
    await p.goto(base);
    if (port === 5173) {
      await p.click("#solo");
      await p.click(".customize .done");
    }
    await p.waitForSelector("#start");
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: "/tmp/map" + port + ".png" });
    assert.equal(await p.locator("#stops button:disabled").count(), levels.length - 1);
    console.log(
      "voices",
      await p.evaluate(() => speechSynthesis.getVoices().length),
    );
    await p.click("#start");
    assert.equal(await p.innerText("#food-name"), "Bagel and lox");
    assert.equal(requests, 0);
    await p.click("#listen");
    await p.waitForSelector(".spoken");
    await p.waitForTimeout(1300);
    console.log(port, await p.innerText(".spoken"));
    await p.screenshot({ path: "/tmp/intro" + port + ".png" });
    await p.click("#listen");
    assert.equal(requests, 1);
    await p.click("#listen");
    await p.waitForSelector(".spoken");
    assert.equal(requests, 1);
    assert.doesNotMatch(await p.innerText("#listen"), /System voice/);
    await p.click("#begin");
    await p.waitForSelector("#kitchen:enabled");
    await p
      .context()
      .addCookies(
        route.slice(0, route.indexOf("Guyanese")).map((name) => ({
          name: "sunnyWin" + levels.findIndex((level) => level.name === name),
          value: "1",
          url: base,
        })),
      );
    await p.goto(base);
    if (port === 5173) await p.click("#solo");
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForSelector("#start");
    await p.screenshot({ path: "/tmp/mapphone.png" });
    await p.click("#start");
    assert.equal(await p.innerText("#food-name"), "Pepperpot");
    assert.equal(requests, 1);
    await p.click("#listen");
    await p.waitForSelector(".spoken");
    await p.screenshot({ path: "/tmp/introph.png" });
    assert.equal(requests, 2);
    assert.doesNotMatch(await p.innerText("#listen"), /System voice/);
    await p.click("#back-map");
    await p.close();
  }
} finally {
  await b.close();
}
