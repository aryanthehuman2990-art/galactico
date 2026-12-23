"""Whole pass-and-play night with the clock sped up: python full.py <tag> <phone|desk> <seats> <bots> <pool> <level>"""
import sys,time,random;from base import *
tag,dev,seats,bots,pool,lvl=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]),sys.argv[5],sys.argv[6];errs=[];n=0;T0=time.time();random.seed(tag);over=set()
FAST="(()=>{const r=Date.now.bind(Date);let b=r(),v=b,k=1;Date.now=()=>{const t=r();v+=(t-b)*k;b=t;return v};Object.defineProperty(window,'K',{get:()=>k,set:x=>{Date.now();k=x}})})()"
with sync_playwright() as pw:
    b=launch(pw);c=b.new_context(**(PHONE if dev=='phone' else DESK));c.add_init_script(FAST);p=c.new_page();p.set_default_timeout(9000);watch(p,errs);p.goto(serve()+'?debug')
    G=lambda e:p.evaluate(f"(()=>{{const s=kb.s;return {e}}})()")
    def S(name,full=False):
        global n;n+=1;p.screenshot(path=f'{SH}{tag}-{n}.png',full_page=full);o=overflow(p);print(f'{time.time()-T0:5.1f} {n} {name}',o or '',flush=True)
    NAV=lambda t:p.click(f'.nav button:has-text("{t}")')
    def tour(key):
        if key=='r1results0':return
        NAV('Teams');p.wait_for_selector('.roster');time.sleep(.5);S('teams '+key,True);NAV('Tables');p.wait_for_selector('.mdpick');time.sleep(.5);S('tables '+key,True)
        NAV('History');p.wait_for_selector('.hline');time.sleep(.5);S('history '+key,True);p.locator('.hline').first.click();p.wait_for_selector('.rates');time.sleep(.4);S('report '+key,True)
        p.click('text=Watch this match');p.wait_for_selector('.turf canvas');time.sleep(1.2);S('replay '+key);p.click('text=Match report');p.click('.backl');p.wait_for_selector('.hline');p.click('[role=tab]:text-is("Auction")');p.wait_for_selector('.deals');time.sleep(.3);S('deals '+key)
        p.go_back();p.wait_for_selector('.mdpick' if False else '.page');NAV('Game');p.wait_for_selector('.foot')
    p.click('text=Play on this device')
    while p.locator('.mans li:not(.bot)').count()<seats:p.click('text=Add a player on this device');time.sleep(.3)
    while G('s.managers.length')>seats:p.click('.mans .x >> nth=-1');time.sleep(.3)
    while G('s.settings.bots')!=bots:p.click('[aria-label="%s bots"]'%('More' if G('s.settings.bots')<bots else 'Fewer'))
    p.click('.pool.p-'+pool)
    if len(sys.argv)>7:p.click('.lg.l-'+sys.argv[7])
    if bots:p.click(f'[role=radio]:text-is("{lvl.title()}")')
    time.sleep(.5);S('lobby',True);p.click('.start');time.sleep(2.6)
    p.evaluate('K=14');shot=0
    while G('s.phase')=='auction':
        assert time.time()-T0<120,'auction too slow'
        bid='.bidb:not([disabled])' if seats==1 else '.bidb:not([disabled])';q=p.locator(bid);k=q.count()
        try:
            if k and random.random()<.55:q.nth(random.randrange(k)).click(timeout=300)
            else:
                z=p.locator('.passb:not([disabled])');z.nth(random.randrange(z.count())).click(timeout=300) if z.count() else time.sleep(.05)
        except Exception:pass
        L=G('s.log.length')
        if L in(9,28) and L!=shot:
            shot=L;p.evaluate('K=1');S(f'auction {L}')
            if L==9 and G('s.phase')=='auction':
                NAV('Teams');p.wait_for_selector('.team-h');time.sleep(.3);assert G('s.pausedAt')>0,'not paused';S('teams in auction');v=G('s.log.length');time.sleep(.5);assert G('s.log.length')==v;p.click('.golive');p.wait_for_selector('.auction');time.sleep(.3);assert G('s.pausedAt')==0,'not resumed'
            p.evaluate('K=14')
        if seats+bots>6 and L>=28:p.evaluate('K=1');p.click('text=End auction early');p.click('text=End and fill squads');break
        if p.locator('text=Finish the auction').count() and seats+bots>3:S('done early');p.click('text=Finish the auction')
    p.evaluate('K=1');print('auction over',G("s.managers.map(m=>[m.name,m.budget,m.squad.length].join(' '))"),flush=True)
    for i in range(seats):
        if seats>1:p.click('text=Show my squad')
        time.sleep(.5);S('lineup') if i==0 else None;p.click('.line-go .btn');time.sleep(.35)
    seen=set()
    while G('s.phase')!='done':
        ph,st,md=G("[s.phase,s.round.stage,s.round.md]");key=f'{ph}{st}{md}'
        if st=='play':
            ko=(ph=='r3' and md>=3) or (ph=='r2' and md>=8);p.wait_for_selector('.match')
            if (ko and (md in(8,3) or 'pens'+ph not in seen and md>9)) or md==0:
                S('play '+key) if key in('r1play0','r2play0','r3play0') else None;p.evaluate('K=%d'%(14 if ko else 5));e=time.time()+7
                while time.time()<e and G('s.round&&s.round.stage')=='play':
                    for sel,nm in(('.pens i >> nth=5','pens'),('.goal','goal')):
                        if p.locator(sel).count() and nm+ph not in seen:p.evaluate('K=1');seen.add(nm+ph);time.sleep(.5);S(nm+' '+ph);p.evaluate('K=%d'%(14 if ko else 5))
                    time.sleep(.03)
                p.evaluate('K=1')
            if G('s.round&&s.round.stage')=='play':
                try:p.click('text=Skip to results',timeout=1500)
                except Exception:assert G('s.round.stage')!='play'
        else:
            if key in('r1intro0','r1results2','r2intro0','r2results3','r2results7','r2results8','r2results12','r3intro0','r3results1','r3results2','r3results4','r3results6') or st=='table':time.sleep(.7);S(key,True)
            if key in('r1results2','r2results8') or (key=='r1results0'):tour(key)
            j=p.locator('.skips .link:has-text("Jump to")');k=j.count() and key in('r1results2','r2results3','r2results4','r1results4')
            (j if k else p.locator('.intro .btn.big,.foot .btn.big')).first.click()
        e=time.time()+8
        while G("s.round?s.phase+s.round.stage+s.round.md:'done'")==key:
            assert time.time()<e,key;time.sleep(.04)
        time.sleep(.16)
    p.wait_for_selector('.finale');time.sleep(1.6);print('sounds',p.evaluate('kbs.played.reduce((a,k)=>(a[k]=(a[k]||0)+1,a),{})'));S('finale',True);p.click('text=Past games');p.wait_for_selector('.nights');S('past',True);p.click('text=Look back');p.wait_for_selector('.past-bar');p.wait_for_selector('.hline');time.sleep(.3);S('look back',True);p.locator('.past-bar button:has-text("Tables")').click();p.wait_for_selector('.mdpick');NAV('Game');p.click('text=Play again');p.wait_for_selector('.lobby');NAV('Home');p.click('text=Go to the home screen');p.wait_for_selector('.home');time.sleep(.6);S('home');p.click('text=Continue your saved game');p.wait_for_selector('.lobby');p.click('.quit');p.click('text=Quit for good');p.wait_for_selector('.home');assert not p.locator('text=Continue your saved game').count();p.reload();p.wait_for_selector('.home-cta');p.click('text=Past games');p.wait_for_selector('.nights');b.close()
print('ERRORS',errs)
