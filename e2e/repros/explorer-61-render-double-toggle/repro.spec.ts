import type { Locator, Page } from "@playwright/test";
import { test, expect } from "../../helpers/repro-fixture";

// quartz-community/explorer#61: explorer.inline.ts sets itself up on both `nav` and `render`, but
// the click listeners it adds are removed only by `window.addCleanup` (run on SPA `prenav`). A
// `render` on the same page (encrypted-pages dispatches one after unlocking) adds a second
// listener to the `.explorer-toggle` buttons, which stay in the DOM, so one click toggles the
// explorer twice: nothing happens, and `mobile-no-scroll` on <html> ends up out of step.
//
// Expected: after any number of `render` events, one click on a toggle = one toggle of
// `.collapsed` (and `mobile-no-scroll` follows it on mobile); folder clicks still toggle once.

const DESKTOP = { width: 1400, height: 900 };
const MOBILE = { width: 390, height: 844 };

/** The full explorer (the second one, "Notes", is desktop-only and shows only Notes/). */
const mainExplorer = (page: Page) =>
  page.locator("div.explorer").filter({
    has: page.locator(".desktop-explorer h2", { hasText: "Explorer" }),
  });
const notesExplorer = (page: Page) =>
  page.locator("div.explorer").filter({
    has: page.locator(".desktop-explorer h2", { hasText: "Notes" }),
  });

/** Wait until both explorers have rendered their tree. */
async function treesRendered(page: Page) {
  await expect(
    mainExplorer(page).locator(".explorer-ul li.nav-folder"),
  ).not.toHaveCount(0);
  await expect(
    page.locator("div.explorer .explorer-ul [data-stale]"),
  ).toHaveCount(0);
}

/**
 * Dispatch `render` `times` times on the current page (synchronously, so the async renders
 * overlap), then wait until every explorer re-rendered its tree.
 */
async function rerender(page: Page, times = 1) {
  await treesRendered(page);
  await page.evaluate((n) => {
    for (const li of document.querySelectorAll(
      "div.explorer .explorer-ul > li.tree-item",
    )) {
      (li as HTMLElement).dataset.stale = "";
    }
    for (let i = 0; i < n; i++)
      document.dispatchEvent(new CustomEvent("render"));
  }, times);
  await treesRendered(page);
}

/** Count how often `.collapsed` flips on `explorer` while `action` runs. */
async function collapsedFlips(explorer: Locator, action: () => Promise<void>) {
  await explorer.evaluate((el) => {
    const w = window as unknown as {
      __flips: number;
      __obs?: MutationObserver;
    };
    w.__obs?.disconnect();
    w.__flips = 0;
    w.__obs = new MutationObserver((records) => {
      for (const r of records) {
        const was = (r.oldValue ?? "").split(/\s+/).includes("collapsed");
        if (was !== el.classList.contains("collapsed")) w.__flips++;
      }
    });
    w.__obs.observe(el, {
      attributes: true,
      attributeFilter: ["class"],
      attributeOldValue: true,
    });
  });
  await action();
  // MutationObserver callbacks are microtasks: they have run by the time evaluate returns
  return explorer.evaluate(() => {
    const w = window as unknown as {
      __flips: number;
      __obs?: MutationObserver;
    };
    w.__obs?.disconnect();
    return w.__flips;
  });
}

const isCollapsed = (explorer: Locator) =>
  explorer.evaluate((el) => el.classList.contains("collapsed"));
const noScroll = (page: Page) =>
  page.evaluate(() =>
    document.documentElement.classList.contains("mobile-no-scroll"),
  );

/** Click the desktop title toggle twice: collapse, then expand, one flip each. */
async function desktopToggleWorks(explorer: Locator) {
  const toggle = explorer.locator(".desktop-explorer");
  expect(await isCollapsed(explorer)).toBe(false);
  expect(await collapsedFlips(explorer, () => toggle.click())).toBe(1);
  expect(await isCollapsed(explorer)).toBe(true);
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  expect(await collapsedFlips(explorer, () => toggle.click())).toBe(1);
  expect(await isCollapsed(explorer)).toBe(false);
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
}

/** Open the mobile drawer and close it again; `mobile-no-scroll` follows. */
async function mobileToggleWorks(page: Page) {
  const explorer = mainExplorer(page);
  const toggle = explorer.locator(".mobile-explorer");
  await expect(toggle).toBeVisible();
  expect(await isCollapsed(explorer)).toBe(true);
  expect(await noScroll(page)).toBe(false);

  expect(await collapsedFlips(explorer, () => toggle.click())).toBe(1);
  expect(await isCollapsed(explorer)).toBe(false);
  expect(await noScroll(page)).toBe(true);

  // the drawer may cover the button: dispatch the click on the element itself
  expect(
    await collapsedFlips(explorer, () => toggle.dispatchEvent("click")),
  ).toBe(1);
  expect(await isCollapsed(explorer)).toBe(true);
  expect(await noScroll(page)).toBe(false);
}

/** One click on a folder's chevron opens it, another closes it. */
async function folderToggleWorks(explorer: Locator) {
  const row = explorer.locator(".explorer-ul > li.nav-folder").first();
  const outer = row.locator(":scope > .folder-outer");
  const icon = row.locator(":scope > .folder-container .folder-icon");
  await expect(outer).not.toHaveClass(/\bopen\b/);
  await icon.click();
  await expect(outer).toHaveClass(/\bopen\b/);
  await expect(row).not.toHaveClass(/is-collapsed/);
  await icon.click();
  await expect(outer).not.toHaveClass(/\bopen\b/);
  await expect(row).toHaveClass(/is-collapsed/);
  // the row (outside the title) too
  await row
    .locator(":scope > .folder-container")
    .click({ position: { x: 200, y: 5 } });
  await expect(outer).toHaveClass(/\bopen\b/);
}

test.describe("Repro for quartz-community/explorer#61", () => {
  test.describe("desktop", () => {
    test.use({ viewport: DESKTOP });

    test("control: one click toggles the explorer once (no render)", async ({
      page,
      site,
    }) => {
      await page.goto(site.url("/"));
      await treesRendered(page);
      await desktopToggleWorks(mainExplorer(page));
      await folderToggleWorks(mainExplorer(page));
    });

    test("after a render, one click toggles the explorer once", async ({
      page,
      site,
      pageProblems,
    }) => {
      await page.goto(site.url("/"));
      await rerender(page);
      await desktopToggleWorks(mainExplorer(page));
      expect(pageProblems.all()).toEqual([]);
    });

    test("after several overlapping renders, one click toggles once in both explorers", async ({
      page,
      site,
    }) => {
      await page.goto(site.url("/"));
      await rerender(page, 3);
      await rerender(page);
      await desktopToggleWorks(mainExplorer(page));
      await desktopToggleWorks(notesExplorer(page));
    });

    test("after a render, folder clicks still toggle once", async ({
      page,
      site,
    }) => {
      await page.goto(site.url("/"));
      await rerender(page);
      await folderToggleWorks(mainExplorer(page));
      await folderToggleWorks(notesExplorer(page));
    });

    test("control: after an SPA navigation (no render) the toggle still works", async ({
      page,
      site,
    }) => {
      await page.goto(site.url("/"));
      await treesRendered(page);
      await page.locator("article a.internal", { hasText: "Todo" }).click();
      await expect(page).toHaveURL(/Notes\/Todo$/i);
      await expect(mainExplorer(page).locator("a.active")).toHaveText("Todo");
      await desktopToggleWorks(mainExplorer(page));
    });

    test("render, SPA navigation, render again: still one toggle per click", async ({
      page,
      site,
      pageProblems,
    }) => {
      await page.goto(site.url("/"));
      await rerender(page);
      await page.locator("article a.internal", { hasText: "Todo" }).click();
      await expect(page).toHaveURL(/Notes\/Todo$/i);
      await expect(mainExplorer(page).locator("a.active")).toHaveText("Todo");
      await treesRendered(page);
      await desktopToggleWorks(mainExplorer(page));
      await rerender(page);
      await desktopToggleWorks(mainExplorer(page));
      // Todo's folder is open (it holds the current page): one click closes it
      const notes = mainExplorer(page).locator(".explorer-ul > li.nav-folder", {
        has: page.locator(".folder-title", { hasText: "Notes" }),
      });
      await expect(notes.locator(":scope > .folder-outer")).toHaveClass(
        /\bopen\b/,
      );
      await notes.locator(":scope > .folder-container .folder-icon").click();
      await expect(notes.locator(":scope > .folder-outer")).not.toHaveClass(
        /\bopen\b/,
      );
      expect(pageProblems.all()).toEqual([]);
    });

    test("unlocking an encrypted page (encrypted-pages dispatches render) keeps the toggle working", async ({
      page,
      site,
    }) => {
      await page.goto(site.url("/Secret"));
      await treesRendered(page);
      await page.locator(".encrypted-page-input").fill("hunter2");
      await page.locator(".encrypted-page-submit").click();
      await expect(page.locator("article")).toContainText("The secret page");
      await treesRendered(page);
      await desktopToggleWorks(mainExplorer(page));
    });
  });

  test.describe("mobile", () => {
    test.use({ viewport: MOBILE });

    test("control: the mobile toggle opens and closes the drawer (no render)", async ({
      page,
      site,
    }) => {
      await page.goto(site.url("/"));
      await treesRendered(page);
      await mobileToggleWorks(page);
    });

    test("after a render, the mobile toggle opens and closes the drawer once per click", async ({
      page,
      site,
    }) => {
      await page.goto(site.url("/"));
      await rerender(page);
      await mobileToggleWorks(page);
    });

    test("after an SPA navigation and a render, the mobile toggle still works", async ({
      page,
      site,
    }) => {
      await page.goto(site.url("/"));
      await page.locator("article a.internal", { hasText: "Todo" }).click();
      await expect(page).toHaveURL(/Notes\/Todo$/i);
      await rerender(page);
      await mobileToggleWorks(page);
    });
  });
});
