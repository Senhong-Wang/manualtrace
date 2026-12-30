import { editions, manuals } from "./manuals.js";
import { missingDetail } from "./details.js";

export const strategies = ["bm25", "scoped", "glossary", "guarded"];

// Small, inspectable vocabulary for the three demo languages. Unknown words
// survive normalization so that an unsupported request can't become a match
// simply by dropping all its inconvenient terms.
const synonyms = {
  retention: "retained retain keep keeps kept history aufbewahrung aufbewahrungszeit gespeichert speichert speichern bleiben behält aufbewahrt aufbewahren",
  log: "logs logging eventlog protokolle protokoll ereignisprotokoll ereignisprotokolle",
  recipe: "recipes rezept rezepte rezepten",
  capacity: "limit slots maximum many anzahl kapazität viele speicherplätze",
  image: "images picture pictures bilder bild bilddateien bildexport",
  export: "exports exporting exported exportieren exportiert ausgabe",
  format: "formats file files filetype dateitypen dateiformate formatieren dateiformat formate",
  preview: "vorschau livebild livevorschau",
  frame: "frames",
  rate: "fps framerate bildrate bildfrequenz bildwiederholrate",
  language: "languages locale sprache sprachen displaysprache menüsprache anzeigesprache",
  display: "screen anzeige menü",
  clock: "uhr takt",
  drift: "abweichung",
  reference: "referenz referenzbild",
  event: "events ereignis",
  storage: "stored stores store speicher ablegen",
};
const lexicon = new Map(Object.entries(synonyms).flatMap(([key, words]) =>
  words.split(" ").map(word => [word, key])));
const chinese = {
  "事件日志": "event log", "日志": "log", "记录": "log", "保留": "retention", "保存多久": "retention",
  "图像": "image", "图片": "image", "导出": "export", "格式": "format", "文件": "file",
  "配方": "recipe", "容量": "capacity", "是多少": " ", "多少": "capacity", "存储": "storage", "保存": "storage",
  "帧率": "rate", "预览": "preview", "显示": "display", "语言": "language",
  "是什么意思": " ", "代表什么": " ", "什么意思": " ", "故障码": " ", "错误码": " ",
  "是什么": " ", "什么": " ", "多久": "retention", "几天": "retention", "能": " ", "支持": " ",
  "哪些": " ", "如何": " ", "切换": " ", "输出": "export", "哪种": " ", "的": " ", "个": " ", "有": " ", "可": " ", "以": " ",
};
const stop = new Set((
  "a an and are as at by can could do does for from get have how i in is it its my of on or please " +
  "show should tell that the this to what when where which why with you me about mean means meaning " +
  "error warning alarm fault code model camera explain change set switch support supported supports long last " +
  "was ist wie der die das den dem ein eine auf beim am im in mit bei für von zu welche welchen " +
  "welcher wie kann ich man hat und oder lange zeigt meldet fehler fehlercode bedeutet steht umstellen " +
  "kamera ändern einstellen unterstützt werden wird sich lässt es mein meine bitte"
).split(" "));

function clean(input) {
  return input.normalize("NFKC").toLowerCase()
    .replace(/[‐‑‒–—−]/g, "-")
    .replace(/\b(vx|e)[- ]?(\d+[a-z]*)(?![a-z0-9])/g, " $1$2 ");
}

function tokenize(input, expand) {
  let text = clean(input);
  if (expand) {
    for (const [phrase, term] of Object.entries(chinese)) {
      text = text.replaceAll(phrase, " " + term + " ");
    }
  }
  const tokens = text.match(/[a-zäöüß]+\d*[a-z]*|\d+|\p{Script=Han}+/gu) ?? [];
  return tokens.filter(term => !stop.has(term)).map(t => expand ? lexicon.get(t) ?? t : t);
}

function indexPages(expand) {
  const df = new Map();
  const entries = manuals.map(page => {
    const words = tokenize([page.model, page.title, page.text].join(" "), expand);
    const tf = new Map();
    for (const word of words) tf.set(word, (tf.get(word) ?? 0) + 1);
    for (const word of tf.keys()) df.set(word, (df.get(word) ?? 0) + 1);
    return { page, tf, length: words.length };
  });
  const mean = entries.reduce((sum, item) => sum + item.length, 0) / entries.length;
  return { entries, df, mean };
}

const plain = indexPages(false);
const multilingual = indexPages(true);

// Query-only normalization keeps document frequencies and BM25 weights fixed.
const questionWords = new Set(["wofür", "welches", "warum", "wieso", "weshalb"]);

function normalizedTerms(question) {
  const text = question.trim().replace(/^请问/u, "").replace(/[吗呢][?？。!！]*$/u, "");
  return tokenize(text, true).filter(word => !questionWords.has(word)).map(word => {
    // Only regular alphabetic forms with a known base. Never trim E52S, VX7S or ms.
    if (multilingual.df.has(word) || !/^[a-z]{3,}s$/.test(word)) return word;
    const base = word.slice(0, -1);
    return multilingual.df.has(base) ? base : word;
  });
}

// A single citation must not silently drop a second requested feature.
// Only current headings for the same model can supply the competing topic.
const headings = manuals
  .filter(page => page.revision === editions[page.model])
  .map(page => ({ page, terms: tokenize(page.title, true) }));

function needsAnotherSection(question, topic, best) {
  if (!/(?:\b(?:and|und)\b|和|以及|&)/iu.test(question)) return false;
  const missing = topic.filter(term => !best.matched.includes(term));
  return headings.some(({ page, terms }) =>
    page.model === best.page.model && page.id !== best.page.id &&
    terms.some(term => missing.includes(term)));
}

function rank(terms, { entries, df, mean }) {
  // BM25 with k1 = 1.2 and b = 0.75. Compute statistics over the same full
  // corpus for every scope, so a filter never changes a displayed score.
  return entries.map(({ page, tf, length }) => {
    let score = 0;
    const matched = terms.filter(word => tf.has(word));
    for (const word of matched) {
      const n = df.get(word);
      const idf = Math.log(1 + (entries.length - n + 0.5) / (n + 0.5));
      const f = tf.get(word);
      score += idf * (f * 2.2) / (f + 1.2 * (0.25 + 0.75 * length / mean));
    }
    return { page, score, matched };
  }).sort((a, b) => b.score - a.score || a.page.id.localeCompare(b.page.id, "en"));
}

export const explanations = {
  "missing-model": "Which camera do you mean? Include VX-4 or VX-7. The same code can have different meanings.",
  "multiple-models": "Ask about one model at a time so that each answer has a single source.",
  "unknown-model": "This library only covers VX-4 and VX-7. Check the model number.",
  "multiple-codes": "Include just one fault code per lookup.",
  "multiple-topics": "This question appears to need more than one section. Ask about each feature separately.",
  "unsupported-revision": "This tool only answers from current editions. Remove the revision to check the latest manual.",
  "no-topic": "Include a code or a topic such as log retention, image export or preview frame rate.",
  "no-source": "No current section covers that request for this model. Check the code or try a narrower question.",
  "weak-match": "The evidence covers too little of the question. Try asking about a single code or feature.",
  "partial-match": "The closest section leaves part of the question uncovered. Try a more specific lookup.",
  "missing-location": "I couldn't verify the requested location in the matching section.",
  "missing-duration": "I couldn't verify the requested duration in the matching section.",
  "ambiguous": "Two sections have similar support. Specify a fault code or a more precise feature.",
  "invalid-query": "Enter a question of 1 to 300 characters.",
};

function search(question, strategy, { normalize = true, requireAll = true } = {}) {
  if (!strategies.includes(strategy)) throw new RangeError("Unknown retrieval strategy");
  const guarded = strategy === "guarded";
  const expand = guarded || strategy === "glossary";
  const valid = typeof question === "string" && question.trim().length && question.length <= 300;
  const words = !valid ? [] : guarded && normalize ? normalizedTerms(question) : tokenize(question, expand);
  const terms = [...new Set(words)];
  const models = terms.filter(t => /^vx\d/.test(t)).map(t => "VX-" + t.slice(2));
  const codes = terms.filter(t => /^e\d/.test(t)).map(t => t.toUpperCase());
  const topic = terms.filter(t => !/^vx\d/.test(t));
  const ranked = rank(terms, expand ? multilingual : plain);
  for (const row of ranked) {
    const page = row.page;
    row.exclude = null;
    if (strategy !== "bm25") {
      if (models.length && !models.includes(page.model)) row.exclude = "Other model";
      else if (page.revision !== editions[page.model]) row.exclude = "Old revision";
      else if (guarded && codes.length && !codes.includes(page.code)) row.exclude = "Different code";
    }
  }
  const candidates = ranked.filter(r => !r.exclude && r.score > 0);
  const [best, runnerUp] = candidates;
  let reason = null;
  if (!valid) reason = "invalid-query";
  else if (guarded) {
    const supported = best ? topic.filter(t => best.matched.includes(t)) : [];
    if (!models.length) reason = "missing-model";
    else if (models.length > 1) reason = "multiple-models";
    else if (!Object.hasOwn(editions, models[0])) reason = "unknown-model";
    else if (codes.length > 1) reason = "multiple-codes";
    else if (/\b(?:revision|edition|rev\.?|version|r)\s*\d+/i.test(question)) reason = "unsupported-revision";
    else if (!topic.length) reason = "no-topic";
    else if (!supported.length) reason = "no-source";
    else if (needsAnotherSection(question, topic, best)) reason = "multiple-topics";
    else if (topic.some(t => !multilingual.df.has(t))) reason = "weak-match";
    // A detail in the index can belong to a different camera or chapter.
    else if (requireAll && supported.length < topic.length) reason = "partial-match";
    else if (!requireAll && supported.length / topic.length < 0.65) reason = "weak-match";
    else if (!codes.length && runnerUp && runnerUp.score / best.score > 0.9) reason = "ambiguous";
  }
  if (!reason && !best) reason = "no-source";
  return {
    strategy, terms, models, codes, ranked, reason,
    source: reason ? null : best.page,
    message: reason ? explanations[reason] : best.page.text,
  };
}

export function retrieve(question, strategy = "guarded") {
  const result = search(question, strategy);
  if (strategy !== "guarded" || !result.source) return result;
  const reason = missingDetail(question, result.source, result.terms);
  if (!reason) return result;
  return { ...result, source: null, reason, message: explanations[reason] };
}

// Replay the four wording policies before the separate detail check.
// Neither the website nor MCP accepts policy overrides.
export function compareWording(question) {
  return {
    original: search(question, "guarded", { normalize: false, requireAll: false }),
    normalized: search(question, "guarded", { requireAll: false }),
    full: search(question, "guarded", { normalize: false }),
    selected: search(question, "guarded"),
  };
}
