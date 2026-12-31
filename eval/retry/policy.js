// Match the entire question. The only open slots are the two digit strings.
// Unconsumed words, numbers, identifier suffixes and second clauses veto a retry.
const camera = "(?<camera>vx[- ]?[0-9]+)";
const fault = "(?<fault>e[- ]?[0-9]+)";
const onCamera = "on (?:(?:the|a|my) )?" + camera;
const alert = "(?:the )?" + fault + "(?: (?:alert|alarm|warning))?";
const meldung = "(?:die meldung |der fehler(?:code)? )?" + fault;
const bei = "bei (?:der |meiner )?" + camera;
const code = "(?:(?:故障码|错误码) *)?" + fault;
const forms = [
  "what (?:causes|triggers) " + alert + " " + onCamera,
  "what makes " + alert + " (?:appear|pop up) " + onCamera,
  "why (?:am i (?:getting|seeing)|do i (?:get|see)) " + alert + " " + onCamera,
  "was löst (?:die meldung |den fehler(?:code)? )?" + fault + " " + bei + " aus",
  "wodurch wird " + meldung + " " + bei + " ausgelöst",
  "warum erscheint " + meldung + " " + bei,
  "(?:为什么|什么情况下) *" + camera + " *会?报(?:出)? *" + code,
  camera + " *(?:为什么|在什么情况下) *会?报(?:出)? *" + code,
  camera + " *报(?:出)? *" + code + " *的原因是什么",
].map(form => new RegExp("^" + form + " ?[?？.。!！]?$", "u"));

export function causeQuery(question) {
  // Avoid folding superscripts or other compatibility characters into identifiers.
  const text = question.normalize("NFC").trim().toLowerCase()
    .replace(/[‐‑‒–—−]/g, "-").replace(/\s+/gu, " ");
  for (const form of forms) {
    const match = form.exec(text);
    if (!match) continue;
    const { camera, fault } = match.groups;
    const model = "VX-" + camera.slice(2).replace(/^[- ]/, "");
    const code = "E" + fault.slice(1).replace(/^[- ]/, "");
    return { question: "Why does " + model + " show " + code + "?", model, code };
  }
  return null;
}

// A read-only MCP caller supplies lookup. Never consult rankings or test labels.
export async function replay(question, lookup) {
  const first = await lookup(question);
  const calls = [{ question, ...first }];
  if (first.source !== null || first.reason !== "weak-match") return calls;
  const retry = causeQuery(question);
  if (!retry) return calls;
  const second = await lookup(retry.question);
  if (second.source && (second.source.model !== retry.model || second.source.code !== retry.code)) {
    throw new Error("Retry returned evidence for a different camera or fault");
  }
  calls.push({ question: retry.question, ...second });
  return calls;
}
