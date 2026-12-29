// Careers page: the job list, one job, and the questions before the email button
const { test, expect, jobs } = require("./setup");

const job = `/careers/?job=${jobs[0].id}`;
const emailButton = ".apply-result a[href*='subject']";

async function answer(page, answers) {
  for (const [i, value] of answers.entries()) await page.locator(`input[name=q${i}][value=${value}]`).check();
  await page.getByRole("button", { name: "Continue" }).click();
}

test("shows the jobs, opens one and goes back", async ({ page }) => {
  await page.goto("/careers/");
  await expect(page.locator(".job h2")).toHaveText(jobs.map(({ title }) => title));
  await page.locator(".job-link").first().click();
  await expect(page.locator("#job-details h1")).toHaveText(jobs[0].title);
  await expect(page).toHaveURL(job);
  await page.goBack();
  await expect(page.locator(".job")).toHaveCount(jobs.length);
  await expect(page.locator("#job-details")).toBeHidden();
});

test("asks the standard questions and the job's own, word for word", async ({ page }) => {
  await page.goto(job);
  await expect(page.locator("legend")).toHaveText([
    /legally authorized to work in the United States\?$/,
    /without visa sponsorship/,
    "Do you have testing experience?",
    "2.5 years or more of SQL?",
  ]);
});

test("the email button appears only when every answer is Yes", async ({ page }) => {
  await page.goto(job);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator(".apply-result")).toBeHidden();

  for (let no = 0; no < 4; no++) {
    await answer(page, [0, 1, 2, 3].map((i) => (i === no ? "No" : "Yes")));
    await expect(page.locator(".apply-result")).toContainText("isn’t a match");
    await expect(page.locator(emailButton)).toHaveCount(0);
  }

  await answer(page, ["Yes", "Yes", "Yes", "Yes"]);
  const link = new URL(await page.locator(emailButton).getAttribute("href"));
  expect(link.pathname).toBe("hr@sctechconsultancy.com");
  expect(link.searchParams.get("subject")).toBe(`Application: ${jobs[0].title} (${jobs[0].id})`);
  expect(link.searchParams.get("body")).toContain("4. 2.5 years or more of SQL? Yes");

  await page.locator("input[name=q0][value=No]").check();
  await expect(page.locator(".apply-result")).toBeHidden();
});

test("Skip to content keeps the answers", async ({ page }) => {
  await page.goto(job);
  await answer(page, ["Yes", "Yes", "Yes", "Yes"]);
  await page.locator(".skip-link").evaluate((link) => link.click());
  await expect(page).toHaveURL(/#main$/);
  await expect(page.locator("input:checked")).toHaveCount(4);
  await expect(page.locator(emailButton)).toBeVisible();
});

test("text from the Sheet can't add code to the page", async ({ page, outside }) => {
  outside.jobs = [{ ...jobs[0], title: "<img src=x onerror=alert(1)>", description: "<script>alert(1)</script>" }];
  await page.goto(job);
  await expect(page.locator("#job-details h1")).toHaveText("<img src=x onerror=alert(1)>");
  await expect(page.locator("#job-details img, #job-details script")).toHaveCount(0);
});

for (const [name, reply, text] of [
  ["no open jobs", [], "We have no open positions right now. Please check back soon."],
  ["Google doesn't answer", "down", /can’t show our openings.*hr@sctechconsultancy\.com/],
]) {
  test(name, async ({ page, outside }) => {
    outside.jobs = reply;
    await page.goto("/careers/");
    await expect(page.locator(".careers-status")).toHaveText(text);
    await expect(page.locator(".careers-notes")).toBeVisible();
  });
}

test("an old job link says the job is closed", async ({ page }) => {
  await page.goto("/careers/?job=OLD-1");
  await expect(page.locator(".careers-status")).toHaveText(/no longer open/);
  await expect(page.locator(".job")).toHaveCount(jobs.length);
});
