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
    timeline::TimelineState,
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
    PlayAll,
    Stop,
    Speed,
    Loop,
    Clear,
    Prev,
    Next,
}

/// A single clock drives every track, both on screen and during baking.
pub(crate) struct Preview {
    tracks: Vec<Option<Track>>,
    solo: Option<usize>,
    elapsed: Option<Duration>,
}

struct Track {
    period_us: u64,
    last_us: u64,
    recipe: LayerFx,
    area: Rect,
    size: (usize, usize),
    effect: tachyonfx::Effect,
    original: tachyonfx::Effect,
}

fn blank(cell: &crate::CanvasCell) -> bool {
    cell.ch == ' ' && cell.fg.is_none() && cell.bg.is_none()
}

impl Track {
    fn new(
        stack: &LayerStack,
        index: usize,
        recipe: &LayerFx,
        timeline: Option<&TimelineState>,
    ) -> Result<Option<Self>, String> {
        let layer = &stack.layers[index];
        if !layer.visible {
            return Ok(None);
        }
        let (w, h) = (layer.buffer.width(), layer.buffer.height());
        let (mut x0, mut y0, mut x1, mut y1) = (usize::MAX, usize::MAX, 0, 0);
        // Keep the effect surface fixed as the timeline switches source drawings.
        let mut include = |b: &CanvasBuffer| {
            for y in 0..b.height() {
                for x in 0..b.width() {
                    if b.get(x, y).is_some_and(|c| !blank(c)) {
                        x0 = x0.min(x);
                        y0 = y0.min(y);
                        x1 = x1.max(x + 1);
                        y1 = y1.max(y + 1);
                    }
                }
            }
        };
        let mut live = timeline.is_none_or(|ts| ts.frames.is_empty());
        if let Some(ts) = timeline {
            for f in &ts.frames {
                if f.document_state.is_empty() {
                    live = true;
                } else if let Some(buf) = f.document_state.get(index) {
                    include(buf);
                }
            }
        }
        if live {
            include(&layer.buffer);
        }
        if x1 == 0 {
            return Ok(None);
        }
        let (width, height) = (x1 - x0, y1 - y0);
        if x1 > u16::MAX as usize
            || y1 > u16::MAX as usize
            || width.saturating_mul(height) > u16::MAX as usize
        {
            return Err("Layer FX preview exceeds 65,535 cells".into());
        }
        // Compile only at the user's request, including when loading a Figmap.
        // All graph target regions refer to the selected layer's local surface.
        let area = Rect::new(x0 as u16, y0 as u16, width as u16, height as u16);
        let local = Rect::new(0, 0, area.width, area.height);
        let graph = recipe.graph()?;
        let dsl = graph.to_dsl().map_err(|e| e.to_string())?;
        let micros = match recipe.speed {
            Speed::Half => 2000,
            Speed::Normal => 1000,
            Speed::Double => 500,
        };
        let period_us = graph
            .duration_ms()
            .unwrap_or(0)
            .saturating_mul(micros)
            .max(1);
        let effect =
            compile(&dsl, &FxTargets::uniform(local, stack.len())).map_err(|e| e.to_string())?;
        Ok(Some(Self {
            period_us,
            last_us: 0,
            recipe: recipe.clone(),
            area,
            size: (w, h),
            original: effect.clone(),
            effect,
        }))
    }

    fn sample(&mut self, src: &CanvasBuffer, time: Duration) -> Option<CanvasBuffer> {
        let now = time.as_micros().min(u64::MAX as u128) as u64;
        if !self.recipe.looping && now >= self.period_us {
            return None;
        }
        let phase = now % self.period_us;
        let delta = if now / self.period_us != self.last_us / self.period_us || now < self.last_us {
            self.effect = self.original.clone();
            phase
        } else {
            now - self.last_us
        };
        self.last_us = now;
        let step = Duration::from_micros(delta);
        let a = self.area;
        let local = Rect::new(0, 0, a.width, a.height);
        let mut buf = Buffer::empty(local);
        for y in 0..a.height {
            for x in 0..a.width {
                let Some(c) = src.get((a.x + x) as usize, (a.y + y) as usize) else {
                    continue;
                };
                if blank(c) {
                    continue;
                }
                buf[(x, y)]
                    .set_char(c.ch)
                    .set_fg(c.fg.unwrap_or(Color::White))
                    .set_bg(c.bg.unwrap_or(Color::Reset));
            }
        }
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
                let Some(c) = output.get_mut((a.x + x) as usize, (a.y + y) as usize) else {
                    continue;
                };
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
        Some(output)
    }
}

impl Preview {
    fn new(stack: &LayerStack, recipe: &LayerFx) -> Result<Self, String> {
        if !stack.active_layer().visible {
            return Err("Show the layer first".into());
        }
        let mut tracks: Vec<_> = (0..stack.len()).map(|_| None).collect();
        tracks[stack.active] =
            Some(Track::new(stack, stack.active, recipe, None)?.ok_or("Draw on the layer first")?);
        Ok(Self {
            tracks,
            solo: Some(stack.active),
            elapsed: None,
        })
    }

    pub(crate) fn all(
        stack: &LayerStack,
        timeline: Option<&TimelineState>,
    ) -> Result<Option<Self>, String> {
        let mut tracks = Vec::with_capacity(stack.len());
        for (i, layer) in stack.layers.iter().enumerate() {
            let track = match &layer.motion {
                Some(recipe) => Track::new(stack, i, recipe, timeline)
                    .map_err(|e| format!("Layer {}: {e}", i + 1))?,
                None => None,
            };
            tracks.push(track);
        }
        Ok(tracks.iter().any(Option::is_some).then_some(Self {
            tracks,
            solo: None,
            elapsed: None,
        }))
    }

    pub(crate) fn duration_cs(&self) -> u64 {
        self.tracks
            .iter()
            .flatten()
            .map(|t| t.period_us.div_ceil(10000))
            .max()
            .unwrap_or(0)
    }

    pub(crate) fn sample(
        &mut self,
        stack: &LayerStack,
        frame: Option<(&TimelineState, usize)>,
        time: Duration,
    ) -> CanvasBuffer {
        stack.composite_frame(frame, |i, src| {
            self.tracks.get_mut(i)?.as_mut()?.sample(src, time)
        })
    }

    fn render(&mut self, stack: &LayerStack, dt: Duration) -> Option<CanvasBuffer> {
        if self.solo.is_some_and(|i| i != stack.active) || stack.len() != self.tracks.len() {
            return None;
        }
        let time = self
            .elapsed
            .map_or(Duration::ZERO, |t| t.saturating_add(dt));
        self.elapsed = Some(time);
        let mut active = false;
        for (layer, track) in stack.layers.iter().zip(&self.tracks) {
            if let Some(t) = track {
                if !layer.visible
                    || layer.motion.as_ref() != Some(&t.recipe)
                    || (layer.buffer.width(), layer.buffer.height()) != t.size
                {
                    return None;
                }
                active |= t.recipe.looping || time.as_micros() < u128::from(t.period_us);
            }
        }
        active.then(|| self.sample(stack, None, time))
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
        if action == Action::PlayAll {
            match Preview::all(&self.editor.layer_stack, None) {
                Ok(Some(player)) => self.editor.motion_preview = Some(player),
                Ok(None) => self.editor.motion_error = Some("No visible layer FX".into()),
                Err(e) => self.editor.motion_error = Some(e),
            }
            return;
        }
        if action == Action::Stop {
            self.editor.motion_preview = None;
            return;
        }
        let stack = &mut self.editor.layer_stack;
        if matches!(action, Action::Prev | Action::Next) {
            let n = stack.len();
            if n > 0 {
                stack.active = (stack.active + if action == Action::Prev { n - 1 } else { 1 }) % n;
                if self
                    .editor
                    .motion_preview
                    .as_ref()
                    .is_some_and(|p| p.solo.is_some())
                {
                    self.editor.motion_preview = None;
                }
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
            let all = self
                .editor
                .motion_preview
                .as_ref()
                .is_some_and(|p| p.solo.is_none());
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
            let mut focus_label = None;
            let mut button = |x: u16, y: u16, width: u16, s: &str, action: Action, on: bool| {
                if *focus == Some(hits.len())
                    && self.side_panel.controls == super::controls::ControlStyle::Icons
                {
                    focus_label = Some(match action {
                        Action::Prev => "Previous layer".to_owned(),
                        Action::Next => "Next layer".to_owned(),
                        _ => s.to_owned(),
                    });
                }
                let rect = Rect::new(a.x + x, a.y + y, width, 1);
                let style = if on {
                    accent.bg(theme.layers.active_bg)
                } else {
                    normal.bg(theme.layers.bg)
                };
                use super::controls::ControlStyle;
                let (key, fallback, short) = match action {
                    Action::Preset(i) => [
                        ("fx_sweep", ">"),
                        ("fx_coalesce", "+"),
                        ("fx_fade", "~"),
                        ("fx_dissolve", "%"),
                        ("fx_glitch", "!"),
                        ("fx_pulse", "^"),
                    ]
                    .get(i)
                    .map_or(("", "?", s), |&(k, c)| (k, c, s)),
                    Action::Graph => ("fx_graph", "#", "F9 graph"),
                    Action::Speed => ("fx_speed", ">>", speed),
                    Action::Loop => ("timeline_loop", "@", "Loop"),
                    Action::Prev => ("nav_back", "<", "<"),
                    Action::Next => ("nav_forward", ">", ">"),
                    Action::Play => ("timeline_play", ">", "Go"),
                    Action::PlayAll => ("fx_play_all", ">>", "All"),
                    Action::Stop => ("timeline_stop", "#", "End"),
                    Action::Clear => ("edit_delete", "x", "Clr"),
                };
                let icon = self.ctx.icons.get(key).map_or(fallback, String::as_str);
                let mode = self.side_panel.controls;
                let text = match action {
                    Action::Prev | Action::Next if mode != ControlStyle::Labels => {
                        ControlStyle::Icons.button(icon, s, short, width)
                    }
                    Action::Speed if mode == ControlStyle::Icons => {
                        ControlStyle::Both.button(icon, speed, speed, width)
                    }
                    _ => mode.button(icon, s, short, width),
                };
                b.set_stringn(rect.x, rect.y, text, width as usize, style);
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
            if self.side_panel.controls == super::controls::ControlStyle::Both {
                button(0, 8, 6, "Play", Action::Play, playing && !all);
                button(7, 8, 5, "All", Action::PlayAll, all);
                button(13, 8, 6, "Stop", Action::Stop, false);
                button(20, 8, w - 20, "Clear", Action::Clear, false);
            } else {
                button(0, 8, 5, "Play", Action::Play, playing && !all);
                button(6, 8, 8, "Play all", Action::PlayAll, all);
                button(15, 8, 4, "Stop", Action::Stop, false);
                button(20, 8, w - 20, "Clear", Action::Clear, false);
            }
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
            } else if let Some(hint) = focus_label.as_deref() {
                (hint, theme.general.primary)
            } else if all {
                ("Playing all layers", theme.general.success)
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
    fn play_all_survives_selection_and_one_shots_restore_their_pixels() {
        let mut app = app();
        app.motion_action(Action::Preset(1));
        app.motion_action(Action::Loop);
        app.motion_action(Action::Next);
        app.motion_action(Action::Preset(1));
        app.motion_action(Action::Speed);
        // Solo hides T, but leaves a visible.
        assert_eq!(app.preview_layer().unwrap().get(3, 1).unwrap().ch, 'a');
        let rev = app.editor.revision;
        app.motion_action(Action::PlayAll);
        let start = app.preview_layer().unwrap();
        assert_eq!(start.get(3, 1).unwrap().ch, 'b');
        app.motion_action(Action::Prev);
        app.frame.delta_time = Duration::from_millis(500);
        let next = app.preview_layer().unwrap();
        assert_eq!(next.get(3, 1).unwrap().ch, 'T');
        assert_eq!(next.get(2, 1).unwrap().ch, 'b');
        app.motion_action(Action::Stop);
        assert!(app.preview_layer().is_none());
        assert_eq!(app.editor.revision, rev);
    }

    #[test]
    fn figseq_bake_matches_preview_and_skips_hidden_tracks() {
        let mut app = app();
        app.motion_action(Action::Preset(2));
        app.motion_action(Action::Next);
        app.motion_action(Action::Preset(0));
        app.motion_action(Action::Loop);
        app.motion_action(Action::Speed);
        app.motion_action(Action::PlayAll);
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("motion.figmap");
        let bake = |stack: &LayerStack| {
            crate::figmap::save_figmap(stack, None, &[], &[], &[], &path).unwrap();
            crate::figseq::bake_figmap(&path, None, Default::default()).unwrap()
        };
        let seq = bake(&app.editor.layer_stack);
        assert_eq!(seq.frame_delays(), vec![4; 15]);
        let frames = seq.cells_for_playback();
        assert_ne!(frames[0][1][2].fg, frames[8][1][2].fg);
        app.frame.delta_time = Duration::from_millis(40);
        for frame in &frames {
            let live = app.preview_layer().unwrap();
            for (x, cell) in frame[1].iter().enumerate() {
                assert_eq!(cell, live.get(x, 1).unwrap());
            }
        }
        app.editor.layer_stack.layers[1].visible = false;
        assert_eq!(bake(&app.editor.layer_stack).total_duration_cs(), 25);
        app.editor.layer_stack.layers[2].visible = false;
        assert_eq!(bake(&app.editor.layer_stack).frames.len(), 1);
    }

    #[test]
    fn bake_preserves_snapshot_holds_masks_and_pose_indices() {
        use crate::tui::{export::MotionBake, timeline::TimelineFrame};
        let mut app = app();
        app.motion_action(Action::Preset(2));
        let stack = &mut app.editor.layer_stack;
        stack.create_mask(1);
        stack.set_mask_pixel(
            1,
            5,
            1,
            CanvasCell {
                ch: '▓',
                ..Default::default()
            },
        );
        let mut ts = TimelineState::default();
        for (ch, delay) in [('X', 13), ('Y', 7)] {
            let mut snapshot: Vec<_> = stack.layers.iter().map(|l| l.buffer.clone()).collect();
            snapshot[1].get_mut(5, 1).unwrap().ch = ch;
            ts.add_frame(TimelineFrame {
                thumbnail: vec![],
                has_keyframe: false,
                label: String::new(),
                delay,
                document_state: snapshot,
                layer_keyframes: vec![],
            });
        }
        let bake = MotionBake::new(stack, &ts, 25)
            .unwrap()
            .unwrap()
            .render(stack, &ts, None);
        assert_eq!(bake.sources, vec![0, 0, 0, 1, 1]);
        assert_eq!(bake.delays, vec![4, 5, 4, 4, 3]);
        assert_eq!(bake.frames[0][1][5].ch, 'X');
        assert_eq!(bake.frames[3][1][5].ch, 'Y');
        assert_eq!(bake.frames[3][1][2].ch, 'b');
        assert_ne!(bake.frames[0][1][5].fg, bake.frames[2][1][5].fg);
        ts.frames[0].delay = u16::MAX;
        assert!(MotionBake::new(stack, &ts, 25).is_err());
    }

    #[test]
    fn export_fps_resamples_effects_without_changing_duration() {
        use crate::tui::export::ExportMode;
        let mut app = app();
        app.motion_action(Action::Preset(2));
        app.dialogs.export_dialog.enter_export(ExportMode::Png);
        for (key, count) in [('t', 15), ('f', 18), ('t', 18)] {
            app.handle_key_event(KeyEvent::new(KeyCode::Char(key), KeyModifiers::NONE));
            let dialog = &app.dialogs.export_dialog;
            assert!(dialog.motion);
            assert_eq!(dialog.frame_delays.len(), count);
            assert_eq!(dialog.frame_delays.iter().sum::<u16>(), 60);
        }
        assert_eq!(app.dialogs.export_dialog.path_buffer, "export.gif");
    }

    #[test]
    fn workspace_and_inspector_hit_boxes_follow_captions() {
        use crate::tui::controls::ControlStyle;
        let mut app = app();
        app.side_panel.set_default_open(false, true);
        let mut term = Terminal::new(TestBackend::new(120, 40)).unwrap();
        for style in [
            ControlStyle::Both,
            ControlStyle::Icons,
            ControlStyle::Labels,
        ] {
            app.side_panel.controls = style;
            term.draw(|f| app.render(f)).unwrap();
            let tabs = app.frame_layout(Rect::new(0, 0, 120, 40)).tabs;
            let glyph = app.ctx.icons.get("effects").map_or("FX", String::as_str);
            let row = (0..120)
                .map(|x| term.backend().buffer()[(x, tabs.y + 2)].symbol())
                .collect::<String>();
            let label = style.caption(glyph, "Layer FX");
            let (left, _) = row.split_once(&label).unwrap();
            let x = unicode_width::UnicodeWidthStr::width(left) as u16;
            assert!(app.workspace_click(tabs, x, tabs.y + 2));
            assert_eq!(app.side_panel.active_tab, TabId::Props);
            term.draw(|f| app.render(f)).unwrap();
            let hits = &app.props_panel.rects;
            for action in [Action::Play, Action::PlayAll, Action::Stop, Action::Clear] {
                let target = PropAction::Motion(action);
                let rect = hits.iter().find(|h| h.action == target).unwrap().rect;
                for x in rect.x..rect.right() {
                    assert_eq!(app.props_panel.handle_click(x, rect.y), Some(target));
                }
            }
        }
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
