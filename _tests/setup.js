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

module.exports = { test, expect, pages, jobs, site };
