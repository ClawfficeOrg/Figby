//! Astra's three 64 × 60 half-cell illustrations.
use crate::tui::particles::{EmissionShape, ParticleConfig, ParticleKeyframe, ParticleSystem};
use ratatui::{buffer::Buffer, layout::Rect, style::Color};
pub(super) type Ink = u32;
pub(super) const DEEP: Ink = 0x070d20;
pub(super) const NAVY: Ink = 0x101a33;
pub(super) const WHITE: Ink = 0xfff3d8;
pub(super) const GOLD: Ink = 0xffbd63;
pub(super) const MINT: Ink = 0x6ce7df;
pub(super) const LILAC: Ink = 0xcda3ff;
pub(super) fn rgb(k: Ink) -> Color {
    Color::Rgb((k >> 16) as u8, (k >> 8) as u8, k as u8)
}
pub(super) fn mix(a: Ink, b: Ink, t: f32) -> Ink {
    let z = t.clamp(0., 1.);
    let f = |shift: u32| -> u32 {
        let l = ((a >> shift) & 255) as f32;
        let r = ((b >> shift) & 255) as f32;
        (l + (r - l) * z).round() as u32
    };
    f(16) << 16 | f(8) << 8 | f(0)
}
fn noise(n: i32) -> f32 {
    let mut z = (n as u32).wrapping_mul(0x9e3779b9);
    z = (z ^ (z >> 16)).wrapping_mul(0x7feb352d);
    ((z ^ (z >> 15)) & 65535) as f32 / 65535.
}
fn ni(n: i32, m: i32) -> i32 {
    (noise(n) * m as f32) as i32
}
pub(super) struct Art {
    w: i32,
    h: i32,
    px: Vec<Ink>,
}
impl Art {
    pub(super) fn new(w: i32, h: i32) -> Self {
        Self {
            w,
            h,
            px: vec![DEEP; (w * h) as usize],
        }
    }
    fn get(&self, x: i32, y: i32) -> Ink {
        if x >= 0 && y >= 0 && x < self.w && y < self.h {
            self.px[(y * self.w + x) as usize]
        } else {
            DEEP
        }
    }
    fn dot(&mut self, x: i32, y: i32, c: Ink) {
        if x >= 0 && x < self.w && y >= 0 && y < self.h {
            self.px[(y * self.w + x) as usize] = c;
        }
    }
    fn bar(&mut self, x: i32, y: i32, w: i32, c: Ink) {
        for i in x..x + w {
            self.dot(i, y, c)
        }
    }
    fn glow(&mut self, x: i32, y: i32, r: i32, c: Ink, k: f32) {
        for j in -r..=r {
            for i in -r..=r {
                let a = 1. - ((j * j + i * i) as f32).sqrt() / r as f32;
                if a > 0. {
                    self.dot(x + i, y + j, mix(self.get(x + i, y + j), c, k * a * a));
                }
            }
        }
    }
    fn star(&mut self, x: i32, y: i32, c: Ink, n: i32) {
        for i in 1..=n {
            let k = mix(c, DEEP, i as f32 / (n + 1) as f32 * 0.6);
            for d in [-1, 1] {
                self.dot(x, y + d * i, k);
                if i < n || n == 1 {
                    self.dot(x + d * i, y, k);
                }
            }
        }
        self.dot(x, y, c)
    }
    pub(super) fn put(&self, b: &mut Buffer, rect: Rect) {
        for y in 0..rect.height {
            let row = i32::from(y) * self.h / i32::from(rect.height);
            for x in 0..rect.width {
                let col = i32::from(x) * self.w / i32::from(rect.width);
                let top = self.get(col, row);
                let bottom = self.get(col, row + 1);
                b[(rect.x + x, rect.y + y)]
                    .set_char(if top == bottom { ' ' } else { '▀' })
                    .set_fg(rgb(top))
                    .set_bg(rgb(bottom));
            }
        }
    }
    pub(super) fn backdrop(b: &mut Buffer, rect: Rect, c: Ink, t: f32) {
        for y in rect.top()..rect.bottom() {
            for x in rect.left()..rect.right() {
                b[(x, y)].set_bg(rgb(DEEP));
            }
        }
        for n in 1..210 {
            let x = ni(n * 25, i32::from(rect.width)) as u16;
            let y = ni(n * 79, i32::from(rect.height)) as u16;
            let z = 0.25 + 0.22 * (n as f32 + t * 1.6).sin();
            b[(x + rect.x, y + rect.y)]
                .set_char(if n % 13 == 0 { '+' } else { '·' })
                .set_fg(rgb(mix(DEEP, c, z)));
        }
    }
    pub(super) fn sky(&mut self, t: f32, mode: usize) {
        let w = self.w;
        let h = self.h;
        let sea = h * 3 / 4;
        let pal = match mode {
            1 => [0x090e2c, 0x193973, 0x338c9d, 0xfacf97],
            2 => [0x100e32, 0x3a2263, 0x975491, 0xf68976],
            _ => [0x0c1031, 0x362563, 0xd75570, 0xffbe62],
        };
        let sx = w * 64 / 100;
        let sy = sea - 10;
        let radius = 10;
        for y in 0..sea {
            let v = y as f32 / sea as f32;
            let base = if v < 0.45 {
                mix(pal[0], pal[1], v / 0.45)
            } else if v < 0.78 {
                mix(pal[1], pal[2], (v - 0.45) / 0.33)
            } else {
                mix(pal[2], pal[3], (v - 0.78) / 0.22)
            };
            self.bar(0, y, w, base);
        }
        for i in 1..w * 2 {
            let x = ni(i * 7, w);
            let y = ni(i * 41, sea - 7);
            let blink = 0.5 + 0.5 * (t * (1.4 + noise(i) * 2.) + i as f32 * 3.).sin();
            let c = mix(
                self.get(x, y),
                if i % 3 == 0 { GOLD } else { 0xccecff },
                (1. - y as f32 / sea as f32) * (0.14 + blink * 0.86),
            );
            self.star(x, y, c, if i % 14 == 0 && blink > 0.77 { 1 } else { 0 });
        }
        if mode == 2 {
            let (cx, cy, r) = (w / 2, sea - 12, 12);
            self.glow(cx, cy, 26, LILAC, 0.67);
            for j in -r..=r {
                for i in -r..=r {
                    if i * i + j * j <= r * r {
                        let v = (j as f32
                            + 0.25 * i as f32
                            + 1.9 * (i as f32 / 9. + t * 0.28).sin()
                            + 16.)
                            / 32.;
                        let c = mix(0xffdb98, 0xd45b82, v * 1.4);
                        let c = mix(
                            c,
                            0x56225f,
                            v * v + if (v * 15.).fract() < 0.23 { 0.18 } else { 0. },
                        );
                        self.dot(cx + i, cy + j, c);
                    }
                }
            }
            for j in -14..=14 {
                for i in -26..=26 {
                    let d = j as f32 + i as f32 * 0.34;
                    let r2 = ((i * i) as f32 + d * d * 20.).sqrt();
                    if (d > 0. || i * i + j * j > r * r)
                        && ((17.0..20.5).contains(&r2) || (22.0..24.0).contains(&r2))
                    {
                        self.dot(cx + i, cy + j, if r2 < 19.0 { WHITE } else { 0xe99ada });
                    }
                }
            }
        } else {
            let (cx, cy) = if mode == 1 {
                (w * 2 / 3, sea - 15)
            } else {
                (sx, sy)
            };
            self.glow(
                cx,
                cy,
                radius * 2 + 4,
                if mode == 1 { MINT } else { 0xff9346 },
                0.58,
            );
            for j in -radius..radius {
                for i in -radius..=radius {
                    if j * j + i * i <= radius * radius && cy + j < sea {
                        let v = (j + radius) as f32 / (2 * radius) as f32;
                        let c = if mode == 1 {
                            mix(0xe5fff2, 0x77ddd1, v)
                        } else {
                            mix(0xfff4af, 0xff7c43, v * v * 1.3)
                        };
                        if mode == 1 || j < 0 || j % 4 != 2 {
                            self.dot(cx + i, cy + j, c);
                        }
                    }
                }
            }
        }
        for i in 1..26 {
            let x =
                ((ni(i * 97, w + 30) as f32 + t * (0.5 + noise(i) * 1.1)) as i32) % (w + 30) - 15;
            let y = sea * 2 / 3 + ni(i * 89, sea / 4);
            let c = mix(
                self.get(x, y),
                if mode == 1 { 0x306680 } else { 0xff9069 },
                0.33,
            );
            self.bar(x, y, 4 + ni(i * 115, 19), c);
            if i % 2 == 0 {
                self.bar(x + 4, y - 1, 4 + ni(i * 45, 5), c);
            }
        }
        // Three bands of headlands with a small town on the waterline.
        for k in 0..3 {
            for x in 0..w {
                let z = x as f32 * 0.11 + 1.9 * k as f32;
                let e = (2. * x as f32 / w as f32 - 1.).abs();
                let ridge = (3.3
                    + 1.7 * z.sin()
                    + 1.4 * (z * 2.4).sin()
                    + noise(x / 2 + k * 99) * 1.6
                    + 11. * e.powf(2.)
                    - k as f32 * 2.7)
                    .max(0.) as i32;
                let c = match mode {
                    1 => [0x266285, 0x12395a, 0x0b1a36],
                    _ => [0x673357, 0x352248, 0x17172e],
                }[k as usize];
                for j in 0..ridge {
                    self.dot(x, sea - j - 1, c)
                }
                if k == 2 && ridge >= 2 && noise(789 + x) > 0.55 {
                    self.dot(
                        x,
                        sea - ni(x * 525, ridge - 1) - 1,
                        if x % 2 == 0 { GOLD } else { 0xd47357 },
                    );
                }
            }
        }
        if mode == 1 {
            for i in 0..24 {
                let x = ni(89 * i, w);
                let h = 5 + ni(285 * i, 9) + ((x - w / 2).abs() * 13 / w);
                let c = if i % 3 == 0 { 0x102845 } else { 0x0a172b };
                for j in 0..h {
                    let a = (j / 4 - j % 4 / 3).max(0);
                    self.bar(x - a, sea - h + j, 2 * a + 1, c)
                }
            }
            let cx = w / 2 - 3;
            for j in 0..7 {
                self.bar(cx - 6 + j, sea - 6 - j, 13 - j * 2, 0x10162c);
                self.bar(cx - 5 + j, sea - 7 - j, 2, 0xfd9564)
            }
            for j in 0..6 {
                self.bar(cx - 5, sea - 6 + j, 11, 0x1a1c31);
            }
            for j in 0..3 {
                self.bar(cx - 3, sea - 5 + j, 2, GOLD);
                self.bar(cx + 2, sea - 5 + j, 2, GOLD)
            }
            self.glow(cx, sea - 4, 8, 0xff9342, 0.52);
        }
        if mode == 0 {
            let lx = 13;
            let top = sea - 16;
            for x in 0..w / 3 {
                let n = 3 + ni(x / 3, 3) + (lx - (x - lx).abs()) / 5;
                for j in 0..n {
                    self.dot(x, sea - 1 - j, 0x101328)
                }
            }
            for y in top + 2..sea - 4 {
                let n = if y - top < 8 { 2 } else { 3 };
                let c = if (y - top) / 4 % 2 == 1 {
                    0xc54b4d
                } else {
                    0xffcea0
                };
                self.bar(lx - n, y, 2 * n + 1, 0x29213c);
                self.bar(lx, y, n + 1, mix(c, 0xffb664, 0.12));
                self.dot(lx - 1, y, mix(c, 0x312047, 0.62));
                if (y - top) % 6 == 0 {
                    self.dot(lx + 1, y, 0x533048)
                }
            }
            self.bar(lx - 4, top + 2, 9, 0x221734);
            self.bar(lx - 3, top - 2, 7, 0x211b3b);
            self.bar(lx - 2, top - 3, 5, 0x3b1c3e);
            self.dot(lx, top - 4, GOLD);
            for j in -1..=1 {
                self.bar(lx - 2, top + j, 5, 0x492434);
                self.bar(lx - 1, top + j, 3, WHITE)
            }
            let turn = (t * 1.27).sin();
            for x in 1..w {
                let dx = (x - lx) as f32;
                let dy = dx * 0.22 * (t * 1.27).cos();
                if dx * turn > 0. {
                    let spread = 1. + dx.abs() * 0.115;
                    for j in -14..15 {
                        let factor = (1. - (j as f32 - dy).abs() / spread).clamp(0., 1.)
                            * (1. - dx.abs() / (w as f32 * 0.8)).max(0.);
                        if factor > 0. {
                            self.dot(
                                x,
                                top + j,
                                mix(self.get(x, top + j), WHITE, 0.63 * factor * turn.abs()),
                            );
                        }
                    }
                }
            }
            self.glow(lx, top, 9, 0xffab56, 0.88);
            self.star(lx, top, WHITE, if turn.abs() < 0.35 { 3 } else { 1 });
        }
        for j in 0..self.h - sea {
            let fade = j as f32 / (self.h - sea) as f32;
            let d = (1.5 + t * 1.8 + j as f32 * 1.5).sin() * (2. + fade * 4.);
            for x in 0..w {
                let u = (x as f32 + d + noise(j * 31 + x / 6) * 3.) as i32;
                let reflected = self.get(u, sea - 1 - j);
                let c = mix(reflected, 0x080e27, 0.34 + fade * 0.61);
                self.dot(x, sea + j, c);
            }
            for i in 1..w / 6 {
                let x = ((ni(i * 73 + j * 420, w + 8) as f32 + t * (1. + noise(i) * 3.)) as i32)
                    % (w + 8)
                    - 4;
                let light = (x - sx).abs() < 13 && mode == 0;
                let c = if light {
                    mix(0xffad63, 0xb3425e, fade)
                } else if i % 4 == 0 {
                    0x4866a5
                } else {
                    0x100e2b
                };
                self.bar(
                    x,
                    sea + j,
                    1 + ni(i * j + 17, 6),
                    mix(self.get(x, sea + j), c, 0.7),
                );
            }
        }
        if mode == 0 {
            let x = (w as f32 * 0.33 + (t * 1.8 + 31.).rem_euclid(76.) - 31.) as i32;
            let y = sea + 4 + (t * 2.5).sin().round() as i32;
            self.bar(x - 5, y, 11, DEEP);
            self.bar(x - 4, y + 1, 8, DEEP);
            for i in 1..=9 {
                self.dot(x, y - i, DEEP);
                self.bar(x + 1, y - i, (10 - i) / 2, 0xffe2a4);
                self.bar(x - (10 - i) / 2, y - i, (10 - i) / 2, 0x902c48);
            }
            self.dot(x, y - 10, WHITE);
            self.bar(x - 10, y + 2, 7, 0xd17679);
        }
    }
}

// Hand-cut seven-column capitals. Each bit becomes one square half-cell.
const TYPE: [[u8; 9]; 5] = [
    [127, 127, 96, 96, 126, 126, 96, 96, 96],
    [126, 126, 24, 24, 24, 24, 24, 126, 126],
    [62, 127, 99, 96, 111, 103, 99, 127, 62],
    [126, 127, 99, 99, 126, 99, 99, 127, 126],
    [99, 99, 99, 119, 62, 28, 28, 28, 28],
];
pub(super) fn title(a: &mut Art, t: f32, accent: Ink) {
    let x0 = (a.w - 43) / 2;
    for (i, glyph) in TYPE.iter().enumerate() {
        let y0 = 7;
        let x = x0 + i as i32 * 9;
        for depth in (0..=3).rev() {
            for j in 0..9 {
                for k in 0..7 {
                    if glyph[j as usize] & (64 >> k) == 0 {
                        continue;
                    }
                    let u = x + k + (9 - j) / 4 - depth / 2;
                    let v = y0 + j + depth;

                    let pos = j as f32 / 9.0;
                    let c = if depth == 0 {
                        let shine = (1.
                            - ((u as f32 + j as f32 * 0.6
                                - ((t - 4.5).rem_euclid(5.4) * 71. - 41.))
                                .abs()
                                / 7.))
                            .max(0.);
                        let face = if pos < 0.5 {
                            mix(0xfffcef, 0xffe49a, pos * 1.4)
                        } else {
                            mix(accent, WHITE, (1. - pos) * 0.55)
                        };
                        mix(face, 0xffffff, shine)
                    } else if depth == 1 {
                        0xffffff
                    } else if depth == 2 {
                        0xcd5262
                    } else {
                        0x191433
                    };
                    a.dot(u, v, c)
                }
            }
        }
    }
}
pub(super) fn emit() -> ParticleSystem {
    let frame = |time, color, opacity| ParticleKeyframe {
        time,
        color: Some(color),
        size: 1,
        character: '*',
        opacity,
    };
    ParticleSystem::new(ParticleConfig {
        emitter_x: 32.,
        emitter_y: 46.,
        velocity_x_min: -4.,
        velocity_x_max: 4.,
        velocity_y_min: -12.,
        velocity_y_max: -4.,
        acceleration_y: -0.45,
        spawn_rate: 9.,
        lifetime_min: 0.5,
        lifetime_max: 3.8,
        spread_angle: 0.,
        emission_shape: EmissionShape::RectWH(63., 5.),
        keyframes: vec![
            frame(0., (255, 255, 212), 255),
            frame(0.38, (255, 178, 85), 220),
            frame(1., (240, 77, 113), 0),
        ],
        ..Default::default()
    })
}
pub(super) fn particles(a: &mut Art, sys: &mut ParticleSystem, dt: f64) {
    sys.update(dt, None, None);
    for p in &sys.active_particles {
        let (c, _, _, alpha) = p.render_values();
        let (x, y) = (p.x.round() as i32, p.y.round() as i32);
        if let Some((r, g, b)) = c {
            let k = ((r as u32) << 16) | ((g as u32) << 8) | b as u32;
            a.dot(x, y, mix(a.get(x, y), k, alpha as f32 / 255.));
        }
    }
}
