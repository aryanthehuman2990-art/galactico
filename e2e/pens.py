"""Finds a season where one of our teams goes to penalties, then watches it (phone, landscape, desktop)."""
import time;from base import *
errs=[];FAST="(()=>{const r=Date.now.bind(Date);let b=r(),v=b,k=1;Date.now=()=>{const t=r();v+=(t-b)*k;b=t;return v};Object.defineProperty(window,'K',{get:()=>k,set:x=>{Date.now();k=x}})})()"
with sync_playwright() as pw:
    b=launch(pw);c=b.new_context(**PHONE);c.add_init_script(FAST);p=c.new_page();p.set_default_timeout(6000);watch(p,errs);p.goto(serve()+'?debug')
    p.click('text=Play on this device');p.click('.mans .x >> nth=-1');p.click('[aria-label="More bots"]');p.click('.pool.p-icons');p.click('.start');time.sleep(2);p.screenshot(path=SH+'pen-0.png');p.click('text=End auction early');p.click('text=End and fill squads');p.click('.line-go .btn');p.wait_for_selector('.intro')
    print(p.evaluate("""()=>{const s=kb.s;s.phase='r3';for(let k=0;k<400;k++){s.seed=1000+k;const st=kbs.stageOf(s);for(let md=3;md<7;md++)for(const f of st.days[md]){const m=st.results.get(f.id);if(m.pens&&(st.teams.get(f.h).mid||st.teams.get(f.a).mid)&&kbs.watchable(s,md)[0]===f){s.round.md=md-1;s.round.stage='results';return [k,md,m.score,m.pens,m.dur]}}}}"""))
    p.evaluate("kb.act({t:'next'})");p.wait_for_selector('.match');p.evaluate('K=12');p.wait_for_selector('.pens i >> nth=4',timeout=25000);p.evaluate('K=1');time.sleep(.8);p.screenshot(path=SH+'pen-1.png')
    p.set_viewport_size(dict(width=844,height=390));time.sleep(1);p.screenshot(path=SH+'pen-2.png');p.set_viewport_size(dict(width=1366,height=820));time.sleep(1);p.screenshot(path=SH+'pen-3.png');p.set_viewport_size(dict(width=390,height=844));p.evaluate('K=10');p.wait_for_selector('.results',timeout=15000);time.sleep(.6);p.screenshot(path=SH+'pen-4.png',full_page=True);b.close()
print(errs)
