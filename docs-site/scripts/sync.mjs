import { pages, pathFor } from "../src/content.ts";
import { writeFileSync, copyFileSync, mkdirSync, readdirSync } from "node:fs";
// The font list is fixed at build time. Never turn an editor path into a URL.
const collection = "public/fonts/collection";
mkdirSync(collection, { recursive: true });
const names = readdirSync("../fonts")
  .filter((name) => /^[a-z0-9_-]+\.flf$/i.test(name))
  .sort();
for (const name of names)
  copyFileSync("../fonts/" + name, collection + "/" + name);
for (const name of ["FiraMono-Regular.ttf", "LICENSE-FiraMono.txt"])
  copyFileSync("../figby-rs/tests/fixtures/" + name, collection + "/" + name);
writeFileSync(
  "src/generated/fonts.json",
  JSON.stringify([...names, "FiraMono-Regular.ttf"]),
);

mkdirSync("public/media", { recursive: true });
for (const dir of ["recordings", "../assets/e2e-art/timelapse/astra"])
  for (const file of readdirSync(dir))
    if (/\.(cast|apng|figmap)$/.test(file) && file !== "controls.cast")
      copyFileSync(dir + "/" + file, "public/media/" + file);

const locations = pages.map(
  (p) =>
    "<url><loc>https://figby.clawffice.org" + pathFor(p.slug) + "</loc></url>",
);
writeFileSync(
  "public/sitemap.xml",
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    locations.join("\n") +
    "\n</urlset>\n",
);
