#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const filePath = path.resolve(
  path.dirname(new URL(import.meta.url).pathname),
  "../data/morning-briefs.js"
);

const code = fs.readFileSync(filePath, "utf8");
const sandbox = { window: {} };
vm.runInNewContext(code, sandbox, { filename: "data/morning-briefs.js" });

const editions = sandbox.window.MORNING_BRIEF_EDITIONS;
if (!Array.isArray(editions)) {
  throw new Error("window.MORNING_BRIEF_EDITIONS must be an array.");
}

const allowedTones = new Set(["red", "blue", "amber", "teal"]);
const seenDates = new Set();

function validateSources(sources, label) {
  if (!Array.isArray(sources)) return;
  for (const src of sources) {
    if (typeof src?.name !== "string" || !src.name.trim()) {
      throw new Error(`${label} source missing name.`);
    }
    const u = new URL(src.url);
    if (u.protocol !== "https:" && u.protocol !== "http:") {
      throw new Error(`${label} invalid source URL: ${src.url}`);
    }
  }
}

for (const [idx, ed] of editions.entries()) {
  for (const field of ["date", "shortLabel", "fullDate"]) {
    if (typeof ed?.[field] !== "string" || !ed[field].trim()) {
      throw new Error(`MorningEdition[${idx}] missing string field: ${field}`);
    }
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ed.date)) {
    throw new Error(`MorningEdition[${idx}] invalid date format: ${ed.date}`);
  }
  if (seenDates.has(ed.date)) {
    throw new Error(`Duplicate morning brief date: ${ed.date}`);
  }
  seenDates.add(ed.date);

  if (!Array.isArray(ed.metrics) || ed.metrics.length !== 4) {
    throw new Error(`MorningEdition ${ed.date} must have 4 metrics.`);
  }
  for (const [mIdx, m] of ed.metrics.entries()) {
    for (const f of ["label", "val", "note", "tone"]) {
      if (typeof m?.[f] !== "string" || !m[f].trim()) {
        throw new Error(`MorningEdition ${ed.date} metric[${mIdx}] missing ${f}`);
      }
    }
    if (!allowedTones.has(m.tone)) {
      throw new Error(`MorningEdition ${ed.date} metric[${mIdx}] invalid tone: ${m.tone}`);
    }
  }

  if (!ed.leadNews || typeof ed.leadNews.title !== "string" || !ed.leadNews.title.trim()) {
    throw new Error(`MorningEdition ${ed.date} missing leadNews.title`);
  }
  validateSources(ed.leadNews.sources, `MorningEdition ${ed.date} leadNews`);

  for (const key of ["sideNews", "social", "ai", "longform"]) {
    if (!Array.isArray(ed[key]) || ed[key].length === 0) {
      throw new Error(`MorningEdition ${ed.date} missing non-empty array: ${key}`);
    }
    for (const [iIdx, item] of ed[key].entries()) {
      if (typeof item?.title !== "string" || !item.title.trim()) {
        throw new Error(`MorningEdition ${ed.date} ${key}[${iIdx}] missing title`);
      }
      validateSources(item.sources, `MorningEdition ${ed.date} ${key}[${iIdx}]`);
    }
  }

  if (!Array.isArray(ed.deepdive) || ed.deepdive.length === 0) {
    throw new Error(`MorningEdition ${ed.date} missing non-empty array: deepdive`);
  }
  for (const [dIdx, d] of ed.deepdive.entries()) {
    for (const f of ["title", "background", "impact"]) {
      if (typeof d?.[f] !== "string" || !d[f].trim()) {
        throw new Error(`MorningEdition ${ed.date} deepdive[${dIdx}] missing ${f}`);
      }
    }
  }
}

console.log(
  editions.length > 0
    ? `OK: validated ${editions.length} morning brief(s); latest=${editions[0].date}.`
    : "OK: validated 0 morning brief(s) (ready for first daily 08:00 edition)."
);
