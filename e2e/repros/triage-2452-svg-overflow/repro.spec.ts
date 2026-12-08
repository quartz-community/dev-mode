import { test, expect } from "../../helpers/repro-fixture";
// #2452: an embedded wide SVG is wider than the article. (SVG embeds were <object>s; since
// obsidian-flavored-markdown 2.5.5 they are <img>s, as in Obsidian.)
const SVG = 'article :is(img[src*="wide.svg"], object[data*="wide.svg"])';
test.describe("jackyzha0/quartz#2452 SVG embed fits its container", () => {
  test("wide SVG does not overflow the article", async ({ page, site }) => {
    await page.setViewportSize({ width: 1200, height: 900 });
    await page.goto(site.url("/"));
    const article = await page.locator("article").boundingBox();
    const obj = page.locator(SVG).first();
    await expect(obj).toBeVisible();
    const box = await obj.boundingBox();
    expect(box!.width).toBeLessThanOrEqual(article!.width + 1);
    // aspect ratio (3000x400) is preserved when the width is capped
    expect(Math.abs(box!.height - (box!.width * 400) / 3000)).toBeLessThan(2);
    // an explicit width (![[wide.svg|200]]) is kept, height follows the ratio
    const sized = await page.locator(SVG).nth(1).boundingBox();
    expect(Math.round(sized!.width)).toBe(200);
    expect(Math.abs(sized!.height - (200 * 400) / 3000)).toBeLessThan(2);
    const docOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(docOverflow).toBe(false);
  });
});
