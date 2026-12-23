"""A phone held sideways, and a small laptop: every main screen, checked for overflow."""
import time;from base import *
with sync_playwright() as pw:
    b=launch(pw)
    for tag,o in(('l',dict(viewport=dict(width=844,height=390),device_scale_factor=1,has_touch=True,is_mobile=True)),('t',dict(viewport=dict(width=1024,height=700)))):
        p=b.new_context(**o).new_page();p.set_default_timeout(15000);p.goto(serve()+'?debug');n=0
        def S(w):
            global n
            time.sleep(.6);p.screenshot(path=f'{SH}{tag}-{w}.png');print(tag,w,overflow(p) or 'ok',flush=True)
        p.click('text=Play on this device');p.click('.mans .x >> nth=-1');S('lobby');p.click('.start');p.wait_for_selector('.auction');time.sleep(2.5);S('auction');p.click('text=End auction early');p.click('text=End and fill squads');p.wait_for_selector('.lineup');S('lineup');p.click('.line-go .btn');S('intro');p.click('.intro .btn.big');p.wait_for_selector('.match');S('play');p.click('text=Skip to results');p.wait_for_selector('.results');S('results')
        p.click('.nav button:has-text("Tables")');p.wait_for_selector('.mdpick');S('tables')
    b.close()
