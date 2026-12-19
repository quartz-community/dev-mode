import { test, expect, type Page } from "../../helpers/repro-fixture";

// A popover preview of a drawing page, or of a note that embeds a drawing, showed the drawing
// inert and without its embedded notes: excalidraw.inline.ts set drawings up on "nav", before
// any preview exists, so the preview's drawing never got pan/zoom, `data-interactive`, or its
// overlays (embedded notes / web pages, `display: none` until the script positions them).
// Quartz 5.6 fires a "popover" event when a preview is added.

const preview = (page: Page) =>
  page.locator("body > .popover.active-popover .popover-inner");

async function hover(page: Page, href: string) {
  await page.locator(`article a.internal[href*="${href}" i]`).first().hover();
  await expect(preview(page)).toBeVisible();
}

const svgTransform = (page: Page) =>
  preview(page)
    .locator(".excalidraw-container svg")
    .evaluate((el) => (el as SVGElement).style.transform);

async function wheel(page: Page) {
  await preview(page)
    .locator(".excalidraw-container")
    .evaluate((el) => {
      const r = el.getBoundingClientRect();
      el.dispatchEvent(
        new WheelEvent("wheel", {
          bubbles: true,
          cancelable: true,
          clientX: r.left + r.width / 2,
          clientY: r.top + r.height / 2,
          deltaY: 40,
        }),
      );
    });
}

/** The embedded note is shown on the drawing, inside the drawing's box. */
async function expectOverlayPlaced(page: Page) {
  const overlay = preview(page).locator(".excalidraw-overlay");
  await expect(overlay).toBeVisible();
  const inside = await preview(page)
    .locator(".excalidraw-page")
    .evaluate((page) => {
      const box = page
        .querySelector(".excalidraw-container")!
        .getBoundingClientRect();
      const o = page
        .querySelector(".excalidraw-overlay")!
        .getBoundingClientRect();
      return (
        o.width > 0 &&
        o.left >= box.left - 1 &&
        o.right <= box.right + 1 &&
        o.top >= box.top - 1 &&
        o.bottom <= box.bottom + 1
      );
    });
  expect(inside).toBe(true);
}

// the hand-drawn font loads from unpkg (offline in the sandbox): only local problems count
const localProblems = (all: string[]) =>
  all.filter((p) => !p.includes("unpkg.com") && !p.includes("net::ERR_FAILED"));

test.describe("obsidian-plugin-excalidraw: drawings in popover previews", () => {
  test.beforeEach(async ({ page, site }) => {
    await page.goto(site.url("/"));
  });

  test("preview of a drawing page: overlays placed, pan and zoom", async ({
    page,
    pageProblems,
  }) => {
    await hover(page, "drawing.excalidraw");
    await expect(preview(page).locator(".excalidraw-page")).toHaveAttribute(
      "data-interactive",
      "true",
    );
    await expectOverlayPlaced(page);
    const before = await svgTransform(page);
    await wheel(page);
    expect(await svgTransform(page)).not.toBe(before);
    expect(localProblems(pageProblems.all())).toEqual([]);
  });

  test("preview of a note embedding a drawing: overlays placed, pan and zoom", async ({
    page,
    pageProblems,
  }) => {
    await hover(page, "embeds");
    await expect(preview(page).locator(".excalidraw-page")).toHaveAttribute(
      "data-interactive",
      "true",
    );
    await expectOverlayPlaced(page);
    const before = await svgTransform(page);
    await wheel(page);
    expect(await svgTransform(page)).not.toBe(before);
    expect(localProblems(pageProblems.all())).toEqual([]);
  });

  test("preview of a note with a |static drawing embed: overlays placed, no zoom", async ({
    page,
    pageProblems,
  }) => {
    await hover(page, "static-embed");
    await expect(preview(page).locator(".excalidraw-page")).toHaveAttribute(
      "data-interactive",
      "false",
    );
    await expectOverlayPlaced(page);
    const before = await svgTransform(page);
    await wheel(page);
    expect(await svgTransform(page)).toBe(before);
    expect(localProblems(pageProblems.all())).toEqual([]);
  });

  test("a preview shown again is not set up twice", async ({ page }) => {
    await hover(page, "drawing.excalidraw");
    await expect(preview(page).locator(".excalidraw-page")).toHaveAttribute(
      "data-interactive",
      "true",
    );
    await page.mouse.move(0, 0);
    await hover(page, "drawing.excalidraw");
    await wheel(page);
    // one wheel listener: one zoom step (1 - 0.15), not two
    expect(await svgTransform(page)).toContain("scale(0.85)");
  });

  test("control: the drawing page itself is interactive", async ({
    page,
    site,
  }) => {
    await page.goto(site.url("drawing.excalidraw"));
    await expect(page.locator(".excalidraw-page").first()).toHaveAttribute(
      "data-interactive",
      "true",
    );
  });
});
