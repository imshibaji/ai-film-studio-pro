use serde::Serialize;
use std::process::Command;

#[derive(Serialize, Debug, Clone)]
pub struct SystemMetrics {
    pub cpu_percent: Option<f64>,
    pub ram_used_gb: Option<f64>,
    pub ram_total_gb: Option<f64>,
    pub ram_percent: Option<f64>,
    pub disk_free_gb: Option<f64>,
    pub disk_total_gb: Option<f64>,
}

fn round1(v: f64) -> f64 {
    (v * 10.0).round() / 10.0
}

fn run_stdout(prog: &str, args: &[&str]) -> Option<String> {
    let out = Command::new(prog).args(args).output().ok()?;
    if !out.status.success() {
        return None;
    }
    Some(String::from_utf8_lossy(&out.stdout).trim().to_string())
}

#[cfg(target_os = "macos")]
fn collect_metrics() -> SystemMetrics {
    let cores = run_stdout("sysctl", &["-n", "hw.ncpu"])
        .and_then(|s| s.parse::<f64>().ok())
        .filter(|&c| c > 0.0)
        .unwrap_or(1.0);

    let cpu_percent = run_stdout("sh", &["-c", "ps -A -o %cpu | awk '{s+=$1} END {print s}'"])
        .and_then(|s| s.parse::<f64>().ok())
        .map(|raw| round1((raw / cores).clamp(0.0, 100.0)));

    let total_bytes = run_stdout("sysctl", &["-n", "hw.memsize"])
        .and_then(|s| s.parse::<f64>().ok())
        .filter(|&b| b > 0.0);

    let ram_used_bytes = run_stdout("vm_stat", &[]).and_then(|txt| {
        let mut page_size: f64 = 4096.0;
        let mut active: f64 = 0.0;
        let mut wired: f64 = 0.0;
        let mut compressed: f64 = 0.0;
        for line in txt.lines() {
            if line.contains("page size of") {
                if let Some(num) = line
                    .split("page size of")
                    .nth(1)
                    .and_then(|r| r.split_whitespace().next())
                    .and_then(|n| n.parse::<f64>().ok())
                {
                    page_size = num;
                }
            } else if line.starts_with("Pages active:") {
                active = parse_vm_pages(line);
            } else if line.starts_with("Pages wired down:") {
                wired = parse_vm_pages(line);
            } else if line.starts_with("Pages occupied by compressor:") {
                compressed = parse_vm_pages(line);
            }
        }
        let used = (active + wired + compressed) * page_size;
        if used > 0.0 {
            Some(used)
        } else {
            None
        }
    });

    let (ram_used_gb, ram_total_gb, ram_percent) = match (ram_used_bytes, total_bytes) {
        (Some(used), Some(total)) if total > 0.0 => {
            let gb = 1024.0 * 1024.0 * 1024.0;
            (
                Some(round1(used / gb)),
                Some(round1(total / gb)),
                Some(round1(((used / total) * 100.0).clamp(0.0, 100.0))),
            )
        }
        _ => (None, total_bytes.map(|t| round1(t / (1024.0 * 1024.0 * 1024.0))), None),
    };

    let (disk_free_gb, disk_total_gb) = parse_df_k("/");

    SystemMetrics {
        cpu_percent,
        ram_used_gb,
        ram_total_gb,
        ram_percent,
        disk_free_gb,
        disk_total_gb,
    }
}

#[cfg(target_os = "macos")]
fn parse_vm_pages(line: &str) -> f64 {
    line.split(':')
        .nth(1)
        .map(|s| s.trim().trim_end_matches('.'))
        .and_then(|s| s.parse::<f64>().ok())
        .unwrap_or(0.0)
}

#[cfg(target_os = "linux")]
fn collect_metrics() -> SystemMetrics {
    let cores = run_stdout("nproc", &[])
        .and_then(|s| s.parse::<f64>().ok())
        .filter(|&c| c > 0.0)
        .unwrap_or(1.0);

    let cpu_percent = run_stdout("sh", &["-c", "ps -A -o %cpu | awk '{s+=$1} END {print s}'"])
        .and_then(|s| s.parse::<f64>().ok())
        .map(|raw| round1((raw / cores).clamp(0.0, 100.0)));

    let meminfo = std::fs::read_to_string("/proc/meminfo").ok();
    let (ram_used_gb, ram_total_gb, ram_percent) = if let Some(txt) = meminfo {
        let mut total_kb: Option<f64> = None;
        let mut avail_kb: Option<f64> = None;
        for line in txt.lines() {
            if line.starts_with("MemTotal:") {
                total_kb = line.split_whitespace().nth(1).and_then(|v| v.parse::<f64>().ok());
            } else if line.starts_with("MemAvailable:") {
                avail_kb = line.split_whitespace().nth(1).and_then(|v| v.parse::<f64>().ok());
            }
        }
        match (total_kb, avail_kb) {
            (Some(t), Some(a)) if t > 0.0 => {
                let used = (t - a).max(0.0);
                let gb = 1024.0 * 1024.0;
                (
                    Some(round1(used / gb)),
                    Some(round1(t / gb)),
                    Some(round1(((used / t) * 100.0).clamp(0.0, 100.0))),
                )
            }
            _ => (None, None, None),
        }
    } else {
        (None, None, None)
    };

    let (disk_free_gb, disk_total_gb) = parse_df_k("/");

    SystemMetrics {
        cpu_percent,
        ram_used_gb,
        ram_total_gb,
        ram_percent,
        disk_free_gb,
        disk_total_gb,
    }
}

#[cfg(any(target_os = "macos", target_os = "linux"))]
fn parse_df_k(mount: &str) -> (Option<f64>, Option<f64>) {
    let out = match run_stdout("df", &["-k", mount]) {
        Some(o) => o,
        None => return (None, None),
    };
    let line = match out.lines().nth(1) {
        Some(l) => l,
        None => return (None, None),
    };
    let cols: Vec<&str> = line.split_whitespace().collect();
    if cols.len() < 4 {
        return (None, None);
    }
    let total_kb = cols[1].parse::<f64>().ok();
    let avail_kb = cols[3].parse::<f64>().ok();
    let gb = 1024.0 * 1024.0;
    (
        avail_kb.map(|a| round1(a / gb)),
        total_kb.map(|t| round1(t / gb)),
    )
}

#[cfg(target_os = "windows")]
fn collect_metrics() -> SystemMetrics {
    let script = r#"
$cpu = (Get-CimInstance Win32_Processor | Measure-Object -Property LoadPercentage -Average).Average;
$os = Get-CimInstance Win32_OperatingSystem;
$disk = Get-CimInstance Win32_LogicalDisk -Filter "DeviceID='C:'";
$totalRam = $os.TotalVisibleMemorySize / 1MB;
$freeRam = $os.FreePhysicalMemory / 1MB;
$usedRam = $totalRam - $freeRam;
$freeDisk = if ($disk) { $disk.FreeSpace / 1GB } else { 0 };
$totalDisk = if ($disk) { $disk.Size / 1GB } else { 0 };
Write-Output ("{0}|{1}|{2}|{3}|{4}" -f $cpu, $usedRam, $totalRam, $freeDisk, $totalDisk)
"#;
    let out = run_stdout("powershell", &["-NoProfile", "-Command", script]);
    if let Some(txt) = out {
        let parts: Vec<&str> = txt.trim().split('|').collect();
        if parts.len() == 5 {
            let cpu = parts[0].parse::<f64>().ok().map(|v| round1(v.clamp(0.0, 100.0)));
            let used = parts[1].parse::<f64>().ok();
            let total = parts[2].parse::<f64>().ok();
            let free_d = parts[3].parse::<f64>().ok().map(round1);
            let total_d = parts[4].parse::<f64>().ok().map(round1);
            let pct = match (used, total) {
                (Some(u), Some(t)) if t > 0.0 => Some(round1(((u / t) * 100.0).clamp(0.0, 100.0))),
                _ => None,
            };
            return SystemMetrics {
                cpu_percent: cpu,
                ram_used_gb: used.map(round1),
                ram_total_gb: total.map(round1),
                ram_percent: pct,
                disk_free_gb: free_d,
                disk_total_gb: total_d,
            };
        }
    }
    SystemMetrics {
        cpu_percent: None,
        ram_used_gb: None,
        ram_total_gb: None,
        ram_percent: None,
        disk_free_gb: None,
        disk_total_gb: None,
    }
}

#[tauri::command]
pub fn get_system_metrics() -> SystemMetrics {
    collect_metrics()
}
