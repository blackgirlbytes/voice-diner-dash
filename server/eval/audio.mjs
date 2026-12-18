import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
const tmp = fs.mkdtempSync(os.tmpdir() + "/bite-");
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
    "--enable-unsafe-swiftshader",
  ],
});
try {
  for (const text of [
    "Seat table two",
    "Could you bring the next person to table three",
    "Seat table four",
    "Show the first customer to booth number two",
    "Seat table one",
    "Find the next person a spot at table four",
  ]) {
    execFileSync("say", ["-o", tmp + "/voice.aiff", text]);
    execFileSync("afconvert", [
      "-f",
      "WAVE",
      "-d",
      "LEI16@16000",
      "-c",
      "1",
      tmp + "/voice.aiff",
      tmp + "/voice.wav",
    ]);
    let wav = fs.readFileSync(tmp + "/voice.wav");
    let pcm = wav.subarray(wav.indexOf("data") + 8);
    while (pcm.length > 2 && Math.abs(pcm.readInt16LE(pcm.length - 2)) < 250)
      pcm = pcm.subarray(0, -2);
    const page = await browser.newPage();
    page.setDefaultTimeout(11000);
    await page.route(/\/main\.ts(\?.*)?$/, async (route) => {
      const res = await route.fetch();
      await route.fulfill({
        response: res,
        body: (await res.text()).replace(
          "targets: player,",
          "targets: player, onUpdate:()=>{window.times.movement ??= performance.now()},",
        ),
      });
    });
    await page.addInitScript(() => {
      window.times = {};
      window.WebSocket = class extends WebSocket {
        constructor(...args) {
          super(...args);
          if (!this.url.includes(":8765/")) return;
          window.stream = (b) => super.send(b);
          this.addEventListener("message", (e) => {
            if (typeof e.data !== "string") return;
            const { type, text, actions } = JSON.parse(e.data);
            times[type] ??= performance.now();
            if (type === "final") times.transcript = text;
            if (actions) times.result = actions;
          });
        }
        send(data) {
          if (this.url.includes(":8765/")) {
            if (typeof data !== "string") return;
            if (JSON.parse(data).state?.line.length) window.queued = true;
          }
          super.send(data);
        }
      };
    });
    await page.goto("http://127.0.0.1:5173/?level=american");
    await page.waitForFunction(() => !!document.querySelector("#mic").onclick);
    await page.click("#mic");
    await page.waitForFunction(() => window.queued);
    const result = await page.evaluate(
      async (samples) => {
        const audio = new Uint8Array(samples);
        const start = performance.now();
        for (
          let i = 0;
          i < audio.length + 320000 && !times.movement;
          i += 640
        ) {
          await new Promise((r) =>
            setTimeout(r, start + i / 32 - performance.now()),
          );
          stream(
            i < audio.length ? audio.slice(i, i + 640) : new Uint8Array(640),
          );
          if (i < audio.length)
            times.end =
              performance.now() + Math.min(640, audio.length - i) / 32;
        }
        return times;
      },
      [...pcm],
    );
    console.log(text, result);
    fs.appendFileSync(
      new URL(
        process.argv[2] ? `audio-${process.argv[2]}.jsonl` : "audio.jsonl",
        import.meta.url,
      ),
      JSON.stringify({ text, ...result }) + "\n",
    );
    await page.close();
    if (!result.final) break;
  }
} finally {
  await browser.close();
  fs.rmSync(tmp, { recursive: true });
}
