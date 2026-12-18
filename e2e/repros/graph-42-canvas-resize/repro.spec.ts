import { test, expect, type Page } from "../../helpers/repro-fixture";

// quartz-community/graph#42: the graph sized its canvas from `.graph-container`'s offsetWidth
// when it drew, and drew again only on `nav`, `render` and `themechange`. Resizing the window
// left the canvas at its first width: narrowed, it stuck out of its column (the page scrolled
// sideways); drawn while hidden (`display: none`, 0px wide), it stayed empty once shown.

/** The local graph's canvas width (CSS px) and its container's. */
const sizes = (page: Page) =>
  page.locator(".graph .graph-container").first().evaluate((container) => {
    const canvas = container.querySelector("canvas");
    return {
      container: Math.round(container.getBoundingClientRect().width),
      canvas: canvas ? Math.round(canvas.getBoundingClientRect().width) : -1,
    };
  });

test.describe("graph: the canvas follows its container's size", () => {
  test("narrowing the window keeps the canvas inside its column", async ({
    page,
    site,
    pageProblems,
  }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.goto(site.url("alpha"));
    await expect(page.locator(".graph .graph-container canvas")).toHaveCount(1);
    const wide = await sizes(page);
    expect(wide.canvas).toBe(wide.container);

    await page.setViewportSize({ width: 925, height: 900 });
    await expect.poll(() => sizes(page).then((s) => s.canvas - s.container)).toBe(0);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, "page scrolls sideways").toBeLessThanOrEqual(0);
    expect(pageProblems.all()).toEqual([]);
  });

  // Since 1.0.x the graph loads and draws only when it's about to be seen, so a hidden graph
  // isn't drawn at 0px any more: it is drawn once shown, at its size (the second half of #42).
  test("control: a graph hidden at first is drawn at its size once shown", async ({
    page,
    site,
    pageProblems,
  }) => {
    // as a CSS snippet hiding the graph at some widths would: hidden when it first draws
    // (added once the document is parsed; the graph draws later, after its libraries load)
    await page.addInitScript(() => {
      document.addEventListener("readystatechange", () => {
        if (document.getElementById("hide-graph")) return;
        const style = document.createElement("style");
        style.id = "hide-graph";
        style.textContent = ".graph .graph-container { display: none }";
        document.head.appendChild(style);
      });
    });
    await page.goto(site.url("alpha"));
    await page.waitForTimeout(1000);
    await page.evaluate(() => document.getElementById("hide-graph")?.remove());
    await expect(page.locator(".graph .graph-container canvas")).toHaveCount(1);
    await expect.poll(() => sizes(page).then((s) => s.container)).toBeGreaterThan(100);
    await expect.poll(() => sizes(page).then((s) => s.canvas - s.container)).toBe(0);
    expect(pageProblems.all()).toEqual([]);
  });

  test("control: a graph shown from the start fills its container", async ({ page, site }) => {
    await page.goto(site.url("alpha"));
    await expect(page.locator(".graph .graph-container canvas")).toHaveCount(1);
    const s = await sizes(page);
    expect(s.canvas).toBe(s.container);
  });
});
