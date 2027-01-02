# Run from repository root with Python Playwright and Chromium installed.
# Set CHROMIUM_PATH to use an existing executable. No live device or service calls.
import os, json, threading, http.server, functools
from playwright.sync_api import sync_playwright

class Quiet(http.server.SimpleHTTPRequestHandler):

    def log_message(self, *args):
        pass

def start(root):
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=root))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return 'http://127.0.0.1:' + str(server.server_port)
T = '/forward-field-proof/triangle/'
L = '/fold-bloom/lens/'

def setup(b, w=390, h=844):
    p = b.new_page(viewport={'width': w, 'height': h}, has_touch=True)
    p.set_default_timeout(5000)
    return p
root = '.'
host = start(root)
errors = []

def page(w, h):
    p = setup(b, w, h)
    p.route('**/*', lambda r: r.continue_() if r.request.url.startswith(host + '/') else r.abort())
    p.on('pageerror', lambda err: errors.append(str(err)))
    p.on('response', lambda r: errors.append(r.url) if r.status >= 400 and r.request.resource_type in ('document', 'script', 'stylesheet', 'fetch') else None)
    return p

def inside(p, sel):
    o = p.locator(sel).bounding_box()
    assert o and o['x'] >= -0.1 and (o['y'] >= -0.1) and (o['x'] + o['width'] <= p.viewport_size['width'] + 1) and (o['y'] + o['height'] <= p.viewport_size['height'] + 1), (p.viewport_size, sel, o)

def note(p, x):
    p.click('#more')
    p.fill('#note', x)
    p.click('#details button:last-child')

def fit(p, w, k, d):
    for f, v in zip(['span', 'keep', 'depth'], [w, k, d]):
        p.fill('#' + f, str(v))
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    for w, h in [(320, 568), (390, 844), (844, 390), (1280, 800)]:
        p = page(w, h)
        p.goto(host + T)
        p.fill('#valueInput', 'cut a template')
        p.click('[data-mode=POWER]')
        p.click('#rotate')
        p.click('[data-unknown=B]')
        assert '3' in p.inner_text('#powerSolve')
        p.reload()
        p.click('[data-mode=GLYPH]')
        assert p.input_value('#valueInput') == 'cut a template'
        assert p.is_visible('#returnBtn') and p.is_visible('#exportBtn')
        p.click('#returnBtn')
        assert 'GLYPH' in p.inner_text('#returns')
        p.click('[data-mode=FORM]')
        p.click('#inside')
        p.click('#inside')
        p.click('#normalizeForm')
        p.click('a[href="./bench/?fit"]')
        p.wait_for_selector('#span')
        assert p.inner_text('#answer').startswith('550') and '70 mm' in p.inner_text('#instruction')
        inside(p, '#inspect')
        inside(p, '#span')
        inside(p, '#fresh')
        p.tap('#hold')
        p.tap('#limit')
        assert p.input_value('#depth') == '550'
        p.tap('#hold')
        assert p.input_value('#depth') == '620'
        p.tap('#inspect')
        p.wait_for_selector('#focusRows')
        inside(p, '#nextRecord')
        inside(p, '#dockReturn')
        assert p.inner_text('#focusValue') == '-70'
        p.tap('#nextRecord')
        assert p.inner_text('#focusValue') == '0'
        p.tap('#zoomRecord')
        p.locator('#focusRows button').filter(has_text='Depth (mm)').click()
        pos = p.url
        p.reload()
        p.wait_for_selector('#focusRows')
        assert p.url == pos and p.inner_text('#focusValue') == '550'
        p.tap('#dockReturn')
        p.wait_for_selector('#span')
        assert p.input_value('#depth') == '620'
        print('PASS', w, h)
        p.close()
    p = page(390, 844)
    p.goto(host + '/artifacts/?q=triangle')
    p.wait_for_selector('#groups a')
    assert p.locator('#groups a').count() >= 3
    p.click('#desk a[href*=fit]')
    p.wait_for_selector('#span')
    p.click('#fresh')
    p.wait_for_selector('#span')
    assert p.input_value('#span') == '' and p.is_disabled('#inspect')
    fit(p, 710, 800, 120)
    assert '90 mm' in p.inner_text('#answer') and p.is_disabled('#limit')
    fit(p, 1400, '?', 450)
    assert p.is_disabled('#inspect')
    fit(p, 1400, 800, 1450)
    assert 'Beyond' in p.text_content('#laneDim')
    fit(p, 1400, 800, 420)
    p.focus('#drag')
    p.keyboard.press('ArrowRight')
    assert p.input_value('#depth') == '421'
    p.tap('#hold')
    p.tap('#limit')
    note(p, 'first task')
    p.click('#more')
    assert p.locator('#triView').is_hidden()
    p.click('#details button:last-child')
    first = p.url
    p.tap('#inspect')
    p.wait_for_selector('#focusRows')
    p.tap('#dockReturn')
    p.wait_for_selector('#span')
    assert p.url == first and p.input_value('#note') == 'first task'
    p.tap('#fresh')
    p.wait_for_selector('#span')
    fit(p, 1500, 900, 650)
    note(p, 'second task')
    second = p.url
    assert second != first
    p.tap('#inspect')
    p.wait_for_selector('#focusRows')
    p.tap('#labToggle')
    p.tap('#labToggle')
    p.reload()
    p.tap('#dockReturn')
    p.wait_for_selector('#span')
    assert p.url == second and p.input_value('#note') == 'second task'
    p.goto(host + T + 'bench/?fit&visit=unavailable0')
    assert p.input_value('#span') == '' and p.is_disabled('#inspect')
    p.reload()
    assert 'expired' in p.inner_text('#tag').lower()
    p.goto(host + T + 'bench/?fit')
    assert p.url == second and p.input_value('#note') == 'second task'
    p.goto(first)
    assert p.input_value('#note') == 'first task' and p.input_value('#depth') == '600'
    p.click('#more')
    p.fill('#seconds', '19')
    p.fill('#heldSeconds', '34')
    assert p.locator('#triView .dot').count() == 2
    assert p.is_visible('#triView')
    with p.expect_download() as dl:
        p.click('#exportFit')
    data = json.loads(dl.value.path().read_text())
    assert data['sample'] == False and data['options'][1]['values']['depth'] == 421 and (data['options'][0]['values']['clear'] == 800)
    p.goto(host + T + 'bench/')
    p.click('#moreBtn')
    p.set_input_files('#fileInput', dl.value.path())
    p.wait_for_selector('#moreDialog', state='hidden')
    assert '1400' in p.input_value('#title')
    p.click('#triBtn')
    assert p.is_visible('#triView')
    p.goto(host + L)
    assert 'dayline' in p.inner_text('#dockObject')
    assert not errors, errors
    print('PASS distinct notes, unknown inputs, width limit, held model, export/import, catalog, direct Lens')
