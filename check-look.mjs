// Creates a character and checks that it's kept and reaches the diner.
import assert from "node:assert/strict";
import { chromium } from "playwright";
const site = process.env.SITE ?? "http://127.0.0.1:5173/";
const shots = process.env.SHOTS;
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
  });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e));
  const shot = (name) =>
    shots && page.screenshot({ path: `${shots}/look-${name}.png` });
  const tab = (name) =>
    page.locator(".groups button", { hasText: name }).click();
  const pick = (part, value) =>
    page.locator(`input[name=${part}][value="${value}"]`).check();
  const saved = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem("bite-blitz-look")));
  const mirror = () => page.locator(".mirror div").innerHTML();

  // An unreadable save falls back to the standard look.
  await page.goto(site);
  await page.evaluate(() => localStorage.setItem("bite-blitz-look", "{oops"));
  await page.reload();
  await page.click("#look");
  assert.ok(await page.locator("input[value=Rizel]").isChecked());
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  // Backing out keeps the first-game step for next time.
  await page.click("#solo");
  await page.getByText("Back", { exact: true }).click();
  assert.equal(await saved(), null);
  await page.click("#solo");
  await pick("character", "Marcus");
  await tab("Hair");
  assert.ok(await page.locator('input[value="Flat top"]').isChecked());
  await pick("hair", "Braids");
  // A restyled character is still themselves, in their new hair.
  await tab("Character");
  assert.ok(await page.locator("input[value=Marcus]").isChecked());
  assert.equal(await page.innerText(".mirror b"), "Marcus");
  await tab("Hair");
  assert.ok(await page.locator("input[value=Braids]").isChecked());
  // Every option draws, and changes the picture.
  for (const name of ["Character", "Face", "Hair", "Clothes", "Extras"]) {
    await tab(name);
    await shot(name);
    const all = await page
      .locator(".parts input")
      .evaluateAll((nodes) => nodes.map((n) => [n.name, n.value]));
    const seen = {};
    for (const [part, value] of all) {
      if (part === "hatColor") continue;
      await pick(part, value);
      const drawing = await mirror();
      assert.ok(!/undefined|NaN/.test(drawing), part + " " + value);
      (seen[part] ??= new Set()).add(drawing);
    }
    for (const part in seen)
      assert.equal(
        seen[part].size,
        all.filter(([p]) => p === part).length,
        part + " has options that look the same",
      );
  }
  await page.getByText("Surprise me").click();
  assert.equal(await page.innerText(".mirror b"), "Walt");
  await tab("Face");
  await pick("beard", "Beard");
  await tab("Hair");
  await pick("hair", "Afro");
  await tab("Clothes");
  await pick("outfit", "Hoodie");
  await pick("outfitColor", "Purple");
  await tab("Extras");
  await pick("hat", "Cap");
  await pick("hatColor", "Yellow");
  // Keyboard: arrow keys move between options without losing focus.
  await page.locator("input[name=glasses]:checked").focus();
  await pick("glasses", "None");
  await page.keyboard.press("ArrowRight");
  assert.equal(
    await page.evaluate(() => document.activeElement.value),
    "Round",
  );
  await page.getByText("Let’s go").click();
  await page.waitForSelector("#atlas");
  const look = await saved();
  assert.equal(look.outfit, "Hoodie");
  assert.equal(look.glasses, "Round");

  // The choice is there next time, and the first-game step isn't.
  await page.goto(site);
  await shot("title");
  await page.click("#look");
  assert.ok(await page.locator("input[value=Walt]").isChecked());
  await tab("Face");
  assert.ok(await page.locator("input[value=Beard]").isChecked());
  await tab("Character");
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height });
    await shot(String(width));
    for (const selector of [".customize .done", ".mirror", ".parts"]) {
      const box = await page.locator(selector).boundingBox();
      assert.ok(
        box.x >= 0 &&
          box.x + box.width <= width &&
          box.y >= 0 &&
          box.y + box.height <= height &&
          box.height > 40 - (selector === ".customize .done" ? 15 : 0),
        `${selector} at ${width}: ${JSON.stringify(box)}`,
      );
    }
    assert.ok(
      await page
        .locator(".wardrobe")
        .evaluate((node) => node.scrollWidth <= node.clientWidth),
    );
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.click(".customize .done");
  await page.click("#solo");
  await page.waitForSelector("#atlas");
  await page.goto(site + "?level=american");
  await page.waitForSelector("#kitchen[data-action]");
  await page.waitForTimeout(700);
  await shot("diner");

  // An invited friend picks a look, then lands on the join card.
  const friend = await (await browser.newContext()).newPage();
  friend.setDefaultTimeout(8000);
  await friend.goto(site + "?match=ABCD");
  await friend.getByText("Let’s go").click();
  assert.equal(await friend.getByLabel("Match code").inputValue(), "ABCD");
  await friend.getByRole("button", { name: "Change your look" }).last().click();
  await friend.click(".customize .done");
  assert.equal(await friend.getByLabel("Match code").inputValue(), "ABCD");
  assert.deepEqual(errors, []);
  console.log("character choices, saving, layouts, diner and invite passed");
} finally {
  await browser.close();
}
