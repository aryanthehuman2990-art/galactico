"""Cut the game's four sound clips from the recordings fetched by sounds.py. Writes public/snd/*.mp3."""
import subprocess,os,numpy as np
S='data-raw/snd/';R=44100;os.makedirs('public/snd',exist_ok=True);rs=np.random.default_rng(3)
def rd(f,a,d):return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-ss',str(a),'-t',str(d),'-i',S+f,'-ac','1','-ar',str(R),'-f','f32le','-'],capture_output=True).stdout,dtype='f4').astype(float)
def band(x,lo,hi):
    F=np.fft.rfft(x);f=np.fft.rfftfreq(len(x),1/R);F*=1/(1+(lo/np.maximum(f,1))**4)/(1+(f/hi)**4);return np.fft.irfft(F,len(x))
def fast(x,k):return np.interp(np.arange(0,len(x)-1,k),np.arange(len(x)),x)
def hall(x,sec,wet,lo=200,hi=3200):
    n=int(sec*R*1.6);ir=band(rs.normal(size=n),lo,hi)*np.exp(-6.9*np.arange(n)/(sec*R));ir[:int(.012*R)]=0;ir/=np.sqrt((ir**2).sum());m=len(x)+n;return np.pad(x,(0,m-len(x)))+wet*np.fft.irfft(np.fft.rfft(x,m)*np.fft.rfft(ir,m),m)
def fade(x,i,o):
    x=x.copy();a,b=int(i*R),int(o*R)
    if a:x[:a]*=np.linspace(0,1,a)**1.5
    x[-b:]*=np.linspace(1,0,b)**1.6;return x
def put(n,x,pk,ch='96k'):
    x=np.tanh(x/np.abs(x).max()*1.15);x*=pk/np.abs(x).max();subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(R),'-ac','1','-i','-','-b:a',ch,f'public/snd/{n}.mp3'],input=x.astype('f4').tobytes(),check=True);print(n,round(len(x)/R,2),'s',os.path.getsize(f'public/snd/{n}.mp3'),'rms',round(float(np.sqrt((x**2).mean())),3))
# hammer: one hard knock on wood (body) with the crack of a second knock on top, in a small hall
def onset(x):return x[max(0,int(np.argmax(np.abs(x)>.25*np.abs(x).max()))-60):]
body=fade(onset(rd('Knocking_on_wood_or_door.ogg',4.60,.32))[:int(.19*R)],0,.09);body=fast(body,1.22);body/=np.abs(body).max()
crack=onset(rd('Knock_on_door.wav',1.72,.2))[:int(.05*R)];crack=band(fade(crack,0,.04),900,9000);crack/=np.abs(crack).max()
hit=body.copy();hit[:len(crack)]+=.55*crack
two=np.zeros(int(.5*R));two[:len(hit)]+=hit;k=int(.135*R);two[k:k+len(hit)]+=.22*hit   # the hammer bounces once
put('hammer',fade(hall(two,.55,.34),0,.3)[:int(1.15*R)],.95)
put('applause',fade(rd('277021_sandermotions_applause-2.wav',.55,4.6),.25,2.4),.6,'80k')
put('whistle',fade(rd('218318_splicesound_referee-whistle-blow-gymnasium.wav',.08,1.3),.004,.6),.4)
c=rd('Arrowhead_Stadium_crowd_noise.wav',.3,5.2);t=np.arange(len(c))/R;put('goal',fade(band(c,90,7500),.12,2.6)*(.45+.55*np.minimum(1,t/.7)),.8,'80k')
