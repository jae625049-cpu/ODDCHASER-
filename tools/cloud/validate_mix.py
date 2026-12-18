"""Strict checks for the generated Episode 001 soundtrack before render assembly.

Usage: python tools/cloud/validate_mix.py <slug>
"""
from __future__ import annotations

import json
import math
import sys
import re
import subprocess
from pathlib import Path

import numpy as np
from scipy.io import wavfile

ROOT = Path(__file__).resolve().parents[2]
SR = 48_000


def fail(message: str) -> None:
    raise SystemExit(f"AUDIO MIX VALIDATION FAILED: {message}")


def main() -> None:
    if len(sys.argv) < 2:
        raise SystemExit("Usage: validate_mix.py <episode-slug>")
    slug = sys.argv[1]
    report_path = Path(sys.argv[2]).resolve() if len(sys.argv) > 2 else None
    if report_path and not report_path.is_relative_to(ROOT):
        fail("report path must stay inside the project directory")
    if not slug or any(ch not in "abcdefghijklmnopqrstuvwxyz0123456789-" for ch in slug):
        fail("slug must contain lowercase letters, digits and hyphens only")

    data_dir = ROOT / "public" / "episodes" / slug
    timing_path = data_dir / "timing.json"
    mix_path = data_dir / "mix.wav"
    if not timing_path.is_file() or not mix_path.is_file():
        fail(f"missing timing.json or mix.wav under {data_dir.relative_to(ROOT)}")

    timing = json.loads(timing_path.read_text(encoding="utf-8"))
    duration = float(timing["total"])
    expected_samples = round(duration * SR)

    sample_rate, samples = wavfile.read(mix_path)
    if sample_rate != SR:
        fail(f"sample rate is {sample_rate}; required {SR} Hz")
    if samples.ndim != 2 or samples.shape[1] != 2:
        fail(f"expected stereo audio, received shape {samples.shape}")
    if len(samples) != expected_samples:
        fail(f"sample count is {len(samples)}; expected {expected_samples} for {duration:.3f} seconds")
    if not np.isfinite(samples).all():
        fail("audio contains NaN or infinite samples")

    floating = samples.astype(np.float64)
    if samples.dtype.kind in "iu":
        full_scale = float(np.iinfo(samples.dtype).max + 1)
        clipped = int(np.count_nonzero(np.abs(floating) >= full_scale - 1))
    else:
        full_scale = 1.0
        clipped = int(np.count_nonzero(np.abs(floating) >= 1.0))
    peak = float(np.max(np.abs(floating)) / full_scale)
    rms = float(np.sqrt(np.mean(np.square(floating / full_scale))))
    peak_dbfs = 20 * math.log10(max(peak, 1e-12))
    rms_dbfs = 20 * math.log10(max(rms, 1e-12))

    if clipped:
        fail(f"found {clipped} clipped samples")
    if peak_dbfs > -0.5:
        fail(f"peak is {peak_dbfs:.2f} dBFS; required at or below -0.5 dBFS")
    if peak_dbfs < -6.0:
        fail(f"peak is {peak_dbfs:.2f} dBFS; mix is unexpectedly quiet (expected >= -6 dBFS peak; integrated loudness is checked separately)")

    # Validate actual dialogue/background balance from the pre-master stems. Independent
    # per-stem normalization is deliberately not used by the mixer, so these values represent
    # the real gains applied before the final loudness/true-peak stage.
    stems_dir = ROOT / "out" / "audio" / slug
    stem_paths = {name: stems_dir / f"{name}.wav" for name in ("vo", "music", "ambience", "sfx")}
    missing_stems = [name for name, path in stem_paths.items() if not path.is_file()]
    if missing_stems:
        fail(f"missing audio stems needed for dialogue-balance QC: {', '.join(missing_stems)}")

    def read_stem(path: Path) -> np.ndarray:
        sr, x = wavfile.read(path)
        if sr != SR or x.ndim != 2 or x.shape[1] != 2 or len(x) != expected_samples:
            fail(f"stem {path.name} must be {SR} Hz stereo and {expected_samples} samples")
        y = x.astype(np.float64)
        if x.dtype.kind in "iu":
            y /= float(np.iinfo(x.dtype).max + 1)
        return y

    vo_stem = read_stem(stem_paths["vo"])
    bg_stems = [read_stem(stem_paths[n]) for n in ("music", "ambience", "sfx")]
    background = sum(bg_stems, np.zeros_like(vo_stem))
    window = int(0.10 * SR)
    relative_levels: list[float] = []
    active_windows = 0
    for start in range(0, expected_samples - window + 1, window):
        end = start + window
        v_rms = float(np.sqrt(np.mean(np.square(vo_stem[start:end])) + 1e-15))
        if 20 * math.log10(max(v_rms, 1e-12)) < -42.0:
            continue
        b_rms = float(np.sqrt(np.mean(np.square(background[start:end])) + 1e-15))
        relative_levels.append(20 * math.log10(max(b_rms, 1e-12) / max(v_rms, 1e-12)))
        active_windows += 1
    if active_windows < 100:
        fail(f"only {active_windows} active narration windows found; cannot validate dialogue balance")
    relative_p50 = float(np.percentile(relative_levels, 50))
    relative_p90 = float(np.percentile(relative_levels, 90))
    if relative_p50 > -7.0 or relative_p90 > -3.0:
        fail(f"background masks narration: median background/voice {relative_p50:.1f} dB, p90 {relative_p90:.1f} dB; required median <= -7 dB and p90 <= -3 dB")

    # Measure the delivered soundtrack with FFmpeg's EBU-R128/true-peak meter.
    loudness = None
    try:
        measured = subprocess.run([
            "ffmpeg", "-hide_banner", "-nostats", "-i", str(mix_path),
            "-af", "loudnorm=I=-16:TP=-1.5:LRA=8:print_format=json", "-f", "null", "-"
        ], capture_output=True, text=True, check=True)
        blocks = re.findall(r"\{[^{}]*\}", measured.stderr, re.S)
        if blocks:
            loudness = json.loads(blocks[-1])
    except (OSError, subprocess.CalledProcessError, json.JSONDecodeError):
        loudness = None
    if not loudness or loudness.get("input_i") in (None, "-inf") or loudness.get("input_tp") in (None, "-inf"):
        fail("FFmpeg EBU-R128 measurement was unavailable; refusing to approve an unmeasured soundtrack")
    input_lufs = float(loudness["input_i"])
    input_true_peak = float(loudness["input_tp"])
    if not (-18.0 <= input_lufs <= -14.0):
        fail(f"integrated loudness is {input_lufs:.1f} LUFS; expected -16 LUFS ±2 LU")
    if input_true_peak > -1.0:
        fail(f"true peak is {input_true_peak:.2f} dBTP; required <= -1.0 dBTP")

    report = {
        "status": "PASS",
        "slug": slug,
        "sampleRateHz": sample_rate,
        "channels": 2,
        "samplesPerChannel": len(samples),
        "durationSeconds": round(len(samples) / sample_rate, 6),
        "peakDbfs": round(peak_dbfs, 3),
        "rmsDbfs": round(rms_dbfs, 3),
        "clippedSamples": clipped,
        "activeNarrationWindows": active_windows,
        "backgroundToVoiceMedianDb": round(relative_p50, 2),
        "backgroundToVoiceP90Db": round(relative_p90, 2),
        "integratedLufs": round(input_lufs, 2) if input_lufs is not None else None,
        "truePeakDbtp": round(input_true_peak, 2) if input_true_peak is not None else None,
    }
    rendered = json.dumps(report, indent=2)
    if report_path:
        report_path.parent.mkdir(parents=True, exist_ok=True)
        report_path.write_text(rendered + "\n", encoding="utf-8")
    print(rendered)


if __name__ == "__main__":
    main()
