import { complete, order, bus } from "./check-service.mjs";
import { chromium } from "playwright";
const b = await chromium.launch({ channel: "chrome" });
const page = await b.newPage({ viewport: { width: 1152, height: 720 } });
page.on("pageerror", console.error);
await page.goto("http://127.0.0.1:5173/?level=american");
await page.waitForTimeout(1100);
await page.screenshot({ path: "/tmp/sunny.png" });
await order(page, () => page.mouse.click(414, 300));
await complete(
  page,
  () => page.mouse.click(414, 300),
  () => page.mouse.click(947, 300),
);
await page.getByText("$25", { exact: true }).waitFor({ timeout: 3000 });
await bus(page, () => page.mouse.click(414, 300));
console.log("order, serve, tip and busing passed");
await page.click("#pause");
await page.click("#reset");
await page.getByText("$0", { exact: true }).waitFor({ timeout: 3000 });
for (const [width, height] of [
  [1280, 720],
  [1400, 600],
  [800, 720],
]) {
  await page.setViewportSize({ width, height });
  await page.waitForTimeout(350);
  await page.screenshot({ path: `/tmp/diner-${width}.png` });
  const table = () =>
    page.mouse.click(
      width / 2 - 247 * Math.min(width / 1760, height / 900),
      400 * Math.min(width / 1760, height / 900),
    );
  await order(page, table);
  await complete(page, table);
  await page.getByText("$25", { exact: true }).waitFor({ timeout: 6000 });
  await page.click("#pause");
  await page.click("#reset");
}
await b.close();
