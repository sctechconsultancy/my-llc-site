// Serves the site's files on this computer, the way GitHub Pages does
const http = require("http");
const fs = require("fs");
const path = require("path");

const site = path.join(__dirname, "..");
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".xml": "application/xml",
  ".txt": "text/plain",
};

http.createServer((request, response) => {
  let file = path.join(site, decodeURIComponent(request.url.split("?")[0]));
  if (request.url.split("?")[0].endsWith("/")) file = path.join(file, "index.html");
  let status = 200;
  if (!file.startsWith(site) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    file = path.join(site, "404.html");
    status = 404;
  }
  response.writeHead(status, { "Content-Type": types[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(response);
}).listen(Number(process.argv[2]), "127.0.0.1");
