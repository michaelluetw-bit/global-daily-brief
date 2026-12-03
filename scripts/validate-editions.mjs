#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const filePath = path.resolve(
  path.dirname(new URL(import.meta.url).pathname),
  "../data/editions.js"
);

const code = fs.readFileSync(filePath, "utf8");
const sandbox = { window: {} };
vm.runInNewContext(code, sandbox, { filename: "data/editions.js" });

const editions = sandbox.window.GLOBAL_BRIEF_EDITIONS;
if (!Array.isArray(editions) || editions.length === 0) {
  throw new Error("window.GLOBAL_BRIEF_EDITIONS must be a non-empty array.");
}

const allowedDomains = new Set(["ai", "tech", "geopolitics", "macro", "climate"]);
const seenDates = new Set();

for (const [idx, ed] of editions.entries()) {
  for (const field of ["date", "weekday", "window", "headline", "themeSummary", "overviewLead"]) {
    if (typeof ed[field] !== "string" || !ed[field].trim()) {
      throw new Error(`Edition[${idx}] missing string field: ${field}`);
    }
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ed.date)) {
    throw new Error(`Edition[${idx}] invalid date format: ${ed.date}`);
  }
  if (seenDates.has(ed.date)) {
    throw new Error(`Duplicate edition date: ${ed.date}`);
  }
  seenDates.add(ed.date);

  if (!Array.isArray(ed.stories) || ed.stories.length < 3 || ed.stories.length > 5) {
    throw new Error(`Edition ${ed.date} must contain 3 to 5 stories (found ${ed.stories?.length ?? 0}).`);
  }

  for (const [sIdx, s] of ed.stories.entries()) {
    if (!allowedDomains.has(s.domain)) {
      throw new Error(`Edition ${ed.date} story[${sIdx}] invalid domain: ${s.domain}`);
    }
    for (const f of ["id", "title", "metric", "publishedWindow", "overviewBullet", "lead", "longTermImpact"]) {
      if (typeof s[f] !== "string" || !s[f].trim()) {
        throw new Error(`Edition ${ed.date} story[${sIdx}] missing field: ${f}`);
      }
    }
    if (!Array.isArray(s.keyFacts) || s.keyFacts.length === 0) {
      throw new Error(`Edition ${ed.date} story[${sIdx}] must include keyFacts.`);
    }
    for (const p of ["industry", "policy", "market"]) {
      if (typeof s.perspectives?.[p] !== "string" || !s.perspectives[p].trim()) {
        throw new Error(`Edition ${ed.date} story[${sIdx}] missing perspective: ${p}`);
      }
    }
    if (!Array.isArray(s.sources) || s.sources.length === 0) {
      throw new Error(`Edition ${ed.date} story[${sIdx}] must include at least one source.`);
    }
    for (const src of s.sources) {
      if (typeof src.name !== "string" || !src.name.trim()) {
        throw new Error(`Edition ${ed.date} story[${sIdx}] source missing name.`);
      }
      const u = new URL(src.url);
      if (u.protocol !== "https:" && u.protocol !== "http:") {
        throw new Error(`Edition ${ed.date} story[${sIdx}] invalid source URL: ${src.url}`);
      }
    }
  }
}

console.log(`OK: validated ${editions.length} edition(s); latest=${editions[0].date} (${editions[0].stories.length} stories).`);
