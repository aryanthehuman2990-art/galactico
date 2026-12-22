import time;from base import *
JS="new Promise(r=>{const a=[];let l=performance.now();const f=t=>{a.push(t-l);l=t;a.length<240?requestAnimationFrame(f):r(a.slice(5))};requestAnimationFrame(f)})"
with sync_playwright() as pw:
    b=launch(pw);p=b.new_context(**PHONE).new_page();p.set_default_timeout(20000);p.goto(serve()+'?debug');p.wait_for_selector('.home h1');c=p.context.new_cdp_session(p);c.send('Emulation.setCPUThrottlingRate',{'rate':4})
    def m(n):
        a=sorted(p.evaluate(JS));print(n,'median ms',round(a[len(a)//2],1),'95%',round(a[int(len(a)*.95)],1),'worst',round(a[-1],1))
    p.click('text=Play on this device');p.click('.start');time.sleep(3);m('auction');p.click('text=End auction early');p.click('text=End and fill squads')
    for _ in range(2):p.click('text=Show my squad');p.click('.line-go .btn');time.sleep(.5)
    t=time.time();p.click('.intro .btn.big');p.wait_for_selector('.match');print('match opens in',round(time.time()-t,2),'s');time.sleep(2);m('match')
    print('transfer kB',p.evaluate("Math.round(performance.getEntriesByType('resource').reduce((a,r)=>a+(r.encodedBodySize||0),0)/1024)"));b.close()
