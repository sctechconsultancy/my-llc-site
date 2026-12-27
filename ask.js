// "Ask a Question" button on the homepage and service pages. It leads to the contact form, so it hides
// while the form is on screen. On phones it also hides while a yellow button is, or it could cover it
(() => {
  const button = document.querySelector(".ask-btn");
  const phone = window.matchMedia("(max-width: 700px)");
  const onScreen = new Set();

  function update() {
    button.hidden = [...onScreen].some((item) => phone.matches || item.matches("form"));
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(({ target, isIntersecting }) => {
      if (isIntersecting) onScreen.add(target);
      else onScreen.delete(target);
    });
    update();
  });
  document.querySelectorAll("main a.primary-btn, .contact-form").forEach((item) => observer.observe(item));
  phone.addEventListener("change", update);
})();
