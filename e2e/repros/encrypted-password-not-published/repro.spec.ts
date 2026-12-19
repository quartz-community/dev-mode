import { test, expect } from "../../helpers/repro-fixture";

// With note-properties' `includeAll: true`, an encrypted page's `password` frontmatter was shown in
// its properties view, in the page's HTML in the clear, outside the encrypted content. A Bases
// view with a `password` column could show it too.
//
// Expected: the password is in no published page; the page still opens with it.

const PASSWORD = "correct-horse-staple";

test("the password is not in the encrypted page's HTML", async ({
  page,
  site,
}) => {
  const res = await page.request.get(site.url("secret"));
  expect(res.status()).toBe(200);
  const html = await res.text();
  expect(html).toContain("encrypted-page");
  expect(html).not.toContain(PASSWORD);
});

test("the password is not in a Bases view that lists it", async ({
  page,
  site,
}) => {
  const res = await page.request.get(site.url("list.base"));
  expect(res.status()).toBe(200);
  expect(await res.text()).not.toContain(PASSWORD);
});

test("control: the page opens with the password", async ({ page, site }) => {
  await page.goto(site.url("secret"));
  await page.locator(".encrypted-page-input").fill(PASSWORD);
  await page.locator(".encrypted-page-submit").click();
  await expect(page.locator("article")).toContainText("The secret text.");
});
