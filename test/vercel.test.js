// Automatic checks for the Vercel version of the contact form. They use a pretend database, never a real one.
const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const handler = require("../api/enquiries.js");
const { createServer } = require("../server.js");

const good = { name: "Test Visitor", email: "visitor@example.com", phone: "", topic: "buying", message: "Hello, I would like to visit a café home — thanks." };
const NAMES = ["KV_REST_API_URL", "KV_REST_API_TOKEN", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"];
let fake, saved, counts, broken;

before(async () => {
  fake = http.createServer(async (req, res) => {
    let body = "";
    for await (const part of req) body += part;
    if (broken || req.url !== "/pipeline" || req.headers.authorization !== "Bearer test-token") { res.statusCode = 401; return res.end("{}"); }
    res.end(JSON.stringify(JSON.parse(body).map(([name, key, value]) => {
      if (name === "INCR") return { result: (counts[key] = (counts[key] || 0) + 1) };
      if (name === "RPUSH") return { result: saved.push(JSON.parse(value)) };
      return { result: 1 };
    })));
  });
  await new Promise((done) => fake.listen(0, "127.0.0.1", done));
});
after(() => { fake.closeAllConnections(); fake.close(); });
beforeEach(() => {
  saved = []; counts = {}; broken = false;
  NAMES.forEach((name) => delete process.env[name]);
  process.env.KV_REST_API_URL = `http://127.0.0.1:${fake.address().port}`;
  process.env.KV_REST_API_TOKEN = "test-token";
});

// Calls the form the way Vercel does, with the message already read.
async function send(body, { method = "POST", type = "application/json", address = "203.0.113.1" } = {}) {
  const req = { method, headers: { "content-type": type, "x-forwarded-for": address }, get body() { return typeof body === "string" ? JSON.parse(body) : body; } };
  const res = { headers: {}, setHeader(name, value) { this.headers[name] = value; }, end(text) { this.text = text; } };
  await handler(req, res);
  return { status: res.statusCode, body: JSON.parse(res.text) };
}

test("Vercel: saves a valid message exactly once", async () => {
  const reply = await send(good);
  assert.equal(reply.status, 201);
  assert.equal(saved.length, 1);
  assert.equal(saved[0].message, good.message);
  assert.equal(saved[0].id.slice(0, 8).toUpperCase(), reply.body.reference);
});

test("Vercel: never claims a message was saved without a database", async () => {
  NAMES.forEach((name) => delete process.env[name]);
  const reply = await send(good);
  assert.equal(reply.status, 503);
  assert.equal(reply.body.saved, undefined);
  assert.match(reply.body.error, /not saved/);
});

test("Vercel: reports an error when the database fails", async (t) => {
  t.mock.method(console, "error", () => {});
  broken = true;
  assert.equal((await send(good)).status, 500);
});

test("Vercel: rejects bad messages and saves nothing", async () => {
  assert.equal((await send({ name: "" })).status, 422);
  assert.equal((await send("not json")).status, 400);
  assert.equal((await send(undefined)).status, 422);
  assert.equal((await send(good, { type: "text/plain" })).status, 415);
  assert.equal((await send({ ...good, message: "a".repeat(30000) })).status, 413);
  assert.equal((await send(undefined, { method: "GET" })).status, 405);
  assert.equal(saved.length, 0);
});

test("Vercel: limits repeated messages from each visitor", async () => {
  for (let i = 0; i < 5; i++) assert.equal((await send(good)).status, 201);
  assert.equal((await send(good)).status, 429);
  assert.equal((await send(good, { address: "203.0.113.2" })).status, 201);
});

test("Vercel: uses the same browser safety rules as server.js", async () => {
  const { headers } = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "vercel.json"), "utf8"));
  const server = createServer();
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  try {
    for (const page of ["/index.html", "/tour.html", "/property.html"]) {
      const real = (await fetch(`http://127.0.0.1:${server.address().port}${page}`)).headers;
      const rules = headers.filter((rule) => new RegExp(`^${rule.source}$`).test(page)).flatMap((rule) => rule.headers);
      assert.equal(rules.length, 3, page);
      for (const { key, value } of rules) assert.equal(value, real.get(key), `${page} ${key}`);
    }
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
