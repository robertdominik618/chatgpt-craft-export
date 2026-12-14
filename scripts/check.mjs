import { access, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";

const root = resolve(import.meta.dirname, "..");
const required = [
  "src/content.js",
  "src/advanced.js",
  "src/content.css",
  "manifests/chromium.json",
  "manifests/firefox.json",
  "_locales/en/messages.json",
  "_locales/cs/messages.json"
];

for (const file of required) {
  await access(resolve(root, file));
}

for (const file of [
  "manifests/chromium.json",
  "manifests/firefox.json",
  "_locales/en/messages.json",
  "_locales/cs/messages.json"
]) {
  JSON.parse(await readFile(resolve(root, file), "utf8"));
}

const source = await readFile(resolve(root, "src/content.js"), "utf8");
for (const needle of [
  'data-markdown-text-style="assistant-message"',
  "buildDocxBlob",
  "openPdfPrintView",
  "MutationObserver",
  "craft-export-actions",
  "richSnapshot",
  "responseNodes",
  "drawingRun",
  "word/media/image",
  "tableColumnWidths",
  "normalizePrintLayout",
  "formatCzechSpacing",
  "finalMessageId",
  "cs-CZ",
  'w:ascii="Arial"',
  "activeDocLinks",
  "rIdLink",
  "figcaption",
  "w:footerReference",
  "craft-wide-table",
  "prepareAdvancedExport",
  "executeAdvancedExport",
  "ART Šablony",
  "craft-export-button--settings",
  "Nastavení ART Šablony",
  "craft-preview-pdf",
  "craft-save-archive",
  "craft-history-compare",
  "redactSnapshot",
  "importedTitle"
]) {
  if (!source.includes(needle)) {
    throw new Error(`Missing required implementation marker: ${needle}`);
  }
}

if (source.includes('w:ascii="Aptos"')) throw new Error("Old unavailable Aptos font must not be used.");
console.log("Static checks passed.");

for (const file of ["src/content.js", "src/advanced.js", "src/background.js"]) {
  execFileSync(process.execPath, ["--check", resolve(root, file)], { stdio: "inherit" });
}
console.log("JavaScript syntax checks passed.");

for (const browser of ["chromium","firefox"]) {
  const manifest = JSON.parse(await readFile(resolve(root, "manifests", browser+".json"), "utf8"));
  if(!manifest.content_scripts.some(item=>item.js.join(",")==="advanced.js,content.js")){
    throw new Error("Missing advanced script registration in "+browser);
  }
  if(!manifest.permissions.includes("storage"))throw new Error("Missing storage permission in "+browser);
}

const gallerySource = await readFile(resolve(root, "src/advanced.js"), "utf8");
for (const part of [
  "TEMPLATE_VISUALS",
  "createTemplateThumbnail",
  "craft-template-card",
  "setSelectedVisual",
  "setView(initialView)"
]) {
  if (!gallerySource.includes(part)) throw new Error("Missing visual gallery feature: " + part);
}
console.log("ART template gallery static checks passed.");

const seedSvg = await readFile(resolve(root, "assets/brand/art-seed-of-life-toolbar.svg"), "utf8");
const gearSvg = await readFile(resolve(root, "assets/brand/settings-outline.svg"), "utf8");
const artColors = [
  "#F2A5B5", "#F3CBAB", "#F6EEA2",
  "#B3EFAE", "#A7D5F4", "#BCB6F0", "#D5B0EB"
];
if ((seedSvg.match(/data-art=/g) || []).length !== 7) {
  throw new Error("Seed of Life must contain 7 original ART circles");
}
for (const color of artColors) {
  if (!seedSvg.includes(color) || !source.includes(color)) {
    throw new Error("Missing canonical ART Seed of Life palette color: "+color);
  }
}
if (!gearSvg.includes('fill="none"') || !gearSvg.includes('stroke="currentColor"')) {
  throw new Error("Settings gear must remain a stroke-only outline");
}
for (const marker of [
  "ART_SEED_OF_LIFE_ICON",
  "ART_SETTINGS_OUTLINE_ICON",
  "craft-export-toolbar-svg--seed",
  "craft-export-toolbar-svg--outline"
]) {
  const css = await readFile(resolve(root,"src/content.css"),"utf8");
  if (!source.includes(marker) && !css.includes(marker)) {
    throw new Error("Missing ART toolbar brand icon: "+marker);
  }
}
console.log("ART Seed of Life / outline gear brand checks passed.");
