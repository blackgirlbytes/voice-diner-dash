// Plays a short match between two browsers. Starts its own servers, so it
// can run beside a real game.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { chromium } from "playwright";
import { order } from "./check-service.mjs";
const env = {
  ...process.env,
  BITE_BLITZ_TOURS: ":memory:",
  BITE_BLITZ_MATCH_PORT: "8777",
  BITE_BLITZ_MATCH_SECONDS: "32",
};
// Set SITE to test a running lobby instead of the dev server.
const site = process.env.SITE;
const children = site
  ? []
  : [
      spawn(".venv/bin/python", ["server/match.py"], { env }),
      spawn(
        "node_modules/.bin/vite",
        ["--host", "127.0.0.1", "--port", "5183", "--strictPort"],
        { env },
      ),
    ];
const shots = process.env.SHOTS;
let browser;
try {
  await Promise.all(children.map((c) => once(c.stdout, "data")));
  const home = site ?? "http://127.0.0.1:5183/";
  browser = await chromium.launch({ channel: "chrome" });
  const open = async () => {
    const context = await browser.newContext({
      viewport: { width: 1152, height: 720 },
    });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.on("pageerror", (e) => {
      console.error(e);
      process.exitCode = 1;
    });
    return page;
  };
  const [ann, bo] = await Promise.all([open(), open()]);
  const shot = (page, name) =>
    shots && page.screenshot({ path: `${shots}/${name}.png` });
  const card = (page, text) =>
    page.locator("dialog.match h2", { hasText: text }).waitFor();

  const playing = (page) =>
    page.waitForFunction(
      () =>
        document.querySelector("#rival:not([hidden])") &&
        !document.querySelector("dialog.match").open,
    );

  await ann.goto(home);
  await shot(ann, "title");
  await ann.click("#challenge");
  await ann.getByText("Marcus", { exact: true }).click();
  await ann.getByText("Let’s go").click();
  await ann.getByLabel("Your name").fill("Ann <b>");
  await shot(ann, "challenge");
  await ann.getByRole("button", { name: /Start a match/ }).click();
  await card(ann, "Invite a friend");
  await shot(ann, "invite");
  const code = await ann.innerText(".big-code");
  assert.match(code, /^[A-Z2-9]{4}$/);

  // A wrong code explains itself; the invite link then works.
  await bo.goto(home);
  await bo.click("#challenge");
  await bo.getByText("Let’s go").click();
  await bo.getByText("Join with code").click();
  await bo.getByLabel("Your name").fill("Bo");
  await bo.getByLabel("Match code").fill("0000");
  await bo.getByRole("button", { name: "Join match" }).click();
  await bo.getByText("No match has that code").waitFor();
  await bo.goto(home + "?match=" + code);
  await bo.getByRole("button", { name: "Join match" }).click();
  await card(bo, "Bo vs Ann <b>");
  for (const page of [ann, bo]) {
    await page.locator(".destination", { hasText: "Brooklyn" }).waitFor();
    await page.locator(".tour-map").waitFor();
  }
  await shot(ann, "shared-map");
  console.log("create, wrong code and invite link passed");

  await ann.getByRole("button", { name: "I’m ready" }).click();
  await bo.getByText("is ready.").waitFor();
  await bo.getByRole("button", { name: "I’m ready" }).click();
  await ann.locator(".count").waitFor();
  await Promise.all([playing(ann), playing(bo)]);
  // Ann serves a table while Bo watches.
  const table = () => ann.mouse.click(414, 300);
  await order(ann, table);
  await bo.locator("#rival img[src]").waitFor();
  const step = (label) =>
    ann.locator('#kitchen[data-action="' + label + '"]:enabled');
  await step("Send to chef").click();
  // The clock keeps running behind the leave card.
  await ann.click("#pause");
  await ann.getByRole("button", { name: "Keep playing" }).click();
  await step("Pick up").click();
  await step("Serve").waitFor();
  await table();
  await bo.locator("#rival span", { hasText: "$25" }).waitFor();
  await shot(bo, "playing");
  await bo.click("#rival");
  await bo.waitForTimeout(700);
  await bo.waitForFunction(() => {
    const panel = document.querySelector("#rival canvas");
    if (!panel || panel.getBoundingClientRect().bottom !== innerHeight)
      return false;
    // The floor at the bottom should contain alternating light and dark tiles.
    const row = panel
      .getContext("2d")
      .getImageData(0, panel.height - 20, 150, 1).data;
    const green = row.filter((_, i) => i % 4 === 1);
    return Math.max(...green) - Math.min(...green) > 25;
  });
  await shot(bo, "split");
  const width = await bo.evaluate(
    () => document.querySelector("#rival img").naturalWidth,
  );
  assert.ok(width > 440, "The side by side view should be sharper");
  const clocks = await Promise.all(
    [ann, bo].map(async (p) =>
      Number((await p.innerText("#time")).split(":")[1]),
    ),
  );
  assert.ok(Math.abs(clocks[0] - clocks[1]) <= 1, "Clocks differ: " + clocks);
  for (const width of [390, 1440, 1152]) {
    await bo.setViewportSize({ width, height: 720 });
    await bo.waitForFunction(() => {
      const canvas = document.querySelector("#rival canvas");
      return (
        canvas.width === canvas.clientWidth &&
        canvas.width === document.querySelector("#rival").clientWidth
      );
    });
  }
  console.log("live view, scores and shared clock passed");

  await ann.waitForFunction(
    () => document.querySelector("dialog.match")?.open,
    null,
    { timeout: 40000 },
  );
  await Promise.all([card(ann, "Ann <b> wins!"), card(bo, "Ann <b> wins!")]);
  assert.equal(await bo.innerText("#time"), "0:00");
  await shot(bo, "over");
  await ann.getByText("Montréal unlocked!").waitFor();
  await bo.locator(".standings", { hasText: "1 – 0" }).waitFor();
  await ann.getByRole("button", { name: "Next stop" }).click();
  await bo.getByRole("button", { name: "Rematch" }).click();
  await ann.getByText("Bo wants a rematch").waitFor();
  await ann.getByRole("button", { name: "Rematch" }).click();
  await playing(ann);
  assert.equal(await ann.innerText("#money"), "$0");
  console.log("winner and rematch passed");

  // A restart needs matching votes and preserves the tour.
  const pauseBoth = async () => {
    await ann.click("#pause");
    await ann.getByText("Pause match", { exact: true }).click();
    await card(bo, "Match paused");
  };
  const vote = (page, name) =>
    page
      .locator("dialog.match")
      .getByRole("button", { name, exact: true })
      .click();
  await pauseBoth();
  await vote(ann, "Restart shift");
  await vote(bo, "Resume");
  await ann.getByText("Bo chose", { exact: false }).waitFor();
  await vote(bo, "Restart shift");
  await Promise.all([playing(ann), playing(bo)]);
  await order(ann, table);
  await step("Send to chef").click();
  await step("Cooking").waitFor();
  await pauseBoth();
  await vote(ann, "Save & quit");
  await vote(bo, "Save & quit");
  for (const page of [ann, bo]) {
    await card(page, "Match saved");
    await vote(page, "Back to menu");
    await page.waitForURL(home);
  }
  await bo.click("#challenge");
  await bo.locator(".rivalries button").click();
  await card(bo, "Invite a friend");
  await ann.goto(home + "?match=" + (await bo.innerText(".big-code")));
  await vote(ann, "Join match");
  await bo.getByText(/Saved shift/).waitFor();
  for (const page of [ann, bo]) await vote(page, "I’m ready");
  await Promise.all([playing(ann), playing(bo)]);
  await step("Cooking").waitFor();
  await step("Pick up").waitFor();
  console.log(
    "shared restart, saved clock, rivalry list and kitchen recovery passed",
  );

  // A reload keeps the seat; leaving hands over the win.
  await bo.reload();
  await playing(bo);
  await bo.click("#pause");
  await bo.locator("dialog.match").getByText("Leave match").click();
  await card(ann, "Ann <b> wins!");
  await ann.getByText("Your opponent left").waitFor();
  assert.equal(
    (await ann.context().cookies()).filter((c) => c.name.startsWith("sunnyWin"))
      .length,
    0,
  );
  console.log("reload and leaving passed");

  // The pair's unlocked stop follows them even if they switch hosts.
  await bo.waitForURL(home);
  await ann.getByRole("button", { name: "Back to menu" }).click();
  await ann.waitForURL(home);
  await bo.click("#challenge");
  await bo.getByRole("button", { name: "Start a match" }).click();
  await card(bo, "Invite a friend");
  await ann.goto(home + "?match=" + (await bo.innerText(".big-code")));
  await ann.getByRole("button", { name: "Join match" }).click();
  for (const page of [ann, bo]) {
    await page.locator(".destination", { hasText: "Montréal" }).waitFor();
    await page.locator(".standings", { hasText: "0 – 1" }).waitFor();
    assert.equal(new URL(page.url()).searchParams.get("level"), "canadian");
  }
  console.log("saved stop and wins with reversed hosts passed");
} finally {
  await browser?.close();
  children.forEach((c) => c.kill());
}
