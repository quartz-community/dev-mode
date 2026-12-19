import type { Page } from "@playwright/test";
import { test, expect } from "../../helpers/repro-fixture";

// See README.md. index links to target, which has a Mermaid diagram (Pele, the default
// renderer), collapsible callouts, a task checkbox (enableCheckbox) and foldable headings and
// lists (foldHeadings / foldLists). Hovering the link opens target's popover preview.

// `body > .popover`: search's preview panel has the class `popover` too.
const PREVIEW = "body > .popover .popover-inner";

async function openPreview(page: Page) {
  await page.locator('.center article a.internal[href*="target"]').hover();
  const preview = page.locator(PREVIEW);
  await expect(preview.locator(".callout").first()).toBeVisible();
  return preview;
}

test.describe("ofm: content inside popover previews", () => {
  test("Mermaid diagrams render in the preview", async ({
    page,
    site,
    pageProblems,
  }) => {
    await page.goto(site.url("/"));
    const preview = await openPreview(page);
    await expect(preview.locator(".mermaid > svg")).toHaveCount(1);
    // no full-screen popup in a preview, which hides as soon as the pointer leaves it
    await expect(preview.locator(".expand-button")).toHaveCount(0);
    // the main page has no diagrams and is untouched
    await expect(page.locator(".center article .mermaid")).toHaveCount(0);
    expect(pageProblems.all()).toEqual([]);
  });

  test("collapsible callouts are set up and toggle in the preview", async ({
    page,
    site,
    pageProblems,
  }) => {
    await page.goto(site.url("/"));
    const preview = await openPreview(page);
    const folded = preview.locator(".callout.info");
    const open = preview.locator(".callout.tip");
    // set up like the main page's callouts (setupCallout): explicit rows, which the first
    // toggle's animation starts from
    const rows = (callout: typeof folded) =>
      callout
        .locator(".callout-content")
        .evaluate((el) => (el as HTMLElement).style.gridTemplateRows);
    expect(await rows(folded)).toBe("0fr");
    expect(await rows(open)).toBe("1fr");
    await expect(folded.getByText("Hidden callout body.")).toBeHidden();
    await folded.locator(".callout-title").click();
    await expect(folded).not.toHaveClass(/is-collapsed/);
    await expect(folded.getByText("Hidden callout body.")).toBeVisible();
    expect(pageProblems.all()).toEqual([]);
  });

  test("heading and list folding is turned on in the preview", async ({
    page,
    site,
    pageProblems,
  }) => {
    await page.goto(site.url("/"));
    const preview = await openPreview(page);
    const view = preview.locator(".markdown-preview-view").first();
    await expect(view).toHaveClass(/allow-fold-headings/);
    await expect(view).toHaveClass(/allow-fold-lists/);
    await expect(view.locator("h2 .heading-collapse-indicator")).not.toHaveCSS(
      "display",
      "none",
    );
    expect(pageProblems.all()).toEqual([]);
  });

  test("task checkboxes show the previewed page's saved state, read-only", async ({
    page,
    site,
    pageProblems,
  }) => {
    // check the task on the target page itself: saved under target's slug
    await page.goto(site.url("target"));
    await page.locator(".center article input.checkbox-toggle").check();
    expect(
      await page.evaluate(() => localStorage.getItem("target-checkbox-0")),
    ).toBe("true");

    await page.goto(site.url("/"));
    const preview = await openPreview(page);
    const box = preview.locator("input.checkbox-toggle");
    await expect(box).toBeChecked();
    // toggling a preview's copy changes nothing: it is not the page, and goes stale
    await box.click({ force: true });
    await expect(box).toBeChecked();
    const stored = await page.evaluate(() => ({ ...localStorage }));
    expect(stored["target-checkbox-0"]).toBe("true");
    expect(
      Object.keys(stored).filter((k) => k.startsWith("index-checkbox-")),
    ).toEqual([]);
    expect(pageProblems.all()).toEqual([]);
  });

  test("preview content keeps working after SPA navigation, main page unaffected", async ({
    page,
    site,
    pageProblems,
  }) => {
    await page.goto(site.url("/"));
    await openPreview(page);
    // navigate away and back (SPA): the popover element stays in the page and is reused
    await page.locator('.center article a.internal[href*="target"]').click();
    await expect(page).toHaveURL(/target/);
    await page.goBack();
    await expect(page.locator(".center article .callout")).toBeVisible();
    const preview = await openPreview(page);
    await expect(preview.locator(".mermaid > svg")).toHaveCount(1);
    // main page: its own checkbox is index 0 of *its* page, the preview's checkbox is not counted
    // move off the link, so the preview no longer covers the page
    await page.mouse.move(900, 600);
    await expect(page.locator("body > .popover.active-popover")).toHaveCount(0);
    const main = page.locator(".center article input.checkbox-toggle");
    await main.check();
    const stored = await page.evaluate(() => ({ ...localStorage }));
    expect(stored["index-checkbox-0"]).toBe("true");
    expect(stored["index-checkbox-1"]).toBeUndefined();
    expect(pageProblems.all()).toEqual([]);
  });
});
