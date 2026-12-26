import { readFileSync, existsSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
import { pages, pathFor } from "../src/content.ts";
import { initSync, WebApp } from "../src/generated/figby.js";

// Exercise the compiled Rust editor shipped to readers, including VT input.
const assets = readdirSync("dist/client/assets");
const binary = assets.find((name) => /^figby_bg-.*\.wasm$/.test(name));
assert(binary && assets.some((name) => /^ghostty-vt-.*\.wasm$/.test(name)));
initSync({ module: readFileSync("dist/client/assets/" + binary) });
const editor = new WebApp();
assert.deepEqual(editor.fonts(), ["standard", "banner", "big"]);
editor.input("\x15");
editor.input("A🦀B");
editor.input("\x1b[D");
editor.input("\x7f");
assert.equal(editor.text(), "AB");
assert.equal(editor.cursor(), 1);
const first = editor.banner();
assert.ok(first.trim());
editor.input("\x1b[B");
assert.equal(editor.selected, 1);
assert.notEqual(editor.banner(), first);
editor.input("\x1b[3~");
assert.equal(editor.text(), "A");
editor.input("\x1b[2J");
assert.equal(editor.text(), "A");
editor.input("x".repeat(200));
assert.equal(editor.text().length, 128);
editor.free();

const read = (path) => readFileSync("dist/client/" + path, "utf8");
const clips = JSON.parse(readFileSync("src/clips.json", "utf8"));
const routes = new Set(pages.map((p) => pathFor(p.slug)));
assert.equal(read("fonts/figby-icons.woff").slice(0, 4), "wOFF");
assert(existsSync("dist/client/fonts/LICENSE.txt"));
const sources = new Map();
const walkthroughs = new Set();
let stepCount = 0;
assert.equal(routes.size, pages.length);
for (const page of pages) {
  const html = read(pathFor(page.slug) + "/index.html");
  assert(
    html.includes("<h1>") &&
      html.includes("Open Figby Web in split view") &&
      html.includes("figby.clawffice.org" + pathFor(page.slug) + '"'),
    page.slug,
  );
  for (const [, link] of html.matchAll(/(?:href|src)="(\/[^"?#]*)/g)) {
    assert(routes.has(link) || existsSync("dist/client" + link), link);
  }
  const lesson = page.slug === "introduction" ? "hello" : page.clip;
  assert(!walkthroughs.has(lesson), lesson);
  walkthroughs.add(lesson);
  assert(html.includes("/clips/" + lesson + ".png"), lesson);
  assert(html.includes('aria-label="Walkthrough steps"'), page.slug);
  const { steps } = clips[lesson];
  assert(steps.length >= 2, lesson);
  assert.equal(steps[0].at, 0, lesson);
  stepCount += steps.length;
  if (page.key) {
    assert.equal(lesson, page.slug);
    assert(steps.length >= 3 && clips[lesson].duration >= 8, lesson);
  }
}
for (const name of [...walkthroughs, "dusk"]) {
  const { source, duration, start, steps, cols, rows } = clips[name];
  const path = source === "dusk" ? "dusk.cast" : "media/" + source + ".cast";
  if (!sources.has(path)) {
    const raw = read(path);
    const [head, ...events] = raw
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    assert.equal(head.version, 3);
    assert(!raw.includes("/Users/") && !raw.includes("/home/"), path);
    if (!["orbit", "cli", "dusk", "tour"].includes(source)) {
      // Verify both a BMP icon and a supplementary-plane icon beside their labels.
      assert(
        raw.includes("\uf1fc Brush") && raw.includes("\u{f055e} Line"),
        path,
      );
    }
    let end = 0;
    const outputs = [];
    for (const [dt, kind] of events) {
      assert(dt >= 0 && (kind === "o" || kind === "m"), path);
      end += dt;
      if (kind === "o") outputs.push(end);
    }
    sources.set(path, { head, end, outputs });
  }
  const { head, end, outputs } = sources.get(path);
  assert.equal(head.term.cols, cols);
  assert.equal(head.term.rows, rows);
  assert(start >= 0 && duration > 0 && end + 0.01 >= start + duration, name);
  assert(
    outputs.some((t) => t >= start && t <= start + duration),
    name,
  );
  for (const [i, step] of steps.entries()) {
    assert(
      step.text.trim() &&
        step.at < duration &&
        (i === 0 || step.at > steps[i - 1].at),
      name,
    );
  }
  assert(read("clips/" + name + ".gif").startsWith("GIF8"), name);
}
assert.equal(pages.filter((p) => p.key).length, 16);
console.log(
  `Verified ${pages.length} routes, ${walkthroughs.size} walkthroughs, ${stepCount} steps, ${sources.size} sources, GIF fallbacks and local links.`,
);
