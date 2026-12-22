import { chromium } from "playwright";
import assert from "node:assert/strict";
import { order, bus } from "./check-service.mjs";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1152, height: 720 } });
  p.on("pageerror", (e) => {
    console.error(e);
    process.exitCode = 1;
  });
  p.setDefaultTimeout(10000);
  const home = process.env.SITE ?? "http://127.0.0.1:5173/";
  await p.goto(home);
  await p.click("#solo");
  await p.getByText("Let’s go").click();
  await p.waitForSelector("#start");
  await p.goto(home + "?level=american");
  const step = (label) =>
    p.locator('#kitchen[data-action="' + label + '"]:enabled');
  await step("Seat a guest").waitFor();
  const table = async () => {
    await p.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    await p.mouse.click(414, 300);
  };
  await order(p, table);
  await step("Send to chef").click();
  await step("Cooking").waitFor();
  await p.click("#pause");
  const left = await p.innerText("#time");
  await p.click("#save-quit");
  await p.click("#solo");
  await p.getByText("Continue game").waitFor();
  await p.screenshot({ path: "/tmp/solo-saved.png" });
  await p.getByText("Continue game").click();
  await step("Cooking").waitFor();
  assert.equal(await p.innerText("#time"), left);
  await step("Pick up").click();
  await step("Serve").waitFor();
  await p.reload();
  await step("Serve").waitFor();
  await table();
  await p.getByText("$25", { exact: true }).waitFor();
  await p.reload();
  await p.getByText("$25", { exact: true }).waitFor();
  await bus(p, table);
  await p.click("#pause");
  await p.click("#reset");
  await p.getByText("$0", { exact: true }).waitFor();
  assert.equal(await p.innerText("#time"), "3:00");
  assert.equal(
    await p.evaluate(() => localStorage.getItem("bite-blitz-shift")),
    null,
  );
  await p.click("#pause");
  await p.click("#discard");
  await p.waitForURL(home);
  console.log(
    "Solo save, cooking, held plate, earnings, tip and restart passed",
  );
} finally {
  await browser.close();
}
