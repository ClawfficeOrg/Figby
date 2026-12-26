#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
cargo build --manifest-path figby-rs/Cargo.toml --locked --release --lib --target wasm32-unknown-unknown
bindgen=wasm-bindgen
if [ -x figby-rs/target/web-tools/bin/wasm-bindgen ]; then
  bindgen=figby-rs/target/web-tools/bin/wasm-bindgen
fi
"$bindgen" --target web --out-dir docs-site/src/generated --out-name figby \
  "${CARGO_TARGET_DIR:-figby-rs/target}/wasm32-unknown-unknown/release/figby_lib.wasm"
cargo build --manifest-path figby-rs/Cargo.toml --locked --release --lib --target wasm32-wasip1
cp "${CARGO_TARGET_DIR:-figby-rs/target}/wasm32-wasip1/release/figby_lib.wasm" docs-site/src/generated/editor.wasm
