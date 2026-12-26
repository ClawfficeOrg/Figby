//! Animated welcome card. Navigation and rendering share the same hit boxes.
use super::{scene::*, WelcomeAction};
use crate::tui::{
    fx_script::{
        compile::{compile, FxTargets},
        FxRuntime, FxSlot,
    },
    particles::ParticleSystem,
};
use ratatui::{
    buffer::Buffer,
    crossterm::event::{KeyCode, MouseButton, MouseEventKind},
    layout::Rect,
    style::{Modifier, Style},
};
use std::{
    path::{Path, PathBuf},
    time::{Duration, Instant},
};
use unicode_width::UnicodeWidthChar;

const NAMES: [&str; 6] = ["auto", "afterglow", "orbit", "firefly", "custom", "classic"];
const TABS: [&str; 4] = ["Create", "Open", "Import", "Recent"];
const DIM: Ink = 0xa2b3d2;
const RULE: Ink = 0x354963;
const ITEMS: [[(&str, &str, WelcomeAction, char); 3]; 3] = [
    [
        (
            "New canvas",
            "Draw a picture, cell by cell",
            WelcomeAction::ImageNewBlank,
            'C',
        ),
        (
            "Blank font",
            "Design a new glyph set",
            WelcomeAction::FontNewBlank,
            'B',
        ),
        (
            "System font",
            "Start from an installed typeface",
            WelcomeAction::FontNewFromSystem,
            'N',
        ),
    ],
    [
        (
            "Figmap project",
            "Resume a layered scene",
            WelcomeAction::ImageOpenFigmap,
            'F',
        ),
        (
            "FIGlet font",
            "Edit an FLF or TLF file",
            WelcomeAction::FontOpen,
            'O',
        ),
        (
            "Image file",
            "Load an image into the editor",
            WelcomeAction::ImageOpen,
            'L',
        ),
    ],
    [
        (
            "Animated GIF",
            "Turn motion into frames",
            WelcomeAction::ImageImportGif,
            'A',
        ),
        (
            "Image to ASCII",
            "Map light and shade to characters",
            WelcomeAction::ImageConvert,
            'V',
        ),
        (
            "Font from file",
            "Convert a TTF or OTF file",
            WelcomeAction::FontNewFromFile,
            'I',
        ),
    ],
];

#[derive(Clone, Copy, PartialEq)]
enum Hit {
    Tab(usize),
    Row(usize),
    Settings,
    Help,
    Switch,
}

pub(crate) struct Astra {
    choice: usize,
    tab: usize,
    row: usize,
    recent_count: usize,
    preference: Option<PathBuf>,
    custom: Option<figseq::Player>,
    pub active: bool,
    hits: Vec<(Rect, Hit)>,
    saved: bool,
    embers: ParticleSystem,
    clock: Instant,
    last: Duration,
    effects: FxRuntime,
    previous: Option<(usize, Rect, usize, usize)>,
}

fn custom_art(path: &Path) -> Option<figseq::Player> {
    // Validate dimensions and payload before expanding the frames for playback.
    if !path.is_file() {
        return None;
    }
    let json =
        crate::bounded_io::read_bounded_string(path, crate::bounded_io::MAX_TEXT_BYTES).ok()?;
    let seq = figseq::FigSeqFile::from_json_str(&json).ok()?;
    if seq.width > 64 || seq.height > 30 || seq.frames.len() > 300 {
        return None;
    }
    Some(figseq::Player::new(seq).with_loop(true))
}

impl Astra {
    pub fn new(dir: Option<&Path>) -> Self {
        let preference = dir.map(|p| p.join("welcome-screen"));
        let custom = dir.and_then(|p| custom_art(&p.join("welcome.figseq")));
        let choice = preference
            .as_ref()
            .filter(|p| p.is_file())
            .and_then(|p| crate::bounded_io::read_bounded_string(p, 32).ok())
            .and_then(|s| NAMES.iter().position(|name| *name == s.trim()))
            .filter(|&i| i != 4 || custom.is_some())
            .unwrap_or(0);
        Self {
            choice,
            tab: 0,
            row: 0,
            recent_count: 0,
            preference,
            custom,
            active: false,
            hits: Vec::new(),
            saved: true,
            embers: emit(),
            clock: Instant::now(),
            last: Duration::ZERO,
            effects: FxRuntime::new(),
            previous: None,
        }
    }
    fn cycle(&mut self) {
        self.choice = (self.choice + 1) % NAMES.len();
        if self.choice == 4 && self.custom.is_none() {
            self.choice += 1;
        }
        self.saved = self.preference.as_ref().is_some_and(|path| {
            if let Some(parent) = path.parent() {
                if std::fs::create_dir_all(parent).is_err() {
                    return false;
                }
            }
            crate::atomic_io::atomic_write(path, NAMES[self.choice].as_bytes()).is_ok()
        });
        self.hits.clear();
    }
    fn tab_count(&self) -> usize {
        if self.recent_count > 0 {
            4
        } else {
            3
        }
    }
    fn count(&self) -> usize {
        if self.tab == 3 {
            self.recent_count
        } else {
            3
        }
    }
    fn select_tab(&mut self, tab: usize) {
        self.tab = tab;
        self.row = 0;
    }
    fn selected(&self) -> WelcomeAction {
        if self.tab == 3 {
            WelcomeAction::OpenRecent(self.row)
        } else {
            ITEMS[self.tab][self.row].2
        }
    }
    pub fn key(&mut self, code: KeyCode) -> Option<WelcomeAction> {
        if matches!(code, KeyCode::Char('w' | 'W')) {
            self.cycle();
        } else if self.active {
            match code {
                KeyCode::Tab | KeyCode::Right => self.select_tab((self.tab + 1) % self.tab_count()),
                KeyCode::BackTab | KeyCode::Left => {
                    self.select_tab((self.tab + self.tab_count() - 1) % self.tab_count())
                }
                KeyCode::Down => self.row = (self.row + 1) % self.count(),
                KeyCode::Up => self.row = (self.row + self.count() - 1) % self.count(),
                KeyCode::Enter => return Some(self.selected()),
                _ => return None,
            }
        } else {
            return None;
        }
        Some(WelcomeAction::Redraw)
    }
    pub fn mouse(&mut self, col: u16, row: u16, kind: MouseEventKind) -> Option<WelcomeAction> {
        match kind {
            MouseEventKind::ScrollUp => return self.key(KeyCode::Up),
            MouseEventKind::ScrollDown => return self.key(KeyCode::Down),
            MouseEventKind::Moved | MouseEventKind::Down(MouseButton::Left) => {}
            _ => return None,
        }
        let hit = self
            .hits
            .iter()
            .find(|(r, _)| r.contains((col, row).into()))?
            .1;
        if kind == MouseEventKind::Moved {
            if let Hit::Row(i) = hit {
                if i != self.row {
                    self.row = i;
                    return Some(WelcomeAction::Redraw);
                }
            }
            return None;
        }
        match hit {
            Hit::Settings => Some(WelcomeAction::OpenSettings),
            Hit::Help => Some(WelcomeAction::ToggleHelp),
            Hit::Switch => self.key(KeyCode::Char('w')),
            Hit::Tab(i) => {
                self.select_tab(i);
                Some(WelcomeAction::Redraw)
            }
            Hit::Row(i) => {
                self.row = i;
                Some(self.selected())
            }
        }
    }
    fn draw_art(&mut self, b: &mut Buffer, area: Rect, scene: usize, t: f32, dt: Duration, c: Ink) {
        if let Some(player) = self.custom.as_mut().filter(|_| scene == 3) {
            player.tick(dt);
            let frame = player.frame();
            for y in 0..area.height {
                let row = &frame[(y as usize * player.height() as usize) / area.height as usize];
                for x in 0..area.width {
                    let cell = row[(x as usize * player.width() as usize) / area.width as usize];
                    // Keep controls and double-width glyphs out of terminal chrome.
                    let ch = if cell.ch.width() == Some(1) && !cell.ch.is_control() {
                        cell.ch
                    } else {
                        ' '
                    };
                    b[(area.x + x, area.y + y)]
                        .set_char(ch)
                        .set_fg(cell.fg.unwrap_or(rgb(WHITE)))
                        .set_bg(cell.bg.unwrap_or(rgb(DEEP)));
                }
            }
        } else {
            let mut art = Art::new(64, 60);
            art.sky(t, [0, 2, 1][scene]);
            self.embers.config.spawn_rate = if scene == 2 { 23. } else { 9. };
            particles(&mut art, &mut self.embers, dt.as_secs_f64());
            title(&mut art, t, c);
            art.put(b, area);
        }
    }
    fn effect(&mut self, source: &str, area: Rect) {
        if let Ok(fx) = compile(source, &FxTargets::uniform(area, 0)) {
            self.effects.run(FxSlot::Manual, fx);
        }
    }
    pub fn render(
        &mut self,
        b: &mut Buffer,
        area: Rect,
        recents: &[PathBuf],
        version: &str,
    ) -> bool {
        self.hits.clear();
        self.active = self.choice != 5 && area.width >= 88 && area.height >= 26;
        if !self.active {
            self.previous = None;
            return false;
        }
        self.recent_count = recents.len();
        if self.tab >= self.tab_count() {
            self.select_tab(0);
        }
        self.row = self.row.min(self.count() - 1);
        let scene = if self.choice == 0 {
            self.tab % 3
        } else {
            self.choice - 1
        };
        let accent = [GOLD, LILAC, MINT, 0x85d4ff][scene];
        let now = self.clock.elapsed();
        let dt = now
            .saturating_sub(self.last)
            .min(Duration::from_millis(100));
        self.last = now;
        let t = now.as_secs_f32();
        let w = (area.width - 4).min(128);
        let h = (area.height - 2).min(34);
        let x = area.x + (area.width - w) / 2;
        let y = area.y + (area.height - h) / 2;
        let right = (w * 2 / 5).clamp(39, 51);
        let rx = x + w - right - 4;
        let bottom = y + h - 2;
        let art = Rect::new(x + 2, y + 1, w - right - 13, h - 4);
        Art::backdrop(b, area, accent, t);
        panel(b, x + 1, y + 1, w, h, 0x040818);
        panel(b, x, y, w, h, NAVY);
        self.draw_art(b, art, scene, t, dt, accent);
        let name = ["Afterglow", "Orbit", "Firefly", "Custom"][scene];
        let suffix = if !self.saved {
            " *"
        } else if self.choice == 0 {
            " / Auto"
        } else {
            ""
        };
        text(
            b,
            art.x,
            bottom,
            &format!("[W] {name}{suffix}"),
            accent,
            NAVY,
            true,
        );
        self.hits
            .push((Rect::new(art.x, bottom, art.width, 1), Hit::Switch));
        if art.width >= 40 {
            let palette = match scene {
                0 => [0x352563, 0x714468, 0xd75570, 0xff9554, GOLD, WHITE],
                1 => [0x3a2263, 0x975491, 0xdd6791, 0xf6a68b, LILAC, WHITE],
                _ => [0x193973, 0x2a6389, 0x338c9d, MINT, 0xfacf97, WHITE],
            };
            for (i, ink) in palette.iter().enumerate() {
                text(
                    b,
                    art.right() - 12 + i as u16 * 2,
                    bottom,
                    "██",
                    *ink,
                    NAVY,
                    false,
                );
            }
        }
        let header = y + if h >= 30 { 3 } else { 1 };
        text(b, rx + 1, header, "Welcome to Figby", WHITE, NAVY, true);
        text(
            b,
            rx + right - 9,
            header,
            &format!("v{version}"),
            DIM,
            NAVY,
            false,
        );
        let tabs = header + if h >= 30 { 4 } else { 3 };
        for (i, label) in TABS.iter().enumerate().take(self.tab_count()) {
            let left = rx + right * i as u16 / self.tab_count() as u16;
            let width = rx + right * (i + 1) as u16 / self.tab_count() as u16 - left;
            let active = i == self.tab;
            text(
                b,
                left,
                tabs,
                &format!("{:^width$}", label, width = width as usize),
                if active { accent } else { DIM },
                NAVY,
                active,
            );
            text(
                b,
                left,
                tabs + 1,
                &"─".repeat(width as usize),
                if active { accent } else { RULE },
                NAVY,
                false,
            );
            self.hits
                .push((Rect::new(left, tabs, width, 2), Hit::Tab(i)));
        }
        let stride = (bottom - tabs - 5) / 3;
        let first = tabs + 2 + (bottom - tabs - 5 - 3 * stride) / 2;
        let start = if self.tab == 3 {
            self.row
                .saturating_sub(1)
                .min(recents.len().saturating_sub(3))
        } else {
            0
        };
        let mut active_rect = Rect::default();
        for i in start..(start + 3).min(self.count()) {
            let top = first + (i - start) as u16 * stride;
            let r = Rect::new(rx, top, right, stride - 1);
            let on = self.row == i;
            if on {
                active_rect = r;
            }
            let bg = if on { mix(NAVY, accent, 0.14) } else { NAVY };
            panel(b, r.x, r.y, r.width, r.height, bg);
            if on {
                for j in r.top()..r.bottom() {
                    text(b, rx, j, "▌", accent, bg, false);
                }
            }
            let (label, sub, key);
            let (name, path);
            if self.tab == 3 {
                let file = &recents[i];
                name = crate::sanitize::sanitize_display(
                    &file.file_name().unwrap_or_default().to_string_lossy(),
                );
                path = crate::sanitize::sanitize_display(
                    &file.parent().unwrap_or(Path::new("")).to_string_lossy(),
                );
                (label, sub, key) = (
                    name.as_str(),
                    path.as_str(),
                    char::from_digit((i + 1) as u32, 10).unwrap_or(' '),
                );
            } else {
                (label, sub, _, key) = ITEMS[self.tab][i];
            }
            let line = top + (stride - 3) / 2;
            text(
                b,
                rx + 2,
                line,
                if on { "▶" } else { "·" },
                accent,
                bg,
                true,
            );
            b.set_stringn(
                rx + 5,
                line,
                label,
                (right - 11) as usize,
                Style::default()
                    .fg(rgb(if on { accent } else { WHITE }))
                    .bg(rgb(bg))
                    .add_modifier(Modifier::BOLD),
            );
            b.set_stringn(
                rx + 5,
                line + 1,
                sub,
                (right - 6) as usize,
                Style::default()
                    .fg(rgb(if on { WHITE } else { DIM }))
                    .bg(rgb(bg)),
            );
            if key != ' ' {
                text(
                    b,
                    rx + right - 5,
                    line,
                    &format!(" {key} "),
                    if on { DEEP } else { WHITE },
                    if on { accent } else { RULE },
                    true,
                );
            }
            self.hits.push((r, Hit::Row(i)));
        }
        text(
            b,
            rx,
            bottom - 4,
            &"─".repeat(right as usize),
            RULE,
            NAVY,
            false,
        );
        for (x, s, action) in [
            (rx + 1, "[S] Settings", Hit::Settings),
            (rx + right - 13, "[?] Key help", Hit::Help),
        ] {
            text(b, x, bottom - 3, s, DIM, NAVY, false);
            self.hits
                .push((Rect::new(x, bottom - 3, s.len() as u16, 1), action));
        }
        text(
            b,
            rx + 1,
            bottom,
            "← → Tabs   ↑ ↓ Select   Enter Start",
            0xb5c5dd,
            NAVY,
            false,
        );
        if let Some((old, rect, tab, row)) = self.previous {
            if rect != art {
                self.effects = FxRuntime::new();
            } else if scene != old {
                let effect = if scene == 1 {
                    "fx::coalesce((460, QuadOut)).with_area(canvas)"
                } else {
                    "fx::sweep_in(LeftToRight, 12, 0, Color::Black, (500, SineOut)).with_area(canvas)"
                };
                self.effect(effect, art);
            } else if tab != self.tab || row != self.row {
                self.effect(
                    "fx::fade_from_fg(Color::DarkGray, (250, QuadOut)).with_area(canvas)",
                    active_rect,
                );
            }
        }
        self.previous = Some((scene, art, self.tab, self.row));
        self.effects.tick(dt, b, area);
        true
    }
}

fn text(b: &mut Buffer, x: u16, y: u16, s: &str, c: Ink, bg: Ink, bold: bool) {
    let style = Style::default().fg(rgb(c)).bg(rgb(bg));
    b.set_string(
        x,
        y,
        s,
        if bold {
            style.add_modifier(Modifier::BOLD)
        } else {
            style
        },
    );
}
fn panel(b: &mut Buffer, x: u16, y: u16, w: u16, h: u16, c: Ink) {
    for j in y..y + h {
        for i in x..x + w {
            b[(i, j)].set_char(' ').set_bg(rgb(c)).set_fg(rgb(c));
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn draw(menu: &mut Astra, files: &[PathBuf]) -> Buffer {
        let area = Rect::new(0, 0, 144, 40);
        let mut buffer = Buffer::empty(area);
        menu.render(&mut buffer, area, files, "6.3.0");
        buffer
    }

    #[test]
    fn tabs_and_recent_rows_wrap_and_survive_a_resize() {
        let mut menu = Astra::new(None);
        let files = vec![PathBuf::from("アート/港.figmap"); 6];
        draw(&mut menu, &files);
        assert_eq!(menu.key(KeyCode::Enter), Some(WelcomeAction::ImageNewBlank));
        menu.key(KeyCode::Left);
        menu.key(KeyCode::Up);
        draw(&mut menu, &files);
        assert_eq!(menu.key(KeyCode::Enter), Some(WelcomeAction::OpenRecent(5)));
        let small = Rect::new(0, 0, 80, 24);
        assert!(!menu.render(&mut Buffer::empty(small), small, &files, "6"));
        assert_eq!(menu.key(KeyCode::Enter), None);
        draw(&mut menu, &[]);
        menu.key(KeyCode::Tab);
        menu.key(KeyCode::Down);
        assert_eq!(menu.key(KeyCode::Enter), Some(WelcomeAction::FontOpen));
    }

    #[test]
    fn tabs_and_selection_start_engine_effects() {
        let mut menu = Astra::new(None);
        draw(&mut menu, &[]);
        for code in [KeyCode::Tab, KeyCode::Right, KeyCode::Down] {
            menu.effects = FxRuntime::new();
            menu.key(code);
            draw(&mut menu, &[]);
            assert!(menu.effects.is_running(), "{code:?}");
        }
    }

    #[test]
    fn click_targets_track_the_compact_layout() {
        let mut menu = Astra::new(None);
        let rect = Rect::new(1, 2, 88, 26);
        let mut buffer = Buffer::empty(rect);
        let click = MouseEventKind::Down(MouseButton::Left);
        for (hit, expected) in [
            (Hit::Tab(2), WelcomeAction::Redraw),
            (Hit::Row(1), WelcomeAction::ImageConvert),
            (Hit::Help, WelcomeAction::ToggleHelp),
            (Hit::Settings, WelcomeAction::OpenSettings),
        ] {
            assert!(menu.render(&mut buffer, rect, &[], "6"));
            let pos = menu.hits.iter().find(|(_, h)| *h == hit).unwrap().0;
            assert_eq!(menu.mouse(pos.x, pos.y, click), Some(expected));
        }
    }

    #[test]
    fn scene_selection_persists_and_skips_broken_files() {
        let temp = tempfile::tempdir().unwrap();
        let dir = Some(temp.path());
        std::fs::write(temp.path().join("welcome.figseq"), "{}").unwrap();
        let mut menu = Astra::new(dir);
        for expected in ["afterglow", "orbit", "firefly", "classic", "auto"] {
            menu.key(KeyCode::Char('w'));
            let mut restored = Astra::new(dir);
            assert_eq!(NAMES[restored.choice], expected);
            draw(&mut restored, &[]);
            assert_eq!(restored.active, expected != "classic");
        }
    }

    #[test]
    fn custom_art_plays_only_valid_cards_and_falls_back_if_removed() {
        let temp = tempfile::tempdir().unwrap();
        let dir = Some(temp.path());
        let path = temp.path().join("welcome.figseq");
        std::fs::write(temp.path().join("welcome-screen"), "custom").unwrap();
        let cell = figseq::CanvasCell {
            ch: 'Z',
            ..Default::default()
        };
        for width in [65, 1] {
            let seq =
                figseq::FigSeqFile::new(width, 1, vec![vec![vec![cell; width]]], None, true, 0);
            figseq::save_figseq(&seq, &path).unwrap();
            let mut menu = Astra::new(dir);
            let frame = draw(&mut menu, &[]);
            assert_eq!(frame[(10, 4)].symbol() == "Z", width == 1);
        }
        std::fs::remove_file(path).unwrap();
        assert_eq!(Astra::new(dir).choice, 0);
    }
}
