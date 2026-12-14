// Run against a local preview with Playwright available on NODE_PATH.
const assert = require("node:assert/strict");
const { chromium, webkit } = require("playwright");

const url = process.argv[2] || "http://127.0.0.1:8124/";
async function check(browserType, viewport) {
  const browser = await browserType.launch();
  try {
    const page = await browser.newPage({ viewport });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("response", response => {
      if (response.status() >= 400 && new URL(response.url()).origin === new URL(url).origin) {
        errors.push(response.status() + " " + response.url());
      }
    });
    await page.goto(url);
    const home = page.getByRole("heading", { name: "TrueBloom", exact: true });
    assert(await home.isVisible());
    assert(await page.locator("header").isHidden());

    await page.getByRole("link", { name: "Explore projects" }).click();
    const projects = page.getByRole("dialog", { name: "Our projects" });
    await projects.waitFor();
    for (const href of await projects.locator("li a").evaluateAll(links => links.map(link => link.href))) {
      assert.equal((await page.request.get(href)).status(), 200, href);
    }
    await projects.getByRole("link", { name: /Work Remotely/ }).click();
    assert.equal(new URL(page.url()).pathname, "/work-remotely/");
    await page.goBack();
    await projects.waitFor();
    await page.keyboard.press("Escape");
    await projects.waitFor({ state: "hidden" });
    await page.getByRole("link", { name: "Featured apps" }).click();
    await page.locator("#world-radio.on:not([inert])").waitFor();
    await page.getByRole("link", { name: "Discover World Radio" }).click();
    assert.equal(new URL(page.url()).pathname, "/world-radio/");

    await page.goto(url + "#world-radio");
    const previousPosition = await page.evaluate(() => {
      scrollTo(0, .71 * (document.documentElement.scrollHeight - innerHeight));
      return scrollY;
    });
    await page.locator("header").getByRole("link", { name: "Contact" }).click();
    await page.keyboard.press("Escape");
    await page.waitForURL("**/#world-radio");
    await page.waitForFunction(y => Math.abs(scrollY - y) < 2, previousPosition);

    await page.goto(url + "#studio");
    await page.locator("#studio.on:not([inert])").waitFor();
    await page.getByRole("link", { name: "Get in touch" }).click();
    const contact = page.getByRole("dialog", { name: "Say hello." });
    assert.equal(await contact.locator(".email").getAttribute("href"), "mailto:hello@truebloom.ltd");
    await contact.getByRole("button", { name: "Close contact details" }).click();
    await page.waitForURL("**/#studio");
    await page.getByRole("link", { name: "TrueBloom home" }).click();
    await page.locator("#home.on:not([inert])").waitFor();

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.evaluate(() => scrollTo(0, .45 * (document.documentElement.scrollHeight - innerHeight)));
    await page.locator("#rakoon.on:not([inert])").waitFor();
    assert.equal(await page.locator(".scene.on").count(), 1);
    assert(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth));
    assert.deepEqual(errors, []);
    console.log(browserType.name(), viewport.width, "OK");
  } finally {
    await browser.close();
  }
}

(async () => {
  await check(chromium, { width: 1440, height: 900 });
  await check(webkit, { width: 390, height: 844 });
})().catch(error => { console.error(error); process.exitCode = 1; });
