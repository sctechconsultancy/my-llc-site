// Contact form
const { test, expect } = require("./setup");

const status = ".contact-form .form-status";

async function fill(page, extra = {}) {
  const fields = { name: "Test Person", email: "test@example.com", reason: "First line\nSecond line", ...extra };
  for (const [id, text] of Object.entries(fields)) await page.locator(`#${id}`).fill(text);
}
const send = (page) => page.locator(".contact-form button").click();

test("sends everything the visitor typed", async ({ page, outside }) => {
  await page.goto("/?service=cybersecurity#contact");
  await fill(page, { company: "Acme & Co", phone: "214.555.0100 ext. 12" });
  await send(page);
  await expect(page.locator(status)).toHaveText("Thank you. We received your message.");
  expect(outside.messages).toHaveLength(1);
  expect(outside.messages[0]).toMatchObject({
    name: "Test Person",
    email: "test@example.com",
    contact: "214.555.0100",
    reason: "Company: Acme & Co\nService: Cybersecurity & Risk Management\nPhone: +1 214.555.0100 ext. 12\n"
      + "Location: Dallas, Texas, US\n\nHow can we help?\nFirst line\nSecond line",
  });
  await expect(page.locator("#reason")).toHaveValue("");
});

test("doesn't send an incomplete form", async ({ page, outside }) => {
  await page.goto("/");
  await send(page);
  await fill(page, { name: "   " });
  await send(page);
  await fill(page, { email: "test@example" });
  await send(page);
  expect(outside.messages).toEqual([]);
});

test("a double click sends one message", async ({ page, outside }) => {
  await page.goto("/");
  await fill(page);
  await page.locator(".contact-form button").dblclick();
  await expect(page.locator(status)).toHaveText(/Thank you/);
  expect(outside.messages).toHaveLength(1);
});

test("keeps the message when sending fails, and can send it again", async ({ page, outside }) => {
  outside.message = "down";
  await page.goto("/");
  await fill(page);
  await send(page);
  await expect(page.locator(status)).toHaveText(/was not sent.*hr@sctechconsultancy\.com/);
  await expect(page.locator("#reason")).toHaveValue("First line\nSecond line");
  outside.message = { ok: true };
  await send(page);
  await expect(page.locator(status)).toHaveText(/Thank you/);
});

test("asks for the security check when it hasn't passed", async ({ page, outside }) => {
  await page.goto("/");
  await fill(page);
  await page.locator('[name="cf-turnstile-response"]').evaluate((field) => { field.value = ""; });
  await send(page);
  await expect(page.locator(status)).toHaveText(/security check/);
  expect(outside.messages).toEqual([]);
});

// The Sheet's Contact Number column gets the number without "+", because a Sheet can read it as a formula
test("sends the country code with the phone number", async ({ page, outside }) => {
  await page.goto("/");
  const country = page.locator(".contact-form").getByLabel("Country code");
  await expect(country.locator("option:checked")).toHaveText("USA 🇺🇸 +1");
  for (const [choose, typed, column, line] of [
    ["", "(214) 555-0100", "(214) 555-0100", "+1 (214) 555-0100"],
    ["", "+12145550100", "2145550100", "+1 2145550100"],
    ["IN", "98765 43210 x7", "98765 43210", "+91 98765 43210 x7"],
    ["", "+44 20 7946 0958", "20 7946 0958", "+44 20 7946 0958"],
  ]) {
    await fill(page, { phone: typed });
    if (choose) await country.selectOption(choose);
    await send(page);
    await expect(page.locator(status)).toHaveText(/Thank you/);
    expect(outside.messages.at(-1).contact, typed).toBe(column);
    expect(outside.messages.at(-1).reason, typed).toContain(`Phone: ${line}\nLocation: `);
    await expect(country, "USA again for the next message").toHaveValue("US");
  }
  // Without a phone number there is no line about it
  await fill(page);
  await send(page);
  await expect(page.locator(status)).toHaveText(/Thank you/);
  expect(outside.messages.at(-1).contact).toBe("");
  expect(outside.messages.at(-1).reason).not.toContain("Phone:");
});

test("Something else gets a box to describe the service", async ({ page, outside }) => {
  await page.goto("/");
  const box = page.locator(".contact-form").getByLabel("Which service do you need?");
  await expect(box).toBeHidden();
  for (const [typed, text] of [
    [" Website design\nand a new logo ", "Service: Something else\nLocation: Dallas, Texas, US\n\n"
      + "Which service do you need?\nWebsite design\nand a new logo\n\nHow can we help?\nFirst line\nSecond line"],
    ["  ", "Service: Something else\nLocation: Dallas, Texas, US\n\nHow can we help?\nFirst line\nSecond line"],
  ]) {
    await page.locator("#service").selectOption("Something else");
    await expect(box).toBeVisible();
    await expect(box).toBeFocused();
    await fill(page, { "other-service": typed });
    await send(page);
    await expect(page.locator(status)).toHaveText(/Thank you/);
    expect(outside.messages.at(-1).reason).toBe(text);
    await expect(box, "hidden again for the next message").toBeHidden();
    await expect(box).toHaveValue("");
  }
  // Someone who describes a service and then picks one from the list gets the one from the list
  await page.locator("#service").selectOption("Something else");
  await box.fill("Website design");
  await page.locator("#service").selectOption("Cybersecurity & Risk Management");
  await expect(box).toBeHidden();
  await fill(page);
  await send(page);
  await expect(page.locator(status)).toHaveText(/Thank you/);
  expect(outside.messages.at(-1).reason).toContain("Service: Cybersecurity & Risk Management\n");
  expect(outside.messages.at(-1).reason).not.toContain("Website design");
});

test("says so when a text reaches its limit", async ({ page }) => {
  await page.goto("/");
  await page.locator("#service").selectOption("Something else");
  for (const [id, limit, shown] of [["other-service", 200, "200"], ["reason", 1500, "1,500"]]) {
    const note = page.locator(`#${id} + .limit-note`);
    await page.locator(`#${id}`).fill("A".repeat(limit - 1));
    await expect(note).toHaveText("");
    await page.locator(`#${id}`).press("End");
    await page.locator(`#${id}`).pressSequentially("BC");
    await expect(page.locator(`#${id}`)).toHaveValue(/AB$/);
    await expect(note).toContainText(`up to ${shown} characters`);
  }
  // Sending clears both notes
  await fill(page);
  await send(page);
  await expect(page.locator(status)).toHaveText(/Thank you/);
  for (const note of await page.locator(".contact-form .limit-note").all()) await expect(note).toHaveText("");
});

test("the longest possible message still fits", async ({ page, outside }) => {
  await page.goto("/");
  await page.locator("#service").selectOption("Something else");
  await page.locator("#country").selectOption("AE");
  await fill(page, { "other-service": "S".repeat(200), company: "C".repeat(80), phone: "12345 67890 12345 x123456", reason: "R".repeat(1500) });
  await send(page);
  await expect(page.locator(status)).toHaveText(/Thank you/);
  // A location has at most 80 characters, and the Google script accepts 2,000 in all
  const { reason } = outside.messages[0];
  expect(reason.length - reason.match(/Location: (.*)/)[1].length + 80).toBeLessThanOrEqual(2000);
});

test("accepts usual phone numbers and refuses others", async ({ page }) => {
  await page.goto("/");
  const valid = (text) => page.locator("#phone").evaluate((field, value) => {
    field.value = value;
    field.dispatchEvent(new Event("change"));
    return field.checkValidity();
  }, text);
  for (const number of ["", "214 555 0100", "+1 (214) 555-0100", "214.555.0100 x12", "+91 98765 43210", "214\u2013555\u20130100"]) {
    expect(await valid(number), number).toBe(true);
  }
  // The number with +91 chose India, and other countries can have short numbers
  await expect(page.locator("#country")).toHaveValue("IN");
  expect(await valid("12345")).toBe(true);
  for (const number of ["1234", "call me", "98765 43210 x"]) expect(await valid(number), `India: ${number}`).toBe(false);
  await page.locator("#country").selectOption("US");
  for (const number of ["12345", "555 0100", "call me", "214 555 0100 x"]) expect(await valid(number), number).toBe(false);
});
