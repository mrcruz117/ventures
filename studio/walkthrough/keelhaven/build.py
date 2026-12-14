import json, subprocess, os
r = json.load(open('rec.json')); fr = r['frames']; st = r['starts']; total = r['total']
t0 = fr[0]
with open('list.txt','w') as f:
    for i,t in enumerate(fr):
        d = (fr[i+1]-t) if i+1 < len(fr) else max(0.5, total-(t-t0))
        f.write(f"file 'frames/{i:05d}.jpg'\nduration {d:.4f}\n")
    f.write(f"file 'frames/{len(fr)-1:05d}.jpg'\n")
# frames start offset vs t0 of timeline (screencast started just before t0)
ids = [k for k in st]
inputs = []; filt = []
for i,k in enumerate(ids):
    inputs += ['-i', f'{k}.wav']
    ms = int(st[k]*1000)
    filt.append(f"[{i+1}:a]adelay={ms}|{ms}[a{i}]")
mix = ''.join(f'[a{i}]' for i in range(len(ids))) + f"amix=inputs={len(ids)}:normalize=0[aud]"
cmd = ['ffmpeg','-y','-f','concat','-safe','0','-i','list.txt'] + inputs + ['-filter_complex', ';'.join(filt+[mix]), '-map','0:v','-map','[aud]','-vf','scale=1080:1920:flags=lanczos,format=yuv420p','-r','30','-c:v','libx264','-crf','18','-preset','medium','-c:a','aac','-b:a','160k','-movflags','+faststart','-shortest','keelhaven-walkthrough.mp4']
# -vf with filter_complex conflict: fold into filter_complex
cmd = ['ffmpeg','-y','-f','concat','-safe','0','-i','list.txt'] + inputs + ['-filter_complex', ';'.join(filt+[mix, "[0:v]scale=1080:1920:flags=lanczos,fps=30,format=yuv420p[v]"]), '-map','[v]','-map','[aud]','-c:v','libx264','-crf','18','-preset','medium','-c:a','aac','-b:a','160k','-movflags','+faststart','keelhaven-walkthrough.mp4']
subprocess.run(cmd, check=True, capture_output=True)
print(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0','keelhaven-walkthrough.mp4'],capture_output=True,text=True).stdout)
