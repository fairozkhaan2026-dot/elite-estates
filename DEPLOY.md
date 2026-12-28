# Putting Elite Estates online with Vercel

GitHub stores the files, and Vercel runs the website. Vercel reads its settings from `vercel.json`.

## 1. Make the upload folder

In a terminal in the `elite-estates` folder, run:

    npm run prepare-deploy

This fills `deploy/elite-estates` with only the files the website needs.
**Never upload the whole project.** It also holds about 400 MB of 3D work files.

## 2. Put it on GitHub

1. In your private `elite-estates` repository, choose **Add file**, then **Upload files**.
2. Open `deploy/elite-estates`, select everything **inside** it, and drag it onto the page.
3. Check that `vercel.json` has no folder name in front of it, then click **Commit changes**.

Files with the same name are replaced.

## 3. Start it on Vercel

1. On vercel.com, click **Add New**, then **Project**.
2. Import the `elite-estates` repository. If it is not listed, give Vercel access to that repository only.
3. Leave every setting as it is, and click **Deploy**.
4. Open the address it gives you. Try the 3D tour, on your phone too.

## 4. Make the contact form save messages (optional)

Vercel cannot keep files, so messages need a small database. Until you add one, the form tells visitors
honestly that their message was not saved.

1. In your Vercel project, open **Storage** and create an **Upstash Redis** database on the free plan.
2. Connect it to the `elite-estates` project. Vercel fills in the secret settings by itself.
3. Open **Deployments** and redeploy the newest one, so it picks up the settings.
4. Send a test message with the form. A reference number means it was saved.

To read messages, open the database from **Storage** and look at the list called `enquiries`.
Never copy its passwords or tokens into the website's files. No email is sent when a message arrives.

## Updating the website later

1. Change the files, and check them with `npm start` and `npm test`.
2. Run `npm run prepare-deploy`, then upload the files to GitHub again. Vercel updates the site by itself.
   If a check fails, the old version stays online.

## Using another host

Any host that runs Node.js can use `node server.js`. `render.yaml` has the settings for Render.

| Name | Meaning |
|---|---|
| `PORT` | Usually set by the host itself |
| `HOST` | Must be `0.0.0.0` online |
| `DATA_DIR` | Folder for saved messages. Choose one the host keeps |
| `TRUST_PROXY` | How many gateways stand in front of the site, usually `1` |

## Before real customers use it

- Vercel's free plan is meant for personal projects, so check its terms before business use.
- Replace the made-up homes, address, phone number and team details.
- Add your WhatsApp number in `public/js/config.js`.
- Add a privacy policy, email alerts and stronger spam protection.
