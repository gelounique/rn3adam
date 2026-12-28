import numpy as np, scipy.io.wavfile as w, scipy.signal as sg, subprocess, re, json
sr,m=w.read('m.wav'); _,o=w.read('o.wav'); OFF=int(np.load('off.npy')); o=o[OFF:OFF+len(m)]
bar=240/146; L=int(round(8*bar*sr)); s=int((.096+40*bar)*sr); k=int(.018*sr); PRE=int(.25*sr); out={}
def lufs(f):
    e=subprocess.run(['ffmpeg','-hide_banner','-stream_loop','2','-i',f,'-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True).stderr; e=e[e.rfind('Summary'):]
    return float(re.search(r'I:\s+(-?[\d.]+)',e)[1]),float(re.search(r'Peak:\s+(-?[\d.]+)',e)[1])
print('Start',s/sr,'Länge',L/sr)
for nm,x in (('vorher',o),('master',m)):
    y=x[s:s+L].astype('f8').copy(); t=np.linspace(0,np.pi/2,k)[:,None]; y[-k:]=y[-k:]*np.cos(t)+x[s-k:s]*np.sin(t)
    w.write(f'{nm}.wav',sr,y.astype('f4')); I,TP=lufs(f'{nm}.wav'); g=-14-I; y*=10**(g/20); z=np.concatenate([y[-PRE:],y,y[:PRE]]); w.write(f'{nm}_p.wav',sr,z.astype('f4'))
    subprocess.run(['ffmpeg','-v','error','-y','-i',f'{nm}_p.wav','-c:a','libmp3lame','-b:a','256k','-map_metadata','-1',f'/home/claude/adam/site/assets/kic-{nm}.mp3'],check=True)
    w.write(f'{nm}_n.wav',sr,y.astype('f4')); I2,TP2=lufs(f'{nm}_n.wav'); n=240; q=len(y)//n; a=np.abs(y).max(1)[:n*q].reshape(n,q); r=np.sqrt((y[:n*q]**2).mean(1).reshape(n,q).mean(1)); out[nm]={'d':round(TP2-I2,1),'p':[round(float(v),3) for v in a.max(1)],'r':[round(float(v),3) for v in r]}
    print(nm,'vorher LUFS',I,'TP',TP,'Gain',round(g,1),'-> LUFS',I2,'TP',TP2,'Dynamik',out[nm]['d'],'Naht',float(abs(y[0]-y[-1]).max()))
json.dump(out,open('/home/claude/adam/audio/peaks.json','w'),separators=(',',':'))
# Tonart (Krumhansl) auf dem Master
M=m.mean(1); f,_,Z=sg.stft(M,sr,nperseg=16384,noverlap=8192); P=np.abs(Z); c=np.zeros(12); 
for i,F in enumerate(f):
    if 110<F<1800: c[int(round(69+12*np.log2(F/440)))%12]+=np.sqrt(P[i]).mean()
c-=c.mean(); MI=np.array([6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17]); MA=np.array([6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88]); N='C C# D Eb E F F# G Ab A Bb B'.split()
R=sorted([(np.corrcoef(np.roll(p,i),c)[0,1],N[i]+t) for i in range(12) for p,t in ((MI,'m'),(MA,''))],reverse=True)[:4]; print(R)
