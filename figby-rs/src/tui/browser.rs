//! Browser host. The worker sends one batch of events per tick via WASI stdin.
//! Ratatui diffs go straight to Ghostty via stdout, without a shell or PTY.
use super::{player, TuiApp};
use ratatui::backend::{Backend, ClearType, WindowSize};
use ratatui::buffer::Cell;
use ratatui::crossterm::{event::*, terminal::SIZE};
use ratatui::layout::{Position, Size};
use ratatui::style::Modifier;
use ratatui::Terminal;
use serde::Deserialize;
use std::cell::RefCell;
use std::io::{self, Read, Write};

#[derive(Default)]
struct Screen {
    cursor: Position,
    output: Vec<u8>,
}
impl Backend for Screen {
    type Error = io::Error;
    fn draw<'a, I: Iterator<Item = (u16, u16, &'a Cell)>>(&mut self, cells: I) -> io::Result<()> {
        let mut next = None;
        let mut style = None;
        for (x, y, cell) in cells {
            if next != Some((x, y)) {
                write!(self.output, "\x1b[{};{}H", y + 1, x + 1)?;
            }
            let current = (cell.fg, cell.bg, cell.modifier);
            if style != Some(current) {
                style = Some(current);
                write!(
                    self.output,
                    "\x1b[0m{}{}",
                    player::color_fg_ansi(&cell.fg),
                    player::color_bg_ansi(&cell.bg)
                )?;
                for (flag, n) in [
                    (Modifier::BOLD, 1),
                    (Modifier::DIM, 2),
                    (Modifier::ITALIC, 3),
                    (Modifier::UNDERLINED, 4),
                    (Modifier::REVERSED, 7),
                    (Modifier::CROSSED_OUT, 9),
                ] {
                    if cell.modifier.contains(flag) {
                        write!(self.output, "\x1b[{n}m")?;
                    }
                }
            }
            let symbol = cell.symbol();
            if symbol.chars().any(char::is_control) {
                self.output.push(b' ');
            } else {
                self.output.extend_from_slice(symbol.as_bytes());
            }
            next = symbol.is_ascii().then_some((x + 1, y));
        }
        Ok(())
    }
    fn size(&self) -> io::Result<Size> {
        Ok(SIZE.get().into())
    }
    fn window_size(&mut self) -> io::Result<WindowSize> {
        Ok(WindowSize {
            columns_rows: self.size()?,
            pixels: Size::default(),
        })
    }
    fn clear(&mut self) -> io::Result<()> {
        self.clear_region(ClearType::All)
    }
    fn clear_region(&mut self, area: ClearType) -> io::Result<()> {
        let code = match area {
            ClearType::All => "2J",
            ClearType::AfterCursor => "J",
            ClearType::BeforeCursor => "1J",
            ClearType::CurrentLine => "2K",
            ClearType::UntilNewLine => "K",
        };
        write!(self.output, "\x1b[0m\x1b[{code}")
    }
    fn hide_cursor(&mut self) -> io::Result<()> {
        write!(self.output, "\x1b[?25l")
    }
    fn show_cursor(&mut self) -> io::Result<()> {
        write!(self.output, "\x1b[?25h")
    }
    fn get_cursor_position(&mut self) -> io::Result<Position> {
        Ok(self.cursor)
    }
    fn set_cursor_position<P: Into<Position>>(&mut self, pos: P) -> io::Result<()> {
        self.cursor = pos.into();
        write!(
            self.output,
            "\x1b[{};{}H",
            self.cursor.y + 1,
            self.cursor.x + 1
        )
    }
    fn flush(&mut self) -> io::Result<()> {
        let mut out = io::stdout().lock();
        out.write_all(&self.output)?;
        self.output.clear();
        out.flush()
    }
}

#[derive(Deserialize)]
enum Input {
    Key(KeyCode, u8),
    Mouse(MouseEventKind, u16, u16, u8),
    Paste(String),
}
impl Input {
    fn event(self) -> Event {
        match self {
            Self::Key(code, m) => {
                Event::Key(KeyEvent::new(code, KeyModifiers::from_bits_truncate(m)))
            }
            Self::Mouse(kind, column, row, m) => Event::Mouse(MouseEvent {
                kind,
                column,
                row,
                modifiers: KeyModifiers::from_bits_truncate(m),
            }),
            Self::Paste(s) => Event::Paste(s),
        }
    }
}

thread_local! { static EDITOR: RefCell<Option<(TuiApp,Terminal<Screen>)>> = const {RefCell::new(None)}; }

fn tick(cols: u16, rows: u16, len: usize) -> io::Result<bool> {
    if len > 0 {
        let mut data = vec![0; len];
        io::stdin().read_exact(&mut data)?;
        let events: Vec<Input> = serde_json::from_slice(&data)?;
        EVENTS.with_borrow_mut(|q| q.extend(events.into_iter().map(Input::event)));
    }
    let size = (cols.clamp(48, 320), rows.clamp(16, 140));
    let resized = SIZE.replace(size) != size;
    EDITOR.with_borrow_mut(|slot| {
        if slot.is_none() {
            let mut app = TuiApp::new();
            app.apply_default_side_panel(size.0);
            app.load_user_fx_script();
            *slot = Some((app, Terminal::new(Screen::default())?));
        }
        let (app, terminal) = slot
            .as_mut()
            .ok_or_else(|| io::Error::other("Editor unavailable"))?;
        if resized {
            app.frame.force_full_redraw = true;
            app.frame.dirty = true;
        }
        app.handle_event()?;
        app.draw_frame(terminal)?;
        Ok(!app.ui.should_quit)
    })
}

#[no_mangle]
pub extern "C" fn figby_tick(cols: u16, rows: u16, bytes: usize) -> i32 {
    match tick(cols, rows, bytes) {
        Ok(active) => i32::from(active),
        Err(error) => {
            eprintln!("{error}");
            -1
        }
    }
}
