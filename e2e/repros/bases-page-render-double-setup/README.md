---
title: "bases-page: sort steps twice after render; .base page previews show only the title"
issue: null
plugins: [bases-page]
status: fixed # open | reproduced | fixed | wontfix
---

# bases-page: double setup, and previews of a `.base` page

## Problem

- The script set up headers and tabs on every `nav`/`render` (and at load) without checking
  whether they already were, so one header click could advance the sort two steps, and a
  `render` reset the selected view.
- A preview of a `.base` file's own page showed only its title: its body had no `popover-hint`.

## Notes

Fixed in bases-page (branch `dev-mode/setup-once`): a `WeakSet` of the bases already set up,
cleared by the same cleanup that removes their handlers; `BasesBody` gives the `.base` page's
root `popover-hint`. On 1.5.10, a click on a first load went none → desc, and after a `render`
none → asc → desc → none (three handlers).
