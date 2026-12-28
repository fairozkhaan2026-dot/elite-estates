// Elite Estates web server.
// It does two jobs:
//   1. Sends the files in /public (the website) to the browser.
//   2. Receives contact form messages and saves them in data/enquiries.jsonl.
// It uses only features built into Node.js, so there is nothing to install.

const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const zlib = require("node:zlib");
const { randomUUID } = require("node:crypto");
const { promisify } = require("node:util");

const gzip = promisify(zlib.gzip);
const PUBLIC_DIR = path.join(__dirname, "public");
const MAX_BODY_BYTES = 20_000;
const RATE_LIMIT = 5; // messages allowed per visitor...
const RATE_WINDOW_MS = 10 * 60 * 1000; // ...every 10 minutes

const FILE_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".json": "application/json; charset=utf-8",
  ".glb": "model/gltf-binary",
  ".wasm": "application/wasm",
};

// Browser safety rules: only load things from the places this site uses.
const SECURITY_HEADERS = {
  "Content-Security-Policy":
    "default-src 'self'; img-src 'self' https://images.unsplash.com; " +
    "style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; " +
    "base-uri 'none'; form-action 'self'; frame-ancestors 'self'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
};

// The 3D tour also needs to unpack its compressed model, which uses WebAssembly and a background worker.
const TOUR_POLICY =
  SECURITY_HEADERS["Content-Security-Policy"].replace("img-src 'self'", "img-src 'self' blob:") +
  "; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self' blob:";

const TOPICS = ["buying", "selling", "management", "valuation", "other"];

// Checks a message. Returns the cleaned values and any problems found.
// The browser checks too, but browser checks can be bypassed, so this one counts.
function validateEnquiry(input) {
  const source = input && typeof input === "object" ? input : {};
  const text = (key) => (typeof source[key] === "string" ? source[key].trim() : "");
  const values = {
    name: text("name"),
    email: text("email"),
    phone: text("phone"),
    topic: text("topic"),
    message: text("message"),
  };
  const errors = {};
  if (values.name.length < 2 || values.name.length > 100) {
    errors.name = "Enter your name (2 to 100 characters).";
  }
  if (values.email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
    errors.email = "Enter an email address like name@example.com.";
  }
  const digits = values.phone.replace(/\D/g, "").length;
  if (values.phone && (!/^[\d\s()+.-]+$/.test(values.phone) || digits < 7 || digits > 15)) {
    errors.phone = "Enter a phone number with 7 to 15 digits, or leave this empty.";
  }
  if (!TOPICS.includes(values.topic)) {
    errors.topic = "Choose what you need help with.";
  }
  if (values.message.length < 10 || values.message.length > 3000) {
    errors.message = "Write a message of 10 to 3,000 characters.";
  }
  return { values, errors };
}

function sendJson(res, status, body) {
  res.writeHead(status, { ...SECURITY_HEADERS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    // Keep reading past the limit without storing, so the reply can still be sent.
    if (size <= MAX_BODY_BYTES) chunks.push(chunk);
  }
  return size > MAX_BODY_BYTES ? null : Buffer.concat(chunks).toString("utf8");
}

// On a web host, visitors arrive through the host's own gateway ("proxy"), which adds their address to a header.
// trustProxy is how many gateways to trust. Only the last ones count, because visitors can fake the earlier ones.
function visitorAddress(req, trustProxy) {
  const list = trustProxy ? (req.headers["x-forwarded-for"] || "").split(",").map((part) => part.trim()).filter(Boolean) : [];
  return list[Math.max(0, list.length - trustProxy)] || req.socket.remoteAddress || "unknown";
}

function createServer({ dataFile = path.join(__dirname, "data", "enquiries.jsonl"), trustProxy = 0 } = {}) {
  const compressed = new Map(); // compressed copies of text files, so each one is only squeezed once
  const recent = new Map(); // visitor address -> times of recent messages

  function isRateLimited(address) {
    const now = Date.now();
    for (const [key, times] of recent) {
      const kept = times.filter((time) => now - time < RATE_WINDOW_MS);
      if (kept.length) recent.set(key, kept);
      else recent.delete(key);
    }
    return (recent.get(address) || []).length >= RATE_LIMIT;
  }

  async function handleEnquiry(req, res) {
    if (!(req.headers["content-type"] || "").startsWith("application/json")) {
      req.resume();
      return sendJson(res, 415, { error: "Messages must be sent as JSON." });
    }
    const body = await readBody(req);
    if (body === null) return sendJson(res, 413, { error: "That message is too long." });

    let input;
    try {
      input = JSON.parse(body);
    } catch {
      return sendJson(res, 400, { error: "The message could not be read." });
    }

    const { values, errors } = validateEnquiry(input);
    if (Object.keys(errors).length) return sendJson(res, 422, { errors });

    const address = visitorAddress(req, trustProxy);
    if (isRateLimited(address)) {
      return sendJson(res, 429, { error: "Too many messages sent. Please wait 10 minutes and try again." });
    }
    recent.set(address, [...(recent.get(address) || []), Date.now()]);

    const record = { id: randomUUID(), receivedAt: new Date().toISOString(), ...values };
    await fs.mkdir(path.dirname(dataFile), { recursive: true });
    await fs.appendFile(dataFile, JSON.stringify(record) + "\n", "utf8");
    // Only reached if the save above worked.
    return sendJson(res, 201, { saved: true, reference: record.id.slice(0, 8).toUpperCase() });
  }

  async function handleFile(req, res, pathname) {
    const filePath = path.resolve(PUBLIC_DIR, "." + (pathname === "/" ? "/index.html" : pathname));
    const type = FILE_TYPES[path.extname(filePath).toLowerCase()];
    // Never serve anything outside /public (this protects the saved messages).
    if (!filePath.startsWith(PUBLIC_DIR + path.sep) || !type) return sendNotFound(req, res);
    let file, tag;
    try {
      const info = await fs.stat(filePath);
      tag = `"${info.size.toString(36)}-${Math.floor(info.mtimeMs).toString(36)}"`;
      // The browser already has this exact file, so there is no need to send it again.
      if (req.headers["if-none-match"] === tag) {
        res.writeHead(304, { ...SECURITY_HEADERS, ETag: tag, "Cache-Control": "no-cache" });
        return res.end();
      }
      file = await fs.readFile(filePath);
    } catch (error) {
      if (["ENOENT", "EISDIR", "ENOTDIR"].includes(error.code)) return sendNotFound(req, res);
      throw error;
    }
    const headers = { ...SECURITY_HEADERS, "Content-Type": type, ETag: tag, "Cache-Control": "no-cache" };
    if (path.basename(filePath) === "tour.html") headers["Content-Security-Policy"] = TOUR_POLICY;
    // Text files shrink a lot when compressed. Pictures are already compressed.
    if (/^text|svg|json|wasm/.test(type)) {
      headers.Vary = "Accept-Encoding";
      if (/\bgzip\b/.test(req.headers["accept-encoding"] || "")) {
        if (compressed.get(filePath)?.tag !== tag) compressed.set(filePath, { tag, data: await gzip(file) });
        file = compressed.get(filePath).data;
        headers["Content-Encoding"] = "gzip";
      }
    }
    headers["Content-Length"] = file.length;
    res.writeHead(200, headers);
    res.end(req.method === "HEAD" ? undefined : file);
  }

  function sendNotFound(req, res) {
    const page =
      '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">' +
      '<title>Page not found</title><h1>Page not found</h1><p><a href="/">Go to the Elite Estates homepage</a></p></html>';
    res.writeHead(404, { ...SECURITY_HEADERS, "Content-Type": "text/html; charset=utf-8" });
    res.end(req.method === "HEAD" ? undefined : page);
  }

  return http.createServer(async (req, res) => {
    try {
      // Tell browsers to always use the secure address, once the host provides one.
      if (trustProxy && req.headers["x-forwarded-proto"] === "https") res.setHeader("Strict-Transport-Security", "max-age=31536000");
      let pathname;
      try {
        pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
        if (pathname.includes("\0")) throw new Error("Bad path");
      } catch {
        return sendJson(res, 400, { error: "Bad address." });
      }
      if (pathname === "/api/enquiries") {
        if (req.method === "POST") return await handleEnquiry(req, res);
        res.setHeader("Allow", "POST");
        return sendJson(res, 405, { error: "This address only accepts new messages." });
      }
      if (pathname === "/healthz") return sendJson(res, 200, { ok: true }); // web hosts ask this to see if the site is up
      if (req.method !== "GET" && req.method !== "HEAD") {
        res.setHeader("Allow", "GET, HEAD");
        return sendJson(res, 405, { error: "Method not allowed." });
      }
      return await handleFile(req, res, pathname);
    } catch (error) {
      console.error("Request failed:", error);
      if (!res.headersSent) sendJson(res, 500, { error: "Something went wrong on the server. Your message was not saved." });
      else res.destroy();
    }
  });
}

// Start only when run directly with "node server.js" (the tests start their own copy).
// On a web host, these settings are filled in on the host's website (see DEPLOY.md):
//   PORT         set by most hosts by themselves
//   HOST         0.0.0.0 accepts visitors from the internet. Without it, only this computer can visit
//   DATA_DIR     folder for saved messages. It must be one the host keeps
//   TRUST_PROXY  how many gateways the host puts in front of the site, usually 1
if (require.main === module) {
  const port = Number(process.env.PORT) || 4180;
  const host = process.env.HOST || "127.0.0.1";
  const dataDir = path.resolve(process.env.DATA_DIR || path.join(__dirname, "data"));
  const trustProxy = Math.max(0, Math.floor(Number(process.env.TRUST_PROXY)) || 0);
  const server = createServer({ dataFile: path.join(dataDir, "enquiries.jsonl"), trustProxy });
  server.on("error", (error) => {
    console.error(error.code === "EADDRINUSE" ? `Port ${port} is already in use. Is the website already running?` : error);
    process.exit(1);
  });
  server.listen(port, host, () => {
    console.log(host === "127.0.0.1" ? `Elite Estates is running at http://localhost:${port}` : `Elite Estates is running on ${host}, port ${port}`);
    console.log(`Messages are saved in ${dataDir}`);
    if (host === "127.0.0.1") console.log("Press Ctrl + C to stop it.");
  });
  // Hosts send this before an update. Finish what is in progress, then stop.
  process.on("SIGTERM", () => {
    server.close(() => process.exit(0));
    server.closeIdleConnections();
    setTimeout(() => process.exit(0), 8000).unref();
  });
}

module.exports = { createServer, validateEnquiry };
