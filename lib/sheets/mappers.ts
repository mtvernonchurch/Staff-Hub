import type {
  ActionItem,
  Announcement,
  AttendanceCount,
  CalendarCheck,
  CalendarEvent,
  CardAction,
  AgendaItem,
  CareNote,
  ChecklistItem,
  ChecklistTemplateRow,
  DeskRequest,
  EventPlan,
  PresentationRequest,
  CardMonth,
  CardTransaction,
  FolderLink,
  GraphicsRequest,
  GraphicsVersion,
  HubSetting,
  Meeting,
  Ministry,
  MinistryBudget,
  MinistryUpdate,
  OpenIssue,
  PinnedDocument,
  QuickLink,
  StaffMember,
  StaffPin,
  StaffPinAck,
  TimeAway,
  WorkflowCard,
  WorkStatus,
  NotificationPrefs,
  PushSubscriptionRow,
} from "@/lib/data/types";
import { cell, formatBool, parseBool } from "@/lib/sheets/codec";

export function toStaff(record: Record<string, string>): StaffMember | null {
  const name = cell(record, "Name");
  const email = cell(record, "Email");
  if (!name && !email) return null;
  return {
    name,
    email,
    title: cell(record, "Title"),
    role: cell(record, "Role"),
    photo: cell(record, "Photo"),
    active: parseBool(cell(record, "Active")),
  };
}

export function meetingCells(meeting: Partial<Meeting>): Record<string, string> {
  const cells: Record<string, string> = {};
  if (meeting.id !== undefined) cells["Meeting ID"] = meeting.id;
  if (meeting.date !== undefined) cells.Date = meeting.date;
  if (meeting.title !== undefined) cells.Title = meeting.title;
  if (meeting.status !== undefined) cells.Status = meeting.status;
  if (meeting.attendees !== undefined) cells.Attendees = meeting.attendees;
  if (meeting.notesBy !== undefined) cells["Notes By"] = meeting.notesBy;
  if (meeting.prayer !== undefined) cells["Prayer Requests"] = meeting.prayer;
  if (meeting.wins !== undefined) cells.Wins = meeting.wins;
  if (meeting.speaker !== undefined) cells.Speaker = meeting.speaker;
  if (meeting.host !== undefined) cells.Host = meeting.host;
  if (meeting.lookahead !== undefined) cells["Calendar Look-ahead"] = meeting.lookahead;
  if (meeting.care !== undefined) cells["Care Update"] = meeting.care;
  if (meeting.notes !== undefined) cells.Notes = meeting.notes;
  if (meeting.time !== undefined) cells.Time = meeting.time;
  return cells;
}

export function toMeeting(record: Record<string, string>): Meeting | null {
  const id = cell(record, "Meeting ID");
  if (!id) return null;
  return {
    id,
    date: cell(record, "Date"),
    title: cell(record, "Title"),
    status: cell(record, "Status"),
    attendees: cell(record, "Attendees"),
    notesBy: cell(record, "Notes By"),
    prayer: cell(record, "Prayer Requests"),
    wins: cell(record, "Wins"),
    speaker: cell(record, "Speaker"),
    host: cell(record, "Host"),
    lookahead: cell(record, "Calendar Look-ahead"),
    care: cell(record, "Care Update"),
    notes: cell(record, "Notes"),
    time: cell(record, "Time"),
  };
}

export function actionCells(item: Partial<ActionItem>): Record<string, string> {
  const cells: Record<string, string> = {};
  if (item.id !== undefined) cells["Item ID"] = item.id;
  if (item.action !== undefined) cells.Action = item.action;
  if (item.owner !== undefined) cells.Owner = item.owner;
  if (item.due !== undefined) cells.Due = item.due;
  if (item.status !== undefined) cells.Status = item.status;
  if (item.meetingId !== undefined) cells.Meeting = item.meetingId;
  if (item.update !== undefined) cells.Update = item.update;
  if (item.created !== undefined) cells.Created = item.created;
  if (item.completedOn !== undefined) cells["Completed On"] = item.completedOn;
  if (item.ministry !== undefined) cells.Ministry = item.ministry;
  return cells;
}

export function toActionItem(record: Record<string, string>): ActionItem | null {
  const id = cell(record, "Item ID");
  if (!id) return null;
  return {
    id,
    action: cell(record, "Action"),
    owner: cell(record, "Owner"),
    due: cell(record, "Due"),
    status: cell(record, "Status") || "Open",
    meetingId: cell(record, "Meeting"),
    update: cell(record, "Update"),
    created: cell(record, "Created"),
    completedOn: cell(record, "Completed On"),
    ministry: cell(record, "Ministry"),
  };
}

export function checklistCells(item: Partial<ChecklistItem>): Record<string, string> {
  const cells: Record<string, string> = {};
  if (item.id !== undefined) cells["Check ID"] = item.id;
  if (item.meetingId !== undefined) cells.Meeting = item.meetingId;
  if (item.order !== undefined) cells.Order = item.order;
  if (item.area !== undefined) cells.Area = item.area;
  if (item.owner !== undefined) cells.Owner = item.owner;
  if (item.covered !== undefined) cells["What's Covered"] = item.covered;
  if (item.ready !== undefined) cells.Ready = formatBool(item.ready);
  if (item.notes !== undefined) cells.Notes = item.notes;
  return cells;
}

export function toChecklist(record: Record<string, string>): ChecklistItem | null {
  const id = cell(record, "Check ID");
  if (!id) return null;
  return {
    id,
    meetingId: cell(record, "Meeting"),
    order: cell(record, "Order"),
    area: cell(record, "Area"),
    owner: cell(record, "Owner"),
    covered: cell(record, "What's Covered"),
    ready: parseBool(cell(record, "Ready")),
    notes: cell(record, "Notes"),
  };
}

export function toTemplate(record: Record<string, string>): ChecklistTemplateRow | null {
  const area = cell(record, "Area");
  if (!area && !cell(record, "Order")) return null;
  return {
    order: cell(record, "Order"),
    area,
    owner: cell(record, "Owner"),
    covered: cell(record, "What's Covered"),
  };
}

export function ministryUpdateCells(update: Partial<MinistryUpdate>): Record<string, string> {
  const cells: Record<string, string> = {};
  if (update.id !== undefined) cells["Update ID"] = update.id;
  if (update.meetingId !== undefined) cells.Meeting = update.meetingId;
  if (update.ministry !== undefined) cells.Ministry = update.ministry;
  if (update.lead !== undefined) cells.Lead = update.lead;
  if (update.update !== undefined) cells.Update = update.update;
  if (update.comingUp !== undefined) cells["Coming Up"] = update.comingUp;
  if (update.need !== undefined) cells["Need From Team"] = update.need;
  if (update.submittedBy !== undefined) cells["Submitted By"] = update.submittedBy;
  if (update.submittedOn !== undefined) cells["Submitted On"] = update.submittedOn;
  return cells;
}

export function toMinistryUpdate(record: Record<string, string>): MinistryUpdate | null {
  const id = cell(record, "Update ID");
  if (!id) return null;
  return {
    id,
    meetingId: cell(record, "Meeting"),
    ministry: cell(record, "Ministry"),
    lead: cell(record, "Lead"),
    update: cell(record, "Update"),
    comingUp: cell(record, "Coming Up"),
    need: cell(record, "Need From Team"),
    submittedBy: cell(record, "Submitted By"),
    submittedOn: cell(record, "Submitted On"),
  };
}

export function toMinistry(record: Record<string, string>): Ministry | null {
  const ministry = cell(record, "Ministry");
  if (!ministry) return null;
  return { ministry, lead: cell(record, "Lead"), order: cell(record, "Order") };
}

export function announcementCells(row: Partial<Announcement>): Record<string, string> {
  const cells: Record<string, string> = {};
  if (row.id !== undefined) cells["Announcement ID"] = row.id;
  if (row.date !== undefined) cells.Date = row.date;
  if (row.event !== undefined) cells.Event = row.event;
  if (row.kind !== undefined) cells.Kind = row.kind;
  if (row.owner !== undefined) cells.Owner = row.owner;
  if (row.announcedWhere !== undefined) cells["Announced Where"] = row.announcedWhere;
  if (row.details !== undefined) cells.Details = row.details;
  if (row.link !== undefined) cells.Link = row.link;
  if (row.audience !== undefined) cells.Audience = row.audience;
  if (row.meetingId !== undefined) cells.Meeting = row.meetingId;
  if (row.ministry !== undefined) cells.Ministry = row.ministry;
  if (row.channels !== undefined) cells.Channels = row.channels;
  return cells;
}

export function toAnnouncement(record: Record<string, string>): Announcement | null {
  const id = cell(record, "Announcement ID");
  if (!id) return null;
  return {
    id,
    date: cell(record, "Date"),
    event: cell(record, "Event"),
    kind: cell(record, "Kind"),
    owner: cell(record, "Owner"),
    announcedWhere: cell(record, "Announced Where"),
    details: cell(record, "Details"),
    link: cell(record, "Link"),
    audience: cell(record, "Audience"),
    meetingId: cell(record, "Meeting"),
    ministry: cell(record, "Ministry"),
    channels: cell(record, "Channels"),
  };
}

export function staffPinCells(row: Partial<StaffPin>): Record<string, string> {
  const cells: Record<string, string> = {};
  if (row.id !== undefined) cells["Pin ID"] = row.id;
  if (row.title !== undefined) cells.Title = row.title;
  if (row.message !== undefined) cells.Message = row.message;
  if (row.link !== undefined) cells.Link = row.link;
  if (row.priority !== undefined) cells.Priority = row.priority;
  if (row.showUntil !== undefined) cells["Show Until"] = row.showUntil;
  if (row.author !== undefined) cells.Author = row.author;
  if (row.posted !== undefined) cells.Posted = row.posted;
  return cells;
}

export function toStaffPin(record: Record<string, string>): StaffPin | null {
  const id = cell(record, "Pin ID");
  if (!id) return null;
  return {
    id,
    title: cell(record, "Title"),
    message: cell(record, "Message"),
    link: cell(record, "Link"),
    priority: cell(record, "Priority") || "Normal",
    showUntil: cell(record, "Show Until"),
    author: cell(record, "Author"),
    posted: cell(record, "Posted"),
  };
}

export function staffPinAckCells(row: Partial<StaffPinAck>): Record<string, string> {
  const cells: Record<string, string> = {};
  if (row.id !== undefined) cells["Ack ID"] = row.id;
  if (row.pinId !== undefined) cells["Pin ID"] = row.pinId;
  if (row.staff !== undefined) cells.Staff = row.staff;
  if (row.acknowledgedOn !== undefined) cells["Acknowledged On"] = row.acknowledgedOn;
  return cells;
}

export function toStaffPinAck(record: Record<string, string>): StaffPinAck | null {
  const id = cell(record, "Ack ID");
  if (!id) return null;
  return {
    id,
    pinId: cell(record, "Pin ID"),
    staff: cell(record, "Staff"),
    acknowledgedOn: cell(record, "Acknowledged On"),
  };
}

export function toSetting(record: Record<string, string>): HubSetting | null {
  const key = cell(record, "Setting");
  if (!key) return null;
  return { key, value: cell(record, "Value") };
}

export function graphicsCells(row: Partial<GraphicsRequest>): Record<string, string> {
  const cells: Record<string, string> = {};
  if (row.id !== undefined) cells["Request ID"] = row.id;
  if (row.requestedBy !== undefined) cells["Requested By"] = row.requestedBy;
  if (row.requesterEmail !== undefined) cells["Requester Email"] = row.requesterEmail;
  if (row.ministry !== undefined) cells.Ministry = row.ministry;
  if (row.needed !== undefined) cells["What's Needed"] = row.needed;
  if (row.platforms !== undefined) cells.Platforms = row.platforms;
  if (row.event !== undefined) cells.Event = row.event;
  if (row.eventDate !== undefined) cells["Event Date"] = row.eventDate;
  if (row.eventTime !== undefined) cells["Event Time"] = row.eventTime;
  if (row.location !== undefined) cells.Location = row.location;
  if (row.neededBy !== undefined) cells["Needed By"] = row.neededBy;
  if (row.description !== undefined) cells.Description = row.description;
  if (row.notes !== undefined) cells.Notes = row.notes;
  if (row.links !== undefined) cells.Links = row.links;
  if (row.status !== undefined) cells.Status = row.status;
  if (row.assignedTo !== undefined) cells["Assigned To"] = row.assignedTo;
  if (row.created !== undefined) cells.Created = row.created;
  if (row.updated !== undefined) cells.Updated = row.updated;
  if (row.file !== undefined) cells.File = row.file;
  if (row.approvedBy !== undefined) cells["Approved By"] = row.approvedBy;
  if (row.approvedOn !== undefined) cells["Approved On"] = row.approvedOn;
  if (row.finalLink !== undefined) cells["Final Link"] = row.finalLink;
  if (row.changeNote !== undefined) cells["Change Note"] = row.changeNote;
  if (row.reviewVersion !== undefined) cells["Review Version"] = String(row.reviewVersion);
  return cells;
}

export function toGraphicsRequest(record: Record<string, string>): GraphicsRequest | null {
  const id = cell(record, "Request ID");
  if (!id) return null;
  return {
    id,
    requestedBy: cell(record, "Requested By"),
    requesterEmail: cell(record, "Requester Email"),
    ministry: cell(record, "Ministry"),
    needed: cell(record, "What's Needed"),
    platforms: cell(record, "Platforms"),
    event: cell(record, "Event"),
    eventDate: cell(record, "Event Date"),
    eventTime: cell(record, "Event Time"),
    location: cell(record, "Location"),
    neededBy: cell(record, "Needed By"),
    description: cell(record, "Description"),
    notes: cell(record, "Notes"),
    links: cell(record, "Links"),
    status: cell(record, "Status") || "New",
    assignedTo: cell(record, "Assigned To"),
    created: cell(record, "Created"),
    updated: cell(record, "Updated"),
    file: cell(record, "File"),
    approvedBy: cell(record, "Approved By"),
    approvedOn: cell(record, "Approved On"),
    finalLink: cell(record, "Final Link"),
    changeNote: cell(record, "Change Note"),
    reviewVersion: Number(cell(record, "Review Version")) || 0,
  };
}

export function graphicsVersionCells(row: Partial<GraphicsVersion>): Record<string, string> {
  const cells: Record<string, string> = {};
  if (row.id !== undefined) cells["Version ID"] = row.id;
  if (row.requestId !== undefined) cells["Request ID"] = row.requestId;
  if (row.version !== undefined) cells.Version = String(row.version);
  if (row.fileId !== undefined) cells["File ID"] = row.fileId;
  if (row.fileName !== undefined) cells["File Name"] = row.fileName;
  if (row.uploadedBy !== undefined) cells["Uploaded By"] = row.uploadedBy;
  if (row.uploadedAt !== undefined) cells["Uploaded At"] = row.uploadedAt;
  return cells;
}

export function toGraphicsVersion(record: Record<string, string>): GraphicsVersion | null {
  const id = cell(record, "Version ID");
  const requestId = cell(record, "Request ID");
  if (!id || !requestId) return null;
  return {
    id,
    requestId,
    version: Number(cell(record, "Version")) || 0,
    fileId: cell(record, "File ID"),
    fileName: cell(record, "File Name"),
    uploadedBy: cell(record, "Uploaded By"),
    uploadedAt: cell(record, "Uploaded At"),
  };
}

export function timeAwayCells(row: Partial<TimeAway>): Record<string, string> {
  const cells: Record<string, string> = {};
  if (row.id !== undefined) cells["Away ID"] = row.id;
  if (row.requestedBy !== undefined) cells["Requested By"] = row.requestedBy;
  if (row.kind !== undefined) cells.Type = row.kind;
  if (row.start !== undefined) cells.Start = row.start;
  if (row.end !== undefined) cells.End = row.end;
  if (row.halfDay !== undefined) cells["Half Day"] = formatBool(row.halfDay);
  if (row.notes !== undefined) cells.Notes = row.notes;
  if (row.coverage !== undefined) cells.Coverage = row.coverage;
  if (row.status !== undefined) cells.Status = row.status;
  if (row.created !== undefined) cells.Created = row.created;
  if (row.updated !== undefined) cells.Updated = row.updated;
  if (row.file !== undefined) cells.File = row.file;
  if (row.approverNote !== undefined) cells["Approver Note"] = row.approverNote;
  if (row.calendarEvent !== undefined) cells["Calendar Event"] = row.calendarEvent;
  return cells;
}

export function toTimeAway(record: Record<string, string>): TimeAway | null {
  const id = cell(record, "Away ID");
  if (!id) return null;
  return {
    id,
    requestedBy: cell(record, "Requested By"),
    kind: cell(record, "Type"),
    start: cell(record, "Start"),
    end: cell(record, "End"),
    halfDay: parseBool(cell(record, "Half Day")),
    notes: cell(record, "Notes"),
    coverage: cell(record, "Coverage"),
    status: cell(record, "Status") || "Pending",
    created: cell(record, "Created"),
    updated: cell(record, "Updated"),
    file: cell(record, "File"),
    approverNote: cell(record, "Approver Note"),
    calendarEvent: cell(record, "Calendar Event"),
  };
}

export function workStatusCells(row: Partial<WorkStatus>): Record<string, string> {
  const cells: Record<string, string> = {};
  if (row.id !== undefined) cells["Status ID"] = row.id;
  if (row.date !== undefined) cells.Date = row.date;
  if (row.staff !== undefined) cells.Staff = row.staff;
  if (row.place !== undefined) cells.Place = row.place;
  if (row.note !== undefined) cells.Note = row.note;
  return cells;
}

export function toWorkStatus(record: Record<string, string>): WorkStatus | null {
  const id = cell(record, "Status ID");
  if (!id) return null;
  return {
    id,
    date: cell(record, "Date"),
    staff: cell(record, "Staff"),
    place: cell(record, "Place"),
    note: cell(record, "Note"),
  };
}

export function calendarEventCells(row: Partial<CalendarEvent>): Record<string, string> {
  const cells: Record<string, string> = {};
  if (row.id !== undefined) cells["Event ID"] = row.id;
  if (row.date !== undefined) cells.Date = row.date;
  if (row.time !== undefined) cells.Time = row.time;
  if (row.event !== undefined) cells.Event = row.event;
  if (row.ministry !== undefined) cells.Ministry = row.ministry;
  if (row.location !== undefined) cells.Location = row.location;
  if (row.owner !== undefined) cells.Owner = row.owner;
  if (row.plan) cells.Plan = row.plan;
  if (row.volunteersReady) cells["Volunteers Ready"] = row.volunteersReady;
  if (row.volunteersNeeded) cells["Volunteers Needed"] = row.volunteersNeeded;
  return cells;
}

export function toCalendarEvent(record: Record<string, string>): CalendarEvent | null {
  const id = cell(record, "Event ID");
  if (!id) return null;
  return {
    id,
    date: cell(record, "Date"),
    time: cell(record, "Time"),
    event: cell(record, "Event"),
    ministry: cell(record, "Ministry"),
    location: cell(record, "Location"),
    owner: cell(record, "Owner"),
    plan: cell(record, "Plan"),
    volunteersReady: cell(record, "Volunteers Ready"),
    volunteersNeeded: cell(record, "Volunteers Needed"),
  };
}

export function calendarCheckCells(row: Partial<CalendarCheck>): Record<string, string> {
  const cells: Record<string, string> = {};
  if (row.id !== undefined) cells["Check ID"] = row.id;
  if (row.eventId !== undefined) cells["Event ID"] = row.eventId;
  if (row.promotedEmail !== undefined) cells["The Weekly"] = formatBool(row.promotedEmail);
  if (row.promotedSocials !== undefined) cells.Social = formatBool(row.promotedSocials);
  if (row.promotedPlatform !== undefined) cells.Platform = formatBool(row.promotedPlatform);
  if (row.volunteersSet !== undefined) cells.Volunteers = formatBool(row.volunteersSet);
  if (row.graphicsRequested !== undefined) cells.Graphics = formatBool(row.graphicsRequested);
  if (row.notes !== undefined) cells.Notes = row.notes;
  return cells;
}

export function toCalendarCheck(record: Record<string, string>): CalendarCheck | null {
  const id = cell(record, "Check ID");
  if (!id) return null;
  return {
    id,
    eventId: cell(record, "Event ID"),
    promotedEmail: parseBool(cell(record, "The Weekly", ["Email"])),
    promotedSocials: parseBool(cell(record, "Social", ["Socials"])),
    promotedPlatform: parseBool(cell(record, "Platform")),
    volunteersSet: parseBool(cell(record, "Volunteers")),
    graphicsRequested: parseBool(cell(record, "Graphics")),
    notes: cell(record, "Notes"),
  };
}

export function issueCells(row: Partial<OpenIssue>): Record<string, string> {
  const cells: Record<string, string> = {};
  if (row.id !== undefined) cells["Issue ID"] = row.id;
  if (row.issue !== undefined) cells.Issue = row.issue;
  if (row.owner !== undefined) cells.Owner = row.owner;
  if (row.nextStep !== undefined) cells["Next Step"] = row.nextStep;
  if (row.due !== undefined) cells.Due = row.due;
  if (row.status !== undefined) cells.Status = row.status;
  if (row.created !== undefined) cells.Created = row.created;
  return cells;
}

export function toIssue(record: Record<string, string>): OpenIssue | null {
  const id = cell(record, "Issue ID");
  if (!id) return null;
  return {
    id,
    issue: cell(record, "Issue"),
    owner: cell(record, "Owner"),
    nextStep: cell(record, "Next Step"),
    due: cell(record, "Due"),
    status: cell(record, "Status") || "Open",
    created: cell(record, "Created"),
  };
}

export function requestCells(row: Partial<DeskRequest>): Record<string, string> {
  const cells: Record<string, string> = {};
  if (row.id !== undefined) cells["Request ID"] = row.id;
  if (row.title !== undefined) cells.Title = row.title;
  if (row.requestedBy !== undefined) cells["Requested By"] = row.requestedBy;
  if (row.neededBy !== undefined) cells["Needed By"] = row.neededBy;
  if (row.details !== undefined) cells.Details = row.details;
  if (row.needed !== undefined) cells["What's Needed"] = row.needed;
  if (row.link !== undefined) cells.Link = row.link;
  if (row.status !== undefined) cells.Status = row.status;
  if (row.assignedTo !== undefined) cells["Assigned To"] = row.assignedTo;
  if (row.draftLink !== undefined) cells["Draft Link"] = row.draftLink;
  if (row.created !== undefined) cells.Created = row.created;
  if (row.updated !== undefined) cells.Updated = row.updated;
  if (row.file !== undefined) cells.File = row.file;
  return cells;
}

export function toRequest(record: Record<string, string>): DeskRequest | null {
  const id = cell(record, "Request ID");
  if (!id) return null;
  return {
    id,
    title: cell(record, "Title"),
    requestedBy: cell(record, "Requested By"),
    neededBy: cell(record, "Needed By"),
    details: cell(record, "Details"),
    needed: cell(record, "What's Needed"),
    link: cell(record, "Link"),
    status: cell(record, "Status") || "New",
    assignedTo: cell(record, "Assigned To"),
    draftLink: cell(record, "Draft Link"),
    created: cell(record, "Created"),
    updated: cell(record, "Updated"),
    file: cell(record, "File"),
  };
}

export function documentCells(row: Partial<PinnedDocument>): Record<string, string> {
  const cells: Record<string, string> = {};
  if (row.id !== undefined) cells["Doc ID"] = row.id;
  if (row.title !== undefined) cells.Title = row.title;
  if (row.group !== undefined) cells.Group = row.group;
  if (row.link !== undefined) cells.Link = row.link;
  if (row.notes !== undefined) cells.Notes = row.notes;
  return cells;
}

export function toDocument(record: Record<string, string>): PinnedDocument | null {
  const id = cell(record, "Doc ID");
  if (!id) return null;
  return {
    id,
    title: cell(record, "Title"),
    group: cell(record, "Group"),
    link: cell(record, "Link"),
    notes: cell(record, "Notes"),
  };
}

export function quickLinkCells(row: Partial<QuickLink>): Record<string, string> {
  const cells: Record<string, string> = {};
  if (row.id !== undefined) cells["Link ID"] = row.id;
  if (row.name !== undefined) cells.Name = row.name;
  if (row.url !== undefined) cells.URL = row.url;
  if (row.icon !== undefined) cells.Icon = row.icon;
  if (row.order !== undefined) cells.Order = row.order;
  if (row.initials !== undefined) cells.Initials = row.initials;
  if (row.color !== undefined) cells.Color = row.color;
  if (row.visibleTo !== undefined) cells["Visible To"] = row.visibleTo;
  if (row.hidden !== undefined) cells.Hidden = formatBool(row.hidden);
  return cells;
}

export function toQuickLink(record: Record<string, string>): QuickLink | null {
  const id = cell(record, "Link ID");
  const name = cell(record, "Name");
  if (!id && !name) return null;
  const words = name.split(/\s+/).filter(Boolean);
  const fallback = words.slice(0, 2).map((word) => word[0]?.toUpperCase() ?? "").join("") || "?";
  return {
    id: id || name,
    name,
    url: cell(record, "URL"),
    icon: cell(record, "Icon"),
    order: cell(record, "Order"),
    initials: cell(record, "Initials") || fallback,
    color: cell(record, "Color") || "navy",
    visibleTo: cell(record, "Visible To") || "All",
    hidden: parseBool(cell(record, "Hidden")),
  };
}

function moneyNumber(value: string): number {
  const number = Number(value.replace(/[$,]/g, "").trim());
  return Number.isFinite(number) ? number : 0;
}

export function toMinistryBudget(record: Record<string, string>): MinistryBudget | null {
  const ministry = cell(record, "Ministry");
  if (!ministry) return null;
  return {
    ministry,
    fiscalYear: cell(record, "Fiscal Year"),
    annual: moneyNumber(cell(record, "Annual Budget")),
    spent: moneyNumber(cell(record, "Spent YTD")),
    updated: cell(record, "Updated"),
    monthly: cell(record, "Monthly")
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => moneyNumber(part)),
  };
}

export function toCardMonth(record: Record<string, string>): CardMonth | null {
  const staff = cell(record, "Staff");
  if (!staff) return null;
  return {
    staff,
    month: cell(record, "Month"),
    limit: moneyNumber(cell(record, "Limit")),
    spent: moneyNumber(cell(record, "Spent")),
  };
}

export function attendanceCells(row: Partial<AttendanceCount>): Record<string, string> {
  const cells: Record<string, string> = {};
  if (row.id !== undefined) cells["Attendance ID"] = row.id;
  if (row.date !== undefined) cells.Date = row.date;
  if (row.service !== undefined) cells.Service = row.service;
  if (row.area !== undefined) cells.Area = row.area;
  if (row.count !== undefined) cells.Count = String(row.count);
  if (row.notes !== undefined) cells.Notes = row.notes;
  return cells;
}

export function toAttendance(record: Record<string, string>): AttendanceCount | null {
  const id = cell(record, "Attendance ID");
  const area = cell(record, "Area");
  if (!id && !area) return null;
  const count = Number(cell(record, "Count").replace(/,/g, ""));
  return {
    id: id || `${cell(record, "Date")}-${cell(record, "Service")}-${area}`,
    date: cell(record, "Date"),
    service: cell(record, "Service"),
    area,
    count: Number.isFinite(count) ? count : 0,
    notes: cell(record, "Notes"),
  };
}

export function toCardTransaction(record: Record<string, string>): CardTransaction | null {
  const id = cell(record, "Transaction ID");
  const merchant = cell(record, "Merchant");
  if (!id && !merchant) return null;
  return {
    id: id || merchant,
    staff: cell(record, "Staff"),
    month: cell(record, "Month"),
    date: cell(record, "Date"),
    merchant,
    amount: moneyNumber(cell(record, "Amount")),
    receiptMissing: parseBool(cell(record, "Receipt Missing")),
  };
}

export function folderCells(row: Partial<FolderLink>): Record<string, string> {
  const cells: Record<string, string> = {};
  if (row.id !== undefined) cells["Folder ID"] = row.id;
  if (row.name !== undefined) cells.Name = row.name;
  if (row.url !== undefined) cells.URL = row.url;
  if (row.icon !== undefined) cells.Icon = row.icon;
  if (row.order !== undefined) cells.Order = row.order;
  return cells;
}

export function toFolder(record: Record<string, string>): FolderLink | null {
  const id = cell(record, "Folder ID");
  if (!id) return null;
  return {
    id,
    name: cell(record, "Name"),
    url: cell(record, "URL"),
    icon: cell(record, "Icon"),
    order: cell(record, "Order"),
  };
}

export function agendaItemCells(row: Partial<AgendaItem>): Record<string, string> {
  const cells: Record<string, string> = {};
  if (row.id !== undefined) cells["Agenda Item ID"] = row.id;
  if (row.meetingId !== undefined) cells.Meeting = row.meetingId;
  if (row.title !== undefined) cells.Title = row.title;
  if (row.details !== undefined) cells.Details = row.details;
  if (row.owner !== undefined) cells["Brought By"] = row.owner;
  if (row.notes !== undefined) cells.Notes = row.notes;
  if (row.created !== undefined) cells.Created = row.created;
  return cells;
}

export function toAgendaItem(record: Record<string, string>): AgendaItem | null {
  const id = cell(record, "Agenda Item ID");
  if (!id) return null;
  return {
    id,
    meetingId: cell(record, "Meeting"),
    title: cell(record, "Title"),
    details: cell(record, "Details"),
    owner: cell(record, "Brought By"),
    notes: cell(record, "Notes"),
    created: cell(record, "Created"),
  };
}

export function careNoteCells(row: Partial<CareNote>): Record<string, string> {
  const cells: Record<string, string> = {};
  if (row.id !== undefined) cells["Care Note ID"] = row.id;
  if (row.meetingId !== undefined) cells.Meeting = row.meetingId;
  if (row.person !== undefined) cells.Name = row.person;
  if (row.action !== undefined) cells.Action = row.action;
  if (row.custom !== undefined) cells.Custom = row.custom;
  if (row.details !== undefined) cells.Details = row.details;
  if (row.assignee !== undefined) cells.Assignee = row.assignee;
  if (row.done !== undefined) cells.Done = formatBool(row.done);
  if (row.actionItemId !== undefined) cells["Action Item"] = row.actionItemId;
  return cells;
}

export function toCareNote(record: Record<string, string>): CareNote | null {
  const id = cell(record, "Care Note ID");
  if (!id) return null;
  return {
    id,
    meetingId: cell(record, "Meeting"),
    person: cell(record, "Name"),
    action: cell(record, "Action"),
    custom: cell(record, "Custom"),
    details: cell(record, "Details"),
    assignee: cell(record, "Assignee"),
    done: parseBool(cell(record, "Done")),
    actionItemId: cell(record, "Action Item"),
  };
}

export function toWorkflowCard(record: Record<string, string>): WorkflowCard | null {
  const id = cell(record, "Card ID");
  if (!id) return null;
  return {
    id,
    workflow: cell(record, "Workflow"),
    step: cell(record, "Step"),
    forPerson: cell(record, "For Person"),
    assignee: cell(record, "Assignee"),
    assigneeEmail: cell(record, "Assignee Email"),
    overdue: cell(record, "Overdue"),
    movedToStep: cell(record, "Moved To Step"),
    link: cell(record, "Link"),
    firstSeen: cell(record, "First Seen"),
    lastSynced: cell(record, "Last Synced"),
    personId: cell(record, "Person ID"),
    workflowId: cell(record, "Workflow ID"),
    assigneeId: cell(record, "Assignee ID"),
  };
}

export function toCardAction(record: Record<string, string>): CardAction | null {
  const id = cell(record, "Action ID");
  if (!id) return null;
  return {
    id,
    cardId: cell(record, "Card ID"),
    action: cell(record, "Action"),
    note: cell(record, "Note"),
    snoozeDays: cell(record, "Snooze Days"),
    newAssignee: cell(record, "New Assignee"),
    requestedBy: cell(record, "Requested By"),
    requestedAt: cell(record, "Requested At"),
    status: cell(record, "Status"),
    result: cell(record, "Result"),
    doneAt: cell(record, "Done At"),
  };
}

export function notificationPrefsCells(row: Partial<NotificationPrefs>): Record<string, string> {
  const cells: Record<string, string> = {};
  if (row.email !== undefined) cells["Staff Email"] = row.email.trim().toLowerCase();
  if (row.emailOn !== undefined) cells.Email = formatBool(row.emailOn);
  if (row.pushOn !== undefined) cells.Push = formatBool(row.pushOn);
  if (row.digestOn !== undefined) cells.Digest = formatBool(row.digestOn);
  if (row.updated !== undefined) cells.Updated = row.updated;
  return cells;
}

/** A blank cell counts as on, so a half-filled row never silences someone. */
function onUnlessFalse(value: string): boolean {
  return value.trim() === "" ? true : parseBool(value);
}

export function toNotificationPrefs(record: Record<string, string>): NotificationPrefs | null {
  const email = cell(record, "Staff Email").trim().toLowerCase();
  if (!email) return null;
  return {
    email,
    emailOn: onUnlessFalse(cell(record, "Email")),
    pushOn: onUnlessFalse(cell(record, "Push")),
    digestOn: onUnlessFalse(cell(record, "Digest")),
    updated: cell(record, "Updated"),
  };
}

export function pushSubscriptionCells(row: Partial<PushSubscriptionRow>): Record<string, string> {
  const cells: Record<string, string> = {};
  if (row.id !== undefined) cells["Subscription ID"] = row.id;
  if (row.email !== undefined) cells["Staff Email"] = row.email.trim().toLowerCase();
  if (row.endpoint !== undefined) cells.Endpoint = row.endpoint;
  if (row.p256dh !== undefined) cells.P256dh = row.p256dh;
  if (row.auth !== undefined) cells.Auth = row.auth;
  if (row.device !== undefined) cells.Device = row.device;
  if (row.created !== undefined) cells.Created = row.created;
  return cells;
}

export function toPushSubscription(record: Record<string, string>): PushSubscriptionRow | null {
  const id = cell(record, "Subscription ID");
  const endpoint = cell(record, "Endpoint");
  if (!id || !endpoint) return null;
  return {
    id,
    email: cell(record, "Staff Email").trim().toLowerCase(),
    endpoint,
    p256dh: cell(record, "P256dh"),
    auth: cell(record, "Auth"),
    device: cell(record, "Device"),
    created: cell(record, "Created"),
  };
}

function yesNo(value: string): string {
  if (/^yes$/i.test(value.trim())) return "Yes";
  if (/^no$/i.test(value.trim())) return "No";
  return value.trim();
}

export function eventPlanCells(row: Partial<EventPlan>): Record<string, string> {
  const cells: Record<string, string> = {};
  if (row.id !== undefined) cells["Event Plan ID"] = row.id;
  if (row.name !== undefined) cells["Event Name"] = row.name;
  if (row.lead !== undefined) cells["Event Lead"] = row.lead;
  if (row.requestedBy !== undefined) cells["Requested By"] = row.requestedBy;
  if (row.scope !== undefined) cells.Scope = row.scope;
  if (row.startDate !== undefined) cells["Start Date"] = row.startDate;
  if (row.endDate !== undefined) cells["End Date"] = row.endDate;
  if (row.startTime !== undefined) cells["Start Time"] = row.startTime;
  if (row.endTime !== undefined) cells["End Time"] = row.endTime;
  if (row.attendance !== undefined) cells["Expected Attendance"] = row.attendance;
  if (row.minors !== undefined) cells.Minors = row.minors;
  if (row.purpose !== undefined) cells.Purpose = row.purpose;
  if (row.seniorPastor !== undefined) cells["Senior Pastor Check"] = formatBool(row.seniorPastor);
  if (row.pastoralLeadership !== undefined) cells["Pastoral Leadership Check"] = formatBool(row.pastoralLeadership);
  if (row.room !== undefined) cells.Room = formatBool(row.room);
  if (row.roomNotes !== undefined) cells["Room Notes"] = row.roomNotes;
  if (row.production !== undefined) cells.Production = formatBool(row.production);
  if (row.productionNotes !== undefined) cells["Production Notes"] = row.productionNotes;
  if (row.childcare !== undefined) cells.Childcare = formatBool(row.childcare);
  if (row.childcareAges !== undefined) cells["Childcare Ages"] = row.childcareAges;
  if (row.security !== undefined) cells.Security = formatBool(row.security);
  if (row.securityNotes !== undefined) cells["Security Notes"] = row.securityNotes;
  if (row.food !== undefined) cells.Food = formatBool(row.food);
  if (row.foodNotes !== undefined) cells["Food Notes"] = row.foodNotes;
  if (row.budget !== undefined) cells.Budget = formatBool(row.budget);
  if (row.estimatedCost !== undefined) cells["Estimated Cost"] = row.estimatedCost;
  if (row.budgetNotes !== undefined) cells["Budget Notes"] = row.budgetNotes;
  if (row.volunteers !== undefined) cells.Volunteers = formatBool(row.volunteers);
  if (row.volunteerNotes !== undefined) cells["Volunteer Notes"] = row.volunteerNotes;
  if (row.registration !== undefined) cells.Registration = formatBool(row.registration);
  if (row.registrationFee !== undefined) cells["Registration Fee"] = row.registrationFee;
  if (row.registrationCap !== undefined) cells["Registration Cap"] = row.registrationCap;
  if (row.registrationNotes !== undefined) cells["Registration Notes"] = row.registrationNotes;
  if (row.status !== undefined) cells.Status = row.status;
  if (row.thankTeam !== undefined) cells["Thank Team"] = formatBool(row.thankTeam);
  if (row.receiptsIn !== undefined) cells["Receipts In"] = formatBool(row.receiptsIn);
  if (row.recapSaved !== undefined) cells["Recap Saved"] = formatBool(row.recapSaved);
  if (row.created !== undefined) cells.Created = row.created;
  if (row.updated !== undefined) cells.Updated = row.updated;
  return cells;
}

export function toEventPlan(record: Record<string, string>): EventPlan | null {
  const id = cell(record, "Event Plan ID");
  if (!id) return null;
  return {
    id,
    name: cell(record, "Event Name"),
    lead: cell(record, "Event Lead"),
    requestedBy: cell(record, "Requested By"),
    scope: cell(record, "Scope"),
    startDate: cell(record, "Start Date"),
    endDate: cell(record, "End Date"),
    startTime: cell(record, "Start Time"),
    endTime: cell(record, "End Time"),
    attendance: cell(record, "Expected Attendance"),
    minors: yesNo(cell(record, "Minors")),
    purpose: cell(record, "Purpose"),
    seniorPastor: parseBool(cell(record, "Senior Pastor Check")),
    pastoralLeadership: parseBool(cell(record, "Pastoral Leadership Check")),
    room: parseBool(cell(record, "Room")),
    roomNotes: cell(record, "Room Notes"),
    production: parseBool(cell(record, "Production")),
    productionNotes: cell(record, "Production Notes"),
    childcare: parseBool(cell(record, "Childcare")),
    childcareAges: cell(record, "Childcare Ages"),
    security: parseBool(cell(record, "Security")),
    securityNotes: cell(record, "Security Notes"),
    food: parseBool(cell(record, "Food")),
    foodNotes: cell(record, "Food Notes"),
    budget: parseBool(cell(record, "Budget")),
    estimatedCost: cell(record, "Estimated Cost"),
    budgetNotes: cell(record, "Budget Notes"),
    volunteers: parseBool(cell(record, "Volunteers")),
    volunteerNotes: cell(record, "Volunteer Notes"),
    registration: parseBool(cell(record, "Registration")),
    registrationFee: cell(record, "Registration Fee"),
    registrationCap: cell(record, "Registration Cap"),
    registrationNotes: cell(record, "Registration Notes"),
    status: cell(record, "Status") || "Submitted / Needs Approval",
    thankTeam: parseBool(cell(record, "Thank Team")),
    receiptsIn: parseBool(cell(record, "Receipts In")),
    recapSaved: parseBool(cell(record, "Recap Saved")),
    created: cell(record, "Created"),
    updated: cell(record, "Updated"),
  };
}

export function presentationCells(row: Partial<PresentationRequest>): Record<string, string> {
  const cells: Record<string, string> = {};
  if (row.id !== undefined) cells["Presentation ID"] = row.id;
  if (row.organization !== undefined) cells.Organization = row.organization;
  if (row.contactName !== undefined) cells["Contact Name"] = row.contactName;
  if (row.contactEmail !== undefined) cells["Contact Email"] = row.contactEmail;
  if (row.contactPhone !== undefined) cells["Contact Phone"] = row.contactPhone;
  if (row.relationship !== undefined) cells.Relationship = row.relationship;
  if (row.relationshipOther !== undefined) cells["Relationship Detail"] = row.relationshipOther;
  if (row.firstChoice !== undefined) cells["First Choice"] = row.firstChoice;
  if (row.alternateChoice !== undefined) cells["Alternate Choice"] = row.alternateChoice;
  if (row.service !== undefined) cells.Service = row.service;
  if (row.asks !== undefined) cells.Asks = row.asks;
  if (row.stageMinutes !== undefined) cells["Stage Minutes"] = row.stageMinutes;
  if (row.speaker !== undefined) cells.Speaker = row.speaker;
  if (row.summary !== undefined) cells.Summary = row.summary;
  if (row.nextStep !== undefined) cells["Next Step"] = row.nextStep;
  if (row.needs !== undefined) cells.Needs = row.needs;
  if (row.needsOther !== undefined) cells["Needs Detail"] = row.needsOther;
  if (row.videoLink !== undefined) cells["Video Link"] = row.videoLink;
  if (row.files !== undefined) cells.Files = row.files;
  if (row.shortNotice !== undefined) cells["Short Notice"] = formatBool(row.shortNotice);
  if (row.status !== undefined) cells.Status = row.status;
  if (row.approvedDate !== undefined) cells["Approved Date"] = row.approvedDate;
  if (row.approvedMinutes !== undefined) cells["Approved Minutes"] = row.approvedMinutes;
  if (row.notes !== undefined) cells["Staff Notes"] = row.notes;
  if (row.created !== undefined) cells.Created = row.created;
  if (row.updated !== undefined) cells.Updated = row.updated;
  return cells;
}

/** First Choice / Alternate Choice, or the earlier Sundays / Backup Date headers. */
function readPresentationDates(record: Record<string, string>): { firstChoice: string; alternateChoice: string } {
  const firstRaw = cell(record, "First Choice", ["Sundays"]);
  const alternateRaw = cell(record, "Alternate Choice", ["Backup Date"]);
  const parts = firstRaw
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  return { firstChoice: parts[0] ?? "", alternateChoice: alternateRaw.trim() || parts[1] || "" };
}

export function toPresentationRequest(record: Record<string, string>): PresentationRequest | null {
  const id = cell(record, "Presentation ID");
  if (!id) return null;
  return {
    id,
    organization: cell(record, "Organization"),
    contactName: cell(record, "Contact Name"),
    contactEmail: cell(record, "Contact Email"),
    contactPhone: cell(record, "Contact Phone"),
    relationship: cell(record, "Relationship"),
    relationshipOther: cell(record, "Relationship Detail"),
    ...readPresentationDates(record),
    service: cell(record, "Service"),
    asks: cell(record, "Asks"),
    stageMinutes: cell(record, "Stage Minutes"),
    speaker: cell(record, "Speaker"),
    summary: cell(record, "Summary"),
    nextStep: cell(record, "Next Step"),
    needs: cell(record, "Needs"),
    needsOther: cell(record, "Needs Detail"),
    videoLink: cell(record, "Video Link"),
    files: cell(record, "Files"),
    shortNotice: parseBool(cell(record, "Short Notice")),
    status: cell(record, "Status") || "Submitted",
    approvedDate: cell(record, "Approved Date"),
    approvedMinutes: cell(record, "Approved Minutes"),
    notes: cell(record, "Staff Notes"),
    created: cell(record, "Created"),
    updated: cell(record, "Updated"),
  };
}
