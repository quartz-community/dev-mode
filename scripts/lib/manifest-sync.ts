import { isSeq, parseDocument } from "yaml";

export type SyncableManifest = {
  plugins: Array<string | { name: string }>;
  infrastructure?: Array<{ name: string }>;
  workspace?: { excludedRepos?: string[] };
};

/** Org repos that are neither plugins, infrastructure nor excluded in the manifest, sorted. */
export function newPluginRepos(
  manifest: SyncableManifest,
  repoNames: string[],
): string[] {
  const known = new Set([
    ...manifest.plugins.map((entry) =>
      typeof entry === "string" ? entry : entry.name,
    ),
    ...(manifest.infrastructure ?? []).map((entry) => entry.name),
    ...(manifest.workspace?.excludedRepos ?? []),
  ]);
  return repoNames
    .filter((name) => !known.has(name))
    .sort((a, b) => a.localeCompare(b));
}

/**
 * Appends `{ name }` entries to the manifest's `plugins` list and returns the new dev.yaml text.
 * Edits the parsed document rather than re-serialising the data, so comments, blank lines and
 * quoting elsewhere in the file stay as they are (re-serialising dropped them all).
 */
export function addPluginsToManifest(text: string, names: string[]): string {
  if (names.length === 0) return text;
  const doc = parseDocument(text);
  if (doc.errors.length > 0) {
    throw new Error(`dev.yaml does not parse: ${doc.errors[0]!.message}`);
  }
  const plugins = doc.get("plugins", true);
  if (!isSeq(plugins)) throw new Error("dev.yaml has no `plugins:` list");
  for (const name of names) plugins.add(doc.createNode({ name }));
  return doc.toString({ lineWidth: 0, flowCollectionPadding: false });
}
