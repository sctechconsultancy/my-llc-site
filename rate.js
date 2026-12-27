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
    already: "You've already rated us today. Thank you! 💙",
    error: "Sorry, that didn't save. Please try again.",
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

  let rating = null;
  let recommend = null;
  let service = "";
  let comment = "";
  let share = null; // stays empty when there is no comment to share
  let token = null;
  let widgetId = null;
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
  const spamCheck = make("div", "rate-check");
  box.append(chat, spamCheck);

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
    choices(
      TEXT.question1,
      "rate-stars",
      [1, 2, 3, 4, 5].map((n) => ({
        text: `★ ${n}`,
        label: `${n} out of 5`,
        pick() {
          rating = n;
          say("★".repeat(n) + "☆".repeat(5 - n) + ` ${n}/5`, "you");
          askRecommend();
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
        askService();
      },
    });
    choices(TEXT.question2, "", [answer("👍 Yes", true), answer("👎 No", false)]).focus();
  }

  function askService() {
    const question = say(TEXT.question3);
    question.id = "rate-question3";

    const select = make("select", "rate-field");
    select.setAttribute("aria-labelledby", question.id);
    select.add(new Option("Choose a service", ""));
    for (const name of Object.values(SERVICES)) select.add(new Option(name, name));
    select.add(new Option("Something else", "other"));
    select.value = defaultService;

    // Shown only for "Something else"
    const other = make("input", "rate-field");
    other.maxLength = MAX_SERVICE;
    other.placeholder = "Type the service";
    other.setAttribute("aria-label", "Type the service");
    other.hidden = true;
    select.addEventListener("change", () => {
      other.hidden = select.value !== "other";
      if (!other.hidden) other.focus();
    });

    chat.append(select, other);
    const next = choices(TEXT.question3, "", [
      {
        text: "Next",
        pick() {
          service = select.value === "other" ? other.value.trim() : select.value;
          select.remove();
          other.remove();
          say(service || "Skipped", "you");
          askComment();
        },
      },
    ]);
    other.addEventListener("keydown", (event) => {
      if (event.key !== "Enter") return;
      event.preventDefault(); // or the Enter also lands in the comment box
      if (!event.repeat) next.firstChild.click();
    });
    select.focus();
  }

  function askComment() {
    const question = say(TEXT.question4);
    question.id = "rate-question4";
    const input = make("textarea", "rate-field");
    input.maxLength = MAX_COMMENT;
    input.rows = 3;
    input.setAttribute("aria-labelledby", question.id);
    chat.append(input);

    const done = (text) => {
      comment = text;
      input.remove();
      say(text || "No comment", "you");
      if (text) askShare();
      else send();
    };
    choices(TEXT.question4, "", [
      { text: "Send", pick: () => done(input.value.trim()) },
      { text: "Skip", pick: () => done("") },
    ]);
    input.focus();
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
    choices(TEXT.question5, "", [answer("Yes", true), answer("No", false)]).focus();
  }

  let savingBubble;
  async function send() {
    savingBubble ||= say(TEXT.saving);
    savingBubble.textContent = token ? TEXT.saving : TEXT.checking;
    if (!token) {
      spamCheck.scrollIntoView({ block: "nearest" }); // so nobody misses the box
      // send() runs again as soon as the spam check finishes.
      waiting = true;
      clearTimeout(waitTimer);
      waitTimer = setTimeout(fail, 60000);
      return;
    }
    waiting = false;
    clearTimeout(waitTimer);
    const usedToken = token;
    token = null; // each token works only once

    try {
      const response = await fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, recommend, service, comment, share, client, token: usedToken }),
      });
      const result = await response.json();
      if (result.ok) finish(TEXT.thanks);
      else if (result.error === "already_rated") finish(TEXT.already);
      else fail();
    } catch {
      fail();
    }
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

  function fail() {
    waiting = false;
    clearTimeout(waitTimer);
    clearSaving();
    const bubble = say(TEXT.error);
    choices("Try again", "", [
      {
        text: "Try again",
        pick() {
          bubble.remove();
          token = null;
          if (widgetId !== null) window.turnstile.reset(widgetId);
          else loadSpamCheck();
          send();
        },
      },
    ]).firstChild.focus();
  }

  // ---------- Cloudflare Turnstile spam check ----------
  function loadSpamCheck() {
    if (window.turnstile) return showSpamCheck();
    const script = make("script");
    script.src = TURNSTILE;
    script.onload = showSpamCheck;
    script.onerror = () => {
      script.remove();
      if (waiting) fail();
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
  }

  askRating();
  loadSpamCheck();
})();
