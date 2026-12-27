// Careers page: shows the open jobs from the job Sheet, and the details of one job at /careers/?job=ID
(() => {
  // Change the wording here.
  const TEXT = {
    loading: "Loading open jobs…",
    none: "We have no open positions right now. Please check back soon.",
    closed: "This job is no longer open.",
    others: "This job is no longer open. Here are our other open jobs.",
    error: "We can’t show our openings right now. Please try again later or email ",
  };

  const main = document.getElementById("main");
  const list = document.getElementById("job-list");
  const details = document.getElementById("job-details");
  const intro = list.querySelector(".careers-intro");
  const status = list.querySelector(".careers-status");
  const canonical = document.querySelector('link[rel="canonical"]');

  // Read the address from the footer, so it is written in only one place
  const hrEmail = document.querySelector(".site-footer a[href^='mailto:']").textContent;
  const listUrl = canonical.href;
  const listTitle = document.title;

  let jobs = [];

  // ---------- Build page elements ----------
  // Text from the Sheet is always added as plain text, so it can't add code to the page
  function make(tag, className, ...content) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    element.append(...content);
    return element;
  }

  function makeLink(className, href, text) {
    const link = make("a", className, text);
    link.href = href;
    return link;
  }

  // One item per line. A dash or bullet typed at the start is dropped, because the page adds its own
  const lines = (text) => text.split(/\r?\n/).map((line) => line.replace(/^\s*[-•*]\s+/, "").trim()).filter(Boolean);

  const jobUrl = (job) => `/careers/?job=${encodeURIComponent(job.id)}`;

  // The Sheet is filled in by hand, so an empty cell or a plain number must not break the page
  const FIELDS = ["id", "title", "description", "location", "type", "setting", "pay", "posted", "closes", "duties", "skills"];
  const cleanJob = (job) => Object.fromEntries(FIELDS.map((name) => [name, String(job[name] ?? "").trim()]));

  // "2027-01-31" becomes "January 31, 2027". Anything that isn't a date is left out
  function longDate(text) {
    const [year, month, day] = text.slice(0, 10).split("-").map(Number);
    const date = new Date(year, month - 1, day);
    return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  }

  // "Remote (USA)" already says the job is remote, so don't say it twice
  function summary(job) {
    const repeated = job.location.toLowerCase().includes(job.setting.toLowerCase());
    return [job.location, job.type, repeated ? "" : job.setting].filter(Boolean).join(" · ");
  }

  // ---------- List of jobs ----------
  function showList(message) {
    list.querySelector(".jobs").replaceChildren(...jobs.map((job) => {
      const link = makeLink("job-link", jobUrl(job), "View job");
      link.setAttribute("aria-label", `View job: ${job.title}`);
      const text = make("div", "",
        make("h2", "", job.title),
        make("p", "", summary(job)));
      if (job.pay) text.append(make("p", "job-pay", job.pay));
      return make("li", "job", text, link);
    }));

    intro.hidden = jobs.length === 0;
    status.replaceChildren(message || (jobs.length ? "" : TEXT.none));
    details.hidden = true;
    list.hidden = false;
    document.title = listTitle;
    canonical.href = listUrl;
  }

  // ---------- One job ----------
  function applyLink(subject, job) {
    const body = `Hello,\r\n\r\nI would like to apply for ${job.title} (${job.id}). My resume is attached.\r\n\r\nName:\r\nPhone:\r\n`;
    return `mailto:${hrEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  function showJob(job) {
    const facts = make("dl", "job-facts");
    [
      ["Location", job.location],
      ["Type of Work", job.type],
      ["Work Setting", job.setting],
      ["Pay Range", job.pay],
      ["Posted", longDate(job.posted)],
      ["Apply By", longDate(job.closes)],
      ["Job ID", job.id],
    ].forEach(([name, value]) => {
      if (value) facts.append(make("div", "", make("dt", "", name), make("dd", "", value)));
    });

    const heading = make("h1", "", job.title);
    heading.tabIndex = -1;
    details.replaceChildren(
      makeLink("job-back", "/careers/", "Back to all jobs"),
      heading,
      facts,
      make("h2", "", "About the Job"),
      ...lines(job.description).map((line) => make("p", "", line)));

    [["What You’ll Do", job.duties], ["What You’ll Need", job.skills]].forEach(([title, text]) => {
      const items = lines(text);
      if (items.length) details.append(make("h2", "", title), make("ul", "", ...items.map((item) => make("li", "", item))));
    });

    const subject = `Application: ${job.title} (${job.id})`;
    details.append(make("section", "job-apply",
      make("h2", "", "How to Apply"),
      make("p", "", "Press the button to open an email to our HR team. Attach your resume before you send it."),
      makeLink("primary-btn", applyLink(subject, job), "Apply by Email"),
      make("p", "", "If the button doesn’t open your email, write to ", makeLink("", `mailto:${hrEmail}`, hrEmail),
        " with this subject: ", make("strong", "", subject)),
      make("p", "form-note", "Our ", makeLink("", "/privacy.html#applicants", "Privacy Policy"), " explains how we handle your application.")));

    list.hidden = true;
    details.hidden = false;
    document.title = `${job.title} | ${listTitle}`;
    canonical.href = new URL(jobUrl(job), listUrl).href;
  }

  // ---------- Show what the address asks for ----------
  function show() {
    const id = new URLSearchParams(location.search).get("job");
    if (!id) return showList();
    const job = jobs.find((item) => item.id.toLowerCase() === id.trim().toLowerCase());
    if (job) return showJob(job);
    showList(jobs.length ? TEXT.others : `${TEXT.closed} ${TEXT.none}`);
  }

  // Move between the list and a job without loading the page again
  main.addEventListener("click", (event) => {
    const link = event.target.closest(".job-link, .job-back");
    if (!link || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    history.pushState(null, "", link.getAttribute("href"));
    show();
    window.scrollTo({ top: 0, behavior: "instant" });
    main.querySelector("section:not([hidden]) > h1, article:not([hidden]) > h1").focus({ preventScroll: true });
  });

  async function load() {
    const api = main.dataset.api;
    if (!api) return show();

    // Stop waiting if Google does not answer
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    status.textContent = TEXT.loading;
    try {
      const response = await fetch(api, { signal: controller.signal });
      const result = await response.json();
      if (!result.ok) throw new Error("The Sheet could not be read");
      jobs = result.jobs.map(cleanJob).filter((job) => job.id && job.title);
    } catch {
      status.replaceChildren(TEXT.error, makeLink("", `mailto:${hrEmail}`, hrEmail), ".");
      return;
    } finally {
      clearTimeout(timer);
    }
    show();
    window.addEventListener("popstate", show);
  }

  load();
})();
