// "On the Calendar" on the homepage. It shows a greeting from three days before a US holiday until
// the end of the day (a week before for Christmas). On other days it shows today’s date and the time.
// Every visitor sees the date in US Central time, wherever they are

(() => {
  const box = document.querySelector(".greeting");

  // Each of these gives the holiday's date in a year. Months here are 1 to 12, and Monday is 1
  const on = (month, day) => (year) => new Date(year, month - 1, day);
  const nth = (count, weekday, month) => (year) => {
    const first = new Date(year, month - 1, 1).getDay();
    return new Date(year, month - 1, 1 + (weekday - first + 7) % 7 + (count - 1) * 7);
  };
  const lastMondayOfMay = (year) => new Date(year, 4, 31 - (new Date(year, 4, 31).getDay() + 6) % 7);
  const easter = (year) => {
    const century = Math.floor(year / 100);
    const n = (19 * (year % 19) + century - Math.floor(century / 4)
      - Math.floor((century - Math.floor((century + 8) / 25) + 1) / 3) + 15) % 30;
    const w = (32 + 2 * (century % 4) + 2 * Math.floor((year % 100) / 4) - n - (year % 4)) % 7;
    const m = Math.floor((year % 19 + 11 * n + 22 * w) / 451);
    return new Date(year, 2, 22 + n + w - 7 * m);
  };

  // Each picture is in images/holidays, for example images/holidays/christmas.svg
  const holidays = [
    { picture: "new-year", date: on(1, 1), title: "Happy New Year!",
      text: "We wish you a healthy, happy and successful year ahead." },
    { picture: "martin-luther-king", date: nth(3, 1, 1), title: "Martin Luther King Jr. Day",
      text: "We honor Dr. King’s work for equality and justice, and his call to serve others." },
    { picture: "presidents-day", date: nth(3, 1, 2), title: "Happy Presidents’ Day!",
      text: "We wish you a good holiday and a restful long weekend." },
    { picture: "easter", date: easter, title: "Happy Easter!",
      text: "We wish you a bright spring and a happy day with the people you love." },
    { picture: "memorial-day", date: lastMondayOfMay, title: "Memorial Day",
      text: "We remember and honor the men and women who died serving in the US military." },
    { picture: "juneteenth", date: on(6, 19), title: "Happy Juneteenth!",
      text: "We celebrate freedom, and honor the history and achievements of Black Americans." },
    { picture: "independence-day", date: on(7, 4), title: "Happy Fourth of July!",
      text: "We wish you and your family a safe and happy Independence Day." },
    { picture: "labor-day", date: nth(1, 1, 9), title: "Happy Labor Day!",
      text: "Thank you to everyone whose hard work keeps our communities and businesses running." },
    { picture: "halloween", date: on(10, 31), title: "Happy Halloween!",
      text: "We wish you a fun and safe night, with more treats than tricks." },
    { picture: "veterans-day", date: on(11, 11), title: "Thank You, Veterans",
      text: "This Veterans Day, we thank everyone who has served in the US military, and their families." },
    { picture: "thanksgiving", date: nth(4, 4, 11), title: "Happy Thanksgiving!",
      text: "We’re grateful for our clients, partners and visitors. Enjoy the day with the people you love." },
    { picture: "christmas", date: on(12, 25), daysBefore: 7, title: "Merry Christmas!",
      text: "We wish you a joyful Christmas and a happy holiday season." },
  ];

  // The special space keeps the month and day on one line
  const write = (date, parts) => date.toLocaleDateString("en-US", parts).replace(/ (?=\d+,)/, "\u00a0");
  const full = { weekday: "long", month: "long", day: "numeric", year: "numeric" };

  // Gives the date in US Central time as month/day/year, for example 12/28/2026
  const centralDate = new Intl.DateTimeFormat("en-US",
    { timeZone: "America/Chicago", year: "numeric", month: "numeric", day: "numeric" });

  let shown;
  function show() {
    const [month, day, year] = centralDate.format(new Date()).split("/").map(Number);
    const today = new Date(year, month - 1, day);
    if (shown === today.getTime()) return;
    shown = today.getTime();

    // The next holiday that is close enough. Next year is included for New Year's Day
    const next = holidays
      .flatMap((holiday) => [0, 1].map((later) => ({ ...holiday, day: holiday.date(today.getFullYear() + later) })))
      .filter(({ day, daysBefore = 3 }) => day >= today && Math.round((day - today) / 86400000) <= daysBefore)
      .sort((a, b) => a.day - b.day)[0];

    box.innerHTML = next
      ? `<img src="/images/holidays/${next.picture}.svg" alt="" width="480" height="300">
         <div class="greeting-text">
           <h3>${next.title}</h3>
           <p>${next.text}</p>
           <p class="greeting-date">${write(next.day, full)}</p>
         </div>`
      : `<div class="calendar" aria-hidden="true">
           <div>
             <p>${write(today, { month: "long" })}</p>
             <p class="calendar-day">${today.getDate()}</p>
             <p>${today.getFullYear()}</p>
           </div>
         </div>
         <div class="greeting-text">
           <div>
             <h3>Today’s Date</h3>
             <p>${write(today, full)}</p>
           </div>
           <div class="clock">
             <h3>Central Time</h3>
             <p><span class="clock-time"></span> <span class="clock-zone"></span></p>
           </div>
         </div>`;
    box.classList.toggle("today", !next);
    box.closest("section").hidden = false;
  }

  // The time in US Central. The zone changes between CST and CDT by itself
  const centralTime = new Intl.DateTimeFormat("en-US",
    { timeZone: "America/Chicago", hour: "numeric", minute: "2-digit", timeZoneName: "short" });

  function tick() {
    show();
    const time = box.querySelector(".clock-time");
    if (!time) return;
    const part = Object.fromEntries(centralTime.formatToParts(new Date()).map(({ type, value }) => [type, value]));
    const now = `${part.hour}:${part.minute}\u00a0${part.dayPeriod}`;
    if (time.textContent === now) return;
    time.textContent = now;
    box.querySelector(".clock-zone").textContent = part.timeZoneName;
  }

  tick();
  setInterval(tick, 1000);
  // For a page left open overnight
  document.addEventListener("visibilitychange", tick);
})();
