import { pages, pathFor } from "../src/content.ts";
import { writeFileSync, copyFileSync, mkdirSync, readdirSync } from "node:fs";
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
