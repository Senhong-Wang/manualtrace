import { compare, suites, table } from "./compare.js";

console.log(table());
for (const [name, items] of Object.entries(suites)) {
  const changed = compare(items).filter(({ original, normalized, full, selected }) =>
    original !== normalized || original !== full || original !== selected);
  if (changed.length) {
    console.log("\n" + name + " · questions with different outcomes");
    console.table(changed);
  }
}
