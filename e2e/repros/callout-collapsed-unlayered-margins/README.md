---
title: "a folded callout keeps its children's margins when site CSS sets them outside a layer"
issue: null
plugins: [obsidian-flavored-markdown]
status: fixed # jackyzha0/quartz 5c35522 (Quartz 5.5.0)
---

# a folded callout keeps its children's margins when site CSS sets them outside a layer

Seen on https://ludwiga.fr/musique/piano/cursus-de-piano (plain Quartz): a folded callout was 637px tall, its title 60px.

## Notes

Quartz folds a callout by giving each child of `.callout-content` zero height, margin and padding (`quartz/styles/callouts.scss`, in the `quartz-base` layer). The site's custom.scss sets heading margins (`article :is(h1, …, h6) { margin: … }`) outside any layer, and unlayered CSS beats layered CSS whatever the specificity, so the headings kept their margins and the `.callout-content` grid kept their height (obsidian-flavored-markdown's `grid-template-rows: 0fr` only folds the first row). The spec adds such a rule with `addStyleTag`, since repros can't change custom.scss.
