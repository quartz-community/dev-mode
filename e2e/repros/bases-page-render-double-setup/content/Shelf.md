---
title: Shelf
---

```base
views:
  - type: table
    name: Table
    filters:
      and:
        - file.inFolder("Books")
    order: [file.name, note.pages]
  - type: list
    name: List
    filters:
      and:
        - file.inFolder("Books")
    order: [file.name]
```
