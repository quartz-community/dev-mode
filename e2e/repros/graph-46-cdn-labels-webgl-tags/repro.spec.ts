import { test, expect } from "../../helpers/repro-fixture";
import {
  graphLabelFills,
  graphNodes,
  installGraphProbe,
} from "../../helpers/graph-probe";
import { D3_URL, PIXI_URL } from "../../helpers/graph-stub";

// quartz-community/graph#46, with the reporter's options (local graph: showTags false,
// opacityScale 3; global graph: depth -1, showTags false) and tag-page on (its virtual
// `tags/*` pages are in contentIndex.json).

const LOCAL = ".graph-container canvas";
const GLOBAL = ".global-graph-container canvas";

let libraries: string | undefined;

test.describe("quartz-community/graph#46", () => {
  test("1. d3 / PixiJS already on the page (self-hosted): no CDN request", async ({
    page,
    site,
    request,
    pageProblems,
  }) => {
    if (!libraries) {
      const d3 = await (await request.get(D3_URL)).text();
      const pixi = await (await request.get(PIXI_URL)).text();
      // (an init script runs in a function scope: pixi.min.js's top-level `var PIXI` needs
      // exporting, as a <script> would)
      libraries = `${d3}\n;\n${pixi}\n;window.PIXI = PIXI;`;
    }
    // A site that ships its own copies defines window.d3 / window.PIXI before the graph runs.
    await page.addInitScript({ content: libraries });
    const cdn: string[] = [];
    await page.route(/cdn\.jsdelivr\.net\/npm\/(d3|pixi\.js)@/, (route) => {
      cdn.push(route.request().url());
      return route.abort();
    });
    await page.goto(site.url("a"));
    await expect(page.locator(LOCAL)).toBeVisible();
    expect(cdn).toEqual([]);
    expect(pageProblems.all()).toEqual([]);
  });

  test("2. labels show on the first render with opacityScale 3, before any zoom", async ({
    page,
    site,
  }) => {
    await installGraphProbe(page);
    await page.goto(site.url("a"));
    await expect(page.locator(LOCAL)).toBeVisible();
    await expect
      .poll(async () => (await graphNodes(page, LOCAL)).length)
      .toBeGreaterThan(0);
    // labels are created when first shown: none means none is visible
    await expect
      .poll(async () => (await graphLabelFills(page, LOCAL)).length)
      .toBeGreaterThan(0);
  });

  test("3. when PixiJS can't start a renderer, the graph says so instead of staying empty", async ({
    page,
    site,
  }) => {
    // No WebGL, no WebGPU and no 2D context: every renderer PixiJS tries (webgl, webgpu,
    // canvas) fails and Application.init throws.
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = function () {
        return null;
      } as typeof HTMLCanvasElement.prototype.getContext;
      Object.defineProperty(navigator, "gpu", { value: undefined });
    });
    await page.goto(site.url("a"));
    const graph = page.locator(".graph-container").first();
    await expect(graph).toContainText("Graph could not be drawn", {
      timeout: 15000,
    });
    await expect(graph.locator("canvas")).toHaveCount(0);
  });

  test("control: without WebGL alone, PixiJS 8 falls back to its canvas renderer", async ({
    page,
    site,
  }) => {
    await page.addInitScript(() => {
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (
        this: HTMLCanvasElement,
        type: string,
        ...rest: unknown[]
      ) {
        if (/webgl|webgpu/i.test(type)) return null;
        return (getContext as (...a: unknown[]) => unknown).call(
          this,
          type,
          ...rest,
        );
      } as typeof getContext;
      Object.defineProperty(navigator, "gpu", { value: undefined });
    });
    await installGraphProbe(page);
    await page.goto(site.url("a"));
    await expect(page.locator(LOCAL)).toBeVisible();
    await expect
      .poll(async () => (await graphNodes(page, LOCAL)).length)
      .toBe(3);
  });

  test("4. global graph with showTags false: no tags/* nodes", async ({
    page,
    site,
  }) => {
    await installGraphProbe(page);
    await page.goto(site.url("a"));
    await expect(page.locator(LOCAL)).toBeVisible();
    await page.locator(".global-graph-icon").first().click();
    await expect(page.locator(GLOBAL)).toBeVisible();
    await expect
      .poll(async () =>
        (await graphNodes(page, GLOBAL)).map((n) => n.id).sort(),
      )
      .toEqual(["/", "a", "b"]);
    // the local graph neither
    expect((await graphNodes(page, LOCAL)).map((n) => n.id).sort()).toEqual([
      "/",
      "a",
      "b",
    ]);
  });
});
