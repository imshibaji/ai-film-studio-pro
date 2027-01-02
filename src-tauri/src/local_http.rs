use serde::Serialize;
use std::io::Write;
use std::process::{Command, Stdio};

#[derive(Serialize)]
pub struct LocalHttpResponse {
    pub status: u16,
    pub body: String,
}

fn is_allowed_localhost_url(url: &str) -> bool {
    let lower = url.trim().to_lowercase();
    lower.starts_with("http://127.0.0.1:")
        || lower.starts_with("http://127.0.0.1/")
        || lower.starts_with("http://localhost:")
        || lower.starts_with("http://localhost/")
        || lower.starts_with("http://[::1]:")
        || lower.starts_with("http://[::1]/")
}

/// Zero-dependency localhost HTTP proxy using the OS `curl` binary.
/// Bypasses macOS WKWebView CORS restrictions (e.g. `TypeError: Load failed` in 0.0s)
/// for local servers like Draw Things (127.0.0.1:7860) and Voicebox (127.0.0.1:17493).
#[tauri::command]
pub async fn local_http_request(
    url: String,
    method: String,
    body: Option<String>,
    timeout_secs: Option<u64>,
) -> Result<LocalHttpResponse, String> {
    if !is_allowed_localhost_url(&url) {
        return Err("Only localhost HTTP URLs are allowed in local_http_request.".to_string());
    }

    let method_upper = method.trim().to_uppercase();
    if method_upper != "GET" && method_upper != "POST" {
        return Err(format!("Unsupported HTTP method: {}", method_upper));
    }

    let max_time = timeout_secs.unwrap_or(60).clamp(1, 1800);
    let url_owned = url.trim().to_string();

    tauri::async_runtime::spawn_blocking(move || {
        let marker = "\n__AFAS_STATUS__:";
        let write_out = format!("{}{}", marker, "%{http_code}");

        let mut cmd = Command::new("curl");
        cmd.arg("-sS")
            .arg("--max-time")
            .arg(max_time.to_string())
            .arg("-X")
            .arg(&method_upper)
            .arg("-H")
            .arg("Accept: application/json")
            .arg("-w")
            .arg(&write_out);

        if body.is_some() {
            cmd.arg("-H")
                .arg("Content-Type: application/json")
                .arg("--data-binary")
                .arg("@-")
                .stdin(Stdio::piped());
        } else {
            cmd.stdin(Stdio::null());
        }

        cmd.arg(&url_owned)
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());

        let mut child = cmd
            .spawn()
            .map_err(|e| format!("Failed to launch curl for local API request: {}", e))?;

        if let Some(payload) = body {
            if let Some(mut stdin) = child.stdin.take() {
                stdin
                    .write_all(payload.as_bytes())
                    .map_err(|e| format!("Failed to write request body: {}", e))?;
            }
        }

        let output = child
            .wait_with_output()
            .map_err(|e| format!("Local HTTP request failed: {}", e))?;

        if !output.status.success() {
            let err_text = String::from_utf8_lossy(&output.stderr).trim().to_string();
            return Err(if err_text.is_empty() {
                format!("Local server request failed (curl exit {:?}).", output.status.code())
            } else {
                err_text
            });
        }

        let full = String::from_utf8_lossy(&output.stdout).to_string();
        if let Some(idx) = full.rfind(marker) {
            let resp_body = full[..idx].to_string();
            let code_str = full[idx + marker.len()..].trim();
            let status = code_str.parse::<u16>().unwrap_or(0);
            Ok(LocalHttpResponse {
                status,
                body: resp_body,
            })
        } else {
            Ok(LocalHttpResponse {
                status: 200,
                body: full,
            })
        }
    })
    .await
    .map_err(|e| format!("Async task error: {}", e))?
}

/// Fast localhost TCP port probe (e.g. Draw Things HTTP 7860 or gRPC 7859).
#[tauri::command]
pub async fn check_local_port(host: String, port: u16, timeout_ms: Option<u64>) -> Result<bool, String> {
    use std::net::{TcpStream, ToSocketAddrs};
    use std::time::Duration;
    let h = host.trim().to_lowercase();
    if h != "127.0.0.1" && h != "localhost" && h != "::1" {
        return Err("Only localhost TCP probes are allowed.".to_string());
    }
    let addr_str = format!("{}:{}", h, port);
    let timeout = Duration::from_millis(timeout_ms.unwrap_or(600).clamp(100, 5000));
    tauri::async_runtime::spawn_blocking(move || {
        let mut addrs = match addr_str.to_socket_addrs() {
            Ok(a) => a,
            Err(_) => return false,
        };
        if let Some(addr) = addrs.next() {
            TcpStream::connect_timeout(&addr, timeout).is_ok()
        } else {
            false
        }
    })
    .await
    .map_err(|e| format!("Async task error: {}", e))
}
