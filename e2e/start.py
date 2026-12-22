"""Stress: create, join and start a room again and again; the guest must always get its bid buttons."""
import time;from base import *
errs=[]
with sync_playwright() as pw:
    b=launch(pw);u=serve()+'?debug'
    for k in range(5):
        H=b.new_context(**DESK).new_page();p=b.new_context(**PHONE).new_page();[(q.set_default_timeout(15000),watch(q,errs)) for q in(H,p)]
        H.goto(u);H.click('text=Play online');H.fill('input[autocomplete=nickname]','A');H.click('text=Create a new room');H.wait_for_selector('.roomcode strong');code=''.join(H.locator('.roomcode span').all_inner_texts())
        p.goto(f'{u}&room={code}');p.fill('input[autocomplete=nickname]','B');p.click('text=Join room');p.wait_for_selector('.lobby');H.click('.start');t=time.time()
        try:p.wait_for_selector('.auction .bidb:not([disabled])',timeout=9000);print(k,code,f'{time.time()-t:.1f}s',flush=True)
        except Exception:print(k,code,'STUCK',p.evaluate("JSON.stringify([kb.link,!!kb.me,kb.joining,kb.s&&[kb.s.phase,kb.s.v,kb.s.lot]])"),p.inner_text('body')[:300],flush=True);p.screenshot(path=SH+'stuck.png')
        H.context.close();p.context.close()
    b.close()
print('ERRORS',errs)
