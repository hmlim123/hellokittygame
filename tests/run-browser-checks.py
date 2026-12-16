"""Start an isolated production preview and gate releases on real browser journeys."""
import json, os, shutil, signal, subprocess, sys, time
from collections import deque
from pathlib import Path
from urllib.request import urlopen
from playwright.sync_api import sync_playwright

SUITES = [
    'baking-browser.py', 'detail-activities-browser.py', 'festival-browser.py', 'outing-browser.py', 'hide-dash-browser.py', 'home-life-browser.py', 'home-browser.py', 'village-browser.py', 'visits-browser.py', 'accounts-browser.py', 'happy-dance-browser.py', 'expressions-browser.py', 'projects-browser.py', 'controls-browser.py', 'bake-carry-browser.py', 'cafe-menu-browser.py', 'movement-browser.py', 'npc-gift-browser.py', 'journey-browser.py',
    'presentation-browser.py', 'device-browser.py', 'release-browser.py',
    'chapter-browser.py', 'play-polish-browser.py', 'navigation-browser.py',
    'react-browser.py', 'small-together-browser.py', 'cozy-browser.py', 'blender-performances-browser.py', 'cozy-life-browser.py', 'plush-browser.py', 'plush-loading-browser.py', 'friend-stories-browser.py',
]
# Isolated CI runners split the full suite; local execution still runs all.
SHARDS = [
 ['controls-browser.py','movement-browser.py','npc-gift-browser.py','journey-browser.py','plush-browser.py','plush-loading-browser.py','bake-carry-browser.py','cafe-menu-browser.py'],
 ['baking-browser.py','happy-dance-browser.py','chapter-browser.py','play-polish-browser.py','navigation-browser.py','release-browser.py','hide-dash-browser.py','outing-browser.py'],
 ['expressions-browser.py','react-browser.py','presentation-browser.py','device-browser.py','blender-performances-browser.py','projects-browser.py','small-together-browser.py'],
 ['cozy-browser.py','cozy-life-browser.py','friend-stories-browser.py','home-life-browser.py','detail-activities-browser.py','festival-browser.py'],
 ['home-browser.py','village-browser.py','visits-browser.py','accounts-browser.py'],
]
assert sorted(suite for group in SHARDS for suite in group)==sorted(SUITES), 'Every release suite must run exactly once'
if 'KITTY_TEST_SHARD' in os.environ:
 shard=int(os.environ['KITTY_TEST_SHARD'])
 if shard<0 or shard>=len(SHARDS):raise SystemExit('Invalid browser test shard')
 SUITES=SHARDS[shard]
ROOT=Path(__file__).resolve().parent.parent
os.chdir(ROOT)
if not (ROOT/'build/adventure.html').is_file():
    raise SystemExit('Run npm run build before browser checks.')
results=ROOT/'test-results';results.mkdir(exist_ok=True)
port=int(os.environ.get('KITTY_TEST_PORT','8066'))
env=os.environ.copy();env['KITTY_BASE_URL']=f'http://127.0.0.1:{port}'
if not env.get('CHROMIUM_PATH'):
    # CI installs the version pinned by Playwright. Do not silently select a
    # preinstalled system browser from a changing runner image instead.
    installed=None if os.environ.get('CI') else (shutil.which('chromium') or shutil.which('chromium-browser'))
    if installed:env['CHROMIUM_PATH']=installed
    else:
        with sync_playwright() as p:env['CHROMIUM_PATH']=p.chromium.executable_path
if not Path(env['CHROMIUM_PATH']).is_file():
    raise SystemExit('Install Chromium with: python -m playwright install --with-deps chromium')
report=[];run_started=time.time()
with (results/'preview.log').open('w') as log:
    server=subprocess.Popen(['npm','run','preview','--','--port',str(port),'--strictPort'],stdout=log,stderr=subprocess.STDOUT,start_new_session=True)
    try:
        deadline=time.monotonic()+30
        while True:
            if server.poll() is not None:raise RuntimeError('Preview could not start; see test-results/preview.log')
            try:
                with urlopen(env['KITTY_BASE_URL']+'/adventure.html',timeout=1) as response:
                    if response.status==200:break
            except OSError:pass
            if time.monotonic()>deadline:raise RuntimeError('Preview startup timed out')
            time.sleep(.2)
        for suite in SUITES:
            print('\nChecking '+suite,flush=True);started=time.monotonic()
            tail=deque(maxlen=20); context=[]; previous_pass=[]
            with (results/(suite+'.log')).open('w') as suite_log:
                process=subprocess.Popen([sys.executable,'-u',str(ROOT/'tests'/suite)],env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
                for line in process.stdout:
                    print(line,end='',flush=True);suite_log.write(line);tail.append(line)
                    if line.startswith('PASS '):previous_pass.append(line)
                    if ('/tests/' in line and 'File ' in line) or line.startswith('CONTROL CHECK'):context.append(line)
                returncode=process.wait()
            report.append({'suite':suite,'passed':returncode==0,'seconds':round(time.monotonic()-started,2)})
            (results/'browser-summary.json').write_text(json.dumps(report,indent=2))
            if returncode:
                diagnostic=(suite+' failed:\n'+''.join(previous_pass[-2:])+''.join(context[-4:])+''.join(tail)[-3000:]).replace('%','%25').replace('\r','%0D').replace('\n','%0A')
                print('::error title=Browser journey failed::'+diagnostic,flush=True)
                raise SystemExit(returncode)
        print('\nPASS all release browser journeys',flush=True)
    finally:
        try:os.killpg(server.pid,signal.SIGTERM)
        except ProcessLookupError:pass
        server.wait(timeout=10)
        screenshots=results/'screenshots';screenshots.mkdir(exist_ok=True)
        for pattern in ['nancy-*.png','kitty-*.png','react-*.png','For-Nancy-*.png']:
            for path in Path('/tmp').glob(pattern):
                if path.stat().st_mtime>=run_started:shutil.copy2(path,screenshots/path.name)
