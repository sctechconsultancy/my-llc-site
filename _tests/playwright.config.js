// Runs every test on a copy of the site, in the browsers that visitors use
const { defineConfig, devices } = require("@playwright/test");

const port = 8123;
const once = ["site.spec.js", "speed.spec.js"]; // these don't need to run in every browser

module.exports = defineConfig({
  testDir: ".",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    contextOptions: { reducedMotion: "reduce" }, // no smooth scrolling, or a test can click while the page still moves
    screenshot: "only-on-failure",
    trace: "on-first-retry",
  },
  webServer: {
    command: `node server.js ${port}`,
    url: `http://127.0.0.1:${port}/`,
    reuseExistingServer: false,
  },
  projects: [
    { name: "chrome-computer", testIgnore: once, use: { ...devices["Desktop Chrome"] } },
    { name: "chrome-android", testIgnore: once, use: { ...devices["Pixel 7"] } },
    { name: "firefox-computer", testIgnore: [...once, "accessibility.spec.js"], use: { ...devices["Desktop Firefox"] } },
    { name: "safari-computer", testIgnore: [...once, "accessibility.spec.js"], use: { ...devices["Desktop Safari"] } },
    { name: "safari-iphone", testIgnore: [...once, "accessibility.spec.js"], use: { ...devices["iPhone 15"] } },
    { name: "safari-ipad", testIgnore: [...once, "accessibility.spec.js"], use: { ...devices["iPad (gen 7)"] } },
    { name: "files", testMatch: "site.spec.js" },
    // Speed is measured last, when nothing else is running
    { name: "speed", testMatch: "speed.spec.js", dependencies: ["chrome-computer", "chrome-android", "files"], use: { ...devices["Pixel 7"] } },
  ],
});
