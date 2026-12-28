// Automatic checks for the server. Run them with: npm test
const { test, before, after, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");
const { createServer } = require("../server.js");

const good = { name: "Test Visitor", email: "visitor@example.com", phone: "", topic: "buying", message: "Hello, I would like to visit a café home — thanks." };
let folder, dataFile, server, base;

before(async () => { folder = await fs.mkdtemp(path.join(os.tmpdir(), "elite-")); });
after(async () => { await fs.rm(folder, { recursive: true, force: true }); });
beforeEach(async () => {
  dataFile = path.join(folder, `${Math.random()}.jsonl`);
  server = createServer({ dataFile });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  base = `http://127.0.0.1:${server.address().port}`;
});
afterEach(async () => { server.closeAllConnections(); await new Promise((done) => server.close(done)); });

const post = (body, type = "application/json") =>
  fetch(`${base}/api/enquiries`, { method: "POST", headers: { "Content-Type": type }, body: typeof body === "string" ? body : JSON.stringify(body) });
const saved = async () => (await fs.readFile(dataFile, "utf8").catch(() => "")).trim().split("\n").filter(Boolean).map((line) => JSON.parse(line));
// fetch() tidies "../" away, so send the raw path to test it properly.
const rawStatus = (rawPath) => new Promise((resolve, reject) => {
  http.get({ host: "127.0.0.1", port: server.address().port, path: rawPath }, (res) => { res.resume(); resolve(res.statusCode); }).on("error", reject);
});

test("serves the homepage and its files", async () => {
  for (const file of ["/", "/css/styles.css", "/property.html", "/js/shared.js", "/js/property.js", "/js/main.js", "/js/contact-form.js", "/js/tour.js", "/tour.html", "/css/tour.css", "/js/config.js", "/js/properties.js", "/favicon.svg"]) {
    assert.equal((await fetch(base + file)).status, 200, file);
  }
});

test("saves a valid message exactly once", async () => {
  const response = await post(good);
  assert.equal(response.status, 201);
  const reply = await response.json();
  const records = await saved();
  assert.equal(records.length, 1);
  assert.equal(records[0].message, good.message);
  assert.equal(records[0].id.slice(0, 8).toUpperCase(), reply.reference);
});

test("rejects bad messages and saves nothing", async () => {
  const response = await post({ name: "", email: "nope", phone: "abc", topic: "x", message: "hi" });
  assert.equal(response.status, 422);
  assert.deepEqual(Object.keys((await response.json()).errors).sort(), ["email", "message", "name", "phone", "topic"]);
  assert.equal((await post("not json")).status, 400);
  assert.equal((await post("null")).status, 422);
  assert.equal((await post(good, "text/plain")).status, 415);
  assert.equal((await post({ ...good, message: "a".repeat(30000) })).status, 413);
  assert.deepEqual(await saved(), []);
});

test("limits repeated messages", async () => {
  for (let i = 0; i < 5; i++) assert.equal((await post(good)).status, 201);
  assert.equal((await post(good)).status, 429);
  assert.equal((await saved()).length, 5);
});

test("reports an error when a message cannot be saved", async (t) => {
  t.mock.method(console, "error", () => {});
  await fs.mkdir(dataFile); // a folder in the way makes saving fail
  assert.equal((await post(good)).status, 500);
});

test("never exposes private files", async () => {
  for (const bad of ["/../server.js", "/..%2fserver.js", "/..%5cserver.js", "/%2e%2e/data/enquiries.jsonl", "/data/enquiries.jsonl", "/server.js", "/missing.html"]) {
    assert.equal(await rawStatus(bad), 404, bad);
  }
  assert.equal(await rawStatus("/%00"), 400);
  assert.equal((await fetch(`${base}/api/enquiries`)).status, 405);
});

test("serves the 3D tour with the permissions it needs, and only there", async () => {
  const policy = async (file) => (await fetch(base + file)).headers.get("content-security-policy");
  assert.match(await policy("/tour.html"), /wasm-unsafe-eval/);
  assert.match(await policy("/tour.html"), /default-src 'self'/);
  assert.doesNotMatch(await policy("/"), /wasm-unsafe-eval|blob:/);
  const decoder = await fetch(base + "/vendor/three/addons/libs/draco/gltf/draco_decoder.wasm");
  assert.equal(decoder.headers.get("content-type"), "application/wasm");
});

test("every file of the 3D home exists and has the size the loading bar expects", async () => {
  const folder = "/tours/poolside-house";
  const sizes = await (await fetch(`${base}${folder}/files.json`)).json();
  assert.ok(sizes["house.glb"] > 0);
  for (const [name, size] of Object.entries(sizes)) {
    const response = await fetch(`${base}${folder}/${name}`);
    assert.equal(response.status, 200, name);
    assert.equal((await response.arrayBuffer()).byteLength, size, name);
  }
});

test("does not send a file again when the browser already has it", async () => {
  const first = await fetch(base + "/css/styles.css");
  const again = await fetch(base + "/css/styles.css", { headers: { "If-None-Match": first.headers.get("etag") } });
  assert.equal(again.status, 304);
});

test("counts messages per visitor behind a host's gateway, and cannot be tricked", async () => {
  const hosted = createServer({ dataFile, trustProxy: 1 });
  await new Promise((done) => hosted.listen(0, "127.0.0.1", done));
  const send = async (forwarded) => (await fetch(`http://127.0.0.1:${hosted.address().port}/api/enquiries`, {
    method: "POST", headers: { "Content-Type": "application/json", "X-Forwarded-For": forwarded }, body: JSON.stringify(good),
  })).status;
  try {
    for (let i = 0; i < 5; i++) assert.equal(await send(`10.0.0.${i}, 203.0.113.1`), 201); // the first part is faked
    assert.equal(await send("10.9.9.9, 203.0.113.1"), 429);
    assert.equal(await send("203.0.113.2"), 201); // someone else can still write
  } finally {
    hosted.closeAllConnections();
    await new Promise((done) => hosted.close(done));
  }
});

test("ignores a claimed visitor address when no gateway is trusted", async () => {
  const send = (i) => fetch(`${base}/api/enquiries`, { method: "POST", headers: { "Content-Type": "application/json", "X-Forwarded-For": `10.0.0.${i}` }, body: JSON.stringify(good) });
  for (let i = 0; i < 5; i++) assert.equal((await send(i)).status, 201);
  assert.equal((await send(9)).status, 429);
});

test("tells the host that the site is up", async () => {
  assert.equal((await fetch(`${base}/healthz`)).status, 200);
});
