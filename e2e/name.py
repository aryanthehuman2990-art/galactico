from base import *
with sync_playwright() as pw:
    b=launch(pw);u=serve()
    for n,w,h in(('s',320,640),('p',390,844),('d',1366,768),('t',930,700),('w',1920,1000)):
        p=b.new_context(viewport={'width':w,'height':h}).new_page();p.goto(u);p.wait_for_timeout(2500);p.screenshot(path=SH+f'name-{n}.png');print(n,p.title(),p.evaluate("document.documentElement.scrollWidth+' '+JSON.stringify(document.querySelector('h1').getBoundingClientRect())"),overflow(p))
