// Rating page: asks two questions, offers a comment box and sends the answers to the rating Worker
(() => {
  // Change the wording here.
  const TEXT = {
    question1: "How would you rate our company?",
    question2: "Would you recommend us to your friends or family?",
    question3: "Would you like to tell us more? This is optional, and please leave out private details.",
    question4: "May we share your comment on our website? We’ll leave out your company’s name.",
    clientLink: "This link was made for your company, so we’ll know your rating came from there.",
    saving: "Saving…",
    thanks: "Thank you! Your feedback helps us improve. 💙",
    already: "You've already rated us today. Thank you! 💙",
    error: "Sorry, that didn't save. Please try again.",
  };

  const box = document.getElementById("rating");
  const { sitekey: siteKey, api: apiUrl } = box.dataset;
  const TURNSTILE = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

  const MAX_COMMENT = 500; // must match the limit in the Worker

  // Links sent to clients end in ?c= and a code. The Worker ignores codes that aren't on the client list
  const client = new URLSearchParams(location.search).get("c") || "";
  if (client) document.getElementById("rate-who").textContent = TEXT.clientLink;

  let rating = null;
  let recommend = null;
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
        askComment();
      },
    });
    choices(TEXT.question2, "", [answer("👍 Yes", true), answer("👎 No", false)]).firstChild.focus();
  }

  function askComment() {
    const question = say(TEXT.question3);
    question.id = "rate-question3";
    const input = make("textarea", "rate-comment");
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
    choices(TEXT.question3, "", [
      { text: "Send", pick: () => done(input.value.trim()) },
      { text: "Skip", pick: () => done("") },
    ]);
    input.focus();
  }

  function askShare() {
    say(TEXT.question4);
    const answer = (text, value) => ({
      text,
      pick() {
        share = value;
        say(text, "you");
        send();
      },
    });
    choices(TEXT.question4, "", [answer("Yes", true), answer("No", false)]).firstChild.focus();
  }

  let savingBubble;
  async function send() {
    savingBubble ||= say(TEXT.saving);
    if (!token) {
      // send() runs again as soon as the spam check finishes.
      waiting = true;
      clearTimeout(waitTimer);
      waitTimer = setTimeout(fail, 30000);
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
        body: JSON.stringify({ rating, recommend, comment, share, client, token: usedToken }),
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
      appearance: "interaction-only", // stays hidden unless a visitor must click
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
