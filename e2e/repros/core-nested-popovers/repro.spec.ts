import { test, expect } from "../../helpers/repro-fixture";

// Popovers can be nested, as in Obsidian Publish: hovering an internal link inside a preview opens
// that page's preview too, and the first one stays open while the pointer is in either.

const preview = (path: string) => `body .popover[id="popover-/${path}"]`;

test("hovering a link inside a preview opens a nested preview", async ({
  page,
  site,
  pageProblems,
}) => {
  await page.goto(site.url(""));
  await page.locator("article a.internal", { hasText: "alpha" }).hover();
  const alpha = page.locator(preview("alpha"));
  await expect(alpha).toBeVisible();
  await expect(alpha).toContainText("Alpha links on to");

  // the pointer moves into the preview, onto its link
  await alpha.locator("a.internal", { hasText: "beta" }).hover();
  const beta = page.locator(preview("beta"));
  await expect(beta).toBeVisible();
  await expect(beta).toContainText("Beta content, two levels down.");

  // moving into the nested preview keeps both open
  await beta.locator(".popover-inner").hover();
  await page.waitForTimeout(500);
  await expect(beta).toBeVisible();
  await expect(alpha).toBeVisible();

  // leaving both closes both
  await page.mouse.move(5, 5);
  await expect(beta).toBeHidden();
  await expect(alpha).toBeHidden();
  expect(pageProblems.all()).toEqual([]);
});

test("back in the parent preview, the nested one closes", async ({
  page,
  site,
}) => {
  await page.goto(site.url(""));
  await page.locator("article a.internal", { hasText: "alpha" }).hover();
  const alpha = page.locator(preview("alpha"));
  await alpha.locator("a.internal", { hasText: "beta" }).hover();
  const beta = page.locator(preview("beta"));
  await expect(beta).toBeVisible();
  await beta.locator(".popover-inner").hover();

  // a point in alpha's box that beta doesn't cover
  const point = await page.evaluate(() => {
    const a = document
      .getElementById("popover-/alpha")!
      .querySelector(".popover-inner")!;
    const r = a.getBoundingClientRect();
    for (let y = r.top + 4; y < r.bottom; y += 6)
      for (let x = r.left + 4; x < r.right; x += 12) {
        const at = document.elementFromPoint(x, y);
        if (
          at?.closest(".popover")?.id === "popover-/alpha" &&
          !at.closest("a")
        )
          return { x, y };
      }
    return null;
  });
  expect(point, "part of alpha's preview is uncovered").not.toBeNull();
  await page.mouse.move(point!.x, point!.y, { steps: 8 });
  await expect(beta).toBeHidden();
  await expect(alpha).toBeVisible();
});

test("nested previews work after an SPA navigation, and fire the popover event", async ({
  page,
  site,
}) => {
  await page.goto(site.url(""));
  await page.evaluate(() => {
    (window as unknown as { popoverIds: string[] }).popoverIds = [];
    document.addEventListener("popover", (e) =>
      (window as unknown as { popoverIds: string[] }).popoverIds.push(
        (e as CustomEvent<{ element: HTMLElement }>).detail.element.id,
      ),
    );
  });
  // to alpha and back, without reloading
  await page.locator("article a.internal", { hasText: "alpha" }).click();
  await expect(page).toHaveURL(/alpha/);
  await page.goBack();
  await expect(page.locator("article").first()).toContainText("Start at");

  await page.locator("article a.internal", { hasText: "alpha" }).hover();
  const alpha = page.locator(preview("alpha"));
  await expect(alpha).toBeVisible();
  await alpha.locator("a.internal", { hasText: "beta" }).hover();
  await expect(page.locator(preview("beta"))).toBeVisible();
  expect(
    await page.evaluate(
      () => (window as unknown as { popoverIds: string[] }).popoverIds,
    ),
  ).toContain("popover-/beta");
});

test("control: a first-level preview opens", async ({ page, site }) => {
  await page.goto(site.url(""));
  await page.locator("article a.internal", { hasText: "alpha" }).hover();
  await expect(page.locator(preview("alpha"))).toBeVisible();
});
