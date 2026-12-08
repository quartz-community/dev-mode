import { execSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import yaml from "yaml";
import { TIMEOUTS } from "./lib/exec.js";
import {
  addPluginsToManifest,
  newPluginRepos,
  type SyncableManifest,
} from "./lib/manifest-sync.js";

const ROOT = resolve(import.meta.dirname, "..");
const DEV_YAML = resolve(ROOT, "dev.yaml");

function ensureToken(): void {
  if (!process.env.GITHUB_TOKEN) {
    console.error(
      "GITHUB_TOKEN is required to sync the manifest.\n  Set it with: export GITHUB_TOKEN=ghp_...\n  Create at: https://github.com/settings/tokens",
    );
    process.exit(1);
  }
}

function listOrgRepos(): Array<{ name: string; description?: string | null }> {
  const output = execSync(
    "gh repo list quartz-community --json name,description --limit 200",
    {
      cwd: ROOT,
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "pipe"],
      timeout: TIMEOUTS.GIT_OP,
    },
  );
  let repos;
  try {
    repos = JSON.parse(output) as Array<{
      name: string;
      description?: string | null;
    }>;
  } catch {
    throw new Error("Failed to parse GitHub API response from 'gh repo list'");
  }
  return repos;
}

function main(): void {
  ensureToken();

  const repos = listOrgRepos();
  const text = readFileSync(DEV_YAML, "utf-8");
  const manifest = yaml.parse(text) as SyncableManifest;
  const additions = newPluginRepos(
    manifest,
    repos.map((repo) => repo.name),
  );

  if (additions.length === 0) {
    console.log("No new plugins found.");
    return;
  }

  writeFileSync(DEV_YAML, addPluginsToManifest(text, additions));

  console.log("Added plugins:");
  for (const name of additions) {
    console.log(`- ${name}`);
  }
}

try {
  main();
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exit(1);
}
