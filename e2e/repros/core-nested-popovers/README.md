---
title: "Popovers: hovering a link inside a preview opens no nested preview"
issue: null
plugins: []
status: fixed # open | reproduced | fixed | wontfix
---

# Nested popovers

## Problem

Popovers are meant to nest, as in Obsidian Publish: hovering an internal link inside a preview
opens that page's preview, and the first stays open.

## Notes

No Quartz version set up the links inside a preview (`setupPopovers` runs on `nav`/`render`,
before a preview exists), and `showPopover` hid every other preview. Fixed in core (branch
`dev-mode/nested-popovers`): links are set up when their preview is added; each preview
records the one it was opened from (`data-parent-popover`), and showing or leaving a preview
keeps that chain open (`popoverChain`). Previews stay in the page across SPA navigations, so
their link listeners are not cleaned up on `nav`.
