#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { execFileSync } from "node:child_process";

const scriptDir = path.dirname(new URL(import.meta.url).pathname);
const dataFile = path.resolve(scriptDir, "../data/morning-briefs.js");
const validatorFile = path.resolve(scriptDir, "validate-morning.mjs");

const arg = process.argv[2];
if (!arg) {
  console.error("Usage: node scripts/add-morning-brief.mjs <json-file | ->");
  process.exit(1);
}

const rawJson =
  arg === "-" ? fs.readFileSync(0, "utf8") : fs.readFileSync(path.resolve(arg), "utf8");
const incoming = JSON.parse(rawJson);

if (!incoming || typeof incoming.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(incoming.date)) {
  throw new Error("Incoming JSON must contain a valid YYYY-MM-DD 'date' field.");
}

let existing = [];
if (fs.existsSync(dataFile)) {
  const code = fs.readFileSync(dataFile, "utf8");
  const sandbox = { window: {} };
  vm.runInNewContext(code, sandbox, { filename: "data/morning-briefs.js" });
  if (Array.isArray(sandbox.window.MORNING_BRIEF_EDITIONS)) {
    existing = sandbox.window.MORNING_BRIEF_EDITIONS;
  }
}

const merged = [incoming, ...existing.filter((item) => item?.date !== incoming.date)].sort((a, b) =>
  String(b.date).localeCompare(String(a.date))
);

const output = `// 每日 08:00 晨間新聞與熱門話題摘要資料檔（最新一期在最上方）\nwindow.MORNING_BRIEF_EDITIONS = ${JSON.stringify(
  merged,
  null,
  2
)};\n`;

fs.writeFileSync(dataFile, output, "utf8");
execFileSync(process.execPath, [validatorFile], { stdio: "inherit" });
console.log(`Updated ${dataFile} with morning brief ${incoming.date} (total: ${merged.length}).`);
