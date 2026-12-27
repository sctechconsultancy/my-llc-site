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
const asked = new URLSearchParams(location.search).get("service");
if (Object.hasOwn(services, asked)) form.querySelector("#service").value = services[asked];

// A field holding only spaces counts as empty
const textFields = form.querySelectorAll("#name, #email, #phone, #reason");
textFields.forEach((field) => {
  field.addEventListener("input", () => {
    const blank = field.value !== "" && field.value.trim() === "";
    field.setCustomValidity(blank ? "Please fill in this field." : "");
  });
});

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
  textFields.forEach((field) => { field.value = field.value.trim(); });
  if (!form.reportValidity()) return;

  // Turnstile adds this hidden field once the visitor passes the check
  const token = form.querySelector('[name="cf-turnstile-response"]');
  if (!token || !token.value) {
    status.textContent = `Please complete the security check, then press Send Message. If you don't see it, email ${contactEmail()}.`;
    return;
  }

  button.disabled = true;
  status.textContent = "Sending...";

  // Company, service and location go at the top of the message, so the Google script needs no change.
  // A formula in the Sheet copies the "Location: " line to its own column, so keep that wording
  const data = Object.fromEntries(new FormData(form));
  const company = form.querySelector("#company").value.trim();
  const service = form.querySelector("#service").value;
  const details = [
    company && `Company: ${company}`,
    service && `Service: ${service}`,
    `Location: ${await visitorLocation()}`,
  ].filter(Boolean);
  data.reason = `${details.join("\n")}\n\n${data.reason}`;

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
    status.textContent = "Thank you. We received your message.";
  } catch (error) {
    status.textContent = error.name === "AbortError"
      ? `Sorry, we could not confirm your message was sent. Please email ${contactEmail()}.`
      : `Sorry, your message was not sent. Please email ${contactEmail()}.`;
  }
  clearTimeout(timer);
  // A token works only once, so get a fresh one for any further attempt
  if (window.turnstile) window.turnstile.reset(".cf-turnstile");
  button.disabled = false;
});

// "Ask a Question" leads to the form, so hide it while the form is on screen
const askButton = document.querySelector(".ask-btn");
new IntersectionObserver(([entry]) => {
  askButton.hidden = entry.isIntersecting;
}).observe(form);
