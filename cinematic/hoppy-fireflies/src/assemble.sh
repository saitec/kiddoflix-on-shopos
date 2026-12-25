#!/bin/zsh
# final EXRs -> graded PNGs -> 1080p film + side-by-side against the original episode
set -e; cd "$(dirname "$0")/.."; mkdir -p exports; .venv/bin/python src/finish.py build/final build/final/png
[ $(ls build/final/png/*.png | wc -l) -eq 360 ] || { echo "not 360 frames"; exit 1; }
X="-c:v libx264 -preset slow -pix_fmt yuv420p -profile:v high -color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv -r 24 -movflags +faststart -c:a aac -ar 48000 -b:a 256k"
V="scale=1920:1080:flags=lanczos:out_color_matrix=bt709:out_range=tv,setsar=1"
ffmpeg -v error -y -framerate 24 -i build/final/png/%04d.png -i refs/film.wav -vf "$V" ${=X} -crf 14 -frames:v 360 -t 15 exports/hoppy_fireflies_15s_1080p.mp4 &
[ -f refs/source.mp4 ] && ffmpeg -v error -y -framerate 24 -i build/final/png/%04d.png -ss 80.416667 -t 15 -i refs/source.mp4 -i refs/film.wav -filter_complex "[1:v]fps=24,scale=960:540:force_original_aspect_ratio=decrease,pad=960:540:(ow-iw)/2:(oh-ih)/2,setsar=1[a];[0:v]scale=960:540:flags=lanczos,setsar=1[b];[a][b]hstack,format=yuv420p[v]" -map "[v]" -map 2:a ${=X} -crf 17 -t 15 exports/hoppy_before_after.mp4 &
wait
for f in exports/*.mp4; do ffprobe -v error -count_frames -show_entries stream=codec_name,width,height,nb_read_frames,pix_fmt,duration,sample_rate -of compact $f; done
