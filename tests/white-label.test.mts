import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

// This repo is the white-label version of a client project. No name from the
// original client, its product, founder or flagship project may come back.
// The pattern is built from parts so this file doesn't match itself.
const BANNED = new RegExp(["lux" + "wall", "enth" + "ermal", "thom" + "sen", "nomad " + "tower", "1250 " + "broadway"].join("|"), "i");

const ROOT = path.resolve(import.meta.dirname, "..");
const SKIP_DIRS = new Set(["node_modules", ".next", ".git", ".vercel"]);
// Public NYC datasets may name real buildings; they hold no client content.
const SKIP_FILES = new Set(["package-lock.json"]);
const isDataset = (rel: string) => rel.startsWith(path.join("src", "data")) && rel.endsWith(".json");
const TEXT = /\.(ts|tsx|mts|mjs|js|json|css|md|txt|example|yml|yaml)$/;

function* files(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) {
      if (!SKIP_DIRS.has(name)) yield* files(full);
    } else if (TEXT.test(name) || name.startsWith(".env")) {
      yield full;
    }
  }
}

describe("white label", () => {
  test("no file names the original client, its product, founder or flagship", () => {
    const hits: string[] = [];
    for (const file of files(ROOT)) {
      const rel = path.relative(ROOT, file);
      if (SKIP_FILES.has(path.basename(file)) || isDataset(rel)) continue;
      const lines = readFileSync(file, "utf8").split(/\r?\n/);
      lines.forEach((line, i) => {
        if (BANNED.test(line)) hits.push(`${rel}:${i + 1}`);
      });
    }
    assert.deepEqual(hits, []);
  });
});
