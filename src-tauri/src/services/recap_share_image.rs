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
use sn_i18n::{FluentValue, LocaleId};

use crate::services::i18n::{self, t, t_args};
use crate::services::member_profile::tile_number;
use crate::services::twitch_recap_story::{CachedStory, RecapCard, RecapStat, SingleFlight};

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

/// Which of our pictures: Twitch's Recap, StreamNook's own, or the two
/// together.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub(crate) enum PictureKind {
    Twitch,
    StreamNook,
    Both,
}

#[derive(Clone, Debug, PartialEq)]
pub(crate) struct ShareChannel {
    pub name: String,
    pub login: String,
    pub avatar_url: Option<String>,
    /// "82 hours watched".
    pub line: Option<String>,
}

/// StreamNook's most-watched channel, with its own profile picture URL so it
/// renders even when the channel is not in Twitch's annual top five.
#[derive(Clone, Debug, PartialEq)]
pub(crate) struct ShareFavorite {
    pub name: String,
    pub login: String,
    /// "312 hours".
    pub hours_text: String,
    pub avatar_url: Option<String>,
}

/// StreamNook's part of a picture, in the story's words.
#[derive(Clone, Debug, PartialEq)]
pub(crate) struct ShareStreamNook {
    pub hours_text: String,
    pub hours_label: String,
    pub member_text: Option<String>,
    /// Keyed stats (`streams`, `messages`, `points`, `accolades`), zeros already left out.
    pub stats: Vec<RecapStat>,
    pub favorite: Option<ShareFavorite>,
    pub emotes: Vec<ShareEmote>,
}

impl ShareStreamNook {
    pub(crate) fn from_recap(sn: &crate::services::recap_streamnook::StreamNookRecap) -> Self {
        ShareStreamNook {
            hours_text: sn.hours_text.clone(),
            hours_label: sn.hours_label.clone(),
            member_text: sn.member_text.clone(),
            stats: sn.stats.clone(),
            favorite: sn.favorite.as_ref().map(|f| ShareFavorite {
                name: f.name.clone(),
                login: f.login.clone(),
                hours_text: f.hours_text.clone(),
                avatar_url: f.avatar_url.clone(),
            }),
            emotes: sn
                .emotes
                .iter()
                .map(|e| ShareEmote {
                    code: e.text.clone(),
                    count_text: e.count_text.clone(),
                    image_url: e.image_url.clone(),
                })
                .collect(),
        }
    }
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

/// The year's haul, from the collection page.
#[derive(Clone, Debug, PartialEq)]
pub(crate) struct ShareHaul {
    /// "17".
    pub haul_text: String,
    /// "new in your collection".
    pub haul_label: String,
    /// "Hoarder".
    pub rank: String,
    /// "#4" or "Top 3%", when the member has a standing.
    pub place_text: Option<String>,
    /// The standing's line, else the rank's.
    pub line: String,
    /// ("14", "months supporting StreamNook").
    pub supporter: Option<(String, String)>,
    /// The new badges' pictures, Twitch's first: at most [`HAUL_BADGES`].
    pub badges: Vec<String>,
}

pub(crate) const HAUL_BADGES: usize = 8;

impl ShareHaul {
    pub(crate) fn from_collection(c: &crate::services::recap_collection::RecapCollection) -> Self {
        let twitch = c.twitch.iter().flat_map(|t| t.badges.iter());
        let seventv = c.seventv.iter().flat_map(|s| s.badges.iter());
        ShareHaul {
            haul_text: c.haul_text.clone(),
            haul_label: c.haul_label.clone(),
            rank: c.rank.clone(),
            place_text: c.standing.as_ref().map(|s| s.place_text.clone()),
            line: c
                .standing
                .as_ref()
                .map(|s| s.line.clone())
                .unwrap_or_else(|| c.rank_line.clone()),
            supporter: c
                .supporter
                .as_ref()
                .map(|s| (s.value_text.clone(), s.label.clone())),
            badges: twitch
                .chain(seventv)
                .take(HAUL_BADGES)
                .map(|b| b.image_url.clone())
                .collect(),
        }
    }
}

/// The meme page in short: how many of chat's top emotes are yours.
#[derive(Clone, Debug, PartialEq)]
pub(crate) struct ShareMemes {
    /// "7".
    pub known_text: String,
    /// "of chat's top 30 emotes are in your vocabulary".
    pub known_label: String,
    /// "Chronically online".
    pub verdict: String,
    /// (first frame as a PNG, sent by you): the ones you sent first, at most
    /// [`MEME_STRIP`].
    pub emotes: Vec<(String, bool)>,
}

pub(crate) const MEME_STRIP: usize = 8;

impl ShareMemes {
    pub(crate) fn from_memes(m: &crate::services::recap_memes::RecapMemes) -> Self {
        let lit = m.wall.iter().filter(|e| e.count_text.is_some());
        let dim = m.wall.iter().filter(|e| e.count_text.is_none());
        ShareMemes {
            known_text: m.known_text.clone(),
            known_label: m.known_label.clone(),
            verdict: m.verdict.clone(),
            emotes: lit
                .map(|e| (e.still_url.clone(), true))
                .chain(dim.map(|e| (e.still_url.clone(), false)))
                .take(MEME_STRIP)
                .collect(),
        }
    }
}

#[derive(Clone, Debug, PartialEq)]
pub(crate) struct ShareCardModel {
    pub kind: PictureKind,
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
    /// StreamNook's part: only on the StreamNook and the both pictures.
    pub sn: Option<ShareStreamNook>,
    /// The year's haul and the meme verdict, on the same two pictures.
    pub haul: Option<ShareHaul>,
    pub memes: Option<ShareMemes>,
}

impl ShareCardModel {
    /// The picture's facts, from the kept story (never from a shell).
    pub(crate) fn from_cached(cached: &CachedStory) -> Self {
        let story = &cached.story;
        let mut model = ShareCardModel {
            kind: PictureKind::Twitch,
            sn: None,
            haul: None,
            memes: None,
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
                            line: c.line.clone(),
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

    /// The StreamNook or the both picture of the same story: Twitch's facts
    /// stay (the both picture shows them; StreamNook's finds the channel it
    /// counted most among them for its picture).
    pub(crate) fn with_streamnook(
        mut self,
        kind: PictureKind,
        sn: ShareStreamNook,
        haul: Option<ShareHaul>,
        memes: Option<ShareMemes>,
    ) -> Self {
        self.kind = kind;
        self.sn = Some(sn);
        self.haul = haul;
        self.memes = memes;
        self
    }

    /// Every image the picture draws, in a fixed order: the avatar, each
    /// channel's avatar, the category art, the emote, StreamNook's favorite
    /// channel avatar, StreamNook's emotes, the haul's badges, the meme strip.
    pub(crate) fn image_urls(&self) -> Vec<Option<String>> {
        let mut urls = vec![self.avatar_url.clone()];
        urls.extend(self.channels.iter().map(|c| c.avatar_url.clone()));
        urls.push(self.category.as_ref().and_then(|c| c.art_url.clone()));
        urls.push(self.emote.as_ref().map(|e| e.image_url.clone()));
        if let Some(sn) = &self.sn {
            urls.push(sn.favorite.as_ref().and_then(|f| f.avatar_url.clone()));
            urls.extend(sn.emotes.iter().map(|e| Some(e.image_url.clone())));
        }
        if let Some(haul) = &self.haul {
            urls.extend(haul.badges.iter().cloned().map(Some));
        }
        if let Some(memes) = &self.memes {
            urls.extend(memes.emotes.iter().map(|(url, _)| Some(url.clone())));
        }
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

/// The decoded images, cut to a size at least as large as any they are drawn
/// at (a ringed picture is scaled to its ring when drawn).
#[derive(Default)]
pub(crate) struct Images {
    avatar: Option<RgbaImage>,
    channels: Vec<Option<RgbaImage>>,
    art: Option<RgbaImage>,
    emote: Option<RgbaImage>,
    sn_favorite: Option<RgbaImage>,
    sn_emotes: Vec<Option<RgbaImage>>,
    badges: Vec<Option<RgbaImage>>,
    memes: Vec<Option<RgbaImage>>,
}

const AVATAR: u32 = 320;
const ROW_AVATAR: u32 = 160;
const ART_W: u32 = 120;
const ART_H: u32 = 160;
const EMOTE: u32 = 112;
const BADGE: u32 = 72;
const MEME: u32 = 84;

/// Scaled to fit a `side` box, its shape kept (emotes and badges are not
/// always square).
fn contain(img: &DynamicImage, side: u32) -> RgbaImage {
    img.resize(side, side, FilterType::Lanczos3).to_rgba8()
}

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
        let emote = next().map(|i| contain(&i, EMOTE));
        let sn_favorite = if model.sn.is_some() {
            next().map(|i| fill(&i, ROW_AVATAR, ROW_AVATAR))
        } else {
            None
        };
        let sn_emotes = model
            .sn
            .as_ref()
            .map(|sn| sn.emotes.iter().map(|_| next().map(|i| contain(&i, EMOTE))).collect())
            .unwrap_or_default();
        let badges = model
            .haul
            .as_ref()
            .map(|h| h.badges.iter().map(|_| next().map(|i| contain(&i, BADGE))).collect())
            .unwrap_or_default();
        let memes = model
            .memes
            .as_ref()
            .map(|m| m.emotes.iter().map(|_| next().map(|i| contain(&i, MEME))).collect())
            .unwrap_or_default();
        Images {
            avatar,
            channels,
            art,
            emote,
            sn_favorite,
            sn_emotes,
            badges,
            memes,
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

// The story's dark stage and its two colors per picture (the story's own
// `PALETTE`: Twitch's purple and pink, StreamNook's teal and periwinkle).
const STAGE: [u8; 3] = [11, 10, 18];
const WHITE: [u8; 3] = [255, 255, 255];
const INK: [u8; 4] = [247, 245, 255, 255];
const SOFT: [u8; 4] = [240, 236, 255, 178];
const ON_COLOR: [u8; 4] = [11, 10, 18, 255];
const TW_A: [u8; 3] = [145, 70, 255];
const TW_B: [u8; 3] = [255, 107, 214];
const SN_A: [u8; 3] = [79, 209, 197];
const SN_B: [u8; 3] = [110, 139, 255];

const fn style(size: f32, weight: u16, color: [u8; 4]) -> Style {
    Style {
        size,
        weight,
        color,
    }
}

const fn tint(c: [u8; 3]) -> [u8; 4] {
    [c[0], c[1], c[2], 255]
}

const TITLE: Style = style(46.0, 800, INK);
const PILL: Style = style(34.0, 900, ON_COLOR);
const NAME: Style = style(60.0, 800, INK);
const LOGIN: Style = style(34.0, 500, SOFT);
const HERO_LABEL: Style = style(46.0, 700, SOFT);
const TILE_VALUE: Style = style(66.0, 900, INK);
const KICKER_SIZE: f32 = 26.0;
const ROW_NAME: Style = style(54.0, 800, INK);
const ROW_LINE: Style = style(30.0, 600, SOFT);
const SMALL_NAME: Style = style(28.0, 700, INK);
const COUNT: Style = style(28.0, 600, SOFT);
const FOOTER: Style = style(28.0, 600, SOFT);

/// The left and right edges every line stays inside.
const LEFT: i32 = 72;
const RIGHT: i32 = 1008;
const INNER_W: f32 = (RIGHT - LEFT) as f32;
const CENTER: i32 = WIDTH as i32 / 2;

/// StreamNook's cube mark (the app icon), for the pictures' marks and footer.
static SN_MARK_PNG: &[u8] = include_bytes!("../../icons/128x128.png");

/// Twitch's glyph in its 24-unit box: the two eyes, the frame, the frame's
/// hole (filled even-odd).
const TWITCH_GLYPH: [&[(f32, f32)]; 4] = [
    &[(11.571, 4.714), (13.286, 4.714), (13.286, 9.857), (11.57, 9.857)],
    &[(16.286, 4.714), (18.0, 4.714), (18.0, 9.857), (16.286, 9.857)],
    &[
        (6.0, 0.0),
        (1.714, 4.286),
        (1.714, 19.714),
        (6.857, 19.714),
        (6.857, 24.0),
        (11.143, 19.714),
        (14.571, 19.714),
        (22.286, 12.0),
        (22.286, 0.0),
    ],
    &[
        (20.571, 11.143),
        (17.143, 14.571),
        (13.714, 14.571),
        (10.714, 17.571),
        (10.714, 14.571),
        (6.857, 14.571),
        (6.857, 1.714),
        (20.571, 1.714),
    ],
];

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
            fs: FontSystem::new_with_locale_and_db(i18n::locale().code().into(), db),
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

/// How much of the pixel at (px, py), measured from a rounded rectangle's top
/// left, lies inside it (soft one-pixel edge).
fn round_coverage(px: f32, py: f32, w: f32, h: f32, r: f32) -> f32 {
    let qx = (px - w / 2.0).abs() - (w / 2.0 - r);
    let qy = (py - h / 2.0).abs() - (h / 2.0 - r);
    let outside = (qx.max(0.0).powi(2) + qy.max(0.0).powi(2)).sqrt();
    let inside = qx.max(qy).min(0.0);
    (0.5 - (outside + inside - r)).clamp(0.0, 1.0)
}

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

// ── The stage and its pieces ───────────────────────────────────────────────

/// The collection page's gold and violet, and the meme page's lime and pink.
const COL_A: [u8; 3] = [255, 201, 77];
const COL_B: [u8; 3] = [181, 123, 255];
const MEME_A: [u8; 3] = [163, 255, 71];
const MEME_B: [u8; 3] = [255, 79, 216];

const PILL_SMALL: Style = style(26.0, 900, ON_COLOR);
const LINE_BIG: Style = style(38.0, 800, INK);
const HOURS_SIDE: Style = style(34.0, 800, INK);

/// Where the footer's mark starts; panels end above `FOOT_ROOM`.
const FOOT: i32 = 1846;
const FOOT_ROOM: i32 = FOOT - 36;
const PANEL_GAP: i32 = 24;

/// Where a line's capitals start and its baseline sits, as a share of its
/// size from the top of its box (Inter at `LINE` 1.25).
const CAPS_TOP: f32 = 0.26;
const BASELINE: f32 = 0.99;
/// How far a comma hangs below the baseline, as a share of the size.
const COMMA_TAIL: f32 = 0.17;

/// Sparkles in the stage's margins: (x, y, radius, where between the two
/// colors).
const SPARKLES: [(f32, f32, f32, f32); 6] = [
    (968.0, 236.0, 20.0, 0.2),
    (150.0, 252.0, 10.0, 0.7),
    (1034.0, 700.0, 12.0, 0.5),
    (40.0, 840.0, 14.0, 0.3),
    (1036.0, 1480.0, 10.0, 0.8),
    (38.0, 1700.0, 16.0, 0.6),
];

/// The story's dark stage: near black, lit by the picture's two colors from
/// opposite corners, a few sparkles in the margins.
fn stage(img: &mut RgbaImage, a: [u8; 3], b: [u8; 3]) {
    let (w, h) = (WIDTH as f32, HEIGHT as f32);
    for (x, y, p) in img.enumerate_pixels_mut() {
        let (fx, fy) = (x as f32, y as f32);
        let glow = |cx: f32, cy: f32, r: f32| {
            let d = ((fx - cx).powi(2) + (fy - cy).powi(2)).sqrt() / r;
            (1.0 - d).max(0.0).powi(2)
        };
        let mut c = STAGE;
        c = mix(c, a, glow(0.10 * w, 0.08 * h, 1150.0) * 0.55);
        c = mix(c, b, glow(0.96 * w, 0.80 * h, 1150.0) * 0.42);
        c = mix(c, a, glow(0.10 * w, 1.04 * h, 720.0) * 0.22);
        *p = Rgba([c[0], c[1], c[2], 255]);
    }
    for (sx, sy, r, t) in SPARKLES {
        sparkle(img, sx, sy, r, mix(mix(a, b, t), WHITE, 0.35), 0.6);
    }
}

/// A four-pointed sparkle.
fn sparkle(img: &mut RgbaImage, cx: f32, cy: f32, r: f32, color: [u8; 3], alpha: f32) {
    let reach = r.ceil() as i32 + 1;
    for py in -reach..=reach {
        for px in -reach..=reach {
            let mut hit = 0;
            for sy in 0..3 {
                for sx in 0..3 {
                    let dx = (px as f32 + (sx as f32 + 0.5) / 3.0 - 0.5).abs() / r;
                    let dy = (py as f32 + (sy as f32 + 0.5) / 3.0 - 0.5).abs() / r;
                    if dx.sqrt() + dy.sqrt() <= 1.0 {
                        hit += 1;
                    }
                }
            }
            if hit > 0 {
                blend(img, cx as i32 + px, cy as i32 + py, color, alpha * hit as f32 / 9.0);
            }
        }
    }
}

/// A rounded rectangle's rim, `width` thick.
fn stroke_round(
    img: &mut RgbaImage,
    x: i32,
    y: i32,
    w: u32,
    h: u32,
    r: f32,
    color: [u8; 3],
    alpha: f32,
    width: f32,
) {
    let (fw, fh) = (w as f32, h as f32);
    for dy in 0..h {
        for dx in 0..w {
            let (px, py) = (dx as f32 + 0.5, dy as f32 + 0.5);
            let outer = round_coverage(px, py, fw, fh, r);
            let inner = round_coverage(
                px - width,
                py - width,
                fw - 2.0 * width,
                fh - 2.0 * width,
                (r - width).max(0.0),
            );
            let cover = (outer - inner).max(0.0);
            if cover > 0.0 {
                blend(img, x + dx as i32, y + dy as i32, color, alpha * cover);
            }
        }
    }
}

/// A panel: a pane of glass tinted by `tint`, with a hairline rim. Its depth
/// stays inside it (no glow past its edge).
fn glass(img: &mut RgbaImage, x: i32, y: i32, w: u32, h: u32, tint: [u8; 3]) {
    fill_round(img, x, y, w, h, 32.0, mix(WHITE, tint, 0.55), 0.09);
    fill_round(img, x, y, w, h / 2, 32.0, WHITE, 0.025);
    stroke_round(img, x, y, w, h, 32.0, mix(WHITE, tint, 0.4), 0.24, 2.0);
}

/// A round picture in a ring that turns from `a` (top left) to `b` (bottom
/// right) around it; a plain disc when the picture did not come.
fn ringed(
    img: &mut RgbaImage,
    pic: Option<&RgbaImage>,
    cx: i32,
    cy: i32,
    side: u32,
    ring: f32,
    a: [u8; 3],
    b: [u8; 3],
) {
    let inner = side as f32 / 2.0 + 6.0;
    let outer = inner + ring;
    let reach = outer.ceil() as i32 + 1;
    for dy in -reach..reach {
        for dx in -reach..reach {
            let (fx, fy) = (dx as f32 + 0.5, dy as f32 + 0.5);
            let d = (fx * fx + fy * fy).sqrt();
            let cover = (outer - d + 0.5).clamp(0.0, 1.0) * (d - inner + 0.5).clamp(0.0, 1.0);
            if cover > 0.0 {
                let t = 0.5 + 0.5 * (fx + fy) / (d.max(1.0) * std::f32::consts::SQRT_2);
                blend(img, cx + dx, cy + dy, mix(a, b, t), cover);
            }
        }
    }
    let half = side as i32 / 2;
    match pic {
        Some(p) => {
            let p = if p.width() == side && p.height() == side {
                p.clone()
            } else {
                image::imageops::resize(p, side, side, FilterType::Lanczos3)
            };
            blit_round(img, &p, cx - half, cy - half, side as f32 / 2.0);
        }
        None => fill_round(
            img,
            cx - half,
            cy - half,
            side,
            side,
            side as f32 / 2.0,
            mix(STAGE, a, 0.45),
            1.0,
        ),
    }
}

/// `src` centered in a `side` box at (x, y); gray and faint when `dim`.
fn blit_in_box(img: &mut RgbaImage, src: &RgbaImage, x: i32, y: i32, side: u32, dim: bool) {
    let ox = x + (side as i32 - src.width() as i32) / 2;
    let oy = y + (side as i32 - src.height() as i32) / 2;
    for (dx, dy, p) in src.enumerate_pixels() {
        let alpha = p.0[3] as f32 / 255.0 * if dim { 0.3 } else { 1.0 };
        if alpha <= 0.0 {
            continue;
        }
        let rgb = if dim {
            let l = (0.3 * p.0[0] as f32 + 0.59 * p.0[1] as f32 + 0.11 * p.0[2] as f32) as u8;
            [l, l, l]
        } else {
            [p.0[0], p.0[1], p.0[2]]
        };
        blend(img, ox + dx as i32, oy + dy as i32, rgb, alpha);
    }
}

fn point_in(poly: &[(f32, f32)], x: f32, y: f32) -> bool {
    let mut inside = false;
    let mut j = poly.len() - 1;
    for i in 0..poly.len() {
        let (xi, yi) = poly[i];
        let (xj, yj) = poly[j];
        if (yi > y) != (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi {
            inside = !inside;
        }
        j = i;
    }
    inside
}

/// Twitch's glyph, `size` tall, its top left at (x, y).
fn twitch_glyph(img: &mut RgbaImage, x: i32, y: i32, size: u32, color: [u8; 3]) {
    let scale = size as f32 / 24.0;
    for py in 0..size {
        for px in 0..size {
            let mut hit = 0;
            for sy in 0..4 {
                for sx in 0..4 {
                    let gx = (px as f32 + (sx as f32 + 0.5) / 4.0) / scale;
                    let gy = (py as f32 + (sy as f32 + 0.5) / 4.0) / scale;
                    let crossings = TWITCH_GLYPH.iter().filter(|p| point_in(p, gx, gy)).count();
                    if crossings % 2 == 1 {
                        hit += 1;
                    }
                }
            }
            if hit > 0 {
                blend(img, x + px as i32, y + py as i32, color, hit as f32 / 16.0);
            }
        }
    }
}

/// StreamNook's mark, `side` square, its top left at (x, y).
fn sn_mark(img: &mut RgbaImage, x: i32, y: i32, side: u32) {
    if let Ok(mark) = image::load_from_memory(SN_MARK_PNG) {
        let mark = mark.resize(side, side, FilterType::Lanczos3).to_rgba8();
        blit_round(img, &mark, x, y, side as f32 * 0.22);
    }
}

fn kicker_style(color: [u8; 3]) -> Style {
    style(KICKER_SIZE, 800, tint(mix(color, WHITE, 0.3)))
}

impl Canvas {
    /// Draws one line centered on `cx`.
    fn text_center(&mut self, text: &str, style: Style, cx: i32, y: i32) {
        let width = self.measure(text, style).width;
        self.text(text, style, cx - (width / 2.0).round() as i32, y);
    }

    /// The first of `sizes` at which `text` fits `room` whole, else the last.
    fn fit_size(&mut self, text: &str, sizes: &[f32], weight: u16, color: [u8; 4], room: f32) -> Style {
        let last = style(sizes[sizes.len() - 1], weight, color);
        sizes
            .iter()
            .map(|&size| style(size, weight, color))
            .find(|s| self.measure(text, *s).width <= room)
            .unwrap_or(last)
    }

    /// One line painted from `a` (left) to `b` (right), lighter at its top;
    /// gives its width.
    fn text_gradient(&mut self, text: &str, style: Style, x: i32, y: i32, a: [u8; 3], b: [u8; 3]) -> f32 {
        let mut buf = self.layout(text, style);
        let width = buf.layout_runs().map(|r| r.line_w).fold(0.0, f32::max).max(1.0);
        let height = style.size * LINE;
        let Canvas { img, fs, cache } = self;
        buf.draw(fs, cache, Color::rgba(255, 255, 255, 255), |gx, gy, w, h, c| {
            let alpha = c.a() as f32 / 255.0;
            if alpha <= 0.0 {
                return;
            }
            for dy in 0..h as i32 {
                for dx in 0..w as i32 {
                    let across = (gx + dx) as f32 / width;
                    let down = (gy + dy) as f32 / height;
                    let color = mix(mix(a, b, across), WHITE, 0.4 * (1.0 - down).clamp(0.0, 1.0));
                    blend(img, x + gx + dx, y + gy + dy, color, alpha);
                }
            }
        });
        width
    }

    /// Words on a filled capsule whose right end is at `right`; gives the
    /// capsule's left edge.
    fn pill_left_of(&mut self, words: &str, style: Style, right: i32, top: i32, fill: [u8; 3]) -> i32 {
        let text_w = self.measure(words, style).width.ceil() as i32;
        let pad = (style.size * 0.75) as i32;
        let h = (style.size * 1.7) as u32;
        let x = right - text_w - 2 * pad;
        fill_round(&mut self.img, x, top, (text_w + 2 * pad) as u32, h, h as f32 / 2.0, fill, 1.0);
        let text_top = top + ((h as f32 - style.size * LINE) / 2.0).round() as i32;
        self.text(words, style, x + pad, text_top);
        x
    }

    /// "@login" under the name, unless the name already shows the login.
    fn login_line(&mut self, m: &ShareCardModel) -> Option<String> {
        let shown = self.shown_name(&m.name, &m.login, NAME);
        (!m.login.is_empty() && !shown.eq_ignore_ascii_case(&m.login))
            .then(|| format!("@{}", m.login))
    }
}

/// The viewer: ringed avatar, name, and a line under it. Gives the y below.
fn who(
    c: &mut Canvas,
    avatar: Option<&RgbaImage>,
    m: &ShareCardModel,
    sub: Option<&str>,
    top: i32,
    side: u32,
    a: [u8; 3],
    b: [u8; 3],
) -> i32 {
    let half = side as i32 / 2 + 16;
    let cy = top + half;
    ringed(&mut c.img, avatar, CENTER, cy, side, 10.0, a, b);
    let mut y = cy + half + 24;
    let shown = c.shown_name(&m.name, &m.login, NAME);
    let name = c.fit(&shown, NAME, INNER_W);
    c.text_center(&name, NAME, CENTER, y);
    y += 76;
    if let Some(sub) = sub {
        let sub = c.fit(sub, LOGIN, INNER_W);
        c.text_center(&sub, LOGIN, CENTER, y);
        y += 46;
    }
    y
}

/// The big number, as large as fits, painted in the picture's colors, with
/// its label under it. Gives the y below.
fn hero(c: &mut Canvas, value: &str, label: &str, top: i32, sizes: &[f32], a: [u8; 3], b: [u8; 3]) -> i32 {
    let big = c.fit_size(value, sizes, 900, INK, INNER_W);
    let value = c.fit(value, big, INNER_W);
    let width = c.measure(&value, big).width;
    c.text_gradient(&value, big, CENTER - (width / 2.0).round() as i32, top, a, b);
    // Below the comma's tail, which hangs past the baseline.
    let label_y = top + (big.size * (BASELINE + COMMA_TAIL)) as i32 + 4;
    let label = c.fit(label, HERO_LABEL, INNER_W);
    c.text_center(&label, HERO_LABEL, CENTER, label_y);
    label_y + 58
}

/// Stat tiles, `cols` to a row, `h` tall. Gives the y below.
fn stat_tiles(c: &mut Canvas, stats: &[(String, String)], top: i32, tint_of: [u8; 3], cols: usize, h: u32) -> i32 {
    if stats.is_empty() {
        return top;
    }
    let cols = cols.clamp(1, stats.len()) as i32;
    let w = (INNER_W as i32 - PANEL_GAP * (cols - 1)) / cols;
    let mut bottom = top;
    for (i, (value, label)) in stats.iter().enumerate() {
        let (row, col) = (i as i32 / cols, i as i32 % cols);
        let x = LEFT + col * (w + PANEL_GAP);
        let y = top + row * (h as i32 + 20);
        glass(&mut c.img, x, y, w as u32, h, tint_of);
        let room = (w - 64) as f32;
        let val_style = c.fit_size(value, &[TILE_VALUE.size, 56.0, 48.0, 40.0], TILE_VALUE.weight, TILE_VALUE.color, room);
        let value = c.fit(value, val_style, room);
        let val_y = y + h as i32 / 2 - 54 + ((TILE_VALUE.size - val_style.size) * BASELINE * 0.5).round() as i32;
        c.text(&value, val_style, x + 32, val_y);
        let small = c.fit_size(label, &[30.0, 27.0, 24.0], 600, SOFT, room);
        let label = c.fit(label, small, room);
        c.text(&label, small, x + 32, y + h as i32 / 2 + 22);
        bottom = y + h as i32;
    }
    bottom
}

/// "#2 Name", centered on `cx`, the rank in the picture's color.
fn ranked_name(c: &mut Canvas, rank: usize, ch: &ShareChannel, cx: i32, y: i32, room: f32, color: [u8; 3]) {
    let rank = format!("#{rank}");
    let rank_style = style(SMALL_NAME.size, 900, tint(mix(color, WHITE, 0.3)));
    let rank_w = c.measure(&rank, rank_style).width;
    let shown = c.shown_name(&ch.name, &ch.login, SMALL_NAME);
    let name = c.fit(&shown, SMALL_NAME, (room - rank_w - 8.0).max(0.0));
    let name_w = c.measure(&name, SMALL_NAME).width;
    let x = cx - ((rank_w + 8.0 + name_w) / 2.0).round() as i32;
    c.text(&rank, rank_style, x, y);
    c.text(&name, SMALL_NAME, x + rank_w.round() as i32 + 8, y);
}

/// Channels in a row of `cols`, ranked from `first_rank`. Gives the y below.
fn channel_row(
    c: &mut Canvas,
    channels: &[ShareChannel],
    pics: &[Option<RgbaImage>],
    first_rank: usize,
    top: i32,
    cols: usize,
    side: u32,
    a: [u8; 3],
    b: [u8; 3],
) -> i32 {
    let col_w = INNER_W as i32 / cols as i32;
    let half = side as i32 / 2 + 11;
    for (i, ch) in channels.iter().take(cols).enumerate() {
        let cx = LEFT + col_w * i as i32 + col_w / 2;
        ringed(&mut c.img, pics.get(i).and_then(Option::as_ref), cx, top + half, side, 5.0, a, b);
        ranked_name(c, first_rank + i, ch, cx, top + 2 * half + 12, (col_w - 16) as f32, b);
    }
    top + 2 * half + 12 + 36
}

/// The #1 channel in a panel of its own. Gives the y below.
fn first_channel(c: &mut Canvas, ch: &ShareChannel, pic: Option<&RgbaImage>, top: i32, a: [u8; 3], b: [u8; 3]) -> i32 {
    let h = 150;
    glass(&mut c.img, LEFT, top, INNER_W as u32, h, a);
    let mid = top + h as i32 / 2;
    ringed(&mut c.img, pic, LEFT + 28 + 62, mid, 100, 6.0, a, b);
    let tx = LEFT + 180;
    let pill_x = c.pill_left_of("#1", PILL_SMALL, RIGHT - 28, mid - 22, b);
    let room = (pill_x - 24 - tx) as f32;
    let shown = c.shown_name(&ch.name, &ch.login, ROW_NAME);
    let name = c.fit(&shown, ROW_NAME, room);
    match &ch.line {
        Some(line) => {
            c.text(&name, ROW_NAME, tx, top + 24);
            let line = c.fit(line, ROW_LINE, room);
            c.text(&line, ROW_LINE, tx, top + 92);
        }
        None => {
            c.text(&name, ROW_NAME, tx, mid - (ROW_NAME.size * 0.625) as i32);
        }
    }
    top + h as i32
}

/// A panel's kicker, top left.
fn kicker(c: &mut Canvas, words: &str, x: i32, y: i32, color: [u8; 3]) {
    let style = kicker_style(color);
    let words = c.fit(words, style, (RIGHT - 32 - x) as f32);
    c.text(&words, style, x, y);
}

/// The footer: the picture's link alone, centered. No "Made with StreamNook":
/// the pictures carry no maker line.
fn footer(c: &mut Canvas, link: &str) {
    c.text_center(link, FOOTER, CENTER, FOOT + 4);
}

// ── Panels below the stats ─────────────────────────────────────────────────

#[derive(Clone, Copy, Debug, PartialEq)]
enum Panel {
    Haul,
    Memes,
    Favorite,
    Emotes,
}

impl Panel {
    fn present(self, m: &ShareCardModel) -> bool {
        match self {
            Panel::Haul => m.haul.is_some(),
            Panel::Memes => m.memes.is_some(),
            Panel::Favorite => m.sn.as_ref().is_some_and(|sn| sn.favorite.is_some()),
            Panel::Emotes => m.sn.as_ref().is_some_and(|sn| !sn.emotes.is_empty()),
        }
    }

    /// Its height, full or without its strip of pictures.
    fn height(self, m: &ShareCardModel, compact: bool) -> i32 {
        match self {
            Panel::Haul if compact || m.haul.as_ref().is_some_and(|h| h.badges.is_empty()) => 206,
            Panel::Memes if compact || m.memes.as_ref().is_some_and(|h| h.emotes.is_empty()) => 206,
            Panel::Haul | Panel::Memes => 300,
            Panel::Favorite => 140,
            Panel::Emotes => 210,
        }
    }

    fn draw(self, c: &mut Canvas, m: &ShareCardModel, im: &Images, y: i32, compact: bool) {
        let h = self.height(m, compact) as u32;
        match self {
            Panel::Haul => {
                let Some(haul) = &m.haul else { return };
                glass(&mut c.img, LEFT, y, INNER_W as u32, h, COL_A);
                let year_text = m.year.to_string();
                kicker(
                    c,
                    &t_args(
                        "rs-recap-share-image-haul-kicker",
                        &[("year", FluentValue::from(year_text.as_str()))],
                    ),
                    LEFT + 32,
                    y + 28,
                    COL_A,
                );
                let left = c.pill_left_of(&haul.rank.to_uppercase(), PILL_SMALL, RIGHT - 28, y + 20, COL_A);
                if let Some(place) = &haul.place_text {
                    c.pill_left_of(place, PILL_SMALL, left - 12, y + 20, COL_B);
                }
                let label_top = big_number(c, &haul.haul_text, y + 66, COL_A, COL_B);
                big_number_lines(c, label_top, &haul.line, &haul.haul_label, y + 66);
                if h == 300 {
                    let n = haul.badges.len() as i32;
                    let gap = if n > 1 { ((INNER_W as i32 - 64 - n * BADGE as i32) / (n - 1)).min(44) } else { 0 };
                    for i in 0..n {
                        let x = LEFT + 32 + i * (BADGE as i32 + gap);
                        match im.badges.get(i as usize).and_then(Option::as_ref) {
                            Some(pic) => blit_in_box(&mut c.img, pic, x, y + 206, BADGE, false),
                            None => fill_round(&mut c.img, x, y + 206, BADGE, BADGE, 16.0, mix(STAGE, COL_A, 0.35), 1.0),
                        }
                    }
                }
            }
            Panel::Memes => {
                let Some(memes) = &m.memes else { return };
                glass(&mut c.img, LEFT, y, INNER_W as u32, h, MEME_A);
                kicker(c, &t("rs-recap-share-image-meme-fluency-kicker"), LEFT + 32, y + 28, MEME_A);
                c.pill_left_of(&memes.verdict.to_uppercase(), PILL_SMALL, RIGHT - 28, y + 20, MEME_A);
                let x = big_number(c, &memes.known_text, y + 66, MEME_A, MEME_B);
                // One line, centered on the number's capitals.
                let room = (RIGHT - 32 - x) as f32;
                let label = c.fit_size(&memes.known_label, &[34.0, 30.0, 26.0], 700, INK, room);
                let words = c.fit(&memes.known_label, label, room);
                let mid = y + 66 + ((CAPS_TOP + BASELINE) / 2.0 * NUMBER_SLOT) as i32;
                c.text(&words, label, x, mid - (label.size * 0.625) as i32);
                if h == 300 {
                    let n = memes.emotes.len() as i32;
                    let gap = if n > 1 { ((INNER_W as i32 - 64 - n * MEME as i32) / (n - 1)).min(48) } else { 0 };
                    for (i, (_, lit)) in memes.emotes.iter().enumerate() {
                        let x = LEFT + 32 + i as i32 * (MEME as i32 + gap);
                        match im.memes.get(i).and_then(Option::as_ref) {
                            Some(pic) => blit_in_box(&mut c.img, pic, x, y + 200, MEME, !lit),
                            None => fill_round(&mut c.img, x, y + 200, MEME, MEME, 18.0, mix(STAGE, MEME_A, 0.25), 1.0),
                        }
                    }
                }
            }
            Panel::Favorite => {
                let Some(fav) = m.sn.as_ref().and_then(|sn| sn.favorite.as_ref()) else {
                    return;
                };
                glass(&mut c.img, LEFT, y, INNER_W as u32, h, SN_B);
                let pic = im.sn_favorite.as_ref().or_else(|| {
                    m.channels
                        .iter()
                        .position(|ch| ch.login.eq_ignore_ascii_case(&fav.login))
                        .and_then(|i| im.channels.get(i))
                        .and_then(Option::as_ref)
                });
                ringed(&mut c.img, pic, LEFT + 28 + 53, y + 70, 84, 5.0, SN_A, SN_B);
                let tx = LEFT + 158;
                kicker(c, &t("rs-recap-share-image-most-watched-kicker"), tx, y + 28, SN_A);
                let hours_w = c.measure(&fav.hours_text, HOURS_SIDE).width.ceil() as i32;
                c.text_right(&fav.hours_text, HOURS_SIDE, RIGHT - 32, y + 72);
                let shown = c.shown_name(&fav.name, &fav.login, LINE_BIG);
                let shown = c.fit(&shown, LINE_BIG, (RIGHT - 32 - hours_w - 24 - tx) as f32);
                c.text(&shown, LINE_BIG, tx, y + 68);
            }
            Panel::Emotes => {
                let Some(sn) = &m.sn else { return };
                glass(&mut c.img, LEFT, y, INNER_W as u32, h, SN_A);
                kicker(c, &t("rs-recap-share-image-top-emotes-kicker"), LEFT + 32, y + 28, SN_A);
                let n = sn.emotes.len().min(6) as i32;
                let gap = if n > 1 { ((INNER_W as i32 - 64 - n * EMOTE as i32) / (n - 1)).min(48) } else { 0 };
                for i in 0..n {
                    let x = LEFT + 32 + i * (EMOTE as i32 + gap);
                    match im.sn_emotes.get(i as usize).and_then(Option::as_ref) {
                        Some(pic) => blit_in_box(&mut c.img, pic, x, y + 76, EMOTE, false),
                        None => fill_round(&mut c.img, x, y + 76, EMOTE, EMOTE, 20.0, mix(STAGE, SN_A, 0.3), 1.0),
                    }
                }
            }
        }
    }
}

/// The tallest a panel's big number is drawn (its baseline stays put when a
/// long number is drawn smaller).
const NUMBER_SLOT: f32 = 110.0;

/// A panel's big number at `slot_top`, painted `a` to `b`; gives the x where
/// its words start.
fn big_number(c: &mut Canvas, text: &str, slot_top: i32, a: [u8; 3], b: [u8; 3]) -> i32 {
    let big = c.fit_size(text, &[NUMBER_SLOT, 96.0, 84.0], 900, INK, 300.0);
    let text = c.fit(text, big, 300.0);
    let baseline = slot_top as f32 + BASELINE * NUMBER_SLOT;
    let top = (baseline - BASELINE * big.size).round() as i32;
    let width = c.text_gradient(&text, big, LEFT + 32, top, a, b);
    LEFT + 32 + width.ceil() as i32 + 28
}

/// Two lines beside a panel's big number: `first` level with its capitals,
/// `second` on its baseline.
fn big_number_lines(c: &mut Canvas, x: i32, first: &str, second: &str, slot_top: i32) {
    let room = (RIGHT - 32 - x) as f32;
    let caps = slot_top as f32 + CAPS_TOP * NUMBER_SLOT;
    let baseline = slot_top as f32 + BASELINE * NUMBER_SLOT;
    let first = c.fit(first, LINE_BIG, room);
    c.text(&first, LINE_BIG, x, (caps - CAPS_TOP * LINE_BIG.size).round() as i32);
    let small = style(30.0, 600, SOFT);
    let second = c.fit(second, small, room);
    c.text(&second, small, x, (baseline - BASELINE * small.size).round() as i32);
}

/// Panels in `order` from `top` down, each whole, or without its strip of
/// pictures when only that fits; one that does not fit is left out. The room
/// left over is shared out between them.
fn place_panels(c: &mut Canvas, m: &ShareCardModel, im: &Images, order: &[Panel], top: i32) {
    let room = FOOT_ROOM - top;
    let chosen = choose_panels(m, order, room);
    let used: i32 = chosen.iter().map(|(_, _, h)| h + PANEL_GAP).sum::<i32>() - PANEL_GAP;
    let extra = ((room - used.max(0)) / (chosen.len() as i32 + 1)).clamp(0, 40);
    let mut y = top + extra;
    for (panel, compact, h) in chosen {
        panel.draw(c, m, im, y, compact);
        y += h + PANEL_GAP + extra;
    }
}

/// The panels drawn in `room`: (panel, without its strip, height).
fn choose_panels(m: &ShareCardModel, order: &[Panel], room: i32) -> Vec<(Panel, bool, i32)> {
    let mut chosen = Vec::new();
    let mut used = 0;
    for &panel in order.iter().filter(|p| p.present(m)) {
        let gap = if chosen.is_empty() { 0 } else { PANEL_GAP };
        for compact in [false, true] {
            let h = panel.height(m, compact);
            if used + gap + h <= room {
                chosen.push((panel, compact, h));
                used += gap + h;
                break;
            }
        }
    }
    chosen
}

// ── The three pictures ─────────────────────────────────────────────────────

/// Twitch's Recap: the viewer, the hours, days and messages, the top
/// channels, the top category and emote.
fn draw_twitch(c: &mut Canvas, m: &ShareCardModel, im: &Images) {
    let (a, b) = (TW_A, TW_B);
    stage(&mut c.img, a, b);
    twitch_glyph(&mut c.img, LEFT, 87, 50, WHITE);
    c.text(&t("rs-recap-share-image-twitch-title"), TITLE, LEFT + 68, 84);
    c.pill_left_of(&m.year.to_string(), PILL, RIGHT, 84, b);

    let sub = c.login_line(m);
    let y = who(c, im.avatar.as_ref(), m, sub.as_deref(), 176, 220, a, b);
    let hours = tile_number(m.hours.max(0) as u64);
    let label = t_args(
        "rs-recap-share-image-hours-watched",
        &[("count", FluentValue::from(m.hours.max(0)))],
    );
    let y = hero(c, &hours, &label, y + 14, &[220.0, 190.0, 160.0, 130.0], a, b);

    let mut stats = Vec::new();
    if m.days > 0 {
        stats.push((
            tile_number(m.days as u64),
            t_args(
                "rs-recap-share-image-days-watched",
                &[("count", FluentValue::from(m.days))],
            ),
        ));
    }
    if m.messages > 0 {
        stats.push((
            tile_number(m.messages as u64),
            t_args(
                "rs-recap-share-image-messages-sent",
                &[("count", FluentValue::from(m.messages))],
            ),
        ));
    }
    let mut y = stat_tiles(c, &stats, y + 52, a, 2, 140) + 68;

    if let Some((first, rest)) = m.channels.split_first() {
        kicker(c, &t("rs-recap-share-image-top-channels-kicker"), LEFT, y, b);
        y = first_channel(c, first, im.channels.first().and_then(Option::as_ref), y + 40, a, b) + 34;
        if !rest.is_empty() {
            let pics = im.channels.get(1..).unwrap_or(&[]);
            y = channel_row(c, rest, pics, 2, y, 4, 96, a, b);
        }
        y += 36;
    }

    let tiles = usize::from(m.category.is_some()) + usize::from(m.emote.is_some());
    if tiles > 0 && y + 190 <= FOOT_ROOM {
        let w = (INNER_W as i32 - PANEL_GAP * (tiles as i32 - 1)) / tiles as i32;
        let mut x = LEFT;
        if let Some(category) = &m.category {
            glass(&mut c.img, x, y, w as u32, 190, b);
            match &im.art {
                Some(art) => blit_round(&mut c.img, art, x + 20, y + 15, 14.0),
                None => fill_round(&mut c.img, x + 20, y + 15, ART_W, ART_H, 14.0, mix(STAGE, a, 0.45), 1.0),
            }
            let tx = x + 20 + ART_W as i32 + 24;
            let room = (x + w - 24 - tx) as f32;
            kicker(c, &t("rs-recap-share-image-top-category-kicker"), tx, y + 44, b);
            let big = c.fit_size(&category.name, &[40.0, 34.0, 28.0], 800, INK, room);
            let name = c.fit(&category.name, big, room);
            c.text(&name, big, tx, y + 84);
            x += w + PANEL_GAP;
        }
        if let Some(emote) = &m.emote {
            glass(&mut c.img, x, y, w as u32, 190, b);
            match &im.emote {
                Some(pic) => blit_in_box(&mut c.img, pic, x + 20, y + 39, EMOTE, false),
                None => fill_round(&mut c.img, x + 20, y + 39, EMOTE, EMOTE, 20.0, mix(STAGE, a, 0.45), 1.0),
            }
            let tx = x + 20 + EMOTE as i32 + 24;
            let room = (x + w - 24 - tx) as f32;
            kicker(c, &t("rs-recap-share-image-top-emote-kicker"), tx, y + 44, b);
            let big = c.fit_size(&emote.code, &[40.0, 34.0, 28.0], 800, INK, room);
            let code = c.fit(&emote.code, big, room);
            c.text(&code, big, tx, y + 84);
            let count = c.fit(&emote.count_text, COUNT, room);
            c.text(&count, COUNT, tx, y + 136);
        }
    }

    footer(c, "twitch.tv/annual-recap");
}

/// StreamNook's own: the viewer and member number, StreamNook hours and
/// stats, then the haul, the meme verdict, the favorite channel and emotes
/// as they fit.
fn draw_streamnook(c: &mut Canvas, m: &ShareCardModel, im: &Images) {
    let Some(sn) = &m.sn else {
        return draw_twitch(c, m, im);
    };
    let (a, b) = (SN_A, SN_B);
    stage(&mut c.img, a, b);
    sn_mark(&mut c.img, LEFT, 85, 52);
    c.text("StreamNook", TITLE, LEFT + 68, 84);
    // StreamNook's counters are all-time, never scoped to one Recap year.
    c.pill_left_of(&t("rs-recap-share-image-all-time-pill"), PILL, RIGHT, 84, a);

    let sub = sn.member_text.clone().or_else(|| c.login_line(m));
    let y = who(c, im.avatar.as_ref(), m, sub.as_deref(), 160, 180, a, b);
    let y = hero(c, &sn.hours_text, &sn.hours_label, y + 4, &[190.0, 160.0, 130.0, 110.0], a, b);

    let mut stats: Vec<(String, String)> = sn
        .stats
        .iter()
        .map(|s| (s.value_text.clone(), s.label.clone()))
        .collect();
    if let Some(supporter) = m.haul.as_ref().and_then(|h| h.supporter.clone()) {
        stats.push(supporter);
    }
    stats.truncate(4);
    let y = stat_tiles(c, &stats, y + 14, a, 2, 124);

    place_panels(c, m, im, &[Panel::Favorite, Panel::Haul, Panel::Memes, Panel::Emotes], y + 24);
    footer(c, "streamnook.app");
}

/// Clarifies a StreamNook all-time stat label when it sits beside Twitch's
/// annual stats on the `Both` card, keyed on `RecapStat.key` so it works in
/// every locale.
fn both_streamnook_stat_label(stat: &RecapStat) -> String {
    let count = stat
        .value_text
        .replace(',', "")
        .parse::<i64>()
        .unwrap_or(2);
    match stat.key.as_str() {
        "streams" => t_args(
            "rs-recap-share-image-both-streams",
            &[("count", FluentValue::from(count))],
        ),
        "messages" => t_args(
            "rs-recap-share-image-both-messages",
            &[("count", FluentValue::from(count))],
        ),
        _ => stat.label.clone(),
    }
}

/// The two together: Twitch's year and StreamNook's hours side by side, the
/// stats, the top channels, then the haul and the meme verdict as they fit.
fn draw_both(c: &mut Canvas, m: &ShareCardModel, im: &Images) {
    let Some(sn) = &m.sn else {
        return draw_twitch(c, m, im);
    };
    stage(&mut c.img, TW_A, SN_A);
    twitch_glyph(&mut c.img, LEFT, 87, 50, WHITE);
    sn_mark(&mut c.img, LEFT + 66, 85, 52);
    c.text(&t("rs-recap-share-image-both-title"), TITLE, LEFT + 136, 84);
    let year_text = m.year.to_string();
    c.pill_left_of(&year_text, PILL, RIGHT, 84, TW_B);

    let sub = c.login_line(m);
    let y = who(c, im.avatar.as_ref(), m, sub.as_deref(), 170, 170, TW_A, SN_A);

    let top = y + 28;
    let w = (INNER_W as i32 - PANEL_GAP) / 2;
    let twitch_hours = tile_number(m.hours.max(0) as u64);
    let twitch_label = t_args(
        "rs-recap-share-image-hours-in-year",
        &[
            ("count", FluentValue::from(m.hours.max(0))),
            ("year", FluentValue::from(year_text.as_str())),
        ],
    );
    let sn_hours_count = sn
        .hours_text
        .replace(',', "")
        .parse::<i64>()
        .unwrap_or(2);
    let sn_hours_label = t_args(
        "rs-recap-share-image-hours-all-time",
        &[("count", FluentValue::from(sn_hours_count))],
    );
    hero_tile(
        c,
        LEFT,
        top,
        w,
        &t("rs-recap-share-image-on-twitch-kicker"),
        &twitch_hours,
        &twitch_label,
        TW_A,
        TW_B,
    );
    hero_tile(
        c,
        LEFT + w + PANEL_GAP,
        top,
        w,
        &t("rs-recap-share-image-on-streamnook-kicker"),
        &sn.hours_text,
        &sn_hours_label,
        SN_A,
        SN_B,
    );

    let mut stats = Vec::new();
    if m.days > 0 {
        stats.push((
            tile_number(m.days as u64),
            t_args(
                "rs-recap-share-image-days-watched",
                &[("count", FluentValue::from(m.days))],
            ),
        ));
    }
    if m.messages > 0 {
        stats.push((
            tile_number(m.messages as u64),
            t_args(
                "rs-recap-share-image-messages-sent",
                &[("count", FluentValue::from(m.messages))],
            ),
        ));
    }
    if let Some(first) = sn.stats.first() {
        stats.push((first.value_text.clone(), both_streamnook_stat_label(first)));
    }
    let mut y = stat_tiles(c, &stats, top + HERO_TILE + 28, TW_B, 3, 130) + 40;

    if !m.channels.is_empty() {
        kicker(
            c,
            &t_args(
                "rs-recap-share-image-top-on-twitch-kicker",
                &[("year", FluentValue::from(year_text.as_str()))],
            ),
            LEFT,
            y,
            TW_B,
        );
        y = channel_row(c, &m.channels, &im.channels, 1, y + 40, 5, 88, TW_A, SN_A);
    }

    place_panels(c, m, im, &[Panel::Haul, Panel::Memes], y + 16);
    footer(c, "streamnook.app");
}

const HERO_TILE: i32 = 250;

/// Half-width panel: a kicker, a big number, a label.
fn hero_tile(c: &mut Canvas, x: i32, top: i32, w: i32, kick: &str, value: &str, label: &str, a: [u8; 3], b: [u8; 3]) {
    glass(&mut c.img, x, top, w as u32, HERO_TILE as u32, a);
    let style_k = kicker_style(a);
    let kick = c.fit(kick, style_k, (w - 64) as f32);
    c.text(&kick, style_k, x + 32, top + 28);
    let room = (w - 64) as f32;
    let big = c.fit_size(value, &[120.0, 100.0, 84.0, 70.0], 900, INK, room);
    let value = c.fit(value, big, room);
    let baseline = top as f32 + 52.0 + BASELINE * 120.0;
    c.text_gradient(&value, big, x + 32, (baseline - BASELINE * big.size).round() as i32, a, b);
    let small = style(30.0, 600, SOFT);
    let label = c.fit(label, small, room);
    // Below the comma's tail.
    c.text(&label, small, x + 32, (baseline + COMMA_TAIL * big.size).round() as i32 + 4);
}

/// The whole picture, by kind.
pub(crate) fn draw_card(
    model: &ShareCardModel,
    images: &Images,
    db: fontdb::Database,
) -> RgbaImage {
    let mut c = Canvas::new(db);
    match model.kind {
        PictureKind::Twitch => draw_twitch(&mut c, model, images),
        PictureKind::StreamNook => draw_streamnook(&mut c, model, images),
        PictureKind::Both => draw_both(&mut c, model, images),
    }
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

/// (account id, year, which picture).
pub(crate) type DrawKey = (String, i32, PictureKind);

/// The latest picture per (account, year, kind), for the app's run.
pub(crate) struct Kept {
    drawn: Arc<Mutex<HashMap<DrawKey, (LocaleId, Arc<Drawn>)>>>,
    /// One drawing at a time per (key, locale); a second ask joins it.
    flights: SingleFlight<(DrawKey, LocaleId), Result<Arc<Drawn>, String>>,
}

impl Kept {
    pub(crate) fn new() -> Self {
        Kept {
            drawn: Arc::new(Mutex::new(HashMap::new())),
            flights: SingleFlight::new(),
        }
    }

    fn reusable(
        &self,
        key: &DrawKey,
        locale: LocaleId,
        model: &ShareCardModel,
        purpose: Purpose,
    ) -> Option<Arc<Drawn>> {
        let drawn = self.drawn.lock().unwrap_or_else(|e| e.into_inner());
        let (kept_locale, kept) = drawn.get(key)?;
        (*kept_locale == locale
            && kept.model == *model
            && (kept.whole || purpose == Purpose::Share))
            .then(|| kept.clone())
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
        let locale = i18n::locale();
        if let Some(kept) = self.reusable(&key, locale, &model, purpose) {
            return Ok(kept);
        }
        let drawn = self.drawn.clone();
        let at = key.clone();
        self.flights
            .run(
                (key, locale),
                move || {
                    let fut = draw(model);
                    async move {
                        let made = Arc::new(fut.await?);
                        drawn
                            .lock()
                            .unwrap_or_else(|e| e.into_inner())
                            .insert(at, (locale, made.clone()));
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
            kind: PictureKind::Twitch,
            sn: None,
            haul: None,
            memes: None,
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
                    line: (i == 0).then(|| "82 hours watched".to_string()),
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

        // The ringed avatar is centered at the top: 176 + 110 + 16.
        let center = img.get_pixel(CENTER as u32, 302).0;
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
            bright(LEFT as u32, RIGHT as u32, 452, 530) > 500,
            "the name is drawn under the avatar"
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

    fn streamnook_model(kind: PictureKind) -> ShareCardModel {
        let mut m = model();
        m.name = "Viewer".into();
        m.channels[2].login = "fav".into();
        m.with_streamnook(
            kind,
            ShareStreamNook {
                hours_text: "1,204".into(),
                hours_label: "hours watched on StreamNook".into(),
                member_text: Some("Member #1,234".into()),
                stats: vec![
                    RecapStat {
                        key: "streams".into(),
                        value_text: "312".into(),
                        label: "streams watched".into(),
                    },
                    RecapStat {
                        key: "messages".into(),
                        value_text: "4,210".into(),
                        label: "messages sent".into(),
                    },
                    RecapStat {
                        key: "points".into(),
                        value_text: "88,000".into(),
                        label: "channel points collected".into(),
                    },
                ],
                favorite: Some(ShareFavorite {
                    name: "Fav".into(),
                    login: "fav".into(),
                    hours_text: "312 hours".into(),
                    avatar_url: Some("https://static-cdn.jtvnw.net/fav.png".into()),
                }),
                emotes: (0..5)
                    .map(|i| ShareEmote {
                        code: format!("E{i}"),
                        count_text: "9 uses".into(),
                        image_url: format!("https://e/{i}"),
                    })
                    .collect(),
            },
            Some(ShareHaul {
                haul_text: "17".into(),
                haul_label: "new in your collection".into(),
                rank: "Completionist".into(),
                place_text: Some("#4".into()),
                line: "Top ten collector on StreamNook".into(),
                supporter: Some(("14".into(), "months supporting StreamNook".into())),
                badges: (0..HAUL_BADGES).map(|i| format!("https://b/{i}")).collect(),
            }),
            Some(ShareMemes {
                known_text: "7".into(),
                known_label: "of chat's top 30 emotes are in your vocabulary".into(),
                verdict: "Chronically online".into(),
                emotes: (0..MEME_STRIP).map(|i| (format!("https://m/{i}"), i < 3)).collect(),
            }),
        )
    }

    /// Every picture, with every image a solid square of its own color.
    fn drawn(model: &ShareCardModel) -> RgbaImage {
        let fetched = (0..model.image_urls().len())
            .map(|i| {
                let shade = (40 + i * 23 % 200) as u8;
                Some(encode_png(&RgbaImage::from_pixel(64, 64, Rgba([shade, 120, 255 - shade, 255]))).unwrap())
            })
            .collect();
        let images = Images::decode(model, fetched);
        draw_card(model, &images, renderer_db(false))
    }

    #[test]
    fn the_streamnook_and_both_pictures_keep_inside_their_margins_and_above_the_footer() {
        for kind in [PictureKind::StreamNook, PictureKind::Both] {
            let model = streamnook_model(kind);
            assert_eq!(model.image_urls().len(), 1 + 5 + 2 + 1 + 5 + HAUL_BADGES + MEME_STRIP);
            let img = drawn(&model);
            assert_eq!((img.width(), img.height()), (WIDTH, HEIGHT));
            let bright = (1040..WIDTH)
                .flat_map(|x| (0..HEIGHT).map(move |y| (x, y)))
                .filter(|&(x, y)| img.get_pixel(x, y).0.iter().take(3).all(|&v| v > 180))
                .count();
            assert_eq!(bright, 0, "{kind:?}: nothing past the right margin");
        }
    }

    #[test]
    fn streamnook_favorite_draws_its_own_avatar_when_not_in_twitch_top_five() {
        let mut m = streamnook_model(PictureKind::StreamNook);
        m.channels[2].login = "someone_else".into();
        m.sn.as_mut().unwrap().favorite = Some(ShareFavorite {
            name: "TheBurntPeanut".into(),
            login: "theburntpeanut".into(),
            hours_text: "224 hours".into(),
            avatar_url: Some("https://static-cdn.jtvnw.net/peanut.png".into()),
        });
        let green = encode_png(&RgbaImage::from_pixel(120, 120, Rgba([20, 220, 60, 255]))).unwrap();
        let mut fetched = vec![None; m.image_urls().len()];
        // Index of sn_favorite: 1 (avatar) + 5 (channels) + 1 (category) + 1 (emote) = 8.
        fetched[8] = Some(green);
        let images = Images::decode(&m, fetched);
        assert!(images.sn_favorite.is_some());
        let img = draw_card(&m, &images, renderer_db(false));
        // Panel::Favorite is the first panel on StreamNook; its ringed avatar is centered at x = LEFT + 28 + 53 = 153.
        let green_pixels = (1000..1400)
            .filter(|&y| {
                let p = img.get_pixel((LEFT + 28 + 53) as u32, y).0;
                p[1] > 180 && p[0] < 80
            })
            .count();
        assert!(green_pixels > 40, "favorite avatar drawn from sn_favorite ({green_pixels} px)");
    }

    #[test]
    fn stat_tiles_shrink_long_numbers_instead_of_truncating_digits() {
        let mut c = inter_only();
        let room = 232.0;
        let fitted_style = c.fit_size("451,280", &[TILE_VALUE.size, 56.0, 48.0, 40.0], TILE_VALUE.weight, TILE_VALUE.color, room);
        assert_eq!(c.fit("451,280", fitted_style, room), "451,280");
        assert_eq!(
            both_streamnook_stat_label(&RecapStat {
                key: "streams".into(),
                value_text: "312".into(),
                label: "streams watched".into(),
            }),
            "StreamNook streams"
        );
        assert_eq!(
            both_streamnook_stat_label(&RecapStat {
                key: "streams".into(),
                value_text: "1".into(),
                label: "stream watched".into(),
            }),
            "StreamNook stream"
        );
        assert_eq!(
            both_streamnook_stat_label(&RecapStat {
                key: "messages".into(),
                value_text: "4,210".into(),
                label: "messages sent".into(),
            }),
            "StreamNook messages"
        );
        assert_eq!(
            both_streamnook_stat_label(&RecapStat {
                key: "points".into(),
                value_text: "88,000".into(),
                label: "channel points collected for you".into(),
            }),
            "channel points collected for you"
        );
    }

    #[test]
    fn panels_that_do_not_fit_are_drawn_without_their_strip_or_left_out() {
        let m = streamnook_model(PictureKind::StreamNook);
        let order = [Panel::Haul, Panel::Memes, Panel::Favorite, Panel::Emotes];
        // Room for one whole panel and one without its strip.
        assert_eq!(
            choose_panels(&m, &order, 300 + PANEL_GAP + 206),
            vec![(Panel::Haul, false, 300), (Panel::Memes, true, 206)]
        );
        // A small panel further down still takes the room that is left.
        assert_eq!(
            choose_panels(&m, &order, 300 + PANEL_GAP + 140),
            vec![(Panel::Haul, false, 300), (Panel::Favorite, false, 140)]
        );
        let mut twitch_only = m.clone();
        twitch_only.haul = None;
        twitch_only.memes = None;
        twitch_only.sn = None;
        assert!(choose_panels(&twitch_only, &order, 2000).is_empty());
    }
    // Catches: a panel drawn over the footer, or a hole where a smaller panel fits.

    /// Writes the three pictures to `RECAP_SHARE_OUT` to look at:
    /// `cargo test --no-default-features share_pictures_to_look_at -- --ignored`.
    #[test]
    #[ignore]
    fn share_pictures_to_look_at() {
        let Ok(dir) = std::env::var("RECAP_SHARE_OUT") else { return };
        for (kind, name) in [
            (PictureKind::Twitch, "twitch"),
            (PictureKind::StreamNook, "streamnook"),
            (PictureKind::Both, "both"),
        ] {
            let model = if kind == PictureKind::Twitch { model() } else { streamnook_model(kind) };
            let png = encode_png(&drawn(&model)).unwrap();
            std::fs::write(format!("{dir}/share-{name}.png"), png).unwrap();
        }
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
            locale: None,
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
                streamnook: None,
                hours_math: None,
                decor: Vec::new(),
                memes: None,
                collection: None,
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
        ("123".to_string(), 2026, PictureKind::Twitch)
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
        kept.get(("123".into(), 2025, PictureKind::Twitch), more.clone(), Purpose::Share, counting(&draws, true))
            .await
            .unwrap();
        kept.get(("456".into(), 2026, PictureKind::Twitch), more.clone(), Purpose::Share, counting(&draws, true))
            .await
            .unwrap();
        assert_eq!(draws.load(Ordering::SeqCst), 4);
        // Each of the three pictures is kept apart.
        let streamnook = kept
            .get(("123".into(), 2026, PictureKind::StreamNook), more, Purpose::Share, counting(&draws, true))
            .await
            .unwrap();
        assert_eq!(draws.load(Ordering::SeqCst), 5);
        assert_ne!(streamnook.png, changed.png);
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
