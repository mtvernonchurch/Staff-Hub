# MV Staff Hub

The staff home for Mt Vernon Church in Columbus, Mississippi. It replaces the unfinished AppSheet front end and uses the Google Sheet **MV Staff Hub (App Data)** as its notebook.

Staff open one site for:

- their action items, including what is overdue
- the Monday 1:00 PM staff meeting
- announcements
- the Sunday checklist
- shared folders, pinned documents, and quick links
- the Request Desk

It is meant to be added to a phone home screen. The sample you can open today uses fictional people, so nothing private is in this public repository.

The navy header shows the church mark from `public/logo.svg`. The file is a white, transparent SVG traced from the header logo on [mtvernon.church](https://mtvernon.church) (`Mt-Vernon-White.png`). To swap it, replace `public/logo.svg`, or set `NEXT_PUBLIC_LOGO_URL` to another image address and restart. The app reads that one value from `lib/brand.ts`.

## Try it first, with no Google setup

The sample hub does not need environment variables. Avery Quinn and Blake Nguyen are fictional.

### On your computer

1. Install Node.js 22 from [https://nodejs.org](https://nodejs.org).
2. Open Terminal (Mac) or Command Prompt (Windows), go to this folder, and run:

```bash
npm install
npm run dev
```

3. Open [http://localhost:3000](http://localhost:3000).
4. Choose **Avery Quinn** (admin) or **Blake Nguyen** (staff).

The green bar means you are looking at sample records, not the church sheet. Press Ctrl+C in the terminal when you are done.

### On Vercel, still with no environment variables

1. Go to [https://vercel.com](https://vercel.com) and choose **Add New** → **Project**.
2. Import `mtvernonchurch/Staff-Hub`.
3. Leave the defaults: **Framework Preset** is Next.js, **Root Directory** is the repository root, and the build command stays `next build`.
4. Do not add environment variables. Deploy.

Open the site and sign in as Avery or Blake. Sample mode is what you get until `DATA_MODE` and `AUTH_MODE` are set.

If an earlier import is stuck, open the project → **Settings** → **Build and Deployment**. Set Framework Preset to **Next.js**, leave Root Directory as `./`, and clear any custom Output Directory. Then use **Deployments** → the failed deployment → **Redeploy**. You still do not add environment variables for the sample.

`npm test` checks the rules for who can edit what, and that saves add a row or change single cells instead of rewriting a tab.

## What each page is for

| Page | What staff do there |
| --- | --- |
| Home | A greeting with the date and a Make a request button; three numbers (requests that need you, your open tasks, events today); **Needs you** when a request is waiting on you; the pinned note; your tasks as a checklist (tap the box to mark one done); Coming up (the next 7 days, each event with a date block and its room); this week's announcements; then, under More for you, Planning Center attendance, workflows, and ministry budgets |
| Calendar | This week (Monday–Sunday events, who is out, and announcements), this month (Planning Center events with their rooms, Groups meetings, and approved time away; choose a day to see everything that day), and the Communications Calendar |
| Meetings | The Meetings tab. This week's meeting (today's, or the next one in the coming week, wherever it was moved) with its day and time, then later and past meetings, each meeting's notes, and, for admins, Meeting mode. A past meeting is labeled Past, never Upcoming |
| Meeting mode | Admins enter Monday's 1:00 PM staff meeting live, including announcement channels and the Communications Calendar. Text boxes (Speaker, Host, Prayer, Celebrations, Notes) save as you type. Everyone else on staff opens the same page (Meetings, **Follow along live**) as a read-only view that updates on its own every few seconds |
| Tasks | The one shared list (the **Action Items** tab), with the requests waiting on you underneath. Filter mine or everyone's. Add, update, and mark done |
| Sunday checklist | The areas copied from the checklist template for a meeting |
| Announcements | What the church or the staff need to hear |
| Resources | Quick links, shared folders, and pinned files. Admins edit the program tiles here. The files stay in Drive |
| Budgets | Ministry totals and staff cards. Sample numbers until BILL is connected. You only see amounts you are allowed to see |
| Requests | One **Make a request** button: an Event Plan (it lands on the Event Board), graphics or social, email/text/website/Sunday, calendar or room, maintenance, office supplies, or time away. Every request shows a status tag, who has it, and when it last changed. The Event Board is under Requests |
| Alerts | The bell at the top. Each person turns on email, phone alerts, and the weekday morning summary |

On a phone the navy menu moves to the top and scrolls sideways.

## Connect the real spreadsheet

Skip this until the sample site is up. With no environment variables the hub stays in sample mode. Setting `DATA_MODE=sheets` and `AUTH_MODE=google` is what switches it to the church sheet and Google sign-in.

Do this once, in order. You will create a Google Cloud project, a robot user (a service account) that can edit the sheet, and a Google sign-in button that only accepts `@mtvernon.church` accounts.

Keep the downloaded key file off this git repository. The repository is public.

### 1. Create the Google Cloud project

1. Sign in to [https://console.cloud.google.com](https://console.cloud.google.com) with the church admin account that owns the spreadsheet.
2. Click the project dropdown at the top and choose **New project**.
3. Name it `MV Staff Hub` and create it. Wait until Google switches you into that project.

### 2. Turn on the Sheets API

1. In the search bar, type **Google Sheets API**.
2. Open it and click **Enable**.

The hub does not need the Drive API. It only reads and writes this one spreadsheet.

### 3. Create the robot user

1. Search for **Service accounts** and open that page.
2. Click **Create service account**.
3. Name it `mv-staff-hub`. The email will look like `mv-staff-hub@something.iam.gserviceaccount.com`.
4. Skip the optional permissions and user-access steps. The sheet share in step 6 is what grants access.
5. Open the new service account, go to **Keys**, then **Add key** → **Create new key** → **JSON** → **Create**.
6. A file downloads. Put it somewhere private, not in this folder.
7. Open the file in a text editor. You will paste it into Vercel in step 8. You can delete the file after it is saved there.

### 4. Tell Google who may sign in

1. Search for **Google Auth platform** or **OAuth consent screen**.
2. If it asks for a user type, choose **Internal**. Internal means only people in the mtvernon.church Workspace can even see the consent screen.
3. App name: `MV Staff Hub`. Support email: your church address. Save.
4. You do not need extra permission scopes. Sign-in only asks for the person's name and email.

### 5. Create the sign-in client

1. Go to **Clients** (or **Credentials**) and click **Create client**.
2. Application type: **Web application**.
3. Name: `MV Staff Hub web`.
4. Under **Authorized JavaScript origins**, add:
   - `http://localhost:3000`
   - `https://YOUR-SITE.vercel.app` (you will know the exact address after the first deploy; add it then)
5. Under **Authorized redirect URIs**, add both of these, with your real site in place of the example:
   - `http://localhost:3000/api/auth/callback/google`
   - `https://YOUR-SITE.vercel.app/api/auth/callback/google`
6. Create it. Copy the **Client ID** and **Client secret**. You will not be able to see the secret again later; if you lose it, create a new secret on that same client.

### 6. Share the spreadsheet

1. Open the spreadsheet named **MV Staff Hub (App Data)**.
2. Click **Share**.
3. Paste the service account email from step 3 (it ends in `gserviceaccount.com`).
4. Set the role to **Editor**.
5. Uncheck "Notify people". A service account cannot read mail.
6. Share.

Also look at the **Staff** tab:

- **Email** must be the person's `@mtvernon.church` address.
- **Active** must be `TRUE`. Anything else is turned away.
- **Role** must be exactly `Admin` or `Staff`. Only `Admin` can assign action items to other people, edit meetings, post announcements, and manage links, folders, and pinned documents.
- On the November 21 copy of the sheet, only Steven's row says Admin. Heather's row says Staff. Change Heather's Role cell to `Admin` if she should manage the hub. The app does not have their names written into the code.

Edit the Staff tab, the Ministries tab, and the Checklist Template tab in the sheet itself. The website reads them and does not write them.

### 7. Fill in the settings

Copy `.env.example` to a file named `.env.local` in this folder. `.env.local` is ignored by git. Do not rename it to `.env` and commit it.

For a real run, set:

```bash
DATA_MODE=sheets
AUTH_MODE=google
AUTH_SECRET=paste-a-long-random-string
AUTH_GOOGLE_ID=the-client-id
AUTH_GOOGLE_SECRET=the-client-secret
AUTH_URL=http://localhost:3000
GOOGLE_SERVICE_ACCOUNT_JSON=paste-the-whole-key-file
GOOGLE_SHEET_ID=the-long-id-between-/d/-and-/edit-in-the-sheet-url
ALLOWED_DOMAIN=mtvernon.church
```

`AUTH_SECRET` can be any long password you make up. It signs the login cookie. Use a different one from any other password, and use the same value in Vercel.

`GOOGLE_SHEET_ID` is the long id in the sheet URL:

`https://docs.google.com/spreadsheets/d/THIS_PART/edit`

If pasting the JSON file is awkward, leave `GOOGLE_SERVICE_ACCOUNT_JSON` blank and set these two instead:

- `GOOGLE_SERVICE_ACCOUNT_EMAIL` = the `client_email` value
- `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` = the `private_key` value, quotes included

Restart `npm run dev` after you save `.env.local`. Sign in with your church Google account. A Gmail account, an inactive person, and an email that is not on the Staff tab are all refused.

### 8. Put it on Vercel

1. Push this repository to GitHub if it is not there already.
2. Sign in at [https://vercel.com](https://vercel.com) and choose **Add New** → **Project**.
3. Import this repository. Vercel detects Next.js. Do not change the build command.
4. Open **Environment Variables** before the first deploy and add every name from step 7.
5. Set `AUTH_URL` to the site address Vercel gives you, including `https://`, with no slash at the end.
6. Deploy.
7. Go back to the Google sign-in client from step 5 and add the real `https://…` origin and `https://…/api/auth/callback/google` redirect if you did not have them yet. Save, then try sign-in again.

For day-to-day staff use, set `DATA_MODE` to `sheets` and `AUTH_MODE` to `google`. Leave a preview deployment on `mock` if you want a public demo that cannot touch the sheet.

### 9. Add it to a phone

After the site is deployed, open it in Safari or Chrome on the phone, sign in once, then:

- iPhone: Share → **Add to Home Screen**
- Android: the browser menu → **Add to Home screen** or **Install app**

The icon says MV. Signing in lasts about 30 days.

## Who can do what

| | Staff | Admin |
| --- | --- | --- |
| See meetings, items, announcements, requests, files | Yes | Yes |
| Add an action item for themselves, update it, mark it done | Yes | Yes |
| Assign an item to someone else, or change the owner | No | Yes |
| Edit meetings, announcements, links, folders, pinned documents | No | Yes |
| Send a request, and approve or send back their own draft | Yes | Yes |
| Pin a note on Home, and see who tapped Got it | No | Yes |
| Tap Got it on a pinned note | Yes | Yes |
| Send a graphics or time-away request | Yes | Yes |
| Choose the graphics owner, and approve or deny time away | No | Yes |
| Set where you are working today | Yes | Yes |
| Move a request through the queue and attach a draft link | No | Yes |
| Check off their own Sunday area | Yes | Yes, any area |
| Start this week's checklist from the template, if it is empty | Yes | Yes |

Everyone sees every record. Do not put pastoral care details, personnel matters, or money in the hub.

## How saving works

The website does not download the sheet and upload a new copy. That would erase someone else's edit.

- A new meeting, item, request, or other record is **added as a new row**.
- A change updates **only the cells you edited**.
- If two people save different fields of the same row, both saves keep.
- If two people save the same field, the later save wins.
- If an id is on more than one row, the hub refuses to write and asks you to fix the sheet.
- Rows are not replaced in bulk. Mark an item done, or mark a request withdrawn. An admin can remove a pinned Home note, which deletes that one row and its Got it rows.
- These tabs are read-only: **Workflow Cards**, **Card Actions**, **Staff**, **Ministries**, **Checklist Template**. Another automation maintains the workflow tabs. Do not let this app overwrite them.

Dates are stored as `M/D/YYYY` text, which matches the sheet today. The clock for "overdue" and "this Monday" is Columbus time.

Graphics requests are assigned from one cell, **Hub Settings** → `Graphics Owner`. The app does not hard-code a name. On the live sheet, set that cell to Steven Holland for now. Change the cell, or the control on Request Desk, when someone else should receive them. Sample mode uses Avery Quinn. The hub adds **Staff Announcements**, **Graphics Requests**, **Time Away**, **Work Status**, and **Hub Settings** the first time they are saved, if those tabs are missing. Column lists are in SCHEMA.md.

Budgets default to sample numbers. Set `DATA_SOURCE_BUDGET=sheet` with `DATA_MODE=sheets` to read the **Budgets**, **Card Spend**, and **Card Transactions** tabs. `DATA_SOURCE_BUDGET=bill` does not call BILL yet. When you wire it, the Spend & Expense API (formerly Divvy) uses an `apiToken` from the BILL developer portal (`BILL_API_KEY`, `BILL_ORG_ID`). Confirm the current paths before coding them: `GET https://api.divvy.co/v1/budgets`, `GET https://api.divvy.co/v1/cards`, and `GET https://api.divvy.co/v1/transactions`.

Home loads two read-only Planning Center lists when `DATA_MODE=sheets` and both `PCO_APP_ID` and `PCO_SECRET` are set. Otherwise those sections stay on clearly labeled sample data, including every preview. Attendance is tied to one Check-Ins event, **Sunday Services | All Campus** (found by the name "Sunday Services"). Home's Recent attendance and Meeting mode's Last Sunday card show the same numbers, service by service: **Worship** is the Worship headcount entered for that service, and shows "not entered yet" until someone enters it (check-ins never stand in for it); **Kids** is that service's regular plus guest check-ins; **Volunteers** is its volunteer check-ins. Home also shows a short trend of recent Sundays. Responses are cached for about 15 minutes. A Planning Center error shows "Couldn't load" and leaves the rest of the page up.

The token is a personal access token (HTTP Basic auth). It needs Calendar, Check-Ins, and Groups. Groups is only read for the month calendar. The hub calls:

- `GET https://api.planningcenteronline.com/calendar/v2/event_instances` with `filter=approved`, `include=event`, and a `starts_at` window. Home shows today through the next 7 days. The upcoming page shows 30 days. Instances on a Groups feed are left out.
- `GET https://api.planningcenteronline.com/calendar/v2/feeds?where[feed_type]=groups` and `GET https://api.planningcenteronline.com/calendar/v2/events?where[feed_id]=…` so Groups events can be told apart from church events.
- `GET https://api.planningcenteronline.com/calendar/v2/resource_bookings` with `filter=approved` and `include=resource,event`. Home and the month show bookings whose resource `kind` is `Room`.
- `GET https://api.planningcenteronline.com/groups/v2/events` with `include=group` for the month view only. Home does not show Groups.
- `GET https://api.planningcenteronline.com/check-ins/v2/headcounts` with `include=event_time,attendance_type`, newest first. Only the attendance type named Worship counts.
- `GET https://api.planningcenteronline.com/check-ins/v2/events` with `filter=not_archived`, to find Sunday Services.
- `GET https://api.planningcenteronline.com/check-ins/v2/event_times` with `include=event`, newest first. Each Sunday Services time gives that service's `regular_count`, `guest_count` and `volunteer_count`. No names are read.

Workflow cards on Home are the ones assigned to the signed-in email. Sample mode reads the **Workflow Cards** tab. `DATA_SOURCE_WORKFLOWS=pco` does not call Planning Center yet. The People API for that later step is `GET https://api.planningcenteronline.com/people/v2/workflows` and `GET https://api.planningcenteronline.com/people/v2/workflows/{workflow_id}/cards`.

## Whose list a request is on

A request sits on one person's **Needs you** list (and their Tasks page) at a time:

- Until someone has it, it's on every admin's list (or the owner set in Hub Settings, for graphics, social media, calendar, maintenance and supplies).
- Once it's assigned, it leaves everyone else's list and sits only on the assigned person's. That person can move it along and finish it, even if they aren't an admin.
- A draft marked **Ready for review** goes back to the person who asked until they approve it or ask for changes.
- **Done**, **Declined** and **Withdrawn** take it off every list. The Requests page keeps the last ten under **Recently finished**, folded away.

Requests you sent that someone else is working on show under **Sent by you** until they're done.


### Checking requests off

Request lists (Needs you and the others on the Requests page, Home's Needs you, and Requests waiting on you on Tasks) have a one-tap button beside each row you can act on:

- **Done** finishes it and takes it off every list. It's there for whoever has the request (or any admin): general requests, supplies, calendar, maintenance and social posts, straight from New if it's already handled. Graphics can be checked off without the draft review, except a draft that's waiting on the person who asked.
- **Approve** is there when it's waiting on your yes: a draft ready for your review (a general request or graphics), or time away you approve (which also adds it to the Staff Time Off calendar).

Anything that needs more than one tap, such as a note, declining, or asking for changes, is still on the request's own page.
## Office supply orders

Anyone can order office supplies from **Requests → Make a request → Office supplies**. The order goes to the person named in Hub Settings as **Office Supplies Owner** (set it on the Requests page as an admin). That person gets an alert, sees the order under **Needs you**, and moves it to **Ordered** and then **Done**; the person who asked hears about each step. Supply orders live on the Requests tab with `Office supplies` in the Needed column. If no owner is set, orders go to every admin.

## Announcements

### Moving the staff meeting

The staff meeting is usually Monday at 1:00 PM, but each meeting has its own date and time (the Meetings tab's **Time** column; blank means 1:00 PM). An admin can tap **Change date or time** on the Meetings tab, on the meeting's page, or at the top of Meeting mode, pick the new day and time, and save once. Everyone on staff gets an alert with the new day and time.

"This week's meeting" is whichever meeting is today (even after it's finished), or else the next unfinished meeting in the coming 7 days. So a meeting pushed from Monday to Tuesday is the one Meeting mode, Follow along live, Home and the Announcements page use. When nothing is planned for the coming week, Meeting mode starts the usual Monday 1:00 PM meeting.

### Following the staff meeting live

While an admin runs Meeting mode, the rest of the staff can tap **Follow along live** on the Meetings tab (or the link on today's meeting) to watch the notes as they're taken. Their page shows announcements, the agenda, speaker and host, tasks, care notes, prayer, celebrations and notes. It checks for changes every 8 seconds while it's open and stops once the meeting is finished. Meeting mode's text boxes save after a short pause in typing and when you leave the box, so there's no Save button to forget.

On Monday mornings the hub asks active staff for agenda items. The usual time is 10:00 AM Central. Vercel cron runs in UTC and a Hobby plan only runs each expression once a day, so there are two Monday jobs: 15:00 UTC (10:00 AM during daylight time) and 16:00 UTC (10:00 AM during standard time). It sends once, on the first of those that is at or after the chosen time. Set `CRON_SECRET` in production or the job is refused. Sample mode lists the message under Recent alerts and does not send mail. Admins can turn it off, change the time, or send it now from the Meetings page. A time later than 11:00 AM in the summer, or later than 10:00 AM in the winter, is after both checks, so use Send now for that. Anyone on staff can add an item from Meetings or This Week. It lands on today's open meeting, or the next one if today is not a meeting day or today's meeting is already complete.

To stay well inside Google's limit on sheet reads, followers share one copy of the meeting that's read from the sheet at most every 5 seconds and refreshed right away whenever Meeting mode saves. The staff list used to sign followers in is kept for a minute.

Each week (one Monday staff meeting) has spots: **2 on stage** (Platform), **3 in the newsletter** (The Weekly), and **4 on social**. Add them in Meeting mode or on the Announcements page. Each one has a title, a date (or none), who it's for (Church-wide or a ministry), a description, an optional graphic, and the channels last. A channel with no spots left can't be picked, and the hub refuses a full channel if someone tries anyway. An announcement on more than one channel shows in full once, and by its title in the other channels.

Announcement graphics are saved to the **Staff Hub Graphics** folder in the 1. Admin and Operations shared drive, which is shared with the hub's service account as Content manager. Its folder id is the `Graphics Folder` row in Hub Settings, or `GOOGLE_GRAPHICS_FOLDER_ID`. Drafts for a graphics request use a different folder, `Graphics Drafts Folder` or `GOOGLE_GRAPHICS_DRAFTS_FOLDER_ID`. Approved graphics are copied into **Finalized Packages** (`4. Graphics` on the Media & Communications shared drive, folder id `1f6iXJamUOLlR_OJIdaDNYmKyINRFz3hw`), inside a subfolder named like `2026-12`. Share that folder with the service account as Content manager too. A `Graphics Finals Folder` Hub Setting or `GOOGLE_GRAPHICS_FINALS_FOLDER_ID` can point somewhere else; the Staff Hub Graphics setting cannot, so request attachments never land in Finalized Packages. The hub shows a draft or request file to signed-in staff through `/api/graphics/<id>` only if it sits in the Staff Hub Graphics folder or the drafts folder. Photos over 3.5 MB are shrunk in the browser before they are sent. The hub's Google Cloud project needs the Google Drive API turned on.

Drive uses `https://www.googleapis.com/auth/drive`. The narrower `drive.file` scope cannot see a folder someone else created and shared. Do not share the rest of Drive with the service account. Share the Staff Hub Graphics folder, the drafts folder, and Finalized Packages, each as Content manager. A service account has no My Drive quota. If a folder is in My Drive, uploads fail. Move it onto a Shared drive. Listing, creating, and copying the month folder all send `supportsAllDrives=true`, so Finalized Packages can live on a different shared drive from the drafts.

### Files on requests

Every request form, Time away included, has an optional file drop: drop a file on the dashed box or tap it to choose one. It takes a PNG, JPG, WebP or GIF image, or a PDF, up to 4 MB (big photos are shrunk first). Files are saved to the Staff Hub Graphics folder, not Finalized Packages, and only once the rest of the request is filled in correctly.

Files can also be added later. Every request page has a **Files** section with an **Add a file** box, for a graphic that's ready after the request was sent or the finished piece. The person who asked, whoever has the request (for time away, the approver), and admins can add files or remove one. A request keeps up to 10. When a file is added, the person who asked and whoever has it get an alert (not the person who added it). Removing a file takes it off the request but leaves it in the Drive folder.

Anyone on staff can preview pictures and tap **Download** on any file, so whoever posts, like Julie, can grab it without access to the Drive folder. PDFs always download. The **File** column on Requests, Graphics Requests and Time Away holds one Drive link per line. Rows with files say "file attached" in the request lists.

## Social media requests

Anyone can ask for a Facebook or Instagram post from **Requests → Make a request → Social media post**. This is separate from **Graphics**, which is for having a graphic, slide, video, or print piece made. The form asks what the post is about, the ministry (optional), where to post it, the day to post it (or **No specific date**), what it should say, and an optional link to a graphic or photo.

The request goes to the person named in Hub Settings as **Social Media Owner** (set it on the Requests page as an admin). That person gets an alert, sees it under **Needs you** and on their Tasks page, moves it to **In progress** while writing it, and **Done** once it's posted or scheduled (or **Declined**). The person who asked hears each step. Social media requests live on the Requests tab with `Social media` in the Needed column and the post date in Needed By. If no owner is set, they go to every admin.

## Requests with no specific date

The general, graphics, social media, and office supply forms have a **No specific date** box under the date. Ticking it sends the request with a blank Needed By, shown as "no set date". The graphics form's event date is optional too, since not every graphic is for an event.

## Time away approval

Time away goes to the person named in Hub Settings as **Time Away Approver** (set it on the Requests page as an admin). Only they get the alert, see it under **Needs you**, and can decide it. Nobody approves their own time away: when the approver asks for time off, any other admin decides. With no approver set, any admin other than the person asking decides. Once approved, it shows on the **Calendar**: under This Week as "Out this week", and on each day in This Month. The calendar shows who is out and who is covering, not the kind of time away.

The approver has three choices on the request: **Approve**, **Send back with note** (a question or a change, such as "Who's covering Sunday?"), or **Deny instead**. A note sets the status to **Needs changes**: the request moves to the asker's **Needs you** list with the note, they can change the dates, type, coverage or notes and tap **Send back for approval**, and it returns to the approver as Pending. Both sides get an alert at each step.

Approved time away is also added to the **Staff Time Off** Google calendar as an all-day event: "Name is out" (plus "half day"), with who's covering and a link back to the request, but not the kind of time away. The calendar comes from Hub Settings **Time Off Calendar** (its calendar id), and the event id is saved in the Time Away **Calendar Event** column. For the hub to add events, the Google Calendar API must be on in the mv-staff-hub Google Cloud project, and the Staff Time Off calendar must be shared with `staff-hub-sheets@mv-staff-hub.iam.gserviceaccount.com` with "Make changes to events". If Google refuses, the approval still stands. The notice says what to fix, and the approver or an admin can tap **Add to Google Calendar** on the request to try again (this also works for time away approved before this was set up).

## Calendar requests

Anyone can ask for an event, a room reservation, or a change from **Requests → Make a request → Calendar or room**. The form starts with **What is this**: Churchwide event, Ministry event, Room reservation, or Change or cancel. Choosing Room reservation shows a room dropdown (with "Another room or place" to type one in). The form also asks for the date, start and end time (or All day), whether it repeats, whether a new event should show on the public church calendar, setup, and notes; a change or cancel asks what is changing. The room list comes from Planning Center Calendar (`GET https://api.planningcenteronline.com/calendar/v2/resources` with `where[kind]=Room`); if it doesn't load, people type the room instead. Sending a request does not book anything in Planning Center.

The request goes to the person named in Hub Settings as **Calendar Owner** (set it on the Requests page as an admin). That person gets an alert, sees it under **Needs you**, adds it to the Planning Center calendar by hand, then marks it **Done** (or **Declined**); the person who asked hears either way. Calendar requests live on the Requests tab with `Calendar` in the Needed column and the event date in Needed By. If no owner is set, they go to every admin.

## Maintenance requests

Anyone can report something broken, worn out, or unsafe from **Requests → Make a request → Maintenance**. The form asks what needs fixing, where it is (with Planning Center room names as suggestions), how soon (today, this week, or no rush, which sets Needed By to today, a week out, or blank), what's wrong, and an optional https photo link.

The request goes to the person named in Hub Settings as **Maintenance Owner** (set it on the Requests page as an admin). It shows under their **Needs you** with an alert. To hand it off, an admin picks someone in **Assign to** on the request and saves; that person gets an alert and it moves to their **Needs you**. Whoever has it moves it to **In progress**, then **Done** (or **Declined**), and the person who asked hears each step. Maintenance requests live on the Requests tab with `Maintenance` in the Needed column. If no owner is set, they go to every admin.

## Turn on alerts

Staff choose on the **Alerts** page (the bell at the top) whether they want email, phone alerts, and a weekday morning summary. Everything starts on. Nobody gets an alert about something they did themselves.

| Who | Hears about |
| --- | --- |
| Admins, or the person a request is assigned to | A new request, a new graphics request, the requester approving or asking for changes |
| The office supplies owner (or admins if none is set) | A new office supply order |
| The requester | Their supply order marked Ordered, then Done |
| The calendar owner (or admins if none is set) | A new calendar request |
| The maintenance owner (or admins if none is set) | A new maintenance request |
| Whoever a maintenance request is handed to | That request, assigned to them |
| The requester | Their maintenance request marked In progress, Done, or Declined |
| The requester | Their calendar request marked Done (on the calendar) or Declined |
| The requester | Their request changing status, a draft ready to review, a decline |
| Admins | A new time away request |
| The requester | Time away approved or denied |
| The new owner | A task someone else gave them |
| Everyone | A note pinned on Home |

The morning summary goes out weekdays at 7:00 AM Central (the `morning-summary` schedule in `vercel.json`) and lists what is overdue, due today, or waiting on each person. It skips anyone with nothing to report, and it runs once a day even if Vercel delivers the schedule twice. On Vercel, open the project → **Schedules** to see it run, or press **Run Schedule** to test. New schedules start off in preview deployments; they run in production.

Settings live on two tabs the hub adds the first time someone saves: **Notification Settings** and **Push Subscriptions**.

### Email

Email goes out from one church Google account, such as a `staffhub@mtvernon.church` user. It needs a real mailbox in Google Workspace.

1. In the Google Cloud project from step 1 above, search for **Gmail API** and click **Enable**.
2. Open the service account from step 3 and copy its **Unique ID** (a long number).
3. In the Google Workspace **Admin console**, go to **Security** → **Access and data control** → **API controls** → **Manage Domain Wide Delegation** → **Add new**.
4. Paste the Unique ID. For OAuth scopes, paste exactly `https://www.googleapis.com/auth/gmail.send` and nothing else. Authorize.
5. In Vercel, add `NOTIFY_EMAIL_FROM` with the sending address. Optionally set `NOTIFY_EMAIL_NAME` (it defaults to MV Staff Hub). Redeploy.
6. On the Alerts page, press **Send me a test**.

That scope only lets the hub send mail. It cannot read anyone's inbox. Sample mode never sends real email; it lists alerts under **Recent alerts** on the Alerts page instead.

A graphics request also emails one inbox when `GRAPHICS_REQUEST_TO` is set and `DATA_MODE=sheets`. Use the communications address you want, such as the church comms mailbox. The same Gmail sender (`NOTIFY_EMAIL_FROM`) sends it, and Reply-To is the person who filled out the form. If that variable is blank, or the site is in sample mode, the request is still saved and the confirmation page shows the email that would have been sent. Files over 4 MB are not attached; paste a Drive link instead.

The request then moves through Received, In progress, Ready for review, Changes requested, and Approved. Comms is whoever Hub Settings names as Graphics Owner, plus anyone with the Admin role, plus the person the request is assigned to. That is the same assignment the desk already uses, so there is no second email list to keep in sync. Only the requester, or an address in `APPROVER_OVERRIDE_EMAILS`, can approve or ask for changes. Those checks run on the server. The email links only open the request page. Signing in is required, and opening the page does not approve anything.

Drafts are stored with the request, not in the shared Staff Hub Graphics folder. In sample mode they stay in memory. With sheets, set `GOOGLE_GRAPHICS_DRAFTS_FOLDER_ID` (or Hub Settings `Graphics Drafts Folder`) to a folder on a Shared drive. A service account has no My Drive storage, so a folder in My Drive will refuse the upload. Each save is the next version (v1, v2) and records who uploaded it and when. When it is ready for review, the requester gets an email with the latest image attached inside the message. Asking for changes requires a note and emails `GRAPHICS_REQUEST_TO`, with Reply-To set to the requester. Approving copies the latest version into Finalized Packages, in a subfolder named like `2026-12`, then emails the requester and the communications inbox the Drive link. Sample mode shows each of those emails and links to Finalized Packages without calling Drive. It does not send mail or call Drive. On the preview, use Preview as in the account menu: Avery Quinn handles drafts, and Blake Nguyen approves the sample request.

### Presentation requests

An outside group (a mission partner, ministry partner, or event partner) can ask to present during a Sunday service at `/present`. No staff sign-in is required. The confirmation page says a person from Mt Vernon will follow up. It does not promise approval.

Pastoral Leadership decides, including stage time. The form asks for at least 4 weeks' notice. A Sunday inside that window shows a warning and can still be sent. The request is stored with Short Notice so the board shows it.

Submissions land on the Sunday Service Presentation board at `/requests/presentations`. Staff copy the public link from that board and from the Requests page. The board is open to anyone with the Admin role, anyone whose Title contains Pastor (that is how the Staff tab represents Pastoral Leadership and the Executive Pastor), and anyone named in Hub Settings `Presentation Reviewers` (names or emails, separated by commas). That setting adds people. It does not hide the board from admins or pastors.

Stages are Submitted, Approved, Declined, and Scheduled. Approved and Scheduled record the Sunday and the minutes (0 for a slide or table with no one on stage). Staff can add notes. The hub does not email the outside group. A person replies from their own account.

A new request emails one address: Hub Settings `Presentation Notify Email`, or `PRESENTATION_NOTIFY_EMAIL` when that cell is blank. The message is sent from `NOTIFY_EMAIL_FROM` through the same Gmail service-account path as other hub mail. If neither address is set, or the site is in sample mode, the request is still saved and no email goes out. Production does not need a new environment variable when the Hub Setting is filled in. Uploads (logo, graphic, slides, or a short video) go to the Staff Hub Graphics folder (`Graphics Folder` or `GOOGLE_GRAPHICS_FOLDER_ID`), the same place other request files go. They are not stored in the drafts folder, and they are not copied into a finalized-packages folder. A video over 4 MB is a link, not an upload. Slides should be 1920×1080.

Spam checks on the public form are local: a honeypot field, a few seconds between opening the form and sending it, a limit of five submissions an hour for each IP address on that server instance, server-side field checks, and a 4 MB file cap. They do not use a third-party account.

### Phone alerts

1. On your computer, in this folder, run `npx web-push generate-vapid-keys`.
2. In Vercel, add `NEXT_PUBLIC_VAPID_PUBLIC_KEY` (the public key) and `VAPID_PRIVATE_KEY` (the private key). Redeploy.
3. Each person opens the Alerts page on their phone and taps **Turn on alerts on this device**.

On an iPhone, alerts only work from the home-screen app (iOS 16.4 or later): add the hub to the Home Screen first, open it from that icon, then turn alerts on. Android, Mac, and Windows work in the browser. If you ever change the keys, everyone has to turn phone alerts on again.

## Staff chat, later

The pages say **staff chat**. They do not name a product, and they do not post messages yet.

When you are ready for the hub to post a new or overdue action item into a chat space, the place to connect that is `lib/chat/notifier.ts`. Replace `createStaffChat()` with a notifier that sends `action_item.created` and `action_item.overdue`. A failure there must not block the save. That also needs Chat apps allowed in the Workspace admin console, which is a separate yes from you.

Quick links can point at each space. The label in the sample data is "Staff chat".

## Assumptions

- The sheet you already have is the database. Column names and ids stay as they are.
- People are stored by **name** in Owner, Lead, and similar columns, because that is how the sheet is set up. If someone changes their name on the Staff tab, older rows still show the old name until you edit them.
- The Request Desk is **one row per request**, because that is the Requests tab. The channels they asked for go in **What's Needed**. The whole request has one status: New, In progress, Ready for review, Changes requested, Approved, Done, Declined, or Withdrawn. A separate status for each channel would need new columns or a new tab.
- There is no column for a decline reason. The status becomes Declined, and the reason is said in person or in staff chat.
- "Ready for review" requires an `https://` draft link. The requester's approval is for that saved link.
- Action item statuses the hub writes are Open, In progress, and Done.
- There is no separate calendar page. Days off live on the staff-out quick link. Room booking stays in Planning Center.
- The hub does not show email, and it does not copy files out of Drive.
- Workflow cards on Home are a read-only view of the rows the other automation already wrote, filtered to the signed-in email.
- Open issues sit at the bottom of Action items. They are shared problems, not someone's to-do.
- Monday at 1:00 PM is the weekly staff meeting. Home looks for a meeting on the coming Monday.
- Sample rows already in the sheet, such as `sample01`, are left in place. Delete them in the sheet if you do not want staff to see them.

## Open questions

- When should this open for everyone, and who pilots it first?
- Should the spreadsheet move from your My Drive to a shared drive before the service account is added?
- Which chat spaces should exist, and when should Chat apps be allowed so the hub can post?
- Should Heather's Role cell be changed from Staff to Admin?
- Do you want the sample rows removed from the live sheet?
- The MV monogram is a stand-in. Send a logo file and the church's official colors if you want those instead of navy `#04354b` and mint `#a8e0cf`.
- If a request really needs a separate status for the graphic and the email, that is a sheet change and a follow-up to this app.
- The AppSheet "My Cards" link can stay until you retire AppSheet. This hub already shows each person's workflow cards and does not write the card-action queue.

## Project layout

- `app/` pages
- `lib/services/hub.ts` who is allowed to change what
- `lib/data/sheets-store.ts` and `lib/sheets/` the Google Sheet reads and writes
- `lib/data/mock-data.ts` the fictional preview
- `lib/notify/` alerts: who hears about what (`events.ts`), email, phone push, and the morning summary
- `app/api/digest/route.ts` the private morning-summary job
- `public/sw.js` shows phone alerts
- `lib/chat/notifier.ts` the unused staff-chat hook
- `tests/` role checks and sheet write checks
