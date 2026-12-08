import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import {
  addPluginsToManifest,
  newPluginRepos,
  type SyncableManifest,
} from "../scripts/lib/manifest-sync.js";

const devYaml = readFileSync(
  join(import.meta.dirname, "..", "dev.yaml"),
  "utf-8",
);

describe("addPluginsToManifest", () => {
  it("only adds lines: comments, blank lines and quoting stay (the real dev.yaml)", () => {
    const next = addPluginsToManifest(devYaml, ["new-plugin", "other-plugin"]);
    const before = devYaml.split("\n");
    const after = next.split("\n");
    expect(after.length).toBe(before.length + 2);
    // every original line is still there, in order; the two new ones are the additions
    let j = 0;
    const added: string[] = [];
    for (const line of after) {
      if (line === before[j]) j++;
      else added.push(line);
    }
    expect(j).toBe(before.length);
    expect(added).toEqual(["  - name: new-plugin", "  - name: other-plugin"]);
    const plugins = (parse(next) as SyncableManifest).plugins;
    expect(plugins.slice(-2)).toEqual([
      { name: "new-plugin" },
      { name: "other-plugin" },
    ]);
  });

  it("keeps a comment inside the plugins list and the blank line before the next key", () => {
    const text = [
      "version: 1",
      "",
      "plugins:",
      "  - name: a",
      "  - name: tui",
      "    # runs under bun",
      "    standalone: true",
      "",
      "presets:",
      "  minimal:",
      '    description: "Core"',
      "",
    ].join("\n");
    expect(addPluginsToManifest(text, ["b"])).toBe(
      [
        "version: 1",
        "",
        "plugins:",
        "  - name: a",
        "  - name: tui",
        "    # runs under bun",
        "    standalone: true",
        "  - name: b",
        "",
        "presets:",
        "  minimal:",
        '    description: "Core"',
        "",
      ].join("\n"),
    );
  });

  it("returns the text unchanged when there is nothing to add", () => {
    expect(addPluginsToManifest(devYaml, [])).toBe(devYaml);
  });
});

describe("newPluginRepos", () => {
  it("skips plugins, infrastructure and excluded repos, sorted", () => {
    const manifest: SyncableManifest = {
      plugins: ["a", { name: "b" }],
      infrastructure: [{ name: "types" }],
      workspace: { excludedRepos: ["action"] },
    };
    expect(
      newPluginRepos(manifest, ["zeta", "a", "b", "types", "action", "alpha"]),
    ).toEqual(["alpha", "zeta"]);
  });
});
