#!/bin/bash
# mix.sh <audio dir> <out.wav> : קריינות, מוזיקה שיורדת מתחתיה, ואפקטים לפי זמני הסרטון
A=$1; O=$2
ffmpeg -nostdin -loglevel error -y -i $A/v1.mp3 -i $A/mfun.mp3 -i $A/ding.mp3 -i $A/whoosh.mp3 \
 -i thud.wav -i thud.wav -i thud.wav -i coins.wav -filter_complex "
[0]aresample=48000,volume=3dB,adelay=500:all=1,apad=whole_dur=16.5,asplit[v][k];
[1]aresample=48000,volume=-9.5dB,atrim=0:16.5,afade=t=out:st=15.4:d=1.1[m0];[m0][k]sidechaincompress=threshold=0.03:ratio=5:attack=30:release=350[m];
[2]aresample=48000,volume=-7dB,adelay=8260:all=1[d];[3]aresample=48000,volume=-16dB,adelay=2700:all=1[w];
[4]volume=-9dB,adelay=4660:all=1[t1];[5]volume=-9dB,adelay=5160:all=1[t2];[6]volume=-9dB,adelay=5660:all=1[t3];
[7]volume=-9dB[c1];
[v][m][d][w][t1][t2][t3][c1]amix=inputs=8:normalize=0:duration=first,alimiter=limit=0.92[a]" -map "[a]" -t 16.5 $O
