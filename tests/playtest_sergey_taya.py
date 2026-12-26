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
    for _ in range(6):
        page.tap(".st-next")
    page.wait_for_function("__mdState().dialogueOpen()")
    page.wait_for_function("""document.querySelector("#rpg-dialogue").innerText.includes("Таюш")""")

    # Test all chapter layouts independently of quest progression.
    page.evaluate("""() => {
      localStorage.setItem('st157_story_v1', JSON.stringify({prologue:true,diaryFound:true}));
      localStorage.setItem('st157_trail_v1', JSON.stringify({opened:Array.from({length:12},(_,i)=>i)}));
    }""")
    page.reload()
    page.tap("#btn-start")
    page.wait_for_function("__mdState().openedChapters.length===12")
    page.locator(".trail-ch-btn").first.evaluate("button => button.click()")
    for i in range(12):
        page.wait_for_selector(".st-scene[open]")
        assert page.inner_text(".st-page h2") == page.evaluate("i=>LOVE_DATA.months[i].subtitle",i)
        assert page.eval_on_selector(".st-scene","el=>el.scrollHeight<=el.clientHeight+1")
        page.tap(".st-skip")
        if i < 11:
            page.tap("#btn-next-month")
    assert page.evaluate("""async () => {
      const memories = LOVE_DATA.months.flatMap(month=>month.memories);
      for(const entry of memories){
        const el=document.createElement(entry.type==='photo'?'img':'video');
        const ready=new Promise((ok,fail)=>{el.onerror=()=>fail(Error(entry.src)); el.onload=el.onloadeddata=ok});
        el.src=entry.src;
        await ready;
        if(el.tagName==='VIDEO'){el.muted=true;await el.play();el.pause()}
      }
      return memories.length;
    }""") == 35
    page.tap("#btn-to-map")
    page.wait_for_function("__mdState().screen==='map'")
    if not page.is_visible("#btn-trail-finale"):
        page.tap("#btn-diary-toggle")
    page.tap("#btn-trail-finale")
    page.wait_for_function("document.querySelectorAll('.heart-card').length===35")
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
        print("PASS: opening, 12 chapters, 35 memories, finale and letter")
