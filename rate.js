// Rating page: asks a few questions and sends the answers to the rating Worker
(() => {
  // Change the wording here.
  const TEXT = {
    question1: "How would you rate our company?",
    question2: "Would you recommend us to your friends or family?",
    question3: "Which service did we help you with? This is optional.",
    question4: "Would you like to tell us more? This is optional.",
    question5: "May we share your comment on our website? We’ll leave out your company’s name.",
    clientLink: "This link was made for your company, so we’ll know your rating came from there.",
    checking: "Almost done. If the security box below asks you to, please tick it.",
    saving: "Saving…",
    thanks: "Thank you! Your feedback helps us improve. 💙",
    already: "You’ve already rated us today. Thank you! 💙",
    clientLimit: "Thank you! We’ve reached today’s limit of ratings from your office, so this one wasn’t saved. Please try again tomorrow. 💙",
    error: "Sorry, that didn’t save. Please try again.",
    blocked: "Sorry, the security check didn’t load, so your rating wasn’t saved. An ad blocker or office network may be blocking it. Please try again, or email ",
    limit: "That’s the most we can save. Please check that the end wasn’t cut off.",
  };

  // The short names on the left go in client links, such as &s=cloud, to choose the service in advance
  const SERVICES = {
    strategy: "IT Strategy & Digital Transformation",
    cloud: "Cloud Architecture & Migration",
    automation: "Automation & Workflow Optimization",
    security: "Cybersecurity & Risk Management",
    advisory: "Technical Advisory & Implementation",
  };

  const box = document.getElementById("rating");
  const { sitekey: siteKey, api: apiUrl } = box.dataset;
  const TURNSTILE = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

  const MAX_COMMENT = 500; // both limits must match the Worker
  const MAX_SERVICE = 60;

  // Links sent to clients end in ?c= and a code. The Worker ignores codes that aren't on the client list
  const link = new URLSearchParams(location.search);
  const client = link.get("c") || "";
  const defaultService = Object.keys(SERVICES).includes(link.get("s")) ? SERVICES[link.get("s")] : "";
  if (client) document.getElementById("rate-who").textContent = TEXT.clientLink;

  // The same for every try from this page. If an answer from the Worker gets lost, sending again can't save the rating twice
  const visit = crypto.randomUUID?.();

  let rating = null;
  let recommend = null;
  let service = defaultService;
  let comment = "";
  let share = null; // stays empty when there is no comment to share
  let token = null;
  let widgetId = null;
  let blocked = false; // the spam check could not be loaded
  let waiting = false; // answers are ready, but the spam check isn't
  let waitTimer;

  // ---------- Build the page elements ----------
  function make(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
  }

  const chat = make("div", "rate-chat");
  chat.setAttribute("aria-live", "polite");
  const back = make("button", "rate-back", "Back");
  back.type = "button";
  const spamCheck = make("div", "rate-check");
  box.append(chat, back, spamCheck);

  // ---------- Steps ----------
  // Each step remembers where it starts in the chat, so Back can clear it and ask the question before it again.
  // Every question returns the element that should take focus
  const steps = [];

  function ask(question) {
    steps.push({ question, start: chat.childElementCount });
    back.hidden = steps.length === 1;
    return question();
  }

  back.addEventListener("click", () => {
    steps.pop();
    const { question, start } = steps.pop();
    while (chat.childElementCount > start) chat.lastElementChild.remove();
    ask(question).focus();
  });

  // Say so when a text box reaches its limit, because the browser cuts the rest without a word
  function limitNote(input) {
    const note = make("p", "limit-note");
    input.addEventListener("input", () => {
      note.textContent = input.value.length < input.maxLength ? "" : TEXT.limit;
    });
    return note;
  }

  // ---------- Questions ----------
  function say(text, who = "us") {
    const bubble = make("p", `rate-msg rate-${who}`, text);
    chat.append(bubble);
    return bubble;
  }

  function choices(label, className, options) {
    const group = make("div", `rate-choices ${className}`);
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", label);
    group.tabIndex = -1; // lets the group take focus, so holding Enter can't press an answer by accident
    for (const option of options) {
      const button = make("button", "", option.text);
      button.type = "button";
      if (option.label) button.setAttribute("aria-label", option.label);
      button.addEventListener("click", () => {
        group.remove();
        option.pick();
      });
      group.append(button);
    }
    chat.append(group);
    return group;
  }

  function askRating() {
    say(TEXT.question1);
    return choices(
      TEXT.question1,
      "rate-stars",
      [1, 2, 3, 4, 5].map((n) => ({
        text: `★ ${n}`,
        label: `${n} out of 5`,
        pick() {
          rating = n;
          say("★".repeat(n) + "☆".repeat(5 - n) + ` ${n}/5`, "you");
          ask(askRecommend).focus();
        },
      }))
    );
  }

  function askRecommend() {
    say(TEXT.question2);
    const answer = (text, value) => ({
      text,
      pick() {
        recommend = value;
        say(text, "you");
        ask(askService).focus();
      },
    });
    return choices(TEXT.question2, "", [answer("👍 Yes", true), answer("👎 No", false)]);
  }

  function askService() {
    const question = say(TEXT.question3);
    question.id = "rate-question3";

    const names = Object.values(SERVICES);
    const select = make("select", "rate-field");
    select.setAttribute("aria-labelledby", question.id);
    select.add(new Option("Choose a service", ""));
    for (const name of names) select.add(new Option(name, name));
    select.add(new Option("Something else", "other"));
    const typed = service && !names.includes(service); // after Back, show what was typed before
    select.value = typed ? "other" : service;

    // Shown only for "Something else"
    const other = make("input", "rate-field");
    other.maxLength = MAX_SERVICE;
    other.placeholder = "Type the service";
    other.setAttribute("aria-label", "Type the service");
    other.value = typed ? service : "";
    other.hidden = !typed;
    // Kept as people choose or type, so Back doesn't lose it
    const keep = () => { service = select.value === "other" ? other.value.trim() : select.value; };
    select.addEventListener("change", () => {
      other.hidden = select.value !== "other";
      if (!other.hidden) other.focus();
      keep();
    });
    other.addEventListener("input", keep);

    chat.append(select, other);
    const next = choices(TEXT.question3, "", [
      {
        text: "Next",
        pick() {
          keep();
          select.remove();
          other.remove();
          say(service || "Skipped", "you");
          ask(askComment).focus();
        },
      },
    ]);
    other.addEventListener("keydown", (event) => {
      if (event.key !== "Enter") return;
      event.preventDefault(); // or the Enter also lands in the comment box
      if (!event.repeat) next.firstChild.click();
    });
    return select;
  }

  function askComment() {
    const question = say(TEXT.question4);
    question.id = "rate-question4";
    const input = make("textarea", "rate-field");
    input.maxLength = MAX_COMMENT;
    input.rows = 3;
    input.setAttribute("aria-labelledby", question.id);
    input.value = comment;
    input.addEventListener("input", () => { comment = input.value; }); // kept as people type, so Back doesn't lose it
    const note = limitNote(input);
    chat.append(input, note);

    const done = (text) => {
      comment = text;
      input.remove();
      note.remove();
      say(text || "No comment", "you");
      if (text) ask(askShare).focus();
      else send();
    };
    choices(TEXT.question4, "", [
      { text: "Send", pick: () => done(input.value.trim()) },
      { text: "Skip", pick: () => done("") },
    ]);
    return input;
  }

  function askShare() {
    say(TEXT.question5);
    const answer = (text, value) => ({
      text,
      pick() {
        share = value;
        say(text, "you");
        send();
      },
    });
    return choices(TEXT.question5, "", [answer("Yes", true), answer("No", false)]);
  }

  let savingBubble;
  async function send() {
    back.hidden = true;
    if (!token && blocked) return fail(TEXT.blocked);
    savingBubble ||= say(TEXT.saving);
    savingBubble.textContent = token ? TEXT.saving : TEXT.checking;
    if (!token) {
      spamCheck.scrollIntoView({ block: "nearest" }); // so nobody misses the box
      // send() runs again as soon as the spam check finishes.
      waiting = true;
      startWaitTimer();
      return;
    }
    waiting = false;
    clearTimeout(waitTimer);
    const usedToken = token;
    token = null; // each token works only once

    // Stop waiting if the Worker does not answer
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch(apiUrl, {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, recommend, service, comment, share, client, visit, token: usedToken }),
      });
      const result = await response.json();
      if (result.ok) finish(TEXT.thanks);
      else if (result.error === "already_rated") finish(TEXT.already);
      else if (result.error === "client_limit") finish(TEXT.clientLimit);
      else fail();
    } catch {
      fail();
    } finally {
      clearTimeout(timer);
    }
  }

  // People get a minute to tick the box. If there is no box to tick, don't keep them waiting
  function startWaitTimer() {
    clearTimeout(waitTimer);
    waitTimer = widgetId === null
      ? setTimeout(() => fail(TEXT.blocked), 15000)
      : setTimeout(() => fail(TEXT.error), 60000);
  }

  function clearSaving() {
    savingBubble?.remove();
    savingBubble = null;
  }

  function finish(message) {
    clearSaving();
    say(message);
    if (widgetId !== null) window.turnstile.remove(widgetId);
    widgetId = null;
    spamCheck.remove();
  }

  function fail(message = TEXT.error) {
    waiting = false;
    clearTimeout(waitTimer);
    clearSaving();
    const bubble = say(message);
    if (message === TEXT.blocked) {
      const email = document.querySelector(".site-footer a[href^='mailto:']").cloneNode(true);
      bubble.append(email, ".");
    }
    choices("Try again", "", [
      {
        text: "Try again",
        pick() {
          bubble.remove();
          // Keep a tick that arrived after the error message
          if (widgetId === null) loadSpamCheck();
          else if (!token) window.turnstile.reset(widgetId);
          send();
        },
      },
    ]).firstChild.focus();
  }

  // ---------- Cloudflare Turnstile spam check ----------
  function loadSpamCheck() {
    blocked = false;
    if (window.turnstile) return showSpamCheck();
    const script = make("script");
    script.src = TURNSTILE;
    script.onload = showSpamCheck;
    script.onerror = () => {
      script.remove();
      blocked = true;
      if (waiting) fail(TEXT.blocked);
    };
    document.head.append(script);
  }

  function showSpamCheck() {
    if (widgetId !== null) return;
    widgetId = window.turnstile.render(spamCheck, {
      sitekey: siteKey,
      action: "rating", // the Worker only accepts this action
      theme: "light",
      size: spamCheck.clientWidth < 300 ? "compact" : "flexible", // flexible needs 300px
      appearance: "always", // people can see the page is protected, as on the contact form
      callback(newToken) {
        token = newToken;
        if (waiting) send();
      },
      "expired-callback"() {
        token = null;
      },
      "error-callback"() {
        token = null;
        if (waiting) fail();
        return true;
      },
    });
    if (waiting) startWaitTimer();
  }

  ask(askRating);
  loadSpamCheck();
})();
