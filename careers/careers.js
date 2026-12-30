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

  // Country codes for phone numbers, as "ID name code". USA is chosen until the visitor picks another one
  const COUNTRIES = ("US USA 1"
    + "|AF Afghanistan 93|AX Åland Islands 358|AL Albania 355|DZ Algeria 213|AS American Samoa 1|AD Andorra 376"
    + "|AO Angola 244|AI Anguilla 1|AG Antigua and Barbuda 1|AR Argentina 54|AM Armenia 374|AW Aruba 297|AU Australia 61"
    + "|AT Austria 43|AZ Azerbaijan 994|BS Bahamas 1|BH Bahrain 973|BD Bangladesh 880|BB Barbados 1|BY Belarus 375"
    + "|BE Belgium 32|BZ Belize 501|BJ Benin 229|BM Bermuda 1|BT Bhutan 975|BO Bolivia 591|BA Bosnia and Herzegovina 387"
    + "|BW Botswana 267|BR Brazil 55|VG British Virgin Islands 1|BN Brunei 673|BG Bulgaria 359|BF Burkina Faso 226"
    + "|BI Burundi 257|KH Cambodia 855|CM Cameroon 237|CA Canada 1|CV Cape Verde 238|BQ Caribbean Netherlands 599"
    + "|KY Cayman Islands 1|CF Central African Republic 236|TD Chad 235|CL Chile 56|CN China 86|CO Colombia 57"
    + "|KM Comoros 269|CD Congo (DRC) 243|CG Congo (Republic) 242|CK Cook Islands 682|CR Costa Rica 506"
    + "|CI Côte d’Ivoire 225|HR Croatia 385|CU Cuba 53|CW Curaçao 599|CY Cyprus 357|CZ Czechia 420|DK Denmark 45"
    + "|DJ Djibouti 253|DM Dominica 1|DO Dominican Republic 1|EC Ecuador 593|EG Egypt 20|SV El Salvador 503"
    + "|GQ Equatorial Guinea 240|ER Eritrea 291|EE Estonia 372|SZ Eswatini 268|ET Ethiopia 251|FK Falkland Islands 500"
    + "|FO Faroe Islands 298|FJ Fiji 679|FI Finland 358|FR France 33|GF French Guiana 594|PF French Polynesia 689"
    + "|GA Gabon 241|GM Gambia 220|GE Georgia 995|DE Germany 49|GH Ghana 233|GI Gibraltar 350|GR Greece 30"
    + "|GL Greenland 299|GD Grenada 1|GP Guadeloupe 590|GU Guam 1|GT Guatemala 502|GG Guernsey 44|GN Guinea 224"
    + "|GW Guinea-Bissau 245|GY Guyana 592|HT Haiti 509|HN Honduras 504|HK Hong Kong 852|HU Hungary 36|IS Iceland 354"
    + "|IN India 91|ID Indonesia 62|IR Iran 98|IQ Iraq 964|IE Ireland 353|IM Isle of Man 44|IL Israel 972|IT Italy 39"
    + "|JM Jamaica 1|JP Japan 81|JE Jersey 44|JO Jordan 962|KZ Kazakhstan 7|KE Kenya 254|KI Kiribati 686|XK Kosovo 383"
    + "|KW Kuwait 965|KG Kyrgyzstan 996|LA Laos 856|LV Latvia 371|LB Lebanon 961|LS Lesotho 266|LR Liberia 231"
    + "|LY Libya 218|LI Liechtenstein 423|LT Lithuania 370|LU Luxembourg 352|MO Macau 853|MG Madagascar 261"
    + "|MW Malawi 265|MY Malaysia 60|MV Maldives 960|ML Mali 223|MT Malta 356|MH Marshall Islands 692|MQ Martinique 596"
    + "|MR Mauritania 222|MU Mauritius 230|YT Mayotte 262|MX Mexico 52|FM Micronesia 691|MD Moldova 373|MC Monaco 377"
    + "|MN Mongolia 976|ME Montenegro 382|MS Montserrat 1|MA Morocco 212|MZ Mozambique 258|MM Myanmar 95|NA Namibia 264"
    + "|NR Nauru 674|NP Nepal 977|NL Netherlands 31|NC New Caledonia 687|NZ New Zealand 64|NI Nicaragua 505|NE Niger 227"
    + "|NG Nigeria 234|NU Niue 683|KP North Korea 850|MK North Macedonia 389|MP Northern Mariana Islands 1|NO Norway 47"
    + "|OM Oman 968|PK Pakistan 92|PW Palau 680|PS Palestine 970|PA Panama 507|PG Papua New Guinea 675|PY Paraguay 595"
    + "|PE Peru 51|PH Philippines 63|PL Poland 48|PT Portugal 351|PR Puerto Rico 1|QA Qatar 974|RE Réunion 262"
    + "|RO Romania 40|RU Russia 7|RW Rwanda 250|SH Saint Helena 290|KN Saint Kitts and Nevis 1|LC Saint Lucia 1"
    + "|MF Saint Martin 590|PM Saint Pierre and Miquelon 508|VC Saint Vincent and the Grenadines 1|WS Samoa 685"
    + "|SM San Marino 378|ST São Tomé and Príncipe 239|SA Saudi Arabia 966|SN Senegal 221|RS Serbia 381"
    + "|SC Seychelles 248|SL Sierra Leone 232|SG Singapore 65|SX Sint Maarten 1|SK Slovakia 421|SI Slovenia 386"
    + "|SB Solomon Islands 677|SO Somalia 252|ZA South Africa 27|KR South Korea 82|SS South Sudan 211|ES Spain 34"
    + "|LK Sri Lanka 94|SD Sudan 249|SR Suriname 597|SE Sweden 46|CH Switzerland 41|SY Syria 963|TW Taiwan 886"
    + "|TJ Tajikistan 992|TZ Tanzania 255|TH Thailand 66|TL Timor-Leste 670|TG Togo 228|TK Tokelau 690|TO Tonga 676"
    + "|TT Trinidad and Tobago 1|TN Tunisia 216|TR Turkey 90|TM Turkmenistan 993|TC Turks and Caicos Islands 1"
    + "|TV Tuvalu 688|UG Uganda 256|UA Ukraine 380|AE United Arab Emirates 971|GB United Kingdom 44|UY Uruguay 598"
    + "|VI US Virgin Islands 1|UZ Uzbekistan 998|VU Vanuatu 678|VA Vatican City 39|VE Venezuela 58|VN Vietnam 84"
    + "|WF Wallis and Futuna 681|EH Western Sahara 212|YE Yemen 967|ZM Zambia 260|ZW Zimbabwe 263")
    .split("|").map((item) => ({ id: item.slice(0, 2), name: item.slice(3, item.lastIndexOf(" ")), code: item.slice(item.lastIndexOf(" ") + 1) }));
  // Several countries share these codes, so this is the one to choose for a number that starts with +44, for example
  const MAIN_COUNTRY = { 1: "US", 7: "RU", 39: "IT", 44: "GB", 212: "MA", 262: "RE", 358: "FI", 590: "GP", 599: "CW" };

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

  // The country code and the phone number. "number" gives both, such as "+1 (214) 555-0100"
  function phoneField() {
    // Each flag is made of two special letters: U and S for the USA
    const flag = (id) => String.fromCodePoint(...[...id].map((letter) => 127397 + letter.charCodeAt(0)));
    const country = make("select", "", ...COUNTRIES.map(({ id, name, code }) => new Option(`${name} ${flag(id)} +${code}`, id)));
    Object.assign(country, { id: "apply-country", autocomplete: "tel-country-code" });
    country.setAttribute("aria-label", "Country code");
    const phone = make("input");
    Object.assign(phone, {
      type: "tel", name: "phone", autocomplete: "tel-national", maxLength: 25,
      pattern: "(?:[+\\(\\)\\.\\- ]*[0-9]){5,15}[+\\(\\)\\.\\- ]*(?:[ ,]*(?:[xX#]|[eE][xX][tT]\\.?) *[0-9]{1,6})?",
      title: "Enter the number. You can use spaces, -, ( ) and dots, and add an extension such as x12.",
    });
    const row = field("apply-phone", "Phone", phone);
    row.append(make("div", "phone-pair", country, phone));

    const code = () => COUNTRIES[country.selectedIndex].code;
    const digits = () => phone.value.replace(/(x|#|ext).*$/i, "").replace(/\D/g, "");
    // Takes the first digits off, with the signs before and between them
    const cut = (count) => { phone.value = phone.value.replace(new RegExp(`^(?:\\D*\\d){${count}}[\\s.\\-)]*`), ""); };

    // Someone may type the code too, and phones fill it in by themselves. Then it is chosen in the list instead
    function tidy() {
      phone.value = phone.value.trim();
      if (/^(\+|00)/.test(phone.value)) {
        if (!phone.value.startsWith("+")) cut(2);
        const number = digits();
        const found = COUNTRIES.filter((one) => number.startsWith(one.code)).sort((a, b) => b.code.length - a.code.length)[0];
        if (found) {
          if (found.code !== code()) country.value = MAIN_COUNTRY[found.code] || found.id;
          cut(found.code.length);
        }
      } else if (code() === "1" && /^1\d{10}$/.test(digits())) {
        cut(1);
      }
      check();
    }
    // Numbers with +1 always have 10 digits
    function check() {
      const isWrong = code() === "1" && phone.value.trim() && !/^\+|^00/.test(phone.value.trim()) && !/^1?[2-9]\d{9}$/.test(digits());
      phone.setCustomValidity(isWrong ? "Enter 10 digits, starting with the area code. For another country, choose its code first." : "");
    }
    phone.addEventListener("input", check);
    phone.addEventListener("change", tidy);
    country.addEventListener("change", check);

    return { row, number: () => { tidy(); return `+${code()} ${phone.value}`; } };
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
    const phone = phoneField();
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
      phone.row,
      ...lists.map((list, i) => field(`apply-${i}`, job.scored[i].question, list)),
      trap,
      box,
      make("p", "form-note", "We save your name, email, phone number and answers when you press Save and Continue. Our ",
        makeLink("", "/privacy.html#applicants", "Privacy Policy"), " explains how we handle your application."),
      button,
      message);

    // A field holding only spaces counts as empty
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
        phone: phone.number(),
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
