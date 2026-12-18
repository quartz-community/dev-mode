import { test, expect } from "../../helpers/repro-fixture";

// quartz-community/table-of-contents#20: a folder's index.md with headings renders as a
// folder page without a table of contents, while the same note at the content root has one.

const headings = ["Heading 1", "Heading 2", "Heading 3"];

test.describe("Repro for quartz-community/table-of-contents#20", () => {
  test("control: root index.md shows its table of contents", async ({
    page,
    site,
    pageProblems,
  }) => {
    await page.goto(site.url("/"));
    const toc = page.locator(".right.sidebar .toc");
    await expect(toc).toBeVisible();
    await expect(toc.locator(".toc-content a")).toHaveText(headings);
    expect(pageProblems.all()).toEqual([]);
  });

  test("folder index.md shows its table of contents on the folder page", async ({
    page,
    site,
    pageProblems,
  }) => {
    await page.goto(site.url("folder/"));
    // it is the folder page: the listing of the folder's notes is there
    await expect(page.locator(".page-listing")).toContainText("A Note");
    const toc = page.locator(".right.sidebar .toc");
    await expect(toc).toBeVisible();
    await expect(toc.locator(".toc-content a")).toHaveText(headings);
    expect(pageProblems.all()).toEqual([]);
  });

  test("folder index.md keeps its table of contents after SPA navigation", async ({
    page,
    site,
  }) => {
    await page.goto(site.url("/"));
    await page
      .locator("article a.internal", { hasText: "the folder page" })
      .click();
    await expect(page.locator(".page-listing")).toContainText("A Note");
    await expect(page.locator(".right.sidebar .toc .toc-content a")).toHaveText(
      headings,
    );
  });

  // the same layout cleared the right sidebar on tag pages: tags/<tag>/index.md gives a tag's
  // page its text (tag-page), and its table of contents was dropped with the sidebar
  test("tags/<tag>/index.md shows its table of contents on the tag page", async ({
    page,
    site,
    pageProblems,
  }) => {
    await page.goto(site.url("tags/topic"));
    // it is the tag page: the listing of the tagged notes is there
    await expect(page.locator(".page-listing")).toContainText("A Note");
    const toc = page.locator(".right.sidebar .toc");
    await expect(toc).toBeVisible();
    await expect(toc.locator(".toc-content a")).toHaveText(headings);
    expect(pageProblems.all()).toEqual([]);
  });

  test("control: a generated folder page (no index.md) has no table of contents", async ({
    page,
    site,
    pageProblems,
  }) => {
    await page.goto(site.url("other/"));
    await expect(page.locator(".page-listing")).toContainText("Other Note");
    await expect(page.locator(".toc")).toHaveCount(0);
    expect(pageProblems.all()).toEqual([]);
  });

  test("control: folder page keeps graph and backlinks out of its right sidebar", async ({
    page,
    site,
  }) => {
    await page.goto(site.url("folder/"));
    await expect(page.locator(".right.sidebar .graph")).toHaveCount(0);
    await expect(page.locator(".right.sidebar .backlinks")).toHaveCount(0);
  });
});
