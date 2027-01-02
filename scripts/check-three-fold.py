import os
from playwright.sync_api import sync_playwright
from pathlib import Path
from urllib.parse import urlsplit
w=sync_playwright().start()
b=w.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
p=b.new_page(viewport=dict(width=390,height=800),permissions=['clipboard-read','clipboard-write'])
p.set_default_timeout(5000)
errors=[]
p.on('pageerror',lambda e:(errors.append(e),print(e)))
def serve(r):
 f=Path(urlsplit(r.request.url).path.lstrip('/'))
 if f.is_dir(): f=f/'index.html'
 if f.is_file():r.fulfill(path=f,**({'content_type':'text/javascript'} if f.suffix=='.js' else {}))
 else:r.fulfill(status=404,body='')
p.route('**/*',serve)
L=p.locator; E=p.evaluate
def fit():
 for a,d in [(320,568),(360,640),(1280,740),(390,800)]:
  p.set_viewport_size(dict(width=a,height=d))
  assert L('dialog:has(#action)').evaluate('e=>[e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight]')==[0,0]
def row(n):L('dialog article button').nth(n).click()
p.goto('https://test.local/forward-field-proof/triangle/?fold=1')
fit()
L('dialog:has(#action) textarea').fill('Start here')
row(2);L('dialog:has(#action) textarea').fill('When?')
L('#action').click();p.wait_for_timeout(100)
assert E('navigator.clipboard.readText()')=='Start here\nWhen?'
p.reload();assert L('dialog:has(#action) textarea').input_value()=='When?'
p.keyboard.press('Escape');L('#threeFold').wait_for()
assert L('#valueInput').input_value()=='When?'
L('[data-mode=POWER]').click();assert not L('#threeFold').is_visible()
p.goto('https://test.local/port/comms/?fold=1&demo=1')
L('dialog:has(#action)').wait_for();fit()
initial=E('CommsSpine.state()')
assert 'USER' in L('dialog nav input').get_attribute('placeholder')
row(2);row(0);row(1)
row(2);assert 'Can you' in L('dialog:has(#action) section').inner_text()
p.reload();L('#action').click()
d=E('CommsSpine.state().draft')
assert 'USER [m01.c01 @ 6–88]' in d and 'Can you' in d and E('CommsSpine.state().signals')==initial['signals']
L('#action').click();assert not E('CommsSpine.state().draft')
L('#expand').click();assert 'Can you' in L('.clause.on').inner_text()
for width in (320,390):
 p.set_viewport_size(dict(width=width,height=640));assert L('#oneTurn').evaluate('e=>e.scrollWidth-e.clientWidth')==0
L('#draft').fill('Existing')
L('#threeFold').click();L('#action').click();assert E('CommsSpine.state().draft')=='Existing\n\n'+d
L('#expand').click();assert L('#draft').input_value()=='Existing\n\n'+d
E('CommsSpine.loadSource("You: Other thread. This is private.")')
L('#threeFold').click();assert L('#action').is_disabled()
assert 'private' not in E('JSON.stringify(localStorage)')
E('CommsSpine.loadSource(Array.from({length:500},(_,i)=>"User: Exact "+i+"? Keep this.").join("\\n"))')
search=L('dialog nav input')
search.fill('exact 450?')
assert L('dialog:has(#action) section').inner_text()=='Exact 450?'
search.fill('unmatched')
assert L('dialog article button').first.is_disabled()
search.fill('')
assert L('dialog:has(#action) section').inner_text()=='Exact 450?'
search.fill('#101')
assert L('dialog:has(#action) section').inner_text()=='Exact 50?'
search.fill('Exact')
L('dialog [aria-label="Next line"]').click()
row(2)
L('#action').click()
assert 'Exact 51?' in E('CommsSpine.state().draft')
assert not search.input_value()
assert 'Exact' not in p.url
assert not errors
print('PASS')
b.close()
w.stop()
