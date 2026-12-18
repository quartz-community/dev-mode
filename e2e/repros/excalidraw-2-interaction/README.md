---
title: "enableInteraction: false does not stop pan/zoom"
issue: "quartz-community/obsidian-plugin-excalidraw#2"
plugins: [obsidian-plugin-excalidraw]
status: fixed # 1.2.0 (b4a6f07 + aca62e7, merged as e3cc640), on npm; issue still open
---

# enableInteraction: false does not stop pan/zoom (quartz-community/obsidian-plugin-excalidraw#2)

## Problem

With `options: { enableInteraction: false }` the drawing could still be panned and zoomed.

## Steps

1. `just site-serve repro:excalidraw-2-interaction`, open `/embed`
2. Wheel over the embedded drawing, drag it.

## Expected

The embedded drawing (`![[boards/One.excalidraw]]`) does not move (svg keeps no `transform`) and
shows no zoom buttons, on a direct load and after SPA navigation. Controls: an embed with
`|interactive`, and the drawing page `/boards/one.excalidraw`, stay pannable and zoomable.

## Actual (1.1.5 and earlier)

Wheel + drag moved the embed: `translate(60px, 40px) scale(1.15)`; zoom buttons visible.
Verified by building this repro against a 1.1.5 checkout (dc52b94): both non-control tests fail
with exactly that, both controls pass. On main (1.2.1) all 4 pass.

## Notes

Up to 1.1.5 `enableInteraction` was declared in the options type and README but the client script
(`src/components/scripts/excalidraw.inline.ts`) never read it. 1.2.0 renders
`data-enable-interaction` on `.excalidraw-page`, and `initPanZoom` returns before wiring any
handlers when `isInteractive()` (`src/util/interaction.ts`, unit-tested in
`test/interaction.test.ts`) is false; CSS hides the controls for `data-interactive != true`.

By design (aca62e7, README), the option applies to **embeds and popover previews only**: a drawing
page (`*.excalidraw` page) can always be panned and zoomed. If the reporter meant the drawing page
itself, that is a product decision, not a bug — the last control test documents it.
