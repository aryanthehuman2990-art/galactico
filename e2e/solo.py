"""Home, quit, back button and full-season checks: a lone online host going home must be able to carry on."""
import time;from base import *
errs=[]
with sync_playwright() as pw:
    b=launch(pw);c=b.new_context(**PHONE);p=c.new_page();p.set_default_timeout(15000);watch(p,errs);p.goto(serve()+'?debug');G=lambda e:p.evaluate(f"(()=>{{const s=kb.s;return {e}}})()");NAV=lambda t:p.click(f'.nav button:has-text("{t}")')
    p.click('text=Play online');p.fill('input[autocomplete=nickname]','Solo');p.click('text=Create a new room');p.wait_for_selector('.lobby');p.click('text=Full league');p.click('.lg.l-bl');time.sleep(.3);p.click('.start');p.wait_for_selector('.auction');time.sleep(3)
    p.click('text=End auction early');p.click('text=End and fill squads');p.wait_for_selector('.lineup');v=G('s.managers[0].squad.length');NAV('Home');p.click('text=Go to the home screen');p.wait_for_selector('.home');time.sleep(1);p.click('text=Rejoin room');p.wait_for_selector('.lineup');assert G('kb.isHost') and G('s.managers[0].squad.length')==v;print('lone host came back')
    p.click('.line-go .btn');p.wait_for_selector('.intro');print('bundesliga',G('kbs.stageOf(s).teams.size'),G('kbs.stageOf(s).days.length'));p.screenshot(path=SH+'so-1.png',full_page=True);p.click('.intro .btn.big');p.wait_for_selector('.match');p.click('text=Skip to results');p.wait_for_selector('.results')
    NAV('Teams');NAV('Tables');NAV('History');p.locator('.hline').first.click();p.wait_for_selector('.rates');p.go_back();p.wait_for_selector('.hline');p.go_back();p.wait_for_selector('.mdpick');p.go_back();p.wait_for_selector('.roster');p.go_back();p.wait_for_selector('.results');print('back button walks through pages')
    p.click('text=Skip to the end of this round');p.wait_for_selector('.wrap');time.sleep(.5);p.screenshot(path=SH+'so-2.png',full_page=True);NAV('Tables');p.wait_for_selector('.tbl');time.sleep(.4);assert p.evaluate("document.querySelector('.quit').getBoundingClientRect().right<=innerWidth"),'quit clipped';print('overflow',overflow(p));p.screenshot(path=SH+'so-3.png',full_page=True)
    p.click('.quit');p.screenshot(path=SH+'so-4.png');p.click('text=Quit for good');p.wait_for_selector('.home');assert not p.locator('text=Rejoin room').count();b.close()
print('ERRORS',errs)
