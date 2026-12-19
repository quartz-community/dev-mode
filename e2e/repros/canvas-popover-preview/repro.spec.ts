import { test, expect, type Page } from "../../helpers/repro-fixture";

// A popover preview of a canvas page, or of a note that embeds a canvas, showed the canvas
// unfitted (no transform: nodes at 1:1 from the top left, mostly outside the box) and inert:
// canvas.inline.ts set canvases up on "nav"/"render", before any preview exists, and nothing
// ran for the preview. Quartz 5.6 fires a "popover" event when a preview is added.

const preview = (page: Page) =>
  page.locator("body > .popover.active-popover .popover-inner");

async function hover(page: Page, href: string) {
  await page.locator(`article a.internal[href*="${href}" i]`).first().hover();
  await expect(preview(page)).toBeVisible();
}

async function transformOf(page: Page) {
  return preview(page)
    .locator(".canvas-viewport")
    .evaluate((el) => (el as HTMLElement).style.transform);
}

async function wheel(page: Page) {
  await preview(page)
    .locator(".canvas-container")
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

/** The whole board (two nodes 1500px apart) fits in the preview's box. */
async function expectFitted(page: Page) {
  const container = preview(page).locator(".canvas-container");
  await expect(container).toHaveAttribute("data-initialized", "true");
  const fit = await container.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const nodes = [...el.querySelectorAll(".canvas-node")].map((n) =>
      n.getBoundingClientRect(),
    );
    return {
      nodes: nodes.length,
      inside: nodes.every(
        (n) =>
          n.left >= box.left - 1 &&
          n.right <= box.right + 1 &&
          n.top >= box.top - 1 &&
          n.bottom <= box.bottom + 1,
      ),
    };
  });
  expect(fit).toEqual({ nodes: 2, inside: true });
}

test.describe("canvas-page: canvases in popover previews", () => {
  test.beforeEach(async ({ page, site }) => {
    await page.goto(site.url("/"));
  });

  test("preview of a canvas page is fitted and interactive", async ({
    page,
    pageProblems,
  }) => {
    await hover(page, "board.canvas");
    await expectFitted(page);
    await expect(preview(page).locator(".canvas-container")).toHaveAttribute(
      "data-interactive",
      "true",
    );
    const before = await transformOf(page);
    await wheel(page);
    expect(await transformOf(page)).not.toBe(before);
    expect(pageProblems.all()).toEqual([]);
  });

  test("preview of a note embedding a canvas: the embed is fitted and interactive", async ({
    page,
    pageProblems,
  }) => {
    await hover(page, "embeds");
    await expectFitted(page);
    await expect(preview(page).locator(".canvas-container")).toHaveAttribute(
      "data-interactive",
      "true",
    );
    const before = await transformOf(page);
    await wheel(page);
    expect(await transformOf(page)).not.toBe(before);
    expect(pageProblems.all()).toEqual([]);
  });

  test("preview of a note with a |static canvas embed: fitted, not interactive", async ({
    page,
    pageProblems,
  }) => {
    await hover(page, "static-embed");
    await expectFitted(page);
    await expect(preview(page).locator(".canvas-container")).toHaveAttribute(
      "data-interactive",
      "false",
    );
    const before = await transformOf(page);
    await wheel(page);
    expect(await transformOf(page)).toBe(before);
    expect(pageProblems.all()).toEqual([]);
  });

  test("a preview shown again is not set up twice", async ({ page }) => {
    await hover(page, "board.canvas");
    await expectFitted(page);
    const before = await transformOf(page);
    await page.mouse.move(0, 0);
    await hover(page, "board.canvas");
    await wheel(page);
    // one wheel listener: one 40px pan, not two
    const after = await transformOf(page);
    const y = (t: string) =>
      Number(/translate\([^,]+,\s*(-?[\d.]+)px/.exec(t)![1]);
    expect(y(after)).toBeCloseTo(y(before) - 40, 1);
  });

  test("control: the canvas page itself is fitted", async ({ page, site }) => {
    await page.goto(site.url("board.canvas"));
    await expect(page.locator(".canvas-container")).toHaveAttribute(
      "data-initialized",
      "true",
    );
  });
});
