// Every page loads and fits every screen size
const { test, expect, pages, jobs } = require("./setup");

const all = [...pages, `/careers/?job=${jobs[0].id}`];
const widths = [320, 360, 390, 430, 600, 700, 701, 768, 820, 850, 851, 940, 941, 1024, 1280, 1920];

for (const address of all) {
  test(`${address} loads and fits`, async ({ page }) => {
    const { height } = page.viewportSize();
    await page.setViewportSize({ width: widths[0], height }); // the narrowest first, as the security box picks its size once
    await page.goto(address);
    await expect(page.locator("h1:visible")).toHaveCount(1);
    await expect(page.locator("#year")).toHaveText("2026");

    const missing = await page.evaluate(() => [...document.images]
      .filter((image) => image.complete && !image.naturalWidth).map((image) => image.src));
    expect(missing, "pictures that don't load").toEqual([]);

    for (const width of widths) {
      await page.setViewportSize({ width, height });
      const problems = await page.evaluate(() => {
        const found = [];
        const room = document.documentElement.clientWidth;
        if (document.documentElement.scrollWidth > room) found.push("the page scrolls sideways");
        const rows = new Set([...document.querySelectorAll(".top-nav a")].map((link) => {
          const { top, bottom } = link.getBoundingClientRect();
          return Math.round((top + bottom) / 4);
        }));
        if (rows.size > 1) found.push("the menu wraps to a second line");
        return found;
      });
      expect(problems, `at ${width} pixels wide`).toEqual([]);
    }
  });
}

test("menu links stop with the heading in view", async ({ page }) => {
  await page.goto("/");
  for (const id of ["about", "services", "approach", "contact"]) {
    await page.locator(`.top-nav a[href="#${id}"]`).click();
    await expect(page.locator(`#${id} h2`).first()).toBeInViewport();
    const hidden = await page.evaluate((name) => {
      const header = document.querySelector(".site-header");
      const menu = getComputedStyle(header).position === "sticky" ? header.getBoundingClientRect().bottom : 0;
      return document.querySelector(`#${name} h2`).getBoundingClientRect().top < menu;
    }, id);
    expect(hidden, `${id} heading is behind the menu`).toBe(false);
  }
});

test("print leaves out the Ask a Question button", async ({ page }) => {
  await page.goto("/");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".ask-btn")).toBeHidden();
});
