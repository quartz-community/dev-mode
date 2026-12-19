import { test, expect } from "../../helpers/repro-fixture";
// short-permalinks: the copy button (beforeBody, so part of a popover preview) gets its click
// handler on `nav`. Quartz >= 5.6 fires `popover` when it adds a preview.

test("the short link button in a popover preview copies the link", async ({
  page,
  context,
  site,
  pageProblems,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(site.url());
  await page.locator('article a.internal[data-slug="note"]').hover();

  const button = page.locator(
    "body > .popover .popover-inner .short-permalink-copy",
  );
  await expect(button).toHaveCount(1);
  await button.click();
  await expect(button).toHaveClass(/copied/);
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toMatch(/\/s\/my-note$/);
  expect(pageProblems.all()).toEqual([]);
});

test("control: the page's own short link button copies the link", async ({
  page,
  context,
  site,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(site.url("note"));
  const button = page.locator(".page-header .short-permalink-copy");
  await button.click();
  await expect(button).toHaveClass(/copied/);
});
