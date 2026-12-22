// Plays a short match between two browsers. Starts its own servers, so it
// can run beside a real game.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { chromium } from "playwright";
import { order } from "./check-service.mjs";
const env = {
  ...process.env,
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
  await shot(ann, "map");
  await ann.click("#challenge");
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
  await bo.getByLabel("Your name").fill("Bo");
  await bo.getByLabel("Match code").fill("0000");
  await bo.getByRole("button", { name: "Join match" }).click();
  await bo.getByText("No match has that code").waitFor();
  await bo.goto(home + "?match=" + code);
  await bo.getByRole("button", { name: "Join match" }).click();
  await card(bo, "Bo vs Ann <b>");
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
  console.log("live view, scores and shared clock passed");

  await ann.waitForFunction(
    () => document.querySelector("dialog.match")?.open,
    null,
    { timeout: 40000 },
  );
  await Promise.all([card(ann, "Ann <b> wins!"), card(bo, "Ann <b> wins!")]);
  assert.equal(await bo.innerText("#time"), "0:00");
  await shot(bo, "over");
  await bo.getByRole("button", { name: "Rematch" }).click();
  await ann.getByText("Bo wants a rematch").waitFor();
  await ann.getByRole("button", { name: "Rematch" }).click();
  await playing(ann);
  assert.equal(await ann.innerText("#money"), "$0");
  console.log("winner and rematch passed");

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
} finally {
  await browser?.close();
  children.forEach((c) => c.kill());
}
