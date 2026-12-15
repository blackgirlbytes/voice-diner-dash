import { complete } from "./check-service.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1152, height: 720 },
  });
  page.setDefaultTimeout(12000);
  await page.goto("http://127.0.0.1:5173/?level=american");
  const ready = async (port) => {
    await page.waitForURL("http://127.0.0.1:" + port + "/?level=american");
    await page.waitForSelector(port === 5174 ? ".booth" : "canvas");
    await page.waitForTimeout(600);
    assert.equal(await page.innerText("#money"), "$0");
    const clock = await page.locator(".left").boundingBox(),
      money = await page.locator(".right").boundingBox();
    assert.ok(money.x >= clock.x + clock.width);
  };
  await ready(5173);
  await page.screenshot({
    path: "/tmp/header.png",
    clip: { x: 0, y: 0, width: 500, height: 100 },
  });
  await page.click("#pause");
  await page.click("#switch-mode");
  await ready(5174);
  for (const mode of ["3D", "2D"]) {
    if (mode === "3D") await page.locator(".booth").first().click();
    else await page.mouse.click(414, 300);
    await complete(page, () =>
      mode === "3D"
        ? page.locator(".booth").first().click()
        : page.mouse.click(414, 300),
    );
    await page.getByText("$25", { exact: true }).waitFor();
    await page.click("#pause");
    await page.click("#switch-mode");
    await page.click("#resume");
    assert.equal(await page.innerText("#money"), "$25");
    await page.click("#pause");
    await page.click("#switch-mode");
    await page.click("#confirm-mode");
    await ready(mode === "3D" ? 5173 : 5174);
  }
} finally {
  await browser.close();
}
