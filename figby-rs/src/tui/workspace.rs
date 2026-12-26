//! A shortcut strip in the document bar. Drawing and mouse routing share its geometry.
use super::{AppMode, TabId, TuiApp};
use ratatui::{
    layout::Rect,
    style::{Modifier, Style},
    Frame,
};

#[derive(Clone, Copy)]
enum Command {
    Layers,
    Inspector,
    Graph,
    Run,
    Script,
}

fn controls(
    area: Rect,
    image: bool,
    panel: &super::SidePanel,
) -> impl Iterator<Item = (Rect, String, Command)> + '_ {
    use unicode_width::UnicodeWidthStr;
    let mut x = area.x + 1;
    [
        ("Layers", "layers", "L", Command::Layers),
        ("Layer FX", "effects", "FX", Command::Inspector),
        ("F9 Graph", "fx_graph", "F9", Command::Graph),
        ("F7 Run", "timeline_play", "F7", Command::Run),
        ("F6 Script", "fx_script", "F6", Command::Script),
    ]
    .into_iter()
    .filter(move |(.., cmd)| image || !matches!(cmd, Command::Layers | Command::Inspector))
    .map(move |(name, key, ascii, cmd)| {
        let glyph = panel.icons.get(key).map_or(ascii, String::as_str);
        let label = format!(" {} ", panel.controls.caption(glyph, name));
        let rect = Rect::new(x, area.y + 2, label.width() as u16, 1);
        x = rect.right() + 1;
        (rect, label, cmd)
    })
    .take_while(move |(r, _, _)| area.height >= 3 && r.right() <= area.right())
}

impl TuiApp {
    pub(crate) fn render_workspace(&self, frame: &mut Frame<'_>, area: Rect) {
        if area.height < 3 || self.ui.mode == AppMode::AsciiPreview {
            return;
        }
        let theme = &self.ctx.theme;
        let buf = frame.buffer_mut();
        let dim = Style::default()
            .fg(theme.general.secondary)
            .bg(theme.menu.bg);
        let accent = dim.fg(theme.general.primary).add_modifier(Modifier::BOLD);
        buf.set_style(Rect::new(area.x, area.y + 1, area.width, 2), dim);
        buf.set_string(
            area.x,
            area.y + 1,
            "─".repeat(area.width as usize),
            dim.fg(theme.menu.dim),
        );
        let image = self.ui.mode == AppMode::ImageEditor;
        let mut left = area.x;
        for (r, label, cmd) in controls(area, image, &self.side_panel) {
            let selected = self.side_panel.open
                && matches!(
                    (cmd, self.side_panel.active_tab),
                    (Command::Layers, TabId::Layers) | (Command::Inspector, TabId::Props)
                );
            buf.set_string(
                r.x,
                r.y,
                label,
                if selected {
                    accent.bg(theme.layers.active_bg)
                } else {
                    dim.bg(theme.menu.dropdown_bg)
                },
            );
            left = r.right() + 2;
        }
        if image && area.right().saturating_sub(left) >= 30 {
            let stack = &self.editor.layer_stack;
            let layer = stack.active_layer();
            let tag = if self.editor.motion_preview.is_some() {
                "PLAY"
            } else if layer.motion.is_some() {
                "FX"
            } else {
                "LAYER"
            };
            let text = format!(
                "{}  {}/{}  {}",
                tag,
                stack.active + 1,
                stack.len(),
                crate::sanitize::sanitize_display(&layer.name)
            );
            buf.set_stringn(
                left,
                area.y + 2,
                text,
                (area.right() - left - 1) as usize,
                accent.fg(theme.general.warning),
            );
        }
    }

    pub(crate) fn workspace_click(&mut self, area: Rect, x: u16, y: u16) -> bool {
        if self.ui.mode == AppMode::AsciiPreview {
            return false;
        }
        let Some((_, _, cmd)) =
            controls(area, self.ui.mode == AppMode::ImageEditor, &self.side_panel)
                .find(|(r, _, _)| r.contains((x, y).into()))
        else {
            return false;
        };
        match cmd {
            Command::Layers | Command::Inspector => {
                self.props_panel.clear_rects();
                self.side_panel.open = true;
                self.side_panel
                    .set_active_tab(if matches!(cmd, Command::Layers) {
                        TabId::Layers
                    } else {
                        TabId::Props
                    });
            }
            Command::Graph => self.dialogs.fx_graph.toggle(),
            Command::Run => self.open_fx_prompt(),
            Command::Script => self.open_fx_editor(),
        }
        self.frame.dirty = true;
        true
    }
}
