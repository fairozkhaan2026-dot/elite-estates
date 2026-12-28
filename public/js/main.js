// The homepage: property search, contact form and animations.
(() => {
  const { byId, money, createCard } = Site;
  const nav = byId("site-nav");

  // Underline the menu link for the section on screen.
  const sectionWatcher = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const link = nav.querySelector(`a[href="#${entry.target.id}"]`);
      if (!link) continue;
      if (entry.isIntersecting) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    }
  }, { rootMargin: "-45% 0px -54% 0px" });
  document.querySelectorAll("main > section").forEach((section) => sectionWatcher.observe(section));

  // ---------- Property search ----------
  const areas = [...new Set(PROPERTIES.map((home) => home.area))].sort();
  byId("area-count").textContent = areas.length;
  document.querySelectorAll("[data-area-options]").forEach((select) => areas.forEach((area) => select.add(new Option(area, area))));
  document.querySelectorAll("[data-price-options]").forEach((select) =>
    [1000000, 2500000, 4000000, 5000000].forEach((price) => select.add(new Option(`Up to ${money.format(price)}`, price))));

  const filters = byId("filters");
  const areaFilter = byId("filter-area");
  const typeFilter = byId("filter-type");
  const priceFilter = byId("filter-price");
  const sortFilter = byId("filter-sort");
  const grid = byId("property-grid");
  const clearButton = byId("clear-filters");

  function showHomes() {
    const maxPrice = Number(priceFilter.value) || Infinity;
    const homes = PROPERTIES.filter((home) =>
      (!areaFilter.value || home.area === areaFilter.value) &&
      (!typeFilter.value || home.type === typeFilter.value) &&
      home.price <= maxPrice);
    if (sortFilter.value === "low") homes.sort((a, b) => a.price - b.price);
    if (sortFilter.value === "high") homes.sort((a, b) => b.price - a.price);
    grid.replaceChildren(...homes.map(createCard));
    byId("results-count").textContent = `Showing ${homes.length} of ${PROPERTIES.length} homes`;
    byId("no-results").hidden = homes.length > 0;
    clearButton.hidden = !(areaFilter.value || typeFilter.value || priceFilter.value);
  }
  filters.addEventListener("change", showHomes);
  filters.addEventListener("submit", (event) => event.preventDefault());
  clearButton.addEventListener("click", () => {
    areaFilter.value = typeFilter.value = priceFilter.value = "";
    showHomes();
    areaFilter.focus();
  });
  byId("hero-search").addEventListener("submit", (event) => {
    event.preventDefault();
    areaFilter.value = byId("hero-area").value;
    priceFilter.value = byId("hero-price").value;
    typeFilter.value = "";
    showHomes();
    byId("properties-title").focus({ preventScroll: true });
    byId("properties").scrollIntoView();
  });
  showHomes();

  // ---------- Contact form ----------
  const form = byId("contact-form");
  const contactForm = setupContactForm(form);

  // Opens the form with the topic chosen.
  function startMessage(topic, message) {
    contactForm.prefill(topic, message);
    form.elements.name.focus({ preventScroll: true });
    (window.innerWidth > 1000 ? byId("contact") : form).scrollIntoView();
  }
  document.querySelectorAll("[data-topic]").forEach((button) =>
    button.addEventListener("click", () => startMessage(button.dataset.topic, "")));

  // Coming from a property page: open the form with that home already mentioned.
  const askedHome = PROPERTIES.find((home) => home.id === new URLSearchParams(location.search).get("home"));
  if (askedHome) startMessage("buying", `I'd like to know more about ${askedHome.title} in ${askedHome.area}.`);
  // The cards are added after the page opens, so go to the linked section again.
  else if (location.hash.length > 1) byId(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });

  // ---------- Gentle appear-on-scroll ----------
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const revealWatcher = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("shown");
        revealWatcher.unobserve(entry.target);
      }
    }, { rootMargin: "0px 0px -8% 0px" });
    document.querySelectorAll(".reveal").forEach((element) => {
      element.classList.add("will-reveal");
      revealWatcher.observe(element);
    });
  }
})();
