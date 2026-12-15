"""A fresh village day: café gift, garden, home memories and phone controls."""
import os, re
from playwright.sync_api import sync_playwright

BASE = os.environ.get('KITTY_BASE_URL', 'http://127.0.0.1:8081').rstrip('/')
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), headless=True,
        args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    errors = []
    page = browser.new_page(viewport={'width': 1100, 'height': 1000}, reduced_motion='no-preference')
    page.on('pageerror', lambda e: errors.append(str(e)))
    def ready(pg=page):
        pg.wait_for_function("!document.querySelector('#openWardrobe').disabled", timeout=90000)
    def village(pg=page):
        pg.wait_for_function("document.querySelector('#world canvas')?.dataset.village==='true'&&!document.querySelector('#openWardrobe').disabled", timeout=90000)
    def saved(pg=page):
        return pg.evaluate("JSON.parse(localStorage.getItem('kitty-nancy-cozy-v1')).village")
    def place(name):
        page.get_by_role('button', name='Places & memories', exact=True).click()
        page.get_by_role('dialog', name='Your village', exact=True).get_by_role('button', name=re.compile(name)).first.click()

    page.goto(BASE + '/')
    ready()
    before = page.evaluate("JSON.parse(localStorage.getItem('kitty-nancy-adventure-v1'))")
    assert page.locator('.action-bar>button').count() == 3
    page.get_by_role('button', name='Visit the village', exact=True).click()
    village()
    assert page.url.endswith('adventure.html')
    page.get_by_role('button', name='Walk to Momo', exact=False).click()
    page.get_by_role('dialog', name='Momo', exact=True).wait_for(timeout=35000)
    assert 'welcome cushion' in page.get_by_role('dialog', name='Momo', exact=True).inner_text()
    assert saved()['greeted'] == ['momo']
    page.get_by_role('button', name='Let’s visit the café ☕', exact=True).click()
    page.get_by_role('dialog', name='Bake cookies with Kitty', exact=True).wait_for(timeout=35000)
    page.get_by_role('button', name='Bake & decorate →', exact=True).click()
    page.get_by_role('button', name='Add a heart ♥', exact=True).click()
    page.get_by_role('button', name='Ready to give →', exact=True).click()
    page.get_by_role('button', name='Wrap for a village friend ♡', exact=True).click()
    page.wait_for_function("document.querySelector('#world canvas').dataset.holding==='parcel'", timeout=20000)
    page.get_by_role('button', name='Momo ♡', exact=True).click()
    page.get_by_role('dialog', name='Momo', exact=True).wait_for(timeout=35000)
    page.get_by_role('button', name='Give your wrapped cookie ♡', exact=True).click()
    page.wait_for_function("JSON.parse(localStorage.getItem('kitty-nancy-cozy-v1')).village.gifts.momo===1")
    assert not page.evaluate("JSON.parse(localStorage.getItem('kitty-nancy-cozy-v1')).cookie.packed")
    print('PASS default village, guided walk to Momo, real café baking, carried parcel and one-time gift', flush=True)

    place('Pip’s garden')
    page.wait_for_function("Number(document.querySelector('#world canvas').dataset.villageRoute)===0", timeout=35000)
    for index in [2, 1, 3]:
        page.get_by_role('button', name='Water flower bed ' + str(index), exact=True).click()
        page.wait_for_function("i=>JSON.parse(localStorage.getItem('kitty-nancy-cozy-v1')).village.flowers[i]", arg=index - 1, timeout=35000)
    assert all(saved()['flowers'])
    page.screenshot(path='/tmp/kitty-village-garden.png', full_page=True)
    place('Nancy’s home')
    page.get_by_role('dialog', name='Your village', exact=True).wait_for(timeout=35000)
    ready()
    assert page.locator('.action-bar>button').count() == 3
    for item, spot in [('welcome', 'Reading nook'), ('flowers', 'Windowsill'), ('cafe', 'Little table')]:
        page.locator('[data-village-keepsake=' + item + ']').get_by_role('button', name=spot, exact=True).click()
    expected = {'welcome': 'nook', 'flowers': 'window', 'cafe': 'table'}
    assert saved()['placed'] == expected
    page.get_by_role('button', name='Go to Nancy’s room ♡', exact=True).click()
    ready()
    page.screenshot(path='/tmp/kitty-village-home-keepsakes.png', full_page=True)
    page.reload()
    ready()
    assert saved()['returned'] and saved()['placed'] == expected
    assert page.evaluate("JSON.parse(localStorage.getItem('kitty-nancy-adventure-v1'))") == before
    page.get_by_role('button',name='Visit the village',exact=True).click()
    village()
    place('Momo’s café')
    page.get_by_role('dialog',name='Bake cookies with Kitty',exact=True).wait_for(timeout=35000)
    page.get_by_text(re.compile('Your recipe cards')).click()
    assert page.locator('[data-recipe=strawberry]').get_by_role('button').is_enabled()
    assert page.locator('[data-recipe=moon]').get_by_role('button').is_enabled()
    print('PASS three blooming beds, earned keepsakes in the actual room, return/reload and earlier story preservation', flush=True)
    page.close()

    for width, height in [(320, 568), (390, 844), (844, 390)]:
        phone = browser.new_page(viewport={'width': width, 'height': height}, is_mobile=True, has_touch=True, device_scale_factor=3, reduced_motion='reduce')
        phone.on('pageerror', lambda e: errors.append(str(e)))
        phone.goto(BASE + '/adventure.html')
        village(phone)
        assert phone.evaluate('document.documentElement.scrollWidth<=innerWidth')
        phone.evaluate("""() => {
            const canvas = document.querySelector('#world canvas');
            const writes = [];
            // Setting width or height clears the buffer even if the same frame
            // sets it straight back to the original value.
            const record = (mutations) => writes.push(...mutations.map(m => m.attributeName));
            const observer = new MutationObserver(record);
            observer.observe(canvas, {attributes: true, attributeFilter: ['width', 'height']});
            window.stopVillageCanvasWatch = () => {
                record(observer.takeRecords());
                observer.disconnect();
                return {writes, sameCanvas: document.querySelector('#world canvas') === canvas};
            };
        }""")
        scroll_range = phone.evaluate('document.documentElement.scrollHeight - innerHeight')
        if height > width:
            assert scroll_range > 0
            phone.evaluate('scrollTo(0, document.documentElement.scrollHeight)')
            phone.wait_for_function('scrollY > 0')
            phone.wait_for_timeout(200)
            phone.evaluate('scrollTo(0, 0)')
            phone.wait_for_function('scrollY === 0')
        pad = phone.locator('.village-thumb')
        pad.scroll_into_view_if_needed()
        rect = pad.bounding_box()
        x, y = rect['x'] + rect['width'] / 2, rect['y'] + rect['height'] / 2
        cdp = phone.context.new_cdp_session(phone)
        def touch(kind, tx=None, ty=None):
            points=[] if tx is None else [{'x':tx,'y':ty,'id':1}]
            cdp.send('Input.dispatchTouchEvent', {'type':kind,'touchPoints':points})
        touch('touchStart', x, y)
        touch('touchMove', x - 30, y + 20)
        phone.wait_for_function("Number(document.querySelector('#world canvas').dataset.villageSpeed)>1", timeout=10000)
        touch('touchEnd')
        phone.wait_for_function("Number(document.querySelector('#world canvas').dataset.villageSpeed)<.02", timeout=10000)
        start = phone.evaluate("[Number(document.querySelector('#world canvas').dataset.villageX),Number(document.querySelector('#world canvas').dataset.villageZ)]")
        phone.wait_for_timeout(350)
        end = phone.evaluate("[Number(document.querySelector('#world canvas').dataset.villageX),Number(document.querySelector('#world canvas').dataset.villageZ)]")
        assert abs(start[0] - end[0]) + abs(start[1] - end[1]) < .02
        touch('touchStart', x, y)
        touch('touchMove', x - 25, y)
        phone.evaluate("dispatchEvent(new Event('blur'))")
        touch('touchEnd')
        phone.wait_for_function("Number(document.querySelector('#world canvas').dataset.villageSpeed)<.02", timeout=10000)
        phone.get_by_role('button', name='Places & memories', exact=True).tap()
        # React mounts the panel before its effect opens the native dialog.
        # Wait for the visible state so a slow CI frame cannot race showModal().
        phone.get_by_role('dialog', name='Your village', exact=True).wait_for(state='visible', timeout=10000)
        phone.get_by_role('button', name='Close Your village', exact=True).tap()
        canvas = phone.evaluate('stopVillageCanvasWatch()')
        assert canvas == {'writes': [], 'sameCanvas': True}, (width, height, canvas)
        phone.screenshot(path=f'/tmp/kitty-village-touch-{width}.png', full_page=True)
        if width == 320:
            game_save = phone.evaluate("JSON.parse(localStorage.getItem('kitty-nancy-cozy-v1')).cookie")
            phone.get_by_role('button',name='Activities',exact=True).tap()
            picker = phone.get_by_role('dialog',name='Choose an activity',exact=True)
            picker.get_by_role('button',name='Practice baking',exact=True).tap()
            cafe = phone.get_by_role('region',name='Bake together at the café',exact=True)
            cafe.get_by_text('Prepare the dough.',exact=True).wait_for(timeout=50000)
            original_canvas = phone.locator('#world canvas').element_handle()
            for step in ['Add flour','Add butter','Stir the dough','Stir the dough','Stir the dough','Pass the dough']:
                cafe.get_by_role('button',name=step,exact=True).tap()
            cafe.get_by_text('Cut and ice three cookies.',exact=True).wait_for()
            for step in ['Cut a heart','Cut a star','Cut a flower','Lemon','Rose','Lemon','Lavender','Pass the tray']:
                cafe.get_by_role('button',name=step,exact=True).tap()
            cafe.get_by_text('Bake the tray of cookies.',exact=True).wait_for()
            for step in ['Slide the tray into the oven','Take the tray out','Bring cookies to the picnic']:
                cafe.get_by_role('button',name=step,exact=True).tap()
            cafe.get_by_role('button',name='Walk to the picnic',exact=True).tap()
            picnic = phone.get_by_role('region',name='At the picnic table',exact=True)
            picnic.get_by_role('button',name='✓ Bring the cookies',exact=True).wait_for(timeout=50000)
            for step in ['Lay the cloth','Pour the tea','Raise your cup']:
                picnic.get_by_role('button',name=step,exact=True).tap()
            picnic.get_by_text('Taking a sip of tea.',exact=True).wait_for()
            assert phone.locator('dialog[open]').count()==0
            assert original_canvas.evaluate("(canvas) => canvas === document.querySelector('#world canvas')")
            assert phone.evaluate("JSON.parse(localStorage.getItem('kitty-nancy-cozy-v1')).cookie") == game_save
            print('PASS solo workshop, icing retry, warm oven and practice picnic in one canvas at 320px',flush=True)
        if width == 390:
            phone.get_by_role('button', name='Activities', exact=True).tap()
            phone.get_by_role('button', name='Practice with Momo', exact=True).tap()
            cafe = phone.get_by_role('region', name='Bake together at the café', exact=True)
            cafe.get_by_role('heading', name='Baking with Momo').wait_for(timeout=50000)
            for step in ['Add flour', 'Add butter', 'Stir the dough', 'Stir the dough', 'Stir the dough', 'Pass the dough to Momo']:
                cafe.get_by_role('button', name=step, exact=True).tap(timeout=30000)
            cafe.get_by_text(re.compile(r'^Momo is ')).first.wait_for(timeout=30000)
            for step in ['Slide the tray into the oven', 'Take the tray out', 'Put the tray back']:
                cafe.get_by_role('button', name=step, exact=True).tap(timeout=30000)
            cafe.get_by_text('The cookies are golden.', exact=True).wait_for(timeout=15000)
            for step in ['Take the tray out', 'Bring cookies to the picnic', 'Walk to the picnic']:
                cafe.get_by_role('button', name=step, exact=True).tap(timeout=30000)
            phone.get_by_role('button', name='✓ Bring the cookies', exact=True).wait_for(timeout=30000)
            assert phone.locator('dialog[open]').count() == 0
            print('PASS Momo decorates, an early pull shows pale cookies, and a recovered batch reaches the picnic',flush=True)
        phone.close()
    assert not errors, errors
    print('PASS 320px, 390px and landscape touch, diagonal steering, release/blur stops and menus, with no back buffer writes while scrolling or walking; physical Safari untested', flush=True)
    browser.close()
