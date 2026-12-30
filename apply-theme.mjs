#!/usr/bin/env node
/**
 * apply-theme.mjs: restyle the SevaSphere web app to the "green + yellow charity" look.
 *
 * What it changes (styling only, no logic):
 *   1. Colour palette: forest green #094C3B, yellow #FFE353, near-black #1D1E1D, neutral greys.
 *   2. Buttons and tabs become pill-shaped.
 *   3. Stock/NGO photos turn black-and-white (colour on hover), like the design.
 *   4. A green footer with a yellow strip is added to the public pages.
 *
 * Usage (from the project root, the folder that contains client/):
 *   node apply-theme.mjs --dry-run      show what would change, write nothing
 *   node apply-theme.mjs                apply (originals are saved in .theme-backup/)
 *   node apply-theme.mjs --no-grayscale skip the black-and-white photo effect
 *   node apply-theme.mjs --client path  if your client folder is somewhere else
 * Safe to run twice. To undo: `git checkout .` or copy files back from .theme-backup/.
 */
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const DRY = args.includes("--dry-run");
const GRAY = !args.includes("--no-grayscale");
const ci = args.indexOf("--client");
const clientDir = path.resolve(ci >= 0 ? args[ci + 1] : fs.existsSync("client/src") ? "client" : ".");
const srcDir = path.join(clientDir, "src");
if (!fs.existsSync(srcDir)) {
  console.error(`Could not find ${srcDir}. Run this from the project root (the folder containing "client"), or pass --client <path>.`);
  process.exit(1);
}

/* ---------- 1. colour map (old -> new) ---------- */
const HEX = {
  "#123B32": "#094C3B", "#194C40": "#07372B", "#1B5144": "#07372B", "#1C5144": "#07372B", "#26745A": "#1F7A5C",
  "#34483F": "#2A2D2B", "#26332F": "#1D1E1D",
  "#D6AD60": "#FFE353", "#E7C47E": "#FFEE8A", "#E6C47E": "#FFEE8A", "#C69D4F": "#F2D13C",
  "#B18A45": "#8A6F00", "#B18A43": "#8A6F00", "#8A6A22": "#8A6F00",
  "#F6EBD3": "#FFF6C2", "#FFF8EB": "#FFF9D6", "#FBF5E6": "#FFF9D6", "#E7D3A4": "#F2DE7A", "#6B521A": "#6B5A00",
  "#E6E9E4": "#E4E6E3", "#68736D": "#5E6460", "#64716B": "#5E6460", "#829087": "#7C827F", "#87918B": "#7C827F",
  "#89938D": "#7C827F", "#98A19B": "#979C99", "#4B5A54": "#444A47", "#B5BDB8": "#B3B7B5",
  "#E5EEE8": "#E4EFE9", "#D8E0D9": "#D9E5DF", "#DCE3DC": "#D9E5DF", "#D5E5D9": "#D9E5DF", "#D6E6DC": "#D3E6DC",
  "#F7F5EF": "#F7F8F6", "#F2F6F1": "#F4F6F4", "#F5F7F3": "#F4F6F4", "#F1F3EF": "#F4F6F4", "#F5F8F5": "#F4F6F4",
  "#F1F6F2": "#F4F6F4", "#F8FAF7": "#F4F6F4",
  "#A9C4B5": "#A9CDBD", "#5E8C7B": "#2F7F66",
};
const recolor = (t) =>
  t.replace(/#([0-9a-fA-F]{6})\b/g, (m, h) => HEX["#" + h.toUpperCase()] ?? m)
   .replaceAll("rgba(18, 59, 50,", "rgba(9, 76, 59,")
   .replaceAll("rgba(18,59,50,", "rgba(9,76,59,");

/* ---------- 2. pill buttons ---------- */
const BUTTON_TAGS = new Set(["button", "Link", "a", "NavLink"]);
/** Buttons have compact padding (px/py or a small p-1..p-3). Cards use p-4+ or stack content in a column. */
function isButtonLike(cls) {
  if (/\bflex-col\b|\bp-([4-9]|1\d)\b|\bblock\b|\bh-(\d{2,}|\[)/.test(cls)) return false;
  return (/\bpx-\d/.test(cls) && /\bpy-\d/.test(cls)) || /\bp-[1-3]\b/.test(cls);
}
function pillify(text) {
  const re = /className=(?:"([^"]*)"|\{`([^`]*)`\})/g;
  let out = "", last = 0, m;
  while ((m = re.exec(text))) {
    const lt = text.lastIndexOf("<", m.index);
    const tag = /^<([A-Za-z][A-Za-z0-9.]*)/.exec(text.slice(lt, lt + 40))?.[1];
    if (!tag || !BUTTON_TAGS.has(tag)) continue;
    const cls = m[1] ?? m[2];
    if (!isButtonLike(cls)) continue; // cards that happen to be links stay rounded rectangles
    const next = cls.replace(/\brounded-(xl|lg|2xl)\b/g, "rounded-full");
    if (next === cls) continue;
    out += text.slice(last, m.index) + m[0].replace(cls, next);
    last = m.index + m[0].length;
  }
  return out + text.slice(last);
}

/* ---------- 3. black-and-white photos ---------- */
const grayscale = (text) =>
  text.replace(/<img\b[\s\S]*?\/>/g, (tag) => {
    if (!/\/images\/|logoUrl|\.jpe?g|\.png/.test(tag) || /\bgrayscale\b/.test(tag)) return tag;
    return tag.replace(/className="([^"]*)"/, (_m, c) => `className="${c} grayscale transition duration-500 hover:grayscale-0"`);
  });

/* ---------- 4. footer ---------- */
const FOOTER = `// Added by apply-theme.mjs (sevasphere-theme-footer). Safe to edit.
import { Link } from "react-router-dom";
import { Heart } from "lucide-react";

const BRAND = "SevaSphere";
const explore = [["Home", "/"], ["About", "/about"], ["How it works", "/how-it-works"], ["Causes", "/causes"], ["NGOs", "/ngos"]];
const involved = [["Impact", "/impact"], ["Stories", "/stories"], ["Log in", "/login"], ["Get started", "/signup"], ["Contact", "/contact"]];

function Column({ title, links }) {
  return (
    <nav aria-label={title}>
      <h3 className="text-sm font-bold uppercase tracking-widest text-gold">{title}</h3>
      <ul className="mt-4 space-y-3 text-sm text-white/80">
        {links.map(([label, to]) => (
          <li key={label}><Link to={to} className="transition hover:text-gold">{label}</Link></li>
        ))}
      </ul>
    </nav>
  );
}

export default function Footer() {
  return (
    <footer className="bg-forest text-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-14 md:grid-cols-[1.6fr_1fr_1fr] lg:px-10">
        <div>
          <Link to="/" className="inline-flex items-center gap-3 text-2xl font-extrabold">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gold text-forest"><Heart size={20} /></span>
            {BRAND}
          </Link>
          <p className="mt-4 max-w-md text-sm leading-7 text-white/70">
            Donors set the rules, an AI agent explains its choices, and every rupee is traceable. Giving to verified NGOs, with impact you can follow.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/signup" className="rounded-full bg-gold px-6 py-3 text-sm font-semibold text-charcoal transition hover:bg-[#F2D13C]">Start giving</Link>
            <Link to="/ngos" className="rounded-full border border-white/30 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10">Browse NGOs</Link>
          </div>
        </div>
        <Column title="Explore" links={explore} />
        <Column title="Get involved" links={involved} />
      </div>
      <div className="bg-gold px-6 py-3 text-center text-sm font-medium text-charcoal">
        © {new Date().getFullYear()} {BRAND}. Giving with purpose. Demo project: the INR wallet is simulated and PayPal runs in Sandbox.
      </div>
    </footer>
  );
}
`;
const PUBLIC_PAGES = ["Home", "About", "HowItWorks", "Causes", "CauseDetails", "NGOs", "NGODetails", "Impact", "Stories", "Contact"];

function addFooter(text, file, notes) {
  if (/<Footer\b/.test(text)) return text;
  const imp = /^import Navbar from "([^"]*?)Navbar(\.jsx)?";?\s*$/m.exec(text);
  if (!imp) { notes.push(`${file}: no Navbar import found; add <Footer /> by hand`); return text; }
  let out = text.replace(imp[0], `${imp[0]}\nimport Footer from "${imp[1]}Footer${imp[2] ?? ""}";`);
  const inline = /<footer\b[\s\S]*?<\/footer>/;
  if (inline.test(out)) return out.replace(inline, "<Footer />");
  const from = out.lastIndexOf("export default function");
  const re = /\n([ \t]*)<\/div>\s*\n[ \t]*\);\s*\n\}/g;
  let last = null, m;
  re.lastIndex = Math.max(0, from);
  while ((m = re.exec(out))) last = m;
  if (!last) { notes.push(`${file}: page root is not a <div>; add <Footer /> by hand`); return text; }
  return out.slice(0, last.index) + `\n${last[1]}  <Footer />` + out.slice(last.index);
}

/* ---------- run ---------- */
const files = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (e.name !== "node_modules") walk(p); }
    else if (/\.(jsx|js|css)$/.test(e.name)) files.push(p);
  }
})(srcDir);
for (const extra of ["tailwind.config.js", "index.html"]) {
  const p = path.join(clientDir, extra);
  if (fs.existsSync(p)) files.push(p);
}

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const backupRoot = path.resolve(path.dirname(clientDir) === clientDir ? "." : path.dirname(clientDir), ".theme-backup", stamp);
const notes = [];
const changed = [];

for (const file of files) {
  const rel = path.relative(clientDir, file);
  const original = fs.readFileSync(file, "utf8");
  if (original.length === 0) continue;
  // Yellow text is unreadable on white, so the step numbers on white cards become green.
  let text = recolor(original.replaceAll("text-4xl font-extrabold text-[#D6AD60]", "text-4xl font-extrabold text-[#094C3B]"));
  if (/\.jsx$/.test(file)) {
    text = pillify(text);
    if (GRAY) text = grayscale(text);
    const base = path.basename(file, ".jsx");
    if (base === "Buttons") text = text.replaceAll("rounded-xl", "rounded-full");
    if (base === "ui" && file.includes("portal")) text = text.replace("border-sky-200 bg-sky-50 text-sky-900", "border-[#BFD9CC] bg-[#E4EFE9] text-[#094C3B]");
    if (base === "Navbar") text = text.replace("rounded-xl bg-forest p-2 text-white", "rounded-full bg-forest p-2 text-white");
    if (base === "PortalShell") {
      text = text.replace('className="ml-1 text-xs font-semibold text-gold"', 'className={`ml-1 text-xs font-semibold ${dark ? "text-gold" : "text-[#8A6F00]"}`}');
      text = text.replaceAll("flex items-center gap-3 rounded-xl px-4 py-3", "flex items-center gap-3 rounded-full px-4 py-3");
    }
    if (PUBLIC_PAGES.includes(base) && path.basename(path.dirname(file)) === "pages") text = addFooter(text, rel, notes);
  }
  if (text !== original) {
    changed.push(rel);
    if (!DRY) {
      const b = path.join(backupRoot, rel);
      fs.mkdirSync(path.dirname(b), { recursive: true });
      fs.writeFileSync(b, original);
      fs.writeFileSync(file, text);
    }
  }
}

const CSS_MARK = "/* sevasphere-theme */";
const CSS_EXTRA = `
${CSS_MARK}
/* Checkboxes and radios use the brand green instead of the browser's default blue. */
input[type="checkbox"],
input[type="radio"] {
  accent-color: #094C3B;
}

/* Bryntum Scheduler: align its accent and "green" events with the brand palette. */
.b-scheduler,
.b-grid {
  --b-primary: #094C3B;
  --b-color-green: #094C3B;
}
`;
const cssPath = path.join(srcDir, "index.css");
if (fs.existsSync(cssPath)) {
  const css = fs.readFileSync(cssPath, "utf8");
  if (!css.includes(CSS_MARK)) {
    changed.push(path.relative(clientDir, cssPath) + " (checkbox + scheduler colours)");
    if (!DRY) {
      const b = path.join(backupRoot, path.relative(clientDir, cssPath) + ".before-extras");
      fs.mkdirSync(path.dirname(b), { recursive: true });
      fs.writeFileSync(b, css);
      fs.writeFileSync(cssPath, css.replace(/\s*$/, "\n") + CSS_EXTRA);
    }
  }
}

const footerPath = path.join(srcDir, "components", "layout", "Footer.jsx");
const existing = fs.existsSync(footerPath) ? fs.readFileSync(footerPath, "utf8") : "";
if (existing.trim() === "" || existing.includes("sevasphere-theme-footer")) {
  if (existing !== FOOTER) {
    changed.push(path.relative(clientDir, footerPath) + " (new footer)");
    if (!DRY) { fs.mkdirSync(path.dirname(footerPath), { recursive: true }); fs.writeFileSync(footerPath, FOOTER); }
  }
} else {
  notes.push("Footer.jsx already has your own content; left untouched. Pages may import a missing footer design.");
}

console.log(`${DRY ? "[dry run] would change" : "Changed"} ${changed.length} file(s):`);
for (const c of changed) console.log("  - " + c);
if (notes.length) { console.log("\nNeeds a manual look:"); for (const n of notes) console.log("  ! " + n); }
if (!DRY && changed.length) console.log(`\nOriginals saved in ${path.relative(process.cwd(), backupRoot) || backupRoot}`);
console.log(DRY ? "\nRun again without --dry-run to apply." : "\nDone. Restart the dev server (npm run dev) and refresh.");
