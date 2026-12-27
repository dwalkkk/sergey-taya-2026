"""Launch from the project root using python tests/playtest_sergey_taya.py."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class LocalHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except (BrokenPipeError, ConnectionResetError):
            pass  # The browser can close a media stream when changing scenes.


def run(browser, url):
    errors = []
    page = browser.new_page(viewport={"width": 844, "height": 390}, has_touch=True)
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.goto(url)
    page.tap("#btn-start")
    assert "30 декабря 2025" in page.inner_text(".st-scene header")
    assert page.locator(".st-rooms figcaption").all_text_contents()==["Санкт-Петербург","Иркутск"]
    assert page.eval_on_selector_all(".st-rooms canvas","els=>els.length===2 && els.every(el=>el.clientHeight>70 && el.getContext('2d').getImageData(30,30,1,1).data[3]===255)")
    assert "Машуко" in page.inner_text(".st-feed")
    for step in range(5):
        page.tap(".st-next")
        if step==2:
            page.wait_for_selector(".st-in:has-text('парень и девушка')")
    assert page.locator(".st-out").count()==6
    page.tap(".st-finish")
    page.wait_for_selector("#screen-route.active")
    page.tap("#rt-note")
    assert "Звёздном" in page.inner_text(".rt-letter") or "Звёздный" in page.inner_text(".rt-letter")
    page.tap(".rt-next")
    page.tap("#rt-index")
    assert page.locator("#rt-chapters button:enabled").count() == 1
    page.tap(".rt-back")
    page.tap("#rt-hug")
    def activity():
        for attempt in range(15):
            if page.is_visible("#rt-game [data-finish]"):
                break
            page.locator("#rt-game [data-play]:enabled").first.tap(timeout=3000)
        page.tap("#rt-game [data-finish]",timeout=3000)

    for n in range(12):
        print("chapter", n + 1, flush=True)
        assert page.inner_text("#rt-place strong")==page.evaluate("i=>ST_CHAPTERS[i].place", n)
        page.tap("#rt-walk")
        page.wait_for_selector(".rt-talk",timeout=6000)
        played = False
        for line in range(14):
            if page.is_visible("#rt-game"):
                activity()
                played=True
            if page.is_visible(".rt-choice"):
                page.locator(".rt-choice div button").nth(n%2).tap()
                break
            page.tap(".rt-talk .rt-next",timeout=3000)
        page.tap(".rt-talk .rt-next")
        if n in [8,11]:
            activity()
            played=True
        assert played
        page.wait_for_selector(".rt-finish")
        assert page.inner_text(".rt-finish h2")==page.evaluate("i=>ST_CHAPTERS[i].title", n)
        if n==2:
            page.tap("#rt-album")
            page.wait_for_selector("#screen-calendar.active")
            page.tap("#btn-to-map")
            page.wait_for_selector("#screen-route.active")
            page.reload()
            page.tap("#btn-start")
            page.wait_for_selector("#screen-route.active")
            assert "3/12" in page.inner_text("#rt-index")
            page.tap("#rt-walk")
        else:
            page.tap(".rt-finish .rt-next")
    page.wait_for_selector("#screen-finale.active")
    page.tap("#btn-epilogue")
    for n in range(3):
        page.tap(".drive-go")
    page.wait_for_selector("#season-scene",timeout=6000)
    page.evaluate("localStorage.removeItem('st_promenade_1')")

    def walk():
        page.tap("#btn-start")
        page.tap(".st-skip")
        page.tap("#rt-index")
        page.tap("#rt-extra")
        page.wait_for_selector("#screen-map.active")
        page.evaluate("localStorage.removeItem('st_promenade_1')")

    # Import an older position without losing the chapters the couple opened.
    page.evaluate("""() => {
      localStorage.setItem('st157_story_v1', JSON.stringify({prologue:true,diaryFound:true}));
      localStorage.setItem('st157_trail_v1', JSON.stringify({x:1160,y:640,opened:[0,1]}));
    }""")
    page.reload()
    walk()
    page.wait_for_function("__mdState().openedChapters.length===2 && __mdState().px===2740")
    assert page.evaluate("""() => {
      const t=TrailWorld;
      if (t.spots.some(p=>p.landmark==='school'||t.isWaterAt(p.doorX,p.doorY))) return false;
      if (!t.spots.some(p=>p.landmark==='star')) return false;
      const eye=Journey.hero(document.getElementById('st-sergey')).getContext('2d').getImageData(14,12,1,1).data;
      return eye[2]>eye[0] && Journey.tile(3).width===32;
    }""")
    # All custom bays use the same water mask for walking and car obstacles.
    assert page.evaluate("""() => {
      const banks=TrailWorld.getObstacles().filter(o=>o.kind==="coast");
      for(const [x,y] of [[2740,864],[2460,2080],[1260,357]]){
        if(!banks.some(o=>o.x0<=x&&o.x1>=x&&o.y0<=y&&o.y1>=y))return false;
        __mdState().teleport(x,y);
        const s=__mdState();
        if(TrailWorld.isWaterAt(s.px,s.py,8))return false;
      }
      __mdState().teleport(2740,1040);
      return true;
    }""")
    page.wait_for_timeout(800)  # let the map transition release movement input
    page.keyboard.down("ArrowUp")
    page.evaluate("()=>{for(let i=0;i<80;i++)__mdState().stepTrail(.032)}")
    page.keyboard.up("ArrowUp")
    assert page.evaluate("""()=>{const {px,py}=__mdState();
      return py<990 && py>955 && !TrailWorld.isWaterAt(px,py,8)
    }""")
    for i in range(12):
        page.locator(".trail-q-btn").nth(i).evaluate("button=>button.click()")
        assert page.evaluate("""i=>{
          const p=TrailWorld.getChestSpot(i), s=__mdState();
          return Math.hypot(s.px-p.doorX,s.py-p.doorY)<40;
        }""", i)

    # Test all chapter layouts independently of quest progression.
    page.evaluate("""() => {
      localStorage.setItem('st157_story_v1', JSON.stringify({prologue:true,diaryFound:true}));
      localStorage.setItem('st157_trail_v1', JSON.stringify({opened:Array.from({length:12},(_,i)=>i)}));
    }""")
    page.reload()
    walk()
    page.wait_for_function("__mdState().openedChapters.length===12")
    page.locator(".trail-ch-btn").first.evaluate("button => button.click()")
    for i in range(12):
        page.wait_for_selector(".st-scene[open]")
        assert page.inner_text(".st-page h2") == page.evaluate("i=>LOVE_DATA.months[i].subtitle",i)
        assert page.eval_on_selector(".st-scene","el=>el.scrollHeight<=el.clientHeight+1")
        page.tap(".st-skip")
        days={1:[9,11],2:[10,27],3:[1,3,5,6,*range(20,31)],4:[1,2,5,6,7,8,10,30]}
        if i in days:
            assert page.locator(".cal-cell.has-memory").evaluate_all("els=>els.map(e=>Number(e.dataset.day))")==days[i]
        if i < 11:
            page.tap("#btn-next-month")
    assert page.evaluate("""async () => {
      const memories = LOVE_DATA.months.flatMap(month=>month.memories);
      for(const entry of memories){
        const el=document.createElement(entry.type==='video'?'video':'img');
        const ready=new Promise((ok,fail)=>{el.onerror=()=>fail(Error(entry.src)); el.onload=el.onloadeddata=ok});
        el.src=entry.src;
        await ready;
        if(el.tagName==='VIDEO'){el.muted=true;await el.play();el.pause()}
      }
      return memories.length;
    }""") == 68
    page.tap("#btn-to-map")
    page.wait_for_function("__mdState().screen==='map'")
    if not page.is_visible("#btn-trail-finale"):
        page.tap("#btn-diary-toggle")
    page.tap("#btn-trail-finale")
    page.wait_for_function("document.querySelectorAll('.heart-card').length===67")
    page.tap("#btn-open-letter")
    assert "Таюш" in page.inner_text("#letter-title")
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1",0),partial(LocalHandler,directory=str(ROOT))) as server:
        Thread(target=server.serve_forever,daemon=True).start()
        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            run(browser, f"http://127.0.0.1:{server.server_port}/")
            browser.close()
        server.shutdown()
        print("PASS: opening, 12 chapters, 67 media and 1 note, finale and letter")
