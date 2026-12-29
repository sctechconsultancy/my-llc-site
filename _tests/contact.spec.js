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
    reason: "Company: Acme & Co\nService: Cybersecurity & Risk Management\nExtension: 12\n"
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
  for (const number of ["12345", "call me", "214 555 0100 x"]) expect(await valid(number), number).toBe(false);
});
