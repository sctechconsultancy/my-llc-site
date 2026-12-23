// Rating chatbot. Add to a page with:
// <link rel="stylesheet" href="/chatbot.css">
// <script src="/chatbot.js" data-sitekey="..." data-api="https://YOUR-WORKER.workers.dev" defer></script>
(() => {
  // Change the wording here.
  const TEXT = {
    title: "Quick feedback",
    hello: "👋 Hi! Got 5 seconds to rate us?",
    question1: "How would you rate our company?",
    question2: "Would you recommend us to your friends or family?",
    saving: "Saving…",
    thanks: "Thank you! Your feedback helps us improve. 💙",
    already: "You've already rated us today. Thank you! 💙",
    error: "Sorry, that didn't save. Please try again.",
  };

  const { sitekey: siteKey, api: apiUrl } = document.currentScript.dataset;
  const TURNSTILE = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

  let rating = null;
  let recommend = null;
  let token = null;
  let widgetId = null;
  let waiting = false; // answers are ready, but the spam check isn't
  let waitTimer;
  let started = false;

  // ---------- Build the page elements ----------
  function make(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
  }

  const root = make("div", "rcb");
  const launcher = make("button", "rcb-launcher");
  launcher.type = "button";
  launcher.setAttribute("aria-label", "Rate our company");
  launcher.setAttribute("aria-expanded", "false");
  launcher.innerHTML =
    '<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">' +
    '<path fill="currentColor" d="M6 4h20a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4H15l-7 6v-6H6a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4z"/>' +
    '<path fill="var(--rcb-color)" d="m16 7.5 2 4.2 4.6.6-3.4 3.2.9 4.5-4.1-2.2-4.1 2.2.9-4.5-3.4-3.2 4.6-.6z"/></svg>';

  const panel = make("div", "rcb-panel");
  panel.hidden = true;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", TEXT.title);

  const header = make("div", "rcb-header");
  const closeButton = make("button", "rcb-close", "×");
  closeButton.type = "button";
  closeButton.setAttribute("aria-label", "Close");
  header.append(make("strong", "", TEXT.title), closeButton);

  const chat = make("div", "rcb-chat");
  chat.setAttribute("aria-live", "polite");
  const spamCheck = make("div", "rcb-check");
  panel.append(header, chat, spamCheck);
  root.append(panel, launcher);
  document.body.append(root);

  // ---------- Conversation ----------
  function say(text, who = "bot") {
    const bubble = make("p", `rcb-msg rcb-${who}`, text);
    chat.append(bubble);
    chat.scrollTop = chat.scrollHeight;
    return bubble;
  }

  function choices(label, className, options) {
    const group = make("div", `rcb-choices ${className}`);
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
    chat.scrollTop = chat.scrollHeight;
    group.firstChild.focus({ preventScroll: true });
  }

  function askRating() {
    say(TEXT.hello);
    say(TEXT.question1);
    choices(
      TEXT.question1,
      "rcb-stars",
      [1, 2, 3, 4, 5].map((n) => ({
        text: `★ ${n}`,
        label: `${n} out of 5`,
        pick() {
          rating = n;
          say("★".repeat(n) + "☆".repeat(5 - n) + ` ${n}/5`, "user");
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
        say(text, "user");
        send();
      },
    });
    choices(TEXT.question2, "rcb-yesno", [answer("👍 Yes", true), answer("👎 No", false)]);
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
        body: JSON.stringify({ rating, recommend, token: usedToken }),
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
    closeButton.focus({ preventScroll: true });
  }

  function fail() {
    waiting = false;
    clearTimeout(waitTimer);
    clearSaving();
    const bubble = say(TEXT.error);
    choices("Try again", "rcb-yesno", [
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
    ]);
  }

  // ---------- Turnstile, loaded only when the chat is opened ----------
  function loadSpamCheck() {
    if (window.turnstile) return showSpamCheck();
    // The contact form also loads Turnstile. Wait for that copy instead of adding another.
    const existing = document.querySelector('script[src*="/turnstile/v0/api.js"]');
    if (existing && document.readyState !== "complete") {
      window.addEventListener("load", loadSpamCheck, { once: true });
      return;
    }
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
      action: "rating",
      size: "flexible",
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

  // ---------- Open and close ----------
  function open() {
    panel.hidden = false;
    launcher.setAttribute("aria-expanded", "true");
    if (started) return closeButton.focus({ preventScroll: true });
    started = true;
    askRating();
    loadSpamCheck();
  }

  function close() {
    panel.hidden = true;
    launcher.setAttribute("aria-expanded", "false");
    launcher.focus({ preventScroll: true });
  }

  launcher.addEventListener("click", () => (panel.hidden ? open() : close()));
  closeButton.addEventListener("click", close);
  root.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) close();
  });
})();
