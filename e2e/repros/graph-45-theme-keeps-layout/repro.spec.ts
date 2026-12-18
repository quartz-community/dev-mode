import { test, expect, type Page } from "../../helpers/repro-fixture";
import {
  graphLabelFills,
  graphNodes,
  installGraphProbe,
  type GraphNode,
} from "../../helpers/graph-probe";

// quartz-community/graph#45: switching light/dark mode must keep the graph (its canvas, zoom,
// pan and node positions) and change only its colours. The themechange listener used to draw
// the local graph and an open global graph again from scratch.

const LOCAL = ".graph-container canvas";
const GLOBAL = ".global-graph-container canvas";

/** Node positions, once they stop moving (the d3 layout has settled). */
async function settledNodes(page: Page, sel: string): Promise<GraphNode[]> {
  let last = "";
  let nodes: GraphNode[] = [];
  await expect
    .poll(
      async () => {
        nodes = await graphNodes(page, sel);
        const now = JSON.stringify(
          nodes.map((n) => [n.id, Math.round(n.x), Math.round(n.y)]),
        );
        const stable = nodes.length > 0 && now === last;
        last = now;
        return stable;
      },
      { timeout: 20000, intervals: [500] },
    )
    .toBe(true);
  return nodes;
}

/** Zoom in on the canvas (so labels show) and pan it a little. */
async function zoomAndPan(page: Page, sel: string) {
  const box = (await page.locator(sel).first().boundingBox())!;
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.wheel(0, -400);
  await page.waitForTimeout(100);
  // pan from a corner (a press on a node would drag it, or open its page)
  await page.mouse.move(box.x + 8, box.y + 8);
  await page.mouse.down();
  await page.mouse.move(box.x + 40, box.y + 25, { steps: 5 });
  await page.mouse.up();
}

function expectSamePositions(after: GraphNode[], before: GraphNode[]) {
  expect(after.map((n) => n.id)).toEqual(before.map((n) => n.id));
  for (let i = 0; i < before.length; i++) {
    expect(Math.abs(after[i]!.x - before[i]!.x)).toBeLessThan(1);
    expect(Math.abs(after[i]!.y - before[i]!.y)).toBeLessThan(1);
  }
}

async function switchTheme(page: Page) {
  const before = await page.evaluate(() =>
    document.documentElement.getAttribute("saved-theme"),
  );
  // the darkmode button (local graph) or the theme event alone (the button sits under the
  // global graph's overlay; the system appearance switching fires the same event)
  await page.evaluate(() => {
    const root = document.documentElement;
    const next = root.getAttribute("saved-theme") === "dark" ? "light" : "dark";
    root.setAttribute("saved-theme", next);
    document.dispatchEvent(
      new CustomEvent("themechange", { detail: { theme: next } }),
    );
  });
  expect(
    await page.evaluate(() =>
      document.documentElement.getAttribute("saved-theme"),
    ),
  ).not.toBe(before);
  // a redraw (the bug) happens within a frame or two; give it time
  await page.waitForTimeout(800);
}

test.describe("quartz-community/graph#45: theme switch keeps the graph", () => {
  test("local graph keeps its canvas, zoom, pan and layout; labels recoloured", async ({
    page,
    site,
    pageProblems,
  }) => {
    await installGraphProbe(page);
    await page.goto(site.url("a"));
    await expect(page.locator(LOCAL)).toBeVisible();
    await settledNodes(page, LOCAL);
    await zoomAndPan(page, LOCAL);
    const before = await settledNodes(page, LOCAL);
    const fillsBefore = await graphLabelFills(page, LOCAL);
    expect(fillsBefore.length).toBeGreaterThan(0);
    await page.evaluate((sel) => {
      (window as unknown as { __canvas: Element | null }).__canvas =
        document.querySelector(sel);
    }, LOCAL);

    await page.locator(".darkmode").first().click();
    await page.waitForTimeout(800);

    // the same canvas, not a new one
    expect(
      await page.evaluate(
        (sel) =>
          (window as unknown as { __canvas: Element | null }).__canvas ===
          document.querySelector(sel),
        LOCAL,
      ),
    ).toBe(true);
    expectSamePositions(await graphNodes(page, LOCAL), before);
    // only the colours changed
    const fillsAfter = await graphLabelFills(page, LOCAL);
    expect(fillsAfter.length).toBe(fillsBefore.length);
    expect(fillsAfter[0]).not.toBe(fillsBefore[0]);
    expect(pageProblems.all()).toEqual([]);
  });

  test("an open global graph keeps its canvas, zoom, pan and layout", async ({
    page,
    site,
    pageProblems,
  }) => {
    await installGraphProbe(page);
    await page.goto(site.url("a"));
    await expect(page.locator(LOCAL)).toBeVisible();
    await page.locator(".global-graph-icon").first().click();
    await expect(page.locator(GLOBAL)).toBeVisible();
    await settledNodes(page, GLOBAL);
    await zoomAndPan(page, GLOBAL);
    const before = await settledNodes(page, GLOBAL);
    const fillsBefore = await graphLabelFills(page, GLOBAL);
    await page.evaluate((sel) => {
      (window as unknown as { __canvas: Element | null }).__canvas =
        document.querySelector(sel);
    }, GLOBAL);

    await switchTheme(page);

    await expect(page.locator(".global-graph-outer").first()).toHaveClass(
      /active/,
    );
    expect(
      await page.evaluate(
        (sel) =>
          (window as unknown as { __canvas: Element | null }).__canvas ===
          document.querySelector(sel),
        GLOBAL,
      ),
    ).toBe(true);
    expectSamePositions(await graphNodes(page, GLOBAL), before);
    const fillsAfter = await graphLabelFills(page, GLOBAL);
    expect(fillsAfter.length).toBe(fillsBefore.length);
    if (fillsBefore.length > 0) expect(fillsAfter[0]).not.toBe(fillsBefore[0]);
    expect(pageProblems.all()).toEqual([]);
  });
});
