"""Wege durch die Menüs (ab v2.59): Tests nennen nur das Ziel; liegt es auf einer Unterseite oder in einem
eingeklappten Bereich, klickt sich dieser Helfer wie ein Nutzer dorthin. Findet er den Weg nicht, scheitert der Test."""
import re
from playwright.async_api import Page, Locator

A = lambda *n: r'data-act="?(' + '|'.join(n) + r')\b'
WEGE = [   # (Muster im Selektor, Tab, Unterseite, danach)
    (A('bwOpen', 'bodyPad', 'bodySex'), 'more', 'body', None), (A('goalMode', 'goalPad', 'goalActivate', 'revTarget', 'revStep'), 'more', 'goals', None),
    (A('stepGoal', 'stepSetup'), 'more', 'steps', None), (A('themeSet'), 'more', 'theme', None), (A('foodsUpd', 'foodsDrop', 'keyOpen', 'keyDel'), 'more', 'foods', None),
    (A('restDef'), 'more', 'rest', None), (A('pushOn', 'pushOff', 'pushHour', 'pushTest', 'restPushTgl'), 'more', 'push', None),
    (A('backupImgTgl', 'importUndo', 'importBakDrop') + r'|#storeMeter|#importIn|#main \[data-act=export\]', 'more', 'backup', None),
    (A('openAch') + r'|\.gamecard|\.quest', 'train', 'level', None), (A('stepsPad') + r'|\.card\.steps', 'train', 'steps', None),
    (A('cardioEdit', 'toggleAllC') + r'|\.cdthumb', 'train', 'hist', '[data-act=histSeg][data-v=c]'),
    (A('editW', 'delW', 'toggleAll') + r'|details\.card(?!\.hint)', 'train', 'hist', '[data-act=histSeg][data-v=k]'),
    (A('exCfgList', 'exAddList') + r'|planExQ|#planExList', 'plan', 'ex', None),
    (r'\.fstat|\.macro|\.micro|\.card\.rest|\.fhero\b|' + A('microTgl'), 'food', 'day', None),
    (r'\.supps?\b|' + A('suppToggle', 'suppEdit'), 'food', '', '[data-act=fold][data-id=supps]'),
    (A('waterAdd', 'waterPad', 'waterGoal') + r'|\.water\b', 'food', '', '[data-act=fold][data-id=water]'),
    (A('cardioNew', 'chooseStart', 'startPlan', 'todayMenu', 'hintsMore'), 'train', '', None), (A('deloadStart', 'deloadEnd', 'goCheckin'), 'train', '', 'details.hint:not([open]) summary'),
    (A('entryEdit', 'tplSave'), 'food', '', '[data-act=fold][data-id^=meal]'), (A('revHold', 'revDone') + r'|\.revcard', 'food', '', '[data-act=fold][data-id=rev]'),
    (A('statEx') + r'|data-chart="?(e1|ev)\b', 'stats', 'training/ex', None), (A('bwAdd', 'bwDel', 'measAdd', 'photoAdd') + r'|data-chart="?bw\b', 'stats', 'body', None),
]
_click, _loc = Page.click, Page.locator
FREI = "() => document.getElementById('modal').hidden && !document.querySelector('.livebar')"

async def seite(pg, tab, unter=''):
    """Tab öffnen und über die Menüzeilen zur Unterseite gehen"""
    if not await pg.evaluate("t => document.querySelector(`nav [data-tab=\"${t}\"]`).classList.contains('on')", tab): await _click(pg, f'nav [data-tab={tab}]')
    if not await pg.evaluate("() => document.querySelector('#back').hidden"): await _click(pg, f'nav [data-tab={tab}]')
    ziel = ''
    for teil in [x for x in unter.split('/') if x]:
        ziel += ('/' if ziel else '') + teil; await _loc(pg, f'#main [data-act=go][data-p="{ziel}"]').first.click(no_wait_after=True, _roh=True)
    if tab == 'stats' and unter: await alles_auf(pg)

async def alles_auf(pg):
    for _ in range(12):
        c = _loc(pg, '#main [data-act=foldCard][aria-expanded=false]')
        if not await c.count(_roh=True): return
        await c.first.click(_roh=True)

async def weg(pg, sel):
    """True = das Ziel selbst ist damit schon erledigt"""
    if not re.search(r'data-act|\.|#|planExQ|data-chart', sel) or not await pg.evaluate("() => !!document.querySelector('#main > *')") or not await pg.evaluate(FREI): return False
    m = re.search(r'statSeg\]\[data-v="?(\w+)', sel)
    if m: await seite(pg, 'stats', m[1]); return True
    m = re.search(r'modeSet\]\[data-v="?(\w+)', sel)
    if m and not re.search('modePick', sel): await seite(pg, 'food'); await _click(pg, '#main [data-act=modeOpen]'); await _click(pg, f'#sheet [data-act=modePick][data-v={m[1]}]'); return True
    if 'act=chooseStart' in sel:
        await seite(pg, 'train')
        if await _loc(pg, '#main [data-act=chooseStart]').count(_roh=True): return False
        await _click(pg, '#main [data-act=todayMenu]'); await _click(pg, '#sheet [data-act=todayDo][data-f=chooseStart]'); return True
    m = re.search(r'act=(readyOpen)\b|act=(sickToday)\]\[data-v="?1', sel)
    if m: await seite(pg, 'train'); await _click(pg, '#main [data-act=todayMenu]'); await _click(pg, f'#sheet [data-act=todayDo][data-f={m[1] or m[2]}]'); return True
    m = re.search(r'act=(pgOpen|planNew)\b', sel)
    if m: await seite(pg, 'plan'); await _click(pg, '#main [data-act=planAdd]'); await _click(pg, f'#sheet [data-act=planAddGo][data-f={m[1]}]'); return True
    m = re.search(r'act=(planEdit|planCov)\b(?:\]\[data-id="?([\w-]+))?', sel)
    if m and not await _loc(pg, f'#main [data-act={m[1]}]').count(_roh=True):
        await seite(pg, 'plan'); await _loc(pg, f'#main [data-p="p:{m[2]}"]' if m[2] else '#main [data-p^="p:"]').first.click(_roh=True); return False
    for muster, tab, unter, dann in WEGE:
        t = re.search(muster, sel)
        if not t: continue
        if t[0].startswith('data-chart') and await _loc(pg, f'#main [data-chart={t[2] if t.lastindex and t.lastindex > 1 else "bw"}]').count(_roh=True): return False
        css = {'planExQ': '[data-in=planExQ]', 'details.card': 'details.card:not(.hint)'}.get(t[0]) or (f'[data-act={t[1]}]' if t[0].startswith('data-act') else t[0] if t[0][0] in '.#' and ' ' not in t[0] else None)
        if css and await _loc(pg, f'#main {css}').count(_roh=True) and not (dann and 'details' in dann): return False
        await seite(pg, tab, unter)
        if dann:
            auf = _loc(pg, f'#main {dann}' + ('' if 'histSeg' in dann or 'details' in dann else '[aria-expanded=false]'))
            for _ in range(8):
                if not await auf.count(_roh=True): break
                await auf.first.click(_roh=True)
                if 'histSeg' in dann: break
        if 'exCfgList' in sel:
            auf = _loc(pg, '#main [data-act=fold][aria-expanded=false]')
            for _ in range(await auf.count(_roh=True)): await auf.first.click(_roh=True)
        return False
    return False

def _seite(name):
    alt = getattr(Page, name)
    async def f(self, selector, *a, **k):
        if await weg(self, selector) and name == 'click': return
        return await alt(self, selector, *a, **k)
    setattr(Page, name, f)
def _ort(name):
    alt = getattr(Locator, name)
    async def f(self, *a, _roh=False, **k):
        if not _roh and await weg(self.page, re.sub(r'internal:has="(.*?)"(?= |$|\')', '', str(self)).replace('\\"', '"')) and name == 'click': return
        return await alt(self, *a, **k)
    setattr(Locator, name, f)
for n in ('click', 'fill', 'inner_text', 'set_input_files', 'get_attribute', 'wait_for_selector', 'is_visible'): _seite(n)
for n in ('click', 'tap', 'fill', 'inner_text', 'count', 'all_inner_texts', 'get_attribute', 'is_visible', 'is_disabled', 'is_enabled', 'scroll_into_view_if_needed', 'screenshot', 'evaluate', 'evaluate_all', 'bounding_box', 'text_content'): _ort(n)
