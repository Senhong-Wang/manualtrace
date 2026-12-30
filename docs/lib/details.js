// A section may describe the cause of an alarm without locating its message.
// Each entry binds a question subject to a reviewed phrase in one edition.
// These annotations never enter the BM25 index or the quoted passage.
export const evidence = {
  location: {
    "VX-4/r3/2.1": [["reference"], "Recipe → Reference"],
    "VX-4/r3/2.3": [["recipe"], "from the local library"],
    "VX-4/r3/4.2": [["recipe"], "local library"],
    "VX-4/r3/5.1": [["language", "english", "german"], "Settings → Display → Language"],
    "VX-7/r5/2.1": [["timestamps"], "Diagnostics → Timing"],
    "VX-7/r5/2.2": [["timestamps", "identifier"], "sequence inspector"],
    "VX-7/r5/2.3": [["profile"], "recipe editor"],
    "VX-7/r5/4.2": [["recipe"], "local library"],
    "VX-7/r5/5.1": [["language", "english", "german", "chinese"], "Settings → Workspace → Language"],
  },
  panel: {
    "VX-4/r3/3.2": [["export", "png"], "image export panel"],
    "VX-7/r5/3.2": [["export", "tiff", "png"], "image export panel"],
  },
  duration: {
    "VX-4/r3/3.1": [["log", "retention"], "7 days of history"],
    "VX-7/r5/3.1": [["log", "retention"], "30 days of history"],
  },
};

function supported(kind, page, terms) {
  const entry = evidence[kind][page.id];
  if (!entry) return false;
  const [subjects, phrase] = entry;
  return page.text.includes(phrase) && subjects.some(word => terms.includes(word));
}

export function missingDetail(question, page, terms) {
  // Recover cues lost during tokenization from the original question. A time
  // threshold in milliseconds does not establish how long a warning lasts.
  const text = question.normalize("NFKC").toLowerCase();
  if (/\b(?:where|wo)\b|哪里|哪儿|何处|什么位置/u.test(text)) {
    // The export panel locates an action. It cannot tell us a file destination.
    const action = /\bwhere\s+(?:can|do|should|could)\s+i\s+(?:export|select)\b/u.test(text);
    if (!supported("location", page, terms) && !(action && supported("panel", page, terms))) {
      return "missing-location";
    }
  }
  if (/\b(?:how\s+long|wie\s+lange)\b|多久|几天/u.test(text) && !supported("duration", page, terms)) {
    return "missing-duration";
  }
  return null;
}
