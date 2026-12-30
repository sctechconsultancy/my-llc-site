// Every page works for people with disabilities, as far as an automatic scan can tell
const { AxeBuilder } = require("@axe-core/playwright");
const { test, expect, pages, jobs, passBasicQuestions, fillAnswers } = require("./setup");

const scan = async (page) => {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`)).toEqual([]);
};

for (const address of [...pages, `/careers/?job=${jobs[0].id}`]) {
  test(`${address} is accessible`, async ({ page }) => {
    await page.goto(address);
    await expect(page.locator("h1:visible")).toHaveCount(1);
    await scan(page);
  });
}

test("a holiday greeting is accessible", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-25T18:00:00Z"));
  await page.goto("/");
  await scan(page);
});

test("the box to describe another service is accessible", async ({ page }) => {
  await page.goto("/");
  await page.locator("#service").selectOption("Something else");
  await scan(page);
});

test("the email button for a job is accessible", async ({ page }) => {
  await page.goto(`/careers/?job=${jobs[0].id}`);
  for (let i = 0; i < 4; i++) await page.locator(`input[name=q${i}][value=Yes]`).check();
  await page.getByRole("button", { name: "Continue" }).click();
  await scan(page);
});

test("the scored questions for a job are accessible", async ({ page, outside }) => {
  outside.message = { ok: true, number: "SC-104-001" };
  await passBasicQuestions(page, jobs.find((job) => job.scored));
  await scan(page);
  await fillAnswers(page);
  await page.locator(".job-answers button").click();
  await expect(page.locator(".apply-result")).toContainText("SC-104-001");
  await scan(page);
});

test("buttons keep an outline in Windows high contrast mode", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto("/");
  for (const button of [".hero .primary-btn", ".contact-form button", ".nav-btn"]) {
    await expect(page.locator(button), button).not.toHaveCSS("border-top-width", "0px");
  }
});
