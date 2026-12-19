---
title: "Encrypted pages: the password was published with note-properties includeAll"
issue: null
plugins: [encrypted-pages, note-properties, bases-page]
status: fixed # open | reproduced | fixed | wontfix
---

# Encrypted pages: the password is not published

## Problem

With note-properties' `includeAll: true`, an encrypted page's properties view listed its
`password` field, so the password was in the page's HTML in the clear, outside the encrypted
content. The default `includedProperties` list doesn't include it; any plugin that shows
frontmatter (a Bases view with a `password` column) could.

## Notes

encrypted-pages' transformer now takes its password field out of `file.data.frontmatter` and out of
note-properties' copy (`file.data.noteProperties.properties`) once it has encrypted the page, and
keeps the password under `encryptedPagesPassword`, which no component shows. Its virtual-page pass
and the shadow-index emitter read it from there.
