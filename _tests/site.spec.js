// Checks on the files themselves. They run once, not in every browser
const fs = require("fs");
const path = require("path");
const { HtmlValidate } = require("html-validate");
const { test, expect, pages, site } = require("./setup");

const read = (address) => fs.readFileSync(path.join(site, address.endsWith("/") ? `${address}index.html` : address), "utf8");
const attributes = (html, name) => [...html.matchAll(new RegExp(`\\s${name}="([^"]*)"`, "g"))].map(([, value]) => value.replaceAll("&amp;", "&"));

test("the HTML is valid", async () => {
  const validator = new HtmlValidate({ extends: ["html-validate:standard"] });
  for (const address of pages) {
    const { results } = await validator.validateString(read(address));
    expect(results.flatMap(({ messages }) => messages.map(({ line, message }) => `${address} line ${line}: ${message}`))).toEqual([]);
  }
});

test("links between pages work", () => {
  for (const address of pages) {
    const html = read(address);
    for (const link of [...attributes(html, "href"), ...attributes(html, "src")]) {
      if (/^(https?:|mailto:)/.test(link)) continue;
      const url = new URL(link, `http://site${address}`);
      const file = url.pathname.endsWith("/") ? `${url.pathname}index.html` : url.pathname;
      expect(fs.existsSync(path.join(site, file)), `${address} links to ${link}`).toBe(true);
      if (url.hash) expect(attributes(read(url.pathname), "id"), `${address} links to ${link}`).toContain(url.hash.slice(1));
    }
  }
});

test("search engines get a title, a description and the right address", () => {
  const titles = new Set();
  const sitemap = [...read("/sitemap.xml").matchAll(/<loc>https:\/\/www\.sctechconsultancy\.com(.*?)<\/loc>/g)].map(([, address]) => address);
  for (const address of pages) {
    const html = read(address);
    const title = html.match(/<title>(.*?)<\/title>/)[1];
    expect(titles.has(title), `${address} has the same title as another page`).toBe(false);
    titles.add(title);
    if (html.includes('content="noindex"')) {
      expect(sitemap, `${address} is hidden from search engines`).not.toContain(address);
      continue;
    }
    expect(html, `${address} description`).toMatch(/<meta name="description" content="[^"]{50,170}"/);
    // On the Careers page careers.js adds it, because each job has its own address
    if (address === "/careers/") expect(html, `${address} canonical`).not.toContain('rel="canonical"');
    else expect(html, `${address} canonical`).toContain(`<link rel="canonical" href="https://www.sctechconsultancy.com${address}"`);
    expect(sitemap, "sitemap.xml").toContain(address);
  }
  for (const address of sitemap) expect(pages, "sitemap.xml").toContain(address);
});

test("search engines are told the services are worldwide", () => {
  for (const address of pages) {
    const [, area] = read(address).match(/"areaServed": "([^"]*)"/) ?? [];
    if (area) expect(area, address).toBe("Worldwide");
  }
});

test("the menu, footer and browser protection are the same on every page", () => {
  const part = (html, start, end) => html.slice(html.indexOf(start), html.indexOf(end)).replaceAll('href="#', 'href="/#');
  const home = read("/");
  for (const address of pages) {
    const html = read(address);
    expect(part(html, "<header", "</header>"), `${address} menu`).toBe(part(home, "<header", "</header>"));
    expect(part(html, "<footer", "</footer>"), `${address} footer`).toBe(part(home, "<footer", "</footer>"));
    expect(html.match(/Content-Security-Policy" content="([^"]*)"/)[1], `${address} protection`)
      .toBe(home.match(/Content-Security-Policy" content="([^"]*)"/)[1]);
  }
});

test("every page asks for the same version of a shared file", () => {
  const versions = {};
  for (const address of pages) {
    const html = read(address);
    for (const link of [...attributes(html, "href"), ...attributes(html, "src")]) {
      const [file, version] = link.replace(/^\//, "").split("?v=");
      if (/\.(css|js)$/.test(file) && !file.startsWith("http")) (versions[file] ??= new Set()).add(version);
    }
  }
  for (const [file, found] of Object.entries(versions)) expect([...found], file).toHaveLength(1);
});
