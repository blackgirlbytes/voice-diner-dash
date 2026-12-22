import assert from "node:assert/strict";
export async function complete(page, table, other) {
  const step = (label) =>
    page.locator('#kitchen[data-action="' + label + '"]:enabled');
  const money = () => page.innerText("#money");
  const before = await money();
  await step("Send to chef").click();
  await step("Cooking").waitFor();
  await page.click("#pause");
  await page.click("#resume");
  await step("Pick up").click();
  await step("Serve").waitFor();
  if (other) {
    await other();
    assert.match(await page.innerText("#caption"), /That dish is for/);
  }
  assert.equal(await money(), before);
  await table();
  await page
    .getByText("$" + (Number(before.slice(1)) + 25), { exact: true })
    .waitFor({ timeout: 6000 });
}
// Seat a guest, wait for them to finish the menu, then take the order.
export async function order(page, table) {
  await table();
  await page
    .locator("#caption", { hasText: "ready to order" })
    .waitFor({ timeout: 15000 });
  await table();
  await page
    .locator('#kitchen[data-action="Send to chef"]:enabled')
    .waitFor({ timeout: 8000 });
}
// After eating, the guest leaves a tip; busing collects it.
export async function bus(page, table) {
  await page
    .locator("#caption", { hasText: "left a tip" })
    .waitFor({ timeout: 15000 });
  const before = Number((await page.innerText("#money")).slice(1));
  await table();
  await page
    .getByText("$" + (before + 10), { exact: true })
    .waitFor({ timeout: 8000 });
  // The plates stay in hand until they go in the tub.
  await page
    .locator('#kitchen[data-action="Drop dishes"]:enabled')
    .click({ timeout: 8000 });
  await page
    .locator('#kitchen[data-action="Seat a guest"]:enabled')
    .waitFor({ timeout: 8000 });
}
