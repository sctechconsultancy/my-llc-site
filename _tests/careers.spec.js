// Careers page: the job list, one job, and the questions before the email button
const { test, expect, jobs, passBasicQuestions, fillAnswers } = require("./setup");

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

// ---------- Google's job search ----------
const googleDetails = (page) => page.locator('script[type="application/ld+json"]');
const address = (page) => page.locator('link[rel="canonical"]').evaluateAll((links) => links.map((link) => link.href));

test("Google gets the details of an open job, and none on the list", async ({ page }) => {
  await page.goto("/careers/");
  await expect(page.locator(".job")).toHaveCount(jobs.length);
  await expect(googleDetails(page)).toHaveCount(0);
  expect(await address(page)).toEqual(["https://www.sctechconsultancy.com/careers/"]);

  await page.locator(".job-link").first().click();
  expect(JSON.parse(await googleDetails(page).textContent())).toEqual({
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: "Senior Test Developer",
    description: "<p>First line.</p><p>Second line.</p><p>What you’ll do:</p><ul><li>Build apps</li><li>Test apps</li></ul>"
      + "<p>What you’ll need:</p><ul><li>Testing</li><li>SQL</li></ul>",
    identifier: { "@type": "PropertyValue", name: "SC TECH CONSULTANCY LLC", value: "SC-102" },
    datePosted: "2026-12-28",
    validThrough: "2027-01-31T23:59",
    employmentType: ["CONTRACTOR"],
    hiringOrganization: {
      "@type": "Organization", name: "SC TECH CONSULTANCY LLC", sameAs: "https://www.sctechconsultancy.com/",
      logo: "https://www.sctechconsultancy.com/apple-touch-icon.png",
    },
    jobLocationType: "TELECOMMUTE",
    applicantLocationRequirements: { "@type": "Country", name: "USA" },
    baseSalary: {
      "@type": "MonetaryAmount", currency: "USD",
      value: { "@type": "QuantitativeValue", minValue: 60, maxValue: 75, unitText: "HOUR" },
    },
  });
  expect(await address(page)).toEqual([`https://www.sctechconsultancy.com${job}`]);

  await page.goBack();
  await expect(googleDetails(page)).toHaveCount(0);
  await page.goto("/careers/?job=GONE-1");
  await expect(page.locator(".careers-status")).toContainText("no longer open");
  await expect(googleDetails(page)).toHaveCount(0);
});

test("Google never gets details the page can't read for sure", async ({ page, outside }) => {
  const read = async (changes) => {
    outside.jobs = [{ ...jobs[1], ...changes }];
    await page.goto(`/careers/?job=${encodeURIComponent(outside.jobs[0].id)}`);
    await expect(page.locator("#job-details h1")).toBeVisible();
    return await googleDetails(page).count() ? JSON.parse(await googleDetails(page).textContent()) : null;
  };
  const dallas = { addressLocality: "Dallas", addressRegion: "TX", addressCountry: "US" };
  for (const [location, expected] of [
    ["Dallas, TX", dallas], ["Dallas, TX, USA", dallas], ["Dallas, Texas", dallas], ["dallas, tx, United States", { ...dallas, addressLocality: "dallas" }],
    ["Dallas", { addressLocality: "Dallas", addressCountry: "US" }], ["USA", { addressCountry: "US" }],
    ["Dallas, TX or Austin, TX", null], ["Dallas, TX / Remote", null], ["London, UK", null], ["", null],
  ]) {
    const { "@type": type, ...place } = (await read({ location }))?.jobLocation.address ?? {};
    expect(place, location).toEqual(expected ?? {});
  }
  const year = (min, max) => ({ minValue: min, maxValue: max, unitText: "YEAR" });
  for (const [pay, expected] of [
    ["$90,000 to $100,000 a year", year(90000, 100000)], ["$90,000 - $100,000 per year", year(90000, 100000)], ["$90-100k a year", year(90000, 100000)],
    ["$55.50 an hour", { value: 55.5, unitText: "HOUR" }],
    ["Up to $90,000 a year", null], ["$90,000", null], ["Depends on experience", null], ["$100,000 to $90,000 a year", null],
  ]) {
    const { "@type": type, ...amount } = (await read({ pay })).baseSalary?.value ?? {};
    expect(amount, pay).toEqual(expected ?? {});
  }
  expect((await read({ type: "Full-time or part-time" })).employmentType).toEqual(["FULL_TIME", "PART_TIME"]);
  expect((await read({ type: "Something new" })).employmentType).toBeUndefined();
  expect((await read({ closes: "soon" })).validThrough).toBeUndefined();
  expect((await read({ description: "R&D <b>team</b>" })).description).toBe("<p>R&amp;D &lt;b&gt;team&lt;/b&gt;</p>");
  for (const missing of [{ posted: "" }, { description: "" }, { id: "SC-TEST" }]) expect(await read(missing)).toBeNull();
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

test("tells applicants about the AI tool, here and in the privacy policy", async ({ page }) => {
  await page.goto("/careers/");
  await expect(page.locator(".careers-notes")).toContainText("We may also use an AI tool to help compare resumes with the job.");
  await expect(page.locator(".careers-notes")).toContainText("A person reviews the results and makes every hiring decision.");
  await page.goto("/privacy.html");
  await expect(page.locator("#main")).toContainText("Neither the points nor the AI tool turns anyone down.");
});

// ---------- Jobs with scored questions ----------
const scoredJob = jobs.find((item) => item.scored);
const saved = { ok: true, number: "SC-104-007" };
const next = (page) => page.locator(".job-answers button");
const emailLink = async (page) => new URL(await page.locator(emailButton).getAttribute("href"));

test("a job with scored questions saves the answers, then gives a number for the email", async ({ page, outside }) => {
  outside.message = saved;
  await passBasicQuestions(page, scoredJob);
  await expect(page.locator(".apply-result h2")).toBeFocused();
  await expect(page.locator(emailButton)).toHaveCount(0);
  await expect(page.locator(".job-answers label")).toHaveText(["Name", "Email", "Phone", ...scoredJob.scored.map(({ question }) => question)]);
  await fillAnswers(page);
  await next(page).dblclick();

  await expect(page.locator(".apply-result")).toContainText("Your application number is SC-104-007.");
  expect(outside.messages).toHaveLength(1);
  const { answers, token, ...rest } = outside.messages[0];
  expect(rest).toEqual({ job: "SC-104", name: "Test Person", email: "test@example.com", phone: "+1 (214) 555-0100", website: "" });
  expect(token).toMatch(/^pass-/);
  expect(JSON.parse(answers)).toEqual([
    { question: "How many years have you tested apps?", answer: "5 years or more" },
    { question: "What is your highest testing certification?", answer: "Expert & Lead" },
    { question: "When can you start?", answer: "Later" },
  ]);
  const link = await emailLink(page);
  expect(link.searchParams.get("subject")).toBe("Application: Scored Developer (SC-104-007)");
  expect(link.searchParams.get("body")).toContain("Application number: SC-104-007\r\nName: Test Person\r\nPhone: +1 (214) 555-0100\r\n");
  expect(link.searchParams.get("body")).not.toContain("5 years or more");
});

test("scored questions stay hidden after a No, and what was typed is kept", async ({ page, outside }) => {
  outside.message = saved;
  await passBasicQuestions(page, scoredJob);
  await fillAnswers(page);
  await answer(page, ["Yes", "No"]);
  await expect(page.locator(".apply-result")).toContainText("isn’t a match");
  await expect(page.locator(".job-answers")).toHaveCount(0);
  await answer(page, ["Yes", "Yes"]);
  await expect(page.locator("#apply-name")).toHaveValue("Test Person");
  await expect(page.locator("#apply-1")).toHaveValue("Expert & Lead");
  await expect(page.locator(".job-check > *")).toHaveCount(1); // the security check has loaded again
  await page.waitForTimeout(100);
  await next(page).click();
  await expect(page.locator(".apply-result")).toContainText("SC-104-007");

  // Going back and forth doesn't send the answers twice
  await answer(page, ["Yes", "Yes"]);
  await expect(page.locator(".apply-result")).toContainText("SC-104-007");
  expect(outside.messages).toHaveLength(1);
});

test("doesn't save answers until everything is filled in", async ({ page, outside }) => {
  await passBasicQuestions(page, scoredJob);
  await next(page).click();
  await fillAnswers(page, { name: "   " });
  await next(page).click();
  await fillAnswers(page, { email: "test@example" });
  await next(page).click();
  for (const phone of ["", "   ", "555", "call me", "214-555-01OO", "555-0100", "014-555-0100", "+1 555 0100", "+2145550100", "+999 1234567"]) {
    await fillAnswers(page, { phone });
    await next(page).click();
  }
  await fillAnswers(page);
  await page.locator("#apply-1").selectOption("");
  await next(page).click();
  expect(outside.messages).toEqual([]);
  await expect(page.locator(emailButton)).toHaveCount(0);
});

// Country, what is typed, and what is sent. Someone may also type the country code, or their phone fills it in
const PHONES = [
  ["", "2145550100", "+1 2145550100"],
  ["", " 214-555-0100 ", "+1 214-555-0100"],
  ["", "214.555.0100 x12", "+1 214.555.0100 x12"],
  ["", "+1 (214) 555-0100", "+1 (214) 555-0100"],
  ["", "+12145550100", "+1 2145550100"],
  ["", "1-214-555-0100", "+1 214-555-0100"],
  ["CA", "+1 416 555 0100", "+1 416 555 0100"],
  ["IN", "98765 43210", "+91 98765 43210"],
  ["", "+91 98765-43210", "+91 98765-43210"],
  ["", "+44 20 7946 0958", "+44 20 7946 0958"],
  ["", "0044 20 7946 0958", "+44 20 7946 0958"],
  ["FK", "27555", "+500 27555"],
  // The 0 that is only for calls inside the country, and the code typed without a "+"
  ["IN", "09876543210", "+91 9876543210"],
  ["IN", "919876543210", "+91 9876543210"],
  ["IN", "91 98765 43210", "+91 98765 43210"],
  ["IN", "91987 65432", "+91 91987 65432"], // a real number can start with 91 too
  ["GB", "07911 123456", "+44 7911 123456"],
  ["", "+44 (0)7911 123456", "+44 7911 123456"],
  ["GB", "44 07911 123456", "+44 7911 123456"],
  ["AE", "0501234567", "+971 501234567"],
  ["IT", "06 6982", "+39 06 6982"], // Italy keeps its 0
];
test("the country code goes before the phone number", async ({ page, outside }) => {
  await passBasicQuestions(page, scoredJob);
  const country = page.getByLabel("Country code");
  await expect(country.locator("option:checked")).toHaveText("USA 🇺🇸 +1");
  const names = await country.locator("option").allTextContents();
  expect(names).toContain("India 🇮🇳 +91");
  expect(names).toContain("United Kingdom 🇬🇧 +44");
  expect(names.length).toBeGreaterThan(200);
  expect(new Set(names).size, "no country twice").toBe(names.length);
  for (const name of names) expect(name).toMatch(/^[\p{L}][\p{L} ()’-]+ \p{RI}\p{RI} \+\d{1,3}$/u);
  // In the page and not only when it is sent, so people see what was chosen
  await page.locator("#apply-phone").fill("+44 20 7946 0958");
  await page.locator("#apply-name").focus();
  await expect(country).toHaveValue("GB");
  await expect(page.locator("#apply-phone")).toHaveValue("20 7946 0958");
  expect(outside.messages).toEqual([]);
});

test("every usual way to type a phone number is saved with its country code", async ({ page, outside }) => {
  outside.message = "down"; // the email then shows the number too
  for (const [country, typed, sent] of PHONES) {
    await passBasicQuestions(page, scoredJob);
    await fillAnswers(page);
    if (country) await page.getByLabel("Country code").selectOption(country);
    await page.locator("#apply-phone").fill(typed);
    await next(page).click();
    await expect(page.locator(".apply-result")).toContainText("couldn’t save your answers");
    expect(outside.messages.at(-1).phone, typed).toBe(sent);
    expect((await emailLink(page)).searchParams.get("body"), typed).toContain(`Phone: ${sent}\r\n`);
  }
});

for (const [name, reply] of [["Google doesn't answer", "down"], ["the Sheet refuses the answers", { ok: false, error: "answers" }]]) {
  test(`people can still apply when ${name}`, async ({ page, outside }) => {
    outside.message = reply;
    await passBasicQuestions(page, scoredJob);
    await fillAnswers(page);
    await next(page).click();
    await expect(page.locator(".apply-result")).toContainText("couldn’t save your answers");
    const link = await emailLink(page);
    expect(link.searchParams.get("subject")).toBe("Application: Scored Developer (SC-104)");
    expect(link.searchParams.get("body")).toContain("Name: Test Person\r\nPhone: +1 (214) 555-0100\r\n");
    expect(link.searchParams.get("body")).toContain("3. How many years have you tested apps? 5 years or more");
    expect(link.searchParams.get("body")).toContain("4. What is your highest testing certification? Expert & Lead");
    expect(link.href.length).toBeLessThan(2000);
  });
}

test("people can still apply when an ad blocker stops the security check", async ({ page, outside }) => {
  await page.route("**/turnstile/**", (route) => route.abort());
  await passBasicQuestions(page, scoredJob);
  await fillAnswers(page);
  await next(page).click();
  await expect(page.locator(".apply-result")).toContainText("couldn’t save your answers");
  await expect(page.locator(emailButton)).toBeVisible();
  expect(outside.messages).toEqual([]);
});

test("asks for the security check when it hasn't passed", async ({ page, outside }) => {
  await page.route("**/turnstile/**", (route) => route.fulfill({
    contentType: "text/javascript", body: "window.turnstile = { render() { return 'widget'; }, remove() {} };",
  }));
  await passBasicQuestions(page, scoredJob);
  await fillAnswers(page);
  await next(page).click();
  await expect(page.locator(".job-answers .form-status")).toHaveText(/complete the security check.*hr@sctechconsultancy\.com/);
  expect(outside.messages).toEqual([]);
});

test("says so when the job reached its limit meanwhile", async ({ page, outside }) => {
  outside.message = { ok: false, error: "closed" };
  await passBasicQuestions(page, scoredJob);
  await fillAnswers(page);
  await next(page).click();
  await expect(page.locator(".apply-result")).toContainText("This Job Has Closed");
  await expect(page.locator(emailButton)).toHaveCount(0);
});

test("a mistake in the Question Sets tab doesn't break the page", async ({ page, outside }) => {
  for (const scored of ["text", [null, 5, { question: "One answer?", answers: ["Yes"] }, { answers: ["A", "B"] }]]) {
    outside.jobs = [{ ...scoredJob, scored }];
    await passBasicQuestions(page, scoredJob);
    await expect(page.locator(emailButton)).toBeVisible();
  }
});
