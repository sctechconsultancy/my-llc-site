// Runs on every page: the footer year and the menu

// Keeps the year in the footer up to date
document.getElementById("year").textContent = new Date().getFullYear();

// The menu stays at the top while you scroll. If a visitor's large text makes it fill
// much of the screen, let it scroll away, so it doesn't hide the page
(() => {
  const header = document.querySelector(".site-header");
  const check = () => header.classList.toggle("tall", header.offsetHeight > window.innerHeight * 0.3);
  new ResizeObserver(check).observe(header);
  window.addEventListener("resize", check);
})();
