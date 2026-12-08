import { describe, expect, it, vi } from "vitest";
import { MemoryStore } from "@/lib/data/memory-store";
import { createSeed } from "@/lib/data/mock-data";
import { graphicLink, graphicSrc } from "@/lib/domain/graphics";
import { deskRows } from "@/lib/domain/request-desk";
import { graphicsCells, requestCells, toGraphicsRequest, toRequest } from "@/lib/sheets/mappers";
import { COLUMNS } from "@/lib/sheets/schema";
import { createGraphicsRequest } from "@/lib/services/desk";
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
