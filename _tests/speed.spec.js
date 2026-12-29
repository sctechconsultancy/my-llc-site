// Speed: pages stay light, show their main content quickly on a slow phone, and don't jump while loading
const { test, expect, pages, jobs } = require("./setup");

// One at a time, so the pages don't slow each other down
test.describe.configure({ mode: "default" });

const MAX_KB = 450; // everything a page downloads, before compression
const MAX_SECONDS = 2.5; // Google's limit for a "good" page
const MAX_JUMP = 0.1; // Google's limit for a "good" page

for (const address of [...pages, `/careers/?job=${jobs[0].id}`]) {
  test(`${address} is fast`, async ({ page }) => {
    const chrome = await page.context().newCDPSession(page);
    await chrome.send("Network.enable");
    // A slow 4G phone, the same as Google's Lighthouse uses
    await chrome.send("Network.emulateNetworkConditions", {
      offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8,
    });
    await chrome.send("Emulation.setCPUThrottlingRate", { rate: 4 });

    let bytes = 0;
    page.on("response", async (response) => {
      if (response.url().includes("127.0.0.1")) bytes += (await response.body().catch(() => "")).length;
    });
    await page.addInitScript(() => {
      window.speed = { main: 0, jump: 0 };
      new PerformanceObserver((list) => list.getEntries().forEach((entry) => { window.speed.main = entry.startTime; }))
        .observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver((list) => list.getEntries().forEach((entry) => { window.speed.jump += entry.value; }))
        .observe({ type: "layout-shift", buffered: true });
    });

    await page.goto(address);
    await page.waitForLoadState("networkidle");
    const { main, jump } = await page.evaluate(() => window.speed);
    test.info().annotations.push({ type: "speed", description: `${Math.round(bytes / 1024)} KB, ${(main / 1000).toFixed(2)} s, jump ${jump.toFixed(3)}` });

    expect(bytes / 1024, "size in KB").toBeLessThan(MAX_KB);
    expect(main / 1000, "seconds until the main content shows").toBeLessThan(MAX_SECONDS);
    expect(jump, "how much the page jumps").toBeLessThan(MAX_JUMP);
  });
}
