import { test, expect } from "../../helpers/repro-fixture";

// The layout media queries shared their boundary widths, so at exactly 800px and 1200px two
// layouts applied at once (jackyzha0/quartz#2766). Every width must get exactly one layout:
// mobile up to 800px, tablet up to 1200px, desktop above.
const layouts = [
  [799, "mobile"],
  [800, "mobile"],
  [801, "tablet"],
  [1199, "tablet"],
  [1200, "tablet"],
  [1201, "desktop"],
] as const;

test.describe("layout breakpoints: one layout per width", () => {
  for (const [width, layout] of layouts) {
    test(`${width}px is ${layout}`, async ({ page, site, pageProblems }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(site.url("/"));
      await expect(page.locator("article")).toBeVisible();
      const m = await page.evaluate(() => {
        const body = getComputedStyle(document.querySelector("#quartz-body")!);
        const right = getComputedStyle(
          document.querySelector(".sidebar.right")!,
        );
        return {
          columns: body.gridTemplateColumns.trim().split(/\s+/).length,
          rightDirection: right.flexDirection,
          rightPosition: right.position,
        };
      });
      const expected = {
        mobile: { columns: 1, rightDirection: "row", rightPosition: "static" },
        tablet: { columns: 2, rightDirection: "row", rightPosition: "static" },
        desktop: {
          columns: 3,
          rightDirection: "column",
          rightPosition: "sticky",
        },
      }[layout];
      expect(m).toEqual(expected);
      expect(pageProblems.all()).toEqual([]);
    });
  }
});
