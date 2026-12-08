import { test, expect } from "../../helpers/repro-fixture";

// jackyzha0/quartz#2770: SPA navigation removed every head element not marked data-persist,
// including those a browser extension added after the page loaded.

test.describe("Repro for jackyzha0/quartz#2770", () => {
  test("head elements added after load survive SPA navigation", async ({
    page,
    site,
    pageProblems,
  }) => {
    await page.goto(site.url("/"));
    await expect(page.locator("article")).toBeVisible();

    // What an extension (e.g. Obsidian Web Clipper) does: add its own stylesheet to the head.
    await page.evaluate(() => {
      const style = document.createElement("style");
      style.id = "ext";
      style.textContent = ".ext-panel { color: red }";
      document.head.append(style);
    });

    await page
      .locator("article a.internal", { hasText: "other" })
      .first()
      .click();
    await expect(page).toHaveTitle(/Other page/);
    await expect(page.locator("head style#ext")).toHaveCount(1);

    // Quartz's own head elements are still swapped: one title, the new page's metadata only.
    await expect(page.locator("head title")).toHaveCount(1);
    await expect(page.locator('head meta[property="og:title"]')).toHaveCount(1);
    await expect(
      page.locator('head meta[property="og:title"]'),
    ).toHaveAttribute("content", /Other page/);
    await expect(page.locator('head meta[name="description"]')).toHaveAttribute(
      "content",
      "The other page",
    );

    // And again, back to the first page.
    await page
      .locator("article a.internal", { hasText: "index" })
      .first()
      .click();
    await expect(page).toHaveTitle(/Home page/);
    await expect(page.locator("head style#ext")).toHaveCount(1);
    await expect(page.locator('head meta[property="og:title"]')).toHaveCount(1);
    await expect(
      page.locator('head meta[property="og:title"]'),
    ).toHaveAttribute("content", /Home page/);

    expect(pageProblems.all()).toEqual([]);
  });
});
