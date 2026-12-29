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

  // Asked for every job. People can apply only if they answer Yes to every question.
  // Employers may ask about the right to work and visa sponsorship. Don't ask for citizenship or a green card
  const STANDARD_QUESTIONS = [
    "Are you legally authorized to work in the United States?",
    "Can you work in the United States, now and in the future, without visa sponsorship from an employer (for example, H-1B)?",
  ];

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
  let shown; // the part of the address after "?" that the page is showing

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
  const FIELDS = ["id", "title", "description", "location", "type", "setting", "pay", "posted", "closes", "duties", "skills", "questions"];
  const cleanJob = (job) => Object.fromEntries(FIELDS.map((name) => [name, String(job[name] ?? "").trim()]));

  // The standard questions, then the job's own from the Sheet. A number typed at the start is dropped,
  // but not a decimal, as in "2.5 years of experience?"
  const questionsFor = (job) => [...STANDARD_QUESTIONS, ...lines(job.questions.replace(/^\s*\d+[.)](?!\d)\s*/gm, ""))];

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
    const link = (list) => {
      const body = `Hello,\r\n\r\nI would like to apply for ${job.title} (${job.id}). My resume is attached.\r\n\r\n`
        + `Name:\r\nPhone:\r\n\r\nMy answers:\r\n${list.join("\r\n")}\r\n`;
      return `mailto:${hrEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    };
    const full = link(questionsFor(job).map((text, i) => `${i + 1}. ${text} Yes`));
    // Some email apps don't open links longer than about 2,000 characters, so leave the questions out of a long one
    return full.length <= 1900 ? full : link(["I answered Yes to every question for this job."]);
  }

  function howToApply(job) {
    const subject = `Application: ${job.title} (${job.id})`;
    return [
      make("h2", "", "How to Apply"),
      make("p", "", "Thank you. Press the button to open an email to our HR team. Attach your resume before you send it."),
      makeLink("primary-btn", applyLink(subject, job), "Apply by Email"),
      make("p", "", "If the button doesn’t open your email, write to ", makeLink("", `mailto:${hrEmail}`, hrEmail),
        " with your answers and this subject: ", make("strong", "", subject)),
      make("p", "form-note", "Our ", makeLink("", "/privacy.html#applicants", "Privacy Policy"), " explains how we handle your application."),
    ];
  }

  function notAMatch() {
    const text = make("p", "", "Based on your answers, this job isn’t a match right now. If you chose an answer by mistake, you can change it above.");
    if (jobs.length > 1) text.append(" You can also see our ", makeLink("job-back-text", "/careers/", "other open jobs"), ".");
    return [make("h2", "", "Thank You for Your Interest"), text];
  }

  // The questions come first. The email button is added only when every answer is Yes.
  // Answers stay in the visitor's browser until they send the email
  function applySection(job) {
    const questions = questionsFor(job);
    const result = make("div", "apply-result");
    result.hidden = true;

    const form = make("form", "job-questions",
      make("h2", "", "Before You Apply"),
      make("p", "", "Please answer these questions first."),
      ...questions.map((text, i) => make("fieldset", "", make("legend", "", text),
        ...["Yes", "No"].map((value) => {
          const input = make("input");
          Object.assign(input, { type: "radio", name: `q${i}`, value, required: true });
          return make("label", "", input, value);
        }))),
      make("button", "primary-btn", "Continue"));

    form.addEventListener("change", () => { result.hidden = true; });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const answers = [...new FormData(form).values()];
      const allYes = answers.length === questions.length && answers.every((answer) => answer === "Yes");
      result.replaceChildren(...(allYes ? howToApply(job) : notAMatch()));
      result.hidden = false;
      const heading = result.querySelector("h2");
      heading.tabIndex = -1;
      heading.focus();
    });

    return make("section", "job-apply", form, result);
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

    details.append(applySection(job));

    list.hidden = true;
    details.hidden = false;
    document.title = `${job.title} | ${listTitle}`;
    canonical.href = new URL(jobUrl(job), listUrl).href;
  }

  // ---------- Show what the address asks for ----------
  function show() {
    main.classList.remove("loading");
    shown = location.search;
    const id = new URLSearchParams(shown).get("job");
    if (!id) return showList();
    const job = jobs.find((item) => item.id.toLowerCase() === id.trim().toLowerCase());
    if (job) return showJob(job);
    showList(jobs.length ? TEXT.others : `${TEXT.closed} ${TEXT.none}`);
  }

  // Move between the list and a job without loading the page again
  main.addEventListener("click", (event) => {
    const link = event.target.closest(".job-link, .job-back, .job-back-text");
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
      main.classList.remove("loading");
      status.replaceChildren(TEXT.error, makeLink("", `mailto:${hrEmail}`, hrEmail), ".");
      return;
    } finally {
      clearTimeout(timer);
    }
    show();
    // The browser's Back and Forward buttons. "Skip to content" also ends up here, and must not clear the answers
    window.addEventListener("popstate", () => {
      if (location.search !== shown) show();
    });
  }

  load();
})();
