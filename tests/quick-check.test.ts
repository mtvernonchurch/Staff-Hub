import { describe, expect, it } from "vitest";
import { MemoryStore } from "@/lib/data/memory-store";
import { createSeed } from "@/lib/data/mock-data";
import type { DeskRequest, GraphicsRequest } from "@/lib/data/types";
import { deskRows, quickForGraphics, quickForRequest } from "@/lib/domain/request-desk";
import { createTimeAway } from "@/lib/services/desk";
import { finishGraphicsRequest } from "@/lib/services/graphics-review";
import { createRequest, createSocialRequest, updateRequest } from "@/lib/services/hub";

const today = new Date(Date.UTC(2026, 11, 21)); // Mon, Dec 21, 2026
const seed = createSeed(today);
const person = (name: string) => seed.staff.find((row) => row.name === name)!;
const avery = person("Avery Quinn"); // admin, graphics owner
const blake = person("Blake Nguyen"); // staff
const dana = person("Dana Ruiz"); // staff
const frankie = person("Frankie Hale"); // staff, supplies and social owner

function request(overrides: Partial<DeskRequest> = {}): DeskRequest {
  return {
    id: "req1", title: "Christmas Eve slide", details: "", neededBy: "", link: "", needed: "Sunday announcement",
    requestedBy: blake.name, assignedTo: "", status: "New", draftLink: "", created: "", ...overrides,
  } as DeskRequest;
}

function graphic(overrides: Partial<GraphicsRequest> = {}): GraphicsRequest {
  return {
    id: "gfx1", requestedBy: blake.name, requesterEmail: blake.email, ministry: "Students", needed: "A slide", platforms: "Sunday slides",
    event: "Jingle Jam", eventDate: "", neededBy: "", description: "", links: "", status: "Received", assignedTo: avery.name, created: "", ...overrides,
  } as GraphicsRequest;
}

describe("The one-tap check on a request list", () => {
  it("lets whoever has a request mark it done, even straight from New", () => {
    expect(quickForRequest(avery, request())).toBe("done");
    expect(quickForRequest(dana, request({ assignedTo: dana.name }))).toBe("done");
    expect(quickForRequest(dana, request())).toBeNull();
  });

  it("asks the person who asked to approve a draft that's ready for them", () => {
    const ready = request({ status: "Ready for review", assignedTo: dana.name, draftLink: "https://example.com/d" });
    expect(quickForRequest(blake, ready)).toBe("approve");
    expect(quickForRequest(dana, ready)).toBeNull();
  });

  it("lets the person who handles supplies check off an order as soon as it's in", () => {
    const order = request({ needed: "Office supplies", assignedTo: frankie.name });
    expect(quickForRequest(frankie, order)).toBe("done");
  });

  it("gives graphics an Approve for the person who asked and a Done for whoever handles it", () => {
    expect(quickForGraphics(blake, graphic({ status: "Ready for review" }), avery.name)).toBe("approve");
    expect(quickForGraphics(avery, graphic({ status: "Ready for review" }), avery.name)).toBeNull();
    expect(quickForGraphics(avery, graphic({ status: "In progress" }), avery.name)).toBe("done");
    expect(quickForGraphics(dana, graphic({ status: "In progress" }), avery.name)).toBeNull();
    expect(quickForGraphics(avery, graphic({ status: "Approved" }), avery.name)).toBeNull();
  });

  it("gives time away an Approve for the person who decides it, and finished rows nothing", async () => {
    const store = new MemoryStore(createSeed(today));
    const away = await createTimeAway({ store, actor: blake, today }, { kind: "PTO/vacation", start: "2026-12-28", end: "2026-12-29", halfDay: false, notes: "", coverage: "" });
    const [row] = deskRows([], [], [away], today);
    expect(row.quick(avery)).toBe("approve");
    expect(row.quick(blake)).toBeNull();
    const [done] = deskRows([request({ status: "Done" })], [], [], today);
    expect(done.quick(avery)).toBeNull();
  });
});

describe("Checking a request off", () => {
  it("marks a request done in one step and takes it off every list", async () => {
    const store = new MemoryStore(createSeed(today));
    const row = await createRequest({ store, actor: blake, today }, { title: "Christmas Eve slide", details: "Candlelight at 5", neededBy: "", link: "", channels: ["Sunday announcement"] });
    await updateRequest({ store, actor: avery, today }, row.id, { status: "Done" });
    const saved = (await store.getRequest(row.id))!;
    expect(saved.status).toBe("Done");
    const [desk] = deskRows([saved], [], [], today);
    expect(desk.finished).toBe(true);
    expect(desk.waitingOn(avery)).toBe(false);
  });

  it("checks off a social media post from New", async () => {
    const store = new MemoryStore(createSeed(today));
    const row = await createSocialRequest({ store, actor: blake, today }, { title: "Advent post", ministry: "", platforms: ["Facebook"], postOn: "", copy: "Advent starts Sunday.", link: "" });
    await updateRequest({ store, actor: frankie, today }, row.id, { status: "Done" });
    expect((await store.getRequest(row.id))!.status).toBe("Done");
  });

  it("checks off a graphics request without the draft review, but not one waiting on the person who asked", async () => {
    const store = new MemoryStore(createSeed(today));
    await store.createGraphicsRequest(graphic({ id: "gfx_open", status: "In progress" }));
    await store.createGraphicsRequest(graphic({ id: "gfx_ready", status: "Ready for review" }));
    await finishGraphicsRequest({ store, actor: avery, today }, "gfx_open");
    const saved = (await store.listGraphicsRequests()).find((row) => row.id === "gfx_open")!;
    expect(saved.status).toBe("Done");
    expect(deskRows([], [saved], [], today)[0].finished).toBe(true);
    await expect(finishGraphicsRequest({ store, actor: avery, today }, "gfx_ready")).rejects.toThrow(/waiting on the person who asked/);
    await expect(finishGraphicsRequest({ store, actor: dana, today }, "gfx_open")).rejects.toThrow();
  });
});
