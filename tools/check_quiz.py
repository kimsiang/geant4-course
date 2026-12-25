"""Regression checks for quiz persistence and progress in multiple browser tabs."""
import argparse
import asyncio
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread

from playwright.async_api import expect, async_playwright

from record_events import LocalFiles, MEDIA


async def check_score(page, answers):
    """Week 1 has six questions, with original option 1 correct for each."""
    right = sum(answer == 1 for answer in answers.values())
    await expect(page.locator(".score")).to_contain_text(
        f"Answered {len(answers)}/6 · correct {right}"
    )
    await expect(page.locator(".q-retry")).to_have_count(len(answers))
    for question, answer in answers.items():
        await expect(page.locator(f"#q-w01-{question}-{answer}")).to_have_attribute(
            "aria-pressed", "true"
        )
    assert await page.evaluate("G4C.load('quiz.w01')") == {str(i): a for i, a in answers.items()}
    assert await page.evaluate("G4C.load('quizsum.w01')") == [right, len(answers), 6]


async def check_tabs(context):
    # Install before the course's storage listener to simulate delayed delivery.
    await context.add_init_script("""window.addEventListener('storage', event => {
        if (window.hold) event.stopImmediatePropagation();
    })""")
    a, b = await context.new_page(), await context.new_page()
    await asyncio.gather(*(page.goto("/week01.html#s-quiz") for page in (a, b)))
    await b.locator("#q-w01-1-0").focus()
    await a.locator("#q-w01-0-1").click()
    await check_score(b, {0: 1})
    await expect(b.locator("#q-w01-1-0")).to_be_focused()
    await b.keyboard.press("Enter")
    await check_score(a, {0: 1, 1: 0})
    await a.reload()
    await check_score(a, {0: 1, 1: 0})
    await b.locator(".q-retry").first.click()
    await check_score(a, {1: 0})
    await b.locator("#quiz-reset-w01").click()
    await check_score(a, {})
    await b.locator(".q-undo").click()
    await check_score(a, {1: 0})
    await b.reload()
    await check_score(b, {1: 0})
    print("Two tabs, preserved focus, retry, reset, undo and reload passed")

    # Suppress storage notifications while the two tabs answer independently.
    for page in (a, b):
        await page.evaluate("window.hold = true")
    await asyncio.gather(a.locator("#q-w01-2-1").click(), b.locator("#q-w01-3-0").click())
    for page in (a, b):
        await page.reload()
        await check_score(page, {1: 0, 2: 1, 3: 0})
    await a.locator("#quiz-reset-w01").click()
    await check_score(b, {})
    await b.locator("#q-w01-4-1").click()
    await check_score(a, {4: 1})
    await expect(a.locator(".q-undo")).to_have_count(0)
    print("Concurrent answers and invalidation of stale Undo passed")

    # An old tab has missed both the reset and the new answer.
    await b.evaluate("window.hold = true")
    await a.locator("#quiz-reset-w01").click()
    await a.locator("#q-w01-0-1").click()
    await check_score(a, {0: 1})
    await expect(b.locator("#q-w01-4-1")).to_have_attribute("aria-pressed", "true")
    await b.locator(".q-retry").click()
    await check_score(b, {0: 1})
    await a.reload()
    await check_score(a, {0: 1})
    print("Stale tab cannot restore or erase answers after a reset")


async def check_legacy(context):
    page = await context.new_page()
    await page.goto("/index.html")
    await page.evaluate("localStorage.setItem('g4c.quiz.w01', JSON.stringify({0: 0, 1: 1}))")
    await page.goto("/week01.html#s-quiz")
    await check_score(page, {0: 0, 1: 1})
    await page.locator(".q-retry").first.click()
    await page.reload()
    await check_score(page, {1: 1})
    print("R8 answers and retry persisted")


async def check_blocked(context):
    await context.add_init_script("""Object.defineProperty(window, 'localStorage', {
        get() { throw new DOMException('Storage blocked', 'SecurityError'); }
    })""")
    page = await context.new_page()
    await page.goto("/week01.html#s-quiz")
    await expect(page.locator(".storage-notice")).to_be_visible()
    await page.locator("#q-w01-0-0").click()
    await check_score(page, {0: 0})
    await page.locator("#quiz-reset-w01").click()
    await check_score(page, {})
    await page.locator(".q-undo").click()
    await check_score(page, {0: 0})
    await page.locator(".q-retry").click()
    await check_score(page, {})
    print("Blocked browser storage retains in-page feedback and warns about persistence")


async def run(url, executable):
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=executable)
        for check in (check_tabs, check_legacy, check_blocked):
            context = await browser.new_context(base_url=url, reduced_motion="reduce", locale="en-US",
                                                viewport={"width": 390, "height": 844}, has_touch=True)
            errors = []
            context.on("weberror", lambda error: errors.append(str(error.error)))
            await check(context)
            assert not errors, errors
            await context.close()
        await browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium", help="Path to an installed Chromium executable")
    args = parser.parse_args()
    handler = partial(LocalFiles, directory=MEDIA.parent)
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            asyncio.run(run(f"http://127.0.0.1:{server.server_port}", args.chromium))
        finally:
            server.shutdown()
