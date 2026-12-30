// Careers page: shows the open jobs from the job Sheet, and the details of one job at /careers/?job=ID
(() => {
  // Change the wording here.
  const TEXT = {
    loading: "Loading open jobs…",
    none: "We have no open positions right now. Please check back soon.",
    closed: "This job is no longer open.",
    others: "This job is no longer open. Here are our other open jobs.",
    error: "We can’t show our openings right now. Please try again later or email ",
    saving: "Saving…",
    security: "Please complete the security check, then press Save and Continue. If you don’t see it, email ",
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

  // Read the address from the footer, so it is written in only one place
  const hrEmail = document.querySelector(".site-footer a[href^='mailto:']").textContent;
  const listUrl = document.querySelector('meta[property="og:url"]').content;
  const listTitle = document.title;

  let jobs = [];
  let shown; // the part of the address after "?" that the page is showing

  const TURNSTILE = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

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
  const cleanJob = (job) => ({
    ...Object.fromEntries(FIELDS.map((name) => [name, String(job[name] ?? "").trim()])),
    scored: cleanScored(job.scored),
  });

  // Questions with a list of answers, from the "Question Sets" tab. The Sheet never sends the points,
  // so visitors can't see them here
  const cleanScored = (list) => (Array.isArray(list) ? list : [])
    .map((item) => ({
      question: String(item?.question ?? "").trim(),
      answers: (Array.isArray(item?.answers) ? item.answers : []).map((answer) => String(answer).trim()).filter(Boolean),
    }))
    .filter(({ question, answers }) => question && answers.length > 1);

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

  // ---------- For search engines ----------
  // Every job has its own address, so Google can list it. Google asks for this tag to be added
  // here only, and not in the HTML too, when the script decides the address
  const canonical = document.createElement("link");
  canonical.rel = "canonical";
  function setAddress(url) {
    canonical.href = url;
    if (!canonical.isConnected) document.head.append(canonical);
  }

  const STATES = new Map(("AL Alabama|AK Alaska|AZ Arizona|AR Arkansas|CA California|CO Colorado|CT Connecticut|DE Delaware"
    + "|DC District of Columbia|FL Florida|GA Georgia|HI Hawaii|ID Idaho|IL Illinois|IN Indiana|IA Iowa|KS Kansas|KY Kentucky"
    + "|LA Louisiana|ME Maine|MD Maryland|MA Massachusetts|MI Michigan|MN Minnesota|MS Mississippi|MO Missouri|MT Montana"
    + "|NE Nebraska|NV Nevada|NH New Hampshire|NJ New Jersey|NM New Mexico|NY New York|NC North Carolina|ND North Dakota"
    + "|OH Ohio|OK Oklahoma|OR Oregon|PA Pennsylvania|PR Puerto Rico|RI Rhode Island|SC South Carolina|SD South Dakota"
    + "|TN Tennessee|TX Texas|UT Utah|VT Vermont|VA Virginia|WA Washington|WV West Virginia|WI Wisconsin|WY Wyoming")
    .split("|").flatMap((line) => [line.slice(0, 2), line.slice(3)].map((name) => [name.toLowerCase(), line.slice(0, 2)])));

  const REMOTE = /^(fully |100% )?remote( \(.*\))?$/i;
  const DATE = /^\d{4}-\d{2}-\d{2}/;

  // "Dallas, TX, USA" or "Dallas, Texas". Every job is in the United States, because everyone is asked if they can work there.
  // Returns nothing for text it can't read, such as two places in one cell
  function workplace(job) {
    if (REMOTE.test(job.setting || job.location)) {
      return { jobLocationType: "TELECOMMUTE", applicantLocationRequirements: { "@type": "Country", name: "USA" } };
    }
    if (!job.location || /[/;&()]|\b(or|and|remote|hybrid)\b/i.test(job.location)) return null;
    const parts = job.location.split(",").map((part) => part.trim()).filter(Boolean);
    if (/^(usa?|u\.s\.(a\.)?|united states( of america)?)$/i.test(parts.at(-1))) parts.pop();
    const [city, state] = parts;
    const code = state && STATES.get(state.toLowerCase());
    if (parts.length > 2 || (state && !code)) return null;
    return {
      jobLocation: {
        "@type": "Place",
        address: {
          "@type": "PostalAddress",
          ...(city && { addressLocality: city }),
          ...(code && { addressRegion: code }),
          addressCountry: "US",
        },
      },
    };
  }

  const EMPLOYMENT = [
    ["FULL_TIME", /full[- ]?time/i], ["PART_TIME", /part[- ]?time/i], ["CONTRACTOR", /contract/i], ["TEMPORARY", /\btemp/i],
    ["INTERN", /\bintern(ship)?\b/i], ["PER_DIEM", /per diem/i], ["VOLUNTEER", /volunteer/i],
  ];

  // "$90,000 to $100,000 a year" or "$50 an hour". Anything else, such as "Up to $90,000", is left out so Google can't misread it
  function salary(pay) {
    const found = pay.match(/^\$ ?([\d,.]+)(k?)(?: ?(?:to|-|–|—) ?\$? ?([\d,.]+)(k?))? ?(?:an?|per|\/) ?(hour|hr|day|week|month|year|yr)$/i);
    if (!found) return null;
    const [, low, lowK, high, highK, unit] = found;
    const amount = (text, thousands) => Number(text.replaceAll(",", "")) * (thousands ? 1000 : 1);
    const min = amount(low, lowK || (highK && Number(low.replaceAll(",", "")) < 1000));
    const max = high ? amount(high, highK) : min;
    if (!(min > 0) || !(max >= min)) return null;
    const unitText = { hr: "HOUR", yr: "YEAR" }[unit.toLowerCase()] || unit.toUpperCase();
    return {
      "@type": "MonetaryAmount",
      currency: "USD",
      value: { "@type": "QuantitativeValue", ...(max > min ? { minValue: min, maxValue: max } : { value: min }), unitText },
    };
  }

  // The details Google's job search asks for. Returns nothing if one that Google needs is missing, or for a test job
  function searchDetails(job) {
    const place = workplace(job);
    if (!place || !DATE.test(job.posted) || !job.description || /test/i.test(job.id)) return null;
    const safe = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
    const bullets = (title, text) => (lines(text).length
      ? `<p>${title}:</p><ul>${lines(text).map((line) => `<li>${safe(line)}</li>`).join("")}</ul>` : "");
    const employment = EMPLOYMENT.filter(([, words]) => words.test(job.type)).map(([name]) => name);
    const pay = salary(job.pay);
    return {
      "@context": "https://schema.org",
      "@type": "JobPosting",
      title: job.title,
      description: lines(job.description).map((line) => `<p>${safe(line)}</p>`).join("")
        + bullets("What you’ll do", job.duties) + bullets("What you’ll need", job.skills),
      identifier: { "@type": "PropertyValue", name: "SC TECH CONSULTANCY LLC", value: job.id },
      datePosted: job.posted.slice(0, 10),
      ...(DATE.test(job.closes) && { validThrough: `${job.closes.slice(0, 10)}T23:59` }),
      ...(employment.length && { employmentType: employment }),
      hiringOrganization: {
        "@type": "Organization",
        name: "SC TECH CONSULTANCY LLC",
        sameAs: new URL("/", listUrl).href,
        logo: new URL("/apple-touch-icon.png", listUrl).href,
      },
      ...place,
      ...(pay && { baseSalary: pay }),
    };
  }

  // Only the page of one open job may have these details, so the list and closed jobs have none
  const searchData = document.createElement("script");
  searchData.type = "application/ld+json";
  function setSearchDetails(content) {
    searchData.remove();
    if (!content) return;
    searchData.textContent = JSON.stringify(content);
    document.head.append(searchData);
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
    setAddress(listUrl);
    setSearchDetails(null);
  }

  // ---------- One job ----------
  // "saved" is what the applicant typed, for jobs that have scored questions. It has a number once the Sheet has saved it
  function applyLink(subject, job, { number, name = "", phone = "", answers = [] }) {
    const link = (list) => {
      const body = `Hello,\r\n\r\nI would like to apply for ${job.title} (${job.id}). My resume is attached.\r\n\r\n`
        + `${number ? `Application number: ${number}\r\n` : ""}Name: ${name}\r\nPhone: ${phone}\r\n\r\nMy answers:\r\n${list.join("\r\n")}\r\n`;
      return `mailto:${hrEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    };
    const unsaved = number ? [] : answers.map(({ question, answer }) => `${question} ${answer}`);
    const full = link([...questionsFor(job).map((text) => `${text} Yes`), ...unsaved].map((line, i) => `${i + 1}. ${line}`));
    // Some email apps don't open links longer than about 2,000 characters, so leave the Yes or No questions out of a long one
    return full.length <= 1900 ? full : link(["I answered Yes to every question for this job.", ...unsaved]);
  }

  function howToApply(job, saved = {}) {
    const { number, answers } = saved;
    const subject = `Application: ${job.title} (${number || job.id})`;
    const steps = "Press the button to open an email to our HR team. Attach your resume before you send it.";
    const intro = number
      ? [
        make("p", "", "Thank you. Your application number is ", make("strong", "", number), "."),
        make("p", "", `${steps} We can review your application only after we get your resume.`),
      ]
      : [make("p", "", answers
        ? `Sorry, we couldn’t save your answers, so we’ve put them in the email instead. ${steps}`
        : `Thank you. ${steps}`)];
    return [
      make("h2", "", number ? "Last Step: Email Your Resume" : "How to Apply"),
      ...intro,
      makeLink("primary-btn", applyLink(subject, job, saved), "Apply by Email"),
      make("p", "", "If the button doesn’t open your email, write to ", makeLink("", `mailto:${hrEmail}`, hrEmail),
        number ? " with this subject: " : " with your answers and this subject: ", make("strong", "", subject)),
      make("p", "form-note", "Our ", makeLink("", "/privacy.html#applicants", "Privacy Policy"), " explains how we handle your application."),
    ];
  }

  function seeOtherJobs(text) {
    if (jobs.length > 1) text.append(" You can also see our ", makeLink("job-back-text", "/careers/", "other open jobs"), ".");
    return text;
  }

  function notAMatch() {
    return [
      make("h2", "", "Thank You for Your Interest"),
      seeOtherJobs(make("p", "", "Based on your answers, this job isn’t a match right now. If you chose an answer by mistake, you can change it above.")),
    ];
  }

  // The job reached its limit or closing date while the page was open
  function justClosed() {
    return [
      make("h2", "", "This Job Has Closed"),
      seeOtherJobs(make("p", "", "Sorry, we stopped taking applications for this job while you had this page open.")),
    ];
  }

  // ---------- Cloudflare's security check ----------
  let loadingCheck;
  let widgetId = null;

  // Shows the check in this box. Afterwards "token" is filled in when the visitor passes,
  // or "blocked" is true when the check can't run, for example because of an ad blocker
  function securityCheck(box) {
    const check = { token: "", blocked: false };
    loadingCheck ??= new Promise((resolve) => {
      if (window.turnstile) return resolve(true);
      const script = make("script");
      script.src = TURNSTILE;
      script.onload = () => resolve(true);
      script.onerror = () => {
        script.remove();
        loadingCheck = null; // so the next try loads it again
        resolve(false);
      };
      document.head.append(script);
    });
    loadingCheck.then((loaded) => {
      if (!loaded) {
        check.blocked = true;
        return;
      }
      if (!box.isConnected) return; // the visitor has moved on
      if (widgetId !== null) window.turnstile.remove(widgetId);
      widgetId = window.turnstile.render(box, {
        sitekey: main.dataset.sitekey,
        action: "job-application", // the Google script accepts only this action
        theme: "light",
        size: box.clientWidth < 300 ? "compact" : "flexible", // flexible needs 300px
        callback(token) {
          Object.assign(check, { token, blocked: false });
        },
        "expired-callback"() {
          check.token = "";
        },
        "error-callback"() {
          Object.assign(check, { token: "", blocked: true });
          return true;
        },
      });
    });
    return check;
  }

  // ---------- Scored questions ----------
  // Saves the answers in the private Applicants Sheet, which gives each applicant a number
  async function saveAnswers(job, person, token) {
    // Stop waiting if Google does not answer
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch(main.dataset.api, {
        method: "POST",
        signal: controller.signal,
        body: new URLSearchParams({ ...person, job: job.id, answers: JSON.stringify(person.answers), token }),
      });
      return await response.json();
    } catch {
      return { ok: false };
    } finally {
      clearTimeout(timer);
    }
  }

  function field(id, label, control) {
    Object.assign(control, { id, required: true });
    const text = make("label", "", label);
    text.htmlFor = id;
    return make("div", "form-row", text, control);
  }

  // Name, email, phone and the questions with a list of answers. "finish" gets what the page should show next
  function answersForm(job, finish) {
    const name = make("input");
    Object.assign(name, { type: "text", name: "name", autocomplete: "name", maxLength: 100 });
    const email = make("input");
    Object.assign(email, {
      type: "email", name: "email", autocomplete: "email", maxLength: 254,
      pattern: "[^@\\s]+@[^@\\s]+\\.[^@\\s]{2,}", title: "Enter a full email address, such as name@example.com",
    });
    const phone = make("input");
    Object.assign(phone, { type: "tel", name: "phone" });
    const lists = job.scored.map(({ answers }) => make("select", "",
      new Option("Choose an answer", ""), ...answers.map((answer) => new Option(answer, answer))));

    // Spam trap: people never see this field, bots often fill it
    const trap = make("input");
    Object.assign(trap, { type: "text", name: "website", hidden: true, tabIndex: -1, autocomplete: "off" });

    const box = make("div", "job-check");
    const message = make("p", "form-status");
    message.setAttribute("role", "status");
    const button = make("button", "primary-btn", "Save and Continue");

    const form = make("form", "job-answers",
      make("div", "form-pair", field("apply-name", "Name", name), field("apply-email", "Email", email)),
      field("apply-phone", "Phone", phone),
      ...lists.map((list, i) => field(`apply-${i}`, job.scored[i].question, list)),
      trap,
      box,
      make("p", "form-note", "We save your name, email, phone number and answers when you press Save and Continue. Our ",
        makeLink("", "/privacy.html#applicants", "Privacy Policy"), " explains how we handle your application."),
      button,
      message);

    // A field holding only spaces counts as empty
    const phoneNumber = addCountryCodes(phone, "apply-country"); // in phone.js
    [name, email].forEach((input) => input.addEventListener("change", () => { input.value = input.value.trim(); }));

    let check;
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      message.textContent = "";
      message.classList.remove("error");
      if (!check.token && !check.blocked) {
        message.classList.add("error");
        message.append(TEXT.security, makeLink("", `mailto:${hrEmail}`, hrEmail), ".");
        return;
      }

      const person = {
        name: name.value.trim(),
        email: email.value.trim(),
        phone: phoneNumber.full(),
        website: trap.value,
        answers: job.scored.map(({ question }, i) => ({ question, answer: lists[i].value })),
      };
      button.disabled = true;
      message.textContent = TEXT.saving;
      // If the answers can't be saved, the applicant can still send them by email
      const reply = check.token ? await saveAnswers(job, person, check.token) : { ok: false };
      button.disabled = false;
      message.textContent = "";
      if (reply.error === "closed") return finish(justClosed());
      finish(howToApply(job, { ...person, number: reply.ok ? String(reply.number ?? "") : "" }));
    });

    return {
      content: [
        make("h2", "", "About Your Experience"),
        make("p", "", "Please answer every question. We’ll compare your answers with your resume."),
        form,
      ],
      ready() {
        check = securityCheck(box);
      },
    };
  }

  // The Yes or No questions come first, and the visitor can go on only when every answer is Yes. These answers
  // stay in the visitor's browser until they send the email. The scored questions are next, if the job has any
  function applySection(job) {
    const questions = questionsFor(job);
    const result = make("div", "apply-result");
    result.hidden = true;

    function showResult(content) {
      result.replaceChildren(...content);
      result.hidden = false;
      const heading = result.querySelector("h2");
      heading.tabIndex = -1;
      heading.focus();
    }

    // Kept, so changing a Yes or No answer doesn't clear what the visitor typed or ask them to send it again
    let finished;
    const scored = job.scored.length > 0 && answersForm(job, (content) => {
      finished = content;
      if (!result.hidden) showResult(content); // hidden when the visitor changed a Yes or No answer meanwhile
    });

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
      if (!allYes) return showResult(notAMatch());
      if (!scored) return showResult(howToApply(job));
      if (finished) return showResult(finished);
      showResult(scored.content);
      scored.ready();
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
    setAddress(new URL(jobUrl(job), listUrl).href);
    setSearchDetails(searchDetails(job));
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
