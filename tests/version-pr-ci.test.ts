import { spawnSync } from "node:child_process";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import {
  PENDING_STEP,
  PENDING_STEP_V1,
  PENDING_STEP_V2,
  VERSION_PR_JOBS,
  VERSION_PR_JOBS_V1,
  patchCiWorkflow,
  patchReleaseWorkflow,
  type PatchResult,
} from "../scripts/lib/version-pr-ci.js";

const fixture = (name: string) =>
  readFileSync(
    join(import.meta.dirname, "fixtures", "version-pr-ci", name),
    "utf-8",
  );

function patched(result: PatchResult): string {
  if (result.status !== "patched") throw new Error(JSON.stringify(result));
  return result.text;
}

describe("patchCiWorkflow", () => {
  it("reproduces the note-properties prototype byte for byte", () => {
    expect(patched(patchCiWorkflow(fixture("ci.yml")))).toBe(
      fixture("ci.expected.yml"),
    );
  });

  it("is idempotent", () => {
    expect(patchCiWorkflow(fixture("ci.expected.yml"))).toEqual({
      status: "unchanged",
    });
  });

  it("gives every checkout the ref and stays valid YAML", () => {
    const text = patched(
      patchCiWorkflow(
        fixture("ci.yml").replace(
          "jobs:\n",
          "jobs:\n  other:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v5\n      - run: true\n",
        ),
      ),
    );
    const doc = parse(text) as {
      jobs: Record<string, { steps: { with?: { ref?: string } }[] }>;
    };
    expect(doc.jobs.other.steps[0].with?.ref).toBe("${{ inputs.ref }}");
    expect(doc.jobs.check.steps[0].with?.ref).toBe("${{ inputs.ref }}");
  });

  it("leaves unusual workflows for a person", () => {
    expect(patchCiWorkflow("on: [push]\n\njobs:\n").status).toBe("manual");
    expect(
      patchCiWorkflow(
        fixture("ci.yml").replace(
          "actions/checkout@v4\n",
          "actions/checkout@v4\n        with:\n          fetch-depth: 0\n",
        ),
      ).status,
    ).toBe("manual");
  });
});

describe("patchReleaseWorkflow", () => {
  it("reproduces the note-properties prototype byte for byte (trusted publishing)", () => {
    expect(patched(patchReleaseWorkflow(fixture("release-oidc.yml")))).toBe(
      fixture("release-oidc.expected.yml"),
    );
  });

  it("patches the npm-token variant the same way, keeping its publishing untouched", () => {
    const source = fixture("release-token.yml");
    const text = patched(patchReleaseWorkflow(source));
    const doc = parse(text) as {
      jobs: Record<
        string,
        {
          outputs?: Record<string, string>;
          permissions?: Record<string, string>;
          steps?: { id?: string; env?: Record<string, string> }[];
          uses?: string;
        }
      >;
    };
    expect(Object.keys(doc.jobs)).toEqual([
      "release",
      "version-pr-ci",
      "version-pr-status",
    ]);
    expect(doc.jobs.release.permissions?.statuses).toBe("write");
    expect(doc.jobs.release.outputs?.["pr-sha"]).toBe(
      "${{ steps.version-pr.outputs.sha }}",
    );
    const steps = doc.jobs.release.steps ?? [];
    const changesets = steps.find((s) => s.id === "changesets");
    expect(changesets?.env?.NPM_TOKEN).toBe("${{ secrets.NPM_TOKEN }}");
    expect(steps.at(-1)?.id).toBe("version-pr");
    expect(doc.jobs["version-pr-ci"].uses).toBe("./.github/workflows/ci.yml");
    // everything that was there is still there, in order
    expect(
      text.startsWith(
        source.replace(/\n$/, "").split("      id-token: write\n")[0],
      ),
    ).toBe(true);
  });

  it("is idempotent", () => {
    expect(patchReleaseWorkflow(fixture("release-oidc.expected.yml"))).toEqual({
      status: "unchanged",
    });
  });

  it("upgrades both earlier versions to the current steps", () => {
    const current = fixture("release-oidc.expected.yml");
    const v1 = current
      .replace(PENDING_STEP, PENDING_STEP_V1)
      .replace(VERSION_PR_JOBS, VERSION_PR_JOBS_V1);
    const v2 = current
      .replace(PENDING_STEP, PENDING_STEP_V2)
      .replace(VERSION_PR_JOBS, VERSION_PR_JOBS_V1);
    expect(v1).not.toBe(current);
    expect(v2).not.toBe(v1);
    // v1 read the head from the API; v2 from git, without retries
    expect(v1).toContain("--jq .head.sha)");
    expect(v2).toContain('cut -f1)\n          if [ -z "$sha" ]');
    for (const previous of [v1, v2]) {
      expect(patchReleaseWorkflow(previous)).toEqual({
        status: "patched",
        text: current,
        upgrade: true,
      });
    }
  });

  it("refuses when the changesets step isn't last", () => {
    const source = fixture("release-token.yml") + "      - run: echo after\n";
    expect(patchReleaseWorkflow(source).status).toBe("manual");
  });
});

/** The `run:` script of a step in the template, as GitHub runs it (de-indented). */
function runScript(step: string): string {
  const lines = step.split("\n");
  const start = lines.findIndex((l) => l.trim() === "run: |");
  const body = lines.slice(start + 1).filter((l) => l.trim() !== "");
  const indent = Math.min(...body.map((l) => l.length - l.trimStart().length));
  return body.map((l) => l.slice(indent)).join("\n") + "\n";
}

describe("the version PR steps under network errors", () => {
  /**
   * Runs a step's script with `bash -e` (GitHub's default) and stand-ins for gh, git and sleep:
   * `ghFailures` / `git` network errors first (exit 128), or git's exit code 2 (no branch).
   */
  function run(
    step: string,
    opts: { ghFailures?: number; git?: "missing" | number },
  ) {
    const dir = mkdtempSync(join(tmpdir(), "version-pr-step-"));
    try {
      const bin = join(dir, "bin");
      mkdirSync(bin);
      const stub = (name: string, body: string) => {
        writeFileSync(join(bin, name), `#!/usr/bin/env bash\n${body}\n`);
        chmodSync(join(bin, name), 0o755);
      };
      // fail the first n calls (a counter file per command)
      const flaky = (name: string, n: number) =>
        `c=$(cat "${dir}/${name}.count" 2>/dev/null || echo 0); echo $((c+1)) > "${dir}/${name}.count"\n` +
        `if [ "$c" -lt ${n} ]; then echo "${name}: connection reset" >&2; exit 128; fi`;
      stub(
        "gh",
        `${flaky("gh", opts.ghFailures ?? 0)}\necho "gh $*" >> "${dir}/calls"\n` +
          `case "$*" in *pulls/*) echo changeset-release/main ;; esac`,
      );
      stub(
        "git",
        `echo "git $*" >> "${dir}/calls"\n` +
          (opts.git === "missing"
            ? "exit 2"
            : `${flaky("git", opts.git ?? 0)}\nprintf 'abc123\\trefs/heads/changeset-release/main\\n'`),
      );
      stub("sleep", `echo "sleep $*" >> "${dir}/calls"`);
      const output = join(dir, "output");
      writeFileSync(output, "");
      const res = spawnSync(
        "bash",
        // PATH is set in the script too: some systems' bash startup files reset it
        [
          "--noprofile",
          "--norc",
          "-e",
          "-c",
          `PATH="${bin}:$PATH"\n${runScript(step)}`,
        ],
        {
          env: {
            PATH: `${bin}:${process.env.PATH}`,
            GITHUB_REPOSITORY: "o/r",
            GITHUB_OUTPUT: output,
            PR: "7",
            SHA: "abc123",
            RESULT: "success",
            RUN_URL: "https://example/run",
          },
          encoding: "utf-8",
          timeout: 20_000,
        },
      );
      const calls = readFileSync(join(dir, "calls"), "utf-8")
        .trim()
        .split("\n");
      return {
        code: res.status,
        stdout: res.stdout,
        output: readFileSync(output, "utf-8"),
        calls,
      };
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }

  it("retries gh and git ls-remote, then marks the pushed commit", () => {
    const r = run(PENDING_STEP, { ghFailures: 1, git: 2 });
    expect(r.code).toBe(0);
    expect(r.output).toBe("sha=abc123\n");
    // the branch name read after a retry isn't mixed with the retry message
    expect(r.calls).toContain(
      "git ls-remote --exit-code origin refs/heads/changeset-release/main",
    );
    expect(r.calls.filter((c) => c.startsWith("git ls-remote"))).toHaveLength(
      3,
    );
    expect(
      r.calls.some((c) => c.startsWith("gh api repos/o/r/statuses/abc123")),
    ).toBe(true);
    expect(r.calls.filter((c) => c.startsWith("sleep"))).toHaveLength(3);
  });

  it("fails at once when the branch isn't there (exit code 2)", () => {
    const r = run(PENDING_STEP, { git: "missing" });
    expect(r.code).toBe(1);
    expect(r.stdout).toContain(
      "::error::changeset-release/main is not on origin",
    );
    expect(r.calls.filter((c) => c.startsWith("git"))).toHaveLength(1);
    expect(r.calls.some((c) => c.includes("statuses"))).toBe(false);
  });

  it("gives up after 5 failed attempts", () => {
    const r = run(PENDING_STEP, { git: 9 });
    expect(r.code).toBe(1);
    expect(r.stdout).toContain("::error::git ls-remote failed (exit 128)");
    expect(r.calls.filter((c) => c.startsWith("git"))).toHaveLength(5);
    expect(r.output).toBe("");
  });

  it("retries the final status", () => {
    const step = VERSION_PR_JOBS.slice(
      VERSION_PR_JOBS.indexOf("      - name: Report CI result"),
    );
    const r = run(step, { ghFailures: 2 });
    expect(r.code).toBe(0);
    const posts = r.calls.filter((c) =>
      c.startsWith("gh api repos/o/r/statuses/abc123"),
    );
    expect(posts).toHaveLength(1);
    expect(posts[0]).toContain("state=success");
    expect(r.calls.filter((c) => c.startsWith("sleep"))).toHaveLength(2);
  });
});
