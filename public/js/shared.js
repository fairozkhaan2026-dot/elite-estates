// Used by every page: header menu, WhatsApp links and property cards.
const Site = (() => {
  const byId = (id) => document.getElementById(id);
  const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
  const number = new Intl.NumberFormat("en-US");
  const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;
  const photoUrl = (photo, width) => `https://images.unsplash.com/photo-${photo}?auto=format&fit=crop&w=${width}&q=75`;
  // Fills in a photo in several sizes, so phones download a smaller one.
  function setPhoto(image, home, widths) {
    image.alt = home.alt;
    if (home.photo.startsWith("/")) { // a picture stored on this website
      image.srcset = [800, 1600].map((width) => `${home.photo}-${width}.webp ${width}w`).join(", ");
      image.src = `${home.photo}-800.webp`;
    } else {
      image.srcset = widths.map((width) => `${photoUrl(home.photo, width)} ${width}w`).join(", ");
      image.src = photoUrl(home.photo, widths[1]);
    }
  }
  const specsText = (home) => `${plural(home.beds, "bed")}, ${plural(home.baths, "bath")}, ${number.format(home.sqft)} sq ft`;

  // Makes an HTML element. Text is added safely, never as raw HTML.
  function make(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
  }

  // ---------- Header and mobile menu ----------
  const header = byId("site-header");
  if (header) setupHeader(); // the 3D tour page has its own header

  function setupHeader() {
    const menuButton = byId("menu-button");
    const nav = byId("site-nav");

    function updateHeader() {
      header.classList.toggle("solid", document.body.classList.contains("property-page") || window.scrollY > 40 || nav.classList.contains("open"));
    }
    function setMenu(open) {
      nav.classList.toggle("open", open);
      menuButton.setAttribute("aria-expanded", String(open));
      menuButton.textContent = open ? "Close" : "Menu";
      updateHeader();
    }
    menuButton.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
    nav.addEventListener("click", (event) => { if (event.target.closest("a")) setMenu(false); });
    document.addEventListener("click", (event) => {
      if (nav.classList.contains("open") && !header.contains(event.target)) setMenu(false);
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && nav.classList.contains("open")) {
        setMenu(false);
        menuButton.focus();
      }
    });
    window.matchMedia("(min-width: 761px)").addEventListener("change", () => setMenu(false));
    window.addEventListener("scroll", updateHeader, { passive: true });
    updateHeader();
  }

  // ---------- WhatsApp ----------
  function whatsappUrl(message) {
    return `https://wa.me/${SITE_CONFIG.whatsappNumber.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`;
  }
  document.querySelectorAll("[data-whatsapp]").forEach((link) => { link.href = whatsappUrl(SITE_CONFIG.whatsappMessage); });

  // ---------- Property cards ----------
  const homeUrl = (home) => `/property.html?id=${encodeURIComponent(home.id)}`;

  function createCard(home) {
    const card = make("li", "property-card");
    const photoBox = make("div", "card-photo");
    const photo = make("img");
    photo.loading = "lazy";
    photo.sizes = "(max-width: 560px) 100vw, (max-width: 1000px) 50vw, 430px";
    setPhoto(photo, home, [480, 800, 1200]);
    photoBox.append(photo);
    if (home.tour) photoBox.append(make("p", "card-badge", "3D tour"));
    const top = make("div", "card-top");
    top.append(make("p", "price", money.format(home.price)), make("p", "card-area", home.area));
    const details = make("a", "text-button", "View details");
    details.href = homeUrl(home);
    details.setAttribute("aria-label", `View details of ${home.title}`);
    card.append(photoBox, top, make("h3", "", home.title), make("p", "specs", specsText(home)), make("p", "card-summary", home.summary), details);
    return card;
  }

  return { byId, money, make, setPhoto, specsText, whatsappUrl, homeUrl, createCard };
})();
