# Elite Estates website

A demonstration website for a fictional real estate agency in San Diego.
Nothing needs to be installed except Node.js (version 20 or newer).

## Start the website

1. Open a terminal in this folder.
2. Run `npm start`
3. Open http://localhost:4180 in your browser.
4. Press Ctrl + C in the terminal to stop it.

Do not open `index.html` by double-clicking it. The design and the form need the server.

## What each file does

| File | Job |
|---|---|
| `public/index.html` | The words and structure of the page |
| `public/css/styles.css` | Colours, fonts and layout (colours are at the top) |
| `public/js/properties.js` | The homes: prices, photos and descriptions |
| `public/js/config.js` | Your WhatsApp number and message |
| `public/property.html` | The layout of each home's own page |
| `public/js/property.js` | Fills that page with the chosen home |
| `public/js/shared.js` | Header menu, WhatsApp links and property cards, used by both pages |
| `public/js/main.js` | Homepage search and filters |
| `public/js/contact-form.js` | The contact form, used on the homepage and in the 3D tour |
| `public/tour.html` | The full-screen 3D tour page |
| `public/css/tour.css` | The look of the tour's buttons and menus |
| `public/js/tour.js` | The 3D tour: camera path, looking around, rooms and hotspots |
| `public/tours/poolside-house/` | The 3D house itself (`house.glb`), its light and its pictures |
| `public/vendor/three/` | Three.js, the free tool that draws 3D in the browser. Do not edit it |
| `server.js` | Sends the page to the browser and saves form messages |
| `DEPLOY.md` | How to put the website online |
| `vercel.json` | Settings for Vercel, the web host |
| `api/enquiries.js` | Receives form messages on Vercel |
| `lib/enquiry-rules.js` | The rules for form messages |
| `render.yaml` | Settings for Render, another host |
| `test/server.test.js` | Automatic checks. Run them with `npm test` |

## Common changes

- **WhatsApp:** put your number in `public/js/config.js`, digits only, with the country code.
- **Phone, email, address and opening hours:** edit the Contact section in `public/index.html`. The current ones are made up.
- **Homes:** edit `public/js/properties.js`.

Save the file, then refresh the browser. Restart the server only if you change `server.js`.

## The 3D tour

The Poolside House is a made-up home. It was designed for this website in Blender, a free 3D program,
and has a "3D tour" label. The other homes have photos only.

- **The walk:** `WALK` in `public/js/tour.js` lists where the visitor stands and looks, in metres.
- **Room names and buttons:** `ROOMS` in the same file.
- **Adding a tour to another home:** you need a 3D model of that home. Photos cannot be turned into a real walkthrough.

The `3d/` folder holds the scripts that made the house, in order from 1 to 7. The website does not need
that folder to run. You only need it, and Blender, to change the house. Each script explains itself at the top.

Furniture, plants and most materials come from Poly Haven (polyhaven.com), which gives them away free
under the CC0 licence, also for business use. Three.js is free under the MIT licence.

## Where form messages go

On your computer, each message is added as one line in `data/enquiries.jsonl`. Visitors cannot open that file.
No email is sent. Keep the file private, because it holds people's contact details.
On Vercel, messages need a database. See `DEPLOY.md`.

## Before using it for a real business

- Remove the fictional 3D home, or keep it clearly marked as a demonstration.
- Replace the example homes, company details and contact details.
- Remove the "demonstration website" notes in the contact form and footer.
- Put it online by following `DEPLOY.md`.
- Add email alerts, a privacy policy and spam protection.
- Photos load from Unsplash and fonts from Google, so both need an internet connection.
