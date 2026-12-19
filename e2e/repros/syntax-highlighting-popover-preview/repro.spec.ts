import { test, expect } from "../../helpers/repro-fixture";
// syntax-highlighting: code blocks get a copy button on `nav`/`render`. A popover preview
// (Quartz >= 5.6 fires `popover` when it adds one) holds code blocks the page never set up.

test("a code block in a popover preview gets a working copy button", async ({
  page,
  context,
  site,
  pageProblems,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(site.url());
  await expect(page.locator("article pre")).toHaveCount(0);
  await page.locator('article a.internal[data-slug="code"]').hover();

  const preview = page.locator("body > .popover .popover-inner");
  await expect(preview.locator("pre")).toHaveCount(1);
  const button = preview.locator("pre > .clipboard-button");
  await expect(button).toHaveCount(1);

  await preview.locator("pre").hover();
  await button.click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe('console.log("copied from a preview");');

  // hovering again shows the same preview: still exactly one button
  await page.mouse.move(0, 0);
  await page.locator('article a.internal[data-slug="code"]').hover();
  await expect(preview.locator("pre > .clipboard-button")).toHaveCount(1);
  expect(pageProblems.all()).toEqual([]);
});

test("control: the page's own code block keeps one copy button", async ({
  page,
  site,
}) => {
  await page.goto(site.url("code"));
  await expect(page.locator("article pre > .clipboard-button")).toHaveCount(1);
});
