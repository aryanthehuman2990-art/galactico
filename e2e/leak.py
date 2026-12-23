"""Memory over a whole season: python leak.py. Garbage is collected before each reading, so a steady climb means a leak."""
import time;from base import *
with sync_playwright() as pw:
    b=launch(pw);c=b.new_context(**PHONE);p=c.new_page();p.set_default_timeout(15000);p.goto(serve()+'?debug');cd=c.new_cdp_session(p);G=lambda e:p.evaluate(f"(()=>{{const s=kb.s;return {e}}})()")
    cd.send('Performance.enable')
    def mem(w):
        cd.send('HeapProfiler.collectGarbage');m={x['name']:x['value'] for x in cd.send('Performance.getMetrics')['metrics']};print(f"{w:14} heap {m['JSHeapUsedSize']/1e6:6.1f} MB nodes {m['Nodes']:.0f} listeners {m['JSEventListeners']:.0f} docs {m['Documents']:.0f}",flush=True)
    p.click('text=Play on this device')
    for _ in range(5):p.click('[aria-label="More bots"]') if G('s.managers.length+s.settings.bots')<8 else None
    mem('lobby');p.click('.start');p.wait_for_selector('.auction');time.sleep(2.5);p.click('text=End auction early');p.click('text=End and fill squads');mem('lineup');p.click('text=Show my squad');p.click('.line-go .btn');p.click('text=Show my squad');p.click('.line-go .btn');n=0
    while G('s.phase')!='done':
        k=G('s.phase+s.round.stage+s.round.md')
        if G('s.round.stage')=='play':time.sleep(.25);p.click('text=Skip to results')
        else:p.locator('.intro .btn.big,.foot .btn.big').first.click()
        e=time.time()+8
        while G("s.round?s.phase+s.round.stage+s.round.md:'done'")==k:assert time.time()<e,k;time.sleep(.02)
        n+=1
        if n%12==0:mem(k)
    mem('finale');b.close()
