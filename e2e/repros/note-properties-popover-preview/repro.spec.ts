import { test, expect } from "../../helpers/repro-fixture";
// note-properties: the reader's collapsed/expanded choice (localStorage) is applied to the
// properties view on `nav`/`render`. A popover preview (Quartz >= 5.6 fires `popover` when it
// adds one) showed the build's default instead, without the is-collapsed class.

test("a popover preview shows the properties view collapsed when the reader collapsed it", async ({
  page,
  site,
  pageProblems,
}) => {
  await page.goto(site.url());
  const mine = page.locator(".page-header details.note-properties");
  await mine.locator("summary").click();
  await expect(mine).toHaveClass(/is-collapsed/);

  await page.locator('article a.internal[data-slug="other"]').hover();
  const preview = page.locator(
    "body > .popover .popover-inner details.note-properties",
  );
  await expect(preview).toHaveCount(1);
  await expect(preview).toHaveClass(/is-collapsed/);
  expect(await preview.evaluate((el) => (el as HTMLDetailsElement).open)).toBe(
    false,
  );

  // opening it there keeps the class in step
  await preview.locator("summary").click();
  await expect(preview).not.toHaveClass(/is-collapsed/);
  expect(pageProblems.all()).toEqual([]);
});
