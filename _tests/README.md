# Website tests

These tests run on GitHub by themselves after every change, on every branch, in Chrome, Firefox and Safari.
They use a copy of the site, with stand-ins for Google and Cloudflare, so they never send a real message or rating.

## Before you merge a change

1. Open the repo on GitHub and go to **Actions**, then **Website tests**.
2. Look at the run for your branch. A green tick means everything passed.
3. If it's red, open it to see which test failed. The report at the bottom has pictures.

Merge only when it's green.

## What is tested

| File | What it checks |
|---|---|
| `pages.spec.js` | Every page loads and fits 16 screen widths, from small phones to large monitors |
| `contact.spec.js` | The contact form sends everything once, and keeps the message if sending fails |
| `careers.spec.js` | The job list, the questions, that the email button needs every answer to be Yes, that scored answers are saved once, and that phone numbers get their country code |
| `rating.spec.js` | The rating page, including random visits with Back and changed answers |
| `calendar.spec.js` | Every holiday greeting, and the date and time in US Central |
| `accessibility.spec.js` | An accessibility scan of every page, and Windows high contrast mode |
| `site.spec.js` | Links, page titles, sitemap, and that the menu and footer match on every page |
| `speed.spec.js` | Page size, loading time on a slow phone, and that pages don't jump while loading |

New pages are tested automatically.

## The live website

`live-check.js` opens the real website every morning: every page, the job list, the contact form's script, the rating
service and links to other websites. It never sends anything. If something is broken, GitHub emails the account owner.
To run it now, open **Actions**, then **Live website check**, then **Run workflow**.
GitHub turns it off after 60 days without any change to the repo, and emails you first. Press **Enable workflow** to start it again.

## What isn't tested

- The Google scripts and Sheets, and the Cloudflare Worker. Send a real test message after changing those.
- Links to ftc.gov in the security article. That site turns away automatic checks, so open them by hand now and then.

## Changing the site's wording

Some tests look for exact wording, such as "Thank you. We received your message."
If you change that wording on purpose, change it in the test too.

## Running the tests on your computer

You need Node.js 22 or newer.

```
cd _tests
npm ci
npx playwright install
npm test
```

To update Playwright, change its version in both `package.json` and `.github/workflows/tests.yml`. They must match.

GitHub Pages doesn't publish this folder, because its name starts with `_`.
