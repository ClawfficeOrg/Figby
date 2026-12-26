//! Only the read-only browser font collection is available to the rasterizer.
use super::*;
use std::path::Path;

pub fn list_system_fonts() -> Result<Vec<FontFamilyInfo>, String> {
    let mut fonts = Vec::new();
    for entry in std::fs::read_dir("/fonts")
        .map_err(|e| e.to_string())?
        .flatten()
    {
        let name = entry.file_name().to_string_lossy().into_owned();
        if name.ends_with(".ttf") || name.ends_with(".otf") {
            fonts.push(FontFamilyInfo {
                family: name,
                styles: vec!["Regular".into()],
            });
        }
    }
    Ok(fonts)
}

pub fn system_font_to_figfont(name: &str, size: f32, charset: &[&str]) -> Result<FIGfont, String> {
    font_file_to_figfont(&Path::new("/fonts").join(name), size, charset)
}

pub fn font_file_to_figfont(path: &Path, size: f32, charset: &[&str]) -> Result<FIGfont, String> {
    if path.parent() != Some(Path::new("/fonts")) {
        return Err("Choose an outline font in /fonts".into());
    }
    let data = crate::bounded_io::read_bounded(path, crate::bounded_io::MAX_OUTLINE_FONT_BYTES)
        .map_err(|e| e.to_string())?;
    let font =
        fontdue::Font::from_bytes(data, fontdue::FontSettings::default()).map_err(str::to_owned)?;
    let px = size.clamp(POINT_SIZE_MIN, POINT_SIZE_MAX);
    let metrics = font
        .horizontal_line_metrics(px)
        .ok_or("Missing font metrics")?;
    let baseline = metrics.ascent.ceil() as u32;
    let charheight = baseline + (-metrics.descent).ceil() as u32;
    let mut chars = HashMap::new();
    let mut maxlength = 0;
    for code in (32..=126).chain(DEUTSCH_CHARS.iter().copied()) {
        let Some(c) = char::from_u32(code) else {
            continue;
        };
        let (m, pixels) = font.rasterize(c, px);
        let width = (m.advance_width.ceil() as u32).max(1);
        let mut image = GrayImage::new(width, charheight);
        for (i, alpha) in pixels.iter().enumerate() {
            let x = (i % m.width) as i32 + m.xmin;
            let y = (i / m.width) as i32 + baseline as i32 - m.ymin - m.height as i32;
            if x >= 0 && y >= 0 && (x as u32) < width && (y as u32) < charheight {
                image.put_pixel(x as u32, y as u32, Luma([*alpha]));
            }
        }
        let glyph = render_cell(image, charset);
        maxlength = maxlength.max(glyph.width() as u32);
        chars.insert(code, glyph);
    }
    Ok(FIGfont {
        format: FontFormat::Figfont,
        hardblank: '$',
        charheight,
        baseline,
        maxlength,
        old_layout: 0,
        full_layout: 64,
        print_direction: 0,
        comment_lines: 0,
        chars,
        codetag_count: 0,
    })
}
