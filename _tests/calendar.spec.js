// "On the Calendar" on the homepage
const { test, expect } = require("./setup");

const greeting = ".greeting";
const open = async (page, time) => {
  await page.clock.setFixedTime(new Date(time));
  await page.goto("/");
};

// The first day each greeting shows, and the last
for (const [first, last, title] of [
  ["2026-12-29", "2027-01-01", "Happy New Year!"],
  ["2027-01-15", "2027-01-18", "Martin Luther King Jr. Day"],
  ["2027-02-12", "2027-02-15", "Happy Presidents’ Day!"],
  ["2027-03-25", "2027-03-28", "Happy Easter!"],
  ["2027-05-28", "2027-05-31", "Memorial Day"],
  ["2027-06-16", "2027-06-19", "Happy Juneteenth!"],
  ["2027-07-01", "2027-07-04", "Happy Fourth of July!"],
  ["2027-09-03", "2027-09-06", "Happy Labor Day!"],
  ["2027-10-28", "2027-10-31", "Happy Halloween!"],
  ["2027-11-08", "2027-11-11", "Thank You, Veterans"],
  ["2027-11-22", "2027-11-25", "Happy Thanksgiving!"],
  ["2027-12-18", "2027-12-25", "Merry Christmas!"],
]) {
  test(title, async ({ page }) => {
    for (const day of [first, last]) {
      await open(page, `${day}T18:00:00Z`);
      await expect(page.locator(`${greeting} h3`)).toHaveText(title);
      await expect.poll(() => page.locator(`${greeting} img`).evaluate((image) => image.naturalWidth)).toBeGreaterThan(0);
    }
    const dayAfter = new Date(Date.parse(`${last}T18:00:00Z`) + 86400000);
    await open(page, dayAfter);
    await expect(page.locator(greeting)).toContainText("Today’s Date");
  });
}

test("an ordinary day shows the date and the time in US Central", async ({ page }) => {
  await open(page, "2026-07-21T18:05:00Z");
  await expect(page.locator(greeting)).toContainText("Tuesday, July 21, 2026");
  await expect(page.locator(".clock")).toContainText(/1:05\sPM CDT/);
});

test.describe("visitors far away", () => {
  test.use({ timezoneId: "Asia/Kolkata" });
  test("see the US Central date too", async ({ page }) => {
    await open(page, "2026-07-21T04:30:00Z"); // still July 20 in US Central
    await expect(page.locator(greeting)).toContainText("Monday, July 20, 2026");
  });
});
