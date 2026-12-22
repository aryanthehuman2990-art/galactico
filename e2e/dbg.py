from base import *;import time
errs=[]
with sync_playwright() as pw:
    b=launch(pw);p=b.new_page();watch(p,errs);p.on('requestfailed',lambda r:errs.append('FAIL '+r.url));p.on('response',lambda r:errs.append(str(r.status)+r.url) if r.status>=400 else None);p.goto(serve());time.sleep(3);print(errs,p.inner_text('body')[:300])
