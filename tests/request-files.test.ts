import { describe, expect, it, vi } from "vitest";
import { MemoryStore } from "@/lib/data/memory-store";
import { createSeed } from "@/lib/data/mock-data";
import { graphicLink, graphicSrc } from "@/lib/domain/graphics";
import { deskRows } from "@/lib/domain/request-desk";
import { graphicsCells, requestCells, toGraphicsRequest, toRequest } from "@/lib/sheets/mappers";
import { COLUMNS } from "@/lib/sheets/schema";
import { canChangeFiles, fileList, MAX_REQUEST_FILES, withFile, withoutFile } from "@/lib/domain/request-files";
import { noticesFor, type HubEvent } from "@/lib/notify/events";
import { createGraphicsRequest, createTimeAway } from "@/lib/services/desk";
import { addRequestFile, removeRequestFile } from "@/lib/services/request-files";
import { createMaintenanceRequest, createRequest, createSocialRequest } from "@/lib/services/hub";

const today = new Date(Date.UTC(2026, 11, 8)); // Tue, Dec 8, 2026
const seed = createSeed(today);
const person = (name: string) => seed.staff.find((row) => row.name === name)!;
const blake = person("Blake Nguyen"); // staff
const frankie = person("Frankie Hale"); // staff, the sample social media owner
const link = graphicLink("sample0123456789ab");

describe("A file dropped into a request", () => {
  it("is saved and kept with a social media post, for whoever posts it", async () => {
    const store = new MemoryStore(createSeed(today));
    const saveFile = vi.fn(async () => link);
    const row = await createSocialRequest(
      { store, actor: blake, today },
      { title: "Jingle Jam this Sunday", ministry: "", platforms: ["Facebook"], postOn: "2026-12-12", copy: "Come sing at 4 PM.", link: "" },
      { saveFile },
    );
    expect(saveFile).toHaveBeenCalledWith("Jingle Jam this Sunday");
    expect((await store.getRequest(row.id))!.file).toBe(link);
    const [desk] = deskRows([(await store.getRequest(row.id))!], [], [], today);
    expect(desk.hasFile).toBe(true);
    expect(desk.waitingOn(frankie)).toBe(true);
  });

  it("is not saved when the request has a mistake in it", async () => {
    const store = new MemoryStore(createSeed(today));
    const saveFile = vi.fn(async () => link);
    await expect(
      createRequest({ store, actor: blake, today }, { title: "Christmas Eve slide", details: "", neededBy: "", link: "", channels: ["Sunday announcement"] }, { saveFile }),
    ).rejects.toThrow(/details/);
    await expect(
      createMaintenanceRequest(
        { store, actor: blake, today },
        { title: "Leak", where: "Kitchen", urgency: "Today", details: "Dripping", link: "not a link" },
        { saveFile },
      ),
    ).rejects.toThrow(/https/);
    await expect(
      createGraphicsRequest(
        { store, actor: blake, today },
        { ministry: "Students", needed: [], platforms: ["Instagram"], event: "Parent meeting", eventDate: "", neededBy: "", description: "Logo", links: "" },
        { saveFile },
      ),
    ).rejects.toThrow();
    expect(saveFile).not.toHaveBeenCalled();
  });

  it("is optional on every request", async () => {
    const store = new MemoryStore(createSeed(today));
    const row = await createRequest(
      { store, actor: blake, today },
      { title: "Christmas Eve slide", details: "Candlelight at 5 PM", neededBy: "", link: "", channels: ["Sunday announcement"] },
    );
    expect(row.file).toBe("");
    expect(deskRows([row], [], [], today)[0].hasFile).toBe(false);
  });

  it("is kept on a graphics request too", async () => {
    const store = new MemoryStore(createSeed(today));
    const row = await createGraphicsRequest(
      { store, actor: blake, today },
      { ministry: "Students", needed: ["Graphic"], platforms: ["Instagram"], event: "Parent meeting", eventDate: "", neededBy: "", description: "Use our logo", links: "" },
      { saveFile: async () => link },
    );
    expect(row.file).toBe(link);
    expect(deskRows([], [row], [], today)[0].hasFile).toBe(true);
  });

  it("has its own File column on both request tabs, and staff open it through the hub", () => {
    expect(COLUMNS.requests).toContain("File");
    expect(COLUMNS.graphicsRequests).toContain("File");
    expect(requestCells({ file: link }).File).toBe(link);
    expect(toRequest({ "Request ID": "req1", File: link })!.file).toBe(link);
    expect(graphicsCells({ file: link }).File).toBe(link);
    expect(toGraphicsRequest({ "Request ID": "gfx1", File: link })!.file).toBe(link);
    expect(graphicSrc(link)).toBe("/api/graphics/sample0123456789ab");
  });
});

describe("Adding a file to a request later", () => {
  const avery = person("Avery Quinn"); // admin
  const dana = person("Dana Ruiz"); // staff, not on these requests
  const second = graphicLink("sample9876543210cd");

  function recorder() {
    const events: HubEvent[] = [];
    return { events, notify: (event: HubEvent) => void events.push(event) };
  }

  it("lets the person who asked add more files, and tells whoever has it", async () => {
    const store = new MemoryStore(createSeed(today));
    const row = await createSocialRequest(
      { store, actor: blake, today },
      { title: "Jingle Jam this Sunday", ministry: "", platforms: ["Facebook"], postOn: "2026-12-12", copy: "Come sing at 4 PM.", link: "" },
      { saveFile: async () => link },
    );
    const { events, notify } = recorder();
    await addRequestFile({ store, actor: blake, today, notify }, "request", row.id, async () => second);
    expect(fileList((await store.getRequest(row.id))!.file)).toEqual([link, second]);
    const notices = noticesFor(events[0], blake, seed.staff);
    expect(notices.map((notice) => notice.name)).toEqual([frankie.name]);
    expect(notices[0].title).toBe("File added: Jingle Jam this Sunday");
  });

  it("lets whoever has it add the finished file, and tells the person who asked", async () => {
    const store = new MemoryStore(createSeed(today));
    const row = await createSocialRequest(
      { store, actor: blake, today },
      { title: "Advent post", ministry: "", platforms: ["Facebook"], postOn: "", copy: "Advent starts Sunday.", link: "" },
    );
    const { events, notify } = recorder();
    await addRequestFile({ store, actor: frankie, today, notify }, "request", row.id, async () => link);
    expect(fileList((await store.getRequest(row.id))!.file)).toEqual([link]);
    expect(noticesFor(events[0], frankie, seed.staff).map((notice) => notice.name)).toEqual([blake.name]);
  });

  it("keeps people who aren't on the request from changing its files, and saves nothing for them", async () => {
    const store = new MemoryStore(createSeed(today));
    const row = await createSocialRequest(
      { store, actor: blake, today },
      { title: "Advent post", ministry: "", platforms: ["Facebook"], postOn: "", copy: "Advent starts Sunday.", link: "" },
      { saveFile: async () => link },
    );
    const saveFile = vi.fn(async () => second);
    await expect(addRequestFile({ store, actor: dana, today }, "request", row.id, saveFile)).rejects.toThrow(/Only the person who asked/);
    expect(saveFile).not.toHaveBeenCalled();
    await expect(removeRequestFile({ store, actor: dana, today }, "request", row.id, link)).rejects.toThrow(/Only the person who asked/);
    await addRequestFile({ store, actor: avery, today }, "request", row.id, saveFile);
    expect(saveFile).toHaveBeenCalledTimes(1);
  });

  it("works on graphics requests and time away, and a file can be removed", async () => {
    const store = new MemoryStore(createSeed(today));
    const graphic = await createGraphicsRequest(
      { store, actor: blake, today },
      { ministry: "Students", needed: ["Graphic"], platforms: ["Instagram"], event: "Parent meeting", eventDate: "", neededBy: "", description: "Use our logo", links: "" },
    );
    await addRequestFile({ store, actor: blake, today }, "graphics", graphic.id, async () => link);
    await addRequestFile({ store, actor: blake, today }, "graphics", graphic.id, async () => second);
    await removeRequestFile({ store, actor: blake, today }, "graphics", graphic.id, link);
    const saved = (await store.listGraphicsRequests()).find((item) => item.id === graphic.id)!;
    expect(fileList(saved.file)).toEqual([second]);

    const away = await createTimeAway(
      { store, actor: blake, today },
      { kind: "Conference/training", start: "2026-12-14", end: "2026-12-15", halfDay: false, notes: "", coverage: "" },
      { saveFile: async () => link },
    );
    expect(away.file).toBe(link);
    await addRequestFile({ store, actor: blake, today }, "away", away.id, async () => second);
    const savedAway = (await store.listTimeAway()).find((item) => item.id === away.id)!;
    expect(fileList(savedAway.file)).toEqual([link, second]);
    expect(deskRows([], [], [savedAway], today)[0].hasFile).toBe(true);
  });

  it("asks for a file, and stops at ten", async () => {
    const store = new MemoryStore(createSeed(today));
    const row = await createRequest(
      { store, actor: blake, today },
      { title: "Christmas Eve slide", details: "Candlelight at 5 PM", neededBy: "", link: "", channels: ["Sunday announcement"] },
    );
    await expect(addRequestFile({ store, actor: blake, today }, "request", row.id, undefined)).rejects.toThrow(/Choose a file/);
    const ten = Array.from({ length: MAX_REQUEST_FILES }, (_, index) => graphicLink(`sample${String(index).padStart(12, "0")}`)).join("\n");
    await store.updateRequest(row.id, { file: ten });
    const saveFile = vi.fn(async () => second);
    await expect(addRequestFile({ store, actor: blake, today }, "request", row.id, saveFile)).rejects.toThrow(/up to 10 files/);
    expect(saveFile).not.toHaveBeenCalled();
  });

  it("reads one Drive link per line and ignores anything else", () => {
    expect(fileList(`${link}\n\nnot a link\n${second}`)).toEqual([link, second]);
    expect(withFile("", link)).toBe(link);
    expect(withoutFile(`${link}\n${second}`, link)).toBe(second);
    expect(canChangeFiles(dana, { requestedBy: blake.name, assignedTo: frankie.name })).toBe(false);
    expect(canChangeFiles(frankie, { requestedBy: blake.name, assignedTo: frankie.name })).toBe(true);
  });
});
