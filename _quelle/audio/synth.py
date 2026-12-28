import numpy as np, scipy.signal as sg, subprocess, json
SR=44100; BPM=140; beat=60/BPM; N=int(round(32*beat*SR)); L=N/SR
rng=np.random.default_rng(33)
def T(d): return np.arange(int(d*SR))/SR
def put(buf,x,t):                      # wraps around the loop -> tails are seamless
    i=int(round(t*SR))%N; n=len(x)
    idx=(i+np.arange(n))%N; np.add.at(buf,idx,x)
def but(x,f,t,o=2): return sg.sosfilt(sg.butter(o,f,t,fs=SR,output='sos'),x)
def m2f(m): return 440*2**((m-69)/12)
def loopfilt(x,f,t,o=2): return but(np.tile(x,2),f,t,o)[N:]
step=beat/4
# Fm - Db - Ab - Eb, je 2 Takte
roots=[29,25,32,27]; chords=[[53,56,60,63],[53,56,61,65],[51,56,60,63],[51,55,58,63]]
# ---------- drums
kick=np.zeros(N); 
def k():
    t=T(.42); f=48+150*np.exp(-t*38); ph=2*np.pi*np.cumsum(f)/SR
    x=np.sin(ph)*np.exp(-t*8.5); c=rng.normal(size=len(t))*np.exp(-t*420)*.25
    return np.tanh(1.9*(x+c))*.9
def clap():
    t=T(.32); n=but(rng.normal(size=len(t)),[900,7800],'band')
    e=np.exp(-t*21)*.8
    for d in (0,.011,.021): e+= (t>=d)*np.exp(-(t-d).clip(0)*190)*.75
    tone=np.sin(2*np.pi*192*t)*np.exp(-t*30)*.35
    return (n*e*.55+tone)
bar=4*beat
kp=[[0,1.75,2.5],[0,.75,2.5,3.25],[0,1.75,2.5],[0,1.5,2.75,3.5]]
for b in range(8):
    for p in kp[b%4]: put(kick,k(),b*bar+p*beat)
    put(kick,clap(),b*bar+2*beat)
    if b%4==3: put(kick,clap()*.35,b*bar+3.75*beat)
# ---------- hats
hat=np.zeros(N)
def h(d=.05,a=1.):
    t=T(d*4); n=rng.normal(size=len(t)); m=sum(np.sign(np.sin(2*np.pi*f*t)) for f in (5230,6710,8120,9470))/4
    return but(n*.6+m*.55,6800,'high',4)*np.exp(-t/d*1.6)*a
for b in range(8):
    for i in range(16):
        if i%2==0: put(hat,h(.035,.9 if i%4==0 else .55),b*bar+i*step)
    if b%2==1:
        for j in range(6): put(hat,h(.022,.3+.09*j),b*bar+3*beat+j*beat/6)
    if b%4==2:
        for j in range(8): put(hat,h(.018,.25+.06*j),b*bar+1*beat+j*beat/8)
    put(hat,h(.17,.42),b*bar+3.5*beat if b%2==0 else b*bar+1.5*beat)
    t=T(.12); put(hat,but(np.sin(2*np.pi*(1650*np.exp(-t*6))*t),700,'high')*np.exp(-t*42)*.55,b*bar+(1.25 if b%2 else 3.25)*beat)
# ---------- 808
bass=np.zeros(N)
def sub(m,d,gl=None):
    t=T(d+.05); f=np.full(len(t),m2f(m)); 
    if gl is not None:
        s=int((d-.16)*SR); f[s:]=m2f(m)*(m2f(gl)/m2f(m))**np.linspace(0,1,len(t)-s)
    f=f*(1+.9*np.exp(-t*55)); x=np.sin(2*np.pi*np.cumsum(f)/SR)
    e=np.minimum(1,t/.004)*np.exp(-t*1.15)*np.clip((d+.05-t)/.05,0,1)
    return np.tanh(2.3*x*e)*.72+.16*np.tanh(5*x*e)
for c in range(4):
    r=roots[c]; n=roots[(c+1)%4]; b=c*2*bar
    put(bass,sub(r,1.7*beat),b); put(bass,sub(r,.7*beat),b+1.75*beat); put(bass,sub(r,1.4*beat,r+12),b+2.5*beat)
    put(bass,sub(r,.7*beat),b+bar); put(bass,sub(r+12,.6*beat),b+bar+.75*beat); put(bass,sub(r,.7*beat),b+bar+2.5*beat); put(bass,sub(r,.7*beat,n),b+bar+3.25*beat)
# ---------- keys: FM-Bell/E-Piano, Arpeggio
keys=np.zeros(N)
def ep(m,d,v):
    t=T(d); f=m2f(m); mod=np.sin(2*np.pi*f*2*t)*1.4*np.exp(-t*5)+np.sin(2*np.pi*f*7*t)*.35*np.exp(-t*16)
    return np.sin(2*np.pi*f*t+mod)*np.exp(-t*2.4)*np.minimum(1,t/.003)*v
pat=[0,3,2,1,3,2,0,2]
for c in range(4):
    for i in range(16):
        if i in (5,11,15): continue
        n=chords[c][pat[i%8]]+12*(1 if i%8<6 else 2)
        put(keys,ep(n,1.5,.42 if i%4 else .6),c*2*bar+i*beat/2+rng.uniform(0,.006))
    for n in chords[c]: put(keys,ep(n,2.6,.22),c*2*bar)
# ---------- pad
pad=np.zeros(N)
for c in range(4):
    d=2*bar+.5; t=T(d); e=np.minimum(1,t/.5)*np.clip((d-t)/.5,0,1); x=np.zeros(len(t))
    for n in chords[c]+[chords[c][0]-12]:
        for det in (-.09,-.03,.04,.1):
            f=m2f(n+det); x+=sg.sawtooth(2*np.pi*(f*t+rng.random()))*.09
    x=but(x,1500,'low',2); lfo=.78+.22*np.sin(2*np.pi*t/(4*beat)-1)
    put(pad,x*e*lfo,c*2*bar-.25)
# ---------- vox: Formant-Chops (ah / oh / eh)
vox=np.zeros(N)
FORM={'a':[(730,90,1),(1090,110,.55),(2440,160,.28),(3400,250,.12)],'o':[(480,80,1),(880,100,.5),(2500,160,.14),(3300,250,.07)],'e':[(530,80,1),(1840,120,.42),(2480,170,.26),(3500,250,.12)]}
def vo(m,d,v0,v1=None,a=1.,frm=None):
    t=T(d+.09); f0=np.full(len(t),float(m)); 
    if frm is not None: f0=m+(frm-m)*np.exp(-t*26)
    vib=.22*np.sin(2*np.pi*5.4*t)*np.clip((t-.18)/.25,0,1); ph=np.cumsum(m2f(f0+vib))/SR
    src=(2*(ph%1)-1); src=but(src-np.concatenate([[0],src[:-1]])*.6,9000,'low')+rng.normal(size=len(t))*.03
    def fm(v): return sum(g*but(src,[fc-bw,fc+bw],'band',1) for fc,bw,g in FORM[v])
    y=fm(v0)
    if v1: w=np.clip((t-d*.35)/(d*.3),0,1); y=y*(1-w)+fm(v1)*w
    return y*np.minimum(1,t/.018)*np.clip((d+.09-t)/.09,0,1)*a
mel=[ (0,.75,72,'o','a',68),(1,.5,75,'a',None,None),(1.5,1.4,72,'a','o',None),(3.5,.4,68,'e',None,None),
      (4,.75,70,'o','a',68),(5,.5,72,'a',None,None),(5.75,1.2,68,'o',None,None),
      (8,.75,72,'o','a',68),(9,.5,73,'a',None,None),(9.5,1.4,72,'a','o',None),(11.5,.4,68,'e',None,None),
      (12,.4,68,'a',None,None),(12.5,.4,70,'a',None,None),(13,1.8,72,'a','o',70),
      (16,.75,75,'o','a',72),(17,.5,77,'a',None,None),(17.5,1.4,75,'a','o',None),(19.5,.4,72,'e',None,None),
      (20,.75,72,'o','a',70),(21,.5,75,'a',None,None),(21.75,1.2,72,'o',None,None),
      (24,.75,75,'a',None,72),(25,.5,74,'e',None,None),(25.5,1.4,70,'a','o',None),(27.5,.4,70,'e',None,None),
      (28,.4,70,'a',None,None),(28.5,.4,72,'a',None,None),(29,2.2,67,'o','a',70)]
for (p,d,m,a,b_,fr) in mel: put(vox,vo(m-12,d*beat,a,b_,1.,fr),p*beat)
vox+=loopfilt(rng.normal(size=N),[200,6000],'band')*.0016       # Raumrauschen im Rohmaterial
stems={'drums':kick,'bass':bass,'vox':vox,'keys':keys,'hats':hat,'pad':pad}
PRE=int(.25*SR); info={'bpm':BPM,'len':L,'pre':.25}
def rms(x): return 20*np.log10(np.sqrt(np.mean(x**2))+1e-9)
for k_,x in stems.items():
    x=x-x.mean(); x=x/np.abs(x).max()*.82
    y=np.concatenate([x[-PRE:],x,x[:PRE]])
    (y*32767).astype('<i2').tofile('t.raw')
    br={'bass':'56k','hats':'80k','pad':'64k'}.get(k_,'80k')
    subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar',str(SR),'-ac','1','-i','t.raw','-b:a',br,f'../site/assets/stem-{k_}.mp3'],check=True)
    print(k_,'peak',round(20*np.log10(abs(x).max()),1),'rms',round(rms(x),1))
print(info)
