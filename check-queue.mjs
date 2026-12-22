import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const port of [5173, 5174]) {
    const p = await browser.newPage({ viewport: { width: 1152, height: 720 } });
    p.setDefaultTimeout(10000);
    await p.context().addCookies([{name:"sunnyWin1",value:"1",url:"http://127.0.0.1:5173/"}]);
    await p.goto("http://127.0.0.1:" + port + "/?level=guyanese");
    const step = (label) =>
      p.locator('#kitchen[data-action="' + label + '"]:enabled');
    const tap = (i) =>
      port === 5173
        ? p.mouse.click(i === 0 ? 414 : 947, 300)
        : p.locator(".booth").nth(i).click();
    await step("Seat a guest").waitFor();
    await p.waitForTimeout(550);
    if (port === 5173) {
      // Seat both guests, let them read the menu, then take both orders.
      // The kitchen button re-enables once each guest is seated.
      await tap(0);
      await p.locator("#caption", { hasText: "Table 1 is reading" }).waitFor();
      await tap(1);
      await p.waitForTimeout(300);
      await step("Seat a guest").waitFor();
      await p.waitForTimeout(7500);
      await tap(0);
      await step("Send to chef").waitFor();
      await tap(1);
    } else {
      await tap(0);
      await step("Send to chef").waitFor();
      await tap(1);
    }
    await step("Send to chef").filter({ hasText: "Tables 1, 2" }).click();
    if (port === 5173) {
      // Both dishes come back in one trip, one in each hand.
      await step("Pick up")
        .filter({ hasText: "Tables 1, 2" })
        .click({ timeout: 20000 });
      await step("Serve").filter({ hasText: "Tables 1, 2" }).waitFor();
      await p.screenshot({ path: "/tmp/two-hands.png" });
      await tap(0);
      await p.getByText("$25", { exact: true }).waitFor();
      await step("Serve").filter({ hasText: "Table 2" }).waitFor();
      await tap(1);
      await p.getByText("$50", { exact: true }).waitFor();
    }
    for (const i of port === 5173 ? [] : [0, 1]) {
      await step("Pick up")
        .filter({ hasText: "Table " + (i + 1) })
        .click();
      await step("Serve").waitFor();
      if (i === 0)
        await p.screenshot({ path: "/tmp/tray-final" + port + ".png" });
      await tap(i);
      await p.getByText("$" + 25 * (i + 1), { exact: true }).waitFor();
    }
    assert.equal(await p.innerText("#money"), "$50");
    console.log(port, "two-ticket service passed");
    await p.close();
  }
} finally {
  await browser.close();
}
