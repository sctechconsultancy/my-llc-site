// Rating page
const { test, expect } = require("./setup");

const services = ["", "IT Strategy & Digital Transformation", "Cloud Architecture & Migration",
  "Automation & Workflow Optimization", "Cybersecurity & Risk Management", "Technical Advisory & Implementation"];

const press = (page, name) => page.locator("#rating").getByRole("button", { name, exact: true }).click();

test("sends the answers and the client code", async ({ page, outside }) => {
  await page.goto("/rate.html?c=K7Q4MX&s=cloud");
  await expect(page.locator("#rate-who")).toContainText("made for your company");
  await press(page, "5 out of 5");
  await press(page, "👍 Yes");
  await expect(page.locator("#rating select")).toHaveValue("Cloud Architecture & Migration");
  await press(page, "Next");
  await page.locator("#rating textarea").fill("Great work");
  await press(page, "Send");
  await press(page, "Yes");
  await expect(page.locator("#rating")).toContainText("Thank you! Your feedback helps us improve.");
  expect(outside.ratings).toEqual([{
    rating: 5, recommend: true, service: "Cloud Architecture & Migration", comment: "Great work",
    share: true, client: "K7Q4MX", token: "pass-1", visit: expect.stringMatching(/^[0-9a-f-]{36}$/),
  }]);
});

test("a failed rating can be sent again", async ({ page, outside }) => {
  outside.rating = { ok: false, error: "server_error" };
  await page.goto("/rate.html");
  await press(page, "3 out of 5");
  await press(page, "👎 No");
  await press(page, "Next");
  await press(page, "Skip");
  await expect(page.locator("#rating")).toContainText("Sorry, that didn’t save.");
  outside.rating = { ok: true };
  await press(page, "Try again");
  await expect(page.locator("#rating")).toContainText("Thank you!");
  expect(outside.ratings).toHaveLength(2);
  expect(outside.ratings[1]).toMatchObject({ rating: 3, recommend: false, service: "", comment: "", share: null });
  expect(outside.ratings[1].visit, "the Worker can tell it is the same rating").toBe(outside.ratings[0].visit);
});

test("a second rating on the same day gets a clear message", async ({ page, outside }) => {
  outside.rating = { ok: false, error: "already_rated" };
  await page.goto("/rate.html");
  await press(page, "4 out of 5");
  await press(page, "👍 Yes");
  await press(page, "Next");
  await press(page, "Skip");
  await expect(page.locator("#rating")).toContainText("You’ve already rated us today.");
});

test("a client's office that reached the daily limit gets a clear message", async ({ page, outside }) => {
  outside.rating = { ok: false, error: "client_limit" };
  await page.goto("/rate.html?c=K7Q4MX");
  await press(page, "4 out of 5");
  await press(page, "👍 Yes");
  await press(page, "Next");
  await press(page, "Skip");
  await expect(page.locator("#rating")).toContainText("today’s limit of ratings from your office");
});

// People change their minds. This walks through the questions in random ways, with Back and edits, and
// checks that nothing they chose is lost and that exactly those answers are sent.
// The walks are the same on every run, so a failure can always be repeated
for (let walk = 1; walk <= 15; walk++) {
  test(`random visit ${walk}`, async ({ page, outside }) => {
    let seed = walk * 7919;
    const random = (below) => {
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) % below;
    };
    const pick = (list) => list[random(list.length)];

    const start = pick([["", ""], ["?s=security", "Cybersecurity & Risk Management"], ["?s=nonsense", ""]]);
    await page.goto(`/rate.html${start[0]}`);
    const chosen = { rating: null, recommend: null, service: start[1], comment: "", share: null };
    const before = { recommend: "rating", service: "recommend", comment: "service", share: "comment" };
    const path = [];
    let step = "rating";

    for (let i = 0; i < 40 && step !== "sent"; i++) {
      path.push(step);
      await test.step(`${step} (after ${path.join(" > ")})`, async () => {
        const box = page.locator("#rating");
        if (step === "service") {
          const known = services.includes(chosen.service);
          await expect(box.locator("select")).toHaveValue(known ? chosen.service : "other");
          if (!known) await expect(box.locator("input")).toHaveValue(chosen.service);
          if (random(2)) {
            const choice = pick([...services, "other"]);
            await box.locator("select").selectOption(choice);
            chosen.service = choice;
            if (choice === "other") {
              chosen.service = pick(["Data work", "Training & support"]);
              await box.locator("input").fill(chosen.service);
            }
          }
        }
        if (step === "comment") {
          await expect(box.locator("textarea")).toHaveValue(chosen.comment);
          if (random(2)) {
            chosen.comment = pick(["Great work", "Two\nlines", "Thanks 🎉", ""]);
            await box.locator("textarea").fill(chosen.comment);
          }
        }

        if (step !== "rating" && random(10) < 3) {
          await press(page, "Back");
          step = before[step];
        } else if (step === "rating") {
          chosen.rating = 1 + random(5);
          await press(page, `${chosen.rating} out of 5`);
          step = "recommend";
        } else if (step === "recommend") {
          chosen.recommend = !random(2);
          await press(page, chosen.recommend ? "👍 Yes" : "👎 No");
          step = "service";
        } else if (step === "service") {
          await press(page, "Next");
          step = "comment";
        } else if (step === "comment") {
          const skip = random(4) === 0;
          if (skip) chosen.comment = "";
          await press(page, skip ? "Skip" : "Send");
          step = chosen.comment ? "share" : "sent";
        } else {
          chosen.share = !random(2);
          await press(page, chosen.share ? "Yes" : "No");
          step = "sent";
        }
      });
    }

    if (step !== "sent") return;
    await expect(page.locator("#rating")).toContainText("Thank you! Your feedback helps us improve.");
    expect(outside.ratings).toHaveLength(1);
    expect(outside.ratings[0]).toMatchObject(chosen);
  });
}
