import { describe, expect, it } from "vitest";
import { MemoryStore } from "@/lib/data/memory-store";
import { createSeed } from "@/lib/data/mock-data";
import { maintenanceRequestDraft, maintenanceSummary, type MaintenanceRequestInput } from "@/lib/domain/maintenance-request";
import { allowedRequestStatuses } from "@/lib/domain/permissions";
import { deskRows, waitingOnRequest } from "@/lib/domain/request-desk";
import { noticesFor, type HubEvent } from "@/lib/notify/events";
import { setMaintenanceOwner } from "@/lib/services/desk";
import { createMaintenanceRequest, updateRequest } from "@/lib/services/hub";

const today = new Date(Date.UTC(2026, 10, 30)); // Mon, Nov 30, 2026
const seed = createSeed(today);
const person = (name: string) => seed.staff.find((row) => row.name === name)!;
const avery = person("Avery Quinn"); // admin, the sample maintenance owner
const harper = person("Harper Diaz"); // admin
const blake = person("Blake Nguyen"); // staff
const dana = person("Dana Ruiz"); // staff

function recorder() {
  const events: HubEvent[] = [];
  return { events, notify: (event: HubEvent) => void events.push(event) };
}

const base: MaintenanceRequestInput = {
  title: "Kitchen sink is leaking",
  where: "Fellowship Hall kitchen",
  urgency: "Today",
  details: "Water under the cabinet. I put a towel down.",
  link: "",
};

describe("maintenance write-up", () => {
  it("says where, how soon, and what's wrong, and sets the date from how soon", () => {
    const draft = maintenanceRequestDraft(base, today);
    expect(draft.neededBy).toBe("11/30/2026");
    expect(draft.details).toBe(
      ["Where: Fellowship Hall kitchen", "How soon: Today", "What's wrong: Water under the cabinet. I put a towel down."].join("\n"),
    );
    expect(maintenanceRequestDraft({ ...base, urgency: "This week" }, today).neededBy).toBe("12/7/2026");
    expect(maintenanceRequestDraft({ ...base, urgency: "No rush" }, today).neededBy).toBe("");
  });

  it("stops requests missing what someone needs to find and fix it", () => {
    expect(() => maintenanceRequestDraft({ ...base, title: " " }, today)).toThrow(/What needs fixing/);
    expect(() => maintenanceRequestDraft({ ...base, where: "" }, today)).toThrow(/Where is it/);
    expect(() => maintenanceRequestDraft({ ...base, urgency: "Yesterday" }, today)).toThrow(/how soon/);
    expect(() => maintenanceRequestDraft({ ...base, details: "" }, today)).toThrow(/what's wrong/);
  });

  it("sums up for an alert", () => {
    expect(maintenanceSummary(maintenanceRequestDraft(base, today).details)).toBe("Fellowship Hall kitchen. Needed: today");
  });
});

describe("maintenance requests", () => {
  it("land on the maintenance owner, with an alert", async () => {
    const store = new MemoryStore(createSeed(today));
    const { events, notify } = recorder();
    const row = await createMaintenanceRequest({ store, actor: blake, notify, today }, base);
    expect(row.needed).toBe("Maintenance");
    expect(row.assignedTo).toBe("Avery Quinn");
    expect(waitingOnRequest(avery, row)).toBe(true);
    expect(waitingOnRequest(harper, row)).toBe(false);
    const notices = noticesFor(events[0], blake, seed.staff);
    expect(notices.map((notice) => notice.name)).toEqual(["Avery Quinn"]);
    expect(notices[0].title).toBe("Maintenance: Kitchen sink is leaking");
    expect(notices[0].body).toBe("From Blake Nguyen. Fellowship Hall kitchen. Needed: today");
    const [desk] = deskRows([row], [], [], today);
    expect(desk.kind).toBe("maintenance");
    expect(desk.shortNotice).toBe(true);
  });

  it("can be handed to someone else, who then sees it and can work it", async () => {
    const store = new MemoryStore(createSeed(today));
    const row = await createMaintenanceRequest({ store, actor: blake, today }, { ...base, urgency: "No rush" });
    const { events, notify } = recorder();
    await updateRequest({ store, actor: avery, notify, today }, row.id, { assignedTo: "Dana Ruiz" });
    const handed = (await store.getRequest(row.id))!;
    expect(handed.assignedTo).toBe("Dana Ruiz");
    expect(waitingOnRequest(dana, handed)).toBe(true);
    expect(waitingOnRequest(avery, handed)).toBe(false);
    const notices = noticesFor(events[0], avery, seed.staff);
    expect(notices.map((notice) => notice.name)).toEqual(["Dana Ruiz"]);
    expect(notices[0].title).toBe("Maintenance assigned to you: Kitchen sink is leaking");
    expect(notices[0].body).toBe("From Blake Nguyen. Fellowship Hall kitchen. Needed: no rush");
    expect(allowedRequestStatuses(dana, handed)).toEqual(["In progress", "Done", "Declined"]);
  });

  it("only lets an admin hand it off", async () => {
    const store = new MemoryStore(createSeed(today));
    const row = await createMaintenanceRequest({ store, actor: blake, today }, base);
    await expect(updateRequest({ store, actor: blake, today }, row.id, { assignedTo: "Dana Ruiz" })).rejects.toThrow(/Only an admin/);
  });

  it("keep the person who asked posted: being worked on, then fixed", async () => {
    const store = new MemoryStore(createSeed(today));
    const row = await createMaintenanceRequest({ store, actor: blake, today }, base);
    await updateRequest({ store, actor: avery, today }, row.id, { assignedTo: "Dana Ruiz" });
    const started = recorder();
    await updateRequest({ store, actor: dana, notify: started.notify, today }, row.id, { status: "In progress" });
    const workingOn = noticesFor(started.events[0], dana, seed.staff);
    expect(workingOn.map((notice) => [notice.name, notice.title, notice.body])).toEqual([
      ["Blake Nguyen", "Being worked on: Kitchen sink is leaking", "Dana Ruiz is working on it."],
    ]);
    const inProgress = (await store.getRequest(row.id))!;
    expect(waitingOnRequest(dana, inProgress)).toBe(true);
    expect(allowedRequestStatuses(dana, inProgress)).toEqual(["Done", "Declined"]);
    expect(allowedRequestStatuses(blake, inProgress)).toEqual([]);
    const fixed = recorder();
    await updateRequest({ store, actor: dana, notify: fixed.notify, today }, row.id, { status: "Done" });
    expect(noticesFor(fixed.events[0], dana, seed.staff)[0].title).toBe("Fixed: Kitchen sink is leaking");
    expect(waitingOnRequest(dana, (await store.getRequest(row.id))!)).toBe(false);
  });

  it("can be withdrawn by the person who asked while it's new", async () => {
    const store = new MemoryStore(createSeed(today));
    const row = await createMaintenanceRequest({ store, actor: blake, today }, base);
    expect(allowedRequestStatuses(blake, row)).toEqual(["Withdrawn"]);
    expect(allowedRequestStatuses(avery, row)).toEqual(["In progress", "Done", "Declined"]);
  });

  it("go to every admin when no owner is set, and only an admin can set one", async () => {
    const data = createSeed(today);
    data.settings = data.settings.filter((row) => row.key !== "Maintenance Owner");
    const store = new MemoryStore(data);
    const { events, notify } = recorder();
    const row = await createMaintenanceRequest({ store, actor: blake, notify, today }, base);
    expect(row.assignedTo).toBe("");
    expect(noticesFor(events[0], blake, seed.staff).map((notice) => notice.name).sort()).toEqual(["Avery Quinn", "Harper Diaz"]);
    await expect(setMaintenanceOwner({ store, actor: blake, today }, "Blake Nguyen")).rejects.toThrow(/Only an admin/);
    await setMaintenanceOwner({ store, actor: harper, today }, "Avery Quinn");
    expect((await createMaintenanceRequest({ store, actor: blake, today }, base)).assignedTo).toBe("Avery Quinn");
  });

  it("only take an https photo link", async () => {
    const store = new MemoryStore(createSeed(today));
    await expect(createMaintenanceRequest({ store, actor: blake, today }, { ...base, link: "javascript:alert(1)" })).rejects.toThrow(/photo link/i);
    const row = await createMaintenanceRequest({ store, actor: blake, today }, { ...base, link: "https://drive.google.com/file/d/abc" });
    expect(row.link).toBe("https://drive.google.com/file/d/abc");
  });
});
