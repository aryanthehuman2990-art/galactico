"""Shared helpers: serve dist/ on a free port and drive it with Playwright. Set BASE to test a deployed site."""
import http.server,threading,functools,os,sys
from playwright.sync_api import sync_playwright
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..');SH=os.path.join(R,'shots')+'/'
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
    def translate_path(self,p):return super().translate_path(p[10:] if p.startswith('/galactico/') else '/none')
def serve():
    if os.environ.get('BASE'):return os.environ['BASE']
    s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=os.path.join(R,'dist')));threading.Thread(target=s.serve_forever,daemon=True).start();return f'http://127.0.0.1:{s.server_port}/galactico/'
PHONE=dict(viewport=dict(width=390,height=844),device_scale_factor=2,has_touch=True,is_mobile=True);DESK=dict(viewport=dict(width=1366,height=820))
def watch(p,errs,tag=''):
    p.on('pageerror',lambda e:errs.append(tag+'PAGEERROR '+str(e)[:300]));p.on('console',lambda m:errs.append(tag+m.type+' '+m.text[:200]) if m.type=='error' else None)
def overflow(p):return p.evaluate("[...document.querySelectorAll('main *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>innerWidth+2&&!e.closest('.room,.sq-row,.rivals,.tabs,.mpick,.forms,.bracket,.intro-n,.fan,.confetti,.stage-card,canvas,svg,.goal,.lines')}).slice(0,4).map(e=>(e.className||e.tagName)+' '+Math.round(e.getBoundingClientRect().right))||0")
import glob
EXE=next(iter(sorted(glob.glob(os.path.join(os.environ.get('LOCALAPPDATA',''),'ms-playwright','chromium_headless_shell-*','*','*headless*shell*.exe')))[::-1]),None)
def launch(pw,**k):
    return pw.chromium.launch(executable_path=EXE,**k)
