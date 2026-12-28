// The contact form, used on the homepage and inside the 3D tour.
// It checks the answers, sends them to the server and reports what really happened.
function setupContactForm(form) {
  const { byId } = Site;
  const status = byId("form-status");
  const sendButton = byId("send-button");
  const fields = ["name", "email", "phone", "topic", "message"];
  let suggestedMessage = "";

  // Fills in the topic and message. Never replaces something the visitor typed.
  function prefill(topic, message) {
    form.elements.topic.value = topic;
    showFieldError("topic", "");
    const box = form.elements.message;
    if (!box.value.trim() || box.value === suggestedMessage) {
      box.value = suggestedMessage = message;
      showFieldError("message", "");
    }
    setStatus("");
  }

  function setStatus(text, failed = false) {
    status.textContent = text;
    status.classList.toggle("failed", failed);
  }
  function showFieldError(name, text) {
    byId(`${name}-error`).textContent = text;
    if (text) form.elements[name].setAttribute("aria-invalid", "true");
    else form.elements[name].removeAttribute("aria-invalid");
  }
  function showErrors(errors) {
    fields.forEach((name) => showFieldError(name, errors[name] || ""));
    const first = fields.find((name) => errors[name]);
    if (first) form.elements[first].focus();
  }
  // Same rules as validateEnquiry in server.js. The server always has the final say.
  function checkForm(values) {
    const errors = {};
    const digits = values.phone.replace(/\D/g, "").length;
    if (values.name.length < 2) errors.name = "Enter your name (2 to 100 characters).";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) errors.email = "Enter an email address like name@example.com.";
    if (values.phone && (!/^[\d\s()+.-]+$/.test(values.phone) || digits < 7 || digits > 15)) errors.phone = "Enter a phone number with 7 to 15 digits, or leave this empty.";
    if (!values.topic) errors.topic = "Choose what you need help with.";
    if (values.message.length < 10) errors.message = "Write a message of 10 to 3,000 characters.";
    return errors;
  }

  form.addEventListener("input", (event) => { if (fields.includes(event.target.name)) showFieldError(event.target.name, ""); });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (sendButton.disabled) return;
    const values = Object.fromEntries(fields.map((name) => [name, form.elements[name].value.trim()]));
    const errors = checkForm(values);
    showErrors(errors);
    setStatus("");
    if (Object.keys(errors).length) return;

    sendButton.disabled = true;
    sendButton.textContent = "Sending…";
    try {
      const response = await fetch(form.action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
        signal: AbortSignal.timeout(15000),
      });
      const reply = await response.json().catch(() => ({}));
      if (response.status === 201 && reply.saved) {
        form.reset();
        suggestedMessage = "";
        setStatus(`Your message was saved. Reference: ${reply.reference}.`);
      } else if (response.status === 422 && reply.errors) {
        showErrors(reply.errors);
      } else {
        setStatus(reply.error || "Your message was not saved. Please try again.", true);
      }
    } catch {
      setStatus("We couldn’t confirm that your message was saved. Check that the website’s server is running, then try again.", true);
    } finally {
      sendButton.disabled = false;
      sendButton.textContent = "Send message";
    }
  });
  return { prefill };
}
