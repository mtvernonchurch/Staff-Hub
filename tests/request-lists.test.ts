import { describe, expect, it } from "vitest";
import { MemoryStore } from "@/lib/data/memory-store";
import { createSeed } from "@/lib/data/mock-data";
import { allowedRequestStatuses } from "@/lib/domain/permissions";
import { deskRows, waitingOnRequest } from "@/lib/domain/request-desk";
import type { DeskRequest } from "@/lib/data/types";
import { createRequest, updateRequest } from "@/lib/services/hub";

const today = new Date(Date.UTC(2026, 11, 8)); // Tue, Dec 8, 2026
const seed = createSeed(today);
const person = (name: string) => seed.staff.find((row) => row.name === name)!;
const avery = person("Avery Quinn"); // admin
const harper = person("Harper Diaz"); // admin
const blake = person("Blake Nguyen"); // staff
const dana = person("Dana Ruiz"); // staff

function request(overrides: Partial<DeskRequest> = {}): DeskRequest {
  return {
    id: "req_test",
    title: "Christmas services handout",
    details: "Print 300",
    neededBy: "",
    link: "",
    needed: "Print",
    requestedBy: avery.name,
    assignedTo: "",
    status: "New",
    draftLink: "",
    created: "2026-12-08",
    updated: "2026-12-08",
    ...overrides,
  } as DeskRequest;
}

describe("A general request", () => {
  it("waits on every admin until someone has it", () => {
    const row = request();
    expect(waitingOnRequest(avery, row)).toBe(true);
    expect(waitingOnRequest(harper, row)).toBe(true);
    expect(waitingOnRequest(blake, row)).toBe(false);
  });

  it("leaves the sender's list once it is sent to someone, and shows on theirs", () => {
    const row = request({ assignedTo: dana.name });
    expect(waitingOnRequest(dana, row)).toBe(true);
    expect(waitingOnRequest(avery, row)).toBe(false);
    expect(waitingOnRequest(harper, row)).toBe(false);
  });

  it("goes back to the person who asked only when a draft is ready for them", () => {
    const row = request({ assignedTo: dana.name, status: "Ready for review", draftLink: "https://example.com/d" });
    expect(waitingOnRequest(avery, row)).toBe(true);
    expect(waitingOnRequest(dana, row)).toBe(false);
  });

  it("clears from everyone's list once it is done, declined or withdrawn", () => {
    for (const status of ["Done", "Declined", "Withdrawn"] as const) {
      const row = request({ assignedTo: dana.name, status });
      for (const viewer of [avery, harper, blake, dana]) expect(waitingOnRequest(viewer, row)).toBe(false);
    }
  });

  it("can be started and finished by the staff member it was sent to", () => {
    const row = request({ assignedTo: dana.name });
    expect(allowedRequestStatuses(dana, row)).toContain("In progress");
    expect(allowedRequestStatuses(dana, { ...row, status: "In progress" })).toEqual(expect.arrayContaining(["Done", "Ready for review"]));
    expect(allowedRequestStatuses(blake, row)).toEqual([]);
  });

  it("is off every list once the person it was sent to marks it done", async () => {
    const store = new MemoryStore(createSeed(today));
    const created = await createRequest(
      { store, actor: avery, today },
      { title: "Christmas services handout", details: "Print 300", neededBy: "", link: "", channels: ["Weekly email"] },
    );
    const open = async (viewer: typeof avery) =>
      deskRows([(await store.getRequest(created.id))!], [], [], today).filter((row) => row.waitingOn(viewer));
    expect(await open(harper)).toHaveLength(1);

    await updateRequest({ store, actor: harper, today }, created.id, { assignedTo: dana.name });
    expect(await open(dana)).toHaveLength(1);
    expect(await open(avery)).toHaveLength(0);
    expect(await open(harper)).toHaveLength(0);

    await updateRequest({ store, actor: dana, today }, created.id, { status: "In progress" });
    await updateRequest({ store, actor: dana, today }, created.id, { status: "Done" });
    expect((await store.getRequest(created.id))!.status).toBe("Done");
    for (const viewer of [avery, harper, dana]) expect(await open(viewer)).toHaveLength(0);
  });
});
