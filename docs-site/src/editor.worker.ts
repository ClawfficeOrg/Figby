import { File } from "@bjorn3/browser_wasi_shim";
import { WorkspaceFiles, openStorage } from "./browser-files";
import { startEditor } from "./editor-host";
import names from "./generated/fonts.json";
import binary from "./generated/editor.wasm?url";

let cols = 112,
  rows = 40,
  stopped = false,
  paused = false;
const events: unknown[] = [];
self.onmessage = ({ data }) => {
  if (data.stop) stopped = true;
  if (data.pause !== undefined) paused = data.pause;
  if (data.cols) {
    cols = data.cols;
    rows = data.rows;
  }
  if (data.event) events.push(data.event);
};

async function boot() {
  const [module, collection, { db, files }] = await Promise.all([
    WebAssembly.compileStreaming(fetch(binary)),
    Promise.all(
      names.map(async (name) => {
        const response = await fetch(
          "/fonts/collection/" + encodeURIComponent(name),
        );
        if (!response.ok) throw Error("Could not load bundled fonts");
        return [
          name,
          new File(await response.arrayBuffer(), { readonly: true }),
        ] as const;
      }),
    ),
    openStorage(),
  ]);
  const volume = new WorkspaceFiles(new Map(collection), files);
  const tick = await startEditor(module, volume, (bytes) =>
    self.postMessage({ bytes }),
  );
  self.postMessage({ ready: true });
  try {
    while (!stopped || events.length) {
      if (!paused || events.length) {
        const active = tick(cols, rows, events.splice(0));
        if (volume.changed.size) {
          const saved = [...volume.changed].filter((name) =>
            volume.dir.contents.has(name),
          );
          try {
            await volume.flush(db);
            if (saved.length) self.postMessage({ saved: saved.at(-1) });
          } catch {
            self.postMessage({ storageError: true });
            volume.changed.clear();
          }
        }
        if (!active) {
          self.postMessage({ quit: true });
          break;
        }
      }
      if (!stopped)
        await new Promise((resolve) => setTimeout(resolve, paused ? 150 : 25));
    }
  } finally {
    db.close();
    self.close();
  }
}
boot().catch((error) => {
  console.error(error);
  self.postMessage({ failed: true });
  self.close();
});
