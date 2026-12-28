import base64,subprocess,threading,http.server,functools,shutil,json,numpy as np,re,os
from playwright.sync_api import sync_playwright
os.chdir('/home/claude/adam/audio'); shutil.copy('offline.bundle.js','../site/_off.js'); open('../site/_off.html','w').write('<script src="/_off.js"></script>')
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8911),functools.partial(H,directory='../site')); threading.Thread(target=srv.serve_forever,daemon=True).start()
res={}
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']); pg=b.new_page(); pg.goto('http://127.0.0.1:8911/_off.html')
    for m in ('raw','mix','master'):
        x=np.frombuffer(base64.b64decode(pg.evaluate('m=>render(m)',m)),dtype='<f4').reshape(-1,2); x.tofile('t.f32')
        subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar','44100','-ac','2','-i','t.f32',f'{m}.wav'],check=True)
        e=subprocess.run(['ffmpeg','-hide_banner','-stream_loop','2','-i',f'{m}.wav','-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True).stderr
        e=e[e.rfind('Summary'):]; I=float(re.search(r'I:\s+(-?[\d.]+)',e)[1]); pk=float(re.search(r'Peak:\s+(-?[\d.]+)',e)[1]); lra=float(re.search(r'LRA:\s+(-?[\d.]+)',e)[1])
        mono=np.abs(x).max(1); k=240; w=len(mono)//k; pks=mono[:k*w].reshape(k,w); r=np.sqrt((x[:k*w]**2).mean(1).reshape(k,w).mean(1))
        X=np.abs(np.fft.rfft(x.mean(1)*np.hanning(len(x))))**2; f=np.fft.rfftfreq(len(x),1/44100); bands=[(20,60),(60,120),(120,250),(250,500),(500,1000),(1000,2000),(2000,4000),(4000,8000),(8000,16000)]
        print(m,'LUFS',I,'TP',pk,'LRA',lra,'seam',float(abs(x[0]-x[-1]).max()),'corr',round(float(np.corrcoef(x[:,0],x[:,1])[0,1]),2),'bands',[round(10*np.log10(X[(f>=a)&(f<b2)].sum()/X.sum()),1) for a,b2 in bands])
        res[m]={'l':I,'p':[round(float(v),3) for v in pks.max(1)],'r':[round(float(v),3) for v in r]}
    b.close()
json.dump(res,open('peaks.json','w'),separators=(',',':')); os.remove('../site/_off.js'); os.remove('../site/_off.html')
