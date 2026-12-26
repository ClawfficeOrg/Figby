//! Ratatui plus the subset of input events used by the editor on WASI.
//! Native crossterm depends on OS terminal drivers unavailable in a tab.
pub use ratatui::*;

pub mod crossterm {
    pub mod terminal {
        use std::cell::Cell;
        thread_local! { pub static SIZE: Cell<(u16,u16)> = const {Cell::new((100,36))}; }
        pub fn size() -> std::io::Result<(u16, u16)> {
            Ok(SIZE.get())
        }
    }
    pub mod event {
        use std::cell::RefCell;
        use std::collections::VecDeque;
        use std::io;
        use std::time::Duration;
        bitflags::bitflags! {
            #[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Default)]
            pub struct KeyModifiers: u8 {
                const NONE = 0;
                const SHIFT = 1;
                const CONTROL = 2;
                const ALT = 4;
            }
        }
        #[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, serde::Deserialize)]
        pub enum KeyCode {
            Char(char),
            F(u8),
            BackTab,
            Backspace,
            Delete,
            Down,
            End,
            Enter,
            Esc,
            Home,
            Insert,
            Left,
            PageDown,
            PageUp,
            Right,
            Tab,
            Up,
        }
        #[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
        pub enum KeyEventKind {
            Press,
            Release,
        }
        #[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
        pub struct KeyEvent {
            pub code: KeyCode,
            pub modifiers: KeyModifiers,
            pub kind: KeyEventKind,
        }
        impl KeyEvent {
            pub fn new(code: KeyCode, modifiers: KeyModifiers) -> Self {
                Self {
                    code,
                    modifiers,
                    kind: KeyEventKind::Press,
                }
            }
        }
        #[derive(Clone, Copy, Debug, PartialEq, Eq, serde::Deserialize)]
        pub enum MouseButton {
            Left,
            Middle,
            Right,
        }
        #[derive(Clone, Copy, Debug, PartialEq, Eq, serde::Deserialize)]
        pub enum MouseEventKind {
            Down(MouseButton),
            Up(MouseButton),
            Drag(MouseButton),
            Moved,
            ScrollDown,
            ScrollUp,
        }
        #[derive(Clone, Copy, Debug, PartialEq, Eq)]
        pub struct MouseEvent {
            pub kind: MouseEventKind,
            pub column: u16,
            pub row: u16,
            pub modifiers: KeyModifiers,
        }
        pub enum Event {
            Key(KeyEvent),
            Mouse(MouseEvent),
            Paste(String),
        }
        thread_local! { pub static EVENTS: RefCell<VecDeque<Event>> = const {RefCell::new(VecDeque::new())}; }
        pub fn poll(_: Duration) -> io::Result<bool> {
            Ok(EVENTS.with_borrow(|q| !q.is_empty()))
        }
        pub fn read() -> io::Result<Event> {
            EVENTS
                .with_borrow_mut(|q| q.pop_front())
                .ok_or(io::ErrorKind::WouldBlock.into())
        }
    }
}
