// Run with Playwright available on NODE_PATH against tests/preview.py.
const assert = require("node:assert/strict");
const { chromium, webkit } = require("playwright");
const url = process.argv[2] || "http://127.0.0.1:8124/";
const mobile = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

async function chromiumSensors() {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext(mobile);
    await context.grantPermissions(["accelerometer", "gyroscope"], { origin: new URL(url).origin });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    const orient = gamma => cdp.send("DeviceOrientation.setDeviceOrientationOverride", { alpha: 0, beta: 42, gamma });
    await page.goto(url);
    await page.getByRole("button", { name: "Enable tilt" }).click();
    await orient(2);
    await page.getByRole("button", { name: "Turn tilt off" }).waitFor();
    await orient(-18);
    await page.waitForFunction(() => parseFloat(document.querySelector("#home .near").style.getPropertyValue("--x")) > 7);
    assert(await page.locator("#home .base").evaluate(el => parseFloat(el.style.getPropertyValue("--x")) < 0));
    await page.goto(new URL("o2/", url).href);
    await orient(0);
    await page.locator(".project-hero button[aria-pressed=true]").waitFor();
    await orient(19);
    await page.waitForFunction(() => new DOMMatrix(getComputedStyle(document.querySelector(".project-photo img")).transform).m41 > 10);
    await page.locator(".project-hero .tilt-control").click();
    await page.locator(".project-hero button[aria-label='Enable tilt']").waitFor();
    assert.equal(await page.evaluate(() => sessionStorage.getItem("truebloom-tilt")), "off");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.locator(".project-hero .tilt-control").waitFor({ state: "hidden" });
    console.log("Chromium orientation sensor emulation OK");
  } finally { await browser.close(); }
}

async function webkitPermission() {
  const browser = await webkit.launch();
  try {
    const page = await browser.newPage(mobile);
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "maxTouchPoints", { configurable: true, value: 5 });
      Object.defineProperty(window.DeviceOrientationEvent, "requestPermission", {
        configurable: true, value: () => Promise.resolve(window.testGrant ? "granted" : "denied")
      });
    });
    const sample = (beta, gamma) => page.evaluate(([beta, gamma]) => {
      const e = new Event("deviceorientation");
      Object.assign(e, { beta, gamma, alpha: 0 });
      window.dispatchEvent(e);
    }, [beta, gamma]);
    await page.goto(url);
    const button = page.locator("#home .tilt-control");
    await button.click();
    assert.match(await button.textContent(), /blocked/);
    await sample(0, 20);
    assert.equal(await button.getAttribute("aria-pressed"), "false");
    await page.evaluate(() => { window.testGrant = true; });
    await button.click();
    await sample(35, 0);
    await sample(35, -20);
    await page.waitForFunction(() => {
      const style = document.querySelector("#home .near").style;
      return Math.hypot(parseFloat(style.getPropertyValue("--x")), parseFloat(style.getPropertyValue("--y"))) > 5;
    });
    await page.evaluate(() => window.dispatchEvent(new Event("orientationchange")));
    await sample(44, 23);
    await page.waitForFunction(() => {
      const style = document.querySelector("#home .near").style;
      return Math.hypot(parseFloat(style.getPropertyValue("--x")), parseFloat(style.getPropertyValue("--y"))) < .1;
    });
    await button.click();
    await sample(0, -22);
    assert.equal(await button.getAttribute("aria-pressed"), "false");
    console.log("WebKit permission, recentering and opt-out OK (simulated sensor)");
  } finally { await browser.close(); }
}

(async () => { await chromiumSensors(); await webkitPermission(); })()
  .catch(error => { console.error(error); process.exitCode = 1; });
