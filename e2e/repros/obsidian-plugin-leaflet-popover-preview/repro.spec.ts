import { test, expect } from "../../helpers/repro-fixture";
import { blockExternalNetwork } from "../../helpers/offline";
// obsidian-plugin-leaflet: maps are mounted on `nav`, and maps inside a popover were skipped, so
// a preview showed an empty box. Quartz >= 5.6 fires `popover` when it adds a preview.

test("a map in a popover preview is drawn", async ({
  page,
  site,
  pageProblems,
}) => {
  await blockExternalNetwork(page, site);
  await page.goto(site.url());
  await page.locator('article a.internal[data-slug="amsterdam"]').hover();

  const preview = page.locator("body > .popover .popover-inner");
  const map = preview.locator(".leaflet-map");
  await expect(map).toHaveCount(1);
  await expect(map.locator(".leaflet-container")).toHaveCount(1);
  await expect(map.locator(".leaflet-map-marker")).toHaveCount(1);
  await expect(map.locator(".leaflet-control-zoom")).toHaveCount(1);

  // hovering again reuses the preview: still one map
  await page.mouse.move(0, 0);
  await page.locator('article a.internal[data-slug="amsterdam"]').hover();
  await expect(map.locator(".leaflet-map-pane")).toHaveCount(1);

  // navigating away removes the preview, and its map with it, without errors
  await page.locator('article a.internal[data-slug="amsterdam"]').click();
  await expect(page).toHaveTitle(/^Amsterdam/);
  await expect(
    page.locator("article .leaflet-map .leaflet-container"),
  ).toHaveCount(1);
  expect(pageProblems.all()).toEqual([]);
});
