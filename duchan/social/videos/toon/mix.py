import subprocess, json, sys
m=json.loads(subprocess.check_output(["node","-e",f"import('{sys.argv[1]}').then(m=>console.log(JSON.stringify([m.O,m.DUR,m.sfx])))"])); O,DUR,sfx=m
V={"pop":.4,"whoosh":.32,"ding":.95}
inp=["-framerate","30","-i","frames/%05d.jpg","-i","audio/voice.wav","-stream_loop","-1","-i","audio/mfun.mp3"]; f=[]; d=int(O*1000)
f.append(f"[1:a]volume=3dB,adelay={d}|{d},apad,atrim=0:{DUR},asplit=2[v][k]"); f.append(f"[2:a]atrim=0:{DUR},asetpts=PTS-STARTPTS,volume=-11dB,afade=t=in:d=0.3,afade=t=out:st={DUR-1.2}:d=1.2[mr]"); f.append("[mr][k]sidechaincompress=threshold=0.03:ratio=5:attack=80:release=500[m]"); lab="[v][m]"
for i,(s,a) in enumerate(sfx):
    inp+=["-i",f"audio/{s}.mp3"]; q=max(0,int((a+O)*1000)); f.append(f"[{i+3}:a]volume={V[s]},adelay={q}|{q}[s{i}]"); lab+=f"[s{i}]"
f.append(f"{lab}amix=inputs={len(sfx)+2}:normalize=0,atrim=0:{DUR},loudnorm=I=-15:TP=-1.5:LRA=9[a]")
subprocess.run(["ffmpeg","-loglevel","error","-y",*inp,"-filter_complex",";".join(f),"-map","0:v","-map","[a]","-c:v","libx264","-pix_fmt","yuv420p","-crf","18","-preset","medium","-c:a","aac","-b:a","192k","-ar","48000","-t",str(DUR),"-movflags","+faststart","out.mp4"],check=True); print("ok")
