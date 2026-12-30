// Shared by every test. Google and Cloudflare are replaced by stand-ins, so the tests never send
// a real message or rating, and never depend on the internet
const { test: base, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");

const site = path.join(__dirname, "..");

// Every page of the site, found by itself, so a new page is tested without changing anything here
const pages = fs.readdirSync(site, { recursive: true })
  .map((file) => file.split(path.sep).join("/"))
  .filter((file) => file.endsWith(".html") && !/(^|\/)[_.]|node_modules/.test(file))
  .map((file) => `/${file.replace(/(^|\/)index\.html$/, "$1")}`)
  .sort();

const jobs = [
  {
    id: "SC-102", title: "Senior Test Developer", description: "First line.\nSecond line.",
    location: "Remote (USA)", type: "Contract", setting: "Remote", pay: "$60 to $75 an hour",
    posted: "2026-12-28", closes: "2027-01-31", duties: "- Build apps\n• Test apps", skills: "Testing\nSQL",
    questions: "1. Do you have testing experience?\n2.5 years or more of SQL?",
  },
  {
    id: "SC-103", title: "Cloud Engineer", description: "Description.", location: "Dallas, TX", type: "Full-time",
    setting: "Hybrid", pay: "", posted: "2026-12-28", closes: "", duties: "", skills: "", questions: "",
  },
  {
    id: "SC-104", title: "Scored Developer", description: "Description.", location: "Remote (USA)", type: "Contract",
    setting: "Remote", pay: "", posted: "2026-12-28", closes: "", duties: "", skills: "", questions: "",
    scored: [
      { question: "How many years have you tested apps?", answers: ["Less than 1 year", "1 to 2 years", "5 years or more"] },
      { question: "What is your highest testing certification?", answers: ["None", "Basic", "Expert & Lead"] },
      { question: "When can you start?", answers: ["Within 30 days", "Later"] },
    ],
  },
];

// Stands in for Cloudflare's security box. It passes at once
const securityBox = `(() => {
  const box = (width, height) => {
    const element = document.createElement("div");
    Object.assign(element.style, { width, height, background: "#ddd" });
    return element;
  };
  let used = 0;
  window.turnstile = {
    render(element, options) {
      element.replaceChildren(box(options.size === "compact" ? "150px" : "300px", "65px"));
      window.passSecurityCheck = () => options.callback("pass-" + ++used);
      setTimeout(window.passSecurityCheck, 20);
      return "widget";
    },
    reset() {
      const field = document.querySelector('[name="cf-turnstile-response"]');
      if (field) field.value = "pass-" + ++used;
      else setTimeout(window.passSecurityCheck, 20);
    },
    remove() {},
  };
  document.querySelectorAll(".cf-turnstile").forEach((element) => {
    const small = element.dataset.size === "compact";
    const field = document.createElement("input");
    field.type = "hidden";
    field.name = "cf-turnstile-response";
    field.value = "pass-" + ++used;
    element.replaceChildren(box(small ? "150px" : "100%", small ? "140px" : "65px"), field);
  });
})()`;

// "outside" lets a test change how the stand-ins answer, and see what the site sent
const test = base.extend({
  outside: async ({}, use) => use({ jobs, messages: [], ratings: [], message: { ok: true }, rating: { ok: true } }),

  page: async ({ page, outside }, use) => {
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));

    // An ordinary day, so a holiday can't change a result. The calendar has its own tests
    await page.clock.setFixedTime(new Date("2026-07-21T18:00:00Z"));

    const headers = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*" };
    const answer = (route, reply) => (reply === "down" ? route.abort() : route.fulfill({ headers, json: reply }));

    await page.route((url) => url.hostname !== "127.0.0.1", async (route) => {
      const request = route.request();
      const url = request.url();
      if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
      if (url.includes("/turnstile/")) return route.fulfill({ contentType: "text/javascript", body: securityBox });
      if (url.includes("cloudflareinsights")) return route.fulfill({ contentType: "text/javascript", body: "" });
      if (url.endsWith("/location")) return answer(route, { ok: true, location: "Dallas, Texas, US" });
      if (url.includes("rating-api")) {
        outside.ratings.push(request.postDataJSON());
        return answer(route, outside.rating);
      }
      if (url.includes("script.google.com") && request.method() === "POST") {
        outside.messages.push(Object.fromEntries(new URLSearchParams(request.postData())));
        return answer(route, outside.message);
      }
      if (url.includes("script.google.com")) {
        return answer(route, outside.jobs === "down" ? "down" : { ok: true, jobs: outside.jobs });
      }
      return route.abort();
    });

    await use(page);
    expect(errors, "script errors on the page").toEqual([]);
  },
});

// Opens a job without questions of its own, and answers Yes to the two standard ones
async function passBasicQuestions(page, job) {
  await page.goto(`/careers/?job=${job.id}`);
  for (const i of [0, 1]) await page.locator(`input[name=q${i}][value=Yes]`).check();
  await page.locator(".job-questions button").click();
  if (job.scored?.length) await page.waitForTimeout(100); // the stand-in for the security check passes in 20 ms
}

// Fills in the name, email and the last answer of each scored question
async function fillAnswers(page, { name = "Test Person", email = "test@example.com", phone = "(214) 555-0100" } = {}) {
  await page.locator("#apply-name").fill(name);
  await page.locator("#apply-email").fill(email);
  await page.locator("#apply-phone").fill(phone);
  for (const list of await page.locator(".job-answers select:not(#apply-country)").all()) {
    await list.selectOption({ index: (await list.locator("option").count()) - 1 });
  }
}

module.exports = { test, expect, pages, jobs, site, passBasicQuestions, fillAnswers };
