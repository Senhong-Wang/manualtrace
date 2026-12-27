import { readFileSync, writeFileSync } from "node:fs";
import { retrieve } from "../docs/lib/retrieve.js";

const question = "What is E17 on VX-7?";
const { source, ranked } = retrieve(question);
const rows = ranked.slice(0, 4).map(({ page, score, exclude }, i) => {
  const selected = page.id === source.id;
  const color = selected ? "#77ebc9" : "#c0d3d5";
  const length = Math.round(300 * score / ranked[0].score);
  const title = page.model + "   R" + page.revision + "   §" + page.section;
  return [
    '<g transform="translate(36 ' + (131 + i * 44) + ')" fill="' + color + '">',
    '<text x="0" y="6" xml:space="preserve">' + title + '</text>',
    '<rect x="216" y="-6" width="300" height="12" rx="6" fill="#304e53"/>',
    '<rect x="216" y="-6" width="' + length + '" height="12" rx="6" fill="' + (selected ? color : "#76969a") + '"/>',
    '<text x="544" y="6">' + score.toFixed(2) + '</text>',
    '<text x="640" y="6" font-family="Arial,sans-serif">' + (selected ? "Selected" : exclude ?? "Lower score") + '</text>',
    '</g>',
  ].join("\n");
});

const svg = [
  '<svg xmlns="http://www.w3.org/2000/svg" width="870" height="308" viewBox="0 0 870 308">',
  '<title>ManualTrace · ' + question + ' · Top four results with glossary and evidence checks</title>',
  '<rect width="870" height="308" rx="16" fill="#112d33"/>',
  '<g font-family="Arial,sans-serif" fill="#edf8f6">',
  '<text x="36" y="53" font-size="29" font-weight="bold">' + question + '</text>',
  '<text x="834" y="49" font-size="18" text-anchor="end" fill="#77ebc9">ManualTrace</text>',
  '<g font-size="15" fill="#b1c8cc" letter-spacing="1.5">',
  '<text x="36" y="94">SECTION</text><text x="252" y="94">BM25 SCORE</text><text x="676" y="94">DECISION</text></g></g>',
  '<g font-family="Consolas,monospace" font-size="18">',
  ...rows, '</g></svg>', '',
].join("\n");
const file = new URL("../assets/trace.svg", import.meta.url);
if (process.argv.includes("--check")) {
  if (readFileSync(file, "utf8") !== svg) throw new Error("Run node eval/trace.js to refresh the figure");
} else {
  writeFileSync(file, svg);
}
