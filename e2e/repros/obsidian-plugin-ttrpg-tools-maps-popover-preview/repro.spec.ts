import { test, expect } from "../../helpers/repro-fixture";
import { blockExternalNetwork } from "../../helpers/offline";

// obsidian-plugin-ttrpg-tools-maps: maps are built on `nav`/`render`, so a ```zoommap block in a
// popover preview stayed an empty box. Quartz >= 5.6 fires `popover` when it adds a preview.

test("a map in a popover preview is built", async ({
  page,
  site,
  pageProblems,
}) => {
  await blockExternalNetwork(page, site);
  await page.goto(site.url());
  const link = page.locator('article a.internal[data-slug="world-map"]');
  await link.hover();

  const preview = page.locator("body > .popover .popover-inner");
  const root = preview.locator(".ttrpg-map-root");
  await expect(root).toHaveCount(1);
  await expect(root).toHaveAttribute("data-qz-ttrpg-map-inited", "true");
  await expect(root).toHaveClass(/\bzm-root\b/);
  await expect
    .poll(() =>
      root
        .locator("img.zm-image")
        .evaluate((i: HTMLImageElement) => i.naturalWidth),
    )
    .toBe(800);
  await expect(root.locator(".zm-marker")).toHaveCount(2);

  // hovering again reuses the preview: still one map
  await page.mouse.move(0, 0);
  await link.hover();
  await expect(root).toHaveClass(/\bzm-root\b/);

  // navigating away removes the preview (and destroys its map) without errors
  await link.click();
  await expect(page).toHaveTitle(/^World Map/);
  await expect(page.locator("article .zm-root")).toHaveCount(1);
  await expect(page.locator(".popover .ttrpg-map-root")).toHaveCount(0);
  expect(pageProblems.all()).toEqual([]);
});
