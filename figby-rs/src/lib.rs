#![doc = "Figby — Rust port of FIGlet (Frank, Ian & Glenn's Letters)\n\nRenders text in large ASCII art characters using FIGfont (.flf)\nand TOIlet (.tlf) font files with kerning, smushing, and multi-byte\ncharacter support."]

#[cfg(target_os = "wasi")]
extern crate figby_browser_terminal as ratatui;

pub use ::figseq::CanvasCell;

pub mod atomic_io;
pub mod bounded_io;
pub mod config;
pub mod control;
#[cfg(any(not(target_arch = "wasm32"), target_os = "wasi"))]
pub mod figmap;
pub mod figseq;
pub mod font;
#[cfg(any(not(target_arch = "wasm32"), target_os = "wasi"))]
pub mod font_gen;
pub mod gif_import;
pub mod image_input;
pub mod input;
pub mod output;
pub mod palette_import;
pub mod render;
pub mod sanitize;
pub mod smush;
pub mod template;
#[cfg(any(not(target_arch = "wasm32"), target_os = "wasi"))]
pub mod tui;
#[cfg(all(target_arch = "wasm32", not(target_os = "wasi")))]
pub mod web;
