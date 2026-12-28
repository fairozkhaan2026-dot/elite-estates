// Receives contact form messages when the website runs on Vercel. (On your computer, server.js does this job.)
// Vercel cannot keep files, so messages go to an Upstash Redis database connected in the Vercel dashboard.
// Until one is connected, visitors are told honestly that their message was not saved.

const { randomUUID } = require("node:crypto");
const { validateEnquiry } = require("../lib/enquiry-rules.js");

const RATE_LIMIT = 5; // messages allowed per visitor...
const RATE_WINDOW_SECONDS = 10 * 60; // ...every 10 minutes
const MAX_BODY_BYTES = 20_000;

// Sends commands to the database and returns their answers. Fails if any command failed.
async function database(commands) {
  // Vercel fills these in by itself when the database is connected.
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  const response = await fetch(`${url.replace(/\/$/, "")}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(commands),
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error(`The database answered with status ${response.status}`);
  const answers = await response.json();
  const failed = answers.find((answer) => answer.error);
  if (failed) throw new Error(`The database refused a command: ${failed.error}`);
  return answers.map((answer) => answer.result);
}

const isConnected = () =>
  Boolean((process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN) || (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN));

module.exports = async function handler(req, res) {
  const reply = (status, body) => {
    res.statusCode = status;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.end(JSON.stringify(body));
  };
  try {
    if (req.method !== "POST") {
      res.setHeader("Allow", "POST");
      return reply(405, { error: "This address only accepts new messages." });
    }
    if (!(req.headers["content-type"] || "").startsWith("application/json")) {
      return reply(415, { error: "Messages must be sent as JSON." });
    }
    let input;
    try {
      input = req.body; // Vercel reads the message here, and fails if it is not proper JSON.
    } catch {
      return reply(400, { error: "The message could not be read." });
    }
    if (Buffer.byteLength(JSON.stringify(input ?? null)) > MAX_BODY_BYTES) return reply(413, { error: "That message is too long." });

    const { values, errors } = validateEnquiry(input);
    if (Object.keys(errors).length) return reply(422, { errors });
    if (!isConnected()) {
      return reply(503, { error: "This demonstration site can’t receive messages yet. Your message was not saved." });
    }

    // Vercel writes this address itself, so visitors cannot fake it.
    const key = `rate:${req.headers["x-forwarded-for"] || "unknown"}`;
    const [count] = await database([["INCR", key], ["EXPIRE", key, RATE_WINDOW_SECONDS, "NX"]]);
    if (count > RATE_LIMIT) return reply(429, { error: "Too many messages sent. Please wait 10 minutes and try again." });

    const record = { id: randomUUID(), receivedAt: new Date().toISOString(), ...values };
    await database([["RPUSH", "enquiries", JSON.stringify(record)]]);
    // Only reached if the save above worked.
    return reply(201, { saved: true, reference: record.id.slice(0, 8).toUpperCase() });
  } catch (error) {
    console.error("Request failed:", error.message);
    return reply(500, { error: "Something went wrong on the server. Your message was not saved." });
  }
};
