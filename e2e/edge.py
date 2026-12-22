"""Small things: saved game, small and landscape phones, eight seats, reduced motion, kit picker, help, credits, wrong code, full room."""
import time;from base import *
errs=[]
with sync_playwright() as pw:
    b=launch(pw);u=serve()+'?debug';shots=[]
    def S(p,n):p.screenshot(path=f'{SH}edge-{n}.png');print(n,overflow(p) or 'ok',flush=True)
    p=b.new_context(viewport=dict(width=320,height=568),device_scale_factor=2,is_mobile=True,has_touch=True).new_page();p.set_default_timeout(5000);watch(p,errs,'320 ');p.goto(u);p.wait_for_selector('.home h1');time.sleep(1.2);S(p,1)
    p.click('text=How to play');time.sleep(.4);S(p,2);p.keyboard.press('Escape');p.click('text=Data and photo credits');p.wait_for_selector('.credits li');p.fill('.sheet input','kane');time.sleep(.3);S(p,3);p.keyboard.press('Escape');p.keyboard.press('Escape')
    p.click('text=Play on this device');p.click('.kitbtn >> nth=0');time.sleep(.4);S(p,4);p.click('.kits button >> nth=5');p.click('.start');time.sleep(2.4);S(p,5);p.click('.pad-bid >> nth=0');time.sleep(.3);bid=p.evaluate('kb.s.lot.price')
    p.reload();p.click('text=Continue your saved game');p.wait_for_selector('.auction');assert p.evaluate('kb.s.lot.price')==bid;print('saved game resumes');p.click('.rival >> nth=0');time.sleep(.4);S(p,6);p.keyboard.press('Escape')
    p.click('text=End auction early');p.click('text=End and fill squads');p.click('text=Show my squad');time.sleep(.5);S(p,7)
    q=b.new_context(viewport=dict(width=844,height=390),device_scale_factor=1,is_mobile=True,has_touch=True,reduced_motion='reduce').new_page();q.set_default_timeout(5000);watch(q,errs,'land ');q.goto(u);q.click('text=Play on this device')
    for _ in range(6):q.click('text=Add a player on this device');time.sleep(.15)
    q.click('.start');time.sleep(2.4);S(q,8);q.set_viewport_size(dict(width=1366,height=820));time.sleep(.4);S(q,9);q.click('.pads .pad-bid >> nth=7');time.sleep(.3)
    q.click('text=End auction early');q.click('text=End and fill squads')
    for _ in range(8):q.click('text=Show my squad');q.click('.line-go .btn');time.sleep(.1)
    time.sleep(.6);S(q,10);q.click('.intro .btn.big');q.set_viewport_size(dict(width=844,height=390));time.sleep(3);S(q,11)
    r=b.new_context(**PHONE).new_page();r.set_default_timeout(30000);watch(r,errs,'code ');r.goto(u+'&room=ZZZZZ');r.fill('input[autocomplete=nickname]','Lost');t=time.time();r.click('text=Join room');r.wait_for_selector('.err');print('wrong code:',r.inner_text('.err'),f'{time.time()-t:.0f}s');S(r,12);b.close()
print('ERRORS',errs)
