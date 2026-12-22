import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  let server;
  const frames = [];
  await page.routeWebSocket("ws://127.0.0.1:8765/**", (socket) => {
    server = socket;
    socket.onMessage((data) => frames.push(data));
  });
  await page.goto("http://127.0.0.1:5173/?level=american");
  await page.waitForSelector("#kitchen[data-action]");
  await page.evaluate(() => {
    const devices = navigator.mediaDevices;
    const getMedia = devices.getUserMedia.bind(devices);
    window.tracks = [];
    devices.getUserMedia = async (options) => {
      const stream = await getMedia(options);
      window.tracks.push(...stream.getAudioTracks());
      return stream;
    };
  });
  const trackStates = () =>
    page.evaluate(() => window.tracks.map((t) => t.readyState));
  const mic = page.locator("#mic");
  const state = (on) => page.waitForSelector('#mic[aria-pressed="' + on + '"]');
  const down = () => page.keyboard.down("Space");
  const up = () => page.keyboard.up("Space");
  await down();
  await state(true);
  await down();
  await page.waitForTimeout(1150);
  await up();
  await state(false);
  server.send(JSON.stringify({ type: "ready" }));
  await page.getByText("Connecting…").waitFor({ state: "hidden" });
  await page.waitForTimeout(150);
  assert.deepEqual(await trackStates(), ["ended"]);
  assert.ok(frames.some((frame) => frame.some(Boolean)));
  const count = frames.length;
  server.send(JSON.stringify({ type: "partial", text: "Seat table one" }));
  await page.getByText("Seat table one", { exact: true }).waitFor();
  await page.waitForTimeout(150);
  assert.equal(frames.length, count);
  await down();
  await state(true);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await state(false);
  await up();
  assert.deepEqual(await trackStates(), ["ended", "ended"]);
  await mic.click();
  await state(true);
  await page.keyboard.press("Space");
  assert.equal(await mic.getAttribute("aria-pressed"), "true");
  assert.deepEqual(await trackStates(), ["ended", "ended", "live"]);
  await mic.click();
  await state(false);
  await page.keyboard.press("Space");
  await page.waitForTimeout(250);
  assert.equal((await page.textContent("#mic-label")).trim(), "Enable voice");
  await page.click("#pause");
  await down();
  assert.equal((await page.textContent("#mic-label")).trim(), "Enable voice");
  await up();
  console.log(
    "Space hold, release, delayed response, blur, click toggle and pause passed",
  );
} finally {
  await browser.close();
}
