//! Button captions are independent of the selected glyph set.
use std::path::Path;

use unicode_width::UnicodeWidthStr;

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum ControlStyle {
    Icons,
    Labels,
    #[default]
    Both,
}

impl ControlStyle {
    pub(crate) fn load(dir: Option<&Path>, configured: Option<&str>) -> Self {
        let stored = dir.and_then(|d| std::fs::read_to_string(d.join("control-style")).ok());
        match stored
            .as_deref()
            .or(configured)
            .unwrap_or("")
            .trim()
            .to_ascii_lowercase()
            .as_str()
        {
            "icons" => Self::Icons,
            "labels" => Self::Labels,
            _ => Self::Both,
        }
    }

    pub(crate) fn save(self, dir: &Path) -> std::io::Result<()> {
        std::fs::create_dir_all(dir)?;
        crate::atomic_io::atomic_write(&dir.join("control-style"), self.name().as_bytes())
    }

    pub(crate) fn name(self) -> &'static str {
        match self {
            Self::Icons => "Icons",
            Self::Labels => "Labels",
            Self::Both => "Both",
        }
    }

    /// Keep document metadata and status indicators readable without a font
    /// dependency when text-only controls are selected.
    pub(crate) fn indicators(
        self,
        icons: &std::collections::BTreeMap<String, String>,
    ) -> &std::collections::BTreeMap<String, String> {
        static ASCII: std::sync::OnceLock<std::collections::BTreeMap<String, String>> =
            std::sync::OnceLock::new();
        if self == Self::Labels {
            ASCII.get_or_init(|| super::IconSet::Ascii.icons())
        } else {
            icons
        }
    }

    pub(crate) fn caption(self, icon: &str, label: &str) -> String {
        match self {
            Self::Icons => icon.to_owned(),
            Self::Labels => label.to_owned(),
            Self::Both => format!("{icon} {label}"),
        }
    }

    /// Prefer a full caption, then a short label. Pad to the exact clickable
    /// width in terminal columns, including for supplementary-plane glyphs.
    pub(crate) fn button(self, icon: &str, label: &str, short: &str, width: u16) -> String {
        let width = usize::from(width);
        let mut text = self.caption(icon, label);
        if text.width() > width {
            text = self.caption(icon, short);
        }
        if text.width() > width {
            text = if self == Self::Labels {
                short.to_owned()
            } else {
                icon.to_owned()
            };
        }
        while text.width() > width {
            text.pop();
        }
        let space = width - text.width();
        format!(
            "{}{}{}",
            " ".repeat(space / 2),
            text,
            " ".repeat(space.div_ceil(2))
        )
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::tui::{toolbox::Tool, IconSet};

    #[test]
    fn every_tool_has_a_distinct_nerd_icon() {
        let icons = IconSet::Nerd.icons();
        let mut seen = std::collections::BTreeSet::new();
        for tool in Tool::all() {
            let glyph = &icons[tool.icon_key()];
            assert_eq!(glyph.width(), 1, "{tool:?}");
            assert!(seen.insert(glyph));
        }
    }

    #[test]
    fn styles_fit_narrow_buttons_and_survive_restart() {
        let temp = tempfile::tempdir().unwrap();
        let dir = Some(temp.path());
        assert_eq!(
            ControlStyle::load(dir, Some("labels")),
            ControlStyle::Labels
        );
        for (style, expected) in [
            (ControlStyle::Icons, ""),
            (ControlStyle::Labels, "Play"),
            (ControlStyle::Both, " Go"),
        ] {
            style.save(temp.path()).unwrap();
            assert_eq!(ControlStyle::load(dir, None), style);
            let text = style.button("", "Play", "Go", 5);
            assert_eq!(text.width(), 5);
            assert_eq!(text.trim(), expected);
        }
    }
}
