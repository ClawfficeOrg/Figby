import { ConsoleStdout, WASI, OpenFile, File } from "@bjorn3/browser_wasi_shim";
import type { WorkspaceFiles } from "./browser-files";

export async function startEditor(
  module: WebAssembly.Module,
  volume: WorkspaceFiles,
  output: (data: Uint8Array) => void,
) {
  const stdin = new OpenFile(new File([]));
  const runtime = new WASI(
    ["figby"],
    ["FIGBY_ICONS=nerd", "FIGLET_FONTDIR=/fonts"],
    [
      stdin,
      new ConsoleStdout(output),
      ConsoleStdout.lineBuffered((line) => console.error(line)),
      volume,
    ],
    { debug: false },
  );
  const instance = await WebAssembly.instantiate(module, {
    wasi_snapshot_preview1: runtime.wasiImport,
  });
  const { memory, figby_tick: tick } = instance.exports;
  if (!(memory instanceof WebAssembly.Memory) || typeof tick !== "function")
    throw Error("Invalid editor binary");
  runtime.initialize({ exports: { memory } });
  return (cols: number, rows: number, events: unknown[]) => {
    const data = events.length
      ? new TextEncoder().encode(JSON.stringify(events))
      : new Uint8Array();
    stdin.file.data = data;
    stdin.file_pos = 0n;
    const active = tick(cols, rows, data.byteLength);
    if (active < 0) throw Error("Figby could not process input");
    return active === 1;
  };
}
