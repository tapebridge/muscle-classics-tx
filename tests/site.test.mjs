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
    assert.ok(!s.includes("not affiliated with Tape Bridge Classics"), p);
    assert.ok(s.includes("(346) 675-2833") && s.includes("tel:+13466752833"), p + " phone");
    assert.ok(s.includes("Available 24/7 — call or text"), p + " 24/7 call or text");
    assert.ok(s.includes("sales@muscleclassicstx.com"), p + " email");
    assert.ok(!s.includes("#lot"), p + " broken #lot anchor");
    for (const m of s.matchAll(/href="(?:index\.html)?#([a-z0-9-]+)"/gi)) {
      assert.ok(ids.has(m[1]) || s.includes(`id="${m[1]}"`), `${p} anchor #${m[1]}`);
    }
    for (const m of s.matchAll(/(?:href|src)="([^"#]+)"/g)) {
      const t = m[1].split("?")[0];
      if (/^(https?:|mailto:|tel:|sms:|data:)/.test(t)) continue;
      assert.ok(fs.existsSync(path.join(root, t === "/" ? "index.html" : t)), `${p} -> ${t}`);
    }
  }
});

check("no inventory/payment claims that contradict the listings", () => {
  for (const p of PAGES) {
    const s = read(p);
    assert.ok(!/\bRVs?\b/.test(s), p + " RV claim");
    assert.ok(!/mobile stage/i.test(s), p + " stage claim");
    // Deposit amount only at checkout, not on any public page; no Stripe mentions (DW Dec 31).
    assert.ok(!s.includes("$2,500"), p + " no $2,500");
    assert.ok(!s.includes("Stripe"), p + " no Stripe mention");
    assert.ok(!/\$500(?!0)/.test(s), p + " stale $500 deposit");
    assert.ok(!/licensed|bonded/i.test(s), p + " licensed/bonded claim");
    assert.ok(!/own inventory/i.test(s), p + " own-inventory claim");
    assert.ok(!/cash only/i.test(s), p + " stale cash-only claim");
    // Escrow lives on About/Buying/Payment only; listings stay clean (DW Dec 31).
    if (["about.html","buying.html","payment.html"].includes(p)) {
      assert.match(s, /escrow/i, p + " escrow");
    } else {
      assert.ok(!/escrow/i.test(s), p + " no escrow");
    }
    // No cash/wire/financing wording on public pages (DW Dec 31); neutral payment language only.
    assert.ok(!/\bcash\b|\bwire\b|financing/i.test(s), p + " no cash/wire/financing wording");
    if (["about.html","buying.html","sell.html"].includes(p)) {
      assert.match(s, /Secure payment options — see Payment page/, p + " secure payment options");
    }
    if (p === "payment.html") {
      assert.match(s, /Contact us for payment details/, p + " contact for payment details");
      assert.match(s, /Reserve deposit — secure payment/, p + " secure-payment Reserve kept");
    }
    if (p === "index.html") {
      assert.ok(!/consignment terms|no financing/i.test(s), "index listings clean");
    }
  }
});

check("homepage inventory: 4 cars, directed prices/cities/order, SOLD banner, Make Offer", () => {
  const s = read("index.html");
  const cars = [
    ["1957 Chevrolet Bel Air", "$65,000", "Sweeney"],
    ["1965 Chevrolet Malibu", "$31,000", "Dallas"],
    ["1972 Chevrolet Camaro Z28", "$38,000", "Nacogdoches"],
    ["1953 Chevrolet 3100", "$33,000", "Belton"],
  ];
  let last = -1;
  for (const [title, price, city] of cars) {
    const i = s.indexOf(`<h2>${title}</h2>`);
    assert.ok(i > last, title + " order");
    last = i;
    assert.ok(s.includes(price), title + " price");
    assert.ok(s.includes(city + ", Texas"), title + " city");
  }
  assert.equal((s.match(/<article class="vehicle-card" id="(belair|malibu|camaro|chevy3100)"/g) || []).length, 4);
  assert.ok(s.includes("Current Inventory") && s.includes("4 cars listed"), "dealer inventory header with count");
  assert.ok(!/just in/i.test(s) && !s.includes("Featured") && !s.includes("1 sold") && !s.includes("data-sold-count"), "no Just in / Featured / sold-count badges over listings");
  assert.ok(!s.includes("price-tag"), "no tilted price stickers on photos");
  assert.equal((s.match(/sold-banner/g) || []).length, 2, "sold banner CSS + sold 3100 only");
  assert.ok(!s.includes("1953 Ford Custom Sedan"));
  assert.ok(s.includes('<div class="sold-banner">SOLD</div>'));
  assert.ok(!s.includes("1983 Jeep CJ7") && !s.includes('id="cj7"'));
  assert.equal((s.match(/>Make Offer</g) || []).length, 3, "Make Offer on the 3 available cars");
  assert.equal((s.match(/>Reserve<\/a>/g) || []).length, 3, "Reserve button on the 3 available cars");
  assert.equal((s.match(/buy\.stripe\.com/g) || []).length, 3, "3 Stripe payment links");
  const soldSection = s.slice(s.indexOf('id="chevy3100"'), s.indexOf('dealer-info'));
  assert.ok(!soldSection.includes("buy.stripe.com") && !soldSection.includes("Make Offer") && !soldSection.includes("reserve deposit"), "no Reserve/Make Offer/chip on sold 3100");
  assert.ok(s.includes('class="inventory"') && s.includes('id="q"') && s.includes('id="sortBy"'), "dealer inventory grid + search/filter bar");
});

check("consignment terms clear on Sell page only, listings clean", () => {
  const phrases = [
    "our own vehicles plus select consignment vehicles",
    "Buyers deal with Muscle Classics TX, not the owner",
    "written consignment agreement",
    "seller is paid the same day of delivery",
    "full price must be paid and cleared before delivery and title transfer",
  ];
  const sell = read("sell.html");
  for (const phrase of phrases) assert.ok(sell.includes(phrase), "sell.html: " + phrase);
  assert.match(sell, /[Tt]itles and proof of ownership are verified/, "sell.html titles verified");
  assert.match(sell, /inspected by Muscle Classics TX/, "sell.html inspected");
  const index = read("index.html");
  assert.ok(!index.includes("Consignment terms:"), "no consignment paragraph under listings");
  const core = read("classics-core.js");
  assert.ok(!core.includes("Consignment terms:"), "no consignment paragraph in dynamic template");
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


check("owner page is Cars only, Muscle Classics TX branded, token fragment kept", () => {
  const s = read("owner.html");
  assert.ok(s.includes("Muscle Classics <span>TX</span>"));
  assert.ok(s.includes('data-tab="Cars"'));
  assert.ok(!/data-tab="(RVs|Stages|Auction|Vehicles)"/.test(s), "no non-car tabs");
  assert.ok(!/\bRVs\b|\bStages\b|\bAuction\b/.test(s), "no non-car grouping copy");
  assert.ok(s.includes("extractToken(location.hash)"), "token fragment logic kept");
  assert.ok(s.includes("core.muscleListings"), "manage filtered to post-cutoff cars");
});

check("homepage dynamic feed: scripts, mount, count hooks, cutoff filter", () => {
  const s = read("index.html");
  for (const f of ["classics-config.js", "classics-core.js", "classics-dynamic.js"]) {
    assert.ok(s.includes(`src="${f}?v=`), f + " script");
  }
  assert.ok(s.includes('id="dynamic-listings"'));
  assert.ok(s.includes("data-car-count") && s.includes("data-car-count-short") && !s.includes("data-sold-count"));
  const dyn = read("classics-dynamic.js");
  assert.ok(dyn.includes("MUSCLE_DYNAMIC_CUTOFF") && dyn.includes("muscleListings") && dyn.includes("muscleCardHtml"));
  assert.ok(read("classics-core.js").includes('MUSCLE_DYNAMIC_CUTOFF = "2026-12-31T02:32:00Z"'));
});


check("homepage custom cinematic design, rules intact (DW Dec 31)", () => {
  const s = read("index.html");
  assert.ok(s.includes('class="hero"') && s.includes("hero-media") && s.includes("img/belair57-1.jpg"), "cinematic Bel Air hero");
  assert.ok(s.includes("Barlow Condensed"), "custom condensed typography");
  assert.ok(s.includes("hero-stats") && s.includes("marquee-track") && s.includes("trust-grid") && s.includes("big-cta"), "stats/marquee/trust/CTA sections");
  assert.ok(s.includes("168") && s.includes("Established 2019") && s.includes("A TapeBridge LLC family company"), "dealer info kept");
  assert.ok(!/escrow|\$2,500|\bcash\b|\bwire\b|financing/i.test(s) && !s.includes("Stripe"), "no escrow/amount/processor-name/cash/wire/financing on homepage");
});

console.log(`\n${passed} site tests passed`);
