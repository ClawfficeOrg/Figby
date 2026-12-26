import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { File, wasi } from "@bjorn3/browser_wasi_shim";
import { WorkspaceFiles } from "../src/browser-files.ts";
import { startEditor } from "../src/editor-host.ts";
const read = (path) => readFileSync("dist/client/" + path);
const names = JSON.parse(readFileSync("src/generated/fonts.json"));
const fonts = new Map(
  names.map((name) => [
    name,
    new File(read("fonts/collection/" + name), { readonly: true }),
  ]),
);
const volume = new WorkspaceFiles(fonts, new Map());
const assets = readdirSync("dist/client/assets");
const wasm = assets.find((path) => /^editor-.*\.wasm$/.test(path));
assert(wasm);
const module = await WebAssembly.compile(read("assets/" + wasm));
assert(
  WebAssembly.Module.imports(module).every(
    (i) => i.module === "wasi_snapshot_preview1" && !i.name.startsWith("sock_"),
  ),
);
const open = (path, flags = 0, rights = wasi.RIGHTS_FD_READ) =>
  volume.path_open(0, path, flags, BigInt(rights), 0n, 0);
const font = open("fonts/standard.flf").fd_obj;
assert(font);
assert.notEqual(font.fd_write(new Uint8Array([1])).ret, 0);
assert.notEqual(font.fd_filestat_set_size(0n), 0);
for (const path of [
  "../project",
  "/etc/passwd",
  "fonts/../secret",
  "fonts/missing",
  "outside/path",
])
  assert.notEqual(open(path).ret, 0, path);
for (const path of [
  "../foo",
  "fonts/new.flf",
  "fonts/standard.flf",
  "./fonts/big.flf",
  "x/../a",
  "a/b",
  "fonts",
]) {
  assert.notEqual(
    open(path, wasi.OFLAGS_CREAT | wasi.OFLAGS_TRUNC, wasi.RIGHTS_FD_WRITE).ret,
    0,
    path,
  );
  assert.notEqual(volume.path_unlink(path).ret, 0, path);
  assert.notEqual(volume.path_link(path, new File([]), true), 0, path);
}
assert.equal(volume.changed.size, 0);
const key = (code, mod = 0) => ({
  Key: [code.length === 1 ? { Char: code } : code, mod],
});
async function run(fs, commands) {
  let output = "";
  const decoder = new TextDecoder();
  const tick = await startEditor(module, fs, (bytes) => {
    output += decoder.decode(bytes, { stream: true });
  });
  for (const command of [null, ...commands, null]) {
    const events = command
      ? [typeof command === "string" ? key(command) : command]
      : [];
    assert(tick(120, 44, events));
  }
  return output.replace(/\x1b\[[?\d;]*[A-Za-z]/g, "");
}
const output = await run(volume, [
  "c",
  "Enter",
  { Mouse: [{ Down: "Left" }, 35, 15, 0] },
  { Mouse: [{ Up: "Left" }, 35, 15, 0] },
  key("s", 2),
  "Enter",
]);
assert(output.includes("Brush"));
const data = volume.dir.contents.get("untitled.figmap")?.data;
assert(data?.length > 0);
const restored = new WorkspaceFiles(
  fonts,
  new Map([["untitled.figmap", data]]),
);
const restoredOutput = await run(restored, [
  "f",
  "Down",
  "Down",
  "Enter",
  "Enter",
]);
assert(restoredOutput.includes("untitled.figmap"));
assert(restoredOutput.includes("80x24") || restoredOutput.includes("80×24"));
const outline = new WorkspaceFiles(fonts, new Map());
await run(outline, [
  "n",
  "Enter",
  "Enter",
  "Enter",
  null,
  key("s", 2),
  "Enter",
]);
assert([...outline.dir.contents.keys()].some((name) => name.endsWith(".flf")));
console.log(
  "Verified full TUI input, font restrictions, font conversion and Figmap save/reopen.",
);
