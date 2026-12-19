import type { Page } from "@playwright/test";
import { test, expect } from "../../helpers/repro-fixture";

// bases-page set up its sortable headers and view tabs on every `nav` and `render` event (and once
// when the script loads), without checking whether they already were. Each setup adds a click
// handler, so one click advanced the sort several steps (none → asc → desc).
//
// Expected: one click on a header is one step (none → asc → desc → none), on a first load, after an
// SPA navigation and after a `render` event (encrypted-pages fires one when a page is unlocked).

async function expectOneStepPerClick(page: Page) {
  const header = page.locator(".center th[data-sortable='true']").first();
  await expect(header).toBeVisible();
  const before = (await header.getAttribute("data-sort-direction")) ?? "none";
  const next = before === "asc" ? "desc" : before === "desc" ? "none" : "asc";
  await header.click();
  await expect(header).toHaveAttribute("data-sort-direction", next);
}

test("one click is one sort step on a first load", async ({ page, site }) => {
  await page.goto(site.url("Shelf"));
  await expectOneStepPerClick(page);
  await expectOneStepPerClick(page);
});

test("one click is one sort step after an SPA navigation", async ({
  page,
  site,
}) => {
  await page.goto(site.url(""));
  await page.locator("article a.internal", { hasText: "Shelf" }).click();
  await expect(page).toHaveURL(/shelf/i);
  await expectOneStepPerClick(page);
  await expectOneStepPerClick(page);
});

test("one click is one sort step after a render event", async ({
  page,
  site,
}) => {
  await page.goto(site.url("Shelf"));
  await page.evaluate(() => document.dispatchEvent(new CustomEvent("render")));
  await expectOneStepPerClick(page);
  await expectOneStepPerClick(page);
});

test("the selected view stays selected after a render event", async ({
  page,
  site,
}) => {
  await page.goto(site.url("Shelf"));
  const tabs = page.locator(".center .bases-view-tabs button");
  await tabs.nth(1).click();
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
  await page.evaluate(() => document.dispatchEvent(new CustomEvent("render")));
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
});

test("a preview of a .base page shows its table", async ({ page, site }) => {
  await page.goto(site.url(""));
  await page.locator("article a.internal", { hasText: "Library" }).hover();
  const preview = page.locator('body > .popover[id$="library.base" i]');
  await expect(preview).toBeVisible();
  await expect(preview.locator(".bases-table")).toBeVisible();
  await expect(preview).toContainText("One");
});

test("control: the base renders", async ({ page, site }) => {
  await page.goto(site.url("Shelf"));
  await expect(page.locator(".center .bases-table")).toBeVisible();
});
