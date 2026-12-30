// Homepage script: contact form

// The full-width widget needs 300px, so use the small one on very narrow phones
if (window.innerWidth < 360) {
  document.querySelector(".cf-turnstile").dataset.size = "compact";
}

const form = document.querySelector(".contact-form");
const status = form.querySelector(".form-status");
const button = form.querySelector("button");
const loadedAt = Date.now();

// Read the address from the page, so it is written in only one place
const contactEmail = () => document.querySelector(".contact-details a").textContent;

// Links on the service pages (/?service=...) choose that service in the form
const services = {
  "it-strategy": "IT Strategy & Digital Transformation",
  "cloud-migration": "Cloud Architecture & Migration",
  "automation": "Automation & Workflow Optimization",
  "cybersecurity": "Cybersecurity & Risk Management",
  "technical-advisory": "Technical Advisory & Implementation",
};
const service = form.querySelector("#service");
const asked = new URLSearchParams(location.search).get("service");
if (Object.hasOwn(services, asked)) service.value = services[asked];

// "Something else" gets a box to type the service, the same as on the rating page
const otherService = form.querySelector("#other-service");
const showOtherService = () => { otherService.hidden = service.value !== "Something else"; };
service.addEventListener("change", () => {
  showOtherService();
  if (!otherService.hidden) otherService.focus();
});
window.addEventListener("pageshow", showOtherService); // a browser can fill in the last choice again after a reload

const phoneNumber = addCountryCodes(form.querySelector("#phone"), "country"); // in phone.js

// Tidy a field when the visitor leaves it, so a field holding only spaces counts as empty
const textFields = form.querySelectorAll("#name, #email, #reason");
function tidy(field) {
  const text = field.value.trim();
  if (text !== field.value) field.value = text;
}
textFields.forEach((field) => field.addEventListener("change", () => tidy(field)));

// Say so when the message reaches its limit, because the browser cuts the rest without a word
const message = form.querySelector("#reason");
const limitNote = form.querySelector(".limit-note");
message.addEventListener("input", () => {
  limitNote.textContent = message.value.length < message.maxLength ? ""
    : `This form can send up to ${message.maxLength.toLocaleString("en-US")} characters. Please check that the end of your message wasn’t cut off.`;
});

function showStatus(text, isError = false) {
  status.textContent = text;
  status.classList.toggle("error", isError);
}

// The rating Worker estimates the location (city, state, country) from the connection.
// A message is never held back for this: after 3 seconds it goes without a location
const locationApi = "https://rating-api.hr-c49.workers.dev/location";
async function visitorLocation() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const response = await fetch(locationApi, { signal: controller.signal });
    const result = await response.json();
    return String(result.location || "Unknown").slice(0, 80);
  } catch {
    return "Unknown";
  } finally {
    clearTimeout(timer);
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  textFields.forEach(tidy);
  phoneNumber.tidy();
  if (!form.reportValidity()) return;

  // Turnstile adds this hidden field once the visitor passes the check
  const token = form.querySelector('[name="cf-turnstile-response"]');
  if (!token || !token.value) {
    showStatus(`Please complete the security check, then press Send Message. If you don’t see it, email ${contactEmail()}.`, true);
    return;
  }

  button.disabled = true;
  showStatus("Sending...");

  // Company, service, full phone number and location go at the top of the message, so the Google script needs no change.
  // The Contact Number column gets the number without its country code and extension, because a Sheet can read
  // "+1 (214) 555-0100" as a formula and show an error.
  // A formula in the Sheet copies the "Location: " line to its own column, so keep that wording
  const data = Object.fromEntries(new FormData(form));
  const fullNumber = phoneNumber.full();
  [data.contact] = data.contact.split(/[ ,]*(?:ext\.?|x|#) */i);
  const company = form.querySelector("#company").value.trim();
  const serviceName = (!otherService.hidden && otherService.value.trim()) || service.value;
  const details = [
    company && `Company: ${company}`,
    serviceName && `Service: ${serviceName}`,
    fullNumber && `Phone: ${fullNumber}`,
    `Location: ${await visitorLocation()}`,
  ].filter(Boolean);
  // The Google script accepts up to 2,000 characters in all, so the message box stops at 1,700
  data.reason = `${details.join("\n")}\n\nHow can we help?\n${data.reason}`;

  // Stop waiting if the server does not answer
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(form.action, {
      method: "POST",
      signal: controller.signal,
      body: new URLSearchParams({
        ...data,
        elapsed: String(Date.now() - loadedAt),
      }),
    });
    const result = await response.json();
    if (!result.ok) throw new Error("Not saved");
    form.reset();
    showOtherService();
    limitNote.textContent = "";
    showStatus("Thank you. We received your message.");
  } catch (error) {
    showStatus(error.name === "AbortError"
      ? `Sorry, we could not confirm your message was sent. Please email ${contactEmail()}.`
      : `Sorry, your message was not sent. Please email ${contactEmail()}.`, true);
  }
  clearTimeout(timer);
  // A token works only once, so get a fresh one for any further attempt
  if (window.turnstile) window.turnstile.reset(".cf-turnstile");
  button.disabled = false;
});
