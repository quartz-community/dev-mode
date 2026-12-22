---
title: "Folder page drops the table of contents of its index.md"
issue: "quartz-community/table-of-contents#20"
plugins: [table-of-contents, folder-page]
status: fixed # open | reproduced | fixed | wontfix
---

# Repro for quartz-community/table-of-contents#20

## Problem

A folder's `index.md` with `##` headings renders as a folder page without a table of
contents, while the same note at the content root (`content/index.md`) has one
(quartz.jzhao.xyz/cli/, /features/).

## Steps

1. `just site-serve repro:toc-20-folder-page`
2. Open `/` (TOC in the right sidebar), then `/folder/` (no TOC).

## Expected

`/folder/` shows the folder listing and a table of contents of its three headings, also after
SPA navigation; a generated folder page (`/other/`, no index note) has none; graph and
backlinks stay off folder pages.

## Actual (before the fix)

The right sidebar of `/folder/` is empty.

## Notes

- Not a plugin bug: the TOC transformer writes `file.data.toc` for `folder/index.md` and the
  component would render it. Quartz core's default layout (`quartz.config.default.yaml`, and
  every `quartz/cli/templates/*.yaml`) had `layout.byPageType.folder.positions.right: []`
  (and the same for `tag`), which clears the whole right slot — graph, backlinks _and_
  table of contents — on folder-page pages. The root `index.md` is a content page, so it kept it.
- Fix (jackyzha0/quartz, branch `dev-mode/toc-20-folder-page`): replace the cleared slot with
  `exclude: [reader-mode, graph, backlinks]` for `folder` and `tag`; `docs/layout.md` example
  updated; unit test in `quartz/plugins/loader/config-loader.extends.test.ts`.
- Existing sites keep their own `quartz.config.yaml`, so they get the TOC only after making the
  same change there (stated in the changeset).
- Verify against the worktree: `DEV_MODE_QUARTZ_DIR=.dev/wt/quartz-toc20 just repro-check toc-20-folder-page`
  (fails against `repos/quartz` until the fix lands on v5; set `status: fixed` then — kept
  `reproduced` so `just e2e` stays green meanwhile).

Tag pages: `tags/<tag>/index.md` gives a tag's page its text (tag-page), and the same layout cleared its right sidebar. With the core fix, the table of contents also needs tag-page to pass the note's `toc` to the page (quartz-community/tag-page branch `dev-mode/tag-note-toc`); without it the tag page's right sidebar stays empty. With both, all six tests pass (`DEV_MODE_QUARTZ_DIR=<core worktree>` and that worktree's tag-page built from the branch).

Fixed by jackyzha0/quartz#2805 (on v5) and quartz-community/tag-page#23.
