"""Two independent phone-sized logins use the actual Kitty/Melody Blender models."""
import json, os, re, socket, subprocess, tempfile, time
from pathlib import Path
from urllib.parse import urlsplit, quote
from urllib.request import urlopen
from playwright.sync_api import TimeoutError as PlaywrightTimeoutError, expect, sync_playwright


def open_activities(page):
    picker = page.get_by_role('dialog', name='Choose an activity', exact=True)
    if not picker.is_visible():
        page.get_by_role('button', name='Activities', exact=True).tap()
    expect(picker).to_be_visible()
    return picker


def close_activities(page):
    picker = page.get_by_role('dialog', name='Choose an activity', exact=True)
    if picker.is_visible():
        picker.get_by_role('button', name='Close activities', exact=True).tap()
    expect(picker).to_have_count(0)


def play_cafe_menu(host, guest, results, voice, visits, back, ready):
    nancy = host.get_by_role('region', name='Bake, Carry & Serve round', exact=True)
    melody = guest.get_by_role('region', name='Bake, Carry & Serve round', exact=True)

    def button(panel, text):
        return panel.get_by_role('button', name=text, exact=True)

    def tap(page, panel, text):
        page.bring_to_front()
        button(panel, text).tap(timeout=30000)

    def phase(name):
        for panel in (nancy, melody):
            expect(panel).to_have_attribute('data-banquet-phase', name, timeout=40000)

    pairs = ((host, nancy), (guest, melody))
    if voice:
        for page, _ in pairs:
            page.evaluate(VOICE_STATS)
        tap(guest, guest, 'Call Nancy')
        tap(host, host, 'Accept call')
        for page, _ in pairs:
            expect(page.get_by_text('Voice connected', exact=True)).to_be_visible(timeout=40000)

    def walk_until(page, key, condition):
        page.bring_to_front()
        page.keyboard.down(key)
        try:
            page.wait_for_function(condition, timeout=22000)
        finally:
            page.keyboard.up(key)

    walk_until(host, 'ArrowRight', "Number(document.querySelector('#world canvas').dataset.villageX) >= 6.0")
    walk_until(host, 'ArrowUp', "Number(document.querySelector('#world canvas').dataset.villageZ) <= -2.7")
    tap(host, host.locator('.village-actions'), 'Plan a picnic')
    tap(guest, melody, 'Join Nancy')
    phase('menu')
    tap(host, nancy, 'Lemon blossoms')
    expect(melody.locator('dl[aria-label="Our picnic menu"]')).to_contain_text('Lemon blossoms')
    expect(nancy.get_by_text('Waiting for My Melody to choose.', exact=True)).to_be_visible()
    tap(guest, melody, 'Berry tea')
    phase('recipe')
    for page, panel in pairs:
        if button(panel, 'Walk to my café spot').is_visible():
            tap(page, panel, 'Walk to my café spot')
    expect(button(melody, 'Add Flour')).to_be_enabled(timeout=50000)
    for ingredient in ('Flour', 'Butter', 'Lemon zest'):
        tap(guest, melody, 'Add ' + ingredient)
    expect(button(nancy, 'Add Honey')).to_be_enabled(timeout=15000)
    for ingredient in ('Honey', 'Vanilla', 'Oats'):
        tap(host, nancy, 'Add ' + ingredient)
    phase('oven')
    tap(guest, melody, 'Get the cooling tray ready')
    tap(host, nancy, 'Put cookies in the oven')
    host.wait_for_function("document.querySelector('.activity-dock p')?.textContent === 'Golden edges · Pull now'", timeout=18000)
    tap(host, nancy, 'Pull the cookies')
    phase('finish-tray')
    tap(host, nancy, 'Check the warmth')
    tap(guest, melody, 'Glaze the blossoms')
    phase('lift')
    expect(melody.get_by_text('Lemon icing on the cookies.', exact=True)).to_be_visible()
    for page, panel in pairs:
        tap(page, panel, 'Carry to the picnic')
    phase('carry')
    for page, panel in pairs:
        page.wait_for_function("document.querySelector('#world canvas').dataset.sharedTrayGrip === 'paws'", timeout=25000)
        tap(page, panel, 'Steady my side')
    expect(nancy.get_by_text('You steadied the tray together.', exact=True)).to_be_visible()
    phase('serve')
    host.screenshot(path=str(results / 'cafe-menu-at-the-table.png'))
    for page, panel in pairs:
        page.bring_to_front()
        expect(panel.get_by_text('Berry tea', exact=False)).to_be_visible()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
        expect(button(panel, 'Serve our picnic')).to_be_in_viewport()
    tap(host, nancy, 'Serve our picnic')
    phase('toast')
    expect(guest.get_by_text('Nancy poured the tea.', exact=True)).to_be_visible()
    nancy.get_by_text('Round options', exact=True).tap()
    tap(host, nancy, 'Invite a rain shower')
    tap(host, nancy, 'Pick up the tray')
    tap(guest, melody, 'Gather the cups')
    for page, panel in pairs:
        tap(page, panel, 'Walk under the café awning')
    tap(host, nancy, 'Set the picnic back down')
    phase('toast')
    expect(host.get_by_text('Café awning', exact=True)).to_be_visible()
    host.screenshot(path=str(results / 'cafe-menu-under-the-awning.png'))
    expect(melody.get_by_text('Berry tea', exact=False)).to_be_visible()
    if voice:
        for page, _ in pairs:
            expect(page.get_by_text('Voice connected', exact=True)).to_be_visible()
            page.wait_for_function("window.hasVoiceMedia()",
                                   timeout=15000)
    for page, panel in pairs:
        tap(page, panel, 'Ready to toast')
    phase('close-picnic')
    for page, panel in pairs:
        tap(page, panel, 'Taste your dessert')
    tap(host, nancy, 'Pack leftovers')
    guest.bring_to_front()
    melody.get_by_label('After the picnic').select_option('pip')
    tap(guest, melody, 'Finish our picnic')
    phase('done')
    expect(nancy.get_by_text('A little plate is waiting for Pip in the garden.', exact=True)).to_be_visible()
    for page, panel in pairs:
        tap(page, panel, 'Walk to Pip')
        expect(page.get_by_text('Thank you for the picnic treat!', exact=True)).to_be_visible(timeout=30000)
    if voice:
        print('PASS the voice call remained connected through the shared tray carry and picnic service', flush=True)
    print('PASS café jobs, one shared serving action, separate rain jobs, the same meal under the awning, and Pip’s greeting', flush=True)

    def scrapbook(page):
        page.bring_to_front()
        page.get_by_role('button', name='Shared scrapbook', exact=True).tap()
        return page.get_by_role('region', name='Village projects', exact=True)

    expect(host.get_by_role('button', name='Read Pip’s note', exact=True)).to_have_count(0)
    saved = scrapbook(host)
    lemon_page = saved.locator('li').filter(has=host.get_by_role('heading', name='Lemon blossoms', exact=True))
    expect(lemon_page.get_by_text('Café awning', exact=True)).to_be_visible()
    saved.get_by_role('button', name='Close project', exact=True).tap()
    visit_panel = host.get_by_role('dialog', name='Private village visits', exact=True)
    if not visit_panel.is_visible():
        visits(host)
    visit_panel.get_by_role('button', name='Close this private visit', exact=True).click()
    guest.get_by_text('This private visit has ended. Your own home and memories are safe. ♡', exact=True).wait_for(timeout=20000)
    host.get_by_role('button', name='Invite Melody', exact=True).click()
    host.get_by_text('Your village is open. Send your invitation to your friend.', exact=True).wait_for(timeout=30000)
    guest.reload()
    ready(guest)
    if not guest.get_by_role('dialog', name='Private village visits', exact=True).is_visible():
        visits(guest)
    guest.get_by_role('button', name='Join Nancy', exact=True).click(timeout=30000)
    guest.get_by_text('Nancy is visiting with you. ♡', exact=True).wait_for(timeout=35000)
    for page, _ in pairs:
        back(page)
    saved = scrapbook(host)
    saved.get_by_role('button', name='Walk to Pip’s thank-you note', exact=True).tap()
    host.get_by_role('button', name='Read Pip’s note', exact=True).tap(timeout=45000)
    expect(host.get_by_text('I grew you a flower for your next visit.', exact=False)).to_be_visible()
    host.get_by_role('button', name='Close Pip’s note', exact=True).tap()
    lemon_page = saved.locator('li').filter(has=host.get_by_role('heading', name='Lemon blossoms', exact=True))
    lemon_page.get_by_role('button', name='Walk to this spot', exact=True).tap()
    expect(host.locator('.village-route-marker').get_by_text('Café awning', exact=True)).to_be_attached()
    lemon_page.get_by_text('Read or make this recipe again', exact=True).tap()
    lemon_page.get_by_role('button', name='Make this recipe again', exact=True).tap()
    phase('invite')
    expect(melody.get_by_text('Make the saved menu again · Lemon blossoms and Berry tea', exact=True)).to_be_visible()
    tap(guest, melody, 'Join Nancy')
    phase('recipe')
    print('PASS a rainy café memory returns to the awning, Pip leaves a note on the next visit, and the saved menu starts again', flush=True)


def play_bake_carry(host, guest, results):
    pages = [host, guest]
    rounds = [page.get_by_role('region', name='Bake, Carry & Serve round', exact=True) for page in pages]
    nancy, melody = rounds

    def button(panel, name):
        return panel.get_by_role('button', name=name, exact=True)

    def phase(name):
        for panel in rounds:
            expect(panel).to_have_attribute('data-banquet-phase', name, timeout=30000)

    def move_both(name):
        for panel in rounds:
            button(panel, name).tap(timeout=20000)

    guest.get_by_role('button', name='Game settings', exact=True).tap()
    large = guest.get_by_role('checkbox', name='Larger activity controls', exact=True)
    large.check()
    guest.get_by_role('button', name='Close Game settings', exact=True).tap()
    accessible_picker = open_activities(guest)
    food_filter = accessible_picker.get_by_role('button', name='Food & tea', exact=True)
    food_filter.tap()
    expect(food_filter.get_by_text('✓ Selected', exact=True)).to_be_visible()
    assert food_filter.bounding_box()['height'] >= 52
    assert food_filter.evaluate("e => parseFloat(getComputedStyle(e).fontSize)") >= 16
    assert guest.evaluate('document.documentElement.scrollWidth <= innerWidth')
    close_activities(guest)
    guest.get_by_role('button', name='Game settings', exact=True).tap()
    large.uncheck()
    guest.get_by_role('button', name='Close Game settings', exact=True).tap()
    for page in pages:
        page.evaluate("window.originalRoundCanvas = document.querySelector('#world canvas')")
    for page in pages:
        expect(page.get_by_role('group', name='Play together', exact=True)
               .get_by_role('button', name='Activities', exact=True)).to_be_visible()
    picker = open_activities(host)
    filters = picker.get_by_role('group', name='Filter activities')
    filter_y = [button.bounding_box()['y'] for button in filters.get_by_role('button').all()]
    assert max(filter_y) - min(filter_y) < 2, filter_y
    picker.get_by_role('button', name='Food & tea', exact=True).tap()
    expect(picker.get_by_role('button', name='Food & tea', exact=True)).to_have_attribute('aria-pressed', 'true')
    expect(picker.get_by_role('button', name='Bake together', exact=True)).to_contain_text('Multi-step')
    expect(picker.get_by_role('button', name='Picnic', exact=True)).to_contain_text('Quick')
    host.screenshot(path=str(results/'nancy-activity-picker.png'))
    picker.get_by_text('Bake, Carry & Serve', exact=True).tap()
    jobs = picker.get_by_role('group', name='Who runs the oven?', exact=True)
    button(jobs, 'Melody').tap()
    expect(button(jobs, 'Melody')).to_have_attribute('aria-pressed', 'true')
    button(jobs, 'Nancy').tap()
    button(host, 'Garden tea').tap()
    phase('invite')
    for page in pages:
        # Entering the phone layout changes the canvas dimensions once.
        page.evaluate("new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")
        assert page.evaluate("document.querySelector('#world canvas') === window.originalRoundCanvas")
        issues = page.evaluate('window.finishVillageWatch()')
        assert set(issues) <= {'back buffer resized', 'back buffer reset'}, issues
        page.evaluate('window.finishVillageWatch = watchVillage()')
    button(melody.get_by_role('group', name='Play together', exact=True), 'Accept café challenge').tap()
    phase('recipe')
    expect(nancy.locator('[aria-current=step]')).to_have_text('Recipe')
    expect(button(nancy, 'End order')).to_be_hidden()
    details = button(nancy, 'Activity details')
    details.tap()
    expect(button(nancy, 'Close details')).to_have_attribute('aria-expanded', 'true')
    nancy.get_by_text('Round options', exact=True).tap()
    button(nancy, 'End order').tap()
    expect(nancy.get_by_text('End this order for both players?', exact=True)).to_be_visible()
    button(nancy, 'Keep playing').tap()
    nancy.get_by_text('Round options', exact=True).tap()
    button(nancy, 'Close details').tap()
    guest.bring_to_front()
    melody.get_by_text('Round options', exact=True).tap()
    button(melody, 'I need a minute').tap()
    expect(nancy.get_by_text('Melody needs a minute.', exact=True)).to_be_visible()
    host.bring_to_front()
    button(nancy, 'Ready to continue').tap()
    expect(nancy.get_by_text('Waiting for Melody to be ready.', exact=True)).to_be_visible()
    guest.bring_to_front()
    button(melody, 'Ready to continue').tap()
    expect(button(nancy, 'Ready to continue')).to_have_count(0)
    for page, panel in zip(pages, rounds):
        walk = button(panel, 'Walk to my café spot')
        if walk.count():
            walk.tap()
            expect(page.locator('.village-route-marker[data-guided-route="walking"]')).to_have_text('Your café spot')
    expect(button(nancy, 'Share recipe card')).to_be_enabled(timeout=25000)
    for page in pages:
        expect(page.locator('.village-route-marker[data-guided-route="arrived"]')).to_have_text('Your café spot')
    expect(melody.get_by_text('Your turn to add ingredients.', exact=False)).to_be_visible()
    assert melody.get_by_role('list', name='Recipe card').count() == 0
    button(nancy, 'Share recipe card').tap()
    expect(melody.get_by_role('list', name='Recipe card')).to_contain_text('Lemon zest')
    button(melody, 'Add Cocoa').tap()
    portrait_scene = guest.locator('#world').bounding_box()
    panel = guest.locator('.visit-rounds').bounding_box()
    assert 150 <= portrait_scene['height'] and portrait_scene['y'] >= -1
    assert portrait_scene['y'] + portrait_scene['height'] <= panel['y'] + 1
    assert panel['y'] + panel['height'] <= guest.viewport_size['height'] + 1
    handle = button(melody, 'Activity details')
    assert handle.evaluate("""el => {
        const rect = el.getBoundingClientRect();
        const hit = y => el.contains(document.elementFromPoint(rect.x + rect.width / 2, y));
        return rect.height >= 44 && hit(rect.top + 4) && hit(rect.bottom - 4);
    }"""), 'The details handle can be tapped while the ingredient grid is visible'
    guest.screenshot(path=str(results/'nancy-mobile-recipe.png'))
    expect(nancy.get_by_text('Recipe corrections 1', exact=True)).to_be_visible()
    for ingredient in ['Flour', 'Butter', 'Lemon zest']:
        button(melody, f'Add {ingredient}').tap()
    expect(melody.get_by_role('list', name='Recipe card')).to_contain_text('Vanilla')
    assert nancy.get_by_role('list', name='Recipe card').count() == 0
    for ingredient in ['Honey', 'Oats', 'Vanilla']:
        button(nancy, f'Add {ingredient}').tap()
    phase('oven')
    print('PASS each player gets a different recipe card, an ingredient mistake is counted, and the baker swaps', flush=True)

    dock = nancy.get_by_role('group', name='Current activity action', exact=True)
    expect(button(melody, 'Get the cooling tray ready')).to_be_enabled()
    button(melody, 'Get the cooling tray ready').tap()
    button(melody, 'Lavender icing').tap()
    expect(nancy.get_by_text('Lavender icing selected for this batch.', exact=True)).to_be_visible()
    button(dock, 'Put cookies in the oven').tap()
    button(nancy, 'Pull the cookies').tap()
    expect(nancy.get_by_text('Too pale. Put the tray back to finish the bake.', exact=True)).to_be_visible()
    button(nancy, 'Return cookies to the oven').tap()
    dock_box = dock.bounding_box()
    assert dock_box['y'] + dock_box['height'] <= host.viewport_size['height']
    pull_box = button(dock, 'Pull the cookies').bounding_box()
    guest.evaluate("""() => {
        const canvas = document.querySelector('#world canvas');
        window.sawBakerPull = false;
        new MutationObserver(() => {
            if (canvas.dataset.hostTogetherWork === 'pull') window.sawBakerPull = true;
        }).observe(canvas, { attributes: true, attributeFilter: ['data-host-together-work'] });
    }""")
    host.wait_for_function("document.querySelector('.activity-dock p')?.textContent === 'Golden edges · Pull now'",
                           timeout=14000, polling=80)
    host.touchscreen.tap(pull_box['x'] + pull_box['width'] / 2, pull_box['y'] + pull_box['height'] / 2)
    phase('lift')
    guest.wait_for_function('window.sawBakerPull', timeout=12000)
    expect(melody.get_by_text('Lavender icing on the cookies.', exact=True)).to_be_visible()
    guest.screenshot(path=str(results/'shared-cafe-tray.png'))
    expect(melody.get_by_text('Golden cookies! Each player takes one side of the tray.', exact=True)).to_be_visible()
    move_both('Grip my side')
    phase('carry')
    print('PASS Melody prepares the cooling tray, and Nancy recovers an early pull and gets a golden batch', flush=True)

    host.bring_to_front()
    pad = host.get_by_role('group', name='Thumb control for walking', exact=True)
    rect = pad.bounding_box()
    x, y = rect['x'] + rect['width'] / 2, rect['y'] + rect['height'] / 2
    assert x >= 0 and y >= 0 and y + 22 < host.viewport_size['height']
    cdp = host.context.new_cdp_session(host)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y, 'id': 1}]})
    try:
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x, 'y': y + 22, 'id': 1}]})
        expect(nancy.get_by_text('A cookie fell! Meet at the dropped cookie to pick it up.', exact=True)).to_be_visible(timeout=20000)
    finally:
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        cdp.detach()
    expect(melody.get_by_text('A cookie fell! Meet at the dropped cookie to pick it up.', exact=True)).to_be_visible(timeout=10000)
    # Each account can walk to the cookie separately before lifting it together.
    for page, panel in [(guest, melody), (host, nancy)]:
        page.bring_to_front()
        canvas = page.locator('#world canvas')
        before = [float(canvas.get_attribute(name)) for name in ['data-village-x', 'data-village-z']]
        button(panel, 'Walk to fallen cookie').tap()
        page.wait_for_function("""([x, z]) => {
            const d = document.querySelector('#world canvas').dataset;
            return d.villageRoute === '0' && Math.hypot(d.villageX - x, d.villageZ - z) > .5;
        }""", arg=before, timeout=20000)
    expect(button(nancy, 'Pick up cookie')).to_be_enabled(timeout=12000)
    button(nancy, 'Pick up cookie').tap()
    for panel in rounds:
        expect(panel.get_by_text('1 spill', exact=True)).to_be_visible()
    print('PASS walking away with one side spills a visible cookie that the pair can recover', flush=True)

    for place in ['Plaza lane', 'Willow bend', 'Picnic table']:
        button(nancy, f'Walk to {place}').tap(timeout=30000)
        expect(button(nancy, 'Waiting for My Melody to walk')).to_be_disabled()
        button(melody, f'Walk to {place}').tap(timeout=30000)
        print(f'Both players agreed to walk to {place}', flush=True)
    phase('serve')
    for page in pages:
        page.wait_for_function("document.querySelector('#world canvas').dataset.villageRoute === '0'")
    for panel, cookie, tea in [(nancy, 'Flower', 'Mint tea'), (melody, 'Heart', 'Honey tea')]:
        for group, choice in [('Cookie', cookie), ('Tea', tea)]:
            picks = panel.get_by_role('group', name=group, exact=True)
            radio = picks.get_by_role('radio', name=choice, exact=True)
            radio.locator('..').tap()
            expect(radio).to_be_checked()
        button(panel, 'Serve my setting').tap()
    phase('toast')
    for page in pages:
        page.evaluate("""() => {
            const canvas = document.querySelector('#world canvas');
            window.bakeToastSeen = false;
            new MutationObserver((_, observer) => {
                if (canvas.dataset.hostPicnic === 'toast' && canvas.dataset.guestPicnic === 'toast') {
                    window.bakeToastSeen = true;
                    observer.disconnect();
                }
            }).observe(canvas, { attributes: true, attributeFilter: ['data-host-picnic', 'data-guest-picnic'] });
        }""")
    button(nancy, 'Ready to toast').tap()
    expect(nancy.get_by_text('Cup ready. Waiting for My Melody.', exact=True)).to_be_visible()
    button(melody, 'Ready to toast').tap()
    phase('done')
    for page, panel in zip(pages, rounds):
        expect(panel.get_by_text('Cheers! You served the picnic together.', exact=True)).to_be_visible()
        page.wait_for_function('window.bakeToastSeen', timeout=12000)
        for score in ['88/100', '100/100', '85/100']:
            expect(panel.get_by_text(score, exact=True).first).to_be_visible()
        assert page.evaluate('window.finishVillageWatch()') == []
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    guest.bring_to_front()
    melody.get_by_role('button', name='Activity details', exact=True).tap()
    button(melody, 'Taste your cookie').tap()
    expect(button(melody, 'Cookie tasted ✓')).to_be_disabled()
    assert button(nancy, 'Taste your cookie').count() == 1
    melody.get_by_role('button', name='Close details', exact=True).tap()
    print('PASS a shared café break needs both players ready and each person can taste their own cookie', flush=True)
    host.bring_to_front()
    host.screenshot(path=str(results/'nancy-bake-carry-mobile.png'))
    host.set_viewport_size({'width': 812, 'height': 375})
    host.evaluate('window.scrollTo(0, 0)')
    assert host.evaluate("document.querySelector('#world canvas') === window.originalRoundCanvas")
    landscape_scene = host.locator('#world').bounding_box()
    landscape_actions = host.locator('.visit-rounds').bounding_box()
    assert landscape_scene['x'] + landscape_scene['width'] <= landscape_actions['x'] + 1
    assert abs(landscape_scene['y'] - landscape_actions['y']) < 4
    assert landscape_scene['y'] + landscape_scene['height'] <= 376
    assert landscape_actions['y'] + landscape_actions['height'] <= 376
    expect(host.get_by_role('button', name='Activities', exact=True)).to_be_visible()
    host.screenshot(path=str(results/'nancy-mobile-landscape.png'))
    host.set_viewport_size({'width': 320, 'height': 568})
    print('PASS the scene and touch controls fit a narrow portrait and a short landscape screen', flush=True)
    button(nancy, 'Play again').tap()
    phase('invite')
    expect(melody.get_by_text('Garden tea', exact=True)).to_be_visible()
    button(melody, 'Swap jobs and accept').tap()
    phase('recipe')
    expect(melody.get_by_text('Your job · Run the oven', exact=True)).to_be_visible()
    expect(nancy.get_by_text('Your job · Cooling tray and icing', exact=True)).to_be_visible()
    nancy.get_by_text('Round options', exact=True).tap()
    button(nancy, 'End order').tap()
    button(nancy, 'End the order').tap()
    expect(nancy).to_have_count(0)
    open_activities(host)
    host.get_by_text('Bake, Carry & Serve', exact=True).tap()
    button(host, 'Berry gathering').tap()
    expect(melody.get_by_text('Berry gathering', exact=True)).to_be_visible()
    button(melody, 'Decline order').tap()
    expect(nancy).to_have_count(0)
    picker = open_activities(host)
    photos = picker.get_by_role('button', name='Photos', exact=True)
    host.set_viewport_size({'width': 320, 'height': 568})
    photos.tap()
    expect(photos).to_have_attribute('aria-pressed', 'true')
    expect(picker.get_by_role('button', name='Village photo album', exact=True)).to_be_visible()
    expect(picker.get_by_text('Bake, Carry & Serve', exact=True)).to_have_count(0)
    assert host.evaluate('document.documentElement.scrollWidth <= innerWidth')
    world = host.locator('#world canvas')
    before = world.get_attribute('data-village-x')
    host.keyboard.press('h')
    host.keyboard.press('ArrowRight')
    expect(host.locator('main')).to_have_attribute('data-view-only', 'false')
    assert abs(float(world.get_attribute('data-village-x')) - float(before)) < .05
    host.keyboard.press('Escape')
    expect(picker).to_have_count(0)
    expect(host.get_by_role('button', name='Activities', exact=True)).to_be_focused()
    print('PASS category filters fit a 320-pixel viewport and Escape returns focus to Activities', flush=True)
    print('PASS both carry to their seats, serve different settings, toast and score in the same canvas, and can choose a new order', flush=True)


def play_minigames(host, guest, ready, back, results):
    def open_activity(page, name):
        page.bring_to_front()
        open_activities(page)
        summary = page.get_by_text(name, exact=True)
        if not summary.locator('..').evaluate('details => details.open'):
            summary.tap()
        return page.get_by_text(name, exact=True).locator('..')

    def reload_guest():
        guest.bring_to_front()
        guest.reload()
        ready(guest)
        guest.get_by_text('Nancy is visiting with you. ♡', exact=True).wait_for(timeout=30000)
        back(guest)

    trail_name = 'Village clue trail'
    host_trail = open_activity(host, trail_name)
    host_trail.get_by_role('button', name='Start clue trail', exact=True).tap()
    guest_trail = open_activity(guest, trail_name)
    guest_trail.get_by_text('Your clue', exact=True).wait_for()
    assert guest_trail.get_by_text('Your partner’s clue', exact=True).count() == 0
    assert host_trail.get_by_text('Your partner’s clue', exact=True).count() == 0
    host.bring_to_front()
    host_trail.get_by_role('button', name='Share my clue', exact=True).tap()
    reload_guest()
    guest.get_by_role('button', name='Read your partner’s clue', exact=True).tap()
    guest_trail = guest.get_by_role('dialog', name='Choose an activity', exact=True).get_by_text(trail_name, exact=True).locator('..')
    expect(guest_trail).to_have_attribute('open', '')
    guest_trail.get_by_text('Your partner’s clue', exact=True).wait_for()
    assert guest_trail.get_by_role('group', name='Clue trail landmarks').count() == 0
    guest_trail.get_by_role('button', name='Share my clue', exact=True).tap()
    host_trail.get_by_text('Your partner’s clue', exact=True).wait_for()

    host_clue = host_trail.get_by_text('Your clue', exact=True).locator('..').inner_text()
    guest_clue = guest_trail.get_by_text('Your clue', exact=True).locator('..').inner_text()
    places = ['Little plaza', 'Momo’s café', 'Pip’s garden', 'Picnic table']
    matching = [name for name in places if
                ('no apostrophe' in host_clue) == ('’' not in name) and
                ('starts with P' in guest_clue) == name.startswith('P')]
    assert len(matching) == 1, (host_clue, guest_clue)
    place = matching[0]
    wrong = next(name for name in places if name != place)
    for choice in [wrong, place]:
        for page, trail in [(host, host_trail), (guest, guest_trail)]:
            page.bring_to_front()
            trail.get_by_role('group', name='Clue trail landmarks').get_by_role('button', name=choice, exact=True).tap()
        if choice == wrong:
            for trail in [host_trail, guest_trail]:
                trail.get_by_text('Try another place that fits both clues.', exact=True).wait_for()
    for page, trail in [(host, host_trail), (guest, guest_trail)]:
        page.bring_to_front()
        trail.get_by_text(f'You solved it! Meet at {place} and find one ribbon each.', exact=True).wait_for()
        close_activities(page)
        walk = page.get_by_role('button', name=f'Walk to {place} for the clue trail', exact=True)
        if walk.count():
            walk.tap()
    for page in [host, guest]:
        page.get_by_role('button', name='Find my ribbon', exact=True).wait_for(timeout=65000)
        page.wait_for_function("document.querySelector('#world canvas').dataset.clueRibbons === '2'")
    host.bring_to_front()
    host.screenshot(path=str(results/'accounts-clue-ribbons.png'))
    host.get_by_role('button', name='Find my ribbon', exact=True).tap()
    guest.wait_for_function("document.querySelector('#world canvas').dataset.clueRibbons === '1'")
    guest.bring_to_front()
    guest.get_by_role('button', name='Find my ribbon', exact=True).tap()
    for page in [host, guest]:
        open_activity(page, trail_name).get_by_text('You found both ribbons together. ♡', exact=True).wait_for()
        page.wait_for_function("document.querySelector('#world canvas').dataset.clueRibbons === '0'")
        page.get_by_text(trail_name, exact=True).tap()
    print('PASS private clues, refresh, revised guesses, the shared walk and two visible ribbons',flush=True)

    match_name = 'Petal match'
    host_match = open_activity(host, match_name)
    host_match.get_by_role('button', name='Play petal match', exact=True).tap()
    host_match.get_by_role('button', name='Rose', exact=True).tap()
    reload_guest()
    guest.get_by_role('button', name='Pick your petal', exact=True).tap()
    guest_match = guest.get_by_role('dialog', name='Choose an activity', exact=True).get_by_text(match_name, exact=True).locator('..')
    expect(guest_match).to_have_attribute('open', '')
    guest_match.get_by_text('Your partner has picked. Now choose your flower.', exact=True).wait_for()
    assert guest_match.get_by_text('You matched', exact=False).count() == 0
    guest_match.get_by_role('button', name='Rose', exact=True).tap()
    for match in [host_match, guest_match]:
        match.get_by_text('You matched on rose! ♡', exact=True).wait_for()
        match.get_by_text('1 match in 1 round together', exact=True).wait_for()
    guest_match.get_by_role('button', name='Play another round', exact=True).tap()
    guest_match.get_by_role('button', name='Lavender', exact=True).tap()
    host.bring_to_front()
    host_match.get_by_role('button', name='Daisy', exact=True).tap()
    host_match.get_by_text('You picked daisy. Your partner picked lavender.', exact=True).wait_for()
    guest_match.get_by_text('You picked lavender. Your partner picked daisy.', exact=True).wait_for()
    for page in [host, guest]:
        page.bring_to_front()
        page.get_by_text('1 match in 2 rounds together', exact=True).wait_for()
        close_activities(page)
    print('PASS secret flower choices after refresh, a match and a replay with different choices',flush=True)


def play_bench_tea(host, guest, ready, back, results):
    def sit(page):
        page.bring_to_front()
        open_activities(page)
        bench = page.get_by_text('Bench tea', exact=True)
        if not bench.locator('..').evaluate('el => el.open'):
            bench.tap()
        walk = page.get_by_role('button',name='Walk to my bench seat',exact=True)
        if walk.count():
            walk.tap()
        chair = page.get_by_role('button',name='Sit at the tea bench',exact=True)
        chair.wait_for(timeout=65000)
        chair.tap()
        controls = page.get_by_role('group',name='At the tea bench',exact=True)
        controls.wait_for(timeout=20000)
        return controls

    host_bench = sit(host)
    assert host_bench.get_by_role('button',name='Ready to toast',exact=True).is_disabled()
    guest_bench = sit(guest)
    for page in [host,guest]:
        page.wait_for_function("""() => {
            const d = document.querySelector('#world canvas').dataset;
            return d.hostBench === 'seated' && d.guestBench === 'seated' && d.remoteHolding === 'cup';
        }""",timeout=35000)
    host.bring_to_front()
    host.screenshot(path=str(results/'accounts-bench-tea.png'))
    host_bench.get_by_role('button',name='Ready to toast',exact=True).tap()
    host_bench.get_by_text('You’re ready. Waiting for your partner.',exact=True).wait_for()
    guest.bring_to_front()
    guest.reload()
    ready(guest)
    guest.get_by_text('Nancy is visiting with you. ♡',exact=True).wait_for(timeout=30000)
    back(guest)
    guest_bench = guest.get_by_role('group',name='At the tea bench',exact=True)
    guest_bench.wait_for(timeout=25000)
    host_bench.get_by_text('You’re ready. Waiting for your partner.',exact=True).wait_for()
    for page in [host,guest]:
        page.wait_for_function("document.querySelector('#world canvas').dataset.guestBench === 'seated'",timeout=25000)
        page.evaluate("""() => {
            window.benchFrames = [];
            const canvas = document.querySelector('#world canvas');
            const observer = new MutationObserver(() => {
                const d = canvas.dataset;
                if (d.hostBench === 'toast' && d.guestBench === 'toast') {
                    benchFrames.push([Date.now(), Number(d.hostBenchPhase), Number(d.guestBenchPhase)]);
                }
            });
            observer.observe(canvas, {attributes:true, attributeFilter:['data-guest-bench-phase']});
        }""")
    guest.bring_to_front()
    guest_bench.get_by_role('button',name='Ready to toast',exact=True).tap()
    for page in [host,guest]:
        page.wait_for_function('benchFrames.length > 0',timeout=10000)
        frames = page.evaluate('benchFrames')
        assert all(abs(kitty-melody) < 0.1 for _,kitty,melody in frames), frames[:3]
        page.wait_for_function("document.querySelector('#world canvas').dataset.hostBench === 'seated'")
    starts = [page.evaluate('benchFrames[0][0] - 1000 * benchFrames[0][1]') for page in [host,guest]]
    assert abs(starts[0]-starts[1]) < 200, starts
    guest_bench.get_by_role('button',name='Stand up',exact=True).tap()
    host_bench.get_by_text('There’s a seat for your partner.',exact=True).wait_for()
    host.bring_to_front()
    host_bench.get_by_role('button',name='Stand up',exact=True).tap()
    expect(host.get_by_role('button',name='Dance together',exact=True)).to_be_enabled(timeout=15000)
    print('PASS separate seated tea poses, readiness across refresh, synchronized cup raise and standing up',flush=True)


def play_market(host, guest, ready, back, results):
    def open_market(page):
        page.bring_to_front()
        nearby = page.get_by_role('button', name='Open market stall', exact=True)
        if nearby.is_visible():
            nearby.tap()
        else:
            open_activities(page)
            page.get_by_role('button', name='Little Village Market', exact=True).tap()
        return page.get_by_role('dialog', name='Little Village Market', exact=True)

    def hand_over(dialog, choice):
        item = dialog.get_by_role('button', name=choice, exact=True)
        item.tap()
        item.and_(dialog.locator('[aria-pressed=true]')).wait_for()
        dialog.get_by_role('button', name='Hand over my parcel', exact=True).tap()

    def close(dialog):
        dialog.get_by_role('button', name='Close Little Village Market', exact=True).tap()

    for page in [host, guest]:
        market = open_market(page)
        assert market.get_by_role('button', name='Open the stall', exact=True).is_disabled()
        market.get_by_role('button', name='Walk to my stall spot', exact=True).tap()
        page.get_by_role('button', name='Open market stall', exact=True).wait_for(timeout=65000)
    host.bring_to_front()
    host.screenshot(path=str(results/'accounts-market-stall.png'))
    host_market = open_market(host)
    guest_market = open_market(guest)
    host.bring_to_front()
    host_market.get_by_role('button', name='Open the stall', exact=True).tap()
    host_market.get_by_role('region', name='Your order ticket').get_by_text('peach tea', exact=True).wait_for()
    guest_market.get_by_role('heading', name='Your stock shelf').wait_for()
    assert guest_market.get_by_role('region', name='Your order ticket').count() == 0
    host_market.get_by_role('button', name='Tell partner which drink to wrap').tap()
    guest_market.get_by_role('log').get_by_text('Could you wrap the peach tea?', exact=False).wait_for()
    hand_over(host_market, 'Strawberry shortcake')
    guest.bring_to_front()
    hand_over(guest_market, 'Lavender lemonade')
    for market in [host_market, guest_market]:
        market.get_by_text('Something was different from the order.', exact=False).wait_for()
        assert market.get_by_text('0 of 3 orders served', exact=True).is_visible()

    host.bring_to_front()
    hand_over(host_market, 'Strawberry shortcake')
    host_market.get_by_text('Your parcel is on the counter.', exact=False).wait_for()
    guest.bring_to_front()
    guest.reload()
    ready(guest)
    guest.get_by_text('Nancy is visiting with you. ♡', exact=True).wait_for(timeout=30000)
    back(guest)
    guest_market = open_market(guest)
    guest_market.get_by_text('Your partner’s parcel is on the counter.', exact=True).wait_for()
    hand_over(guest_market, 'Peach tea')
    host_market.get_by_text('1 of 3 orders served', exact=True).wait_for()
    guest_market.get_by_role('button', name='Next customer', exact=True).tap()
    guest_market.get_by_role('region', name='Your order ticket').get_by_text('lavender lemonade', exact=True).wait_for()
    host_market.get_by_role('heading', name='Your stock shelf').wait_for()
    guest_market.get_by_role('textbox', name='Message at the market').fill('Lavender lemonade, please!')
    guest_market.get_by_role('button', name='Send', exact=True).tap()
    host_market.get_by_role('log').get_by_text('Lavender lemonade, please!', exact=False).wait_for()
    hand_over(guest_market, 'Honey bun')
    host.bring_to_front()
    hand_over(host_market, 'Lavender lemonade')
    host_market.get_by_text('2 of 3 orders served', exact=True).wait_for()
    host_market.get_by_role('button', name='Next customer', exact=True).tap()
    host_market.get_by_role('region', name='Your order ticket').get_by_text('strawberry milk', exact=True).wait_for()
    host.screenshot(path=str(results/'accounts-market-ticket.png'))
    hand_over(host_market, 'Butter cookie')
    guest.bring_to_front()
    hand_over(guest_market, 'Strawberry milk')
    images = []
    for page, market in [(host, host_market), (guest, guest_market)]:
        page.bring_to_front()
        market.get_by_text('3 of 3 orders served', exact=True).wait_for()
        with page.expect_download() as result:
            market.get_by_role('link', name='Download market keepsake').tap()
        download = result.value
        assert download.suggested_filename == 'little-village-market-1.png'
        images.append(Path(download.path()).read_bytes())
    assert images[0] == images[1] and images[0].startswith(b'\x89PNG')
    guest_market.get_by_role('button', name='Start another shift', exact=True).tap()
    guest_market.get_by_role('region', name='Your order ticket').get_by_text('warm cocoa', exact=True).wait_for()
    assert host_market.get_by_role('link', name='Download market keepsake').is_visible()
    for page, market in [(host, host_market), (guest, guest_market)]:
        page.bring_to_front()
        close(market)
    print('PASS three market orders, private ticket and stock, chat, correction, refresh, job swaps and both keepsake downloads',flush=True)


ROOT=Path(__file__).resolve().parent.parent
BASE=os.environ.get('KITTY_BASE_URL','http://127.0.0.1:8081').rstrip('/')

def play_picnic_outing(host, guest, results):
    def button(page, name):
        return page.get_by_role('button', name=name, exact=True)

    def outing(page):
        return page.get_by_role('region', name='Picnic outing', exact=True)

    def journal(page):
        return page.get_by_role('dialog', name='Our keepsake journal', exact=True)

    host.bring_to_front()
    expect(host.locator('.village-guide > p')).to_contain_text('Melody is')
    expect(guest.locator('.village-guide > p')).to_contain_text('Nancy is')
    thumb = host.get_by_role('group', name='Thumb control for walking', exact=True).bounding_box()
    option = button(host, 'Places & memories').bounding_box()
    assert option['x'] - thumb['x'] - thumb['width'] >= 18
    cdp = host.context.new_cdp_session(host)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{
        'x': thumb['x'] + thumb['width'] / 2, 'y': thumb['y'] + thumb['height'] / 2,
    }]})
    try:
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{
            'x': option['x'] + option['width'] / 2, 'y': option['y'] + option['height'] / 2,
        }]})
    finally:
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        cdp.detach()
    expect(host.locator('dialog[open]')).to_have_count(0)
    button(host, 'Come here').tap()
    expect(host.get_by_text('Tap a place or object to place your marker.', exact=True)).to_be_visible()
    button(host, 'Mark my spot').tap()
    expect(host.locator('.outing-world-target')).to_be_visible()
    guest.bring_to_front()
    button(guest, 'Walk to marker').tap()
    button(guest, 'On my way').tap()
    expect(host.get_by_text('My Melody · On my way', exact=True)).to_be_visible()
    guest.wait_for_function("document.querySelector('#world canvas').dataset.villageRoute === '0'", timeout=45000)
    button(guest, 'Come here').tap()
    floor = guest.locator('#world canvas')
    floor.scroll_into_view_if_needed()
    bounds = floor.bounding_box()
    for fx, fy in [(.42, .64), (.34, .69), (.52, .72), (.22, .60), (.5, .51), (.72, .64), (.66, .76)]:
        x = bounds['x'] + bounds['width'] * fx
        y = min(bounds['y'] + bounds['height'] * fy, guest.viewport_size['height'] - 20)
        if not floor.evaluate("(canvas, point) => document.elementFromPoint(...point) === canvas", [x, y]):
            continue
        guest.touchscreen.tap(x, y)
        if guest.locator('main').get_attribute('data-placing-meetup') != 'true':
            break
    expect(host.get_by_text('My Melody marked a spot to meet.', exact=True)).to_be_visible()
    expect(guest.locator('dialog[open]')).to_have_count(0)

    host.bring_to_front()
    open_activities(host)
    button(host, 'Plan a picnic').tap()
    expect(outing(host)).to_have_attribute('data-outing-phase', 'plan')
    host.evaluate("""() => {
        const send = WebSocket.prototype.send;
        window.sendPicnicChoice = null;
        WebSocket.prototype.send = function (data) {
            const packet = JSON.parse(data);
            if (packet.type === 'outing' && packet.action === 'food') {
                window.sendPicnicChoice = () => send.call(this, data);
                return;
            }
            return send.call(this, data);
        };
    }""")
    button(outing(host), 'Lemon tarts').tap()
    expect(button(outing(host), '✓ Lemon tarts')).to_have_attribute('aria-pressed', 'true')
    expect(outing(host).get_by_text('Saving…', exact=True)).to_be_visible()
    expect(button(outing(host), 'Berry sandwiches')).to_be_disabled()
    guest.bring_to_front()
    expect(guest.get_by_text('Nancy is planning a picnic.', exact=True)).to_be_visible()
    button(guest, 'Help plan the picnic').tap()
    expect(outing(guest).get_by_text('Waiting for Nancy to pick the food.', exact=True)).to_be_visible()
    host.evaluate('window.sendPicnicChoice()')
    expect(outing(guest).get_by_text('Lemon tarts', exact=True)).to_be_visible()
    expect(outing(host).get_by_text('Saving…', exact=True)).to_have_count(0)
    button(outing(guest), 'Pip’s garden').tap()
    for page in [host, guest]:
        page.bring_to_front()
        button(outing(page), 'Walk to my picnic spot').tap()
        page.wait_for_function("document.querySelector('#world canvas').dataset.outingSpot === 'garden'", timeout=65000)
    host.bring_to_front()
    button(outing(host), 'Set out the food').tap()
    guest.bring_to_front()
    button(outing(guest), 'Lavender').tap()
    expect(outing(host).get_by_text('Lavender', exact=True)).to_be_visible()
    guest_init = '''
        const schedule = window.setTimeout.bind(window);
        window.setTimeout = (callback, delay, ...args) =>
            schedule(callback, delay === 700 ? 2600 : delay, ...args);
    '''
    guest.add_init_script(guest_init)
    guest.reload(wait_until='domcontentloaded')
    expect(button(outing(guest), '✓ Lavender')).to_have_attribute('aria-pressed', 'true', timeout=60000)
    expect(guest.locator('dialog[open]')).to_have_count(0)
    expect(button(outing(guest), 'Garden melody')).to_be_enabled(timeout=60000)
    guest.evaluate("""() => {
        const send = WebSocket.prototype.send;
        let dropped = false;
        WebSocket.prototype.send = function (data) {
            const packet = JSON.parse(data);
            if (!dropped && packet.type === 'outing' && packet.action === 'flowers') {
                dropped = true;
                this.close(4001, 'Temporary signal loss in test');
                return;
            }
            return send.call(this, data);
        };
    }""")
    button(outing(guest), 'Daisies').tap()
    expect(outing(host).get_by_text('Melody is reconnecting…', exact=True)).to_be_visible(timeout=10000)
    expect(outing(guest).get_by_text('Reconnecting to your picnic…', exact=True)).to_be_visible()
    expect(button(outing(guest), '✓ Daisies')).to_have_attribute('aria-pressed', 'true')
    expect(outing(host).get_by_text('Daisies', exact=True)).to_be_visible(timeout=20000)
    button(outing(guest), 'Lavender').tap()
    expect(outing(host).get_by_text('Lavender', exact=True)).to_be_visible()
    expect(host.locator('.activity-stage-caption')).to_have_text('Melody placed lavender on the table.')
    button(outing(guest), 'Garden melody').tap()
    expect(outing(host)).to_have_attribute('data-outing-phase', 'photo')
    expect(outing(host).get_by_text('Garden melody', exact=True)).to_be_visible()
    print('PASS slow choices confirm locally first, and Melody’s flowers survive a reload and a dropped connection', flush=True)

    host.bring_to_front()
    button(outing(host), 'Wave').tap()
    button(outing(host), 'Wide framing').tap()
    guest.bring_to_front()
    button(outing(guest), 'Wink').tap()
    for page in [host, guest]:
        scene = page.locator('#world canvas')
        expect(scene).to_have_attribute('data-outing-frame', 'wide')
        expect(scene).to_have_attribute('data-host-together-expression', 'wave')
        expect(scene).to_have_attribute('data-guest-together-expression', 'wink')
    guest.screenshot(path=str(results/'shared-picnic-preview.png'))
    for index in range(1, 3):
        title = 'Ready for picnic photo' if index == 1 else 'Ready for another photo'
        host.bring_to_front()
        button(outing(host), title).tap()
        expect(button(outing(host), 'Cancel ready')).to_be_visible()
        guest.bring_to_front()
        button(outing(guest), title).tap()
        for page in [host, guest]:
            expect(page.locator('.activity-stage-caption')).to_contain_text('Photo in')
        for page in [host, guest]:
            expect(outing(page).get_by_role('button', name=re.compile(rf'Photo {index}$')).locator('img')).to_be_visible(timeout=18000)
    guest.bring_to_front()
    button(outing(guest), 'Photo 2').tap()
    expect(button(outing(host), '✓ Photo 2')).to_have_attribute('aria-pressed', 'true')
    button(outing(guest), 'Suggest a retake').tap()
    expect(outing(host).get_by_text('Melody suggested retaking photo 2.', exact=False)).to_be_visible()
    expect(button(outing(host), '✓ Photo 2').locator('img')).to_be_visible()
    button(outing(host), 'Keep the current shot').tap()
    expect(outing(guest).get_by_text('You suggested retaking photo 2.', exact=False)).to_have_count(0)
    original = button(outing(host), '✓ Photo 2').locator('img').get_attribute('src')
    guest.bring_to_front()
    button(outing(guest), 'Stand still').tap()
    button(outing(guest), 'Close framing').tap()
    expect(host.locator('#world canvas')).to_have_attribute('data-outing-frame', 'portrait')
    button(outing(guest), 'Suggest a retake').tap()
    host.bring_to_front()
    button(outing(host), 'Ready to retake').tap()
    guest.bring_to_front()
    button(outing(guest), 'Ready to retake').tap()
    expect(outing(guest).get_by_text('You suggested retaking photo 2.', exact=False)).to_have_count(0, timeout=20000)
    for page in [host, guest]:
        photo = button(outing(page), '✓ Photo 2').locator('img')
        expect(photo).to_be_visible(timeout=18000)
        assert photo.get_attribute('src') != original, 'Both players should see the closer replacement'
    button(outing(guest), 'Save to our journal').tap()
    expect(outing(host)).to_have_attribute('data-outing-phase', 'saved')
    button(outing(guest), 'Open our journal').tap()
    expect(journal(guest).get_by_role('img')).to_be_visible()
    guest_image = journal(guest).get_by_role('img').get_attribute('src')
    journal(guest).get_by_label('Photo caption', exact=True).fill('Our lavender picnic')
    note = journal(guest).get_by_label('Your note', exact=True)
    note.fill('Lavender in the garden')
    assert note.evaluate("field => document.activeElement === field")
    guest.evaluate("""() => {
        Object.defineProperty(visualViewport, 'height', { configurable: true, value: 320 });
        visualViewport.dispatchEvent(new Event('resize'));
    }""")
    dialog = journal(guest)
    expect(dialog).to_have_attribute('data-clipped-viewport', '')
    button(dialog, 'flower sticker').tap()
    save_note = button(dialog, 'Save my caption and note')
    save_note.scroll_into_view_if_needed()
    assert save_note.evaluate("""button => {
        const rect = button.getBoundingClientRect();
        return rect.bottom <= visualViewport.height &&
            button.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
    }""")
    save_note.tap()
    guest.evaluate("""() => {
        delete visualViewport.height;
        visualViewport.dispatchEvent(new Event('resize'));
    }""")
    expect(journal(guest).get_by_text('Your journal entry is saved.', exact=True)).to_be_visible()
    guest.keyboard.press('Escape')
    host.bring_to_front()
    button(outing(host), 'Leave outing').tap()
    button(host, '← Her room').tap()
    button(host, 'Our keepsake journal').tap()
    expect(journal(host).get_by_text('Lavender in the garden', exact=True)).to_be_visible()
    expect(journal(host).get_by_role('img')).to_have_attribute('src', guest_image)
    journal(host).get_by_label('Your note', exact=True).fill('Lemon tarts together')
    button(journal(host), 'heart sticker').tap()
    button(journal(host), 'Save my caption and note').tap()
    expect(journal(host).get_by_text('Lemon tarts together', exact=True)).to_be_visible()
    host.screenshot(path=str(results/'outing-journal.png'))
    guest.bring_to_front()
    button(guest, 'Visit Kitty’s house').tap()
    button(guest, 'Our keepsake journal').tap(timeout=45000)
    expect(journal(guest).get_by_text('Lemon tarts together', exact=True)).to_be_visible()
    host.bring_to_front()
    host.keyboard.press('Escape')
    button(host, 'Visit the village').tap()
    button(host, 'Private visits ♡').tap(timeout=45000)
    button(host, 'Close this private visit').tap()
    host.keyboard.press('Escape')
    button(host, '← Her room').tap()
    button(host, 'Our keepsake journal').tap(timeout=45000)
    expect(journal(host).get_by_text('Lavender in the garden', exact=True)).to_be_visible()
    expect(journal(host).get_by_role('img')).to_have_attribute('src', guest_image)

    host.keyboard.press('Escape')
    button(host, 'Visit the village').tap()
    dock = host.get_by_role('region', name='Village projects', exact=True)
    button(dock, 'Village projects').tap(timeout=45000)
    projects = host.get_by_role('dialog', name='Village projects', exact=True)
    button(projects, 'Together Corner').tap()
    spot = dock.get_by_label('Our spot', exact=True)
    spot.select_option('cafe')
    expect(spot).to_have_value('cafe')
    button(dock, 'Walk to our corner').tap(timeout=30000)
    frame = dock.get_by_label('Framed picnic photo', exact=True)
    frame.wait_for(timeout=75000)
    frame.select_option(index=1)
    picture = dock.get_by_role('img', name='The picnic photo framed in Together Corner', exact=True)
    expect(picture).to_have_attribute('src', guest_image)
    expect(picture).to_be_visible()
    assert picture.evaluate('(img) => img.decode().then(() => img.naturalWidth > 0)')
    placement = dock.get_by_label('Photo frame position', exact=True)
    placement.select_option('right')
    expect(placement).to_have_value('right')
    host.locator('#world').screenshot(path=str(results/'projects-archived-picnic-frame.png'))
    button(dock, 'Close project').tap()
    button(host, '← Her room').tap()
    print('PASS a real shared picnic photo can be framed and moved after the private visit closes', flush=True)

    # Move the app’s wall clock forward while keeping native touch and
    # rendering timers running on the browser’s real clock.
    for page, player in [(host, 'Nancy'), (guest, 'Melody')]:
        page.bring_to_front()
        page.add_init_script(
            "Date.now = ((now) => () => now() + 86400000)(Date.now.bind(Date));"
        )
        page.goto(BASE + '/', wait_until='domcontentloaded')
        assert abs(page.evaluate('Date.now()') / 1000 - (time.time() + 86400)) < 5
        action = button(page, 'Our keepsake journal')
        expect(action).to_be_enabled(timeout=90000)
        action.click()
        notes = journal(page).locator('.journal-notes')
        expect(notes.get_by_text('Lemon tarts together', exact=True)).to_be_visible(timeout=15000)
        expect(notes.get_by_text('Lavender in the garden', exact=True)).to_be_visible()
        expect(journal(page).get_by_role('img')).to_have_attribute('src', guest_image)
        expect(journal(page).locator('figcaption')).to_contain_text('Our lavender picnic')
        print(f'{player} reopened the photo and both notes the next day', flush=True)

    assert host.context.request.get(SERVICE + '/outing-journal', headers={'Origin': origin}).status == 401
    print('PASS two photos, a keyboard-sized viewport, and reopening both journals on a simulated next day', flush=True)


def play_photo_album(host, guest, ready, back, results):
    def panel(page):
        return page.get_by_role('region', name='Village photo album', exact=True)

    def open_album(page):
        page.bring_to_front()
        open_activities(page)
        page.get_by_role('button', name='Village photo album', exact=True).tap()

    def draft(page):
        return page.evaluate("JSON.parse(sessionStorage.getItem('kitty-village-album-v1:shared'))?.draft ?? {shots: {}}")

    open_album(host)
    host_shoot = panel(host)
    host_shoot.get_by_role('button', name='Garden bouquet', exact=True).tap()
    guest.bring_to_front()
    guest.get_by_role('button', name='Join garden portrait', exact=True).tap(timeout=55000)

    scenes = [
        ('garden', 'Garden portrait', 'Garden bouquet', 'Close portrait', host, guest, 'wave'),
        ('cafe', 'Café afternoon', 'Tea for two', 'Wide village', guest, host, 'lean'),
        ('lanterns', 'Lantern evening', 'Lavender lanterns', 'Close portrait', host, guest, 'still'),
    ]
    for index, (shot_id, title, setup, frame, dresser, photographer, pose) in enumerate(scenes):
        if index:
            for page in (host, guest):
                page.bring_to_front()
                panel(page).get_by_role('group', name='Choose a shoot', exact=True).get_by_role('button', name=re.compile(title)).tap()
            dresser.bring_to_front()
            panel(dresser).get_by_role('button', name=setup, exact=True).tap()
        dresser_ready = panel(dresser).get_by_role('button', name='Ready for photo', exact=True)
        photographer.bring_to_front()
        shutter = panel(photographer).get_by_role('button', name='Ready for photo', exact=True)
        assert shutter.is_disabled()
        panel(photographer).get_by_role('button', name=frame, exact=True).tap()
        panel(photographer).get_by_label('Pose',exact=True).select_option(pose)
        panel(photographer).get_by_text('The scene is ready to photograph.', exact=True).wait_for(timeout=60000)
        shutter.tap(timeout=25000)
        expect(panel(photographer).get_by_role('button', name='Cancel ready', exact=True)).to_be_visible()
        assert draft(photographer)['shots'].get(shot_id) is None
        assert photographer.locator('.activity-stage-caption').count() == 0
        dresser.bring_to_front()
        dresser_ready.tap(timeout=25000)
        for page in (host, guest):
            expect(page.locator('.activity-stage-caption')).to_contain_text('Photo in')
        for page in (host, guest):
            panel(page).get_by_text(f'{title} is in the album. You can retake it.', exact=True).wait_for(timeout=25000)
            assert page.locator('dialog[open]').count()==0
        host_frame, guest_frame = draft(host)['shots'][shot_id], draft(guest)['shots'][shot_id]
        assert (host_frame['at'],host_frame['setup'],host_frame['frame'],host_frame['pose']) == (
            guest_frame['at'],guest_frame['setup'],guest_frame['frame'],guest_frame['pose'])
        assert host_frame['pose']==pose
        assert host_frame['image'].startswith('data:image/jpeg;base64,')
        if index == 0:
            guest.bring_to_front()
            panel(guest).get_by_role('button', name='Go to the next photo spot', exact=True).tap()
            guest.wait_for_function("Number(document.querySelector('#world canvas').dataset.villageRoute) > 0")
            expect(panel(guest).get_by_role('button', name='Tea for two', exact=True)).to_be_visible()
            guest.reload(); ready(guest)
            guest.get_by_text('Nancy is visiting with you. ♡',exact=True).wait_for(timeout=30000)
            back(guest)
            open_album(guest)
            assert draft(guest)['shots']['garden']==guest_frame
            print('PASS two synchronized album frames and a guest refresh preserves the first shot',flush=True)

    assert guest.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert len(draft(host)['shots'])==len(draft(guest)['shots'])==3
    assert panel(guest).get_by_role('button',name='Keep album on Nancy’s wall',exact=True).count()==0
    host.bring_to_front()
    panel(host).get_by_label('Album title',exact=True).fill('Three stops with you')
    panel(host).get_by_label('Cover photo',exact=True).select_option('lanterns')
    panel(host).get_by_label('Cover color',exact=True).select_option('Sage')
    panel(host).get_by_role('button',name='Keep album on Nancy’s wall',exact=True).tap()
    panel(host).get_by_text('Kept on Nancy’s wall.',exact=True).wait_for()
    assert host.evaluate("""JSON.parse(localStorage.getItem('kitty-nancy-cozy-v1')).postcards
        .some(p=>p.place==='Three stops with you'&&p.id.startsWith('village-album-'))""")
    for page in [host, guest]:
        page.bring_to_front()
        with page.expect_download() as download:
            panel(page).get_by_role('button',name='Download photo album',exact=True).tap()
        from PIL import Image
        with Image.open(download.value.path()) as receipt:
            assert receipt.format=='PNG' and receipt.size==(1200,1460)
        if page==host:
            download.value.save_as(str(results/'village-album.png'))
        panel(page).get_by_role('button',name='Leave album',exact=True).tap()
    print('PASS all three photo shoots, swapped roles, both PNG downloads and an album on Nancy’s wall',flush=True)


VOICE_STATS = """() => {
    const mic = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    window.voiceTracks = [];
    navigator.mediaDevices.getUserMedia = async options => {
        const stream = await mic(options);
        window.voiceTracks.push(...stream.getAudioTracks());
        return stream;
    };
    const Peer = window.RTCPeerConnection;
    window.voicePeers = [];
    window.voiceEvents = [];
    window.RTCPeerConnection = class extends Peer {
        constructor(...args) {
            super(...args);
            window.voicePeers.push(this);
            for (const type of ["connectionstatechange", "icegatheringstatechange", "iceconnectionstatechange"]) {
                this.addEventListener(type, () => {
                    window.voiceEvents.push([type, this.connectionState, this.iceGatheringState, this.iceConnectionState]);
                });
            }
            this.addEventListener("icecandidateerror", e => window.voiceEvents.push(["ICE error", e.errorCode]));
            this.addEventListener("icecandidate", e => window.voiceEvents.push(["ICE candidate", e.candidate?.type]));
        }
    };
    window.hasVoiceMedia = async () => {
        const peer = window.voicePeers.at(-1);
        if (!peer || peer.connectionState !== "connected") return false;
        const stats = [...(await peer.getStats()).values()];
        const heard = stats.some(s =>
            s.type === "inbound-rtp" && s.kind === "audio" && s.bytesReceived > 0 && s.totalAudioEnergy > 0);
        const spoke = stats.some(s =>
            s.type === "outbound-rtp" && s.kind === "audio" && s.bytesSent > 0);
        return heard && spoke && document.querySelector("audio[autoplay]")?.paused === false;
    };
}"""


def play_voice_call(host, guest, ready):
    def button(page, name):
        return page.get_by_role('region', name='Private voice call').get_by_role('button', name=name, exact=True)

    def connected(page):
        page.get_by_text('Voice connected', exact=True).wait_for(timeout=40000)
        deadline = time.monotonic() + 15
        while time.monotonic() < deadline:
            if page.evaluate("window.hasVoiceMedia()"):
                return
            page.wait_for_timeout(150)
        raise AssertionError("Expected decoded audio in both directions and active playback.")

    def call(page, friend):
        page.bring_to_front()
        button(page, 'Call ' + friend).tap()

    for page in [host, guest]:
        page.evaluate(VOICE_STATS)

    # Declining leaves the receiving microphone untouched.
    call(host, 'My Melody')
    guest.bring_to_front()
    button(guest, 'Decline').tap()
    host.get_by_text('Your friend passed on the call.', exact=True).wait_for()
    host.wait_for_function("window.voiceTracks.every(track => track.readyState === 'ended')")
    assert guest.evaluate("window.voiceTracks.length") == 0

    print('PASS declining a call leaves the receiving microphone off', flush=True)
    call(guest, 'Nancy')
    host.bring_to_front()
    button(host, 'Accept call').tap()
    try:
        for page in [host, guest]:
            connected(page)
    except Exception:
        for page in [host, guest]:
            events = page.evaluate("window.voiceEvents")
            status = page.get_by_role('region', name='Private voice call').inner_text(timeout=2000)
            print('Voice status', status, events, flush=True)
        raise
    print('PASS decrypted WebRTC audio reached both browsers', flush=True)
    guest.bring_to_front()
    button(guest, 'Mute mic').tap()
    guest.wait_for_function("!window.voiceTracks.at(-1).enabled")
    assert button(guest, 'Unmute mic').get_attribute('aria-pressed') == 'true'
    expect(host.get_by_text('My Melody · muted', exact=True)).to_be_visible()
    button(guest, 'Unmute mic').tap()
    guest.wait_for_function("window.voiceTracks.at(-1).enabled")
    expect(host.get_by_text('My Melody · muted', exact=True)).to_have_count(0)

    # Navigation keeps the same connection, even when players are in different
    # areas briefly. Refresh closes both mic sessions.
    for page, name in [(host, '← Her room'), (guest, 'Visit Kitty’s house')]:
        page.bring_to_front()
        page.get_by_role('button', name=name, exact=True).tap()
        page.wait_for_function("document.querySelector('main').dataset.mode === 'room'")
        connected(page)
        assert page.evaluate("window.voicePeers.length") == 1
        page.get_by_role('button',name='Visit the village',exact=True).wait_for(timeout=45000)

    print('PASS mute and room navigation without replacing the call', flush=True)
    guest.bring_to_front()
    guest.reload()
    host.wait_for_function("window.voiceTracks.every(track => track.readyState === 'ended')", timeout=15000)
    guest.get_by_role('button',name='Visit the village',exact=True).wait_for(timeout=60000)
    for page in [guest, host]:
        page.bring_to_front()
        page.get_by_role('button',name='Visit the village',exact=True).tap()
        ready(page)

    guest.evaluate(VOICE_STATS)
    call(host, 'My Melody')
    guest.bring_to_front()
    button(guest, 'Accept call').tap()
    for page in [host, guest]:
        connected(page)
    guest.bring_to_front()
    button(guest, 'Leave call').tap()
    for page in [guest, host]:
        page.wait_for_function("window.voiceTracks.every(track => track.readyState === 'ended')")
    print('PASS two-way microphone audio, decline, mute, house navigation, refresh and hang-up', flush=True)


def play_hide_dash(host, guest, ready):
    def hud(page):
        return page.get_by_role('region', name='Hide & Dash round')

    def button(page, name):
        return hud(page).get_by_role('button', name=name, exact=True)

    def tap(page, locator):
        page.bring_to_front()
        locator.tap()

    tap(guest, guest.get_by_role('button',name='Call Nancy',exact=True))
    tap(host, host.get_by_role('button',name='Accept call',exact=True))
    for page in [host, guest]:
        page.get_by_text('Voice connected',exact=True).wait_for(timeout=40000)
    open_activities(host)
    tap(host, host.get_by_text('Hide & Dash',exact=True))
    tap(host, host.get_by_role('button',name='I’ll hide',exact=True))
    tap(guest, button(guest, 'Accept Hide & Dash'))
    expect(hud(guest)).to_have_attribute('data-dash-phase','hiding')
    expect(guest.locator('.visitor-name.host')).to_have_count(0)
    expect(guest.locator('.hide-dash-steer')).to_have_count(0)
    expect(guest.get_by_text('Voice connected',exact=True)).to_be_visible()
    print('PASS the seeker waits with the hider’s avatar concealed and voice connected', flush=True)

    tap(host, host.get_by_role('button',name='← Her room',exact=True))
    host.wait_for_function("document.querySelector('#stage canvas')?.dataset.homeCharacter === 'kitty'",timeout=45000)
    tap(host, button(host,'I’m hidden'))
    expect(hud(guest)).to_have_attribute('data-dash-phase','seeking')
    expect(guest.locator('.visitor-name.host')).to_have_count(0)
    for left in [1, 0]:
        tap(guest, button(guest,'Warmer or colder?'))
        expect(hud(guest).get_by_text(f'Colder · {left} of 2 hints left',exact=True)).to_be_visible()
    expect(button(guest,'Warmer or colder?')).to_be_disabled()
    print('PASS the seeker gets two hints and the hider stays hidden indoors', flush=True)

    tap(guest,guest.get_by_role('button',name='Visit Kitty’s house',exact=True))
    expect(hud(host)).to_have_attribute('data-dash-phase','chase',timeout=45000)
    expect(hud(guest)).to_have_attribute('data-dash-phase','chase')
    for page in [host, guest]:
        expect(hud(page).get_by_text('Chase is on', exact=True)).to_be_visible()
    expect(hud(host).get_by_text('Reach the doorway and ring the porch bell!',exact=True)).to_be_visible()
    expect(host.get_by_text('Porch bell', exact=True)).to_be_visible()
    print('PASS the seeker finds Nancy inside and the porch bell appears', flush=True)
    tap(host, button(host, 'Go to the doorway'))
    tap(host, button(host, 'Ring the bell'))
    expect(hud(guest).get_by_text('Nancy reached the bell!',exact=True)).to_be_visible()
    expect(host.get_by_text('Voice connected',exact=True)).to_be_visible()
    for page in [guest, host]:
        tap(page, page.get_by_role('button',name='Visit the village',exact=True))
        ready(page)
    tap(host, button(host, 'Swap roles and play again'))
    expect(hud(guest).get_by_text('Nancy invited you. You’ll hide.',exact=True)).to_be_visible()
    tap(guest, button(guest, 'Accept Hide & Dash'))
    expect(hud(host)).to_have_attribute('data-dash-phase','hiding')
    expect(host.locator('.visitor-name.guest')).to_have_count(0)
    tap(guest, hud(guest).get_by_text('Round options',exact=True))
    tap(guest, button(guest, 'End round'))
    expect(hud(host)).to_have_attribute('data-dash-phase','result')
    for page in [host, guest]:
        expect(page.get_by_text('Voice connected',exact=True)).to_be_visible()
    tap(host,host.get_by_role('button',name='Leave call',exact=True))
    print('PASS Hide & Dash hides the actual avatar, limits hints, finds a friend inside, races to the porch and swaps roles with voice connected',flush=True)


def play_detail_activities(host, guest, ready, results):
    def tap(page, locator):
        page.bring_to_front()
        locator.tap()

    def dash(page):
        return page.get_by_role('region',name='Hide & Dash round')

    def box(page):
        return page.get_by_role('region',name='Keepsake box escape room')

    def button(panel, text):
        return panel.get_by_role('button',name=text,exact=True)

    open_activities(host)
    tap(host,host.get_by_text('Hide & Dash After Dark',exact=True))
    tap(host,host.get_by_role('button',name='Hide after dark',exact=True))
    tap(guest,button(dash(guest),'Accept Hide & Dash'))
    expect(dash(guest)).to_have_attribute('data-dash-mode','night')
    tap(host,button(dash(host),'Plant false trail'))
    expect(dash(host).get_by_text('False trail planted at the café path.',exact=True)).to_be_visible()
    expect(button(dash(host),'Plant false trail')).to_have_count(0)
    tap(host,button(dash(host),'I’m hidden'))
    expect(dash(guest)).to_have_attribute('data-dash-phase','seeking')
    expect(guest.locator('.visitor-name.host')).to_have_count(0)
    guest.screenshot(path=str(results/'after-dark-seeker.png'))
    tap(guest,button(dash(guest),'Sweep right'))
    tap(guest,button(dash(guest),'Sweep right'))
    expect(dash(guest)).to_have_attribute('data-dash-phase','chase')
    expect(guest.locator('.visitor-name.host')).to_have_count(1)
    tap(host,dash(host).get_by_text('Round options',exact=True))
    tap(host,button(dash(host),'End round'))
    tap(host,button(dash(host),'Done'))
    print('PASS After Dark hides the avatar until flashlight discovery, supports one false trail, then starts a shared chase',flush=True)

    tap(host,host.get_by_role('button',name='← Her room',exact=True))
    tap(guest,guest.get_by_role('button',name='Visit Kitty’s house',exact=True))
    for page, character in [(host,'kitty'),(guest,'melody')]:
        page.wait_for_function("character => document.querySelector('#stage canvas')?.dataset.homeCharacter === character && !document.querySelector('#openWardrobe').disabled",
            arg=character,timeout=60000)
    tap(host,host.get_by_role('button',name='Open the keepsake box',exact=True))
    tap(guest,button(box(guest),'Accept box puzzle'))
    expect(box(guest)).to_have_attribute('data-box-phase', 'locks')
    guest.evaluate("""() => {
        Object.defineProperty(document, 'visibilityState', {configurable: true, value: 'hidden'});
        document.dispatchEvent(new Event('visibilitychange'));
    }""")
    guest.wait_for_timeout(5100)
    guest.evaluate("""() => {
        delete document.visibilityState;
        document.dispatchEvent(new Event('visibilitychange'));
    }""")
    resume = guest.locator('.visit-resume-notice')
    expect(resume.get_by_text('Find the note with your partner’s clue.')).to_be_visible()
    tap(guest, resume.get_by_role('button', name='Resume keepsake box', exact=True))
    expect(box(guest)).to_be_focused()
    for page, label in [(host,'sofa note'),(guest,'kitchen note')]:
        tap(page,button(box(page),'Walk to '+label))
    for page, label in [(host,'sofa note'),(guest,'kitchen note')]:
        tap(page,button(box(page),'Read '+label))
        tap(page,button(box(page),'Send clue'))
    print('PASS the two players visit separate furniture, read complementary notes and exchange clues',flush=True)

    for page, label in [(host,'desk lock'),(guest,'wardrobe lock')]:
        tap(page,button(box(page),'Walk to '+label))
    for page in [host,guest]:
        expect(box(page).get_by_role('button',name='Moon',exact=True)).to_be_visible(timeout=45000)
    for _ in range(3):
        tap(host,button(box(host),'Moon'))
    expect(box(host).get_by_text('The lock stayed shut. Check the order and try again.',exact=True)).to_be_visible()
    for page, friend in [(host,'My Melody'),(guest,'Nancy')]:
        clue = box(page).locator('.keepsake-clue').filter(has_text='Your clue from '+friend)
        marks = clue.locator('.keepsake-mark').evaluate_all("marks => marks.map(mark => mark.dataset.mark)")
        assert len(marks) == 3
        for mark in marks:
            tap(page,button(box(page),mark.capitalize()))
    expect(box(host)).to_have_attribute('data-box-phase','cords')

    for page, label in [(host,'left cord'),(guest,'right cord')]:
        tap(page,button(box(page),'Walk to '+label))
    for page in [host,guest]:
        expect(button(box(page),'Pull your cord')).to_be_enabled(timeout=45000)
    tap(host,button(box(host),'Pull your cord'))
    expect(box(guest).get_by_text('Nancy is pulling!',exact=True)).to_be_visible()
    tap(guest,button(box(guest),'Pull your cord'))
    for page in [host,guest]:
        expect(box(page)).to_have_attribute('data-box-phase','open',timeout=12000)
        expect(box(page).get_by_text('You opened the box together and found the moon keepsake!',exact=True)).to_be_visible()
    host.screenshot(path=str(results/'keepsake-box-open.png'))
    print('PASS incorrect symbols can be retried, both locks open, and both players pull cords to reveal the moon keepsake',flush=True)


def play_house_visit(host, guest, ready, results):
    def inside(page, character):
        page.wait_for_function("character => document.querySelector('#stage canvas')?.dataset.homeCharacter === character"
            " && !document.querySelector('#openWardrobe').disabled",arg=character,timeout=60000)

    host.bring_to_front()
    host.get_by_role('button',name='← Her room',exact=True).tap()
    guest.bring_to_front()
    guest.get_by_role('button',name='Visit Kitty’s house',exact=True).tap()
    inside(host,'kitty')
    inside(guest,'melody')
    host.get_by_text('My Melody is here with you.',exact=True).wait_for()
    guest.get_by_text('Nancy is here with you.',exact=True).wait_for()
    host.wait_for_function("document.querySelector('#stage canvas').dataset.remoteModel === 'melody'")
    assert guest.get_by_role('button',name='Inventory ♡',exact=True).count()==0
    assert guest.get_by_role('button',name='Read Nancy’s letter',exact=True).count()==0

    guest.bring_to_front()
    start=float(guest.locator('#stage canvas').get_attribute('data-home-x'))
    guest.keyboard.down('ArrowLeft')
    guest.wait_for_function("x=>Number(document.querySelector('#stage canvas').dataset.homeX)<x-.35",arg=start,timeout=15000)
    guest.keyboard.up('ArrowLeft')
    guest.wait_for_function("Number(document.querySelector('#stage canvas').dataset.homeSpeed) < .02", timeout=15000)
    stopped_at = guest.locator('#stage canvas').evaluate("""canvas =>
        [Number(canvas.dataset.homeX), Number(canvas.dataset.homeZ)]""")
    assert stopped_at[0] < start - .20
    host.bring_to_front()
    # Walking interrupts reactions. Let Nancy's view finish interpolating
    # Melody's last step before asking her to wave.
    host.wait_for_function("""([x, z]) => {
        const pose = document.querySelector('#stage canvas').dataset;
        return Math.hypot(Number(pose.homePartnerX) - x, Number(pose.homePartnerZ) - z) < .004;
    }""", arg=stopped_at, timeout=15000)
    host.evaluate("""() => {
        const canvas = document.querySelector('#stage canvas');
        window.houseWaveSeen = false;
        const wave = new MutationObserver(() => {
            if (['wave', 'wink'].includes(canvas.dataset.remoteExpression)) {
                window.houseWaveSeen = true;
                wave.disconnect();
            }
        });
        wave.observe(canvas, {attributes: true, attributeFilter: ['data-remote-expression']});
    }""")
    guest.bring_to_front()
    guest.get_by_role('button',name='Wave hello',exact=False).tap()
    host.bring_to_front()
    host.wait_for_function("window.houseWaveSeen",timeout=15000)
    guest.bring_to_front()
    guest.get_by_role('button',name='Chat',exact=True).tap()
    guest.get_by_label('Message in Kitty’s house',exact=True).fill('It is cozy in here.')
    guest.get_by_role('button',name='Send',exact=True).tap()
    host.get_by_text('It is cozy in here.',exact=True).wait_for(timeout=12000)
    host.screenshot(path=str(results/'accounts-visit-house.png'))

    saved=float(guest.locator('#stage canvas').get_attribute('data-home-x'))
    guest.reload()
    inside(guest,'melody')
    assert abs(float(guest.locator('#stage canvas').get_attribute('data-home-x'))-saved)<.55
    guest.get_by_text('Nancy is here with you.',exact=True).wait_for()
    for page in [guest,host]:
        page.bring_to_front()
        page.get_by_role('button',name='Visit the village',exact=True).tap()
        page.wait_for_function("document.querySelector('#world canvas')?.dataset.village === 'true'",timeout=45000)
        ready(page)
    host.locator('.visitor-name.guest').wait_for()
    print('PASS Kitty and Melody share the actual house, move and wave inside, chat, reconnect, and walk back out',flush=True)


def play_village_projects(host, guest, ready, results):
    def dock(page):
        return page.get_by_role('region', name='Village projects', exact=True)

    def tap(page, label):
        page.bring_to_front()
        dock(page).get_by_role('button', name=label, exact=True).tap(timeout=30000)

    def project(page, label):
        page.bring_to_front()
        current = dock(page).get_by_role('button', name='Close project', exact=True)
        if current.is_visible():
            current.tap()
        tap(page, 'Village projects')
        page.get_by_role('dialog', name='Village projects', exact=True).get_by_role('button', name=label, exact=True).tap()
        expect(dock(page).get_by_role('heading', name=label, exact=True)).to_be_visible()

    def pick(page, label, choice):
        page.bring_to_front()
        select = dock(page).get_by_label(label, exact=True)
        value = select.evaluate('(el, label) => [...el.options].find(option => option.label === label)?.value', choice)
        assert value is not None, (label, choice)
        select.select_option(value, timeout=20000)
        expect(select).to_have_value(value)

    def walk(page, button, arrival):
        page.bring_to_front()
        action = dock(page).get_by_role('button', name=button, exact=True)
        action.or_(arrival).first.wait_for(timeout=30000)
        if action.is_visible():
            action.tap()
        try:
            arrival.wait_for(timeout=75000)
        except Exception:
            print('Project walk', button, dock(page).inner_text(),
                  page.locator('#world canvas').evaluate('(canvas) => ({x: canvas.dataset.villageX, z: canvas.dataset.villageZ, route: canvas.dataset.villageRoute})'),
                  flush=True)
            raise

    project(host, 'Together Corner')
    pick(host, 'Our spot', 'In Pip’s garden')
    project(guest, 'Together Corner')
    expect(dock(guest).get_by_label('Our spot', exact=True)).to_have_value('garden')
    for page in [host, guest]:
        walk(page, 'Walk to our corner', dock(page).get_by_label('Bench', exact=True))
    pick(host, 'Bench', 'Mint bench')
    expect(dock(guest).get_by_label('Bench', exact=True)).to_have_value('mint')
    pick(guest, 'Flowers', 'Lavender')
    pick(guest, 'Lantern', 'Amber lantern')
    expect(dock(host).get_by_label('Flowers', exact=True)).to_have_value('lavender')
    expect(dock(host).get_by_label('Lantern', exact=True)).to_have_value('amber')
    pick(host, 'Bench position', 'Right')
    expect(dock(guest).get_by_label('Bench position')).to_have_value('right')
    tap(host, 'See our lantern at dusk')
    expect(dock(guest).get_by_role('button', name='Return to daylight', exact=True)).to_be_visible()
    expect(guest.get_by_text('Fern is resting on your bench', exact=True)).to_be_attached(timeout=24000)
    host.locator('#world').screenshot(path=str(results/'projects-garden-corner.png'))
    tap(host, 'Return to daylight')
    print('PASS both phones decorate the same corner, share dusk and see Fern use the bench', flush=True)

    for page in [host, guest]:
        project(page, 'Market visitor orders')
        walk(page, 'Walk to the market stall', dock(page).get_by_role('button', name='Welcome the next visitor', exact=True))
    expect(dock(host).get_by_role('button', name='Welcome the next visitor')).to_be_enabled(timeout=75000)
    tap(host, 'Welcome the next visitor')
    tap(host, 'Ask about a pastry')
    tap(host, 'Ask about a drink')
    assert dock(guest).get_by_text('I’d love something tart and lemony.', exact=False).count() == 0
    tap(host, 'Pass the order to Melody')
    tap(host, 'Share written clues')
    expect(dock(guest).get_by_text('I’d love something tart and lemony.', exact=False)).to_be_visible(timeout=75000)
    pick(guest, 'Pastry', 'Lemon tarts')
    pick(guest, 'Drink', 'Iced lemonade')
    tap(guest, 'Pack the order')
    expect(dock(guest).get_by_text('The pastry is right. Check the drink clue.')).to_be_visible()
    pick(guest, 'Drink', 'Warm mint tea')
    tap(guest, 'Pack the order')
    expect(dock(host).get_by_text('Lemon tarts and warm mint tea are ready.', exact=True)).to_be_visible()
    tap(host, 'Serve Hazel')
    expect(dock(guest).get_by_text('Hazel enjoyed their order. 1 visitor served.', exact=True)).to_be_visible()
    expect(dock(host).get_by_text('Melody takes the order. Nancy packs it.', exact=True)).to_be_visible()
    print('PASS market roles, private clues, correction, physical basket handover and role rotation', flush=True)

    for page in [host, guest]:
        project(page, 'Rainy café window')
        walk(page, 'Walk to the café door', dock(page).get_by_role('button', name='Make it rain', exact=True))
    tap(host, 'Make it rain')
    for page in [host, guest]:
        tap(page, 'Step inside the café')
        expect(page.locator('.village-landmark', has_text='Café window workshop')).to_be_visible()
    tap(host, 'Start the window display')
    pick(host, 'Left stand', 'Lemon tarts')
    pick(host, 'Middle stand', 'Berry cookies')
    pick(host, 'Right stand', 'Honey buns')
    pick(guest, 'Window lights', 'Rose pink')
    guest.bring_to_front()
    dock(guest).get_by_label('Handwritten sign', exact=True).fill('Cookies for a rainy day')
    tap(guest, 'Save lights and sign')
    expect(dock(host).get_by_text('3 of 3 pastry stands ready · Lights and sign ready', exact=True)).to_be_visible()
    guest.locator('#world').screenshot(path=str(results/'projects-cafe-workshop.png'))
    tap(host, 'Open the shutters')
    for page in [host, guest]:
        tap(page, 'Step outside')
        expect(dock(page).get_by_text('In the window now: “Cookies for a rainy day”', exact=True)).to_be_visible()
        assert page.locator('canvas').count() == 1
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
    host.locator('#world').screenshot(path=str(results/'projects-cafe-window-outside.png'))
    print('PASS rainy café interior, live pastry and lighting jobs, display outside on both phones', flush=True)

    guest_url = guest.url
    guest.goto('about:blank')
    project(host, 'Surprise delivery')
    pick(host, 'Cookie', 'Cocoa cookie')
    pick(host, 'Wrapping', 'Blue gingham')
    dock(host).get_by_label('A note for Melody', exact=True).fill('One more tea party?')
    tap(host, 'Wrap cookie')
    walk(host, 'Walk to Melody’s door', dock(host).get_by_role('button', name='Leave parcel at the door', exact=True))
    tap(host, 'Leave parcel at the door')
    expect(dock(host).get_by_text('Your parcel is waiting at Melody’s door.', exact=True)).to_be_visible()
    host.goto('about:blank')
    guest.goto(guest_url)
    ready(guest)
    guest.get_by_role('button', name='Check doorstep parcel', exact=True).tap(timeout=30000)
    walk(guest, 'Walk to my door', dock(guest).get_by_role('button', name='Open my parcel', exact=True))
    tap(guest, 'Open my parcel')
    expect(dock(guest).get_by_text('One more tea party?', exact=True)).to_be_visible()
    expect(dock(guest).get_by_text('Cocoa cookie', exact=True)).to_be_visible()
    guest.reload()
    ready(guest)
    guest.get_by_role('button', name='Back to the village ♡', exact=True).tap(timeout=30000)
    project(guest, 'Surprise delivery')
    tap(guest, 'My doorstep')
    expect(dock(guest).get_by_text('One more tea party?', exact=True)).to_be_visible()
    print('PASS doorstep delivery with the sender gone and the opened note still available after reload', flush=True)


def play_village_events(host, guest, results):
    def dock(page):
        return page.get_by_role('region', name='Village projects', exact=True)

    def button(page, label):
        return dock(page).get_by_role('button', name=label, exact=True)

    def tap(page, label):
        page.bring_to_front()
        button(page, label).tap(timeout=30000)

    def open_project(page, title):
        page.bring_to_front()
        if button(page, 'Close project').is_visible():
            tap(page, 'Close project')
        tap(page, 'Village projects')
        page.get_by_role('dialog', name='Village projects', exact=True).get_by_role('button', name=title, exact=True).tap()
        dock(page).get_by_role('heading', name=title, exact=True).wait_for()

    def station(page, place, next_action):
        page.bring_to_front()
        walk = button(page, 'Walk to ' + place)
        action = button(page, next_action)
        walk.or_(action).first.wait_for(timeout=30000)
        if walk.is_visible():
            walk.tap()
        try:
            action.wait_for(timeout=75000)
        except Exception:
            print('Station', place, dock(page).inner_text(),
                  page.locator('#world canvas').evaluate('(el) => ({x: el.dataset.villageX,z: el.dataset.villageZ,route: el.dataset.villageRoute})'),
                  flush=True)
            raise

    def show_details(page, title):
        summary = dock(page).locator('summary').filter(has_text=re.compile(r'^'+re.escape(title)+r'$'))
        if not summary.evaluate('(summary) => summary.parentElement.open'):
            summary.tap()

    field_details = {'Choose seeds': 'Choose seeds', 'Picnic recipe': 'Pick a recipe',
                     'Festival lights': 'Lights and sign', 'Festival special': 'Menu choices', 'Guest pastry': 'Pastry and drink choices',
                     'Guest drink': 'Pastry and drink choices'}

    def select(page, field, value):
        page.bring_to_front()
        if field in field_details:
            show_details(page, field_details[field])
        dock(page).get_by_label(field, exact=True).select_option(value)

    open_project(host, 'Together Corner')
    select(host, 'Our spot', 'garden')
    expect(dock(host).get_by_label('Our spot', exact=True)).to_have_value('garden')
    tap(host, 'Close project')
    together = host.get_by_role('group', name='Play together', exact=True)
    host.bring_to_front()
    together.get_by_role('button', name='Plan a festival together', exact=True).tap(timeout=30000)
    tap(host, 'Start festival setup')
    expect(dock(host).get_by_role('progressbar', name='Festival setup progress')).to_have_attribute('max', '6')
    expect(button(host, 'Set out the first tray').or_(button(host, 'Walk to Café prep table'))).to_be_visible()
    expect(dock(host).locator('.project-command-slot button')).to_have_count(1)
    guest.bring_to_front()
    guest.get_by_role('group', name='Play together', exact=True).get_by_role('button', name='Finish our festival setup', exact=True).tap(timeout=30000)
    station(host, 'Café prep table', 'Set out the first tray')
    tap(host, 'Close project')
    picker = open_activities(host)
    picker.get_by_role('button', name='Bake together', exact=True).tap()
    oven = host.get_by_role('region', name='Bake together at the café', exact=True)
    expect(oven).to_be_visible()
    oven.get_by_text('Round options', exact=True).tap()
    oven.get_by_role('button', name='Leave the counter', exact=True).tap()
    open_project(host, 'Village festival')
    host.get_by_role('button', name='Come here', exact=True).tap()
    host.get_by_role('button', name='Momo ♡', exact=True).tap()
    expect(host.get_by_text('Your meetup marker is visible.', exact=True)).to_be_visible()
    guest.bring_to_front()
    guest.get_by_role('button', name='On my way', exact=True).tap()
    expect(host.get_by_text('My Melody · On my way', exact=True)).to_be_visible()
    select(host, 'Festival special', 'blossom')
    tap(host, 'Set out the first tray')
    station(guest, 'Festival plaza', 'Light the lanterns')
    show_details(guest, 'Lights and sign')
    dock(guest).get_by_label('Your festival sign', exact=True).fill('Lantern tea with Nancy')
    select(guest, 'Festival lights', 'rose')
    tap(guest, 'Light the lanterns')
    stall = 'Festival stall at the market'
    station(guest, stall, 'Welcome festival guests')
    tap(guest, 'Welcome festival guests')
    station(host, stall, 'Pack the festival tray')
    expect(button(host, 'Pack the festival tray')).to_be_visible()
    assert button(host, 'Pack the festival tray').evaluate("(button) => !!button.closest('.project-command-bar')")
    expect(dock(guest).get_by_text('Pack the tray', exact=False)).to_have_count(1)
    expect(dock(host).get_by_text('Something lemony', exact=False)).to_have_count(0)
    for guest_name, food, drink in [('Hazel', 'blossom', 'tea'), ('Rue', 'bun', 'cocoa')]:
        tap(guest, 'Share this order')
        select(host, 'Guest pastry', food)
        select(host, 'Guest drink', drink)
        tap(host, 'Pack the festival tray')
        if guest_name == 'Hazel':
            guest.bring_to_front()
            guest.locator('button.village-context', has_text='Serve the guest').tap(timeout=30000)
            expect(host.locator('.visit-partner-update')).to_have_text('Melody served the festival guest.')
        else:
            tap(guest, 'Serve ' + guest_name)
    guest.bring_to_front()
    wide = guest.get_by_role('button', name='Wide view', exact=True)
    wide.tap()
    guest.wait_for_function("document.querySelector('#world canvas').dataset.villageCamera === 'wide'")
    expect(wide).to_have_attribute('aria-pressed', 'true')
    wide.tap()
    for page in [host, guest]:
        station(page, 'Picnic table', 'Raise my festival cup')
        tap(page, 'Raise my festival cup')
    for page in [host, guest]:
        station(page, 'Together Corner', 'Ready for our photo')
    tap(host, 'Ready for our photo')
    tap(guest, 'Ready for our photo')
    for page in [host, guest]:
        photo = dock(page).get_by_role('img', name='Nancy and Melody at their festival')
        expect(photo).to_be_visible(timeout=23000)
        assert photo.evaluate('(img) => img.decode().then(() => Math.abs(img.naturalWidth / img.naturalHeight - 1.28) < .035)')
    guest.locator('.village-event-photo').screenshot(path=str(results/'festival-keepsake.png'))
    print('PASS paired festival setup, both customer orders, picnic toast and saved in-village group photo', flush=True)

    open_project(host, 'Garden-to-table picnic')
    tap(host, 'Start a garden picnic')
    open_project(guest, 'Garden-to-table picnic')
    host.bring_to_front()
    dock(host).get_by_role('button', name='Walk to Pip’s garden', exact=True).tap()
    guest.bring_to_front()
    expect(guest.get_by_text('Nancy is heading to Pip’s garden.', exact=True)).to_be_visible()
    guest.get_by_role('button', name='Walk there too', exact=True).tap()
    station(host, 'Pip’s garden', 'Strawberries for topping')
    tap(host, 'Strawberries for topping')
    expect(dock(host).get_by_text('grows best in the sunny bed', exact=False)).to_be_visible()
    station(guest, 'Pip’s garden', 'Shaded bed')
    tap(guest, 'Shaded bed')
    guest.reload()
    visit = guest.get_by_role('dialog', name='Private village visits', exact=True)
    expect(visit.get_by_text('Your seeds are planted. Water your bed in Pip’s garden.', exact=True)).to_be_visible(timeout=45000)
    visit.get_by_role('button', name='Resume garden picnic', exact=True).tap()
    guest.locator('button.village-context', has_text='Water together').tap(timeout=30000)
    expect(host.locator('.visit-partner-update')).to_have_text('Melody watered their garden bed.')
    expect(dock(host).get_by_text('A surprise crop grew. You can still use it! Blueberries', exact=True)).to_be_visible(timeout=35000)
    tap(host, 'Pick our crop')
    for page, action in [(guest, 'Pour the house tea'), (host, 'Top the shortcake with berries')]:
        station(page, 'Café prep table', action)
        tap(page, action)
    for page, action in [(host, 'Set out the pastry'), (guest, 'Set out the cups')]:
        station(page, 'Picnic table', action)
        tap(page, action)
    expect(guest.get_by_text('Blueberries · Berry-topped shortcake', exact=True)).to_be_attached()
    for page in [host, guest]:
        tap(page, 'Taste the garden picnic')
        expect(dock(page).get_by_text('The blueberry topping tastes gently tart.', exact=True)).to_be_visible()
    print('PASS garden roles, the sunny-bed clue, saved seeds after reload, surprise blueberries, and tasting the topping', flush=True)

    open_project(host, 'Two-player delivery route')
    tap(host, 'Start timed delivery')
    open_project(guest, 'Two-player delivery route')
    show_details(host, 'Route map')
    expect(dock(host).get_by_role('img', name='Map of Garden lane.', exact=False)).to_be_visible()
    expect(dock(guest).get_by_role('img', name='Map of Garden lane.', exact=False)).to_have_count(0)
    station(guest, 'Momo’s café', 'Pick up the delivery basket')
    tap(guest, 'Pick up the delivery basket')
    expect(guest.get_by_text('Puddle · lane closed', exact=True)).to_be_attached()
    for point in ('Garden gate', 'Plaza lantern', 'Picnic table'):
        tap(host, point)
        if point == 'Garden gate':
            tap(guest, 'I need a minute')
            expect(dock(host).get_by_text('Melody needs a minute.', exact=False)).to_be_visible()
            expect(button(guest, 'Ready to continue')).to_be_enabled()
            timer = dock(guest).get_by_text(re.compile(r'^\d+s elapsed'))
            frozen_time = timer.inner_text()
            expect(dock(guest).get_by_text('Your map and progress are saved.', exact=False)).to_be_visible()
            tap(host, 'Ready to continue')
            expect(button(host, 'Waiting for Melody')).to_be_disabled()
            expect(timer).to_have_text(frozen_time)
            tap(guest, 'Ready to continue')
        station(guest, point, f'Check in at {point}')
        tap(guest, f'Check in at {point}')
    for page in [guest, host]:
        station(page, 'Picnic table', 'Unpack my half')
        tap(page, 'Unpack my half')
    expect(dock(host).get_by_text('Delivered and unpacked together', exact=False)).to_be_visible()
    tap(host, 'Start relaxed delivery')
    show_details(guest, 'Route map')
    expect(dock(guest).get_by_role('img', name='Map of Market lane.', exact=False)).to_be_visible()
    for page in [host, guest]:
        open_project(page, 'Shared scrapbook')
        expect(dock(page).get_by_role('heading', name='Lantern tea party', exact=True)).to_be_visible()
        expect(dock(page).get_by_text('Blueberries · Berry-topped shortcake / House tea', exact=True)).to_be_visible()
        expect(dock(page).get_by_text('Timed delivery', exact=False)).to_be_visible()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
    guest.bring_to_front()
    page_card = dock(guest).locator('li').filter(has=guest.get_by_role('heading', name='Lantern tea party', exact=True))
    page_card.get_by_role('button', name='View photo', exact=True).tap()
    expect(page_card.get_by_role('img')).to_be_visible()
    page_card.get_by_role('button', name='Pin to Together Corner', exact=True).tap()
    expect(dock(host).get_by_role('button', name='Unpin from Together Corner', exact=True)).to_be_visible()
    expect(guest.get_by_text('Pinned memory', exact=True)).to_be_attached()
    tap(guest, 'Close project')
    tap(guest, 'Village projects')
    menu = guest.get_by_role('dialog', name='Village projects', exact=True)
    menu.get_by_role('button', name='An evening together', exact=True).tap()
    expect(menu.get_by_role('button', name='Village festival', exact=True)).to_contain_text('8–12 min')
    expect(menu.get_by_role('button', name='Village festival', exact=True)).to_contain_text('Café cook and festival host')
    expect(menu.get_by_role('button', name='Two-player delivery route', exact=True)).to_have_count(0)
    menu.get_by_role('button', name='Finish what we started', exact=True).tap()
    expect(menu.get_by_role('button', name='Two-player delivery route', exact=True)).to_be_visible()
    print('PASS shared scrapbook photo loading and pinning, time groups and resume choices', flush=True)
    print('PASS private guide map, dry route pins, both unloading jobs, a frozen delivery timer and swapped roles', flush=True)
    menu.get_by_role('button', name='Close Village projects', exact=True).tap()
    for page in [host, guest]:
        page.bring_to_front()
        if button(page, 'Close project').is_visible():
            tap(page, 'Close project')
        page.get_by_role('button', name=re.compile(r'^Take your seat')).tap()
        expect(page.get_by_role('region', name='At the picnic table')).to_be_visible(timeout=30000)
    for page, label in [(host, 'Lay the cloth'), (guest, 'Bring the cookies'), (host, 'Pour the tea')]:
        page.bring_to_front()
        page.get_by_role('button', name=label, exact=True).tap()
    for page in [guest, host]:
        page.bring_to_front()
        picnic = page.get_by_role('region', name='At the picnic table')
        picnic.get_by_role('button', name='Activity details', exact=True).tap()
        picnic.get_by_role('button', name='Taste a cookie', exact=True).tap()
        expect(picnic.get_by_role('button', name='Cookie tasted ✓', exact=True)).to_be_disabled()
    print('PASS Nancy and Melody walk up to the table, take their seats, pour tea, and taste their cookies', flush=True)


def play_small_together(host, guest, results):
    dock = lambda page: page.get_by_role('region', name='Village projects', exact=True)
    def button(page, label):
        return dock(page).get_by_role('button', name=label, exact=True)

    def open_project(page, title):
        if button(page, 'Close project').is_visible():
            button(page, 'Close project').tap()
        button(page, 'Village projects').tap()
        page.get_by_role('dialog', name='Village projects', exact=True).get_by_role('button', name=title, exact=True).tap()
        dock(page).get_by_role('heading', name=title, exact=True).wait_for()

    def arrive(page, walking, action):
        walk = button(page, walking)
        next_step = button(page, action)
        walk.or_(next_step).first.wait_for(timeout=30000)
        if walk.is_visible():
            walk.evaluate("(button) => button.scrollIntoView({ block: 'center', behavior: 'instant' })")
            walk.tap()
            # A tap during the phone viewport’s scroll can be consumed by Chromium.
            # Retry the walk only if the same control is still idle.
            try:
                walk.wait_for(state='hidden', timeout=2000)
            except PlaywrightTimeoutError:
                if walk.is_enabled():
                    walk.tap()
        try:
            next_step.wait_for(timeout=50000)
        except Exception:
            print('Activity station', walking, dock(page).inner_text(), page.locator('#world canvas').evaluate(
                '(el) => [el.dataset.villageX, el.dataset.villageZ, el.dataset.villageRoute]'), flush=True)
            page.screenshot(path=str(results/'small-together-station.png'))
            raise
        return next_step

    for page, station, rhythm in ((host, 'plaza bell', 'Quick skip'), (guest, 'café porch chimes', 'Little twinkle')):
        page.bring_to_front()
        page.get_by_role('button', name='Turn sound on', exact=True).tap()
        page.evaluate("""() => {
            window.instrumentNotes = [];
            const start = OscillatorNode.prototype.start;
            OscillatorNode.prototype.start = function (when) {
                window.instrumentNotes.push([this.frequency.value, when - this.context.currentTime]);
                return start.apply(this, arguments);
            };
        }""")
        open_project(page, 'Bell and chimes')
        arrive(page, 'Walk to the ' + station, rhythm).tap()
        expect(button(page, rhythm)).to_have_attribute('aria-pressed', 'true')

    guest.get_by_text('Nancy picked quick skip.', exact=True).wait_for()
    button(guest, 'Play together').tap()
    for page in (guest, host):
        page.wait_for_function("""window.instrumentNotes.some(([frequency, delay]) => frequency > 500 && frequency < 900 && delay > .5)
            && window.instrumentNotes.some(([frequency, delay]) => frequency > 1000 && delay > .5)""", timeout=12000)
    print('PASS both phones schedule both instruments after choosing independent rhythms', flush=True)

    for page in (host, guest):
        page.bring_to_front()
        open_project(page, 'Find Pip’s lost button')
    button(guest, 'Help Pip find the button').tap()
    expect(dock(guest).get_by_text('Pip was tending the beds on the sunny side of the village.')).to_be_visible(timeout=12000)
    assert dock(guest).get_by_role('img').count() == 0
    expect(dock(host).get_by_role('img', name='Three flower pots beside a wooden garden bed')).to_be_visible(timeout=12000)
    assert dock(host).get_by_text('Pip was tending the beds on the sunny side of the village.').count() == 0
    arrive(guest, 'Walk to flower pots', 'Look for the button').tap()
    host.get_by_text('You found the button together. Bring it back to Pip.', exact=True).wait_for(timeout=15000)
    arrive(guest, 'Walk to Pip', 'Give Pip the button').tap()
    host.get_by_text('Pip says thank you! You earned a button stamp for the guestbook.', exact=True).wait_for(timeout=15000)
    print('PASS the two private clues lead to a real search and a shared stamp reward', flush=True)

    for page, drink in ((host, 'Mint tea'), (guest, 'Warm cocoa')):
        page.bring_to_front()
        open_project(page, 'Café window seat')
        arrive(page, 'Walk to the café window seat', drink)
        if page == host:
            button(page, 'Lavender quilt').tap()
        expect(button(page, 'Lavender quilt')).to_have_attribute('aria-pressed', 'true')
        button(page, drink).tap()
        button(page, 'Sit by the window').tap()
    for page in (guest, host):
        expect(dock(page).get_by_text(re.compile('^Watch the rain together'))).to_be_visible(timeout=20000)
    button(host, 'Stand up').tap()
    expect(dock(guest).get_by_text('Waiting for Nancy to sit down.', exact=True)).to_be_visible(timeout=15000)
    print('PASS both window seats share the blanket and rain while keeping separate drinks', flush=True)
    button(guest, 'Stand up').tap()
    for page in (host, guest):
        button(page, 'Close project').tap()

    host.bring_to_front()
    host.get_by_role('button', name='← Her room', exact=True).tap()
    guest.bring_to_front()
    guest.get_by_role('button', name='Visit Kitty’s house', exact=True).tap()
    for page, line in ((host, 'The bell was fun.'), (guest, 'I liked the rain.')):
        page.bring_to_front()
        open_book = page.get_by_role('button', name='Open guestbook', exact=True)
        walk_to_book = page.get_by_role('button', name='Walk to guestbook', exact=True)
        walk_to_book.or_(open_book).first.wait_for(timeout=40000)
        book = page.get_by_role('dialog', name='Kitty’s guestbook', exact=True)
        if walk_to_book.is_visible():
            walk_to_book.tap()
        book.or_(open_book).first.wait_for(timeout=40000)
        if not book.is_visible():
            open_book.tap(timeout=40000)
        try:
            book.get_by_role('button', name='Pip’s button', exact=True).tap(timeout=20000)
            book.get_by_role('textbox').fill(line)
            book.get_by_role('button', name='Save my entry', exact=True).tap()
            expect(book.get_by_text(line, exact=True)).to_be_visible(timeout=15000)
        except (PlaywrightTimeoutError, AssertionError):
            print('Guestbook', 'Nancy' if page == host else 'Melody', book.inner_text(), flush=True)
            raise
    for page in (host, guest):
        book = page.get_by_role('dialog', name='Kitty’s guestbook', exact=True)
        expect(book.get_by_text('The bell was fun.', exact=True)).to_be_visible(timeout=15000)
        expect(book.get_by_text('I liked the rain.', exact=True)).to_be_visible(timeout=15000)
    guest.screenshot(path=str(results/'accounts-guestbook.png'))
    print('PASS both players stamp the same guestbook in Kitty’s house', flush=True)


with socket.socket() as probe:
    probe.bind(('127.0.0.1',0));port=probe.getsockname()[1]
SERVICE=f'http://127.0.0.1:{port}'
origin=urlsplit(BASE).scheme+'://'+urlsplit(BASE).netloc
results=ROOT/'test-results';results.mkdir(exist_ok=True)
# Local fixture credentials never leave this temporary test service.
setup_key='local-only-browser-account-fixture-32-characters'
with tempfile.TemporaryDirectory(prefix='kitty-accounts-') as data, (results/'accounts-service.log').open('w') as log:
    server=subprocess.Popen(['node','multiplayer/local-test-server.mjs'],cwd=ROOT,env={**os.environ,'PORT':str(port),'ALLOWED_ORIGINS':origin,'PRIVATE_ACCOUNTS':'true','ACCOUNT_SETUP_KEY':setup_key,'ACCOUNT_STORE_FILE':data+'/accounts.json','VISIT_STORE_FILE':data+'/rooms.json','FREE_VISITS_DATA':data+'/sqlite'},stdout=log,stderr=subprocess.STDOUT)
    try:
        for _ in range(200):
            try:
                with urlopen(SERVICE+'/health',timeout=1) as r:
                    if r.status==200:break
            except OSError:pass
            if server.poll() is not None:raise RuntimeError('Account service did not start')
            time.sleep(.1)
        with sync_playwright() as p:
            launch=dict(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,
                args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',
                      '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'])
            host_browser=p.chromium.launch(**launch)
            mixed_mobile = os.environ.get('KITTY_MIXED_MOBILE') and (os.environ.get('KITTY_OUTING_ONLY') or os.environ.get('KITTY_PROJECTS_ONLY') or os.environ.get('KITTY_FESTIVAL_ONLY') or os.environ.get('KITTY_CAFE_MENU_ONLY'))
            guest_browser=p.webkit.launch() if mixed_mobile else p.chromium.launch(**launch)
            phone = {'width':320,'height':568} if os.environ.get('KITTY_BAKE_ONLY') else {'width':390,'height':844}
            phone_options = dict(viewport=phone, is_mobile=True, has_touch=True, device_scale_factor=1 if os.environ.get('KITTY_SMALL_TOGETHER_ONLY') else 2)
            host_context = host_browser.new_context(**(p.devices['Pixel 7'] if mixed_mobile else phone_options))
            guest_context = guest_browser.new_context(**(p.devices['iPhone 13'] if mixed_mobile else phone_options))
            host=host_context.new_page();guest=guest_context.new_page();errors=[]
            sent=[]; together_received=[]; corrections=[]; dance_starts={}
            def on_socket(ws, page):
                def record(payload):
                    try:
                        message=json.loads(payload)
                        if message.get('type')=='move':sent.append((time.monotonic(),message))
                        if os.environ.get('KITTY_VOICE_ONLY') and message.get('type') == 'voice':
                            print('Voice sent', 'host' if page == host else 'guest', message.get('kind'), flush=True)
                    except (TypeError,ValueError):pass
                ws.on('framesent',record)
                def receive(payload):
                    try:
                        message=json.loads(payload)
                        if message.get('type')=='correction':corrections.append(message)
                        if os.environ.get('KITTY_VOICE_ONLY') and message.get('type') == 'voice':
                            print('Voice received', 'host' if page == host else 'guest', message.get('kind'), flush=True)
                        moment=message.get('together')
                        if moment or message['type']=='error':
                            together_received.append(moment or message)
                        if moment and moment['action']=='celebrate':
                            dance_starts.setdefault(page, moment['at'])
                    except (TypeError, ValueError):pass
                ws.on('framereceived',receive)
            for page in [host,guest]:
                page.on('pageerror',lambda e:(errors.append(str(e)),print('PAGE ERROR',str(e),flush=True)))
                page.on('websocket',lambda ws, page=page: on_socket(ws, page))
                page.add_init_script("""window.watchVillage = () => {
                    const canvas = document.querySelector('#world canvas');
                    const size = [canvas.width, canvas.height];
                    const issues = [];
                    const check = () => {
                        if (document.querySelector('#world canvas') !== canvas) issues.push('canvas replaced');
                        if (document.querySelectorAll('canvas').length !== 1) issues.push('second canvas');
                        if (canvas.width !== size[0] || canvas.height !== size[1]) issues.push('back buffer resized');
                    };
                    const observer = new MutationObserver(records => {
                        if (records.some(record => record.target === canvas && record.type === 'attributes'))
                            issues.push('back buffer reset');
                        check();
                    });
                    observer.observe(document.body, {subtree: true, childList: true, attributes: true, attributeFilter: ['width', 'height']});
                    const lost = () => issues.push('WebGL context lost');
                    canvas.addEventListener('webglcontextlost', lost);
                    check();
                    return () => {
                        observer.disconnect();
                        canvas.removeEventListener('webglcontextlost', lost);
                        return [...new Set(issues)];
                    };
                };""")
            def ready(page):page.wait_for_function("document.querySelector('#world canvas')?.dataset.village==='true'&&!document.querySelector('#openWardrobe').disabled",timeout=90000)
            def visits(page):
                page.bring_to_front()
                page.get_by_role('button',name='Private visits ♡',exact=True).click()
            def back(page):
                page.bring_to_front()
                print('Returning to village', 'Nancy' if page==host else 'Melody',flush=True)
                page.get_by_role('button',name='Back to the village ♡',exact=True).click()
                print('Village controls returned',flush=True)
            def personal(page):return page.evaluate("Object.fromEntries(Object.keys(localStorage).filter(k=>k.startsWith('kitty-')&&!k.includes('visits')).sort().map(k=>[k,localStorage.getItem(k)]))")
            nancy_seed = """if (location.protocol.startsWith("http") && !localStorage.getItem('kitty-world-v2')) {
                localStorage.setItem('kitty-nancy-cozy-v1', JSON.stringify({
                    village:{greeted:['momo'], flowers:[true,false,false], placed:{welcome:'nook'}},
                    cookie:{stage:'served', packed:true},
                }));
                localStorage.setItem('kitty-nancy-equipment-v1', JSON.stringify({version:1,outfit:'sailor',item:'letter'}));
            }"""
            if os.environ.get('KITTY_HIDE_DASH_ONLY') or os.environ.get('KITTY_DETAIL_ONLY'):
                nancy_seed = nancy_seed.replace("village:{greeted", "village:{x:-7, z:-2.95, yaw:0, greeted")
            if os.environ.get('KITTY_BAKE_ONLY'):
                nancy_seed = nancy_seed.replace("village:{greeted", "village:{x:6.15, z:-3.04, yaw:0, greeted")
            host.add_init_script(nancy_seed)
            host.goto(BASE+'/adventure.html?visits='+quote(SERVICE,safe=''));ready(host);visits(host)
            host.get_by_label('Service setup key',exact=True).fill(setup_key)
            host.get_by_label('Password',exact=True).fill('Nancy test password')
            host.get_by_label('Confirm password',exact=True).fill('Nancy test password')
            host.get_by_role('button',name='Create Nancy’s account',exact=True).click()
            host.get_by_text('Signed in as Nancy · Hello Kitty ♡',exact=True).wait_for(timeout=25000)
            host.get_by_role('button',name='Invite Melody',exact=True).click()
            host.get_by_text('Your village is open. Send your invitation to your friend.',exact=True).wait_for(timeout=25000)
            host.get_by_role('button',name='Create My Melody’s account invitation',exact=True).click()
            account_link=host.locator('#account-invitation');account_link.wait_for(timeout=15000)
            invite=account_link.input_value()
            assert 'password' not in invite
            guest.goto(invite);ready(guest)
            guest.get_by_label('Password',exact=True).fill('Melody test password')
            guest.get_by_label('Confirm password',exact=True).fill('Melody test password')
            guest.get_by_role('button',name='Create My Melody’s account',exact=True).click()
            guest.get_by_text('Signed in as My Melody · My Melody ♡',exact=True).wait_for(timeout=25000)
            before=personal(guest)
            guest.get_by_role('button',name='Join Nancy',exact=True).click()
            host.get_by_text('My Melody is visiting with you. ♡',exact=True).wait_for(timeout=25000)
            guest.get_by_text('Nancy is visiting with you. ♡',exact=True).wait_for(timeout=25000)
            for page in [host, guest]:
                assert page.locator('canvas').count() == 1, 'The account panel must share the village renderer'
                back(page)
                page.evaluate('window.finishVillageWatch = watchVillage()')
            host.wait_for_function("document.querySelector('#world canvas').dataset.remoteModel==='melody'",timeout=60000)
            guest.wait_for_function("document.querySelector('#world canvas').dataset.playerCharacter==='melody'",timeout=60000)
            host.wait_for_function("document.querySelector('#world canvas').dataset.playerCharacter==='kitty'",timeout=15000)
            assert guest.get_by_role('button',name='← Her room',exact=True).count()==0
            assert guest.get_by_role('button',name='Our visit ♡',exact=True).count()==1
            assert host.get_by_role('button',name='Walk to My Melody',exact=True).is_visible()
            assert guest.get_by_role('button',name='Walk to Nancy',exact=True).is_visible()
            guest.wait_for_function('document.documentElement.scrollWidth <= innerWidth + 1', timeout=15000)
            guest.wait_for_function("document.querySelector('#world canvas').dataset.remoteModel!=='melody'&&document.querySelector('.visitor-name.host')?.textContent.includes('Nancy')",timeout=30000)
            assert host_context.request.get(SERVICE+'/health').json()['provider']=='cloudflare'
            print('PASS the free Cloudflare runtime hosts two real Blender avatars with separate logins on phone-sized screens',flush=True)
            idle_start=time.monotonic();host.wait_for_timeout(2100)
            assert len([row for row in sent if row[0]>=idle_start])<=2,'Idle avatars must not send ten packets per second'
            print('PASS idle connection traffic stays quiet while movement and final stops remain immediate',flush=True)
            if os.environ.get('KITTY_SMALL_TOGETHER_ONLY'):
                play_small_together(host, guest, results)
                assert not errors, errors
                raise SystemExit(0)
            if os.environ.get('KITTY_CAFE_MENU_ONLY'):
                play_cafe_menu(host, guest, results, not mixed_mobile, visits, back, ready)
                assert not errors, errors
                raise SystemExit(0)
            if os.environ.get('KITTY_FESTIVAL_ONLY'):
                play_village_events(host, guest, results)
                assert not errors, errors
                raise SystemExit(0)
            if os.environ.get('KITTY_PROJECTS_ONLY'):
                play_village_projects(host, guest, ready, results)
                assert not errors, errors
                raise SystemExit(0)
            if os.environ.get('KITTY_OUTING_ONLY'):
                play_picnic_outing(host, guest, results)
                assert not errors, errors
                raise SystemExit(0)
            if os.environ.get('KITTY_BAKE_ONLY'):
                try:
                    play_bake_carry(host, guest, results)
                except Exception:
                    for page, name in [(host, 'nancy'), (guest, 'melody')]:
                        print(name, page.evaluate("""() => {
                            const d = document.querySelector('#world canvas')?.dataset;
                            return { x: d?.villageX, z: d?.villageZ, route: d?.villageRoute,
                                partnerX: d?.remoteX, partnerZ: d?.remoteZ,
                                phase: document.querySelector('.bake-carry')?.innerText };
                        }"""), flush=True)
                        page.screenshot(path=str(results/f'{name}-bake-carry-failure.png'))
                    raise
                assert not errors, errors
                raise SystemExit(0)
            if os.environ.get('KITTY_DETAIL_ONLY'):
                play_detail_activities(host, guest, ready, results)
                assert not errors, errors
                raise SystemExit(0)
            if os.environ.get('KITTY_HIDE_DASH_ONLY'):
                play_hide_dash(host, guest, ready)
                assert not errors, errors
                raise SystemExit(0)
            if os.environ.get('KITTY_VOICE_ONLY'):
                play_voice_call(host, guest, ready)
                raise SystemExit(0)
            # Walk over after measuring the quiet connection.
            visits(guest)
            guest.get_by_role('button',name='Walk to Nancy ↗',exact=True).click()
            guest.wait_for_function("""() => {
                const d = document.querySelector('#world canvas').dataset;
                return d.villageRoute === '0' && Math.hypot(d.villageX-d.remoteX, d.villageZ-d.remoteZ) < 1.8;
            }""",timeout=45000)
            def bubble(page, role):
                return page.locator(f'[data-speaker={role}] .village-bubble')
            for sender, recipient, role, message in [
                (guest,host,'guest','I’m here with you ♡ <b>hi</b>'),
                (host,guest,'host','Hello Melody ♡'),
            ]:
                sender.bring_to_front()
                sender.get_by_role('button',name='Chat',exact=True).tap()
                sender.get_by_label('Message to your visitor',exact=True).fill(message)
                sender.get_by_role('button',name='Send',exact=True).tap()
                for page in [sender,recipient]:
                    bubble(page,role).get_by_text(message,exact=True).wait_for(timeout=15000)
                    assert bubble(page,role).locator('b').count()==0
            host.bring_to_front()
            host.screenshot(path=str(results/'accounts-together-mobile.png'))
            bubble(host,'host').wait_for(state='hidden',timeout=10000)
            host.get_by_role('button',name='Smile',exact=True).tap()
            guest.wait_for_function("document.querySelector('#world canvas').dataset.remoteExpression==='softHappy'",timeout=15000)
            guest.bring_to_front()
            guest.get_by_role('button',name='Wave',exact=True).tap()
            host.wait_for_function("document.querySelector('#world canvas').dataset.remoteExpression==='wave'",timeout=15000)
            print('PASS chat bubbles on both actual avatars, a wave and a shared facial expression',flush=True)

            for page in [host, guest]:
                page.evaluate("""() => {
                    window.danceFrames = [];
                    const canvas = document.querySelector('#world canvas');
                    const observer = new MutationObserver(() => {
                        const d = canvas.dataset;
                        if (d.hostTogether === 'dance' && d.guestTogether === 'dance') {
                            danceFrames.push([Date.now(), +d.hostTogetherPhase, +d.guestTogetherPhase]);
                        }
                    });
                    observer.observe(canvas, {attributes: true, attributeFilter: ['data-guest-together-phase']});
                }""")
            host.bring_to_front()
            host.get_by_role('button',name='Dance together',exact=True).tap()
            try:
                for page in [host, guest]:
                    page.wait_for_function("""danceFrames.some(frame =>
                        frame[1] > 1 && frame[1] - danceFrames[0][1] >= .3
                    )""",timeout=12000)
            except Exception:
                print('Dance diagnostics', together_received[-8:])
                for page in [host, guest]:
                    print(page.evaluate("({frames: danceFrames.slice(-5), scene: {...document.querySelector('#world canvas').dataset}})"))
                raise
            assert dance_starts[host] == dance_starts[guest], dance_starts
            for page in [host, guest]:
                frames=page.evaluate('danceFrames')
                assert all(abs(kitty-melody)<.1 for _,kitty,melody in frames), frames[-4:]
                first=frames[0]
                rendered_start=first[0]-1000*first[1]
                assert abs(rendered_start-dance_starts[page])<200, (first,dance_starts[page])
            host.wait_for_function("!document.querySelector('#world canvas').dataset.hostTogether",timeout=12000)
            for page in [host,guest]:
                assert page.evaluate('finishVillageWatch()') == [], 'Village renderer must remain stable throughout the visit'
            print('PASS synchronized Blender dance on Kitty and Melody and one stable mobile WebGL canvas throughout',flush=True)

            def open_picnic(page):
                page.bring_to_front()
                controls=page.get_by_role('group',name='With your visitor',exact=True)
                button=controls.get_by_role('button',name='Picnic',exact=True)
                button.tap()
                picnic=page.get_by_role('region',name='At the picnic table',exact=True)
                picnic.wait_for(timeout=60000)
                assert page.locator('dialog[open]').count()==0
                return picnic

            host.evaluate("""() => {
                const send = WebSocket.prototype.send;
                window.picnicStepsWithheld = 0;
                window.picnicCorrectionInjected = false;
                WebSocket.prototype.send = function(data) {
                    const move = JSON.parse(data);
                    if (move.type === 'move' && !window.picnicCorrectionInjected) {
                        window.requestPicnicCorrection = () => {
                            window.picnicCorrectionInjected = true;
                            send.call(this, JSON.stringify({...move, x: 999}));
                        };
                        if (Math.hypot(move.x + 6.45, move.z - 4.2) < .85) {
                            window.picnicStepsWithheld++;
                            return;
                        }
                    }
                    return send.call(this, data);
                };
            }""")
            host_picnic=open_picnic(host)
            host.wait_for_function('window.picnicStepsWithheld > 0',timeout=15000)
            previous_corrections=len(corrections)
            host.evaluate('window.requestPicnicCorrection()')
            guest.bring_to_front()
            expect(guest.get_by_text('Nancy is setting the table.', exact=True)).to_be_visible(timeout=25000)
            guest.get_by_role('button', name='Walk to Nancy at the picnic', exact=True).tap()
            guest_picnic = guest.get_by_role('region',name='At the picnic table',exact=True)
            guest_picnic.wait_for(timeout=60000)
            assert len(corrections)>previous_corrections
            host.bring_to_front()
            host_picnic.get_by_role('button',name='Lay the cloth').tap()
            guest_picnic.get_by_role('button',name='✓ Lay the cloth',exact=True).wait_for()

            guest.bring_to_front()
            guest.reload();ready(guest)
            guest.get_by_text('Nancy is visiting with you. ♡',exact=True).wait_for(timeout=30000)
            visit_dialog = guest.get_by_role('dialog',name='Private village visits',exact=True)
            resume = visit_dialog.get_by_role('group',name='Play together',exact=True)
            expect(resume.get_by_text('Bring the cookies to the table.',exact=True)).to_be_visible()
            expect(guest.get_by_role('button',name='Resume picnic',exact=True)).to_have_count(1)
            resume.get_by_role('button',name='Resume picnic',exact=True).tap()
            expect(visit_dialog).to_have_count(0)
            guest_picnic=guest.get_by_role('region',name='At the picnic table',exact=True)
            expect(guest_picnic).to_be_visible(timeout=30000)
            assert guest_picnic.get_by_role('button',name='✓ Lay the cloth',exact=True).get_attribute('aria-pressed')=='true'
            guest_picnic.get_by_role('button',name='Bring the cookies').tap()
            host_picnic.get_by_role('button',name='✓ Bring the cookies',exact=True).wait_for()
            host.bring_to_front()
            host_picnic.get_by_role('button',name='Pour the tea').tap()
            for picnic in [host_picnic, guest_picnic]:
                picnic.get_by_role('heading',name='A little picnic, made together ♡').wait_for()
            guest.wait_for_function("document.querySelector('#world canvas').dataset.playerHolding === 'cup'")
            host.wait_for_function("document.querySelector('#world canvas').dataset.remoteHolding === 'cup'")
            guest.wait_for_function("document.querySelector('#world canvas').dataset.remoteHolding === 'cup'")
            for page, x in [(host, -6.45), (guest, -4.55)]:
                page.wait_for_function("""x => {
                    const d = document.querySelector('#world canvas').dataset;
                    return Math.hypot(d.villageX-x, d.villageZ-4.2) <= .2;
                }""",arg=x,timeout=30000)
            assert host.evaluate("JSON.parse(localStorage.getItem('kitty-nancy-cozy-v1')).cookie.packed")
            for page in [host,guest]:
                page.wait_for_function("""() => {
                    const { hostPicnic, guestPicnic } = document.querySelector('#world canvas').dataset;
                    return hostPicnic === 'seated' && guestPicnic === 'seated';
                }""")
                page.evaluate("""() => {
                    const canvas = document.querySelector('#world canvas');
                    new MutationObserver(() => {
                        if (canvas.dataset.hostPicnic === 'toast' && canvas.dataset.guestPicnic === 'toast')
                            window.picnicToastSeen = true;
                    }).observe(canvas, { attributes: true, attributeFilter: ['data-host-picnic', 'data-guest-picnic'] });
                }""")
            host.bring_to_front()
            open_activities(host)
            guest.bring_to_front()
            guest.get_by_role('button',name='Cheers',exact=True).tap()
            for page in [host,guest]:
                page.wait_for_function('window.picnicToastSeen === true',timeout=15000)
                expect(page.get_by_role('dialog', name='Choose an activity', exact=True)).to_have_count(0)
                assert page.locator('.notification.village-notice:visible').count()==0
            host.bring_to_front()
            host.screenshot(path=str(results/'accounts-tea-together.png'))
            host_picnic.get_by_text('Round options',exact=True).tap()
            host.get_by_role('button',name='Leave the table',exact=True).tap()
            guest.wait_for_function("document.querySelector('#world canvas').dataset.remoteHolding === 'parcel'")
            guest.bring_to_front()
            guest_picnic.get_by_text('Round options',exact=True).tap()
            guest.get_by_role('button',name='Leave the table',exact=True).tap()
            print('PASS inline picnic controls, a mid-picnic refresh, separate seats and both cups toast in one scene',flush=True)

            for page, garden_x in [(host, 5.5), (guest, 6.5)]:
                page.bring_to_front()
                if page == guest:
                    open_activities(guest)
                    guest.get_by_text('A photo together',exact=True).tap()
                    shutter = guest.get_by_role('button',name='Ready for our photo',exact=True)
                    assert shutter.is_disabled(), 'Both players need to be in frame'
                    guest.get_by_role('button',name='Walk to Nancy for the photo',exact=True).tap()
                    guest.wait_for_function("""() => [...document.querySelectorAll('button')]
                        .some(button => button.textContent.trim() === 'Ready for our photo' && !button.disabled)
                    """,timeout=60000)
                    guest.get_by_text('A photo together',exact=True).tap()
                    close_activities(guest)
                page.get_by_role('button',name='Garden',exact=True).tap()
                page.wait_for_function("""x => {
                    const d = document.querySelector('#world canvas').dataset;
                    return d.villageRoute === '0' && Math.hypot(d.villageX-x, d.villageZ-3.7) < .15;
                }""",arg=garden_x,timeout=60000)
                page.get_by_text('1 of 3 flower beds blooming. Tap a dry bed to water it.',exact=True).wait_for()
            host.bring_to_front()
            host.get_by_role('button',name='Water flower bed 2',exact=True).tap()
            for page in [host, guest]:
                page.get_by_text('2 of 3 flower beds blooming. Tap a dry bed to water it.',exact=True).wait_for()
            guest.bring_to_front()
            guest.get_by_role('button',name='Water flower bed 3',exact=True).tap()
            for page in [host, guest]:
                page.get_by_text('All three flower beds are blooming.',exact=True).wait_for()
            assert host.evaluate("JSON.parse(localStorage.getItem('kitty-nancy-cozy-v1')).village.flowers") == [True, True, True]
            print('PASS both players walk to Pip’s garden, water different beds and see the same blooms',flush=True)

            open_activities(host)
            host.get_by_role('button',name='High-five ♡',exact=True).tap()
            guest.wait_for_function("document.querySelector('#world canvas').dataset.guestTogether==='highfive'",timeout=12000)
            host.get_by_role('button',name='Bake together',exact=True).tap()
            host_baking=host.get_by_role('region',name='Bake together at the café',exact=True)
            host_baking.get_by_text('Waiting for your partner at the counter.',exact=True).wait_for(timeout=60000)
            assert host_baking.get_by_role('button',name='Add flour',exact=True).is_disabled()
            guest.bring_to_front()
            guest.get_by_role('button',name='Join at the café',exact=True).tap()
            guest_baking=guest.get_by_role('region',name='Bake together at the café',exact=True)
            guest_baking.get_by_text('Waiting for Nancy to mix the dough.',exact=True).wait_for(timeout=60000)
            for page in [host,guest]:
                assert page.locator('dialog[open]').count()==0
                assert page.locator('#world canvas').is_visible()
                assert page.locator('canvas').count()==1
            host.bring_to_front()
            assert guest_baking.get_by_role('button',name='Add flour',exact=True).count()==0
            for step in ['Add flour', 'Add butter', 'Stir the dough', 'Stir the dough', 'Stir the dough']:
                host_baking.get_by_role('button',name=step,exact=True).click(timeout=60000)
            host_baking.get_by_text('The dough is smooth.',exact=True).wait_for()
            host_baking.get_by_role('button',name='Pass the dough to Melody',exact=True).click()
            guest.bring_to_front()
            guest_baking.get_by_text('Nancy is mixing the dough.',exact=True).wait_for(timeout=15000)
            guest.wait_for_function("""document.querySelector('#world canvas').dataset.hostTogether === 'stir'
                && Number(document.querySelector('#world canvas').dataset.hostTogetherPhase) > 0.5""", timeout=15000)
            guest_baking.get_by_text('Your turn · Decorate the cookies',exact=True).wait_for(timeout=20000)
            guest.wait_for_function("document.querySelector('#world canvas').dataset.cafeCamera === 'icing'")
            guest_baking.get_by_role('button', name='Wide view', exact=True).tap()
            guest.wait_for_function("document.querySelector('#world canvas').dataset.cafeCamera === 'wide'")
            guest_baking.get_by_role('button', name='Auto close-ups', exact=True).tap()
            host_baking.get_by_text('Waiting for Melody to decorate.',exact=True).wait_for(timeout=20000)
            for step in ['Cut a heart','Cut a star','Cut a flower','Rose','Lemon','Lavender']:
                guest_baking.get_by_role('button',name=step,exact=True).click()
            guest_baking.get_by_role('button',name='Pass the tray to Nancy',exact=True).click()
            host.bring_to_front()
            host_baking.get_by_text('Melody is finishing the cookie tray.',exact=True).wait_for(timeout=15000)
            host.wait_for_function("""document.querySelector('#world canvas').dataset.guestTogether === 'decorate'
                && Number(document.querySelector('#world canvas').dataset.guestTogetherPhase) > 0.5""", timeout=15000)
            host_baking.get_by_role('button',name='Slide the tray into the oven',exact=True).click(timeout=20000)
            expect(guest.locator('.activity-stage-caption')).to_have_text('Nancy slid the tray into the oven.')
            host.wait_for_function("document.querySelector('#world canvas').dataset.cafeCamera === 'oven'")
            tray = host_baking.get_by_role('button',name='Take the tray out',exact=True)
            tray.wait_for()
            assert tray.is_disabled()
            tray.click(timeout=15000)
            host_baking.get_by_role('button',name='Bring cookies to the picnic',exact=True).click(timeout=20000)
            host_baking.get_by_text('Your cookies are on the picnic table.',exact=True).wait_for()
            assert host_baking.get_by_role('button',name='Walk to the picnic',exact=True).is_enabled()
            for workbench in [guest_baking,host_baking]:
                workbench.get_by_text('Round options',exact=True).tap()
                workbench.get_by_role('button',name='Leave the counter',exact=True).tap()
            print('PASS the café recipe, both visible partner animations, the warm oven, and the shared picnic tray',flush=True)
            open_activities(host)
            host.get_by_text('A photo together',exact=True).tap()
            host.get_by_label('Our pose',exact=True).select_option('lean')
            host.get_by_label('Our atmosphere',exact=True).select_option('sunset')
            host.wait_for_function("[...document.querySelectorAll('select')].some(s=>s.value==='sunset')")
            host.get_by_role('button',name='Ready for our photo',exact=True).click(timeout=20000)
            expect(host.get_by_role('button',name='Cancel ready',exact=True)).to_be_visible()
            guest.bring_to_front()
            guest.get_by_role('button',name='Ready for their photo',exact=True).tap(timeout=20000)
            expect(guest.locator('.activity-stage-caption')).to_contain_text('Photo in')
            host.bring_to_front()
            host.get_by_role('button',name='Review our photo',exact=True).tap(timeout=20000)
            host.get_by_role('link',name='Download our photo PNG',exact=True).wait_for(timeout=20000)
            with host.expect_download() as download:
                host.get_by_role('link',name='Download our photo PNG',exact=True).tap()
            photo_path=results/'Nancy-and-Melody.png';download.value.save_as(photo_path)
            from PIL import Image
            with Image.open(photo_path) as photo:
                assert photo.format=='PNG' and photo.size==(800,960), 'Download must be the framed postcard PNG'
            host.get_by_label('Our pose',exact=True).select_option('wave')
            host.get_by_label('Our atmosphere',exact=True).select_option('rain')
            keep=host.get_by_role('button',name='Keep on Nancy’s wall',exact=True)
            keep.click()
            host.get_by_text('Kept on Nancy’s wall ♡',exact=True).wait_for()
            assert not keep.is_enabled()
            assert host.evaluate("""() => {
                const [postcard] = JSON.parse(localStorage.getItem('kitty-nancy-cozy-v1')).postcards;
                return postcard.background === 'sunset' && postcard.pose === 'lean';
            }""")
            guest.bring_to_front()
            open_activities(guest)
            guest.get_by_text('A photo together',exact=True).tap()
            expect(guest.get_by_label('Our atmosphere', exact=True)).to_have_value('rain')
            with guest.expect_download() as download:
                guest.get_by_role('link',name='Download our photo PNG',exact=True).tap(timeout=20000)
            with Image.open(download.value.path()) as photo:
                assert photo.format=='PNG' and photo.size==(800,960)
            assert guest.get_by_role('button',name='Keep on Nancy’s wall',exact=True).count()==0
            for page in [host,guest]:
                close_activities(page)
            for width, height in [(320, 568), (844, 390)]:
                host.set_viewport_size({'width':width,'height':height})
                assert host.evaluate('document.documentElement.scrollWidth<=innerWidth')
                for name in ['Picnic', 'Garden', 'Dance together']:
                    button = host.get_by_role('button',name=name,exact=True)
                    button.wait_for(state='visible')
                    box = button.bounding_box()
                    assert box and box['height'] >= 44 and box['width'] >= 44
                    assert box['x'] >= 0 and box['x'] + box['width'] <= width + 1
                open_activities(host)
                weather = host.get_by_label('Our atmosphere',exact=True)
                weather.scroll_into_view_if_needed()
                assert weather.evaluate("""control => {
                    const rect = control.getBoundingClientRect();
                    return control.contains(document.elementFromPoint(
                        (rect.left + rect.right) / 2, (rect.top + rect.bottom) / 2,
                    ));
                }"""), 'The activity controls must sit above the walk controls'
                close_activities(host)
                host.screenshot(path=str(results/f'accounts-village-{width}.png'))
            host.set_viewport_size({'width':390,'height':844})
            print('PASS paired gestures, role-specific baking handoff, both photos, once-only wall save and capture metadata',flush=True)

            def walk_to_postcard_stop(page, name, x, z):
                page.bring_to_front()
                page.get_by_role('button',name=f'Walk to {name}',exact=True).tap()
                try:
                    page.wait_for_function("""([x,z]) => {
                        const d = document.querySelector('#world canvas').dataset;
                        return d.villageRoute === '0' && Math.hypot(Number(d.villageX)-x, Number(d.villageZ)-z) < 1.1;
                    }""",arg=[x,z],timeout=60000)
                except Exception:
                    print('Postcard route', 'Nancy' if page == host else 'Melody',
                        page.locator('#world canvas').evaluate('(canvas) => ({...canvas.dataset})'),
                        flush=True)
                    raise

            for page, stop in [(host, 'Pip’s garden'), (guest, 'Little plaza')]:
                page.bring_to_front()
                open_activities(page)
                page.get_by_text('Postcard walk',exact=True).tap()
                page.get_by_role('group',name='Your postcard stop').get_by_role('button',name=stop,exact=True).tap()
                close_activities(page)
            for page in [host,guest]:
                walk_to_postcard_stop(page,'Pip’s garden',6,3.7)
            host.bring_to_front()
            host.get_by_role('button',name='Add stamp 1 of 2',exact=True).tap()

            guest.bring_to_front()
            guest.reload();ready(guest)
            guest.get_by_text('Nancy is visiting with you. ♡',exact=True).wait_for(timeout=30000)
            back(guest)
            for page in [host, guest]:
                walk_to_postcard_stop(page,'Little plaza',-1.8,1.6)
            guest.get_by_role('button',name='Add stamp 2 of 2',exact=True).tap()
            for page in [host, guest]:
                page.bring_to_front()
                open_activities(page)
                trail = page.get_by_text('Postcard walk',exact=True)
                if trail.evaluate('(el) => !el.parentElement.open'):
                    trail.tap()
                page.get_by_text('Your two-stamp postcard is ready.',exact=True).wait_for()
            with guest.expect_download() as download:
                guest.get_by_role('link',name='Download village postcard',exact=True).tap()
            assert download.value.suggested_filename == 'Nancy-and-Melody-village-walk.png'
            with Image.open(download.value.path()) as postcard:
                assert postcard.format == 'PNG' and postcard.size == (800,960)
            host.bring_to_front()
            host.get_by_role('button',name='Keep walk postcard',exact=True).tap()
            assert host.get_by_role('button',name='Walk postcard kept',exact=True).is_disabled()
            assert guest.get_by_role('button',name='Keep walk postcard',exact=True).count()==0
            for page in [host, guest]:
                close_activities(page)
            print('PASS two chosen landmarks, shared stamps across refresh, a postcard download and Nancy’s wall save',flush=True)

            for page, color in [(host, 'Rose'), (guest, 'Lavender')]:
                page.bring_to_front()
                open_activities(page)
                page.get_by_text('Lantern evening',exact=True).tap()
                page.get_by_role('group',name='Your lantern color').get_by_role('button',name=color,exact=True).tap()
            host.bring_to_front()
            host.get_by_role('button',name='Light my lantern',exact=True).tap()
            guest.wait_for_function("""() => {
                const d = document.querySelector('#world canvas').dataset;
                return d.hostLantern === 'rose-lit' && d.guestLantern === 'lavender-paper';
            }""")
            guest.bring_to_front()
            guest.get_by_role('button',name='Light my lantern',exact=True).tap()
            for page in [host, guest]:
                page.get_by_text('Both lanterns are glowing at sunset.',exact=True).wait_for()
                page.wait_for_function("""() => {
                    const d = document.querySelector('#world canvas').dataset;
                    return d.hostLantern === 'rose-lit' && d.guestLantern === 'lavender-lit';
                }""")
                assert page.get_by_label('Our atmosphere',exact=True).input_value() == 'sunset'
                close_activities(page)
            host.bring_to_front()
            host.screenshot(path=str(results/'accounts-lantern-evening.png'))
            print('PASS each partner lights their chosen lantern, both render and share the same sunset',flush=True)
            play_minigames(host, guest, ready, back, results)
            play_bench_tea(host, guest, ready, back, results)
            play_market(host, guest, ready, back, results)
            play_photo_album(host, guest, ready, back, results)
            play_house_visit(host, guest, ready, results)
            guest.keyboard.down('ArrowRight')
            guest.wait_for_function("Number(document.querySelector('#world canvas').dataset.villageSpeed)>.5",timeout=20000)
            guest.keyboard.up('ArrowRight')
            guest.wait_for_function("Number(document.querySelector('#world canvas').dataset.villageSpeed)<.02",timeout=15000)
            assert personal(guest)==before, 'Visiting must not overwrite personal progress'
            saved = host.evaluate("""() => ({
                cozy: JSON.parse(localStorage.getItem('kitty-nancy-cozy-v1')),
                equipment: JSON.parse(localStorage.getItem('kitty-nancy-equipment-v1'))
            })""")
            assert saved['cozy']['village']['placed']['welcome']=='nook'
            assert saved['cozy']['village']['greeted']==['momo']
            assert saved['equipment']['outfit']=='sailor' and saved['equipment']['item']=='letter'

            print('PASS responsive movement and both personal saves, including Nancy’s outfit and equipped letter',flush=True)
            visits(guest)
            guest.get_by_role('button',name='Sign out',exact=True).click()
            guest.get_by_role('button',name='You · My Melody',exact=True).click()
            guest.get_by_label('Password',exact=True).fill('wrong password')
            guest.get_by_role('button',name='Sign in ♡',exact=True).click()
            guest.get_by_text('That account or password did not match.',exact=True).wait_for(timeout=20000)
            guest.get_by_label('Password',exact=True).fill('Melody test password')
            guest.get_by_role('button',name='Sign in ♡',exact=True).click()
            guest.get_by_text('Signed in as My Melody · My Melody ♡',exact=True).wait_for(timeout=20000)
            guest.get_by_role('button',name='Join Nancy',exact=True).click()
            guest.get_by_text('Nancy is visiting with you. ♡',exact=True).wait_for(timeout=25000)
            guest.reload();ready(guest)
            guest.get_by_text('Nancy is visiting with you. ♡',exact=True).wait_for(timeout=30000)
            guest.get_by_text('Signed in as My Melody · My Melody ♡',exact=True).wait_for(timeout=30000)
            print('PASS refresh reconnect, server sign-out, wrong-password feedback and a new authenticated visit',flush=True)
            back(guest)
            play_voice_call(host, guest, ready)
            assert not errors, errors
            host_browser.close();guest_browser.close()
    finally:
        server.terminate()
        try:server.wait(timeout=5)
        except subprocess.TimeoutExpired:server.kill();server.wait()
