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
