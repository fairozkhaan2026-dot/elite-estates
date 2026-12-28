// The property detail page. The home is chosen by the address, for example
// /property.html?id=la-jolla-pavilion
(() => {
  const { byId, money, make, setPhoto, whatsappUrl, createCard } = Site;
  const home = PROPERTIES.find((item) => item.id === new URLSearchParams(location.search).get("id"));

  if (!home) {
    document.title = "Home not found | Elite Estates";
    byId("property-missing").hidden = false;
    return;
  }

  document.title = `${home.title}, ${home.area} | Elite Estates`;
  const photo = byId("property-photo");
  photo.sizes = "(max-width: 1360px) 100vw, 1250px";
  setPhoto(photo, home, [800, 1400, 2200]);
  byId("property-area").textContent = `${home.area}, San Diego`;
  byId("property-title").textContent = home.title;
  byId("property-summary").textContent = home.summary;
  byId("property-description").textContent = home.description;
  byId("property-features").replaceChildren(...home.features.map((feature) => make("li", "", feature)));
  byId("property-price").textContent = money.format(home.price);

  const facts = [["Type", home.type], ["Beds", home.beds], ["Baths", home.baths], ["Size", `${home.sqft.toLocaleString("en-US")} sq ft`]];
  byId("property-facts").replaceChildren(...facts.map(([label, value]) => {
    const row = make("div");
    row.append(make("dt", "", label), make("dd", "", String(value)));
    return row;
  }));
  byId("property-ask").href = `/?home=${encodeURIComponent(home.id)}`;
  byId("property-whatsapp").href = whatsappUrl(`Hello Elite Estates, I'd like to know more about ${home.title} in ${home.area} (${money.format(home.price)}).`);

  if (home.tour) {
    byId("property-tour").href = `/tour.html?id=${encodeURIComponent(home.id)}`;
    byId("property-tour-box").hidden = false;
    byId("property-demo-note").textContent = "This home is fictional. The picture and the tour show a 3D model made for this demonstration website.";
  }

  // Suggest the three homes closest in price.
  const others = PROPERTIES.filter((item) => item !== home)
    .sort((a, b) => Math.abs(a.price - home.price) - Math.abs(b.price - home.price)).slice(0, 3);
  byId("more-grid").append(...others.map(createCard));
  byId("more-homes").hidden = false;
  byId("property").hidden = false;
})();
