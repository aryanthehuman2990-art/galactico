"""Real room over the public relays: python online.py <bots> <pool> [guests]. Host on desktop, guests on phones, each its own browser context."""
import sys,time,json;from base import *
bots=int(sys.argv[1]);pool=sys.argv[2];ng=int(sys.argv[3]) if len(sys.argv)>3 else 1;errs=[];T0=time.time()
def log(*a):print(f'{time.time()-T0:5.1f}',*a,flush=True)
G=lambda p,e='s':p.evaluate(f"(()=>{{const s=kb.s;return {e}}})()")
def until(f,t=30,why=''):
    e=time.time()+t
    while time.time()<e:
        if f():return True
        time.sleep(.1)
    raise SystemExit('TIMEOUT '+why)
def same(P,why):
    "all windows must hold the same state"
    f="JSON.stringify([s.v,s.phase,s.managers.map(m=>[m.name,m.budget,m.squad,m.lineup,m.formation,m.ready]),s.lot&&[s.lot.n,s.lot.price,s.lot.leader,s.lot.passed],s.round&&[s.round.stage,s.round.md]])"
    until(lambda:len({G(p,f) for p in P})==1,12,'sync '+why);log('in sync:',why)
with sync_playwright() as pw:
    b=launch(pw);url=serve()
    if os.environ.get('RELAY'):
        mk=b.new_context
        def nc(**k):
            c=mk(**k);c.route('**/*peerjs.com/**',lambda r:r.abort());return c
        b.new_context=nc
    U=url+'?debug';H=b.new_context(**DESK).new_page();P=[H];H.set_default_timeout(12000);watch(H,errs,'host ')
    H.goto(U);H.click('text=Play online');H.fill('input[autocomplete=nickname]','Hosty');H.click('text=Create a new room');H.wait_for_selector('.roomcode strong');code=''.join(H.locator('.roomcode span').all_inner_texts());log('room',code,H.locator('.net').get_attribute('class'))
    for i in range(ng):
        p=b.new_context(**PHONE).new_page();p.set_default_timeout(25000);watch(p,errs,f'g{i} ');p.goto(f'{U}&room={code}');p.fill('input[autocomplete=nickname]',f'Guest {i+1}');t=time.time();p.click('text=Join room');p.wait_for_selector('.lobby');log(f'guest {i+1} in after {time.time()-t:.1f}s');P.append(p)
    p=P[1];H.click('.pool.p-'+pool);H.click('.lg.l-sa');until(lambda:G(p,'s.settings.league')=='sa',8,'league')
    while G(H,'s.settings.bots')!=bots:H.click('[aria-label="%s bots"]'%('More' if G(H,'s.settings.bots')<bots else 'Fewer'))
    same(P,'lobby');H.screenshot(path=SH+'on-1.png');p.screenshot(path=SH+'on-2.png',full_page=True)
    assert p.locator('.start').count()==0;H.click('.start')
    until(lambda:all(G(q,'s.lot&&s.lot.status')=='live' for q in P),12,'live');t=time.time();p.click('.bidb >> nth=0');until(lambda:G(H,'s.lot.bids')>0,8,'bid');log(f'guest bid reached host in {1000*(time.time()-t):.0f} ms');same(P,'first bid') if not bots else None
    for q in P:log('paths',q.evaluate('kb.paths()'))
    H.wait_for_timeout(300);H.screenshot(path=SH+'on-3.png');p.screenshot(path=SH+'on-4.png')
    if not bots:
        H.click('.bidb >> nth=1');until(lambda:G(p,"s.lot.leader")==G(p,'kb.s.managers[0].id'),8,'outbid');log('outbid seen')
        for q in P[1:]:q.click('.passb')
        until(lambda:G(p,'s.lot.status')=='sold',8,'sold early after passes');log('all passed, sold early')
        until(lambda:G(p,'s.lot.status')=='live',10);[q.click('.passb') for q in P];until(lambda:G(p,'s.lot.status')=='unsold',6,'unsold');log('all pass, unsold')
    # emote
    p.click('.emote-t');p.click('.emote-dock button >> nth=2');H.wait_for_selector('.emote-air span',timeout=6000);log('emote seen by host')
    # guest reload mid auction
    t=time.time();p.reload();p.wait_for_selector('.auction');until(lambda:G(p,"!!kb.me"),8,'seat back');log(f'guest reload, seat back in {time.time()-t:.1f}s')
    t=time.time();H.reload();H.wait_for_selector('.auction');until(lambda:kb if False else G(H,'kb.isHost'),8,'host back');log(f'host reload, still host in {time.time()-t:.1f}s');same(P,'after reloads') if not bots else None
    # play part of the auction for real, then finish
    e=time.time()+14
    while time.time()<e:
        for q in P:
            try:q.locator('.bidb:not([disabled])').first.click(timeout=250)
            except Exception:pass
    H.click('text=End auction early');H.click('text=End and fill squads');[q.wait_for_selector('.lineup') for q in P];same(P,'lineup');p.screenshot(path=SH+'on-5.png',full_page=True)
    p.click('.form >> nth=2');time.sleep(.5);p.click('.pl >> nth=3');p.click('.pl >> nth=4');until(lambda:G(H,'s.managers[1].formation')==G(p,'s.managers[1].formation'),6);same(P,'formation and swap')
    for q in P:q.click('.line-go .btn')
    [q.wait_for_selector('.intro') for q in P];H.click('.intro .btn.big');[q.wait_for_selector('.match') for q in P];time.sleep(6)
    tm=[q.evaluate("document.querySelector('.feed .lines')?.innerText") for q in P];mins=[q.inner_text('.bs span') for q in P];log('clocks',mins);same(P,'match');[q.screenshot(path=f'{SH}on-6{i}.png') for i,q in enumerate(P)]
    if ng>1:
        # host vanishes: next guest takes over
        t=time.time();H.context.close();until(lambda:G(p,'kb.isHost') or G(P[2],'kb.isHost'),40,'takeover');log(f'takeover after {time.time()-t:.1f}s');P=P[1:];same(P,'after takeover');N=p if G(p,'kb.isHost') else P[1]
    else:
        t=time.time();H.goto('about:blank');until(lambda:G(p,'kb.isHost'),40,'takeover');log(f'takeover after {time.time()-t:.1f}s');H.goto(url+'?debug');H.wait_for_selector('.match,.results',timeout=20000);until(lambda:not G(H,'kb.isHost') and G(H,'!!kb.me'),20,'old host is guest');log('old host back as guest');N=p
    Q=next(q for q in P if q is not N);NV=lambda q,t:q.click(f'.nav button:has-text("{t}")')
    NV(Q,'Teams');Q.wait_for_selector('.roster');NV(Q,'Tables');Q.wait_for_selector('.page');assert not G(Q,'s.round.clock.paused'),'guest paused the room';Q.screenshot(path=SH+'on-8.png');Q.click('.golive');Q.wait_for_selector('.match,.results');log('guest looked around')
    t=time.time();who=G(Q,'kb.me.id');NV(Q,'Home');Q.click('text=Go to the home screen');Q.wait_for_selector('.home');Q.click('text=Rejoin room');Q.wait_for_selector('.match,.results');until(lambda:G(Q,'kb.me&&kb.me.id')==who,10,'seat');log(f'guest went home and came back in {time.time()-t:.1f}s')
    n=0
    while G(N,'s.phase')!='done':
        k=G(N,'s.phase+s.round.stage+s.round.md')
        if G(N,'s.round.stage')=='play':N.click('text=Skip to results')
        else:
            j=N.locator('.skips .link:has-text("Jump to")');(j if j.count() and n%3==0 else N.locator('.intro .btn.big,.foot .btn.big')).first.click()
        until(lambda:G(N,"s.phase=='done'||s.phase+s.round.stage+s.round.md")!=k,8,'step '+k);n+=1
        if n in(5,22,40):same(P,k)
        assert n<110
    [q.wait_for_selector('.finale') for q in P];same(P,'finale');log('steps',n);w={q.inner_text('.fin-top h1') for q in P};pts={q.inner_text('.pts.fin') for q in P};log(w,len(pts));p.screenshot(path=SH+'on-7.png',full_page=True)
    N.click('text=Play again');[q.wait_for_selector('.lobby') for q in P];same(P,'rematch lobby');b.close()
print('ERRORS',errs)
