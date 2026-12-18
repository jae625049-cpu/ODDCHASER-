#!/usr/bin/env python3
"""Decode and signal-check every frame of a rendered MP4.

This is a deterministic media QC pass (not a semantic AI model): it decodes every source frame
and runs black-frame, freeze and scene-change detectors at reduced resolution. It catches media
integrity defects before human visual approval.
"""
from __future__ import annotations
import json
import re
import subprocess
import sys
from pathlib import Path


def fail(message: str) -> None:
    raise SystemExit(f"FULL-FRAME VISUAL QC FAILED: {message}")


def probe(path: Path) -> dict:
    p = subprocess.run(["ffprobe", "-v", "error", "-count_frames", "-show_streams", "-show_format", "-of", "json", str(path)], capture_output=True, text=True, check=True)
    data = json.loads(p.stdout)
    video = next((s for s in data["streams"] if s.get("codec_type") == "video"), None)
    audio = next((s for s in data["streams"] if s.get("codec_type") == "audio"), None)
    if not video:
        fail("no video stream found")
    if not audio:
        fail("no audio stream found")
    return {
        "width": int(video["width"]), "height": int(video["height"]),
        "fps": video.get("avg_frame_rate", "0/1"),
        "frameCount": int(video.get("nb_read_frames") or video.get("nb_frames") or 0),
        "duration": float(video.get("duration") or data["format"].get("duration") or 0),
        "codec": video.get("codec_name"),
        "audioCodec": audio.get("codec_name"),
        "audioSampleRateHz": int(audio.get("sample_rate") or 0),
        "audioChannels": int(audio.get("channels") or 0),
        "audioDuration": float(audio.get("duration") or data["format"].get("duration") or 0),
    }


def measure_audio(path: Path) -> dict:
    p = subprocess.run([
        "ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-map", "0:a:0",
        "-af", "loudnorm=I=-16:TP=-1.5:LRA=8:print_format=json", "-f", "null", "-"
    ], capture_output=True, text=True)
    if p.returncode != 0:
        fail(f"could not measure final MP4 audio: {(p.stderr or 'ffmpeg failed')[-2500:]}")
    blocks = re.findall(r"\{[^{}]*\}", p.stderr, re.S)
    if not blocks:
        fail("final MP4 audio loudness measurement returned no EBU-R128 report")
    try:
        data = json.loads(blocks[-1])
        integrated = float(data["input_i"])
        true_peak = float(data["input_tp"])
    except (KeyError, TypeError, ValueError, json.JSONDecodeError):
        fail("final MP4 audio EBU-R128 report is incomplete")
    if not -18.0 <= integrated <= -14.0:
        fail(f"final MP4 integrated loudness is {integrated:.2f} LUFS; expected -16 LUFS ±2 LU")
    if true_peak > -1.0:
        fail(f"final MP4 true peak is {true_peak:.2f} dBTP; expected <= -1 dBTP")
    return {"integratedLufs": round(integrated, 2), "truePeakDbtp": round(true_peak, 2)}


def main() -> None:
    if len(sys.argv) < 2:
        fail("usage: python tools/qc/full-frame-visual-qc.py <video.mp4> [report.json]")
    video = Path(sys.argv[1]).resolve()
    report_path = Path(sys.argv[2]).resolve() if len(sys.argv) > 2 else video.with_suffix(".full-frame-qc.json")
    if not video.is_file():
        fail(f"video not found: {video}")
    info = probe(video)
    fps_num, fps_den = (int(x) for x in info["fps"].split("/"))
    fps = fps_num / max(1, fps_den)
    expected = round(info["duration"] * fps)
    if (info["width"], info["height"], fps) != (1920, 1080, 60.0):
        fail(f"video profile is {info['width']}x{info['height']} at {fps:g} fps; expected 1920x1080 at 60 fps")
    if info["codec"] != "h264":
        fail(f"video codec is {info['codec']}; expected h264")
    if info["audioCodec"] != "aac" or info["audioSampleRateHz"] != 48000 or info["audioChannels"] != 2:
        fail(f"audio profile is {info['audioCodec']} / {info['audioSampleRateHz']} Hz / {info['audioChannels']} ch; expected AAC stereo 48 kHz")
    if abs(info["audioDuration"] - info["duration"]) > 0.10:
        fail(f"audio/video duration mismatch: {info['audioDuration']:.3f}s vs {info['duration']:.3f}s")

    audio_loudness = measure_audio(video)

    # Decode every source frame. FFmpeg performs black/freeze/scene-change analysis on each one;
    # contact-sheet and 1 fps exposure review remain separate, complementary checks.
    vf = (
        "scale=160:90:flags=area,format=gray,"
        "blackdetect=d=0.08:pix_th=0.06,"
        "freezedetect=n=-50dB:d=2.0,"
        "scdet=threshold=16"
    )
    cmd = ["ffmpeg", "-hide_banner", "-loglevel", "info", "-stats", "-threads", "4", "-i", str(video), "-vf", vf, "-an", "-sn", "-f", "null", "-"]
    p = subprocess.run(cmd, capture_output=True, text=True)
    if p.returncode != 0:
        fail((p.stderr or "ffmpeg failed")[-4000:])
    progress_frames = re.findall(r"frame=\s*(\d+)\s+fps=", p.stderr)
    decoded = int(progress_frames[-1]) if progress_frames else 0
    if decoded != expected:
        fail(f"decoded {decoded} frames; expected {expected} from {info['duration']:.3f}s at {fps:.3f} fps")

    black_runs = []
    for line in p.stderr.splitlines():
        m = re.search(r"black_start:([\d.]+) black_end:([\d.]+) black_duration:([\d.]+)", line)
        if m:
            black_runs.append({"startSeconds": float(m.group(1)), "endSeconds": float(m.group(2)), "durationSeconds": float(m.group(3))})

    freeze_events = []
    start = None
    for line in p.stderr.splitlines():
        m = re.search(r"lavfi\.freezedetect\.freeze_start:\s*([\d.]+)", line)
        if m: start = float(m.group(1))
        m = re.search(r"lavfi\.freezedetect\.freeze_end:\s*([\d.]+)", line)
        if m and start is not None:
            end = float(m.group(1))
            freeze_events.append({"startSeconds": start, "endSeconds": end, "durationSeconds": round(end-start, 3)})
            start = None
    if start is not None:
        end = info["duration"]
        freeze_events.append({"startSeconds": start, "endSeconds": end, "durationSeconds": round(end-start, 3), "continuesToEnd": True})
    scene_cuts = []
    for line in p.stderr.splitlines():
        m = re.search(r"lavfi\.scd\.score:\s*([\d.]+),\s*lavfi\.scd\.time:\s*([\d.]+)", line)
        if m: scene_cuts.append({"seconds": float(m.group(2)), "score": float(m.group(1))})

    report = {
        "tool": "ODDCHASER Full-Frame Visual QC",
        "video": str(video),
        "status": "PASS" if not black_runs else "FAIL",
        "analysis": "All source frames decoded and passed through black-frame, freeze and scene-change filters at 160x90.",
        "videoInfo": info,
        "audioLoudness": audio_loudness,
        "decodedFrames": decoded,
        "blackRuns": black_runs,
        "blackRunCount": len(black_runs),
        "freezeEventsOverTwoSeconds": freeze_events,
        "sceneChangeCandidates": scene_cuts,
        "notes": [
            "Black-frame detections are blocking; dark/bright/freeze/cut candidates are advisory because intentional night scenes, title cards and held shots can be valid.",
            "Final muxed MP4 audio is re-measured after AAC encoding; narration/background balance is separately validated from the pre-master stems.",
            "This signal pass cannot semantically judge character performance, camera composition, object intersections or facial acting; browser scene audit and human review remain required."
        ],
    }
    report_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(f"FULL-FRAME VISUAL QC — {report['status']} | {decoded} / {expected} frames decoded")
    print(f"black-runs={len(black_runs)} freeze-events={len(freeze_events)} scene-change-candidates={len(scene_cuts)}")
    print(f"Report: {report_path}")
    if black_runs:
        fail(f"detected {len(black_runs)} black intervals; see {report_path}")


if __name__ == "__main__":
    main()
