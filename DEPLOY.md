# Putting Elite Estates online

The website needs a host that can run Node.js, because `server.js` receives the contact form.
These steps use Render, which has a free plan. You need two free accounts: GitHub (stores the files)
and Render (runs the website).

## 1. Make the upload folder

In a terminal in this folder, run:

    npm run prepare-deploy

This creates `deploy/elite-estates` with only the files the website needs.
**Upload that folder, not the whole project.** The project also holds about 400 MB of 3D work files.

## 2. Put it on GitHub

1. On github.com, create a new **private** repository called `elite-estates`.
2. Choose **uploading an existing file**.
3. Open `deploy/elite-estates` on your computer, select everything **inside** it, and drag it onto the page.
4. Click **Commit changes**. `server.js` and `render.yaml` must be visible at the top level.

## 3. Start it on Render

1. On render.com, sign in and connect your GitHub account.
2. Click **New**, then **Blueprint**, and choose the `elite-estates` repository.
3. Check that the plan says **Free**, then confirm. Render reads the settings from `render.yaml`.
4. When it says the site is live, open the address it gives you.

## 4. Check the live website

- Open a property, then the 3D tour. Try it on your phone too.
- Send yourself a test message with the form.
- Look for the padlock beside the address.

## What the free plan does

- **It sleeps** after 15 minutes without visitors. The next visit takes about a minute to open.
- **It forgets form messages** each time it sleeps, restarts or is updated. That is fine for a demonstration,
  but not for real customers.

To keep messages, choose a paid Render plan with a disk. `render.yaml` shows which lines to change.
No email is sent when a message arrives, on any plan.

## Settings (for any host)

| Name | Meaning |
|---|---|
| `PORT` | Usually set by the host itself |
| `HOST` | Must be `0.0.0.0` online |
| `DATA_DIR` | Folder for saved messages. Choose one the host keeps |
| `TRUST_PROXY` | How many gateways stand in front of the site, usually `1`. Used to limit spam per visitor |

Start command: `node server.js`. Nothing needs to be installed.

Hosting made only for fixed files, such as GitHub Pages or an ordinary Netlify or Vercel upload,
will show the pages, but **the contact form will not work** there.

## Updating the website later

1. Change the files here, and check them with `npm start` and `npm test`.
2. Run `npm run prepare-deploy` again.
3. Upload the changed files to the same GitHub repository. Render updates the site by itself.

## Before real customers use it

- Replace the made-up homes, address, phone number and team details.
- Add your WhatsApp number in `public/js/config.js`.
- Add a privacy policy, email alerts and stronger spam protection.
- Remove the demonstration notes only when everything shown is real.
