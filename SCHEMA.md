# MV Staff Hub sheet

The hub reads and writes the spreadsheet named **MV Staff Hub (App Data)**. It appends rows and updates single cells. It does not replace a whole tab.

Dates are text in `M/D/YYYY`. People are stored by name. Optional columns are added as a new header cell the first time Meeting mode saves a ministry or links an announcement to a meeting. Existing columns are left as they are.

## Tabs the hub writes

| Tab | Required columns | Optional columns added by Meeting mode |
| --- | --- | --- |
| Meetings | Meeting ID, Date, Title, Status, Attendees, Notes By, Prayer Requests, Wins, Calendar Look-ahead, Care Update, Notes, Speaker, Host, Time | Time is like "1:00 PM"; blank means 1:00 PM |
| Action Items | Item ID, Action, Owner, Due, Status, Meeting, Update, Created, Completed On | Ministry |
| Announcements | Announcement ID, Date, Event, Kind, Owner, Announced Where, Details, Link, Audience | Meeting, Ministry, Channels |
| Calendar | Event ID, Date, Time, Event, Ministry, Location, Owner | |
| Calendar Checks | Check ID, Event ID, The Weekly, Social, Platform, Volunteers, Graphics, Notes | |
| Staff Announcements | Pin ID, Title, Message, Link, Priority, Show Until, Author, Posted | |
| Staff Announcement Acks | Ack ID, Pin ID, Staff, Acknowledged On | |
| Hub Settings | Setting, Value | |
| Graphics Requests | Request ID, Requested By, Requester Email, Ministry, What's Needed, Platforms, Event, Event Date, Event Time, Location, Needed By, Description, Notes, Links, Status, Assigned To, Created, Updated, File, Approved By, Approved On, Final Link, Change Note, Review Version | |
| Graphics Drafts | Version ID, Request ID, Version, File ID, File Name, Uploaded By, Uploaded At | |
| Time Away | Away ID, Requested By, Type, Start, End, Half Day, Notes, Coverage, Status, Created, Updated, File, Approver Note, Calendar Event | |
| Work Status | Status ID, Date, Staff, Place, Note | |
| Care Notes | Care Note ID, Meeting, Name, Action, Custom, Details, Assignee, Done, Action Item | |
| Agenda Items | Agenda Item ID, Meeting, Title, Details, Brought By, Notes, Created | The hub adds this tab, with its header row, the first time an agenda item is saved if the tab is missing |
| Sunday Checklist | Check ID, Meeting, Order, Area, Owner, What's Covered, Ready, Notes | |
| Ministry Updates | Update ID, Meeting, Ministry, Lead, Update, Coming Up, Need From Team, Submitted By, Submitted On | |
| Open Issues | Issue ID, Issue, Owner, Next Step, Due, Status, Created | No longer shown. Requests now sit on each person's Tasks page. The tab is left as it was. |
| Requests | Request ID, Title, Requested By, Needed By, Details, What's Needed, Link, Status, Assigned To, Draft Link, Created, Updated, File | |
| Event Plans | Event Plan ID, Event Name, Event Lead, Requested By, Scope, Start Date, End Date, Start Time, End Time, Expected Attendance, Minors, Purpose, Senior Pastor Check, Pastoral Leadership Check, Room, Room Notes, Production, Production Notes, Childcare, Childcare Ages, Security, Security Notes, Food, Food Notes, Budget, Estimated Cost, Budget Notes, Volunteers, Volunteer Notes, Registration, Registration Fee, Registration Cap, Registration Notes, Status, Thank Team, Receipts In, Recap Saved, Created, Updated | The hub adds this tab, with its header row, the first time the Event Board is opened if the tab is missing |
| Presentation Requests | Presentation ID, Organization, Contact Name, Contact Email, Contact Phone, Relationship, Relationship Detail, First Choice, Alternate Choice, Service, Asks, Stage Minutes, Speaker, Summary, Next Step, Needs, Needs Detail, Video Link, Files, Short Notice, Status, Approved Date, Approved Minutes, Staff Notes, Created, Updated | The hub adds this tab, with its header row, the first time a request is submitted or the board is opened if the tab is missing. A tab that already has Sundays and Backup Date keeps those headers. |
| Documents | Doc ID, Title, Group, Link, Notes | |
| Quick Links | Link ID, Name, URL, Icon, Order | Initials, Color, Visible To, Hidden |
| Budgets | Ministry, Fiscal Year, Annual Budget, Spent YTD, Updated, Monthly | |
| Card Spend | Staff, Month, Limit, Spent | |
| Card Transactions | Transaction ID, Staff, Month, Date, Merchant, Amount, Receipt Missing | |
| Attendance | Attendance ID, Date, Service, Area, Count, Notes | |
| Folders | Folder ID, Name, URL, Icon, Order | |

Meeting mode uses the existing Meetings, Action Items, and Announcements tabs.

- Prayer is **Prayer Requests**. Celebrations are **Wins**. Discussion is **Notes**. **Speaker** and **Host** are the two boxes under Announcements in Meeting mode; the hub adds those columns the first time it reads the tab.
- An action item's **Meeting** cell is the meeting id, so it also appears on that person's open items.
- An announcement's **Meeting** cell is the meeting id. **Ministry** is the ministry name when one was chosen. **Channels** is one or more of Platform, The Weekly, and Social, separated by commas. The Weekly is the church's weekly email. Older rows that say Email are treated as The Weekly, and Socials is treated as Social. A blank Channels cell is unsorted. It is not treated as a platform announcement. The hub adds the Channels header the first time an announcement is saved with that field.
- **Calendar** is the event list behind This Week, This Month, and the Communications Calendar: date, time, event, ministry, location, and owner. Admins add and edit those rows in Meeting mode. A later Planning Center or Google Calendar feed can replace this list. The hub adds the tab the first time it is opened if it is missing.
- **Calendar Checks** stores readiness for an event. The Weekly, Social, and Platform are TRUE when that channel has been promoted. The Weekly is the church's weekly email. A sheet that still has the older headers Email and Socials is read and written in those same columns. Volunteers and Graphics are TRUE or FALSE. Notes is short text. Checks stay on this tab even if the event list later comes from another calendar.
- Removing an item during the live meeting deletes that one row. The header row is never deleted.
- Care notes live on the **Care Notes** tab. Action is Visit, Card, Flowers, Call, Meal, or Other. Custom is the words used when Action is Other. Done is TRUE or FALSE. If Assignee is filled in, Action Item holds the id of the matching row on Action Items, and that row shows on the assignee's own list. The hub adds the Care Notes tab, with its header row, the first time a note is saved and the tab is not there yet.
- **Staff Announcements** are the pinned notes at the top of Home. They are not the meeting **Announcements** tab. Priority is Normal or Urgent. Show Until is blank, or a date the note is still visible on. After that date it hides. Author and Posted are filled when an admin pins it. Removing a pin deletes that row.
- **Staff Announcement Acks** is one row per person who tapped Got it. Staff is their name. The hub adds both tabs the first time they are needed.
- **Hub Settings** holds one row per setting. `Graphics Owner` is the staff name who receives new graphics requests. `Office Supplies Owner` receives office supply orders, `Calendar Owner` receives calendar requests, `Social Media Owner` receives social media requests, `Maintenance Owner` receives maintenance requests first (and can assign each one on), and `Time Away Approver` approves time away; admins can set each of these on the Requests page. `Graphics Folder` is the Google Drive folder id where announcement graphics and request attachments are saved (the Staff Hub Graphics folder, shared with the hub's service account as Content manager). It is not where approved graphics go. `Graphics Finals Folder`, when set, overrides the Finalized Packages folder (`1f6iXJamUOLlR_OJIdaDNYmKyINRFz3hw` on the Media & Communications shared drive). `Graphics Drafts Folder` holds private drafts. Change the Graphics Owner cell to move new requests to someone else. No name is hard-coded in the app. For the live sheet, set it to Steven Holland until you want a different person. Sample mode uses Avery Quinn.
- **File** on Requests, Graphics Requests and Time Away holds the Drive links to a request's files (images or PDFs in the Staff Hub Graphics folder), one per line, up to 10. The hub adds the column the first time it writes a request.
- **Event Plans** are the Event Board (Requests, then Event Plan). Status is Submitted / Needs Approval, Approved / Booking, On Calendar / Preparing, Wrap-Up / Done, or Canceled. Scope is Ministry event, Church-wide or large event, or Off-campus / trip with minors. The need columns and the two governance checks are TRUE or FALSE. Thank Team, Receipts In, and Recap Saved are the wrap-up checklist. Times are like `6:00 PM`. Minors is Yes or No. Do not put a child's name or a family sign-up list in any cell. The hub adds the tab the first time the Event Board opens if it is not there yet.
- **Presentation Requests** are the Sunday Service Presentation board (Requests, then Sunday Service Presentation). An outside group submits them from the public form at `/present`. First Choice is the Sunday they asked for. Alternate Choice is optional. A tab created earlier, with Sundays and Backup Date instead, is left as it is: Sundays is read as the first choice (the first date if several were stored) and Backup Date as the alternate. Status is Submitted, Approved, Declined, or Scheduled. Approved and Scheduled keep Approved Date (a Sunday) and Approved Minutes (0 through 30). Stage Minutes is the presentation length they asked for. Short Notice is TRUE when the first choice or the alternate is under 4 weeks away. Files holds one Drive link per line, in the Staff Hub Graphics folder, prefixed with logo, graphic, slides, or video. Do not put a child's name or a photo of a child in any cell. The hub adds the tab the first time it is needed if it is not there yet.
- **Hub Settings** also holds `Presentation Notify Email` (who is emailed when a presentation request arrives; `PRESENTATION_NOTIFY_EMAIL` is used when the cell is blank) and `Presentation Reviewers` (extra staff names or emails who may open the board, separated by commas). Admins, and anyone whose Title contains Pastor, can open the board even when Presentation Reviewers is blank. The hub does not email the outside group.
- **Time Away** status is Pending, Needs changes (sent back with an Approver Note), Approved or Denied. **Calendar Event** is the Google Calendar event id on the Staff Time Off calendar.
- **Graphics Requests** status is Received (older rows may still say New), In progress, Ready for review, Changes requested, or Approved. Done is left as it was on older rows. What's Needed and Platforms are comma-separated. Needed By under 7 days is a warning, not a block. Approved By and Approved On are filled when the requester, or an address in `APPROVER_OVERRIDE_EMAILS`, approves. Final Link is the Drive folder the approved files were copied into. Change Note is what they asked to change. Review Version is the draft version they last reviewed. The hub adds any of these headers that are missing the first time it reads the tab.
- **Graphics Drafts** is one row per file in a private draft. Files saved together share a Version number. The hub adds the tab, with its header row, the first time a draft is saved. These files are not in the shared graphics folder.
- **Time Away** type is PTO/vacation, Sick, Personal, Conference/training, or Other. Half Day is TRUE or FALSE. Status is Pending, Approved, or Denied. An admin approves or denies. Approved rows that cover today show on Home under Who's out.
- **Work Status** is where someone is working on that date: In office, Working from home, Out, or Off-site/visiting. Home shows only today's rows. A new day starts blank.

- **Quick Links** optional columns: Initials, Color, Visible To (`All`, `Admin`, or a ministry name), and Hidden (`TRUE` or `FALSE`). The hub adds those headers the first time an admin saves a link. Resources shows the first nine tiles, then Show all. The sample list keeps Planning Center, Church Center, Clearstream, Google Calendar, Adobe Express, and Amazon Business for everyone, and BILL and Patriot Software for admins.
- **Budgets**, **Card Spend**, and **Card Transactions** hold sample or live money figures. Amounts are filtered on the server: an admin sees every ministry and every staff card; a minister sees only ministries they lead on the Ministries tab and their own card. Monthly is a comma-separated trend. Do not put real giving or account numbers in the public repo. `DATA_SOURCE_BUDGET=bill` is a stub and does not call BILL.
- **Workflow Cards** stay read-only. Home shows only the cards whose Assignee Email matches the signed-in person. In sample mode that list comes from this tab. `DATA_SOURCE_WORKFLOWS=pco` is a stub and does not call Planning Center. The People API to wire later is `GET /people/v2/workflows` and `GET /people/v2/workflows/{id}/cards`, using `PCO_APP_ID` and `PCO_SECRET`.
- **Attendance** is the older hand-entered tab (one row per service and area). The hub no longer shows or edits it: Home and Meeting mode read Sunday attendance straight from Planning Center Check-Ins (see the README). Existing rows are left as they are.

## Tabs the hub only reads

Staff, Ministries, Checklist Template, Workflow Cards, Card Actions.

## Notification Settings

Added by the hub the first time someone saves their alert settings. One row per person. A blank cell counts as on.

| Column | Meaning |
| --- | --- |
| Staff Email | The person's @mtvernon.church address, lowercase |
| Email | TRUE or FALSE: email alerts |
| Push | TRUE or FALSE: phone alerts |
| Digest | TRUE or FALSE: weekday morning summary |
| Updated | M/D/YYYY of the last change |

## Push Subscriptions

Added by the hub the first time someone turns on phone alerts. One row per phone or browser. The hub removes a row when the phone says alerts were turned off.

| Column | Meaning |
| --- | --- |
| Subscription ID | Hub id |
| Staff Email | Whose device it is |
| Endpoint | The browser push address (Apple, Google, Mozilla, or Microsoft) |
| P256dh, Auth | Keys the browser gave for encrypting alerts |
| Device | iPhone, Android, Mac, Windows, or Browser |
| Created | M/D/YYYY |

Hub Settings also gets a `Last Morning Summary` row so the summary goes out once a day. `Agenda Request` is On or Off (blank means on). `Agenda Request Time` is like `10:00 AM` (blank means 10:00 AM Central). `Agenda Request Sent` is the meeting id the Monday request already went out for, so it is sent once.
