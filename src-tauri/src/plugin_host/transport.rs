//! Content-Length framed JSON-RPC transport over a child process's stdio.
//! Wire format is frozen in docs/plugins/PROTOCOL.md section 1.

use anyhow::{anyhow, bail, Result};
use serde_json::Value;
use std::time::Duration;
use tokio::io::{AsyncBufReadExt, AsyncReadExt, AsyncWrite, AsyncWriteExt, BufReader};
use tokio::time::{timeout, Instant};

/// Frames above this size are a protocol violation (4 MiB).
pub const MAX_FRAME_BYTES: usize = 4 * 1024 * 1024;

/// A frame goes out in pieces of this size, each with its own patience, so a
/// large frame to a slow reader never reads as a stuck one.
const WRITE_STEP: usize = 32 * 1024;

/// The reader took nothing for longer than the caller would wait. Part of the
/// frame may be in the pipe, so nothing more can be written to it.
#[derive(Debug)]
pub struct ReaderStalled;

impl std::fmt::Display for ReaderStalled {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str("the reader stopped taking input")
    }
}

impl std::error::Error for ReaderStalled {}

/// Writes one framed JSON-RPC envelope. Each time the reader takes nothing for
/// `patience`, `keep_waiting` says whether to go on, given how long it has been.
pub async fn write_frame<W: AsyncWrite + Unpin>(
    writer: &mut W,
    message: &Value,
    patience: Duration,
    keep_waiting: impl Fn(Duration) -> bool,
) -> Result<()> {
    let body = serde_json::to_vec(message)?;
    if body.len() > MAX_FRAME_BYTES {
        bail!("outgoing frame exceeds {MAX_FRAME_BYTES} bytes");
    }
    let mut frame = format!("Content-Length: {}\r\n\r\n", body.len()).into_bytes();
    frame.extend_from_slice(&body);
    for piece in frame.chunks(WRITE_STEP) {
        let began = Instant::now();
        let step = async {
            writer.write_all(piece).await?;
            writer.flush().await
        };
        tokio::pin!(step);
        loop {
            match timeout(patience, step.as_mut()).await {
                Ok(written) => {
                    written?;
                    break;
                }
                Err(_) if keep_waiting(began.elapsed()) => {}
                Err(_) => return Err(ReaderStalled.into()),
            }
        }
    }
    Ok(())
}

/// Reads one framed JSON-RPC envelope. Returns Ok(None) on clean EOF at a
/// frame boundary. Any malformed header, oversized frame, or invalid JSON is
/// an error (the caller treats it as a protocol violation).
pub async fn read_frame<R: tokio::io::AsyncRead + Unpin>(
    reader: &mut BufReader<R>,
) -> Result<Option<Value>> {
    let mut content_length: Option<usize> = None;
    let mut line = String::new();
    loop {
        line.clear();
        let n = reader.read_line(&mut line).await?;
        if n == 0 {
            // EOF. Clean only if nothing of a frame was read yet.
            if content_length.is_none() {
                return Ok(None);
            }
            bail!("EOF in the middle of a frame header");
        }
        let trimmed = line.trim_end_matches(['\r', '\n']);
        if trimmed.is_empty() {
            break; // end of headers
        }
        if let Some((key, value)) = trimmed.split_once(':') {
            if key.eq_ignore_ascii_case("content-length") {
                let parsed: usize = value
                    .trim()
                    .parse()
                    .map_err(|_| anyhow!("invalid Content-Length value '{}'", value.trim()))?;
                content_length = Some(parsed);
            }
            // Unknown headers are ignored for forward compatibility.
        } else {
            bail!("malformed frame header line");
        }
    }
    let len = content_length.ok_or_else(|| anyhow!("frame missing Content-Length header"))?;
    if len > MAX_FRAME_BYTES {
        bail!("incoming frame of {len} bytes exceeds the {MAX_FRAME_BYTES} byte limit");
    }
    let mut body = vec![0u8; len];
    reader.read_exact(&mut body).await?;
    let value: Value = serde_json::from_slice(&body)
        .map_err(|e| anyhow!("frame body is not valid JSON: {e}"))?;
    Ok(Some(value))
}
