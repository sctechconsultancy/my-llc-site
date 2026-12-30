// Checks the real website, which the other tests can't do because they use stand-ins for Google and Cloudflare.
// It only reads. It never sends a message, a rating or an application.
// .github/workflows/live-check.yml runs it every morning
const fs = require("fs");
const path = require("path");

const SITE = process.env.SITE || "https://www.sctechconsultancy.com";
const files = path.join(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(files, file), "utf8");
const problems = [];

// Tries three times, so a short hiccup doesn't send an email
async function get(url, options = {}) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(30000), ...options });
      if (response.status < 500 || attempt === 3) return response;
    } catch (error) {
      if (attempt === 3) throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, Number(process.env.WAIT ?? 10000)));
  }
}

async function check(name, test) {
  try {
    const problem = await test();
    if (problem) problems.push(`${name}: ${problem}`);
    console.log(problem ? `✘ ${name}: ${problem}` : `✔ ${name}`);
  } catch (error) {
    problems.push(`${name}: ${error.cause?.code || error.message}`);
    console.log(`✘ ${name}: ${error.cause?.code || error.message}`);
  }
}

(async () => {
  const pages = [...read("sitemap.xml").matchAll(/<loc>https:\/\/www\.sctechconsultancy\.com(.*?)<\/loc>/g)].map(([, address]) => address);
  for (const address of [...pages, "/rate.html"]) {
    await check(`Page ${address}`, async () => {
      const response = await get(SITE + address);
      if (response.status !== 200) return `answered ${response.status}`;
      if (!(await response.text()).includes("SC TECH CONSULTANCY LLC")) return "opened, but without the company name";
    });
  }

  await check("The address without www", async () => {
    const response = await get(process.env.BARE || "http://sctechconsultancy.com/");
    if (!response.url.startsWith(SITE)) return `leads to ${response.url}`;
  });

  // The Careers page: the Google script behind the job Sheet
  const jobsUrl = process.env.JOBS || read("careers/index.html").match(/data-api="([^"]+)"/)[1];
  await check("Job list from the Google Sheet", async () => {
    const { ok, jobs } = await (await get(jobsUrl)).json();
    if (!ok || !Array.isArray(jobs)) return "the script answered, but not with a job list";
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Chicago" });
    const bad = jobs.filter((job) => !job.id || !job.title || (job.closes && String(job.closes).slice(0, 10) < today));
    if (bad.length) return `check these jobs in the Sheet: ${bad.map((job) => job.id || job.title || "no ID").join(", ")}`;
  });

  // The contact form: opening the script's link must reach the script. It has no page of its own, so Google says "doGet"
  const formUrl = process.env.FORM || read("index.html").match(/class="contact-form" action="([^"]+)"/)[1];
  await check("Contact form script", async () => {
    if (!(await (await get(formUrl)).text()).includes("doGet")) return "Google no longer finds the script, so messages may be lost";
  });

  const ratingUrl = process.env.RATING || read("rate.html").match(/data-api="([^"]+)"/)[1];
  await check("Rating service", async () => {
    const response = await get(`${ratingUrl}/location`, { headers: { Origin: "https://www.sctechconsultancy.com" } });
    if (!(await response.json()).ok) return `answered ${response.status}`;
  });

  // Many sites turn away robots, so only a page that is really gone counts.
  // These sites tell robots "not found" even when the page opens for people, so open those links by hand now and then
  const NOT_FOR_ROBOTS = ["www.ftc.gov"];
  const outside = new Set(pages.flatMap((address) => [...read(address.endsWith("/") ? `${address}index.html` : address)
    .matchAll(/<a [^>]*href="(https:\/\/[^"]+)"/g)].map(([, link]) => link)));
  for (const link of process.env.SITE ? [] : outside) {
    if (NOT_FOR_ROBOTS.includes(new URL(link).hostname)) {
      console.log(`– Link to ${link}: open it by hand, this site turns away automatic checks`);
      continue;
    }
    await check(`Link to ${link}`, async () => {
      const status = await get(link).then((response) => response.status, () => 0);
      if (status === 404 || status === 410) return "that page is gone";
    });
  }

  if (problems.length) {
    console.log(`\n${problems.length} to fix:\n- ${problems.join("\n- ")}`);
    process.exitCode = 1;
  } else console.log("\nEverything works.");
})();
