#!/bin/bash
# post.sh <frames> <caps> <audio.wav> <out.mp4> : 24fps, הגדלה ל-1080x1920, ניקוי רעש עדין, גרעין, תוויות קצרות וסאונד
F=$1; C=$2; A=$3; O=$4
cap(){ # מספר קלט, התחלה, סוף, גובה
 echo "[$1]format=rgba,fade=t=in:st=$2:d=0.18:alpha=1,fade=t=out:st=$(echo "$3-0.18"|bc -l):d=0.18:alpha=1[c$1];"; }
ffmpeg -nostdin -loglevel error -y -framerate 24 -i $F/%05d.jpg -i $A \
 -loop 1 -t 17 -i $C/a.png -loop 1 -t 17 -i $C/b.png -loop 1 -t 17 -i $C/c.png -loop 1 -t 17 -i $C/d.png -loop 1 -t 17 -i $C/e.png -loop 1 -t 17 -i $C/f.png \
 -filter_complex "[0]hqdn3d=1.2:1.2:2.5:2.5,scale=1080:1920:flags=lanczos,unsharp=5:5:0.45,noise=alls=3:allf=t,format=yuv420p[v0];
$(cap 2 1.15 2.75)$(cap 3 3.0 4.35)$(cap 4 4.6 6.3)$(cap 5 6.6 7.9)$(cap 6 8.4 9.85)$(cap 7 11.2 12.9)
[v0][c2]overlay=0:'1430+26*exp(-14*(t-1.15))':enable='between(t,1.15,2.75)'[v1];[v1][c3]overlay=0:'90+26*exp(-14*(t-3.0))':enable='between(t,3.0,4.35)'[v2];
[v2][c4]overlay=0:'1430+26*exp(-14*(t-4.6))':enable='between(t,4.6,6.3)'[v3];[v3][c5]overlay=0:'1430+26*exp(-14*(t-6.6))':enable='between(t,6.6,7.9)'[v4];
[v4][c6]overlay=0:'150+26*exp(-14*(t-8.4))':enable='between(t,8.4,9.85)'[v5];[v5][c7]overlay=0:'90+26*exp(-14*(t-11.2))':enable='between(t,11.2,12.9)'[v]" \
 -map "[v]" -map 1:a -t 16.5 -c:v libx264 -crf 18 -preset medium -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart $O
