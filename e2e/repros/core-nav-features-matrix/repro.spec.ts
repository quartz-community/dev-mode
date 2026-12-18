import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
// the repro fixture's test: this repro's README status marks the popover variants expected to fail
// while jackyzha0/quartz#2779 isn't on v5 ("control:" tests always pass)
import { test, expect, type Page } from "../../helpers/repro-fixture";
import { prepareSite } from "../../../scripts/lib/site-target.js";
import {
  startStaticServer,
  type StaticServerHandle,
} from "../../../scripts/lib/static-server.js";

// SPA navigation, popovers and prefetching are separate settings, but their scripts depend on each
// other: the router and popovers take prefetched pages (window.quartzPrefetch), prefetching without
// the router asks the browser instead (speculation rules), `prenav` exists only with the router,
// and an offline build turns all three off. For every combination (and offline), this checks in a
// browser what Quartz's capability check reports (quartz/plugins/loader/capabilities.ts): which
// events fire, which globals exist, and that previews and navigation work without errors.
// jackyzha0/quartz#2779 adds the `popover` event.

const REPRO = "core-nav-features-matrix";

interface Variant {
  enableSPA: boolean;
  enablePopovers: boolean;
  prefetch: "off" | "viewport" | "hover";
  offline?: boolean;
}

const variants: Variant[] = [];
for (const enableSPA of [true, false])
  for (const enablePopovers of [true, false])
    for (const prefetch of ["off", "viewport", "hover"] as const)
      variants.push({ enableSPA, enablePopovers, prefetch });
// an offline build turns all three off, whatever the configuration says
variants.push({
  enableSPA: true,
  enablePopovers: true,
  prefetch: "viewport",
  offline: true,
});

const label = (v: Variant) =>
  `SPA ${v.enableSPA ? "on" : "off"}, popovers ${v.enablePopovers ? "on" : "off"}, prefetch ${v.prefetch}${v.offline ? ", --offline" : ""}`;
const id = (v: Variant) =>
  `${REPRO}-${v.enableSPA ? "spa" : "nospa"}-${v.enablePopovers ? "pop" : "nopop"}-${v.prefetch}${v.offline ? "-offline" : ""}`;

/** Records the core events (and a popover event's element) from before the first script runs. */
async function recordEvents(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __events: string[]; __load: number };
    w.__events = [];
    w.__load = Math.random();
    for (const type of ["nav", "prenav", "popover"]) {
      document.addEventListener(type, (e) => {
        const element = (e as CustomEvent<{ element?: Element }>).detail
          ?.element;
        w.__events.push(
          type === "popover"
            ? `popover:${element?.classList.contains("popover") && element.parentElement === document.body ? "element" : "none"}`
            : type,
        );
      });
    }
  });
}
const events = (page: Page) =>
  page.evaluate(() => (window as unknown as { __events: string[] }).__events);
const loadId = (page: Page) =>
  page.evaluate(() => (window as unknown as { __load: number }).__load);

test.describe.configure({ mode: "parallel" });

for (const v of variants) {
  test.describe(label(v), () => {
    let server: StaticServerHandle | undefined;
    let siteDir = "";

    test.beforeAll(async () => {
      test.setTimeout(120_000);
      const dir = mkdtempSync(join(tmpdir(), "nav-matrix-"));
      const overlay = join(dir, "quartz.config.yaml");
      writeFileSync(
        overlay,
        `extends: ${join(import.meta.dirname, "quartz.config.yaml")}\n` +
          `configuration:\n  enableSPA: ${v.enableSPA}\n  enablePopovers: ${v.enablePopovers}\n  prefetch: ${v.prefetch}\n`,
      );
      const site = await prepareSite(`repro:${REPRO}`, {
        name: id(v),
        config: overlay,
        extraArgs: v.offline ? ["--offline"] : [],
      });
      siteDir = site.siteDir;
      if (!v.offline) server = await startStaticServer({ root: siteDir });
    });

    test.afterAll(async () => {
      await server?.close();
    });

    // Without popovers nothing here depends on jackyzha0/quartz#2779: those variants are controls
    // (they pass on v5 too); the others are the repro until #2779 is on v5.
    const popoversOn = v.enablePopovers && !v.offline;
    test(`${popoversOn ? "" : "control: "}events, globals, preview and navigation match the settings`, async ({
      page,
    }) => {
      const offline = v.offline === true;
      const spa = v.enableSPA && !offline;
      const popovers = v.enablePopovers && !offline;
      const prefetch = !offline && v.prefetch !== "off";

      const problems: string[] = [];
      page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
      page.on(
        "console",
        (m) => m.type() === "error" && problems.push(`console: ${m.text()}`),
      );
      const betaRequests: number[] = [];
      page.on("request", (r) => {
        if (
          /\/beta(\.html)?$/.test(new URL(r.url()).pathname) &&
          r.resourceType() !== "document"
        )
          betaRequests.push(Date.now());
      });
      await recordEvents(page);

      const home = offline ? `file://${siteDir}/index.html` : server!.url("");
      await page.goto(home, { waitUntil: "load" });
      await page.waitForTimeout(1500);

      // globals: the no-SPA shim defines spaNavigate and addCleanup too
      const globals = await page.evaluate(() => {
        const w = window as unknown as Record<string, unknown>;
        return {
          spaNavigate: typeof w.spaNavigate,
          addCleanup: typeof w.addCleanup,
          quartzPrefetch: typeof w.quartzPrefetch,
        };
      });
      expect(globals.spaNavigate).toBe("function");
      expect(globals.addCleanup).toBe("function");
      expect(
        globals.quartzPrefetch !== "undefined",
        "window.quartzPrefetch",
      ).toBe(prefetch);
      expect(await events(page)).toEqual(["nav"]);

      // viewport prefetching starts without a hover: the router fetches the page, without the
      // router the browser is asked to (speculation rules or <link rel="prefetch">)
      const askedBrowser = () =>
        page.evaluate(() =>
          [
            ...document.querySelectorAll(
              'script[type="speculationrules"], link[rel="prefetch"]',
            ),
          ].some(
            (el) =>
              (el.textContent ?? "").includes("beta") ||
              (el as HTMLLinkElement).href?.includes("beta"),
          ),
        );
      if (v.prefetch === "viewport" && prefetch) {
        if (spa)
          expect(betaRequests.length, "router prefetched the page").toBe(1);
        else
          expect(await askedBrowser(), "browser asked to prefetch").toBe(true);
      } else {
        expect(betaRequests.length, "nothing fetched before a hover").toBe(0);
      }

      // hover: a preview with popovers on, one "popover" event with the preview's element
      const link = page.locator('article a.internal[href*="beta"]').first();
      await link.hover();
      await page.waitForTimeout(1200);
      const preview = page.locator("body > .popover.active-popover");
      if (popovers) {
        await expect(preview).toHaveCount(1);
        await expect(preview).toContainText("shown in a popover preview");
      } else {
        // (search's result preview is also a `.popover`, inside the search component)
        await expect(page.locator("body > .popover")).toHaveCount(0);
      }
      // hovering again shows the same preview: no second event
      await page.mouse.move(0, 0);
      await page.waitForTimeout(300);
      await link.hover();
      await page.waitForTimeout(800);
      expect(await events(page)).toEqual([
        "nav",
        ...(popovers ? ["popover:element"] : []),
      ]);

      // click: the router navigates in place (prenav, nav), else the page loads anew
      const before = await loadId(page);
      await page.mouse.move(0, 0);
      await link.click();
      await page.waitForURL(/beta/);
      await page.waitForTimeout(800);
      expect(
        (await loadId(page)) === before,
        "same document (SPA navigation)",
      ).toBe(spa);
      expect(await events(page)).toEqual(
        spa
          ? ["nav", ...(popovers ? ["popover:element"] : []), "prenav", "nav"]
          : ["nav"],
      );
      await expect(page.locator("article")).toContainText(
        "shown in a popover preview",
      );

      // with the router and prefetching, a page is fetched once for the prefetch, the preview and
      // the navigation together
      if (spa && prefetch)
        expect(betaRequests.length, "beta fetched once").toBe(1);

      expect(problems).toEqual([]);
    });
  });
}
