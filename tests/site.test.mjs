// Static legitimacy/consistency audit for the public pages.
// Run: node tests/site.test.mjs
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const PAGES = ["index.html", "about.html", "buying.html", "payment.html", "sell.html"];
let passed = 0;
function check(name, fn) { fn(); passed++; console.log("ok -", name); }

check("every public page: title, description, canonical, favicon, OG/Twitter", () => {
  for (const p of PAGES) {
    const s = read(p);
    assert.match(s, /<title>[^<]*Muscle Classics TX[^<]*<\/title>/, p);
    assert.match(s, /<meta name="description" content="[^"]{40,}">/, p);
    const url = p === "index.html" ? "https://muscleclassicstx.com/" : `https://muscleclassicstx.com/${p}`;
    assert.ok(s.includes(`<link rel="canonical" href="${url}">`), p + " canonical");
    assert.ok(s.includes('<link rel="icon" href="favicon.svg"'), p + " favicon");
    for (const tag of ["og:title", "og:description", "og:url", "og:image", "og:image:alt",
                       "twitter:card", "twitter:title", "twitter:description", "twitter:image"]) {
      assert.ok(s.includes(tag), `${p} missing ${tag}`);
    }
    // Share image must be a car actually listed (the featured Bel Air).
    assert.ok(s.includes("https://muscleclassicstx.com/img/belair57-1.jpg"), p + " og image");
    assert.ok(!s.includes("chevelle-1.jpg"), p + " stale og image");
  }
  assert.ok(fs.existsSync(path.join(root, "favicon.svg")));
  assert.ok(fs.existsSync(path.join(root, "img/belair57-1.jpg")));
});

check("every public page: brand footer, disclaimer, phone, email, no broken anchors", () => {
  const index = read("index.html");
  const ids = new Set([...index.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const p of PAGES) {
    const s = read(p);
    assert.ok(s.includes("Muscle Classics TX is not affiliated with Tape Bridge Classics."), p);
    assert.ok(s.includes("(346) 675-2833") && s.includes("tel:+13466752833"), p + " phone");
    assert.ok(s.includes("sales@muscleclassicstx.com"), p + " email");
    assert.ok(!s.includes("#lot"), p + " broken #lot anchor");
    for (const m of s.matchAll(/href="(?:index\.html)?#([a-z0-9-]+)"/gi)) {
      assert.ok(ids.has(m[1]) || s.includes(`id="${m[1]}"`), `${p} anchor #${m[1]}`);
    }
    for (const m of s.matchAll(/(?:href|src)="([^"#]+)"/g)) {
      const t = m[1].split("?")[0];
      if (/^(https?:|mailto:|tel:|data:)/.test(t)) continue;
      assert.ok(fs.existsSync(path.join(root, t === "/" ? "index.html" : t)), `${p} -> ${t}`);
    }
  }
});

check("no inventory/payment claims that contradict the listings", () => {
  for (const p of PAGES) {
    const s = read(p);
    assert.ok(!/\bRVs?\b/.test(s), p + " RV claim");
    assert.ok(!/mobile stage/i.test(s), p + " stage claim");
    assert.ok(!/reserve|deposit/i.test(s), p + " reserve/deposit claim (no such button)");
    assert.ok(!/\$500|\$2,500/.test(s), p + " deposit amount");
    assert.ok(!/licensed|bonded/i.test(s), p + " licensed/bonded claim");
    assert.ok(!/own inventory/i.test(s), p + " own-inventory claim");
    assert.match(s, /cash only/i, p + " cash only");
    assert.match(s, /escrow/i, p + " escrow");
    assert.match(s, /free within 50 miles/i, p + " free delivery");
  }
});

check("homepage inventory: 6 cars, directed prices/cities/order, SOLD banner, Make Offer", () => {
  const s = read("index.html");
  const cars = [
    ["1957 Chevrolet Bel Air", "$65,000", "Sweeney"],
    ["1965 Chevrolet Malibu", "$31,000", "Dallas"],
    ["1972 Chevrolet Camaro Z28", "$38,000", "Nacogdoches"],
    ["1953 Chevrolet 3100", "$33,000", "Belton"],
    ["1983 Jeep CJ7", "$5,500", "Lufkin"],
    ["1953 Ford Custom Sedan", "$8,000", "Burton"],
  ];
  let last = -1;
  for (const [title, price, city] of cars) {
    const i = s.indexOf(`<h2>${title}</h2>`);
    assert.ok(i > last, title + " order");
    last = i;
    assert.ok(s.includes(price), title + " price");
    assert.ok(s.includes(city + ", Texas"), title + " city");
  }
  assert.equal((s.match(/<section id="(belair|malibu|camaro|chevy3100|cj7|ford)"/g) || []).length, 6);
  assert.ok(s.includes("6 cars listed") && s.includes("1 sold"));
  assert.ok(s.includes('<div class="sold-banner">SOLD</div>'));
  assert.ok(s.includes("VIN 1JCCN87E0DT047772") && s.includes("Restored in 2025"));
  assert.equal((s.match(/>Make Offer</g) || []).length, 5, "Make Offer on the 5 available cars");
  assert.equal((s.match(/Inspected by Muscle Classics TX/g) || []).length >= 6, true);
  assert.equal((s.match(/Title &amp; ownership verified/g) || []).length, 6);
});

check("accessibility basics: lang, one h1, img alt, keyboard gallery, focus styles", () => {
  for (const p of PAGES) {
    const s = read(p);
    assert.ok(s.includes('<html lang="en">') || s.includes('<html lang="en"><head>'), p);
    assert.equal((s.match(/<h1[ >]/g) || []).length, 1, p + " one h1");
    for (const img of s.match(/<img[^>]*>/g) || []) assert.ok(/alt=/.test(img), p + " img alt: " + img);
    assert.ok(s.includes(":focus-visible"), p + " focus style");
  }
  const index = read("index.html");
  assert.ok(index.includes('role="dialog"') && index.includes("Escape"));
  assert.ok(index.includes('tabindex="0"'), "gallery keyboard access");
  assert.ok(!index.includes(".top nav{display:none}"), "mobile nav must stay visible");
});

console.log(`\n${passed} site tests passed`);
