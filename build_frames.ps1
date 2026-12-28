<#
.SYNOPSIS
  Extracts Desktop + Mobile WebP scroll sequences, balanced dual-vehicle smoke loop,
  and 4-color 360° turntable WebP frames (car360_0..3 & bike360_0..3) from Google Flow MP4s.
.EXAMPLE
  .\build_frames.ps1 -VideoDir ".\flow_videos"
#>
param(
  [string]$VideoDir = "$PSScriptRoot\flow_videos"
)

$ErrorActionPreference = "Stop"
$root = $PSScriptRoot
$mainDir  = Join-Path $root "media\frames\main"
$mainMDir = Join-Path $root "media\frames\main_m"
$vidOut   = Join-Path $root "media\video"

foreach ($d in @($mainDir, $mainMDir, $vidOut)) {
  New-Item -ItemType Directory -Force -Path $d | Out-Null
}

$v1 = Join-Path $VideoDir "v1_wash.mp4"
$v2 = Join-Path $VideoDir "v2_detail_coat.mp4"
$v3 = Join-Path $VideoDir "v3_flash_wrap.mp4"
$v4 = Join-Path $VideoDir "v4_smoke_loop.mp4"

$manifest = [ordered]@{
  mainFrames     = 0
  mainDir        = "media/frames/main"
  mainDirMobile  = "media/frames/main_m"
  car360Frames   = 0
  car360Dir      = "media/frames/car360_0"
  car360ByColor  = @(0, 0, 0, 0)
  bike360Frames  = 0
  bike360Dir     = "media/frames/bike360_0"
  bike360ByColor = @(0, 0, 0, 0)
  hasSmokeVideo  = $false
  smokeVideoMp4  = "media/video/hero_smoke.mp4"
  smokeVideoWebm = "media/video/hero_smoke.webm"
}

if ((Test-Path $v1) -and (Test-Path $v2) -and (Test-Path $v3)) {
  Write-Host "==> Extracting main scroll sequence (v1 + v2 + v3)..."
  Remove-Item "$mainDir\*.webp", "$mainMDir\*.webp" -ErrorAction SilentlyContinue
  $fDesk = "[0:v]scale=1280:720:flags=lanczos,fps=10,setpts=PTS-STARTPTS[a];[1:v]scale=1280:720:flags=lanczos,fps=10,setpts=PTS-STARTPTS[b];[2:v]scale=1280:720:flags=lanczos,fps=10,setpts=PTS-STARTPTS[c];[a][b][c]concat=n=3:v=1:a=0[out]"
  $fMob  = "[0:v]scale=854:480:flags=lanczos,fps=10,setpts=PTS-STARTPTS[a];[1:v]scale=854:480:flags=lanczos,fps=10,setpts=PTS-STARTPTS[b];[2:v]scale=854:480:flags=lanczos,fps=10,setpts=PTS-STARTPTS[c];[a][b][c]concat=n=3:v=1:a=0[out]"
  ffmpeg -y -loglevel warning -i $v1 -i $v2 -i $v3 -filter_complex $fDesk -map "[out]" -start_number 0 -c:v libwebp -quality 80 "$mainDir\f_%04d.webp"
  ffmpeg -y -loglevel warning -i $v1 -i $v2 -i $v3 -filter_complex $fMob  -map "[out]" -start_number 0 -c:v libwebp -quality 75 "$mainMDir\f_%04d.webp"
  $manifest.mainFrames = (Get-ChildItem "$mainDir\f_*.webp").Count
}

if (Test-Path $v4) {
  Write-Host "==> Encoding dual-vehicle ambient smoke loop..."
  ffmpeg -y -loglevel warning -i $v4 -an -vf "scale=1280:720:flags=lanczos" -c:v libx264 -crf 23 -preset medium -pix_fmt yuv420p -movflags +faststart "$vidOut\hero_smoke.mp4"
  ffmpeg -y -loglevel warning -i $v4 -an -vf "scale=1280:720:flags=lanczos" -c:v libvpx-vp9 -crf 32 -b:v 0 -deadline good -cpu-used 4 -row-mt 1 "$vidOut\hero_smoke.webm"
  $manifest.hasSmokeVideo = $true
}

for ($i = 0; $i -lt 4; $i++) {
  $cSrc = Join-Path $VideoDir "car360_$i.mp4"
  if (Test-Path $cSrc) {
    $cDir = Join-Path $root "media\frames\car360_$i"
    New-Item -ItemType Directory -Force -Path $cDir | Out-Null
    Remove-Item "$cDir\*.webp" -ErrorAction SilentlyContinue
    ffmpeg -y -loglevel warning -i $cSrc -vf "scale=1280:720:flags=lanczos,fps=9" -start_number 0 -c:v libwebp -quality 80 "$cDir\f_%04d.webp"
    $manifest.car360ByColor[$i] = (Get-ChildItem "$cDir\f_*.webp").Count
  }

  $bSrc = Join-Path $VideoDir "bike360_$i.mp4"
  if (Test-Path $bSrc) {
    $bDir = Join-Path $root "media\frames\bike360_$i"
    New-Item -ItemType Directory -Force -Path $bDir | Out-Null
    Remove-Item "$bDir\*.webp" -ErrorAction SilentlyContinue
    ffmpeg -y -loglevel warning -i $bSrc -vf "scale=1280:720:flags=lanczos,fps=9" -start_number 0 -c:v libwebp -quality 80 "$bDir\f_%04d.webp"
    $manifest.bike360ByColor[$i] = (Get-ChildItem "$bDir\f_*.webp").Count
  }
}

$manifest.car360Frames  = $manifest.car360ByColor[0]
$manifest.bike360Frames = $manifest.bike360ByColor[0]
$manifest | ConvertTo-Json -Depth 4 | Set-Content -Path (Join-Path $root "media\manifest.json") -Encoding UTF8
Write-Host "==> Manifest updated successfully!"
