import { describe, expect, it } from "vitest";
import { MemoryStore } from "@/lib/data/memory-store";
import { createSeed } from "@/lib/data/mock-data";
import { allowedRequestStatuses } from "@/lib/domain/permissions";
import { waitingOnRequest } from "@/lib/domain/request-desk";
import { noticesFor, type HubEvent } from "@/lib/notify/events";
import { setSupplyOwner } from "@/lib/services/desk";
import { createRequest, updateRequest } from "@/lib/services/hub";

const seed = createSeed();
const person = (name: string) => seed.staff.find((row) => row.name === name)!;
const avery = person("Avery Quinn"); // admin
const blake = person("Blake Nguyen"); // staff
const frankie = person("Frankie Hale"); // office assistant, the sample supplies owner

function recorder() {
  const events: HubEvent[] = [];
  return { events, notify: (event: HubEvent) => void events.push(event) };
}

const order = { title: "Copy paper and ink", details: "2 boxes paper, 1 black ink", neededBy: "2026-12-07", link: "" };

describe("office supply orders", () => {
  it("go to the supplies owner, as their own kind of request", async () => {
    const store = new MemoryStore(createSeed());
    const { events, notify } = recorder();
    const row = await createRequest({ store, actor: blake, notify }, { ...order, channels: ["Office supplies", "Graphic"] });
    expect(row.needed).toBe("Office supplies");
    expect(row.assignedTo).toBe("Frankie Hale");
    expect(events.map((event) => event.type)).toEqual(["request.created"]);
    const notices = noticesFor(events[0], blake, seed.staff);
    expect(notices.map((notice) => notice.name)).toEqual(["Frankie Hale"]);
    expect(notices[0].title).toBe("Office supply order: Copy paper and ink");
  });

  it("go to the admins when no one is set", async () => {
    const data = createSeed();
    data.settings = data.settings.filter((row) => row.key !== "Office Supplies Owner");
    const store = new MemoryStore(data);
    const { events, notify } = recorder();
    const row = await createRequest({ store, actor: blake, notify }, { ...order, channels: ["Office supplies"] });
    expect(row.assignedTo).toBe("");
    expect(noticesFor(events[0], blake, seed.staff).map((notice) => notice.name).sort()).toEqual(["Avery Quinn", "Harper Diaz"]);
  });

  it("let the owner mark them Ordered, then Done, and tell the person who asked", async () => {
    const store = new MemoryStore(createSeed());
    const row = await createRequest({ store, actor: blake }, { ...order, channels: ["Office supplies"] });
    // Done straight from New is allowed, so an order picked up the same day can be checked off.
    expect(allowedRequestStatuses(frankie, row)).toEqual(["Ordered", "Done", "Declined"]);
    expect(allowedRequestStatuses(blake, row)).toEqual(["Withdrawn"]);
    const { events, notify } = recorder();
    await updateRequest({ store, actor: frankie, notify }, row.id, { status: "Ordered" });
    const ordered = (await store.getRequest(row.id))!;
    expect(ordered.status).toBe("Ordered");
    expect(allowedRequestStatuses(frankie, ordered)).toEqual(["Done"]);
    expect(allowedRequestStatuses(blake, ordered)).toEqual([]);
    const notices = noticesFor(events[0], frankie, seed.staff);
    expect(notices.map((notice) => notice.name)).toEqual(["Blake Nguyen"]);
    expect(notices[0].title).toBe("Ordered: Copy paper and ink");
    await updateRequest({ store, actor: frankie, notify }, row.id, { status: "Done" });
    expect(noticesFor(events[1], frankie, seed.staff)[0].title).toBe("Your supplies are in: Copy paper and ink");
  });

  it("wait on the owner, not every admin", async () => {
    const store = new MemoryStore(createSeed());
    const row = await createRequest({ store, actor: blake }, { ...order, channels: ["Office supplies"] });
    expect(waitingOnRequest(frankie, row)).toBe(true);
    expect(waitingOnRequest(avery, row)).toBe(false);
    expect(waitingOnRequest(blake, row)).toBe(false);
  });

  it("can only have their owner changed by an admin", async () => {
    const store = new MemoryStore(createSeed());
    await expect(setSupplyOwner({ store, actor: blake }, "Blake Nguyen")).rejects.toThrow(/Only an admin/);
    await setSupplyOwner({ store, actor: avery }, "Dana Ruiz");
    const row = await createRequest({ store, actor: blake }, { ...order, channels: ["Office supplies"] });
    expect(row.assignedTo).toBe("Dana Ruiz");
  });
});
