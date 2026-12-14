// Start python3 tests/preview.py, then run with Playwright available on NODE_PATH.
const assert = require("node:assert/strict");
const { chromium, webkit } = require("playwright");

const url = process.argv[2] || "http://127.0.0.1:8124/";
async function verify(engine, viewport) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({ viewport });
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("response", r => { if (r.status() >= 400) errors.push(r.status() + " " + r.url()); });
    await page.goto(url);
    const projects = await page.locator(".project-list a").evaluateAll(links => links.map(a => a.href));
    for (const project of projects) {
      await page.goto(project);
      assert.equal(await page.locator(".project-hero img").count(), 1);
      const photo = page.locator(".project-photo img");
      await photo.evaluate(img => img.decode());
      assert.equal(await photo.evaluate(img => img.naturalWidth), 2240);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), project);
      const bottom = await page.locator(".project-nav").evaluate(nav => nav.getBoundingClientRect().bottom);
      assert(bottom <= (await page.locator(".project-copy").boundingBox()).y, project);
      await page.evaluate(() => scrollTo(0, document.querySelector(".project-photo").clientHeight * .5));
      await page.waitForFunction(() => {
        const s = getComputedStyle(document.querySelector(".project-photo img"));
        return new DOMMatrix(s.transform).m42 > 20 && parseFloat(s.filter.slice(5)) > 4;
      });
      assert.equal(await page.locator(".project-copy").evaluate(el => getComputedStyle(el).filter), "none");
      const broken = await page.evaluate(async () => {
        const failures = [];
        const docs = new Map([[location.origin + location.pathname, document]]);
        for (const a of document.querySelectorAll("a[href]")) {
          const u = new URL(a.href);
          if (u.origin !== location.origin) continue;
          const path = u.origin + u.pathname;
          if (!docs.has(path)) {
            const response = await fetch(path);
            if (!response.ok) { failures.push(u.href); continue; }
            docs.set(path, new DOMParser().parseFromString(await response.text(), "text/html"));
          }
          if (u.hash && !docs.get(path).getElementById(decodeURIComponent(u.hash.slice(1)))) failures.push(u.href);
        }
        return failures;
      });
      assert.deepEqual(broken, [], project);
    }
    await page.goto(new URL("o2/", url).href);
    const phases = page.locator("#training-phases");
    assert.deepEqual(await phases.locator("h3").allTextContents(), ["Breathe", "Hold", "Recover"]);
    assert.equal(await phases.locator("button, input, canvas").count(), 0);
    assert.equal(await page.locator('.project-hero a[href="#training-phases"]').count(), 0);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.evaluate(() => scrollTo(0, 100));
    assert.equal(await page.locator(".project-photo img").evaluate(el => getComputedStyle(el).filter), "none");
    assert.deepEqual(errors, []);
    console.log(engine.name(), viewport.width, projects.length, "project pages OK");
  } finally { await browser.close(); }
}

(async () => {
  await verify(chromium, { width: 1440, height: 900 });
  await verify(webkit, { width: 390, height: 844 });
})().catch(err => { console.error(err); process.exitCode = 1; });
