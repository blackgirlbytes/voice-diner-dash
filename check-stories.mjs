import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const stories = JSON.parse(readFileSync("stories.json"));
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const port of [5173, 5174]) {
    const page = await browser.newPage();
    const base = "http://127.0.0.1:" + port + "/";
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => {
      window.reads = 0;
      Object.defineProperty(window, "WebSocket", { value: undefined });
      Object.defineProperty(window, "speechSynthesis", {
        value: {
          getVoices: () => [{ lang: "en-US" }],
          cancel() {},
          speak(u) {
            window.reads++;
            u.onstart();
            u.onboundary({ charIndex: u.text.indexOf(" ") + 1 });
          },
        },
      });
    });
    await page.goto(base + "?level=guyanese");
    await page.waitForSelector("#start");
    assert.equal(await page.locator("#stops button:disabled").count(), 30);
    await page
      .context()
      .addCookies(
        Array.from({ length: 31 }, (_, i) => ({
          name: "sunnyWin" + i,
          value: "1",
          url: base,
        })),
      );
    await page.reload();
    await page.waitForSelector("#start");
    const seen = await page.evaluate(() => {
      const found = {};
      let clicks = 0;
      const listen = document.querySelector("#listen");
      function checkSilent() {
        if (window.reads !== clicks || document.querySelector(".spoken") ||
            listen.textContent !== "Read aloud")
          throw Error("Expected silent story until Read aloud is pressed");
      }
      for (const stop of document.querySelectorAll("#stops button")) {
        stop.click();
        checkSilent();
        for (const choice of document.querySelectorAll("#choices button")) {
          choice.click();
          checkSilent();
          listen.click();
          clicks++;
          if (
            !document.querySelector("#feature svg") ||
            !document.querySelector(".spoken")
          )
            throw Error("Missing illustration or highlight");
          found[choice.textContent] = document
            .querySelector("#story")
            .textContent.trim();
        }
        document.querySelector("#back-map").click();
      }
      return found;
    });
    assert.deepEqual(seen, stories);
    assert.equal(Object.keys(seen).length, 124);
    assert.deepEqual(errors, []);
    console.log(port, "all story cards and map lock passed");
    await page.close();
  }
} finally {
  await browser.close();
}
