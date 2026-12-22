import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(7000);
  await page.goto("http://127.0.0.1:5173/");
  for (const [width, height] of [
    [1280, 720],
    [390, 844],
    [844, 390],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForSelector("#solo");
    for (const selector of ["#solo", "#challenge", "#look", "#settings"]) {
      const box = await page.locator(selector).boundingBox();
      assert.ok(
        box.x >= 0 &&
          box.x + box.width <= width &&
          box.y + box.height <= height,
        selector + " at " + width,
      );
    }
  }
  await page.click("#settings");
  await page.getByLabel("Multiplayer name").fill("Sam");
  await page.getByLabel("Guest arrival bell").selectOption("off");
  await page.getByText("Save", { exact: true }).click();
  // The first game starts with choosing a look.
  await page.click("#challenge");
  await page.getByText("Let’s go").click();
  assert.equal(await page.getByLabel("Your name").inputValue(), "Sam");
  assert.equal(await page.getByRole("combobox").count(), 0);
  await page.getByText("Back to menu").click();
  await page.click("#solo");
  await page.waitForSelector("#start");
  assert.equal(await page.locator("#stops button:enabled").count(), 1);
  await page.click("#home");
  await page.click("#solo");
  await page.click("#start");
  assert.equal(await page.innerText("#food-name"), "Bagel and lox");
  await page.click("#begin");
  await page.waitForSelector("#kitchen[data-action]");
  await page.click("#pause");
  await page.click("#levels");
  await page.click(".map-link");
  await page.waitForSelector("#atlas");
  console.log(
    "Title layouts, settings, challenge, map, story and shift passed",
  );
} finally {
  await browser.close();
}
