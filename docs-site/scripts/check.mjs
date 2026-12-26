import { readFileSync, existsSync } from "node:fs";
import assert from "node:assert/strict";
import { pages, pathFor } from "../src/content.ts";
const read = (path) => readFileSync("dist/client/" + path, "utf8");
const clips = JSON.parse(readFileSync("src/clips.json", "utf8"));
const routes = new Set(pages.map((p) => pathFor(p.slug)));
const sources = new Set();
assert.equal(routes.size, pages.length);
for (const page of pages) {
  const html = read(pathFor(page.slug) + "/index.html");
  assert(
    html.includes("<h1>") &&
      html.includes("figby.clawffice.org" + pathFor(page.slug) + '"'),
    page.slug,
  );
  for (const [, link] of html.matchAll(/(?:href|src)="(\/[^"?#]*)/g)) {
    assert(routes.has(link) || existsSync("dist/client" + link), link);
  }
  const { source, duration, start } = clips[page.clip];
  const path = source === "dusk" ? "dusk.cast" : "media/" + source + ".cast";
  const [head, ...events] = read(path)
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  assert.equal(head.version, 3);
  assert(
    duration > 0 &&
      events.reduce((sum, [dt]) => sum + dt, 0) + 0.01 >= start + duration,
    page.clip,
  );
  assert(existsSync("dist/client/clips/" + page.clip + ".gif"), page.clip);
  sources.add(path);
}
assert.equal(pages.filter((p) => p.key).length, 16);
console.log(
  "Verified " +
    pages.length +
    " routes, " +
    sources.size +
    " sources, all GIF fallbacks and local links.",
);
