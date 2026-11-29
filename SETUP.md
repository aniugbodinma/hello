# Set up the job search survey

The survey lives at **https://dinmaaniugbo.com/jobsearch** after this update is merged. The homepage stays as it is.

The website is a simple page, so it cannot store answers by itself. Three other pieces do that work:

1. A **Google Sheet** holds each response.
2. A small Google program (called **Apps Script**) adds each new row to that sheet.
3. A **Cloudflare Worker** receives the form, turns a voice note into text, and passes the row to Google.

You do not need to write code. You copy, paste, and check the result at the end of each part.

Do the parts in order. You can do Parts 1 to 4 before the survey page is merged. Part 5 is last, after the page is on the site.

Keep two things private. Never paste them into the website, into GitHub, or into an email:

- The OpenAI key
- The long password you invent in Part 2 (you will put that same password in Google and in Cloudflare)

The Cloudflare address you paste in Part 5 is not private. The survey page needs it.

---

## Part 1. Create the Google Sheet

1. Open [Google Sheets](https://sheets.google.com) and sign in with the Google account you want to own the responses.
2. Click **Blank spreadsheet**.
3. Name it `Job search survey`. Click the title in the top left and type the name.
4. Leave the grid empty. The column titles are added for you in Part 2.
5. Look at the address bar. It looks like this:

   `https://docs.google.com/spreadsheets/d/1AbCDefghijkLMNOPQRstuvwxyz/edit`

6. Copy the long part between `/d/` and `/edit`. That is the sheet id. Paste it into a note for the next part. Do not share the spreadsheet. People do not need access to the sheet to submit the form.

The columns will be:

| Timestamp | Email | Country | Stage | Transcript | Typed answers | Pay answer | First name | Last name | Frustration voice note | Help voice note |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |

- **Transcript** is the text from a voice note. The recording itself is saved as an audio file in a private Drive folder called "Survey voice notes", and the last two columns link to it. If a transcription ever fails, you can still listen.
- **Typed answers** is anything they typed.
- The time is in UTC. In the UK that is the same as GMT, and one hour behind British Summer Time.

---

## Part 2. Add the Apps Script

This is the program that writes each row.

1. In the spreadsheet, click **Extensions**, then **Apps Script**. A new tab opens.
2. If you see a file called `Code.gs` with a sample function, select all of that sample and delete it.
3. On GitHub, open `apps-script/Code.gs` in this project. Select all of it, copy it, and paste it into the Apps Script editor.
4. Click the save icon (or press Ctrl+S, or Cmd+S on a Mac).
5. Click the gear icon on the left, **Project settings**.
6. Under **Script properties**, click **Add script property**. Add these two. The names must match exactly.

   | Property | Value |
   | --- | --- |
   | `SHEET_ID` | The long id you copied from the sheet address |
   | `WEBHOOK_SECRET` | A password you invent. At least 20 characters, mixing letters and numbers. |

   Example of the *shape* of the password. Do not use this one: `kite-forest-92-lamp-moon-441`

   Use a password you have never used for email or banking. You will paste this same password into Cloudflare in Part 4. Keep it in a note until then, then delete the note.

7. Click **Save script properties**.
8. Go back to the code (the **Editor** tab, the `< >` icon).
9. At the top, the function menu should say `checkSetup`. If it says something else, open the menu and choose `checkSetup`.
10. Click **Run**.
11. Google will ask for permission. Click **Review permissions**, choose your Google account, then click **Advanced** and **Go to Job search survey (unsafe)**. The wording varies a little. This warning is normal. The program is yours, and it only adds rows to your own sheet. Click **Allow**.
12. Look at the log at the bottom of the editor. It should say `Ready`. If it shows a red error, the message tells you which property to fix. Fix it and click **Run** again.

### Publish the program

1. Click **Deploy**, then **New deployment**.
2. Next to "Select type", click the gear and choose **Web app**.
3. Fill in the form:
   - Description: `Survey intake`
   - Execute as: **Me**
   - Who has access: **Anyone**
4. **Anyone** is the important choice. Do not choose "Anyone with a Google account". The Worker is not signed in to Google, so that choice would reject every answer.
5. Click **Deploy**. If Google asks for permission again, allow it the same way as before.
6. Copy the **Web app URL**. It starts with `https://script.google.com/macros/s/` and ends with `/exec`. Keep this private, in the same note as the password. You need it for Part 4. Do not use a URL that ends in `/dev`.

Opening that address in a browser should show: "This address receives survey answers. It does not show them." If you see a Google sign-in page, the access setting is wrong. Edit the deployment and set **Who has access** to **Anyone**.

If you change `Code.gs` later, the live program does not update on its own. Click **Deploy**, then **Manage deployments**, then the pencil icon. Set **Version** to **New version**, then **Deploy**. The web app URL stays the same.

---

## Part 3. Get an OpenAI key and add about $5

This is separate from ChatGPT. A ChatGPT Plus subscription does not pay for the survey. Voice notes use the OpenAI developer platform.

1. Open [platform.openai.com](https://platform.openai.com/signup) and create an account, or sign in.
2. Open **Settings**, then **Billing**. Add a payment method and add about **$5** of credit. The button may say "Add to credit balance". Five dollars is enough for well over a thousand minutes of voice notes. You can add more later.
3. Open [API keys](https://platform.openai.com/api-keys).
4. Click **Create new secret key**. Name it `Dinma survey`.
5. Copy the key immediately. OpenAI shows it only once. It starts with `sk-`. Put it in the same private note. You will paste it into Cloudflare next.
6. Do not paste this key into GitHub, the website, a screenshot, or an email.

The survey uses OpenAI's Whisper model, `whisper-1`. OpenAI has said that model will stop working on **26 February 2027**. You do not need to change anything now. Before that date, someone technical can change one line in `worker/src/index.js` from `whisper-1` to `gpt-transcribe`, then deploy the Worker again.

---

## Part 4. Deploy the Cloudflare Worker and add the secrets

Cloudflare runs the small program that sits between the website and Google. The free plan is enough. You do not need to buy a domain, and you do not move dinmaaniugbo.com to Cloudflare.

1. Create a free account at [dash.cloudflare.com/sign-up](https://dash.cloudflare.com/sign-up).
2. Open the dashboard. In the left menu, open **Workers & Pages**. It may sit under **Compute**.
3. Click **Create**, then **Create Worker** or **Start with Hello World**. Either is fine.
4. Name the Worker `dinma-job-search-survey`. Click **Deploy**.
5. Open the Worker and click **Edit code**.
6. Select all of the sample code in the editor and delete it.
7. On GitHub, open `worker/src/index.js`. Select the whole file, copy it, and paste it into the Cloudflare editor. Do not paste only part of the file.
8. Click **Deploy** and wait until it confirms the version is saved.
9. Open the Worker URL. It looks like `https://dinma-job-search-survey.YOURNAME.workers.dev`. You should see one sentence saying the survey endpoint is running. If you still see "Hello world", the new code is not deployed. Repeat from step 5.
10. Copy that Worker URL into your note. This is the address you will paste into the website in Part 5.
11. In the Worker, open **Settings**, then **Variables and Secrets**, then **Add**. Add three secrets. Choose type **Secret** each time, not "Text". The names must match exactly, including capitals.

    | Variable name | Value |
    | --- | --- |
    | `OPENAI_API_KEY` | The key from Part 3, starting with `sk-` |
    | `APPS_SCRIPT_URL` | The web app URL from Part 2, ending in `/exec` |
    | `APPS_SCRIPT_SECRET` | The same password as `WEBHOOK_SECRET` in Part 2 |

12. Click **Deploy** after adding them. If the button only lets you add one at a time, add one, deploy, then add the next.

The password is stored by Cloudflare in encrypted form. After you save it, the dashboard will not show it again. That is expected. The website never sees the OpenAI key or the password.

### If someone technical deploys it for you

From the `worker` folder, after [installing Node.js](https://nodejs.org):

```bash
npx wrangler login
npx wrangler deploy
npx wrangler secret put OPENAI_API_KEY
npx wrangler secret put APPS_SCRIPT_URL
npx wrangler secret put APPS_SCRIPT_SECRET
```

Each `secret put` command asks for the value. Paste it, then press Enter. Nothing is printed back, which is normal. Do not put the real values in `wrangler.toml` or in `.dev.vars` if that file might be uploaded to GitHub.

---

## Part 4b. Connect Kit (welcome email and newsletter)

When someone sends the survey, the Worker saves their answers to the sheet first, then adds them to Kit with their first name and a tag. A Kit automation on that tag sends your welcome email straight away.

1. In Kit, open **Grow → Subscribers**, then **Create a tag**. Name it `Survey`.
2. Open the tag. The number at the end of the page address is the **tag ID** (for example `.../tags/1234567`). Copy it.
3. Open **Automate → Visual Automations → New automation**. Choose the trigger **Tag added → Survey**. Add an **Email** step with your free resource (a link or a download). Publish the automation.
4. Open **Settings → Developer** and create an API key (v4). Copy it. Keep it private, like the OpenAI key.
5. In the Cloudflare Worker, open **Settings → Variables and Secrets** and add:

   | Name | Type | Value |
   | --- | --- | --- |
   | `KIT_API_KEY` | Secret | The Kit API key |
   | `KIT_TAG_ID` | Text | The tag ID number from step 2 |

6. Click **Deploy**.

If Kit is ever unavailable, the answer is still saved in the sheet and the visitor still sees the thank-you screen. The Cloudflare logs show `kit_failed` so you can add that person in Kit by hand. Until both values are set, the survey works but skips Kit (the logs show `kit_not_configured`).

---

## Part 5. Paste the Worker URL into the website

Do this after the survey page is on dinmaaniugbo.com (the pull request has been merged).

1. Open the GitHub repository [aniugbodinma/hello](https://github.com/aniugbodinma/hello).
2. Click the `jobsearch` folder, then `config.js`.
3. Click the pencil icon to edit.
4. Replace the empty quotes with your Worker URL. Keep the quote marks. No space before `https`.

   Before:

   ```javascript
   window.SURVEY_ENDPOINT = "";
   ```

   After (use your real URL, not this example):

   ```javascript
   window.SURVEY_ENDPOINT = "https://dinma-job-search-survey.YOURNAME.workers.dev";
   ```

5. Click **Commit changes**. Choose **Commit directly to the main branch**.
6. Wait two or three minutes. GitHub Pages publishes the site from the main branch. It can take up to about ten minutes.
7. Open a private or incognito window and go to [https://dinmaaniugbo.com/jobsearch](https://dinmaaniugbo.com/jobsearch).
8. Send a test answer. Type the answers. You do not have to record. Use your own email. Tick the consent box.
9. Open the Google Sheet. A new row should be there, with your email, country, stage, typed answers, and the pay answer if you picked one.

If the row is missing, use the checks below before sending the link to anyone.

---

## Check that a voice note works

On a laptop, in Chrome, Edge, or Firefox:

1. Open the survey, go to the question "What's the most frustrating part of job hunting for you right now?"
2. Click **Tap to record**, allow the microphone, speak for a few seconds, then click **Tap to stop**.
3. A player appears. Press play and confirm you can hear yourself.
4. Finish the survey and send it.
5. In the sheet, the **Transcript** column should contain what you said, not the audio file.

On an iPhone, Safari often cannot record. The page then shows a box to type in. That is expected. Typing still saves the answer.

The thank-you page says the free interview hacks are on the way. The page does **not** send that email. You send it yourself, using the addresses in the sheet.

---

## If something goes wrong

**The survey says it isn't accepting answers yet.**  
Part 5 is not done, or `config.js` still has empty quotes. The Worker URL has to be inside the quotes.

**Send my answer says it could not save.**  
Open the Worker in Cloudflare, then **Logs** or **Observability**, and submit once more.

- `sheet_failed` or `sheet url rejected`: the Apps Script URL or password does not match. Check `APPS_SCRIPT_URL` ends in `/exec`, and `APPS_SCRIPT_SECRET` is exactly the same as `WEBHOOK_SECRET`, with no extra space.
- The script was edited but not published again. In Apps Script, deploy a **New version** (see Part 2).
- Who has access was set to "Anyone with a Google account" instead of **Anyone**.
- `whisper_failed`: the voice note could not be transcribed. Check the OpenAI key and that the billing page has credit. If the person also typed an answer, the row should still appear and the transcript will say the voice note could not be transcribed.

**The microphone button never appears.**  
That browser cannot record. The typing box should be there instead. Try Chrome on a computer if you want to test voice.

**Too many submissions from this network.**  
The Worker allows about 30 submissions an hour from the same network address, to slow down abuse. A busy shared phone network could hit that. Wait an hour, or ask someone technical to raise `DEFAULT_RATE_LIMIT` in `worker/src/index.js` and deploy again.

**A row starts with a stray apostrophe.**  
That is deliberate. It stops a typed answer that begins with `=` from being treated as a spreadsheet formula. The apostrophe is not shown in the cell.

**You want a response deleted.**  
Delete that row in the sheet. The audio is already gone. OpenAI received it only to make the transcript.

---

## Optional: preview on your computer

This is only for looking at the page. It does not call OpenAI and it does not write to the Google Sheet.

1. Install [Node.js](https://nodejs.org) if you do not have it.
2. Open a terminal in this project folder.
3. Run `node dev/server.mjs`
4. Open http://127.0.0.1:4173/jobsearch

A voice note in this preview is saved as the sentence "This is a local preview transcript, not a real transcription." Close the terminal to throw the preview answers away.

---

## What each folder is

| Place | What it is |
| --- | --- |
| `index.html` | The existing homepage. Leave it alone. |
| `jobsearch/` | The survey page (dinmaaniugbo.com/jobsearch). `survey/` only forwards the old link. |
| `jobsearch/config.js` | The only website file you edit. It holds the Worker URL. |
| `worker/src/index.js` | The program you paste into Cloudflare. |
| `apps-script/Code.gs` | The program you paste into Google. |
| `dev/server.mjs` | The optional local preview. |
