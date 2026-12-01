// csvFormat.js — CSV for spreadsheets that use a decimal comma.
//
// Excel with Turkish (and most European) regional settings expects ";" between
// fields and "," as the decimal mark; a standard CSV then opens in one column
// and numbers such as 12.5 turn into dates. toDecimalComma converts FORA's
// standard CSV: fields are split on commas outside double quotes, plain numbers
// get a decimal comma, and fields are joined with semicolons. Text is kept;
// a field that contains ";" is quoted.

const NUM = /^-?\d+(\.\d+)?([eE][-+]?\d+)?$/;

function splitLine(line) {
  const out = [];
  let cur = "", q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === '"' && line[i + 1] === '"') { cur += '""'; i++; }
      else if (ch === '"') { q = false; cur += ch; }
      else cur += ch;
    } else if (ch === '"') { q = true; cur += ch; }
    else if (ch === ",") { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

export function toDecimalComma(csv) {
  const bom = csv.startsWith("﻿") ? "﻿" : "";
  const body = bom ? csv.slice(1) : csv;
  return bom + body.split("\n").map((line) => {
    if (line === "") return line;
    return splitLine(line).map((f) => {
      if (NUM.test(f)) return f.replace(".", ",");
      if (!f.startsWith('"') && f.includes(";")) return `"${f.replace(/"/g, '""')}"`;
      return f;
    }).join(";");
  }).join("\n");
}
