//! Motion is a layer property. Preview works on a temporary layer before blending,
//! so the effect never touches the document, other layers or the editor chrome.
use super::{
    canvas::CanvasBuffer,
    fx_script::{
        compile::{compile, FxTargets},
        graph::FxGraph,
        presets,
    },
    layers::LayerStack,
    props_panel::{PropAction, PropsWidgetRect},
    AppMode, TabId, TuiApp,
};
use ratatui::{
    buffer::Buffer,
    layout::Rect,
    style::{Color, Modifier, Style},
    Frame,
};
use serde::{Deserialize, Serialize};
use std::time::Duration;

const PRESETS: [&str; 6] = [
    "sweep", "coalesce", "fade-in", "dissolve", "glitch", "pulse",
];

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
enum Source {
    Preset(String),
    Graph(FxGraph),
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
enum Speed {
    Half,
    Normal,
    Double,
}
impl Speed {
    fn next(self) -> Self {
        match self {
            Self::Half => Self::Normal,
            Self::Normal => Self::Double,
            Self::Double => Self::Half,
        }
    }
    fn label(self) -> &'static str {
        match self {
            Self::Half => "0.5x",
            Self::Normal => "1x",
            Self::Double => "2x",
        }
    }
}

/// Store editable parameters, never the player's clock or rendered cells.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct LayerFx {
    source: Source,
    speed: Speed,
    looping: bool,
}

impl LayerFx {
    fn label(&self) -> &str {
        match &self.source {
            Source::Preset(name) => name,
            Source::Graph(_) => "F9 graph",
        }
    }
    fn graph(&self) -> Result<FxGraph, String> {
        match &self.source {
            Source::Preset(name) => presets::find(name)
                .map(|p| p.graph)
                .ok_or_else(|| "Unknown preset".into()),
            Source::Graph(g) if g.nodes.len() <= 128 => Ok(g.clone()),
            Source::Graph(_) => Err("Layer graphs support up to 128 nodes".into()),
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Action {
    Preset(usize),
    Graph,
    Play,
    Stop,
    Speed,
    Loop,
    Clear,
    Prev,
    Next,
}

/// One live audition per editor. Keep the saved recipe when the user changes layers.
pub(crate) struct Preview {
    index: usize,
    recipe: LayerFx,
    area: Rect,
    size: (usize, usize),
    effect: tachyonfx::Effect,
    original: tachyonfx::Effect,
    fresh: bool,
}

fn blank(cell: &crate::CanvasCell) -> bool {
    cell.ch == ' ' && cell.fg.is_none() && cell.bg.is_none()
}

impl Preview {
    fn new(stack: &LayerStack, recipe: &LayerFx) -> Result<Self, String> {
        let layer = stack.active_layer();
        let b = &layer.buffer;
        let (w, h) = (b.width(), b.height());
        let (mut x0, mut y0, mut x1, mut y1) = (w, h, 0, 0);
        for y in 0..h {
            for x in 0..w {
                if b.get(x, y).is_some_and(|c| !blank(c)) {
                    x0 = x0.min(x);
                    y0 = y0.min(y);
                    x1 = x1.max(x + 1);
                    y1 = y1.max(y + 1);
                }
            }
        }
        if x1 == 0 {
            return Err("Draw on the layer first".into());
        }
        if !layer.visible {
            return Err("Show the layer first".into());
        }
        let (width, height) = (x1 - x0, y1 - y0);
        if w > u16::MAX as usize
            || h > u16::MAX as usize
            || width.saturating_mul(height) > u16::MAX as usize
        {
            return Err("Layer FX preview exceeds 65,535 cells".into());
        }
        // Compile only at the user's request, including when loading a Figmap.
        // All graph target regions refer to the selected layer's local surface.
        let area = Rect::new(x0 as u16, y0 as u16, width as u16, height as u16);
        let local = Rect::new(0, 0, area.width, area.height);
        let dsl = recipe.graph()?.to_dsl().map_err(|e| e.to_string())?;
        let effect =
            compile(&dsl, &FxTargets::uniform(local, stack.len())).map_err(|e| e.to_string())?;
        Ok(Self {
            index: stack.active,
            recipe: recipe.clone(),
            area,
            size: (w, h),
            original: effect.clone(),
            effect,
            fresh: true,
        })
    }

    fn render(&mut self, stack: &LayerStack, dt: Duration) -> Option<CanvasBuffer> {
        let layer = stack.layers.get(self.index)?;
        let src = &layer.buffer;
        if self.index != stack.active
            || !layer.visible
            || layer.motion.as_ref() != Some(&self.recipe)
            || self.size != (src.width(), src.height())
        {
            return None;
        }
        if self.effect.done() && !self.fresh {
            if !self.recipe.looping {
                return None;
            }
            self.effect = self.original.clone();
            self.fresh = true;
        }
        let a = self.area;
        let local = Rect::new(0, 0, a.width, a.height);
        let mut buf = Buffer::empty(local);
        for y in 0..a.height {
            for x in 0..a.width {
                let c = src.get((a.x + x) as usize, (a.y + y) as usize)?;
                if blank(c) {
                    continue;
                }
                buf[(x, y)]
                    .set_char(c.ch)
                    .set_fg(c.fg.unwrap_or(Color::White))
                    .set_bg(c.bg.unwrap_or(Color::Reset));
            }
        }
        let step = if std::mem::take(&mut self.fresh) {
            Duration::ZERO
        } else {
            dt.min(Duration::from_millis(100))
        };
        self.effect.process(
            match self.recipe.speed {
                Speed::Half => step / 2,
                Speed::Normal => step,
                Speed::Double => step * 2,
            },
            &mut buf,
            local,
        );
        let mut output = src.clone();
        for y in 0..a.height {
            for x in 0..a.width {
                let c = output.get_mut((a.x + x) as usize, (a.y + y) as usize)?;
                if blank(c) {
                    continue;
                }
                let pixel = &buf[(x, y)];
                let ch = pixel.symbol().chars().next().unwrap_or(' ');
                if ch == ' ' && (c.ch != ' ' || pixel.bg == Color::Reset) {
                    *c = Default::default();
                    continue;
                }
                c.ch = ch;
                if c.fg.is_some() || pixel.fg != Color::White {
                    c.fg = (pixel.fg != Color::Reset).then_some(pixel.fg);
                }
                if c.bg.is_some() {
                    c.bg = (pixel.bg != Color::Reset).then_some(pixel.bg);
                }
            }
        }
        Some(stack.composite_with(self.index, &output))
    }
}

impl TuiApp {
    pub(crate) fn preview_layer(&mut self) -> Option<CanvasBuffer> {
        let preview = self.editor.motion_preview.as_mut()?;
        let output = preview.render(&self.editor.layer_stack, self.frame.delta_time);
        if output.is_none() {
            self.editor.motion_preview = None;
        }
        output
    }

    pub(crate) fn motion_action(&mut self, action: Action) {
        if self.ui.mode != AppMode::ImageEditor || self.editor.layer_stack.is_empty() {
            return;
        }
        self.frame.dirty = true;
        self.editor.motion_error = None;
        if action == Action::Stop {
            self.editor.motion_preview = None;
            return;
        }
        let stack = &mut self.editor.layer_stack;
        if matches!(action, Action::Prev | Action::Next) {
            let n = stack.len();
            if n > 0 {
                stack.active = (stack.active + if action == Action::Prev { n - 1 } else { 1 }) % n;
                self.editor.motion_preview = None;
            }
            return;
        }
        let layer = stack.active_layer();
        if layer.locked && action != Action::Play {
            self.editor.motion_error = Some("Unlock layer to edit".into());
            return;
        }
        if action == Action::Clear {
            self.editor.motion_preview = None;
            if stack.active_layer_mut().motion.take().is_some() {
                self.editor.mark_dirty();
            }
            return;
        }
        if layer.motion.is_none() && !matches!(action, Action::Preset(_) | Action::Graph) {
            self.editor.motion_error = Some("Choose an effect first".into());
            return;
        }
        let mut recipe = layer.motion.clone().unwrap_or_else(|| LayerFx {
            source: Source::Preset(PRESETS[0].into()),
            speed: Speed::Normal,
            looping: false,
        });
        match action {
            Action::Preset(i) => {
                let Some(name) = PRESETS.get(i) else {
                    return;
                };
                recipe.source = Source::Preset((*name).into());
            }
            Action::Graph => {
                let Some(graph) = self.dialogs.fx_graph.graph() else {
                    return;
                };
                recipe.source = Source::Graph(graph.clone());
            }
            Action::Speed => recipe.speed = recipe.speed.next(),
            Action::Loop => recipe.looping = !recipe.looping,
            Action::Play => {}
            _ => return,
        }
        match Preview::new(stack, &recipe) {
            Ok(preview) => {
                self.editor.motion_preview = Some(preview);
                if stack.active_layer().motion.as_ref() != Some(&recipe) {
                    stack.active_layer_mut().motion = Some(recipe);
                    self.editor.mark_dirty();
                }
            }
            Err(e) => self.editor.motion_error = Some(e),
        }
    }
}

pub(crate) const HEIGHT: u16 = 11;
pub(crate) fn fits(area: Rect) -> bool {
    area.width >= 23 && area.height >= HEIGHT + 3
}

impl TuiApp {
    pub(crate) fn render_motion_controls(&mut self, frame: &mut Frame<'_>, panel: Rect) {
        let a = self.side_panel.content_area(panel);
        let theme = &self.ctx.theme;
        let focus = &mut self.props_panel.focused_rect;
        if self.ui.mode == AppMode::ImageEditor
            && self.side_panel.active_tab == TabId::Props
            && fits(a)
        {
            let layer = self.editor.layer_stack.active_layer();
            let recipe = layer.motion.as_ref();
            let playing = self.editor.motion_preview.is_some();
            let label = recipe.map_or("None", LayerFx::label);
            let speed = recipe.map_or("1x", |m| m.speed.label());
            let looping = recipe.is_some_and(|m| m.looping);
            let primary = theme.general.primary;
            let normal = Style::default()
                .fg(theme.menu.fg)
                .bg(theme.menu.dropdown_bg);
            let accent = normal.fg(primary).add_modifier(Modifier::BOLD);
            let b = frame.buffer_mut();
            let w = a.width;
            let mut hits = Vec::new();
            let mut button = |x: u16, y: u16, width: u16, s: &str, action: Action, on: bool| {
                let rect = Rect::new(a.x + x, a.y + y, width, 1);
                let style = if on {
                    accent.bg(theme.layers.active_bg)
                } else {
                    normal.bg(theme.layers.bg)
                };
                b.set_stringn(
                    rect.x,
                    rect.y,
                    format!("{:^n$}", s, n = width as usize),
                    width as usize,
                    style,
                );
                hits.push(PropsWidgetRect {
                    rect,
                    action: PropAction::Motion(action),
                });
            };
            button(0, 0, 3, "<", Action::Prev, false);
            button(w - 3, 0, 3, ">", Action::Next, false);
            for (i, name) in PRESETS.iter().enumerate() {
                let half = w / 2;
                button(
                    (i % 2) as u16 * half,
                    3 + i as u16 / 2,
                    half - 1,
                    name,
                    Action::Preset(i),
                    label == *name,
                );
            }
            button(
                0,
                6,
                w - 1,
                "Use current F9 graph",
                Action::Graph,
                label == "F9 graph",
            );
            button(
                0,
                7,
                w / 2 - 1,
                &format!("Speed {speed}"),
                Action::Speed,
                false,
            );
            button(
                w / 2,
                7,
                w / 2 - 1,
                if looping { "Loop on" } else { "Loop off" },
                Action::Loop,
                looping,
            );
            button(0, 8, 7, "Play", Action::Play, playing);
            button(8, 8, 6, "Stop", Action::Stop, false);
            button(15, 8, w - 16, "Clear", Action::Clear, false);
            b.set_stringn(
                a.x + 4,
                a.y,
                crate::sanitize::sanitize_display(&layer.name),
                (w - 8) as usize,
                accent,
            );
            b.set_stringn(
                a.x + 1,
                a.y + 2,
                format!("LAYER FX   {label}"),
                (w - 2) as usize,
                accent,
            );
            let (msg, color) = if let Some(err) = &self.editor.motion_error {
                (err.as_str(), theme.general.error)
            } else if layer.locked {
                ("Layer locked", theme.general.warning)
            } else if playing {
                ("Playing on this layer", theme.general.success)
            } else {
                ("Tab to focus / Enter", theme.general.secondary)
            };
            b.set_stringn(a.x + 1, a.y + 9, msg, (w - 1) as usize, normal.fg(color));
            b.set_string(
                a.x,
                a.y + 10,
                "─".repeat(w as usize),
                normal.fg(theme.menu.dim),
            );
            // Do not leave off-screen tool controls in the keyboard focus order.
            hits.extend(
                self.props_panel
                    .rects
                    .drain(..)
                    .filter(|h| h.rect.y < a.bottom()),
            );
            self.props_panel.rects = hits;
        }
        if let Some(i) = *focus {
            if let Some(hit) = self.props_panel.rects.get(i) {
                frame.buffer_mut().set_style(
                    hit.rect.intersection(a),
                    Style::default().add_modifier(Modifier::REVERSED),
                );
            } else {
                *focus = None;
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::CanvasCell;
    use ratatui::{
        backend::TestBackend,
        crossterm::event::{KeyCode, KeyEvent, KeyModifiers},
        Terminal,
    };

    fn app() -> TuiApp {
        let mut app = TuiApp::new();
        app.welcome.screen.show = false;
        app.ui.mode = AppMode::ImageEditor;
        let mut stack = LayerStack::with_capacity(9, 4, 3);
        stack.active = 1;
        for x in 0..9 {
            stack.layers[0].buffer.set(
                x,
                1,
                CanvasCell {
                    ch: 'b',
                    ..Default::default()
                },
            );
        }
        for x in [2, 3, 5, 6] {
            stack.layers[1].buffer.set(
                x,
                1,
                CanvasCell {
                    ch: 'a',
                    fg: Some(Color::Red),
                    ..Default::default()
                },
            );
        }
        stack.layers[2].buffer.set(
            3,
            1,
            CanvasCell {
                ch: 'T',
                ..Default::default()
            },
        );
        app.editor.layer_stack = stack;
        app.editor.recomposite_canvas();
        app
    }

    #[test]
    fn coalesce_reveals_the_lower_layer_and_preserves_upper_pixels_and_holes() {
        let mut app = app();
        app.motion_action(Action::Preset(1));
        let preview = app.preview_layer().unwrap();
        assert_eq!(preview.get(3, 1).unwrap().ch, 'T');
        assert_eq!(preview.get(4, 1).unwrap().ch, 'b');
        assert_eq!(preview.get(2, 1).unwrap().ch, 'b');
        assert_eq!(app.editor.canvas.buffer.get(2, 1).unwrap().ch, 'a');
        let revision = app.editor.revision;
        app.frame.delta_time = Duration::from_millis(100);
        for _ in 0..12 {
            app.preview_layer();
        }
        assert!(app.editor.motion_preview.is_none());
        assert_eq!(app.editor.revision, revision);
        assert_eq!(
            app.editor.layer_stack.composite().get(2, 1).unwrap().ch,
            'a'
        );
    }

    #[test]
    fn presets_and_graph_are_saved_but_playback_is_transient() {
        let mut app = app();
        for i in 0..PRESETS.len() {
            app.motion_action(Action::Preset(i));
            assert!(
                app.editor.motion_error.is_none(),
                "{:?}",
                app.editor.motion_error
            );
            assert!(app.preview_layer().is_some());
        }
        app.dialogs.fx_graph.select(4);
        let graph = app.dialogs.fx_graph.graph().unwrap().clone();
        app.motion_action(Action::Graph);
        app.motion_action(Action::Speed);
        app.motion_action(Action::Loop);
        app.dialogs.fx_graph.select(0);
        app.frame.delta_time = Duration::from_millis(100);
        for _ in 0..22 {
            assert!(app.preview_layer().is_some());
        }
        let revision = app.editor.revision;
        app.motion_action(Action::Stop);
        app.motion_action(Action::Play);
        assert_eq!(app.editor.revision, revision);
        let d = tempfile::tempdir().unwrap();
        let path = d.path().join("test.figmap");
        crate::figmap::save_figmap(&app.editor.layer_stack, None, &[], &[], &[], &path).unwrap();
        let file = crate::figmap::load_figmap(&path).unwrap();
        let motion = file.layers[1].motion.as_ref().unwrap();
        assert_eq!(motion.source, Source::Graph(graph));
        assert!(motion.looping);
        assert_eq!(motion.speed, Speed::Double);
        assert!(file.layers[0].motion.is_none());
        app.motion_action(Action::Clear);
        assert!(app.editor.motion_preview.is_none());
        assert!(app.editor.layer_stack.active_layer().motion.is_none());
    }

    #[test]
    fn locked_hidden_and_empty_layers_reject_new_effects() {
        let mut app = app();
        let rev = app.editor.revision;
        app.editor.layer_stack.active_layer_mut().locked = true;
        app.motion_action(Action::Preset(2));
        app.editor.layer_stack.active_layer_mut().locked = false;
        app.editor.layer_stack.active_layer_mut().visible = false;
        app.motion_action(Action::Graph);
        assert!(app.editor.layer_stack.active_layer().motion.is_none());
        app.editor.layer_stack = LayerStack::new(3, 3);
        app.motion_action(Action::Play);
        assert!(app.editor.motion_error.is_some());
        assert_eq!(app.editor.revision, rev);
    }

    #[test]
    fn inspector_keyboard_focus_survives_redraws() {
        let mut app = app();
        app.side_panel.set_default_open(false, true);
        let mut term = Terminal::new(TestBackend::new(110, 35)).unwrap();
        term.draw(|f| app.render(f)).unwrap();
        let layout = app.frame_layout(Rect::new(0, 0, 110, 35));
        assert!(app.workspace_click(layout.tabs, 13, 3));
        term.draw(|f| app.render(f)).unwrap();
        for _ in 0..3 {
            app.handle_key_event(KeyEvent::new(KeyCode::Tab, KeyModifiers::NONE));
            term.draw(|f| app.render(f)).unwrap();
        }
        assert_eq!(app.props_panel.focused_rect, Some(2));
        app.handle_key_event(KeyEvent::new(KeyCode::Enter, KeyModifiers::NONE));
        assert_eq!(
            app.editor
                .layer_stack
                .active_layer()
                .motion
                .as_ref()
                .unwrap()
                .label(),
            "sweep"
        );
    }
}
