//! The Recap share picture StreamNook draws itself: one 1080 x 1920 PNG (a
//! phone story's shape) in the app's dark look, used when Twitch has no share
//! image of its own for the year, or when the viewer picks ours.
//!
//! ## Text
//!
//! Inter (`assets/fonts/InterVariable.ttf`, SIL Open Font License, `OFL.txt`
//! beside it) is built into the app, so the picture looks the same on every
//! platform. fontdb names that face "Inter Variable", never "Inter", and the
//! weights come from its variation axis (Verified 2026-12-04, S5 spike). Names
//! in other scripts fall back to the system's fonts (desktop: the system
//! folders; Android: `/system/fonts`; iPhone: none, as the app cannot list
//! them). A name the fonts cannot draw (glyph 0) shows the login instead.
//!
//! Every line is laid out on one line (no wrapping, which would overprint the
//! next line) and cut with an ellipsis to fit its slot.
//!
//! ## Pictures
//!
//! The avatar, channel avatars, category art and emote are fetched together
//! under one shared deadline (8 s), each try capped at 3 s, one retry each. A
//! picture that does not come in time is drawn as a plain shape; text is never
//! drawn over a picture.
//!
//! ## Where it runs
//!
//! Fetching is async; decoding, drawing and the PNG encode run on a blocking
//! thread with a font system of their own (the font database is a parameter,
//! so tests can draw with Inter alone).
//!
//! ## One picture per account and year
//!
//! [`Kept`] holds the latest PNG per (account, year) for the app's run. The
//! share card previews it and every share of ours sends it, so what the viewer
//! sees is the file they share, byte for byte. A story with other facts draws
//! again; a picture missing an image is drawn again for the next preview, but
//! a share always sends the one the card is showing.

use std::collections::HashMap;
use std::future::Future;
use std::io::Cursor;
use std::sync::{Arc, Mutex};
use std::time::Duration;

use base64::Engine as _;

use cosmic_text::{
    fontdb, Attrs, Buffer, Color, Family, FontSystem, Metrics, Shaping, SwashCache, Weight, Wrap,
};
use image::imageops::FilterType;
use image::{DynamicImage, ImageFormat, Rgba, RgbaImage};
use log::debug;

use crate::services::member_profile::tile_number;
use crate::services::twitch_recap_story::{CachedStory, RecapCard, SingleFlight};

static INTER_TTF: &[u8] = include_bytes!("../../assets/fonts/InterVariable.ttf");

/// The family name fontdb gives the built-in Inter (S5 spike: never "Inter").
pub(crate) const FAMILY: &str = "Inter Variable";

pub(crate) const WIDTH: u32 = 1080;
pub(crate) const HEIGHT: u32 = 1920;

/// All of a picture's images share this deadline.
const RENDER_DEADLINE: Duration = Duration::from_secs(8);
/// Each try at one image gets at most this long.
const IMAGE_IDLE: Duration = Duration::from_secs(3);
/// The largest source image accepted (avatars and art are far smaller).
const MAX_SOURCE_BYTES: usize = 5 * 1024 * 1024;
/// Decode limits: no source side over this, no decode over this many bytes.
const MAX_SIDE: u32 = 4096;
const MAX_DECODE_BYTES: u64 = 64 * 1024 * 1024;

/// Line height as a share of the font size.
const LINE: f32 = 1.25;

/// How long a picture's images may take.
#[derive(Clone, Copy, Debug)]
pub(crate) struct FetchRules {
    pub deadline: Duration,
    pub idle: Duration,
}

const STANDARD: FetchRules = FetchRules {
    deadline: RENDER_DEADLINE,
    idle: IMAGE_IDLE,
};

// ── What the picture shows ─────────────────────────────────────────────────

#[derive(Clone, Debug, PartialEq)]
pub(crate) struct ShareChannel {
    pub name: String,
    pub login: String,
    pub avatar_url: Option<String>,
}

#[derive(Clone, Debug, PartialEq)]
pub(crate) struct ShareCategory {
    pub name: String,
    pub art_url: Option<String>,
}

#[derive(Clone, Debug, PartialEq)]
pub(crate) struct ShareEmote {
    pub code: String,
    pub count_text: String,
    pub image_url: String,
}

#[derive(Clone, Debug, PartialEq)]
pub(crate) struct ShareCardModel {
    pub year: i32,
    pub name: String,
    pub login: String,
    pub avatar_url: Option<String>,
    pub hours: i64,
    pub days: i64,
    pub messages: i64,
    pub channels: Vec<ShareChannel>,
    pub category: Option<ShareCategory>,
    pub emote: Option<ShareEmote>,
}

impl ShareCardModel {
    /// The picture's facts, from the kept story (never from a shell).
    pub(crate) fn from_cached(cached: &CachedStory) -> Self {
        let story = &cached.story;
        let mut model = ShareCardModel {
            year: story.year,
            name: story.name.clone(),
            login: story.login.clone(),
            avatar_url: story.avatar_url.clone(),
            hours: cached.hours,
            days: cached.days,
            messages: cached.messages,
            channels: Vec::new(),
            category: None,
            emote: None,
        };
        for card in &story.cards {
            match card {
                RecapCard::Channels { channels, .. } => {
                    model.channels = channels
                        .iter()
                        .take(5)
                        .map(|c| ShareChannel {
                            name: c.name.clone(),
                            login: c.login.clone(),
                            avatar_url: c.avatar_url.clone(),
                        })
                        .collect();
                }
                RecapCard::Categories { categories, .. } => {
                    model.category = categories.first().map(|c| ShareCategory {
                        name: c.name.clone(),
                        art_url: c.art_url.clone(),
                    });
                }
                RecapCard::Chat { emotes, .. } => {
                    model.emote = emotes.first().map(|e| ShareEmote {
                        code: e.text.clone(),
                        count_text: e.count_text.clone(),
                        image_url: e.image_url.clone(),
                    });
                }
                _ => {}
            }
        }
        model
    }

    /// Every image the picture draws, in a fixed order: the avatar, each
    /// channel's avatar, the category art, the emote.
    pub(crate) fn image_urls(&self) -> Vec<Option<String>> {
        let mut urls = vec![self.avatar_url.clone()];
        urls.extend(self.channels.iter().map(|c| c.avatar_url.clone()));
        urls.push(self.category.as_ref().and_then(|c| c.art_url.clone()));
        urls.push(self.emote.as_ref().map(|e| e.image_url.clone()));
        urls
    }
}

// ── Fetching the images ────────────────────────────────────────────────────

/// Fetches every image at once under one shared deadline; each try is capped
/// at `rules.idle` and an image gets one retry. A missing URL, a failure or a
/// late answer is `None` (drawn as a plain shape).
pub(crate) async fn fetch_images<F, Fut>(
    urls: Vec<Option<String>>,
    rules: FetchRules,
    fetch_one: F,
) -> Vec<Option<Vec<u8>>>
where
    F: Fn(String) -> Fut,
    Fut: Future<Output = Result<Vec<u8>, String>>,
{
    let deadline = tokio::time::Instant::now() + rules.deadline;
    let fetch_one = &fetch_one;
    let jobs = urls.into_iter().map(|url| async move {
        let url = url?;
        for _ in 0..2 {
            let now = tokio::time::Instant::now();
            if now >= deadline {
                break;
            }
            let until = deadline.min(now + rules.idle);
            match tokio::time::timeout_at(until, fetch_one(url.clone())).await {
                Ok(Ok(bytes)) => return Some(bytes),
                Ok(Err(e)) => debug!("[RecapShare] an image did not load: {e}"),
                Err(_) => debug!("[RecapShare] an image took too long"),
            }
        }
        None
    });
    futures::future::join_all(jobs).await
}

/// One image over https, refused past `MAX_SOURCE_BYTES` while it streams.
async fn fetch_image(url: String) -> Result<Vec<u8>, String> {
    if !url.starts_with("https://") {
        return Err("not https".into());
    }
    let mut resp = crate::services::http::client_no_redirect()
        .get(&url)
        .send()
        .await
        .map_err(|e| e.to_string())?;
    if !resp.status().is_success() {
        return Err(format!("status {}", resp.status()));
    }
    let mut body = Vec::new();
    while let Some(chunk) = resp.chunk().await.map_err(|e| e.to_string())? {
        if body.len() + chunk.len() > MAX_SOURCE_BYTES {
            return Err("too large".into());
        }
        body.extend_from_slice(&chunk);
    }
    Ok(body)
}

/// Decodes a picture with limits on its size and on the memory it may take.
pub(crate) fn decode_limited(bytes: &[u8]) -> Option<DynamicImage> {
    let mut reader = image::ImageReader::new(Cursor::new(bytes))
        .with_guessed_format()
        .ok()?;
    let mut limits = image::Limits::default();
    limits.max_image_width = Some(MAX_SIDE);
    limits.max_image_height = Some(MAX_SIDE);
    limits.max_alloc = Some(MAX_DECODE_BYTES);
    reader.limits(limits);
    match reader.decode() {
        Ok(img) => Some(img),
        Err(e) => {
            debug!("[RecapShare] an image did not decode: {e}");
            None
        }
    }
}

/// The decoded images, cut to the size each is drawn at.
#[derive(Default)]
pub(crate) struct Images {
    avatar: Option<RgbaImage>,
    channels: Vec<Option<RgbaImage>>,
    art: Option<RgbaImage>,
    emote: Option<RgbaImage>,
}

const AVATAR: u32 = 136;
const ROW_AVATAR: u32 = 64;
const ART_W: u32 = 96;
const ART_H: u32 = 128;
const EMOTE: u32 = 96;

impl Images {
    /// `fetched` is in `ShareCardModel::image_urls` order.
    pub(crate) fn decode(model: &ShareCardModel, fetched: Vec<Option<Vec<u8>>>) -> Images {
        let mut fetched = fetched.into_iter();
        let mut next = || fetched.next().flatten().and_then(|b| decode_limited(&b));
        let avatar = next().map(|i| fill(&i, AVATAR, AVATAR));
        let channels = model
            .channels
            .iter()
            .map(|_| next().map(|i| fill(&i, ROW_AVATAR, ROW_AVATAR)))
            .collect();
        let art = next().map(|i| fill(&i, ART_W, ART_H));
        let emote = next().map(|i| i.resize(EMOTE, EMOTE, FilterType::Lanczos3).to_rgba8());
        Images {
            avatar,
            channels,
            art,
            emote,
        }
    }
}

fn fill(img: &DynamicImage, w: u32, h: u32) -> RgbaImage {
    img.resize_to_fill(w, h, FilterType::Lanczos3).to_rgba8()
}

// ── Fonts ──────────────────────────────────────────────────────────────────

/// The renderer's font database: the built-in Inter, plus the system's fonts
/// for other scripts when `system` is true.
pub(crate) fn renderer_db(system: bool) -> fontdb::Database {
    let mut db = fontdb::Database::new();
    db.load_font_data(INTER_TTF.to_vec());
    if system {
        load_platform_fonts(&mut db);
    }
    db
}

#[cfg(desktop)]
fn load_platform_fonts(db: &mut fontdb::Database) {
    db.load_system_fonts();
}

#[cfg(target_os = "android")]
fn load_platform_fonts(db: &mut fontdb::Database) {
    db.load_fonts_dir("/system/fonts");
}

#[cfg(target_os = "ios")]
fn load_platform_fonts(_db: &mut fontdb::Database) {}

// ── Drawing ────────────────────────────────────────────────────────────────

#[derive(Clone, Copy, Debug)]
struct Style {
    size: f32,
    weight: u16,
    color: [u8; 4],
}

const TEXT: [u8; 4] = [235, 240, 242, 255];
const ACCENT: [u8; 4] = [151, 177, 185, 255];
const MUTED: [u8; 4] = [151, 177, 185, 191];
const BG_TOP: [u8; 3] = [12, 12, 13];
const BG_BOTTOM: [u8; 3] = [20, 24, 26];

const HEADER: Style = Style {
    size: 36.0,
    weight: 600,
    color: ACCENT,
};
const BRAND: Style = Style {
    size: 30.0,
    weight: 600,
    color: MUTED,
};
const NAME: Style = Style {
    size: 60.0,
    weight: 700,
    color: TEXT,
};
const LOGIN: Style = Style {
    size: 34.0,
    weight: 500,
    color: MUTED,
};
const HOURS_SIZES: [f32; 3] = [220.0, 184.0, 152.0];
const HOURS_LABEL: Style = Style {
    size: 52.0,
    weight: 500,
    color: ACCENT,
};
const STAT_VALUE: Style = Style {
    size: 64.0,
    weight: 800,
    color: TEXT,
};
const STAT_LABEL: Style = Style {
    size: 30.0,
    weight: 500,
    color: MUTED,
};
const PANEL_TITLE: Style = Style {
    size: 34.0,
    weight: 600,
    color: ACCENT,
};
const ROW_NAME: Style = Style {
    size: 42.0,
    weight: 600,
    color: TEXT,
};
const SMALL_TITLE: Style = Style {
    size: 30.0,
    weight: 600,
    color: MUTED,
};
const BIG_NAME: Style = Style {
    size: 44.0,
    weight: 700,
    color: TEXT,
};
const COUNT: Style = Style {
    size: 30.0,
    weight: 500,
    color: MUTED,
};
const FOOTER: Style = Style {
    size: 30.0,
    weight: 500,
    color: MUTED,
};

/// The left and right edges every line stays inside.
const LEFT: i32 = 72;
const RIGHT: i32 = 1008;
const PANEL_X: i32 = 48;
const PANEL_W: u32 = 984;
const PANEL_INNER_LEFT: i32 = 88;
const PANEL_INNER_RIGHT: i32 = 992;

/// How a line came out: its width, how many lines it took, and how many of
/// its glyphs no font could draw.
#[derive(Clone, Copy, Debug, PartialEq)]
struct Measure {
    width: f32,
    runs: usize,
    missing: usize,
}

struct Canvas {
    img: RgbaImage,
    fs: FontSystem,
    cache: SwashCache,
}

impl Canvas {
    fn new(db: fontdb::Database) -> Canvas {
        Canvas {
            img: RgbaImage::new(WIDTH, HEIGHT),
            fs: FontSystem::new_with_locale_and_db("en-US".into(), db),
            cache: SwashCache::new(),
        }
    }

    /// One line, never wrapped.
    fn layout(&mut self, text: &str, style: Style) -> Buffer {
        let mut buf = Buffer::new(&mut self.fs, Metrics::new(style.size, style.size * LINE));
        buf.set_wrap(Wrap::None);
        buf.set_size(None, Some(style.size * 2.0));
        let attrs = Attrs::new()
            .family(Family::Name(FAMILY))
            .weight(Weight(style.weight));
        buf.set_text(text, &attrs, Shaping::Advanced, None);
        buf.shape_until_scroll(&mut self.fs, false);
        buf
    }

    fn measure(&mut self, text: &str, style: Style) -> Measure {
        let buf = self.layout(text, style);
        let mut m = Measure {
            width: 0.0,
            runs: 0,
            missing: 0,
        };
        for run in buf.layout_runs() {
            m.runs += 1;
            m.width = m.width.max(run.line_w);
            m.missing += run.glyphs.iter().filter(|g| g.glyph_id == 0).count();
        }
        m
    }

    /// The text as it fits `max` wide: whole, or cut at the end with an
    /// ellipsis (Inter has U+2026).
    fn fit(&mut self, text: &str, style: Style, max: f32) -> String {
        if self.measure(text, style).width <= max {
            return text.to_string();
        }
        let chars: Vec<char> = text.chars().collect();
        // `lo` chars fit (an ellipsis alone always does), `hi` do not.
        let (mut lo, mut hi) = (0usize, chars.len());
        while hi - lo > 1 {
            let mid = (lo + hi) / 2;
            if self.measure(&clipped(&chars, mid), style).width <= max {
                lo = mid;
            } else {
                hi = mid;
            }
        }
        clipped(&chars, lo)
    }

    /// The display name, or the login when a font has no glyph for part of it.
    fn shown_name(&mut self, name: &str, login: &str, style: Style) -> String {
        let name = name.trim();
        if name.is_empty() || (self.measure(name, style).missing > 0 && !login.is_empty()) {
            login.to_string()
        } else {
            name.to_string()
        }
    }

    /// Draws one line with its top left at (x, y); gives its width.
    fn text(&mut self, text: &str, style: Style, x: i32, y: i32) -> f32 {
        let mut buf = self.layout(text, style);
        let width = buf.layout_runs().map(|r| r.line_w).fold(0.0, f32::max);
        let Canvas { img, fs, cache } = self;
        let [r, g, b, a] = style.color;
        buf.draw(fs, cache, Color::rgba(r, g, b, a), |gx, gy, w, h, c| {
            let alpha = c.a() as f32 / 255.0;
            if alpha <= 0.0 {
                return;
            }
            for dy in 0..h as i32 {
                for dx in 0..w as i32 {
                    blend(img, x + gx + dx, y + gy + dy, [c.r(), c.g(), c.b()], alpha);
                }
            }
        });
        width
    }

    /// Draws one line ending at `right`.
    fn text_right(&mut self, text: &str, style: Style, right: i32, y: i32) {
        let width = self.measure(text, style).width;
        self.text(text, style, right - width.ceil() as i32, y);
    }
}

fn clipped(chars: &[char], n: usize) -> String {
    let head: String = chars[..n].iter().collect();
    format!("{}\u{2026}", head.trim_end())
}

/// Alpha-over one pixel.
fn blend(img: &mut RgbaImage, x: i32, y: i32, rgb: [u8; 3], alpha: f32) {
    if x < 0 || y < 0 || x >= img.width() as i32 || y >= img.height() as i32 {
        return;
    }
    let alpha = alpha.clamp(0.0, 1.0);
    let p = img.get_pixel_mut(x as u32, y as u32);
    for i in 0..3 {
        p.0[i] = (rgb[i] as f32 * alpha + p.0[i] as f32 * (1.0 - alpha)).round() as u8;
    }
    p.0[3] = 255;
}

fn mix(a: [u8; 3], b: [u8; 3], t: f32) -> [u8; 3] {
    let t = t.clamp(0.0, 1.0);
    [0, 1, 2].map(|i| (a[i] as f32 + (b[i] as f32 - a[i] as f32) * t).round() as u8)
}

fn rgb(c: [u8; 4]) -> [u8; 3] {
    [c[0], c[1], c[2]]
}

/// How much of the pixel at (px, py), measured from a rounded rectangle's top
/// left, lies inside it (soft one-pixel edge).
fn round_coverage(px: f32, py: f32, w: f32, h: f32, r: f32) -> f32 {
    let qx = (px - w / 2.0).abs() - (w / 2.0 - r);
    let qy = (py - h / 2.0).abs() - (h / 2.0 - r);
    let outside = (qx.max(0.0).powi(2) + qy.max(0.0).powi(2)).sqrt();
    let inside = qx.max(qy).min(0.0);
    (0.5 - (outside + inside - r)).clamp(0.0, 1.0)
}

#[allow(clippy::too_many_arguments)]
fn fill_round(
    img: &mut RgbaImage,
    x: i32,
    y: i32,
    w: u32,
    h: u32,
    r: f32,
    color: [u8; 3],
    alpha: f32,
) {
    for dy in 0..h {
        for dx in 0..w {
            let cover = round_coverage(dx as f32 + 0.5, dy as f32 + 0.5, w as f32, h as f32, r);
            if cover > 0.0 {
                blend(img, x + dx as i32, y + dy as i32, color, alpha * cover);
            }
        }
    }
}

/// Draws `src` with rounded corners (a circle when `r` is half its side).
fn blit_round(img: &mut RgbaImage, src: &RgbaImage, x: i32, y: i32, r: f32) {
    let (w, h) = (src.width() as f32, src.height() as f32);
    for (dx, dy, p) in src.enumerate_pixels() {
        let cover = round_coverage(dx as f32 + 0.5, dy as f32 + 0.5, w, h, r);
        let alpha = cover * p.0[3] as f32 / 255.0;
        if alpha > 0.0 {
            blend(
                img,
                x + dx as i32,
                y + dy as i32,
                [p.0[0], p.0[1], p.0[2]],
                alpha,
            );
        }
    }
}

/// The page: dark, a little lighter at the bottom, a soft accent glow top right.
fn background(img: &mut RgbaImage) {
    for (x, y, p) in img.enumerate_pixels_mut() {
        let t = y as f32 / (HEIGHT - 1) as f32;
        let base = mix(BG_TOP, BG_BOTTOM, t);
        let (dx, dy) = (x as f32 - 900.0, y as f32 - 120.0);
        let glow = (1.0 - (dx * dx + dy * dy).sqrt() / 900.0).max(0.0).powi(2) * 0.22;
        let c = mix(base, rgb(ACCENT), glow);
        *p = Rgba([c[0], c[1], c[2], 255]);
    }
}

fn words(n: i64, one: &str, many: &str) -> String {
    (if n == 1 { one } else { many }).to_string()
}

/// The whole picture.
pub(crate) fn draw_card(
    model: &ShareCardModel,
    images: &Images,
    db: fontdb::Database,
) -> RgbaImage {
    let mut c = Canvas::new(db);
    background(&mut c.img);

    // Header.
    c.text(&format!("Twitch Recap {}", model.year), HEADER, LEFT, 88);
    c.text_right("StreamNook", BRAND, RIGHT, 94);

    // Who.
    match &images.avatar {
        Some(avatar) => blit_round(&mut c.img, avatar, LEFT, 168, AVATAR as f32 / 2.0),
        None => fill_round(
            &mut c.img,
            LEFT,
            168,
            AVATAR,
            AVATAR,
            AVATAR as f32 / 2.0,
            rgb(ACCENT),
            0.25,
        ),
    }
    let name_x = LEFT + AVATAR as i32 + 32;
    let slot = (RIGHT - name_x) as f32;
    let shown = c.shown_name(&model.name, &model.login, NAME);
    let login_line = !model.login.is_empty() && !shown.eq_ignore_ascii_case(&model.login);
    let name = c.fit(&shown, NAME, slot);
    c.text(&name, NAME, name_x, if login_line { 178 } else { 200 });
    if login_line {
        let login = c.fit(&format!("@{}", model.login), LOGIN, slot);
        c.text(&login, LOGIN, name_x, 254);
    }

    // Hours, as big as fits.
    let hours = tile_number(model.hours.max(0) as u64);
    let room = (WIDTH as i32 - 2 * 66) as f32;
    let size = HOURS_SIZES
        .iter()
        .copied()
        .find(|&size| {
            c.measure(
                &hours,
                Style {
                    size,
                    weight: 800,
                    color: TEXT,
                },
            )
            .width
                <= room
        })
        .unwrap_or(HOURS_SIZES[HOURS_SIZES.len() - 1]);
    let big = Style {
        size,
        weight: 800,
        color: TEXT,
    };
    let hours = c.fit(&hours, big, room);
    c.text(&hours, big, 66, 356);
    c.text(
        &format!("{} watched", words(model.hours, "hour", "hours")),
        HOURS_LABEL,
        LEFT,
        620,
    );

    // Days and messages.
    let mut stats = Vec::new();
    if model.days > 0 {
        stats.push((
            tile_number(model.days as u64),
            format!("{} watched", words(model.days, "day", "days")),
        ));
    }
    if model.messages > 0 {
        stats.push((
            tile_number(model.messages as u64),
            format!("{} sent", words(model.messages, "message", "messages")),
        ));
    }
    for (i, (value, label)) in stats.iter().enumerate() {
        let x = LEFT + i as i32 * 420;
        let value = c.fit(value, STAT_VALUE, 380.0);
        c.text(&value, STAT_VALUE, x, 720);
        let label = c.fit(label, STAT_LABEL, 380.0);
        c.text(&label, STAT_LABEL, x, 800);
    }

    // Top channels.
    let mut y = 884;
    if !model.channels.is_empty() {
        let height = 92 + model.channels.len() as u32 * 84 + 8;
        fill_round(
            &mut c.img,
            PANEL_X,
            y,
            PANEL_W,
            height,
            28.0,
            rgb(ACCENT),
            0.08,
        );
        c.text("Top channels", PANEL_TITLE, PANEL_INNER_LEFT, y + 30);
        for (i, channel) in model.channels.iter().enumerate() {
            let row = y + 92 + i as i32 * 84;
            match images.channels.get(i).and_then(Option::as_ref) {
                Some(avatar) => blit_round(
                    &mut c.img,
                    avatar,
                    PANEL_INNER_LEFT,
                    row,
                    ROW_AVATAR as f32 / 2.0,
                ),
                None => fill_round(
                    &mut c.img,
                    PANEL_INNER_LEFT,
                    row,
                    ROW_AVATAR,
                    ROW_AVATAR,
                    ROW_AVATAR as f32 / 2.0,
                    rgb(ACCENT),
                    0.25,
                ),
            }
            let x = PANEL_INNER_LEFT + ROW_AVATAR as i32 + 28;
            let shown = c.shown_name(&channel.name, &channel.login, ROW_NAME);
            let name = c.fit(&shown, ROW_NAME, (PANEL_INNER_RIGHT - x) as f32);
            c.text(&name, ROW_NAME, x, row + 7);
        }
        y += height as i32 + 32;
    }

    // Top category and top emote.
    if model.category.is_some() || model.emote.is_some() {
        let both = model.category.is_some() && model.emote.is_some();
        let height = 40
            + if model.category.is_some() { ART_H } else { 0 }
            + if both { 32 } else { 0 }
            + if model.emote.is_some() { EMOTE } else { 0 }
            + 40;
        fill_round(
            &mut c.img,
            PANEL_X,
            y,
            PANEL_W,
            height,
            28.0,
            rgb(ACCENT),
            0.08,
        );
        let mut row = y + 40;
        let x = PANEL_INNER_LEFT + ART_W as i32 + 24;
        if let Some(category) = &model.category {
            match &images.art {
                Some(art) => blit_round(&mut c.img, art, PANEL_INNER_LEFT, row, 12.0),
                None => fill_round(
                    &mut c.img,
                    PANEL_INNER_LEFT,
                    row,
                    ART_W,
                    ART_H,
                    12.0,
                    rgb(ACCENT),
                    0.2,
                ),
            }
            c.text("Top category", SMALL_TITLE, x, row + 24);
            let name = c.fit(&category.name, BIG_NAME, (PANEL_INNER_RIGHT - x) as f32);
            c.text(&name, BIG_NAME, x, row + 62);
            row += ART_H as i32 + 32;
        }
        if let Some(emote) = &model.emote {
            match &images.emote {
                Some(img) => {
                    let ox = (EMOTE - img.width()) as i32 / 2;
                    let oy = (EMOTE - img.height()) as i32 / 2;
                    blit_round(&mut c.img, img, PANEL_INNER_LEFT + ox, row + oy, 16.0);
                }
                None => fill_round(
                    &mut c.img,
                    PANEL_INNER_LEFT,
                    row,
                    EMOTE,
                    EMOTE,
                    16.0,
                    rgb(ACCENT),
                    0.2,
                ),
            }
            c.text("Top emote", SMALL_TITLE, x, row + 4);
            let count_w = c.measure(&emote.count_text, COUNT).width.ceil() as i32;
            c.text_right(&emote.count_text, COUNT, PANEL_INNER_RIGHT, row + 52);
            let code = c.fit(
                &emote.code,
                BIG_NAME,
                (PANEL_INNER_RIGHT - x - count_w - 24).max(0) as f32,
            );
            c.text(&code, BIG_NAME, x, row + 40);
        }
    }

    c.text("twitch.tv/annual-recap", FOOTER, LEFT, 1836);
    c.img
}

/// Draws the picture as a PNG: images fetched under the shared deadline, then
/// decoded, drawn and encoded on a blocking thread with the system's fonts.
pub(crate) async fn render(model: ShareCardModel) -> Result<Drawn, String> {
    let urls = model.image_urls();
    let asked = urls.iter().filter(|u| u.is_some()).count();
    let fetched = fetch_images(urls, STANDARD, fetch_image).await;
    let whole = fetched.iter().filter(|f| f.is_some()).count() == asked;
    tauri::async_runtime::spawn_blocking(move || {
        let images = Images::decode(&model, fetched);
        let png = encode_png(&draw_card(&model, &images, renderer_db(true)))?;
        Ok(Drawn { model, png, whole })
    })
    .await
    .map_err(|e| format!("the share picture stopped drawing: {e}"))?
}

pub(crate) fn encode_png(img: &RgbaImage) -> Result<Vec<u8>, String> {
    let mut out = Cursor::new(Vec::new());
    img.write_to(&mut out, ImageFormat::Png)
        .map_err(|e| e.to_string())?;
    Ok(out.into_inner())
}

// ── The kept picture ───────────────────────────────────────────────────────

/// One drawn picture: the PNG the share card previews and every share of ours
/// sends (a saved file, the share sheet; the clipboard gets its pixels).
#[derive(Debug)]
pub(crate) struct Drawn {
    /// The facts it was drawn from: a story with other facts draws again.
    pub model: ShareCardModel,
    pub png: Vec<u8>,
    /// Every image it asked for came in (one that did not is a plain shape).
    pub whole: bool,
}

impl Drawn {
    /// The PNG as a `data:` URL, for a preview with no file to serve.
    pub(crate) fn data_url(&self) -> String {
        format!(
            "data:image/png;base64,{}",
            base64::engine::general_purpose::STANDARD.encode(&self.png)
        )
    }
}

/// Who asks for the picture.
#[derive(Clone, Copy, Debug, PartialEq)]
pub(crate) enum Purpose {
    /// The share card's preview: a picture missing an image is drawn again.
    Preview,
    /// A share: sends the picture the card shows, whole or not.
    Share,
}

/// (account id, year).
pub(crate) type DrawKey = (String, i32);

/// The latest picture per (account, year), for the app's run.
pub(crate) struct Kept {
    drawn: Arc<Mutex<HashMap<DrawKey, Arc<Drawn>>>>,
    /// One drawing at a time per key; a second ask joins it.
    flights: SingleFlight<DrawKey, Result<Arc<Drawn>, String>>,
}

impl Kept {
    pub(crate) fn new() -> Self {
        Kept {
            drawn: Arc::new(Mutex::new(HashMap::new())),
            flights: SingleFlight::new(),
        }
    }

    fn reusable(&self, key: &DrawKey, model: &ShareCardModel, purpose: Purpose) -> Option<Arc<Drawn>> {
        let drawn = self.drawn.lock().unwrap_or_else(|e| e.into_inner());
        let kept = drawn.get(key)?;
        (kept.model == *model && (kept.whole || purpose == Purpose::Share)).then(|| kept.clone())
    }

    /// The picture of `model` for `key`: the kept one when it still fits,
    /// else one drawing by `draw` (a second ask joins it), kept for the next.
    /// A drawing that fails is not kept.
    pub(crate) async fn get<F, Fut>(
        &self,
        key: DrawKey,
        model: ShareCardModel,
        purpose: Purpose,
        draw: F,
    ) -> Result<Arc<Drawn>, String>
    where
        F: FnOnce(ShareCardModel) -> Fut,
        Fut: Future<Output = Result<Drawn, String>> + Send + 'static,
    {
        if let Some(kept) = self.reusable(&key, &model, purpose) {
            return Ok(kept);
        }
        let drawn = self.drawn.clone();
        let at = key.clone();
        self.flights
            .run(
                key,
                move || {
                    let fut = draw(model);
                    async move {
                        let made = Arc::new(fut.await?);
                        drawn
                            .lock()
                            .unwrap_or_else(|e| e.into_inner())
                            .insert(at, made.clone());
                        Ok(made)
                    }
                },
                Err("the share picture stopped drawing".to_string()),
            )
            .await
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::time::Instant;

    fn inter_only() -> Canvas {
        Canvas::new(renderer_db(false))
    }

    #[test]
    fn inter_is_found_by_its_family_name_at_both_weights() {
        let db = renderer_db(false);
        for weight in [400u16, 700] {
            let id = db
                .query(&fontdb::Query {
                    families: &[fontdb::Family::Name(FAMILY)],
                    weight: fontdb::Weight(weight),
                    ..Default::default()
                })
                .unwrap_or_else(|| panic!("no {FAMILY} at {weight}"));
            let face = db.face(id).unwrap();
            assert!(face.families.iter().any(|(name, _)| name == FAMILY));
        }
    }

    fn ink(c: &mut Canvas, weight: u16) -> u64 {
        c.img = RgbaImage::new(WIDTH, 300);
        c.text(
            "Hours watched",
            Style {
                size: 80.0,
                weight,
                color: [255, 255, 255, 255],
            },
            0,
            0,
        );
        c.img.pixels().map(|p| p.0[0] as u64).sum()
    }

    #[test]
    fn bold_draws_bolder_than_regular() {
        let mut c = inter_only();
        let regular = ink(&mut c, 400);
        let bold = ink(&mut c, 700);
        assert!(
            bold as f64 > regular as f64 * 1.2,
            "700 inks {bold}, 400 inks {regular}"
        );
    }

    /// S5: a long name must stay on one line inside its slot.
    #[test]
    fn a_sixty_char_name_in_a_600_px_slot_is_one_line_inside_it() {
        let mut c = inter_only();
        let name = "A_Very_Long_Display_Name_That_Truncates_Somewhere_Past_Sixty";
        assert_eq!(name.chars().count(), 60);
        let fitted = c.fit(name, NAME, 600.0);
        assert!(fitted.ends_with('\u{2026}'), "{fitted}");
        let m = c.measure(&fitted, NAME);
        assert_eq!(m.runs, 1);
        assert!(m.width <= 600.0, "{}", m.width);
        assert_eq!(m.missing, 0, "Inter has the ellipsis");
    }

    #[test]
    fn a_short_name_is_left_whole() {
        let mut c = inter_only();
        assert_eq!(c.fit("xQc", NAME, 600.0), "xQc");
    }

    #[test]
    fn a_name_no_font_can_draw_shows_the_login() {
        let mut c = inter_only();
        assert_eq!(
            c.shown_name("한국어", "korean_viewer", NAME),
            "korean_viewer"
        );
        assert_eq!(c.shown_name("Zoë déjà vu", "zoe", NAME), "Zoë déjà vu");
        assert_eq!(c.shown_name("  ", "zoe", NAME), "zoe");
    }

    #[tokio::test]
    async fn images_that_never_answer_end_at_the_shared_deadline() {
        let rules = FetchRules {
            deadline: Duration::from_millis(80),
            idle: Duration::from_millis(30),
        };
        let calls = AtomicUsize::new(0);
        let started = Instant::now();
        let got = fetch_images(
            vec![Some("https://a".into()), Some("https://b".into()), None],
            rules,
            |_url| {
                calls.fetch_add(1, Ordering::SeqCst);
                std::future::pending::<Result<Vec<u8>, String>>()
            },
        )
        .await;
        assert_eq!(got, vec![None, None, None]);
        assert!(
            started.elapsed() < Duration::from_millis(1000),
            "{:?}",
            started.elapsed()
        );
        assert_eq!(
            calls.load(Ordering::SeqCst),
            4,
            "two tries for each of the two URLs"
        );
    }

    #[tokio::test]
    async fn a_failed_image_is_tried_once_more() {
        let calls = AtomicUsize::new(0);
        let got = fetch_images(vec![Some("https://a".into())], STANDARD, |_url| {
            let n = calls.fetch_add(1, Ordering::SeqCst);
            async move {
                if n == 0 {
                    Err("reset".to_string())
                } else {
                    Ok(vec![1, 2, 3])
                }
            }
        })
        .await;
        assert_eq!(got, vec![Some(vec![1, 2, 3])]);
        assert_eq!(calls.load(Ordering::SeqCst), 2);
    }

    #[test]
    fn an_image_past_the_size_limit_is_not_decoded() {
        let big = RgbaImage::new(MAX_SIDE + 1, 1);
        let png = encode_png(&big).unwrap();
        assert!(decode_limited(&png).is_none());
        let small = encode_png(&RgbaImage::new(4, 4)).unwrap();
        assert!(decode_limited(&small).is_some());
        assert!(decode_limited(b"not an image").is_none());
    }

    fn model() -> ShareCardModel {
        ShareCardModel {
            year: 2026,
            name: "A_Very_Long_Display_Name_That_Truncates_Somewhere_Past_Sixty".into(),
            login: "viewer".into(),
            avatar_url: Some("https://static-cdn.jtvnw.net/u.png".into()),
            hours: 1551,
            days: 240,
            messages: 4521,
            channels: (0..5)
                .map(|i| ShareChannel {
                    name: format!("Channel number {i} with a long name that will not fit"),
                    login: format!("channel{i}"),
                    avatar_url: None,
                })
                .collect(),
            category: Some(ShareCategory {
                name: "Just Chatting".into(),
                art_url: None,
            }),
            emote: Some(ShareEmote {
                code: "Kappa".into(),
                count_text: "used 1,234 times".into(),
                image_url: "https://static-cdn.jtvnw.net/emoticons/v2/25/default/dark/3.0".into(),
            }),
        }
    }

    #[test]
    fn the_picture_is_a_1080_by_1920_png_with_everything_inside_its_margins() {
        let model = model();
        let red = encode_png(&RgbaImage::from_pixel(200, 200, Rgba([230, 20, 20, 255]))).unwrap();
        let mut fetched = vec![None; model.image_urls().len()];
        fetched[0] = Some(red);
        let images = Images::decode(&model, fetched);
        let img = draw_card(&model, &images, renderer_db(false));
        assert_eq!((img.width(), img.height()), (WIDTH, HEIGHT));

        let center = img.get_pixel(LEFT as u32 + AVATAR / 2, 168 + AVATAR / 2).0;
        assert!(
            center[0] > 200 && center[1] < 60,
            "the avatar is drawn: {center:?}"
        );

        let bright = |x0: u32, x1: u32, y0: u32, y1: u32| {
            let mut n = 0;
            for y in y0..y1 {
                for x in x0..x1 {
                    let p = img.get_pixel(x, y).0;
                    if p[0] > 180 && p[1] > 180 && p[2] > 180 {
                        n += 1;
                    }
                }
            }
            n
        };
        assert!(
            bright(240, RIGHT as u32, 178, 260) > 500,
            "the name is drawn"
        );
        assert_eq!(
            bright(1040, WIDTH, 0, HEIGHT),
            0,
            "nothing is drawn past the right margin"
        );

        let png = encode_png(&img).unwrap();
        assert!(png.starts_with(b"\x89PNG\r\n\x1a\n"));
        let back = decode_limited(&png).unwrap();
        assert_eq!((back.width(), back.height()), (WIDTH, HEIGHT));
    }

    #[test]
    fn the_model_comes_from_the_kept_story() {
        use crate::services::twitch_recap_story::{
            RecapCategory, RecapChannel, RecapEmote, RecapShare, RecapStory,
        };
        let channel = |i: usize| RecapChannel {
            login: format!("c{i}"),
            name: format!("C{i}"),
            avatar_url: None,
            line: None,
        };
        let cached = CachedStory {
            fetched_ms: 0,
            hours: 10,
            days: 2,
            messages: 3,
            story: RecapStory {
                year: 2025,
                years: vec![],
                name: "Viewer".into(),
                login: "viewer".into(),
                avatar_url: None,
                cards: vec![
                    RecapCard::Channels {
                        title: String::new(),
                        channels: (0..7).map(channel).collect(),
                    },
                    RecapCard::Categories {
                        title: String::new(),
                        categories: vec![RecapCategory {
                            name: "Chess".into(),
                            art_url: None,
                            top_line: None,
                        }],
                    },
                    RecapCard::Chat {
                        title: String::new(),
                        messages_text: String::new(),
                        emotes: vec![RecapEmote {
                            id: "25".into(),
                            text: "Kappa".into(),
                            image_url: "https://e".into(),
                            count_text: "used once".into(),
                        }],
                    },
                ],
                share: RecapShare {
                    twitch_images: vec![],
                    link: String::new(),
                    emote: crate::services::twitch_recap_story::EmoteState::None,
                },
            },
        };
        let model = ShareCardModel::from_cached(&cached);
        assert_eq!(model.channels.len(), 5);
        assert_eq!(model.category.as_ref().unwrap().name, "Chess");
        assert_eq!(model.emote.as_ref().unwrap().code, "Kappa");
        assert_eq!((model.hours, model.days, model.messages), (10, 2, 3));
        assert_eq!(model.image_urls().len(), 1 + 5 + 2);
    }

    // ── The kept picture ──────────────────────────────────────────────────

    use base64::Engine as _;

    type Drawing = std::pin::Pin<Box<dyn Future<Output = Result<Drawn, String>> + Send>>;

    /// A drawing that counts itself and makes a small real PNG.
    fn counting(draws: &Arc<AtomicUsize>, whole: bool) -> impl FnOnce(ShareCardModel) -> Drawing {
        let draws = draws.clone();
        move |model| {
            let n = draws.fetch_add(1, Ordering::SeqCst) as u8;
            let drawing: Drawing = Box::pin(async move {
                let mut img = RgbaImage::new(9, 16);
                img.put_pixel(0, 0, Rgba([n, 0, 0, 255]));
                Ok(Drawn {
                    model,
                    png: encode_png(&img)?,
                    whole,
                })
            });
            drawing
        }
    }

    fn key() -> DrawKey {
        ("123".to_string(), 2026)
    }

    #[tokio::test]
    async fn the_picture_is_drawn_once_and_the_preview_and_the_share_get_the_same_png() {
        let kept = Kept::new();
        let draws = Arc::new(AtomicUsize::new(0));
        let preview = kept
            .get(key(), model(), Purpose::Preview, counting(&draws, true))
            .await
            .unwrap();
        let share = kept
            .get(key(), model(), Purpose::Share, counting(&draws, true))
            .await
            .unwrap();
        let again = kept
            .get(key(), model(), Purpose::Preview, counting(&draws, true))
            .await
            .unwrap();
        assert_eq!(draws.load(Ordering::SeqCst), 1);
        assert!(Arc::ptr_eq(&preview, &share) && Arc::ptr_eq(&preview, &again));
        // The preview is the PNG itself, not a picture of it.
        let b64 = preview.data_url().strip_prefix("data:image/png;base64,").unwrap().to_string();
        assert_eq!(base64::engine::general_purpose::STANDARD.decode(b64).unwrap(), share.png);
    }
    // Catches: a share that draws its own picture again, so the file differs from the preview.

    #[tokio::test]
    async fn a_share_before_any_preview_draws_once_and_the_preview_reuses_it() {
        let kept = Kept::new();
        let draws = Arc::new(AtomicUsize::new(0));
        let share = kept
            .get(key(), model(), Purpose::Share, counting(&draws, true))
            .await
            .unwrap();
        let preview = kept
            .get(key(), model(), Purpose::Preview, counting(&draws, true))
            .await
            .unwrap();
        assert_eq!(draws.load(Ordering::SeqCst), 1);
        assert_eq!(preview.png, share.png);
    }

    #[tokio::test]
    async fn a_story_with_other_facts_or_another_year_or_account_draws_again() {
        let kept = Kept::new();
        let draws = Arc::new(AtomicUsize::new(0));
        let first = kept
            .get(key(), model(), Purpose::Preview, counting(&draws, true))
            .await
            .unwrap();
        let mut more = model();
        more.hours += 1;
        let changed = kept
            .get(key(), more.clone(), Purpose::Share, counting(&draws, true))
            .await
            .unwrap();
        assert_eq!(draws.load(Ordering::SeqCst), 2);
        assert_ne!(first.png, changed.png);
        assert_eq!(changed.model, more);
        kept.get(("123".into(), 2025), more.clone(), Purpose::Share, counting(&draws, true))
            .await
            .unwrap();
        kept.get(("456".into(), 2026), more, Purpose::Share, counting(&draws, true))
            .await
            .unwrap();
        assert_eq!(draws.load(Ordering::SeqCst), 4);
    }

    #[tokio::test]
    async fn a_picture_missing_an_image_is_shared_as_shown_but_drawn_again_for_the_next_preview() {
        let kept = Kept::new();
        let draws = Arc::new(AtomicUsize::new(0));
        let shown = kept
            .get(key(), model(), Purpose::Preview, counting(&draws, false))
            .await
            .unwrap();
        let shared = kept
            .get(key(), model(), Purpose::Share, counting(&draws, true))
            .await
            .unwrap();
        assert!(Arc::ptr_eq(&shown, &shared), "the share sends the picture on screen");
        assert_eq!(draws.load(Ordering::SeqCst), 1);
        let redrawn = kept
            .get(key(), model(), Purpose::Preview, counting(&draws, true))
            .await
            .unwrap();
        assert_eq!(draws.load(Ordering::SeqCst), 2);
        assert!(redrawn.whole);
        let shared = kept
            .get(key(), model(), Purpose::Share, counting(&draws, true))
            .await
            .unwrap();
        assert!(Arc::ptr_eq(&redrawn, &shared));
    }

    #[tokio::test]
    async fn a_failed_drawing_is_not_kept() {
        let kept = Kept::new();
        let failed = kept
            .get(key(), model(), Purpose::Preview, |_| async { Err::<Drawn, _>("no".to_string()) })
            .await;
        assert_eq!(failed.unwrap_err(), "no");
        let draws = Arc::new(AtomicUsize::new(0));
        kept.get(key(), model(), Purpose::Share, counting(&draws, true))
            .await
            .unwrap();
        assert_eq!(draws.load(Ordering::SeqCst), 1);
    }

    #[tokio::test]
    async fn two_asks_at_once_share_one_drawing() {
        let kept = Kept::new();
        let draws = Arc::new(AtomicUsize::new(0));
        let (a, b) = tokio::join!(
            kept.get(key(), model(), Purpose::Preview, counting(&draws, true)),
            kept.get(key(), model(), Purpose::Share, counting(&draws, true)),
        );
        assert_eq!(draws.load(Ordering::SeqCst), 1);
        assert_eq!(a.unwrap().png, b.unwrap().png);
    }
}
