import { editions, manuals } from "./lib/manuals.js";
import { retrieve } from "./lib/retrieve.js";
import { evaluate } from "./lib/evaluate.js";

const $ = selector => document.querySelector(selector);
const input = $("#query");
const defaultQuery = input.value;
// Public links replay fixed examples. Free-form searches stay out of the URL.
const replays = new Map([
  ["#lookup/tiff-16", "Does VX-7 TIFF export preserve 16 bits?"],
  ["#lookup/tiff-12", "Does VX-7 TIFF export preserve 12 bits?"],
  ["#lookup/e17-cause", "Why does VX-7 show E17?"],
  ["#lookup/e17-duration", "How long does VX-7 show E17?"],
]);
const examples = new Map([
  ["VX-7 · E17", defaultQuery],
  ["VX-4 · E17", "What does E17 mean on the VX-4?"],
  ["E17 duration", replays.get("#lookup/e17-duration")],
  ["No model", "What does E17 mean?"],
  ["Two topics", "Which image export formats and languages does VX-7 support?"],
  ["Unknown code", "What does E99 mean on VX-7?"],
  ["Deutsch", "Wie lange speichert die VX-7 Ereignisprotokolle?"],
  ["中文", "VX-4 可以存储多少个配方？"],
]);
const methods = {
  bm25: "Plain BM25",
  scoped: "+ Model & revision",
  glossary: "+ Glossary",
  guarded: "+ Evidence checks",
};

function node(tag, name, ...children) {
  const item = document.createElement(tag);
  if (name) item.className = name;
  item.append(...children);
  return item;
}

function icon(id) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const use = document.createElementNS(svg.namespaceURI, "use");
  use.setAttribute("href", "#" + id);
  svg.setAttribute("aria-hidden", "true");
  svg.append(use);
  return svg;
}

function button(label, action) {
  const item = node("button", "", label);
  item.type = "button";
  item.addEventListener("click", action);
  return item;
}

function excerpt(text) {
  const p = node("p", "quote");
  const pieces = text.split(/(\d+ (?:ms|days|frames|inspection recipes|pending frames)\b)/);
  pieces.forEach((part, i) => p.append(i % 2 ? node("mark", "", part) : part));
  return p;
}

function showAnswer(result, baseline) {
  const { source, message, reason } = result;
  const badge = source
    ? node("span", "badge", icon("tick"), "Source found")
    : node("span", "badge amber", icon("pause"), "Answer withheld");
  const details = source ? source.model + "  /  REV " + source.revision : "NO CITATION";
  const title = source ? source.title : reason === "missing-model" ? "Model required" : "Insufficient evidence";
  const answer = $("#answer");
  answer.replaceChildren(node("div", "flex", badge, node("span", "mono small", details)),
    node("h2", "", title), excerpt(message));
  if (source) {
    const link = node("a", "source", icon("book"),
      source.model + " manual · Rev " + source.revision + " · §" + source.section, icon("up"));
    link.href = "#library/" + source.id;
    answer.append(link);
  } else if (reason === "missing-duration" || reason === "missing-location") {
    const report = node("a", "source", icon("book"), "Why question words matter", icon("up"));
    report.href = "https://github.com/Senhong-Wang/manualtrace/blob/main/eval/intent/README.md";
    answer.append(report);
  } else if (reason === "missing-model") {
    const models = node("div", "examples");
    const previous = input.value;
    for (const model of Object.keys(editions)) {
      models.append(button("Use " + model, () => search(model + " " + previous)));
    }
    answer.append(models);
  }
  let label = "Plain BM25";
  let copy = "No terms matched the library.";
  const first = baseline.source;
  if (first) {
    label += " picked " + first.model + " · Rev " + first.revision + " · §" + first.section;
    if (source?.id === first.id) {
      copy = "Both methods cite the same current section.";
    } else if (!source) {
      copy = "A high score alone cannot resolve this question. The tool returns no passage to the assistant.";
    } else if (first.model !== source.model) {
      copy = "The highest-scoring passage belongs to a different camera.";
    } else if (first.revision !== source.revision) {
      copy = "That edition is archived. It says “" + first.text.split(". ")[0].replace(/\.$/, "") + ".”";
    } else {
      copy = "Matching the topic across languages changes the top section.";
    }
  }
  answer.append(node("div", "comparison", node("strong", "", label), node("p", "", copy)));
}

function showRanking(result, expanded = false) {
  const ranking = $("#ranking");
  const matches = result.ranked.filter(row => row.score > 0);
  const position = matches.findIndex(row => row.page.id === result.source?.id);
  const limit = Math.max(4, position + 1);
  ranking.replaceChildren();
  if (!matches.length) ranking.append(node("p", "trace-foot", "No matching terms to rank."));
  for (const [i, row] of matches.entries()) {
    if (!expanded && i >= limit) break;
    const { page, score, exclude } = row;
    const chosen = page.id === result.source?.id;
    const status = chosen ? "Selected" : exclude || (result.reason ? "Withheld" : "Lower score");
    const fill = node("div");
    fill.style.width = (100 * score / matches[0].score) + "%";
    const name = page.model + " · R" + page.revision + " · §" + page.section;
    const summary = node("summary", "",
      node("span", "rank", String(i + 1).padStart(2, "0")),
      node("div", "", node("div", "row", name, node("span", "flag", status)), node("div", "track", fill)),
      node("span", "score", score.toFixed(2)));
    ranking.append(node("details", chosen ? "chosen" : "", summary,
      node("p", "", node("strong", "", page.title), node("br"), page.text)));
  }
  const foot = $("#trace-foot");
  foot.replaceChildren(node("span", "", "Expand a row to read it."));
  if (matches.length > limit) {
    foot.append(button(expanded ? "Show fewer" : "Show all " + matches.length,
      () => showRanking(result, !expanded)));
  }
}

function search(question) {
  const replay = replays.get(location.hash);
  if (replay && replay !== question) history.replaceState(null, "", "#lookup");
  input.value = question;
  const result = retrieve(question);
  showAnswer(result, retrieve(question, "bm25"));
  showRanking(result);
  for (const btn of $("#examples").querySelectorAll("button")) {
    btn.setAttribute("aria-pressed", String(examples.get(btn.textContent) === question));
  }
}

for (const [label, text] of examples) {
  $("#examples").append(button(label, () => search(text)));
}
$("#query-form").addEventListener("submit", event => {
  event.preventDefault();
  search(input.value.trim());
});

let results;
function showEvaluation() {
  results = evaluate();
  const head = node("tr", "");
  ["Strategy", "Citations", "Correct refusals", "Wrong answers", "Passed"].forEach(t => head.append(node("th", "", t)));
  const body = node("tbody");
  for (const r of results) {
    const values = [methods[r.strategy], r.citations + "/" + r.possible,
      r.abstentions + "/" + r.unsupported, String(r.wrongAnswers), r.passed + "/" + r.total];
    body.append(node("tr", "", ...values.map(value => node("td", "", value))));
  }
  $("#metrics").replaceChildren(node("table", "", node("thead", "", head), body));
  showCases();
}

function showCases() {
  const report = results.find(item => item.strategy === $("#method").value);
  const scope = $("#scope").value;
  const list = $("#cases");
  list.replaceChildren();
  for (const item of report.rows) {
    if ((scope === "failed" && item.pass) || (scope === "passed" && !item.pass)) continue;
    const btn = button(node("span", "small mono", item.language.toUpperCase()), () => {
      search(item.question);
      location.hash = "lookup";
    });
    const details = "Expected " + (item.expected ?? "refusal") + " · Got " + (item.actual ?? item.reason);
    btn.className = "case";
    btn.title = "Replay with evidence checks";
    btn.append(node("span", "", item.question, node("small", "", details)),
      node("span", item.pass ? "badge" : "badge amber", item.pass ? "Pass" : "Miss"), icon("arrow"));
    list.append(btn);
  }
  if (!list.childElementCount) list.append(node("p", "case", "No cases match this filter."));
}

for (const [key, name] of Object.entries(methods)) $("#method").add(new Option(name, key));
$("#method").value = "guarded";
for (const id of ["#method", "#scope"]) $(id).addEventListener("change", showCases);

function showLibrary(id) {
  const pages = $("#pages");
  const model = Object.keys(editions).find(key => id === key || id.startsWith(key + "/")) ?? "VX-7";
  pages.replaceChildren();
  $("#models").replaceChildren();
  for (const name of Object.keys(editions)) {
    const btn = button(name, () => { location.hash = "library/" + name; });
    btn.setAttribute("aria-pressed", String(name === model));
    $("#models").append(btn);
  }
  for (const archived of [false, true]) {
    const group = node("div", "card");
    for (const page of manuals.filter(p => p.model === model && (p.revision !== editions[p.model]) === archived)) {
      const row = node("details", "page", node("summary", "",
        node("span", "small mono", "R" + page.revision + " · §" + page.section),
        (page.code ? page.code + " · " : "") + page.title, icon("chevron")), node("p", "", page.text));
      row.open = page.id === id;
      group.append(row);
    }
    pages.append(node("h2", "", archived ? "Archived sections" : "Current edition"), group);
  }
}

function navigate() {
  const [route, ...parts] = location.hash.slice(1).split("/");
  const active = ["evaluation", "library"].includes(route) ? route : "lookup";
  for (const panel of document.querySelectorAll("main > section")) panel.hidden = panel.id !== active;
  for (const link of document.querySelectorAll("nav a")) {
    if (link.hash === "#" + active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  const replay = replays.get(location.hash);
  if (replay) search(replay);
  if (active === "evaluation") showEvaluation();
  if (active === "library") showLibrary(parts.join("/"));
  window.scrollTo(0, 0);
  if (active === "library") $(".page[open]")?.scrollIntoView({ block: "nearest" });
}

window.addEventListener("hashchange", navigate);
if (!replays.has(location.hash)) search(defaultQuery);
navigate();
