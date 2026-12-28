// The rules for contact form messages. Used by server.js (your computer) and api/enquiries.js (Vercel).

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

module.exports = { validateEnquiry };
