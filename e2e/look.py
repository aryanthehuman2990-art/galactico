import sys,time;from base import *
which=sys.argv[1];errs=[]
with sync_playwright() as pw:
    b=launch(pw);c=b.new_context(**(PHONE if which=='phone' else DESK));p=c.new_page();p.set_default_timeout(9000);watch(p,errs);u=serve();p.goto(u);p.wait_for_selector('.home h1');time.sleep(1.2);S=lambda n:(p.screenshot(path=f'{SH}{which}-{n}.png'),print(n,overflow(p)))
    S('1home');p.click('text=Play on this device');time.sleep(.6);S('2lobby')
    p.click('text=Start the auction');time.sleep(3.2);S('3auction');p.click('.pad-bid >> nth=0');time.sleep(.5);S('4bid')
    for _ in range(60):
        if p.locator('.stamp').count():break
        time.sleep(.3)
    time.sleep(.5);S('5sold');p.click('text=End auction early');time.sleep(.3);p.click('text=End and fill squads');time.sleep(.7);S('6hand');p.click('text=Show my squad');time.sleep(.6);S('7lineup');p.click('.line-go .btn');time.sleep(.6);p.click('text=Show my squad');time.sleep(.4);p.click('.line-go .btn');time.sleep(1);S('8intro')
    p.click('.intro .btn.big');time.sleep(9);S('9match');p.click('text=Skip to results');time.sleep(.8);S('10results')
    b.close()
print('ERR',errs)
