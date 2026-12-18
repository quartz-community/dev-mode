import type { Locator, Page } from "@playwright/test";
import { test, expect } from "../../helpers/repro-fixture";

// quartz-community/obsidian-plugin-excalidraw#2: with `enableInteraction: false` the drawing could
// still be panned and zoomed. "Interaction" in this plugin = the zoom-in/out/reset buttons, the
// mouse wheel (zoom), mouse drag (pan) and touch gestures, all of which set `transform` on the
// drawing's <svg>. Since 1.2.0 the option applies to embedded drawings and popover previews; a
// drawing page (`boards/one.excalidraw`) is the drawing and can always be panned and zoomed.

async function spaTo(page: Page, url: string) {
  await page.evaluate((u) => (window as any).spaNavigate(new URL(u)), url);
  await page.waitForURL(url);
}

/** Wheel + drag over the drawing; returns the svg's inline transform afterwards. */
async function tryToMove(page: Page, drawing: Locator): Promise<string> {
  const container = drawing.locator(".excalidraw-container");
  const box = (await container.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + Math.min(box.height / 2, 100);
  await page.mouse.move(x, y);
  await page.mouse.wheel(0, -200);
  await page.mouse.down();
  await page.mouse.move(x + 60, y + 40, { steps: 5 });
  await page.mouse.up();
  return drawing
    .locator(".excalidraw-container svg")
    .evaluate((svg) => (svg as SVGElement).style.transform);
}

async function expectStatic(page: Page, drawing: Locator) {
  await expect(drawing.locator(".excalidraw-container svg")).toBeVisible();
  expect(
    await tryToMove(page, drawing),
    "wheel + drag must not move the drawing",
  ).toBe("");
  await expect(drawing.locator(".excalidraw-controls")).toBeHidden();
}

async function expectInteractive(page: Page, drawing: Locator) {
  await expect(drawing.locator(".excalidraw-zoom-in")).toBeVisible();
  expect(await tryToMove(page, drawing)).toMatch(
    /translate\(60px, 40px\) scale\(1\.15\)/,
  );
}

function localProblems(all: string[]) {
  // the hand-drawn font loads from unpkg (offline in the sandbox): only local problems count
  return all.filter(
    (p) => !p.includes("unpkg.com") && !p.includes("net::ERR_FAILED"),
  );
}

test.describe("quartz-community/obsidian-plugin-excalidraw#2 enableInteraction: false", () => {
  test("an embedded drawing cannot be panned or zoomed (direct load)", async ({
    page,
    site,
    pageProblems,
  }) => {
    await page.goto(site.url("embed"));
    const drawing = page.locator(".transclude .excalidraw-page");
    await expectStatic(page, drawing);
    expect(localProblems(pageProblems.all())).toEqual([]);
  });

  test("an embedded drawing cannot be panned or zoomed after SPA navigation", async ({
    page,
    site,
  }) => {
    await page.goto(site.url("embed-interactive"));
    await spaTo(page, site.url("embed"));
    await expectStatic(page, page.locator(".transclude .excalidraw-page"));
  });

  test("control: `|interactive` overrides the option for one embed", async ({
    page,
    site,
  }) => {
    await page.goto(site.url("embed-interactive"));
    await expectInteractive(page, page.locator(".transclude .excalidraw-page"));
  });

  test("control: the drawing page itself stays pannable and zoomable (documented)", async ({
    page,
    site,
  }) => {
    await page.goto(site.url("boards/one.excalidraw"));
    await expectInteractive(
      page,
      page.locator(".page[data-frame='excalidraw'] .excalidraw-page"),
    );
  });
});
