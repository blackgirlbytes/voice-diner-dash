import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--enable-unsafe-swiftshader",
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
try {
  for (const port of [5173, 5174]) {
    const page = await browser.newPage();
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.routeWebSocket(/:876[56]\//, (ws) => {
      ws.onMessage((data) => {
        if (typeof data !== "string") return;
        const event = JSON.parse(data);
        if (event.type === "state") state = event.state;
        if (event.type === "resume") resumed = event.turns;
        if (event.type === "order") {
          orders.push(event.table + 1);
          ws.send(JSON.stringify({ type: "done" }));
        }
      });
      socket = ws;
      setTimeout(
        () => ws.send(JSON.stringify({ type: "ready", managed: true })),
        100,
      );
    });
    let state,
      socket,
      resumed,
      orders = [];
    const wait = async (fn) => {
      for (let i = 0; i < 200; i++) {
        if (fn()) return;
        await page.waitForTimeout(60);
      }
      console.log(
        await page.innerText("#caption"),
        await page.innerText("#mic"),
        !!socket,
      );
      throw Error(fn.toString() + JSON.stringify({ state, errors, orders }));
    };
    const command = (said, action) => {
      socket.send(
        JSON.stringify({
          type: "actions",
          actions: [action],
          turn: { said, requested: [action], reply: "" },
        }),
      );
    };
    const enable = async () => {
      state = undefined;
      await page.waitForFunction(
        () => !!document.querySelector("#mic").onclick,
      );
      await page.click("#mic");
      await wait(() => state?.line.length);
    };
    await page.goto("http://127.0.0.1:" + port + "/?level=american");
    if (port === 5174) await page.waitForSelector(".booth");
    await enable();
    const id = state.line[0].id;
    command("Seat table two", { do: "seat", table: 2, guest: id });
    await wait(() => state.escort?.id === id);
    command("Actually put her at table four", {
      do: "redirect",
      guest: id,
      table: 4,
    });
    await wait(() => orders.length === 1);
    assert.deepEqual(orders, [4]);
    assert.equal(state.tables[3].id, id);
    assert.equal(state.tables[1].status, "empty");
    await page.click("#pause");
    await page.click("#resume");
    await enable();
    assert.equal(resumed.length, 2);
    assert.equal(state.tables[3].id, id);
    command("Repeat her order", { do: "repeat", guest: id, table: 4 });
    await wait(() => orders.length === 2);
    assert.deepEqual(orders, [4, 4]);
    await page.click("#pause");
    resumed = undefined;
    await page.click("#reset");
    await page.waitForTimeout(1200);
    if (port === 5174) await page.waitForSelector(".booth");
    await enable();
    assert.equal(resumed, undefined);
    assert.ok(state.tables.every((t) => t.status === "empty"));
    assert.deepEqual(errors, []);
    console.log(port, "redirect, order, pause, repeat and reset passed");
    await page.close();
  }
} finally {
  await browser.close();
}
