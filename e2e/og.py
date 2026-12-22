# Share-preview image, taken from the real home screen
import time;from base import *;from PIL import Image
with sync_playwright() as pw:
    b=launch(pw);p=b.new_page(viewport=dict(width=1200,height=630));p.goto(serve());p.wait_for_selector('.home h1');p.add_style_tag(content='.home-top,.home-cta,footer{display:none!important}.home{height:630px!important;min-height:0!important}');time.sleep(2);p.screenshot(path=SH+'og.png');b.close()
Image.open(SH+'og.png').convert('RGB').save(os.path.join(R,'public','share.jpg'),quality=86)
