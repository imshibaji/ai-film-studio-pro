import { TimelineClip } from "../types/studio";

export interface FfmpegExportOptions {
  projectName: string;
  outputFile: string;
  width: number;
  height: number;
  fps: number;
  crf: number;
}

function escapeDrawText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/:/g, "\\:")
    .replace(/'/g, "\\'")
    .replace(/\n/g, " ");
}

/**
 * Generates an executable FFmpeg shell script (`assemble_film.sh`) from the multi-track NLE timeline.
 * Tracks supported: V2 (Overlay/B-Roll), V1 (Main Video), A1 (Voiceover), A2 (SFX), A3 (Music), T1 (Titles).
 */
export function generateAssembleFilmScript(
  clips: TimelineClip[],
  options: FfmpegExportOptions
): string {
  const safeSlug =
    options.projectName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "") || "film_project";

  const v1Clips = clips
    .filter((c) => c.track === "V1")
    .sort((a, b) => a.startSec - b.startSec);
  const v2Clips = clips
    .filter((c) => c.track === "V2")
    .sort((a, b) => a.startSec - b.startSec);
  const a1Clips = clips
    .filter((c) => c.track === "A1")
    .sort((a, b) => a.startSec - b.startSec);
  const a2Clips = clips
    .filter((c) => c.track === "A2")
    .sort((a, b) => a.startSec - b.startSec);
  const a3Clips = clips
    .filter((c) => c.track === "A3")
    .sort((a, b) => a.startSec - b.startSec);
  const t1Clips = clips
    .filter((c) => c.track === "T1")
    .sort((a, b) => a.startSec - b.startSec);

  const totalDuration = Math.max(
    5,
    ...clips.map((c) => c.startSec + c.durationSec)
  );

  const lines: string[] = [
    "#!/usr/bin/env bash",
    "set -euo pipefail",
    "",
    `# AI Film Studio Pro v1.0.23 — Auto-generated assemble_film.sh`,
    `# Project: ${options.projectName}`,
    `# Resolution: ${options.width}x${options.height} @ ${options.fps}fps | Duration: ${totalDuration.toFixed(1)}s`,
    "",
    `OUTPUT="${options.outputFile || `${safeSlug}_final.mp4`}"`,
    `WORK_TMP="./_build_${safeSlug}"`,
    `mkdir -p "$WORK_TMP"`,
    "",
    'FFMPEG_BIN="${FFMPEG_BIN:-ffmpeg}"',
    'FFPROBE_BIN="${FFPROBE_BIN:-ffprobe}"',
    'command -v "$FFMPEG_BIN" >/dev/null 2>&1 || [ -x "$FFMPEG_BIN" ] || { echo "Error: ffmpeg is required. Open the FFmpeg button in the header to install built-in FFmpeg." >&2; exit 1; }',
    "",
  ];

  // Track manifest comments
  lines.push("# --- Timeline Track Manifest ---");
  lines.push(`# V1 (Main Video): ${v1Clips.length} clip(s)`);
  lines.push(`# V2 (B-Roll/Overlay): ${v2Clips.length} clip(s)`);
  lines.push(`# A1 (Voiceover): ${a1Clips.length} clip(s)`);
  lines.push(`# A2 (SFX): ${a2Clips.length} clip(s)`);
  lines.push(`# A3 (Music Bed): ${a3Clips.length} clip(s)`);
  lines.push(`# T1 (Titles/Subtitles): ${t1Clips.length} clip(s)`);
  lines.push("");

  // Step 1: Collect inputs
  const inputs: string[] = [];
  const inputComments: string[] = [];

  // Base black canvas so timeline always renders even with gaps or missing media placeholders
  inputs.push(
    `-f lavfi -t ${totalDuration.toFixed(2)} -i "color=c=#071017:s=${options.width}x${options.height}:r=${options.fps}"`
  );
  inputComments.push("# [0] Base canvas");

  const clipInputIndex = new Map<string, number>();

  const mediaTracks = [...v1Clips, ...v2Clips, ...a1Clips, ...a2Clips, ...a3Clips];
  mediaTracks.forEach((clip) => {
    const idx = inputs.length;
    clipInputIndex.set(clip.id, idx);
    inputs.push(`-i "${clip.sourcePath}"`);
    inputComments.push(
      `# [${idx}] ${clip.track} | ${clip.name} (${clip.startSec.toFixed(1)}s - ${(clip.startSec + clip.durationSec).toFixed(1)}s)`
    );
  });

  lines.push("# Inputs");
  lines.push(...inputComments);
  lines.push("");

  // Step 2: Build filter_complex graph
  const filterSteps: string[] = [];
  let lastVideoLabel = "0:v";

  v1Clips.forEach((clip, i) => {
    const idx = clipInputIndex.get(clip.id);
    if (idx === undefined) return;
    const endSec = clip.startSec + clip.durationSec;
    const prepLabel = `v1_p${i}`;
    const outLabel = `v1_o${i}`;
    filterSteps.push(
      `[${idx}:v]trim=0:${clip.durationSec.toFixed(2)},setpts=PTS-STARTPTS+${clip.startSec.toFixed(2)}/TB,scale=${options.width}:${options.height}:force_original_aspect_ratio=decrease,pad=${options.width}:${options.height}:(ow-iw)/2:(oh-ih)/2,fps=${options.fps}[${prepLabel}]`
    );
    filterSteps.push(
      `[${lastVideoLabel}][${prepLabel}]overlay=enable='between(t,${clip.startSec.toFixed(2)},${endSec.toFixed(2)})':eof_action=pass[${outLabel}]`
    );
    lastVideoLabel = outLabel;
  });

  v2Clips.forEach((clip, i) => {
    const idx = clipInputIndex.get(clip.id);
    if (idx === undefined) return;
    const endSec = clip.startSec + clip.durationSec;
    const prepLabel = `v2_p${i}`;
    const outLabel = `v2_o${i}`;
    const alpha = Math.max(0.05, Math.min(1, clip.opacity / 100)).toFixed(2);
    filterSteps.push(
      `[${idx}:v]trim=0:${clip.durationSec.toFixed(2)},setpts=PTS-STARTPTS+${clip.startSec.toFixed(2)}/TB,scale=iw*0.45:-1,format=rgba,colorchannelmixer=aa=${alpha}[${prepLabel}]`
    );
    filterSteps.push(
      `[${lastVideoLabel}][${prepLabel}]overlay=W-w-36:36:enable='between(t,${clip.startSec.toFixed(2)},${endSec.toFixed(2)})':eof_action=pass[${outLabel}]`
    );
    lastVideoLabel = outLabel;
  });

  t1Clips.forEach((clip, i) => {
    const endSec = clip.startSec + clip.durationSec;
    const outLabel = `t1_o${i}`;
    const textVal = escapeDrawText(clip.overlayText || clip.name);
    filterSteps.push(
      `[${lastVideoLabel}]drawtext=text='${textVal}':fontcolor=white:fontsize=46:box=1:boxcolor=black@0.55:boxborderw=14:x=(w-text_w)/2:y=h-th-72:enable='between(t,${clip.startSec.toFixed(2)},${endSec.toFixed(2)})'[${outLabel}]`
    );
    lastVideoLabel = outLabel;
  });

  // Audio mixing across A1, A2, A3
  const audioLabels: string[] = [];
  const audioClips = [...a1Clips, ...a2Clips, ...a3Clips];
  audioClips.forEach((clip, i) => {
    const idx = clipInputIndex.get(clip.id);
    if (idx === undefined) return;
    const label = `a_m${i}`;
    const vol = Math.max(0, clip.volume / 100).toFixed(2);
    const delayMs = Math.round(clip.startSec * 1000);
    filterSteps.push(
      `[${idx}:a]atrim=0:${clip.durationSec.toFixed(2)},adelay=${delayMs}|${delayMs},volume=${vol}[${label}]`
    );
    audioLabels.push(`[${label}]`);
  });

  let finalAudioArg = "-an";
  if (audioLabels.length > 0) {
    filterSteps.push(
      `${audioLabels.join("")}amix=inputs=${audioLabels.length}:duration=longest:dropout_transition=2[aout]`
    );
    finalAudioArg = `-map "[aout]" -c:a aac -b:a 192k`;
  }

  lines.push("# Render command");
  lines.push("\"$FFMPEG_BIN\" -y \\");
  inputs.forEach((inp) => {
    lines.push(`  ${inp} \\`);
  });

  if (filterSteps.length > 0) {
    lines.push(`  -filter_complex "${filterSteps.join("; ")}" \\`);
    lines.push(`  -map "[${lastVideoLabel}]" ${finalAudioArg} \\`);
  } else {
    lines.push(`  -map 0:v ${finalAudioArg} \\`);
  }

  lines.push(
    `  -t ${totalDuration.toFixed(2)} -c:v libx264 -preset medium -crf ${options.crf} -pix_fmt yuv420p -movflags +faststart "$OUTPUT"`
  );
  lines.push("");
  lines.push(`echo "Done! Exported final render to: $OUTPUT"`);
  lines.push("");
  lines.push("# Optional: Extract last frame for next AI shot continuity");
  lines.push(`# "$FFMPEG_BIN" -y -sseof -0.1 -i "$OUTPUT" -update 1 -q:v 1 "${safeSlug}_last_frame.png"`);

  return lines.join("\n");
}


export interface FfmpegPreset {
  id: string;
  label: string;
  description: string;
  command: string;
}

export function getFfmpegPresetCommands(input = "input.mp4", output = "output.mp4"): FfmpegPreset[] {
  return [
    {
      id: "h264_cpu",
      label: "H.264 Master (CPU)",
      description: "Universal high-compatibility MP4 (libx264, CRF 20)",
      command: `ffmpeg -y -i "${input}" -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart "${output}"`,
    },
    {
      id: "h264_videotoolbox",
      label: "Apple Silicon GPU (VideoToolbox)",
      description: "Ultra-fast hardware encode on macOS M1/M2/M3/M4",
      command: `ffmpeg -y -i "${input}" -c:v h264_videotoolbox -b:v 8M -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart "${output}"`,
    },
    {
      id: "h264_nvenc",
      label: "NVIDIA GPU (NVENC)",
      description: "Fast hardware encode on Windows/Linux NVIDIA GPUs",
      command: `ffmpeg -y -i "${input}" -c:v h264_nvenc -preset p4 -cq 21 -c:a aac -b:a 192k -movflags +faststart "${output}"`,
    },
    {
      id: "reels_9_16",
      label: "Reels / Shorts 9:16",
      description: "Vertical 1080x1920 crop-pad ready for TikTok, Reels & Shorts",
      command: `ffmpeg -y -i "${input}" -vf "scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2" -c:v libx264 -crf 21 -c:a aac -b:a 192k "${output}"`,
    },
    {
      id: "extract_wav",
      label: "Extract Audio (WAV 48kHz)",
      description: "Clean uncompressed audio track for voiceover/dubbing",
      command: `ffmpeg -y -i "${input}" -vn -acodec pcm_s16le -ar 48000 -ac 2 "${output.replace(/\.[^.]+$/, ".wav")}"`,
    },
  ];
}
