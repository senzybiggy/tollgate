#!/usr/bin/env python3
"""Tollgate demo: animated 1920x1080@30 PIL frames piped to ffmpeg.
Scene durations match per-segment Piper narration (audio/durations.json)."""
import json, math, os, subprocess, wave, struct
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
W, H, FPS = 1920, 1080, 30
BG=(8,16,32); CARD=(16,29,51); CARD2=(22,35,60); LINE=(36,51,79)
AMBER=(245,181,63); GREEN=(61,220,151); TXT=(238,242,248); MUT=(147,164,189); RED=(255,122,122)
FD="/usr/share/fonts/truetype/dejavu/"
def F(name,size): return ImageFont.truetype(FD+name,size)
B=lambda s:F("DejaVuSans-Bold.ttf",s); R=lambda s:F("DejaVuSans.ttf",s)
MB=lambda s:F("DejaVuSansMono-Bold.ttf",s); M=lambda s:F("DejaVuSansMono.ttf",s)

TX1="5bd76a93736ee80ec15b73f9319b0a9b36fc586f745f43675f554153943d31ca"
TX0="31782d8349c73fde15a1e7f1e339e7c47ff78b87d44d7a7353d3195ec6ea58ad"
REG="CBVV5POT6T7BMTUL5TA3MTVQQ6XLJ5364WSWPACWU47ZJY3VAP7DSFKH"
TOLL="/t/41fb1a450c"

# ---------- audio assembly ----------
durs=json.load(open(f"{HERE}/audio/durations.json"))
LEAD,GAP,TAIL=0.4,0.35,0.9
scene_durs=[d+GAP for d in durs]; scene_durs[0]+=LEAD; scene_durs[-1]=durs[-1]+TAIL
TOTAL=sum(scene_durs)
def build_audio():
    frames=[]; sr=None
    for i in range(len(durs)):
        w=wave.open(f"{HERE}/audio/seg{i}.wav"); sr=w.getframerate()
        if i==0: frames.append(b"\x00\x00"*int(LEAD*sr))
        frames.append(w.readframes(w.getnframes())); w.close()
        frames.append(b"\x00\x00"*int((TAIL if i==len(durs)-1 else GAP)*sr))
    out=wave.open(f"{HERE}/audio/narration.wav","wb")
    out.setnchannels(1); out.setsampwidth(2); out.setframerate(sr)
    out.writeframes(b"".join(frames)); out.close()
    return sr

# ---------- helpers ----------
clamp=lambda x,a=0,b=1:max(a,min(b,x))
ease=lambda x:1-(1-clamp(x))**3
seg=lambda t,a,b:ease((t-a)/(b-a)) if b>a else 1
lerp=lambda a,b,p:a+(b-a)*p
def mix(c1,c2,p): return tuple(int(lerp(a,b,p)) for a,b in zip(c1,c2))
def fade(c,p): return mix(BG,c,clamp(p))

# pre-rendered background: vertical gradient + grid + amber/green glows
def make_bg():
    img=Image.new("RGB",(W,H),BG); px=img.load()
    for y in range(H):
        c=mix((11,18,32),(5,10,22),y/H)
        for x in range(0,W,4):
            for dx in range(4): px[x+dx,y]=c
    glow=Image.new("RGB",(W,H),(0,0,0)); g=ImageDraw.Draw(glow)
    g.ellipse([-350,-420,650,420],fill=(52,36,6)); g.ellipse([1350,620,2250,1420],fill=(4,42,30))
    glow=glow.filter(ImageFilter.GaussianBlur(180))
    from PIL import ImageChops
    img=ImageChops.add(img,glow)
    d=ImageDraw.Draw(img)
    for x in range(0,W,96): d.line([(x,0),(x,H)],fill=(13,24,44))
    for y in range(0,H,96): d.line([(0,y),(W,y)],fill=(13,24,44))
    return img
BGIMG=make_bg()

def card(d,box,r=24,fill=CARD,outline=LINE,width=2):
    x0,y0,x1,y1=box
    d.rounded_rectangle([x0+6,y0+10,x1+6,y1+10],r,fill=(4,8,18))
    d.rounded_rectangle(box,r,fill=fill,outline=outline,width=width)
def text(d,xy,s,font,fill=TXT,anchor="la",p=1):
    d.text(xy,s,font=font,fill=fade(fill,p) if p<1 else fill,anchor=anchor)
def pill(d,x,y,s,font,col,p=1):
    w=d.textlength(s,font=font)+44
    d.rounded_rectangle([x,y,x+w,y+52],26,fill=mix(BG,col,0.16*p),outline=fade(col,p),width=2)
    text(d,(x+w/2,y+26),s,font,col,"mm",p); return w
def typed(s,t,a,b):
    n=int(clamp((t-a)/(b-a))*len(s)); return s[:n]
def caret(d,x,y,t,col=AMBER):
    if int(t*2)%2==0: d.rectangle([x,y,x+4,y+38],fill=col)
def header(d,gt,scene):
    # logo mark: three gate bars
    for i in range(3):
        x=72+i*26; d.rounded_rectangle([x,58,x+15,112],6,fill=AMBER if i==1 else TXT)
    text(d,(168,58),"TOLLGATE",B(40),TXT)
    text(d,(170,104),"pay-per-call for the agent economy",R(24),MUT)
    pill(d,W-430,62,"● STELLAR TESTNET",B(25),GREEN)
    labels=["THE PROBLEM","CREATE A TOLL","402 CHALLENGE","AGENT PAYS","UNLOCKED","DASHBOARD","TOLLGATE"]
    text(d,(W-72,140),f"0{scene+1} / 07   {labels[scene]}",MB(24),MUT,"ra")
    # overall progress
    d.rectangle([0,H-8,W,H],fill=(18,28,48))
    d.rectangle([0,H-8,W*clamp(gt/TOTAL),H],fill=AMBER)
def headline(d,s1,s2,t,col=AMBER,y=205):
    p1=seg(t,0.05,0.7); p2=seg(t,0.45,1.1)
    text(d,(lerp(-60,96,p1),y),s1,B(92),TXT,"la",p1)
    text(d,(lerp(-60,96,p2),y+108),s2,B(92),col,"la",p2)
def transcript(d,x,y,lines,t,start,step=1.6,lh=58,font=None):
    font=font or M(30)
    for i,(s,col) in enumerate(lines):
        p=seg(t,start+i*step,start+i*step+0.5)
        if p<=0: continue
        yy=y+i*lh+lerp(18,0,p)
        text(d,(x,yy),s,font,col,"la",p)

# ---------- scenes (t = local seconds, dur) ----------
def s0(d,t,dur):
    headline(d,"AGENTS CAN'T","SIGN UP.",t)
    p=seg(t,1.6,2.6)
    text(d,(96,470),"No accounts. No emails. No API keys.",R(42),MUT,"la",p)
    # signup form card, rejected
    x=lerp(W,1080,seg(t,0.8,1.8)); card(d,[x,240,x+680,760])
    text(d,(x+48,282),"Create your account",B(42),TXT)
    fields=[("Email","agent@???"),("Password","••••••••••"),("Verify you're human","☐  I am not a robot")]
    for i,(lab,val) in enumerate(fields):
        yy=368+i*118
        text(d,(x+48,yy),lab,B(26),MUT)
        d.rounded_rectangle([x+48,yy+40,x+632,yy+96],14,fill=CARD2,outline=LINE,width=2)
        text(d,(x+72,yy+50),val,M(30),MUT)
    # red X stamp scales in
    p=seg(t,3.2,3.9); cx,cy=x+340,500; r=lerp(260,150,p)
    if p>0:
        d.ellipse([cx-r,cy-r,cx+r,cy+r],outline=fade(RED,p),width=14)
        d.line([(cx-r*.55,cy-r*.55),(cx+r*.55,cy+r*.55)],fill=fade(RED,p),width=22)
        d.line([(cx+r*.55,cy-r*.55),(cx-r*.55,cy+r*.55)],fill=fade(RED,p),width=22)
    # barrier arm + punchline
    p=seg(t,5.2,6.4)
    text(d,(96,660),"So charge them",B(64),TXT,"la",p)
    text(d,(96,740),"per call instead.",B(64),GREEN,"la",seg(t,5.7,6.8))
    bx,by=150,930
    d.rounded_rectangle([bx,by-110,bx+56,by+70],12,fill=CARD2,outline=LINE,width=2)
    d.ellipse([bx+8,by-96,bx+48,by-56],fill=AMBER)
    ang=lerp(-0.9,-0.06,seg(t,6.0,7.6))  # arm lowers
    ex,ey=bx+28+620*math.cos(ang),by-84+620*math.sin(ang)
    for i in range(8):
        a=i/8; b=(i+1)/8
        d.line([(lerp(bx+28,ex,a),lerp(by-84,ey,a)),(lerp(bx+28,ex,b),lerp(by-84,ey,b))],
               fill=AMBER if i%2==0 else TXT,width=34)

def s1(d,t,dur):
    headline(d,"CREATE A TOLL","IN A MINUTE",t,y=180)
    x,y=96,470; card(d,[x,y,x+880,y+470])
    text(d,(x+48,y+34),"New toll",B(40),TXT); pill(d,x+600,y+30,"NO CODE",B(24),AMBER)
    rows=[("Title","Lagos traffic dataset — per-call API",0.6,3.4),
          ("Content URL","https://data.example.com/lagos-traffic",3.6,6.2),
          ("Price per call","0.05 XLM",6.4,7.8)]
    for i,(lab,val,a,b) in enumerate(rows):
        yy=y+104+i*96
        text(d,(x+48,yy),lab,B(25),MUT)
        d.rounded_rectangle([x+48,yy+34,x+832,yy+86],14,fill=CARD2,outline=LINE,width=2)
        s=typed(val,t,a,b); text(d,(x+72,yy+43),s,M(29),TXT)
        if a<=t<b: caret(d,x+76+d.textlength(s,font=M(29)),yy+42,t)
    # button + click pulse
    bp=seg(t,8.2,8.8); bx,by=x+48,y+400
    d.rounded_rectangle([bx,by,bx+360,by+62],16,fill=mix(BG,AMBER,bp))
    text(d,(bx+180,by+31),"Create toll  →",B(32),(26,20,5),"mm",bp)
    if 9.0<t<10.2:
        r=(t-9.0)*160; d.ellipse([bx+180-r,by+31-r,bx+180+r,by+31+r],outline=AMBER,width=4)
    # live toll link card slides in
    p=seg(t,9.4,10.4); x2=lerp(W,1080,p); card(d,[x2,470,x2+740,940],fill=(13,34,38),outline=GREEN)
    text(d,(x2+48,512),"YOUR TOLL LINK",B(28),GREEN,"la",p)
    text(d,(x2+48,566),"tollgate"+TOLL,MB(46),TXT,"la",p)
    pill(d,x2+48,648,"● LIVE",B(28),GREEN,p)
    text(d,(x2+48,736),"0.05 XLM / call",B(52),AMBER,"la",p)
    text(d,(x2+48,816),"Anyone — or any agent — with the link can pay.",R(30),MUT,"la",p)
    # elapsed timer
    secs=int(clamp(t/9.4)*47)
    text(d,(W-96,400),f"0:{secs:02d}",MB(40),AMBER,"ra",seg(t,0.5,1.2))

def s2(d,t,dur):
    headline(d,"UNPAID?","HTTP 402.",t,y=180)
    x,y=96,470; card(d,[x,y,x+1050,y+470],fill=(7,13,26))
    for i,c in enumerate([RED,AMBER,GREEN]): d.ellipse([x+40+i*44,y+34,x+68+i*44,y+62],fill=c)
    text(d,(x+200,y+30),"buyer-agent — terminal",M(27),MUT)
    transcript(d,x+48,y+110,[
        ("$ GET "+TOLL,TXT),
        ("← HTTP/1.1 402 Payment Required",AMBER),
        ("  WWW-Authenticate: Payment …",MUT),
        ("  protocol   MPP (Machine Payments)",MUT),
        ("  amount     0.05 XLM",TXT),
        ("  network    Stellar testnet",MUT),
    ],t,1.0,step=1.9)
    # 402 stamp
    p=seg(t,2.6,3.4); cx,cy=1500,640; r=lerp(330,225,p)
    if p>0:
        d.ellipse([cx-r,cy-r,cx+r,cy+r],outline=fade(AMBER,p),width=16)
        text(d,(cx,cy-40),"402",B(170),AMBER,"mm",p)
        text(d,(cx,cy+105),"PAYMENT REQUIRED",B(29),AMBER,"mm",p)
    p=seg(t,11.5,12.5)
    text(d,(96,985),"No login page. Machine-readable payment terms.",B(40),GREEN,"la",p)

def s3(d,t,dur):
    headline(d,"THE AGENT","PAYS ITSELF",t,col=GREEN,y=180)
    nodes=[("AI","BUYER AGENT",330),("✦","STELLAR TESTNET",960),("T","TOLLGATE SERVER",1590)]
    cy=560
    d.line([(330,cy),(1590,cy)],fill=LINE,width=6)
    prog=seg(t,2.0,9.5)
    d.line([(330,cy),(lerp(330,1590,prog),cy)],fill=GREEN,width=6)
    # travelling packet
    px=lerp(330,1590,prog); pulse=1+0.25*math.sin(t*10)
    d.ellipse([px-22*pulse,cy-22*pulse,px+22*pulse,cy+22*pulse],fill=AMBER)
    for icon,lab,cx in nodes:
        p=seg(t,0.6,1.4)
        d.ellipse([cx-105,cy-105,cx+105,cy+105],fill=CARD,outline=AMBER if cx==960 else LINE,width=3)
        text(d,(cx,cy),icon,B(72),TXT,"mm",p)
        text(d,(cx,cy+150),lab,B(30),TXT,"mm",p)
    text(d,(960,cy-165),"0.05 XLM",B(54),AMBER,"mm",seg(t,1.2,2.0))
    x,y=360,765; card(d,[x,y,x+1200,y+200],fill=(7,13,26))
    transcript(d,x+48,y+30,[
        ("✓ challenge read — price & recipient verified",GREEN),
        ("✓ payment signed · retry with MPP credential",GREEN),
        ("✓ server verifies + settles on chain",GREEN),
    ],t,2.4,step=2.6,lh=56,font=M(31))
    p=seg(t,10.6,11.6)
    text(d,(960,1012),"No facilitator. No API key changed hands.",B(38),AMBER,"mm",p)

def s4(d,t,dur):
    headline(d,"PAID.","HTTP 200.",t,col=GREEN,y=180)
    # big check burst
    p=seg(t,0.8,1.7); cx,cy=1560,400; r=lerp(60,150,p)
    if p>0:
        d.ellipse([cx-r,cy-r,cx+r,cy+r],fill=mix(BG,GREEN,0.18*p),outline=fade(GREEN,p),width=8)
        d.line([(cx-r*.5,cy),(cx-r*.12,cy+r*.42),(cx+r*.55,cy-r*.45)],fill=fade(GREEN,p),width=max(4,int(26*p)))
    x,y=96,470; card(d,[x,y,x+900,y+470])
    text(d,(x+48,y+34),"Lagos traffic dataset",B(42),TXT)
    pill(d,x+620,y+30,"UNLOCKED",B(24),GREEN)
    rows=[("access","paid · 0.05 XLM"),("format","JSON · per-call API"),("content","gated payload delivered ✓")]
    for i,(k,v) in enumerate(rows):
        yy=y+130+i*86; p=seg(t,1.6+i*1.1,2.3+i*1.1)
        text(d,(x+48,yy),k,MB(30),MUT,"la",p); text(d,(x+300,yy),v,M(32),TXT,"la",p)
    text(d,(x+48,y+392),"← HTTP/1.1 200 OK",MB(34),GREEN,"la",seg(t,4.8,5.6))
    # receipt / explorer card
    p=seg(t,5.6,6.6); x2=lerp(W,1080,p); card(d,[x2,600,x2+740,940],fill=(13,34,38),outline=GREEN)
    text(d,(x2+48,634),"PAYMENT-RECEIPT",B(28),GREEN,"la",p)
    text(d,(x2+48,686),"settlement tx (Stellar testnet)",R(28),MUT,"la",p)
    text(d,(x2+48,734),TX1[:32],M(27),TXT,"la",p)
    text(d,(x2+48,772),TX1[32:],M(27),TXT,"la",p)
    text(d,(x2+48,842),"↗ view on Stellar Expert explorer",B(30),AMBER,"la",p)

def s5(d,t,dur):
    headline(d,"SELLER SEES","EVERY RECEIPT",t,y=180)
    stats=[("PAID CALLS",2,"{:d}",AMBER),("EARNINGS",0.10,"{:.2f} XLM",GREEN),("RECEIPTS ON CHAIN",2,"{:d}",TXT)]
    for i,(lab,val,fmt,col) in enumerate(stats):
        x=96+i*590; p=seg(t,0.7+i*0.5,1.5+i*0.5); yy=lerp(560,470,p)
        card(d,[x,yy,x+540,yy+220])
        text(d,(x+44,yy+34),lab,B(27),MUT,"la",p)
        tick=seg(t,1.4+i*0.6,4.6+i*0.6)
        text(d,(x+44,yy+84),fmt.format(int(round(val*tick)) if "d}" in fmt else val*tick),B(76),col,"la",p)
    # receipt rows
    x,y=96,740; card(d,[x,y,x+1120,y+220],fill=(7,13,26))
    text(d,(x+44,y+28),"RECEIPTS → EXPLORER",B(27),MUT)
    for i,tx in enumerate([TX0,TX1]):
        p=seg(t,4.2+i*1.6,5.0+i*1.6); yy=y+86+i*64
        text(d,(x+44,yy),"✓ 0.05 XLM",MB(30),GREEN,"la",p)
        text(d,(x+330,yy),tx[:24]+"…"+tx[-8:],M(29),TXT,"la",p)
        text(d,(x+1076,yy),"↗",B(34),AMBER,"ra",p)
    # registry card
    p=seg(t,7.4,8.4); x2=lerp(W,1280,p); card(d,[x2,740,x2+544,960],fill=(24,20,8),outline=AMBER)
    text(d,(x2+40,772),"SOROBAN REGISTRY",B(27),AMBER,"la",p)
    text(d,(x2+40,824),REG[:28],M(25),TXT,"la",p)
    text(d,(x2+40,860),REG[28:],M(25),TXT,"la",p)
    text(d,(x2+40,910),"tolls anchored on chain",R(27),MUT,"la",p)

def s6(d,t,dur):
    # logo build: bars rise, wordmark letters stagger
    cx=W//2
    for i in range(3):
        p=seg(t,0.3+i*0.35,1.2+i*0.35); x=cx-130+i*100
        h=lerp(0,210,p)
        d.rounded_rectangle([x,470-h,x+62,470],16,fill=AMBER if i==1 else TXT)
    word="TOLLGATE"
    total_w=sum(d.textlength(c,font=B(150)) for c in word); x=cx-total_w/2
    for i,c in enumerate(word):
        p=seg(t,1.3+i*0.14,2.0+i*0.14)
        text(d,(x,lerp(560,520,p)),c,B(150),AMBER if i<4 else TXT,"la",p)
        x+=d.textlength(c,font=B(150))
    text(d,(cx,752),"A link that agents can pay.",R(48),MUT,"mm",seg(t,2.8,3.8))
    labels=["NO ACCOUNT","NO API KEY","NO FACILITATOR"]
    widths=[d.textlength(s,font=B(30))+44 for s in labels]
    x=cx-(sum(widths)+60)/2
    for i,s in enumerate(labels):
        p=seg(t,4.2+i*1.15,5.0+i*1.15)
        if p>0: pill(d,x,lerp(880,830,p),s,B(30),GREEN if i==2 else AMBER,p)
        x+=widths[i]+30
    text(d,(cx,975),"Demo on Stellar testnet — funds aren't real. The payment flow is.",
         R(34),MUT,"mm",seg(t,8.2,9.2))

SCENES=[s0,s1,s2,s3,s4,s5,s6]

def main():
    sr=build_audio()
    print(f"scenes={[round(s,2) for s in scene_durs]} total={TOTAL:.2f}s sr={sr}",flush=True)
    out=f"{HERE}/tollgate-demo-1080p.mp4"
    cmd=["ffmpeg","-y","-f","rawvideo","-pix_fmt","rgb24","-s",f"{W}x{H}","-r",str(FPS),
         "-i","-","-i",f"{HERE}/audio/narration.wav",
         "-c:v","libx264","-preset","veryfast","-crf","19","-pix_fmt","yuv420p",
         "-c:a","aac","-b:a","160k","-ar","48000","-shortest",
         "-movflags","+faststart",out]
    proc=subprocess.Popen(cmd,stdin=subprocess.PIPE,stderr=subprocess.DEVNULL)
    frame=0
    starts=[]; acc=0
    for sd in scene_durs: starts.append(acc); acc+=sd
    total_frames=int(TOTAL*FPS)
    for frame in range(total_frames):
        gt=frame/FPS
        si=max(i for i,s in enumerate(starts) if gt>=s)
        img=BGIMG.copy(); d=ImageDraw.Draw(img)
        # crossfade-in slide for scene content handled inside scenes; header always
        SCENES[si](d,gt-starts[si],scene_durs[si])
        header(d,gt,si)
        # brief fade between scenes
        lt=gt-starts[si]
        if si>0 and lt<0.25:
            img=Image.blend(Image.new("RGB",(W,H),BG),img,0.35+0.65*(lt/0.25))
        proc.stdin.write(img.tobytes())
        if frame%300==0: print(f"frame {frame}/{total_frames}",flush=True)
    proc.stdin.close(); proc.wait()
    print("ffmpeg rc",proc.returncode,flush=True)
    subprocess.run(["ffmpeg","-y","-i",out,"-vf","scale=1280:720","-c:v","libx264",
                    "-preset","veryfast","-crf","20","-pix_fmt","yuv420p","-c:a","copy",
                    "-movflags","+faststart",f"{HERE}/tollgate-demo-720p.mp4"],
                   check=True,stderr=subprocess.DEVNULL)
    print("done")

if __name__=="__main__":
    main()
