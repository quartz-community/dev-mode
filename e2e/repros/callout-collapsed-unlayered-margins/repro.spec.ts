import { test, expect } from "../../helpers/repro-fixture";
import type { Page } from "@playwright/test";
// Quartz folds a callout in the quartz-base layer; a site's custom.scss is outside any layer, so
// heading margins set there beat the fold and the folded callout kept their height. The fix must
// keep the fold animated (an earlier one gave the content box height: 0, which made it jump).
const SITE_CSS =
  "article :is(h1, h2, h3, h4, h5, h6) { margin: 2rem 0; padding: 0.5rem 0 }";

async function heights(page: Page) {
  return page.locator(".callout").evaluate((el) => ({
    callout: el.getBoundingClientRect().height,
    title: el.querySelector(".callout-title")!.getBoundingClientRect().height,
  }));
}

/** Clicks the title and records the callout's height on each frame for 400ms. */
async function clickAndSample(page: Page) {
  return page.locator(".callout").evaluate(
    (el) =>
      new Promise<number[]>((resolve) => {
        const frames: number[] = [];
        const start = performance.now();
        (el.querySelector(".callout-title") as HTMLElement).click();
        const sample = () => {
          frames.push(el.getBoundingClientRect().height);
          if (performance.now() - start < 400) requestAnimationFrame(sample);
          else resolve(frames);
        };
        requestAnimationFrame(sample);
      }),
  );
}

for (const siteCss of [false, true]) {
  test(`a folded callout is as tall as its title and folds smoothly${siteCss ? " with unlayered site CSS" : ""}`, async ({
    page,
    site,
  }) => {
    await page.goto(site.url());
    if (siteCss) await page.addStyleTag({ content: SITE_CSS });
    const folded = await heights(page);
    // the title plus the callout's two 1px borders
    expect(folded.callout).toBeLessThanOrEqual(folded.title + 2);

    await page.locator(".callout-title").click();
    await expect(page.locator(".callout")).not.toHaveClass(/is-collapsed/);
    await expect(page.getByText("Last text.")).toBeVisible();
    // let any opening transition finish
    await page.waitForTimeout(300);
    const open = await heights(page);
    expect(open.callout).toBeGreaterThan(folded.title + 100);

    const frames = await clickAndSample(page);
    await expect(page.locator(".callout")).toHaveClass(/is-collapsed/);
    // folds back to its title …
    expect(frames.at(-1)!).toBeLessThanOrEqual(folded.title + 2);
    // … through at least one frame in between, not in a single jump
    const between = frames.filter(
      (h) => h > folded.title + 10 && h < open.callout - 10,
    );
    expect(between.length, `frames: ${frames.join(", ")}`).toBeGreaterThan(0);
  });
}
