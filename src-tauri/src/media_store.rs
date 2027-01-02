use std::fs;
use std::path::Path;

fn decode_base64(input: &str) -> Result<Vec<u8>, String> {
    let mut table = [255u8; 256];
    for (i, b) in b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
        .iter()
        .enumerate()
    {
        table[*b as usize] = i as u8;
    }

    let bytes: Vec<u8> = input
        .bytes()
        .filter(|b| !b.is_ascii_whitespace())
        .collect();
    if bytes.is_empty() {
        return Ok(Vec::new());
    }
    if bytes.len() % 4 != 0 {
        return Err("Invalid base64 length.".to_string());
    }

    let mut out = Vec::with_capacity((bytes.len() / 4) * 3);
    for chunk in bytes.chunks_exact(4) {
        let a = table[chunk[0] as usize];
        let b = table[chunk[1] as usize];
        if a == 255 || b == 255 {
            return Err("Invalid base64 character.".to_string());
        }
        let c_pad = chunk[2] == b'=';
        let d_pad = chunk[3] == b'=';
        let c = if c_pad { 0 } else { table[chunk[2] as usize] };
        let d = if d_pad { 0 } else { table[chunk[3] as usize] };
        if (!c_pad && c == 255) || (!d_pad && d == 255) {
            return Err("Invalid base64 character.".to_string());
        }

        out.push((a << 2) | (b >> 4));
        if !c_pad {
            out.push((b << 4) | (c >> 2));
        }
        if !d_pad {
            out.push((c << 6) | d);
        }
    }
    Ok(out)
}

fn encode_base64(input: &[u8]) -> String {
    const CHARS: &[u8] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(((input.len() + 2) / 3) * 4);
    for chunk in input.chunks(3) {
        let b0 = chunk[0] as usize;
        let b1 = if chunk.len() > 1 { chunk[1] as usize } else { 0 };
        let b2 = if chunk.len() > 2 { chunk[2] as usize } else { 0 };
        out.push(CHARS[b0 >> 2] as char);
        out.push(CHARS[((b0 & 0x03) << 4) | (b1 >> 4)] as char);
        if chunk.len() > 1 {
            out.push(CHARS[((b1 & 0x0f) << 2) | (b2 >> 6)] as char);
        } else {
            out.push('=');
        }
        if chunk.len() > 2 {
            out.push(CHARS[b2 & 0x3f] as char);
        } else {
            out.push('=');
        }
    }
    out
}

fn mime_for_path(path: &Path) -> &'static str {
    match path
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_lowercase())
        .as_deref()
    {
        Some("png") => "image/png",
        Some("jpg") | Some("jpeg") => "image/jpeg",
        Some("webp") => "image/webp",
        Some("gif") => "image/gif",
        Some("wav") => "audio/wav",
        Some("mp3") => "audio/mpeg",
        Some("m4a") => "audio/mp4",
        Some("ogg") => "audio/ogg",
        Some("mp4") => "video/mp4",
        Some("mov") => "video/quicktime",
        Some("webm") => "video/webm",
        _ => "application/octet-stream",
    }
}

/// Decodes a `data:<mime>;base64,<payload>` URL (or raw base64) and writes the real
/// binary file (`.png`, `.jpg`, `.wav`, `.mp3`, `.mp4`, etc.) directly to disk.
#[tauri::command]
pub async fn save_data_url_asset(
    file_path: String,
    data_url: String,
) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let target = Path::new(&file_path);
        if let Some(parent) = target.parent() {
            if !parent.as_os_str().is_empty() {
                fs::create_dir_all(parent)
                    .map_err(|e| format!("Failed to create asset directory: {}", e))?;
            }
        }
        let b64_part = match data_url.find(',') {
            Some(idx) if data_url.trim_start().starts_with("data:") => &data_url[idx + 1..],
            _ => data_url.as_str(),
        };
        let bytes = decode_base64(b64_part)?;
        fs::write(target, &bytes)
            .map_err(|e| format!("Failed to write media file '{}': {}", file_path, e))?;
        Ok(file_path)
    })
    .await
    .map_err(|e| format!("Async task error: {}", e))?
}

/// Reads a local media file back as a `data:<mime>;base64,...` URI when needed.
#[tauri::command]
pub async fn read_media_as_data_url(file_path: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let target = Path::new(&file_path);
        let bytes = fs::read(target)
            .map_err(|e| format!("Failed to read media file '{}': {}", file_path, e))?;
        let mime = mime_for_path(target);
        Ok(format!("data:{};base64,{}", mime, encode_base64(&bytes)))
    })
    .await
    .map_err(|e| format!("Async task error: {}", e))?
}
