// Builds menu.json for the website from Square and two simple CSV files.
//
//   menu/sections.csv    the order of the menu sections, their notes and photos
//   menu/menu-items.csv  which items appear, in what order, and what they are called
//
// Prices come from Square for every row that names a Square item. A row with no
// Square item uses the price written in the CSV (good for deals and add-ons).
//
// Run:  SQUARE_ACCESS_TOKEN=... node menu/build-menu.mjs
// Test without Square:  node menu/build-menu.mjs --catalog saved-catalog.json
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const out = join(root, "menu.json");

function parseCsv(text) {
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some(v => v.trim() !== "")) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell); if (row.some(v => v.trim() !== "")) rows.push(row);
  const [head, ...body] = rows;
  const keys = head.map(h => h.trim().toLowerCase());
  return body.map(r => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? "").trim()])));
}

const norm = s => (s || "").toLowerCase().replace(/\s+/g, " ").trim();

async function loadCatalog() {
  const i = process.argv.indexOf("--catalog");
  if (i > -1) {
    const d = JSON.parse(readFileSync(process.argv[i + 1], "utf8"));
    return d.objects || d;
  }
  const token = process.env.SQUARE_ACCESS_TOKEN;
  if (!token) throw new Error("Set SQUARE_ACCESS_TOKEN, or pass --catalog file.json to test.");
  const objects = []; let cursor;
  do {
    const url = new URL("https://connect.squareup.com/v2/catalog/list");
    url.searchParams.set("types", "ITEM");
    if (cursor) url.searchParams.set("cursor", cursor);
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}`, "Square-Version": "2025-10-16", Accept: "application/json" } });
    if (!res.ok) throw new Error(`Square said ${res.status}: ${await res.text()}`);
    const d = await res.json();
    objects.push(...(d.objects || [])); cursor = d.cursor;
  } while (cursor);
  return objects;
}

function priceIndex(objects) {
  const idx = new Map();
  for (const o of objects) {
    if (o.type !== "ITEM" || o.is_deleted) continue;
    const it = o.item_data || {};
    for (const v of it.variations || []) {
      const vd = v.item_variation_data || {};
      const cents = vd.price_money?.amount;
      if (cents == null) continue;
      idx.set(`${norm(it.name)}|${norm(vd.name)}`, cents / 100);
      if (!idx.has(`${norm(it.name)}|`)) idx.set(`${norm(it.name)}|`, cents / 100);
    }
  }
  return idx;
}

const sections = parseCsv(readFileSync(join(here, "sections.csv"), "utf8"));
const rows = parseCsv(readFileSync(join(here, "menu-items.csv"), "utf8"));
const previous = existsSync(out) ? JSON.parse(readFileSync(out, "utf8")) : null;
const prevPrice = new Map();
for (const s of previous?.sections || []) for (const it of s.items) prevPrice.set(`${s.title}|${it.name}`, it.price);

const idx = priceIndex(await loadCatalog());
const problems = [];
const bySection = new Map(sections.map(s => [s.section, { title: s.section, group: s.group || "menu", note: s.note || "", photo: s.photo || "", items: [] }]));

for (const r of rows) {
  const sec = bySection.get(r.section);
  if (!sec) { problems.push(`"${r.name}": section "${r.section}" is not in sections.csv`); continue; }
  let price = r.price;
  if (r.square_item) {
    const p = idx.get(`${norm(r.square_item)}|${norm(r.square_variation)}`);
    if (p != null) price = p;
    else {
      problems.push(`"${r.name}": Square has no "${r.square_item}${r.square_variation ? " / " + r.square_variation : ""}". Kept the last price.`);
      price = prevPrice.get(`${r.section}|${r.name}`) ?? r.price;
    }
  }
  if (price === "" || price == null) { problems.push(`"${r.name}": no price, left off the site.`); continue; }
  const num = Number(price);
  sec.items.push({
    name: r.name,
    details: r.details ? r.details.split("|").map(s => s.trim()).filter(Boolean) : [],
    price: Number.isFinite(num) ? num : String(price),
    flags: (r.flags || "").split(/[\s;]+/).filter(Boolean),
  });
}

const menu = { updated: new Date().toISOString(), source: process.argv.includes("--catalog") ? "saved Square catalog" : "Square", sections: [...bySection.values()].filter(s => s.items.length) };
writeFileSync(out, JSON.stringify(menu, null, 2) + "\n");
console.log(`Wrote menu.json: ${menu.sections.reduce((n, s) => n + s.items.length, 0)} items in ${menu.sections.length} sections.`);
if (problems.length) { console.log("Check these:"); problems.forEach(p => console.log(" - " + p)); }
