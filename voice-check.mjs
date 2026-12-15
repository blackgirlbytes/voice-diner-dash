import { chromium } from "playwright";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const poutine = process.argv.includes("--poutine");
const folder = mkdtempSync(join(tmpdir(), "diner-"));
const focus = join(folder, "focus.aiff"),
  send = join(folder, "send.aiff"),
  pickup = join(folder, "pickup.aiff"),
  serve = join(folder, "serve.aiff"),
  mic = join(folder, "mic.wav");
execFileSync("say", ["-o", focus, poutine ? "Table three." : "Table one."]);
execFileSync("say", [
  "-o",
  serve,
  poutine ? "Serve the poutine." : "Serve the pastrami.",
]);
execFileSync("say", ["-o", send, "Send to chef."]);
execFileSync("say", ["-o", pickup, "Pick up."]);
execFileSync("ffmpeg", [
  "-loglevel",
  "error",
  "-i",
  focus,
  "-i",
  send,
  "-i",
  pickup,
  "-i",
  serve,
  "-filter_complex",
  "[0:a]adelay=1800,apad=pad_dur=6[a];[1:a]apad=pad_dur=5[b];[2:a]apad=pad_dur=2[c];[3:a]apad=pad_dur=4[d];[a][b][c][d]concat=n=4:v=0:a=1",
  "-ar",
  "48000",
  "-ac",
  "1",
  mic,
]);
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
    "--use-file-for-fake-audio-capture=" + mic,
  ],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
  });
  page.on("pageerror", console.error);
  let audioBytes = 0;
  page.on("websocket", (socket) => {
    if (socket.url().startsWith("ws://127.0.0.1:8765"))
      socket.on("framereceived", ({ payload }) => {
        if (Buffer.isBuffer(payload)) audioBytes += payload.length;
      });
  });
  if(poutine) await page.context().addCookies([{name:"sunnyWin0",value:"1",url:"http://127.0.0.1:5173/"}]);
  await page.goto(
    "http://127.0.0.1:5173/" + (poutine ? "?level=canadian" : "?level=american"),
  );
  await page.waitForSelector("canvas");
  await page.click("#mic");
  await page.getByText(/Say “Send to chef/).waitFor({ timeout: 14000 });

  await page.getByText("$25", { exact: true }).waitFor({ timeout: 22000 });
  assert.ok(audioBytes > 16000, "Expected spoken order audio");
  await page.click("#pause");
  assert.equal(await page.getAttribute("#mic", "aria-pressed"), "false");
} finally {
  await browser.close();
  rmSync(folder, { recursive: true, force: true });
}
