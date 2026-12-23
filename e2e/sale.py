import sys,time;from base import *
"""Screens of the saleroom part-way through an auction, and which sounds were played."""
with sync_playwright() as pw:
    b=launch(pw);u=serve()
    for tag,ctx,seats,bots in (('a',PHONE,2,1),('b',PHONE,1,3),('c',DESK,2,2),('d',DESK,1,4),('e',DESK,8,0),('f',PHONE,8,0),('g',PHONE|{'viewport':{'width':740,'height':360}},2,1)):
        if len(sys.argv)>1 and tag not in sys.argv[1]:continue
        p=b.new_context(**ctx).new_page();er=[];watch(p,er,tag);p.goto(u+'?debug');p.click('text=Play on this device')
        while p.evaluate("kb.s.managers.filter(m=>m.kind=='human').length")<seats:p.click('text=Add a player on this device')
        while p.evaluate("kb.s.managers.filter(m=>m.kind=='human').length")>seats:p.locator('[aria-label^="Remove"]').last.click()
        while p.evaluate("kb.s.settings.bots")!=bots:p.click('[aria-label="%s bots"]'%('More' if p.evaluate("kb.s.settings.bots")<bots else 'Fewer'))
        p.click('.start');p.wait_for_selector('.auction')
        p.evaluate("""()=>{const s=kb.s;let k=0;for(const m of s.managers){const n=[6,8,4,7,5,9,3,6][k++%8];for(let i=0;i<n;i++){const q=s.deck[s.deckPos++];m.squad.push({pid:q,price:4+i*7});m.budget-=4+i*7;s.log.push({pid:q,mid:m.id,price:4+i*7})}}}""")
        p.wait_for_function("kb.s.lot.status=='live'");time.sleep(.5);p.locator('.bidb:not([disabled])').nth(1).click()
        if seats>1:
            time.sleep(.4);p.locator('.bidb:not([disabled])').nth(1).click()
        time.sleep(.7);p.screenshot(path=SH+f'sale-{tag}1.png');p.screenshot(path=SH+f'sale-{tag}2.png',full_page=True);print(tag,'overflow',overflow(p),end=' ')
        if seats==1 or tag=='a':
            p.evaluate("()=>{const l=kb.s.lot;l.passed=kb.s.managers.filter(m=>m.id!=l.leader).map(m=>m.id);l.deadline=Date.now()+1500}");time.sleep(.8);p.screenshot(path=SH+f'sale-{tag}3.png');p.wait_for_function("kb.s.lot.status=='sold'");time.sleep(.45);p.screenshot(path=SH+f'sale-{tag}4.png')
        print(er);p.context.close()
