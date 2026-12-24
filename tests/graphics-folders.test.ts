import { describe, expect, it } from "vitest";
import { MemoryStore } from "@/lib/data/memory-store";
import { createSeed } from "@/lib/data/mock-data";
import { GRAPHICS_DRIVE_FOLDER } from "@/lib/domain/graphics-request";
import {
  GRAPHICS_FINAL_FOLDER_ID,
  GRAPHICS_FOLDER_SETTING,
  finalFolderId,
  requestFilesFolderId,
} from "@/lib/graphics/folders";

const today = new Date("2026-12-09T18:00:00Z");
const oldFolder = "1tA05e32_wsldiFaIb-ebhDCI_sufZuH6";

describe("graphics folders", () => {
  it("copies approved files to Finalized Packages, not the old Staff Hub Graphics folder", async () => {
    const store = new MemoryStore(createSeed(today));
    await store.setSetting(GRAPHICS_FOLDER_SETTING, oldFolder);
    const env = { GOOGLE_GRAPHICS_FOLDER_ID: oldFolder };
    expect(await finalFolderId(store, env)).toBe(GRAPHICS_FINAL_FOLDER_ID);
    expect(GRAPHICS_FINAL_FOLDER_ID).toBe("1f6iXJamUOLlR_OJIdaDNYmKyINRFz3hw");
    expect(GRAPHICS_DRIVE_FOLDER).toBe(`https://drive.google.com/drive/folders/${GRAPHICS_FINAL_FOLDER_ID}`);
    expect(await requestFilesFolderId(store, env)).toBe(oldFolder);
  });

  it("lets a finals setting or env var move the destination", async () => {
    const store = new MemoryStore(createSeed(today));
    const moved = "finalsFolderId99";
    expect(await finalFolderId(store, { GOOGLE_GRAPHICS_FINALS_FOLDER_ID: moved })).toBe(moved);
    await store.setSetting("Graphics Finals Folder", "sheetFinalsFolder");
    expect(await finalFolderId(store, { GOOGLE_GRAPHICS_FINALS_FOLDER_ID: moved })).toBe("sheetFinalsFolder");
  });

  it("refuses to save a request file into the finals folder", async () => {
    const store = new MemoryStore(createSeed(today));
    await store.setSetting(GRAPHICS_FOLDER_SETTING, GRAPHICS_FINAL_FOLDER_ID);
    await expect(requestFilesFolderId(store, {})).rejects.toThrow(/Finalized Packages/);
  });
});
