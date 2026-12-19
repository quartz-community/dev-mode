import { test, expect } from "../../helpers/repro-fixture";
// bases-page: a ```base block's view tabs and sortable columns are set up on `nav`/`render`.
// In a popover preview (Quartz >= 5.6 fires `popover` when it adds one) they did nothing.

test("view tabs and column sorting work in a popover preview", async ({
  page,
  site,
  pageProblems,
}) => {
  await page.goto(site.url());
  await page.locator('article a.internal[data-slug="shelf"]').hover();

  const preview = page.locator("body > .popover .popover-inner");
  const tabs = preview.locator(".bases-view-tabs button");
  await expect(tabs).toHaveCount(2);
  await expect(preview.locator(".bases-view.is-active")).toHaveAttribute(
    "data-view-index",
    "0",
  );

  // sort by name, descending on the second click
  const header = preview.locator("th[data-sortable='true']").first();
  const names = preview.locator(
    ".bases-view.is-active tbody tr td:first-child",
  );
  await header.click();
  await header.click();
  await expect(names).toHaveText(["Two", "One"]);

  await tabs.nth(1).click();
  await expect(preview.locator(".bases-view.is-active")).toHaveAttribute(
    "data-view-index",
    "1",
  );
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
  // each tab points at its own panel in the preview, not at the page's ids
  const controls = await tabs.nth(1).getAttribute("aria-controls");
  await expect(preview.locator(`[id="${controls}"]`)).toHaveAttribute(
    "data-view-index",
    "1",
  );
  expect(pageProblems.all()).toEqual([]);
});

test("control: view tabs work on the page itself", async ({ page, site }) => {
  await page.goto(site.url("shelf"));
  const tabs = page.locator("article .bases-view-tabs button");
  await tabs.nth(1).click();
  await expect(page.locator("article .bases-view.is-active")).toHaveAttribute(
    "data-view-index",
    "1",
  );
});
