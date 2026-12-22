import type { Page } from "@playwright/test";

/**
 * Navigates with Quartz's SPA router (`window.spaNavigate`) and waits for the new URL. The router
 * is defined by a deferred script, so right after `page.goto` it can still be missing on a slow
 * machine (CI: "window.spaNavigate is not a function"): wait for it first.
 */
export async function spaNavigate(page: Page, url: string): Promise<void> {
  await page.waitForFunction(
    () => typeof (window as any).spaNavigate === "function",
  );
  await page.evaluate((u) => (window as any).spaNavigate(new URL(u)), url);
  await page.waitForURL(url);
}
