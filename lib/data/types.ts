export type StaffMember = {
  name: string;
  email: string;
  title: string;
  role: string;
  photo: string;
  active: boolean;
};

export type Meeting = {
  id: string;
  date: string;
  title: string;
  status: string;
  attendees: string;
  notesBy: string;
  prayer: string;
  wins: string;
  speaker: string;
  host: string;
  lookahead: string;
  care: string;
  notes: string;
  /** Start time, like "1:00 PM". Older rows have none and mean the usual 1:00 PM. */
  time?: string;
};

export type ActionItem = {
  id: string;
  action: string;
  owner: string;
  due: string;
  status: string;
  meetingId: string;
  update: string;
  created: string;
  completedOn: string;
  ministry: string;
};

export type ChecklistItem = {
  id: string;
  meetingId: string;
  order: string;
  area: string;
  owner: string;
  covered: string;
  ready: boolean;
  notes: string;
};

export type ChecklistTemplateRow = {
  order: string;
  area: string;
  owner: string;
  covered: string;
};

export type MinistryUpdate = {
  id: string;
  meetingId: string;
  ministry: string;
  lead: string;
  update: string;
  comingUp: string;
  need: string;
  submittedBy: string;
  submittedOn: string;
};

export type Ministry = {
  ministry: string;
  lead: string;
  order: string;
};

export type StaffPin = {
  id: string;
  title: string;
  message: string;
  link: string;
  priority: string;
  showUntil: string;
  author: string;
  posted: string;
};

export type StaffPinAck = {
  id: string;
  pinId: string;
  staff: string;
  acknowledgedOn: string;
};

export type HubSetting = {
  key: string;
  value: string;
};

export type GraphicsRequest = {
  id: string;
  requestedBy: string;
  /** The address to reply to. Older rows may not have it. */
  requesterEmail?: string;
  ministry: string;
  needed: string;
  platforms: string;
  event: string;
  eventDate: string;
  /** Older rows may not have a time or a place. */
  eventTime?: string;
  location?: string;
  neededBy: string;
  description: string;
  /** Extra notes, separate from the exact wording. */
  notes?: string;
  links: string;
  status: string;
  approvedBy?: string;
  approvedOn?: string;
  finalLink?: string;
  changeNote?: string;
  /** The draft version last sent for review. The next review needs a higher one. */
  reviewVersion?: number;
  assignedTo: string;
  created: string;
  /** M/D/YYYY of the last change. Older rows may not have it. */
  updated?: string;
  /** Drive links to files added to the request, one per line, saved in the Staff Hub Graphics folder. */
  file?: string;
};

/** One file in a private draft. Several files saved together share a version number. */
export type GraphicsVersion = {
  id: string;
  requestId: string;
  version: number;
  fileId: string;
  fileName: string;
  uploadedBy: string;
  uploadedAt: string;
};

export type TimeAway = {
  id: string;
  requestedBy: string;
  kind: string;
  start: string;
  end: string;
  halfDay: boolean;
  notes: string;
  coverage: string;
  status: string;
  created: string;
  /** M/D/YYYY of the last change. Older rows may not have it. */
  updated?: string;
  /** Drive links to files added to the request, one per line. */
  file?: string;
  /** The approver's note when they send it back. */
  approverNote?: string;
  /** The Google Calendar event id once it's on the Staff Time Off calendar. */
  calendarEvent?: string;
};

export type WorkStatus = {
  id: string;
  date: string;
  staff: string;
  place: string;
  note: string;
};

export type Announcement = {
  id: string;
  date: string;
  event: string;
  kind: string;
  owner: string;
  announcedWhere: string;
  details: string;
  link: string;
  audience: string;
  meetingId: string;
  ministry: string;
  channels: string;
};

export type CalendarEvent = {
  id: string;
  date: string;
  time: string;
  event: string;
  ministry: string;
  location: string;
  owner: string;
  /** Optional. Sample data can fill these; a blank sheet leaves them empty. */
  plan: string;
  volunteersReady: string;
  volunteersNeeded: string;
};

export type CalendarCheck = {
  id: string;
  eventId: string;
  promotedEmail: boolean;
  promotedSocials: boolean;
  promotedPlatform: boolean;
  volunteersSet: boolean;
  graphicsRequested: boolean;
  notes: string;
};

export type AgendaItem = {
  id: string;
  meetingId: string;
  title: string;
  details: string;
  /** Who will bring it up. Defaults to the person who added it. */
  owner: string;
  /** Notes the recorder takes under this item during the meeting. */
  notes: string;
  created: string;
};

export type CareNote = {
  id: string;
  meetingId: string;
  person: string;
  action: string;
  custom: string;
  details: string;
  assignee: string;
  done: boolean;
  actionItemId: string;
};

export type OpenIssue = {
  id: string;
  issue: string;
  owner: string;
  nextStep: string;
  due: string;
  status: string;
  created: string;
};

export type DeskRequest = {
  id: string;
  title: string;
  requestedBy: string;
  neededBy: string;
  details: string;
  needed: string;
  link: string;
  status: string;
  assignedTo: string;
  draftLink: string;
  created: string;
  /** M/D/YYYY of the last change. Older rows may not have it. */
  updated?: string;
  /** Drive links to files added to the request, one per line, saved in the Staff Hub Graphics folder. */
  file?: string;
};

export type PinnedDocument = {
  id: string;
  title: string;
  group: string;
  link: string;
  notes: string;
};

export type QuickLink = {
  id: string;
  name: string;
  url: string;
  icon: string;
  order: string;
  initials: string;
  color: string;
  /** All, Admin, or a ministry name from the Ministries tab. */
  visibleTo: string;
  hidden: boolean;
};

export type MinistryBudget = {
  ministry: string;
  fiscalYear: string;
  annual: number;
  spent: number;
  updated: string;
  /** Last few months of spend, oldest first. Empty when the sheet has no trend. */
  monthly: number[];
};

export type CardMonth = {
  staff: string;
  month: string;
  limit: number;
  spent: number;
};

export type AttendanceCount = {
  id: string;
  date: string;
  service: string;
  area: string;
  count: number;
  notes: string;
};

export type CardTransaction = {
  id: string;
  staff: string;
  month: string;
  date: string;
  merchant: string;
  amount: number;
  receiptMissing: boolean;
};

export type FolderLink = {
  id: string;
  name: string;
  url: string;
  icon: string;
  order: string;
};

export type WorkflowCard = {
  id: string;
  workflow: string;
  step: string;
  forPerson: string;
  assignee: string;
  assigneeEmail: string;
  overdue: string;
  movedToStep: string;
  link: string;
  firstSeen: string;
  lastSynced: string;
  personId: string;
  workflowId: string;
  assigneeId: string;
};

export type CardAction = {
  id: string;
  cardId: string;
  action: string;
  note: string;
  snoozeDays: string;
  newAssignee: string;
  requestedBy: string;
  requestedAt: string;
  status: string;
  result: string;
  doneAt: string;
};

/** One row per person on the Notification Settings tab. No row means the defaults: all on. */
export type NotificationPrefs = {
  email: string;
  emailOn: boolean;
  pushOn: boolean;
  digestOn: boolean;
  updated: string;
};

/** One row per phone or browser that turned on alerts. */
export type PushSubscriptionRow = {
  id: string;
  email: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  device: string;
  created: string;
};

/** One event plan. The Event Board is this list, from submit through wrap-up or cancel. */
export type EventPlan = {
  id: string;
  name: string;
  lead: string;
  requestedBy: string;
  scope: string;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  attendance: string;
  minors: string;
  purpose: string;
  seniorPastor: boolean;
  pastoralLeadership: boolean;
  room: boolean;
  roomNotes: string;
  production: boolean;
  productionNotes: string;
  childcare: boolean;
  childcareAges: string;
  security: boolean;
  securityNotes: string;
  food: boolean;
  foodNotes: string;
  budget: boolean;
  estimatedCost: string;
  budgetNotes: string;
  volunteers: boolean;
  volunteerNotes: string;
  registration: boolean;
  registrationFee: string;
  registrationCap: string;
  registrationNotes: string;
  status: string;
  thankTeam: boolean;
  receiptsIn: boolean;
  recapSaved: boolean;
  created: string;
  updated: string;
};

/** One outside group's Sunday Service Presentation request. */
export type PresentationRequest = {
  id: string;
  organization: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  relationship: string;
  relationshipOther: string;
  firstChoice: string;
  alternateChoice: string;
  service: string;
  asks: string;
  stageMinutes: string;
  speaker: string;
  summary: string;
  nextStep: string;
  needs: string;
  needsOther: string;
  videoLink: string;
  files: string;
  shortNotice: boolean;
  status: string;
  approvedDate: string;
  approvedMinutes: string;
  notes: string;
  created: string;
  updated: string;
};

export type HubData = {
  staff: StaffMember[];
  meetings: Meeting[];
  actionItems: ActionItem[];
  checklist: ChecklistItem[];
  checklistTemplate: ChecklistTemplateRow[];
  ministryUpdates: MinistryUpdate[];
  ministries: Ministry[];
  announcements: Announcement[];
  staffPins: StaffPin[];
  staffPinAcks: StaffPinAck[];
  settings: HubSetting[];
  graphicsRequests: GraphicsRequest[];
  graphicsVersions: GraphicsVersion[];
  timeAway: TimeAway[];
  workStatuses: WorkStatus[];
  calendarEvents: CalendarEvent[];
  calendarChecks: CalendarCheck[];
  careNotes: CareNote[];
  agendaItems: AgendaItem[];
  openIssues: OpenIssue[];
  requests: DeskRequest[];
  eventPlans: EventPlan[];
  presentationRequests: PresentationRequest[];
  documents: PinnedDocument[];
  quickLinks: QuickLink[];
  ministryBudgets: MinistryBudget[];
  cardMonths: CardMonth[];
  cardTransactions: CardTransaction[];
  attendance: AttendanceCount[];
  folders: FolderLink[];
  workflowCards: WorkflowCard[];
  cardActions: CardAction[];
  notificationPrefs: NotificationPrefs[];
  pushSubscriptions: PushSubscriptionRow[];
};

export interface HubStore {
  listStaff(): Promise<StaffMember[]>;
  listMeetings(): Promise<Meeting[]>;
  getMeeting(id: string): Promise<Meeting | null>;
  createMeeting(meeting: Meeting): Promise<void>;
  updateMeeting(id: string, changes: Partial<Meeting>): Promise<void>;
  listActionItems(): Promise<ActionItem[]>;
  getActionItem(id: string): Promise<ActionItem | null>;
  createActionItem(item: ActionItem): Promise<void>;
  updateActionItem(id: string, changes: Partial<ActionItem>): Promise<void>;
  deleteActionItem(id: string): Promise<void>;
  listChecklist(): Promise<ChecklistItem[]>;
  getChecklistItem(id: string): Promise<ChecklistItem | null>;
  createChecklistItems(items: ChecklistItem[]): Promise<void>;
  updateChecklistItem(id: string, changes: Partial<ChecklistItem>): Promise<void>;
  listChecklistTemplate(): Promise<ChecklistTemplateRow[]>;
  listMinistryUpdates(): Promise<MinistryUpdate[]>;
  createMinistryUpdate(update: MinistryUpdate): Promise<void>;
  updateMinistryUpdate(id: string, changes: Partial<MinistryUpdate>): Promise<void>;
  listMinistries(): Promise<Ministry[]>;
  listAnnouncements(): Promise<Announcement[]>;
  createAnnouncement(row: Announcement): Promise<void>;
  updateAnnouncement(id: string, changes: Partial<Announcement>): Promise<void>;
  deleteAnnouncement(id: string): Promise<void>;
  listStaffPins(): Promise<StaffPin[]>;
  createStaffPin(row: StaffPin): Promise<void>;
  updateStaffPin(id: string, changes: Partial<StaffPin>): Promise<void>;
  deleteStaffPin(id: string): Promise<void>;
  listStaffPinAcks(): Promise<StaffPinAck[]>;
  createStaffPinAck(row: StaffPinAck): Promise<void>;
  listSettings(): Promise<HubSetting[]>;
  setSetting(key: string, value: string): Promise<void>;
  listGraphicsRequests(): Promise<GraphicsRequest[]>;
  createGraphicsRequest(row: GraphicsRequest): Promise<void>;
  updateGraphicsRequest(id: string, changes: Partial<GraphicsRequest>): Promise<void>;
  listGraphicsVersions(requestId: string): Promise<GraphicsVersion[]>;
  createGraphicsVersion(row: GraphicsVersion): Promise<void>;
  listTimeAway(): Promise<TimeAway[]>;
  createTimeAway(row: TimeAway): Promise<void>;
  updateTimeAway(id: string, changes: Partial<TimeAway>): Promise<void>;
  listWorkStatuses(): Promise<WorkStatus[]>;
  createWorkStatus(row: WorkStatus): Promise<void>;
  updateWorkStatus(id: string, changes: Partial<WorkStatus>): Promise<void>;
  listCalendarEvents(): Promise<CalendarEvent[]>;
  createCalendarEvent(row: CalendarEvent): Promise<void>;
  updateCalendarEvent(id: string, changes: Partial<CalendarEvent>): Promise<void>;
  listCalendarChecks(): Promise<CalendarCheck[]>;
  createCalendarCheck(row: CalendarCheck): Promise<void>;
  updateCalendarCheck(id: string, changes: Partial<CalendarCheck>): Promise<void>;
  listAgendaItems(): Promise<AgendaItem[]>;
  createAgendaItem(row: AgendaItem): Promise<void>;
  updateAgendaItem(id: string, changes: Partial<AgendaItem>): Promise<void>;
  listCareNotes(): Promise<CareNote[]>;
  createCareNote(row: CareNote): Promise<void>;
  updateCareNote(id: string, changes: Partial<CareNote>): Promise<void>;
  deleteCareNote(id: string): Promise<void>;
  listOpenIssues(): Promise<OpenIssue[]>;
  createOpenIssue(row: OpenIssue): Promise<void>;
  updateOpenIssue(id: string, changes: Partial<OpenIssue>): Promise<void>;
  listRequests(): Promise<DeskRequest[]>;
  getRequest(id: string): Promise<DeskRequest | null>;
  createRequest(row: DeskRequest): Promise<void>;
  updateRequest(id: string, changes: Partial<DeskRequest>): Promise<void>;
  listEventPlans(): Promise<EventPlan[]>;
  getEventPlan(id: string): Promise<EventPlan | null>;
  createEventPlan(row: EventPlan): Promise<void>;
  updateEventPlan(id: string, changes: Partial<EventPlan>): Promise<void>;
  listPresentationRequests(): Promise<PresentationRequest[]>;
  getPresentationRequest(id: string): Promise<PresentationRequest | null>;
  createPresentationRequest(row: PresentationRequest): Promise<void>;
  updatePresentationRequest(id: string, changes: Partial<PresentationRequest>): Promise<void>;
  listDocuments(): Promise<PinnedDocument[]>;
  createDocument(row: PinnedDocument): Promise<void>;
  updateDocument(id: string, changes: Partial<PinnedDocument>): Promise<void>;
  listMinistryBudgets(): Promise<MinistryBudget[]>;
  listCardMonths(): Promise<CardMonth[]>;
  listCardTransactions(): Promise<CardTransaction[]>;
  listAttendance(): Promise<AttendanceCount[]>;
  createAttendance(row: AttendanceCount): Promise<void>;
  updateAttendance(id: string, changes: Partial<AttendanceCount>): Promise<void>;
  listQuickLinks(): Promise<QuickLink[]>;
  createQuickLink(row: QuickLink): Promise<void>;
  updateQuickLink(id: string, changes: Partial<QuickLink>): Promise<void>;
  listFolders(): Promise<FolderLink[]>;
  createFolder(row: FolderLink): Promise<void>;
  updateFolder(id: string, changes: Partial<FolderLink>): Promise<void>;
  listWorkflowCards(): Promise<WorkflowCard[]>;
  listCardActions(): Promise<CardAction[]>;
  listNotificationPrefs(): Promise<NotificationPrefs[]>;
  saveNotificationPrefs(row: NotificationPrefs): Promise<void>;
  listPushSubscriptions(): Promise<PushSubscriptionRow[]>;
  savePushSubscription(row: PushSubscriptionRow): Promise<void>;
  deletePushSubscription(id: string): Promise<void>;
}
