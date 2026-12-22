# solo auction + goal moment close-ups
import sys,time;from base import *
which=sys.argv[1];errs=[]
with sync_playwright() as pw:
    b=launch(pw);c=b.new_context(**(PHONE if which=='phone' else DESK));p=c.new_page();p.set_default_timeout(9000);watch(p,errs);p.goto(serve());p.wait_for_selector('.home h1');time.sleep(1.4);p.screenshot(path=f'{SH}z{which}-1.png')
    p.click('text=Play on this device');p.click('[aria-label="Remove Player 2"]');p.click('.pool.p-%s'%(sys.argv[2] if len(sys.argv)>2 else 'all'));time.sleep(.3);p.screenshot(path=f'{SH}z{which}-2.png',full_page=True);p.click('text=Start the auction');time.sleep(3);p.click('.bidb >> nth=1');time.sleep(.4);p.screenshot(path=f'{SH}z{which}-3.png')
    p.click('text=End auction early');p.click('text=End and fill squads');p.click('.line-go .btn');time.sleep(.8);p.screenshot(path=f'{SH}z{which}-4.png');p.click('.intro .btn.big')
    for _ in range(300):
        if p.locator('.goal').count():break
        time.sleep(.1)
    time.sleep(.55);p.screenshot(path=f'{SH}z{which}-5.png');b.close()
print(errs)
