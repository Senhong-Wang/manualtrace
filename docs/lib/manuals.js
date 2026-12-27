// Original fixtures. These model names, codes and specifications are fictional.
// A section keeps its number across revisions. Only the edition in this manifest is live.
export const editions = Object.freeze({ "VX-4": 3, "VX-7": 5 });

const pages = [
  ["VX-4", 3, "2.1", "E17", "Missing reference image",
    "E17 means the inspection recipe has no reference image. Select a saved reference under Recipe → Reference, then reopen the preview."],
  ["VX-4", 3, "2.2", "E24", "Preview queue full",
    "E24 appears when the preview queue contains 12 pending frames. Close unused preview panels to release the queue."],
  ["VX-4", 3, "2.3", "E39", "Unrecognized recipe",
    "E39 means the recipe came from an incompatible camera. Import a VX-4 recipe from the local library."],
  ["VX-4", 3, "3.1", null, "Event log retention",
    "The event log keeps 7 days of history. At midnight the recorder removes entries older than 7 days."],
  ["VX-4", 3, "3.2", null, "Image export format",
    "The image export panel saves individual frames as PNG files. Batch export is unavailable on this model."],
  ["VX-4", 3, "4.1", null, "Preview frame rate",
    "Live preview runs at a maximum of 24 frames per second at full resolution."],
  ["VX-4", 3, "4.2", null, "Recipe storage capacity",
    "The local library stores up to 16 inspection recipes. Archived recipes count toward the same limit."],
  ["VX-4", 3, "5.1", null, "Display language",
    "Open Settings → Display → Language to switch between English and German. The selection applies to the current user."],

  ["VX-7", 5, "2.1", "E17", "Trigger clock drift",
    "E17 means the trigger clock differs from the line clock by more than 8 ms. Compare the two timestamps in Diagnostics → Timing."],
  ["VX-7", 5, "2.2", "E24", "Duplicate frame identifier",
    "E24 means two consecutive frames share an identifier. The sequence inspector lists both timestamps and the repeated identifier."],
  ["VX-7", 5, "2.3", "E52", "Missing color profile",
    "E52 means the active recipe refers to a missing color profile. Choose a stored profile in the recipe editor."],
  ["VX-7", 5, "3.1", null, "Event log retention",
    "The event log keeps 30 days of history. Exporting a log does not extend its retention period."],
  ["VX-7", 5, "3.2", null, "Image export format",
    "The image export panel supports PNG and TIFF files. Select TIFF to preserve the original 16-bit pixel values."],
  ["VX-7", 5, "4.1", null, "Preview frame rate",
    "Live preview runs at a maximum of 60 frames per second at full resolution. The thumbnail grid refreshes less often."],
  ["VX-7", 5, "4.2", null, "Recipe storage capacity",
    "The local library stores up to 128 inspection recipes across all workspaces. Export a copy before removing a recipe."],
  ["VX-7", 5, "5.1", null, "Display language",
    "Open Settings → Workspace → Language to choose English, German or Chinese. Each workspace keeps its own preference."],

  // Superseded pages deliberately remain searchable. A lexical match can be misleading.
  ["VX-4", 2, "2.1", "E17", "E17 reference error",
    "E17 means an empty reference slot. E17 appears on the preview screen."],
  ["VX-4", 2, "4.2", null, "Recipe storage capacity",
    "The library stores 8 recipes."],
  ["VX-7", 4, "2.1", "E17", "E17 clock warning",
    "E17 means clock drift above 12 ms. E17 is recorded in the log."],
  ["VX-7", 4, "3.1", null, "Event log retention",
    "Event log retention is 14 days."],
];

export const manuals = pages.map(([model, revision, section, code, title, text]) => ({
  id: model + "/r" + revision + "/" + section,
  model, revision, section, code, title, text,
}));
