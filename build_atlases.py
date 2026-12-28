"""
Builds iOS Safari / WebKit 100%-safe WebP Sprite Atlases (every sheet strictly <= 1920x1800 < 2048px!).
- Mobile Main : 200 frames (8.33fps) @ 448x252 -> 10 sheets of 4x5 (1792x1260, ~2.4 MB total)
- Mobile Smoke: 32 frames            @ 448x252 -> 2 sheets of 4x4  (1792x1008, ~420 KB total)
- Mobile 360  : 40 frames/color      @ 448x252 -> 2 sheets of 4x5  (1792x1260, ~440 KB/color)
- Desktop Main: 240 frames (10fps)   @ 800x450 -> 30 sheets of 2x4 (1600x1800, <2048px for macOS Safari too!)
- Desktop 360 : 56 frames/color      @ 800x450 -> 7 sheets of 2x4  (1600x1800, <2048px)
"""
import json
import os
import subprocess
import tempfile
from PIL import Image, ImageFilter

PROJ = r"C:\Users\user\.gemini\antigravity\scratch\apexline-tw"
VDIR = os.path.join(PROJ, "flow_videos")
ATLAS_ROOT = os.path.join(PROJ, "media", "atlas")


def run_ffmpeg(args):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *args], check=True)


def scrub_v2_hood_dot(im):
    w, h = im.size
    px = im.load()
    hits = []
    for y in range(int(h * 0.35), int(h * 0.72)):
        for x in range(int(w * 0.50), int(w * 0.95)):
            r, g, b = px[x, y]
            if r > 90 and (r - b) > 18 and (r - g) > 4:
                hits.append((x, y))
    if 4 <= len(hits) <= 3000:
        xs = [t[0] for t in hits]
        ys = [t[1] for t in hits]
        bx0, bx1 = max(2, min(xs) - 6), min(w - 3, max(xs) + 6)
        by0, by1 = max(2, min(ys) - 6), min(h - 3, max(ys) + 6)
        if (bx1 - bx0) < int(w * 0.12) and (by1 - by0) < int(h * 0.12):
            border = (
                [px[x, max(0, by0 - 2)] for x in range(bx0, bx1 + 1)]
                + [px[x, min(h - 1, by1 + 2)] for x in range(bx0, bx1 + 1)]
            )
            ar = sum(c[0] for c in border) // len(border)
            ag = sum(c[1] for c in border) // len(border)
            ab = sum(c[2] for c in border) // len(border)
            for y in range(by0, by1 + 1):
                for x in range(bx0, bx1 + 1):
                    r, g, b = px[x, y]
                    edge = min(x - bx0, bx1 - x, y - by0, by1 - y)
                    a = 1.0 if edge >= 3 else (edge + 1) / 4.0
                    px[x, y] = (
                        int(r * (1 - a) + ar * a),
                        int(g * (1 - a) + ag * a),
                        int(b * (1 - a) + ab * a),
                    )
            crop = im.crop((bx0 - 2, by0 - 2, bx1 + 3, by1 + 3)).filter(ImageFilter.GaussianBlur(1.2))
            im.paste(crop, (bx0 - 2, by0 - 2))
    return im


def scrub_car_crest(im):
    w, h = im.size
    px = im.load()
    hits = []
    for y in range(int(h * 0.50), int(h * 0.70)):
        for x in range(int(w * 0.18), int(w * 0.82)):
            r, g, b = px[x, y]
            if r > 65 and (r - b) > 20 and (g - b) > 10 and (r - g) < 55:
                hits.append((x, y))
    if not hits:
        return im
    best = []
    step_pts = hits[:: max(1, len(hits) // 40)]
    for cx, cy in step_pts:
        cl = [pt for pt in hits if abs(pt[0] - cx) <= 14 and abs(pt[1] - cy) <= 12]
        if len(cl) > len(best):
            best = cl
    if 3 <= len(best) <= 450:
        xs = [t[0] for t in best]
        ys = [t[1] for t in best]
        bx0, bx1 = max(2, min(xs) - 5), min(w - 3, max(xs) + 5)
        by0, by1 = max(2, min(ys) - 5), min(h - 3, max(ys) + 5)
        if (bx1 - bx0) <= 38 and (by1 - by0) <= 32:
            for y in range(by0, by1 + 1):
                ty = (y - by0) / max(1, (by1 - by0))
                left = px[bx0 - 2, y]
                right = px[bx1 + 2, y]
                for x in range(bx0, bx1 + 1):
                    tx = (x - bx0) / max(1, (bx1 - bx0))
                    top = px[x, by0 - 2]
                    bot = px[x, by1 + 2]
                    ir = int(((left[0] * (1 - tx) + right[0] * tx) + (top[0] * (1 - ty) + bot[0] * ty)) * 0.5)
                    ig = int(((left[1] * (1 - tx) + right[1] * tx) + (top[1] * (1 - ty) + bot[1] * ty)) * 0.5)
                    ib = int(((left[2] * (1 - tx) + right[2] * tx) + (top[2] * (1 - ty) + bot[2] * ty)) * 0.5)
                    edge = min(x - bx0, bx1 - x, y - by0, by1 - y)
                    a = 1.0 if edge >= 3 else (edge + 1) / 4.0
                    r, g, b = px[x, y]
                    px[x, y] = (int(r * (1 - a) + ir * a), int(g * (1 - a) + ig * a), int(b * (1 - a) + ib * a))
            crop = im.crop((bx0 - 2, by0 - 2, bx1 + 3, by1 + 3)).filter(ImageFilter.GaussianBlur(0.8))
            im.paste(crop, (bx0 - 2, by0 - 2))
    return im


def pack_frames_to_sheets(frame_paths, out_dir, cols, rows, tile_w, tile_h, quality=78):
    os.makedirs(out_dir, exist_ok=True)
    for f in os.listdir(out_dir):
        if f.endswith(".webp"):
            os.remove(os.path.join(out_dir, f))

    per_sheet = cols * rows
    total = len(frame_paths)
    sheets = (total + per_sheet - 1) // per_sheet
    sheet_w, sheet_h = cols * tile_w, rows * tile_h
    assert sheet_w <= 2048 and sheet_h <= 2048, f"Sheet exceeds iOS 2048px limit: {sheet_w}x{sheet_h}"

    for s in range(sheets):
        canvas = Image.new("RGB", (sheet_w, sheet_h), (5, 7, 12))
        for k in range(per_sheet):
            idx = s * per_sheet + k
            if idx >= total:
                break
            im = Image.open(frame_paths[idx]).convert("RGB")
            if im.size != (tile_w, tile_h):
                im = im.resize((tile_w, tile_h), Image.Resampling.LANCZOS)
            r = k // cols
            c = k % cols
            canvas.paste(im, (c * tile_w, r * tile_h))
        out_path = os.path.join(out_dir, f"s_{s:02d}.webp")
        canvas.save(out_path, "WEBP", quality=quality, method=4)

    total_bytes = sum(os.path.getsize(os.path.join(out_dir, f)) for f in os.listdir(out_dir) if f.endswith(".webp"))
    return {
        "dir": os.path.relpath(out_dir, PROJ).replace("\\", "/"),
        "frames": total,
        "sheets": sheets,
        "cols": cols,
        "rows": rows,
        "tileW": tile_w,
        "tileH": tile_h,
        "kb": round(total_bytes / 1024),
    }


def sample_evenly(paths, target_n):
    n = len(paths)
    if n <= target_n:
        return paths
    return [paths[int(round(i * (n - 1) / (target_n - 1)))] for i in range(target_n)]


def main():
    os.makedirs(ATLAS_ROOT, exist_ok=True)

    with tempfile.TemporaryDirectory() as tmp:
        # 1. Main scroll frames (240 frames @ 10fps -> 200 mobile / 240 desktop)
        print("Extracting 240 main scroll frames (10fps)...")
        main_tmp = os.path.join(tmp, "main")
        os.makedirs(main_tmp)
        flt = (
            "[0:v]scale=800:450:flags=lanczos,fps=10,setpts=PTS-STARTPTS[a];"
            "[1:v]scale=800:450:flags=lanczos,fps=10,setpts=PTS-STARTPTS[b];"
            "[2:v]scale=800:450:flags=lanczos,fps=10,setpts=PTS-STARTPTS[c];"
            "[a][b][c]concat=n=3:v=1:a=0[out]"
        )
        run_ffmpeg([
            "-i", os.path.join(VDIR, "v1_wash.mp4"),
            "-i", os.path.join(VDIR, "v2_detail_coat.mp4"),
            "-i", os.path.join(VDIR, "v3_flash_wrap.mp4"),
            "-filter_complex", flt, "-map", "[out]",
            "-start_number", "0", os.path.join(main_tmp, "f_%04d.png"),
        ])
        main_paths = sorted(os.path.join(main_tmp, f) for f in os.listdir(main_tmp) if f.endswith(".png"))
        for idx in range(94, min(142, len(main_paths))):
            im = Image.open(main_paths[idx]).convert("RGB")
            scrub_v2_hood_dot(im).save(main_paths[idx])

        main_m = pack_frames_to_sheets(sample_evenly(main_paths, 200), os.path.join(ATLAS_ROOT, "main_m"), cols=4, rows=5, tile_w=448, tile_h=252, quality=76)
        main_d = pack_frames_to_sheets(main_paths, os.path.join(ATLAS_ROOT, "main_d"), cols=2, rows=4, tile_w=800, tile_h=450, quality=80)
        print(f"Main Mobile : {main_m['frames']}f in {main_m['sheets']} sheets 1792x1260 ({main_m['kb']} KB)")
        print(f"Main Desktop: {main_d['frames']}f in {main_d['sheets']} sheets 1600x1800 ({main_d['kb']} KB)")

        # 2. Mobile 32-frame smoke loop (2 sheets of 4x4 @ 448x252 = 1792x1008)
        smoke_tmp = os.path.join(tmp, "smoke")
        os.makedirs(smoke_tmp)
        run_ffmpeg([
            "-i", os.path.join(VDIR, "v4_smoke_loop.mp4"),
            "-vf", "scale=448:252:flags=lanczos,fps=4",
            "-start_number", "0", os.path.join(smoke_tmp, "f_%04d.png"),
        ])
        smoke_paths = sorted(os.path.join(smoke_tmp, f) for f in os.listdir(smoke_tmp) if f.endswith(".png"))
        smoke_m = pack_frames_to_sheets(sample_evenly(smoke_paths, 32), os.path.join(ATLAS_ROOT, "smoke_m"), cols=4, rows=4, tile_w=448, tile_h=252, quality=76)
        print(f"Smoke Mobile: {smoke_m['frames']}f in {smoke_m['sheets']} sheets 1792x1008 ({smoke_m['kb']} KB)")

        # 3. All 8 360° color sets directly from flow_videos/ (scrubbing car0..2 hood crest)
        car_m_list, car_d_list = [], []
        bike_m_list, bike_d_list = [], []

        for veh, m_list, d_list in [("car", car_m_list, car_d_list), ("bike", bike_m_list, bike_d_list)]:
            for c in range(4):
                v_tmp = os.path.join(tmp, f"{veh}_{c}")
                os.makedirs(v_tmp)
                run_ffmpeg([
                    "-i", os.path.join(VDIR, f"{veh}360_{c}.mp4"),
                    "-vf", "scale=800:450:flags=lanczos,fps=7",
                    "-start_number", "0", os.path.join(v_tmp, "f_%04d.png"),
                ])
                all_f = sorted(os.path.join(v_tmp, f) for f in os.listdir(v_tmp) if f.endswith(".png"))
                if veh == "car" and c in (0, 1, 2):
                    for fp in all_f:
                        im = Image.open(fp).convert("RGB")
                        scrub_car_crest(im).save(fp)

                info_m = pack_frames_to_sheets(sample_evenly(all_f, 40), os.path.join(ATLAS_ROOT, f"{veh}360_{c}_m"), cols=4, rows=5, tile_w=448, tile_h=252, quality=76)
                info_d = pack_frames_to_sheets(sample_evenly(all_f, 56), os.path.join(ATLAS_ROOT, f"{veh}360_{c}_d"), cols=2, rows=4, tile_w=800, tile_h=450, quality=80)
                m_list.append(info_m)
                d_list.append(info_d)
                print(f"{veh}360_{c}: mobile={info_m['sheets']}s ({info_m['kb']} KB) | desktop={info_d['sheets']}s ({info_d['kb']} KB)")

    manifest = {
        "version": 5,
        "main": {"desktop": main_d, "mobile": main_m},
        "smokeMobile": smoke_m,
        "car360": {"desktop": car_d_list, "mobile": car_m_list},
        "bike360": {"desktop": bike_d_list, "mobile": bike_m_list},
        "hasSmokeVideo": True,
        "smokeVideoMp4": "media/video/hero_smoke.mp4",
        "smokeVideoWebm": "media/video/hero_smoke.webm",
    }
    with open(os.path.join(PROJ, "media", "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
    print("Wrote iOS-safe v5 manifest.json successfully!")


if __name__ == "__main__":
    main()
