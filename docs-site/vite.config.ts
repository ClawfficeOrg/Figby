import { pages, pathFor } from "./src/content.ts";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
export default defineConfig({
  plugins: [
    tanstackStart({
      pages: pages.map((p) => ({ path: pathFor(p.slug) })),
      prerender: {
        enabled: true,
        crawlLinks: false,
        autoSubfolderIndex: true,
        concurrency: 4,
        failOnError: true,
      },
    }),
    react(),
  ],
});
