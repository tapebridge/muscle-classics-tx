// Node tests for classics-core.js — run: node tests/core.test.mjs
import assert from "node:assert";
import { createRequire } from "node:module";
const core = createRequire(import.meta.url)("../classics-core.js");

let passed = 0;
function check(name, fn) { fn(); passed++; console.log("ok -", name); }

check("tab mapping Vehicles/RVs/Stages", () => {
  assert.equal(core.TAB_TO_CATEGORY["Vehicles"], "Classic Cars");
  assert.equal(core.TAB_TO_CATEGORY["RVs"], "RVs");
  assert.equal(core.TAB_TO_CATEGORY["Stages"], "Mobile Stages");
});

check("validateListing accepts a good vehicle, maps tab, parses price", () => {
  const v = core.validateListing({ category: "Vehicles", title: "1976 Ford F-100", price: "$8,500", location: "Houston, Texas", detail: "VIN F10YNC51230", photos: ["x"] });
  assert.equal(v.ok, true);
  assert.equal(v.value.category, "Classic Cars");
  assert.equal(v.value.price, 8500);
});

check("validateListing rejects missing title/price/photos and bad category", () => {
  assert.equal(core.validateListing({ category: "Boats", title: "", price: "", photos: [] }).ok, false);
  assert.equal(core.validateListing({ category: "RVs", title: "RV", price: -5, photos: ["x"] }).ok, false);
  assert.equal(core.validateListing({ category: "Stages", title: "SL100", price: 100, photos: [] }).ok, false);
});

check("cardHtml matches existing card structure", () => {
  const html = core.cardHtml({
    title: "1992 Ford Mustang GT", price: 8700, location: "", detail: "VIN 1FACP42EXNF111559",
    photos: ["https://example.supabase.co/a.jpg", "https://example.supabase.co/b.jpg",
             "https://example.supabase.co/c.jpg", "https://example.supabase.co/d.jpg"],
  });
  assert.ok(html.includes('<article class="slot" data-listing-id="" style="border-style:solid">'));
  assert.ok(html.includes('style="height:208px"'));
  assert.ok(html.includes('<span class="badge">4 photos · tap to view</span>'));
  assert.ok(html.includes("grid-template-columns:repeat(4,1fr);gap:6px;padding:8px 8px 0"));
  assert.ok(html.includes('<div class="cat">1992 Ford Mustang GT</div>'));
  assert.ok(html.includes('<div class="price">$8,700</div>'));
  assert.ok(html.includes("<p>VIN 1FACP42EXNF111559</p>"));
  assert.ok(html.includes("Delivery available — free within 50 miles"));
  assert.ok(html.includes('href="payment.html"'));
  assert.ok(html.includes("Payment options →"));
  assert.ok(html.includes("Make Offer"));
  assert.ok(html.includes(">Reserve</a>"));
  assert.ok(!html.includes("Reserve with $"));
  assert.ok(html.includes("buy.stripe.com"));
  assert.ok(!/escrow/i.test(html), "no escrow line on listing card");
  assert.ok(!/financing|consignment terms/i.test(html), "card clean");
});

check("single-photo card uses Tap to view badge and no thumbnail strip", () => {
  const html = core.cardHtml({ title: "1976 Ford F-100", price: 8500, detail: "VIN F10YNC51230", photos: ["https://x.co/a.jpg"] });
  assert.ok(html.includes('<span class="badge">Tap to view</span>'));
  assert.ok(!html.includes("grid-template-columns"));
});

check("cardHtml escapes XSS in title/detail and drops unsafe photo URLs", () => {
  const html = core.cardHtml({
    title: '<script>alert(1)</script>', price: 100, detail: '"><img src=x onerror=alert(1)>',
    photos: ["javascript:alert(1)", "https://x.co/ok.jpg"],
  });
  assert.ok(!html.includes("<script>alert(1)</script>"));
  assert.ok(!html.includes("onerror=alert(1)>"));
  assert.ok(!html.includes("javascript:"));
  assert.ok(html.includes("https://x.co/ok.jpg"));
});

check("countsWith adds dynamic live listings per category, ignores sold", () => {
  const c = core.countsWith([
    { category: "Classic Cars", status: "live" },
    { category: "Mobile Stages", status: "live" },
    { category: "RVs", status: "sold" },
  ]);
  assert.deepEqual(c, { "Classic Cars": 6, "RVs": 5, "Mobile Stages": 7, "Auction": 1, All: 19 });
});

check("formatPrice", () => {
  assert.equal(core.formatPrice(115000), "$115,000");
  assert.equal(core.formatPrice("nope"), "");
});

check("placeholders are labelled examples with per-tab prices", () => {
  assert.equal(core.TAB_PLACEHOLDERS["Vehicles"].title, "Example: 1976 Ford F-100");
  assert.equal(core.TAB_PLACEHOLDERS["Vehicles"].price, "Example: $8,500");
  assert.equal(core.TAB_PLACEHOLDERS["RVs"].price, "Example: $6,500");
  assert.equal(core.TAB_PLACEHOLDERS["Stages"].title, "Example: Stageline SL100");
  assert.equal(core.TAB_PLACEHOLDERS["Stages"].price, "Example: $115,000");
  for (const tab of ["Vehicles", "RVs", "Stages"]) {
    assert.ok(core.TAB_PLACEHOLDERS[tab].title.startsWith("Example: "));
    assert.ok(core.TAB_PLACEHOLDERS[tab].price.startsWith("Example: "));
  }
});

check("existing listings metadata is the 34 hardcoded listings", () => {
  assert.equal(core.EXISTING_LISTINGS.length, 34);
  assert.deepEqual(core.BASE_COUNTS, { "Classic Cars": 20, "RVs": 5, "Mobile Stages": 6, "Auction": 3 });
  const ids = core.EXISTING_LISTINGS.map((l) => l.id);
  assert.equal(new Set(ids).size, 34);
  for (const l of core.EXISTING_LISTINGS) {
    assert.ok(l.id.startsWith("existing-"), l.id);
    assert.ok(core.CATEGORIES.includes(l.category), l.id);
    assert.ok(l.title.length > 0 && l.price > 0 && l.image.startsWith("img/"), l.id);
  }
  assert.equal(core.existingById("existing-stageline-sl100").price, 115000);
  assert.equal(core.existingById("existing-2019-forest-river-grey-wolf-limited").category, "RVs");
});

check("hide allowlist accepts only existing listing IDs", () => {
  assert.equal(core.isExistingListingId("existing-1976-ford-f-100"), true);
  assert.equal(core.isExistingListingId("existing-stageline-sl320"), true);
  assert.equal(core.isExistingListingId("existing-not-a-listing"), false);
  assert.equal(core.isExistingListingId("1976-ford-f-100"), false);
  assert.equal(core.isExistingListingId(""), false);
  assert.equal(core.isExistingListingId(null), false);
});

check("countsWith subtracts hidden existing listings per category", () => {
  assert.deepEqual(core.countsWith([], []),
    { "Classic Cars": 5, "RVs": 5, "Mobile Stages": 6, "Auction": 1, All: 17 });
  assert.deepEqual(core.countsWith([], ["existing-1976-ford-f-100"]),
    { "Classic Cars": 5, "RVs": 5, "Mobile Stages": 6, "Auction": 1, All: 17 });
  assert.deepEqual(
    core.countsWith(
      [{ category: "RVs", status: "live" }],
      ["existing-2019-forest-river-grey-wolf-limited", "existing-stageline-sl75", "existing-stageline-sl75", "bogus-id"]),
    { "Classic Cars": 5, "RVs": 5, "Mobile Stages": 5, "Auction": 1, All: 16 });
  // Hiding everything floors at zero, never negative.
  const all = core.EXISTING_LISTINGS.map((l) => l.id);
  assert.deepEqual(core.countsWith([], all),
    { "Classic Cars": 0, "RVs": 0, "Mobile Stages": 0, "Auction": 0, All: 0 });
});


check("extractOwnerToken accepts query, fragment, and pasted full link", () => {
  const t = "fake-token_1234567890-abcdefghijklmnopqrstuv";
  assert.equal(core.extractOwnerToken("?t=" + t), t);
  assert.equal(core.extractOwnerToken("#t=" + t), t);
  assert.equal(core.extractOwnerToken("https://tapebridgeclassics.com/owner.html?t=" + t), t);
  assert.equal(core.extractOwnerToken("https://tapebridgeclassics.com/owner.html"), "");
});


check("Muscle feed: only Classic Cars after cutoff, counts on 4 listed / 1 sold base", () => {
  assert.equal(core.MUSCLE_DYNAMIC_CUTOFF, "2026-12-31T02:32:00Z");
  assert.equal(core.TAB_TO_CATEGORY["Cars"], "Classic Cars");
  const rows = [
    { category: "Classic Cars", status: "live", created_at: "2026-12-29T04:40:22Z", title: "old" },
    { category: "Classic Cars", status: "live", created_at: "2026-12-31T02:32:00Z", title: "at cutoff" },
    { category: "Classic Cars", status: "live", created_at: "2026-12-31T02:32:01Z", title: "new" },
    { category: "RVs", status: "live", created_at: "2027-01-01T00:00:00Z", title: "rv" },
    { category: "Classic Cars", status: "sold", created_at: "2027-01-02T00:00:00Z", title: "sold new" },
  ];
  assert.deepEqual(core.muscleListings(rows).map((r) => r.title), ["new", "sold new"]);
  assert.deepEqual(core.muscleCounts(rows), { listed: 6, sold: 2, dynamic: 2 });
  assert.deepEqual(core.muscleCounts([]), { listed: 4, sold: 1, dynamic: 0 });
  assert.equal(core.validateListing({ category: "Cars", title: "1969 Camaro", price: 25000, photos: ["x"] }).ok, true);
  assert.equal(core.validateListing({ category: "RVs", title: "RV", price: 5000, photos: ["x"] }).ok, false);
});

check("muscleCardHtml matches homepage listing style: dealer-clean, gallery, Make Offer", () => {
  const html = core.muscleCardHtml({
    id: "abc", title: "1969 Chevrolet Camaro", price: 25000, location: "Houston, Texas",
    detail: "Clean title.", status: "live", category: "Classic Cars",
    created_at: "2027-01-01T00:00:00Z",
    photos: ["https://x.co/a.jpg", "https://x.co/b.jpg"],
  });
  assert.ok(html.includes('<div class="vehicle-price">$25,000</div>'), "price in card, dealer style");
  assert.ok(!/just in|price-tag|class="kicker"/i.test(html), "no Just in badge/kicker/price sticker on dynamic listing");
  assert.ok(html.includes('class="vehicle-card"') && html.includes("data-gallery-main") && html.includes("data-photos"));
  assert.ok(html.includes("2 Photos"), "photo count badge");
  assert.ok(html.includes(">Make Offer</a>"));
  assert.ok(html.includes(">Reserve</a>") && html.includes("https://buy.stripe.com/aFa28t3Gu39ad54fBF3VC0w"), "generic Muscle reserve on owner-posted car");
  const c10 = core.muscleCardHtml({ id: "89ee7dd8-282e-473e-b99c-ea0aee9fa7ca", title: "1986 Chevrolet C10", price: 6500, status: "live", photos: ["https://x.co/a.jpg"] });
  assert.ok(c10.includes("https://buy.stripe.com/6oUbJ35OC7pq8OOexB3VC0v"), "C10 per-listing reserve link");
  assert.ok(c10.includes("1GCDC14H9GS102958"), "C10 VIN shown");
  assert.ok(html.includes("sales@muscleclassicstx.com?subject=Offer%20-%201969%20Chevrolet%20Camaro"));
  assert.ok(!/escrow/i.test(html), "no escrow line on listing card");
  assert.ok(!/consignment terms|no financing/i.test(html), "dynamic listing clean");
  const camaro = core.muscleCardHtml({ id: "885a4840-c8a1-410b-ba67-593ae53ca903", title: "1973 Camaro", price: 19000, location: "Burton Texas", detail: "", status: "live", photos: ["https://x.co/a.jpg"] });
  assert.ok(camaro.includes("1S87K3N196013"), "Camaro VIN override");
  assert.ok(camaro.includes("metallic brown"), "Camaro description override");
  assert.ok(camaro.includes('<div class="sold-banner">SOLD</div>'), "1973 Camaro SOLD banner across photo");
  assert.ok(!camaro.includes(">Make Offer</a>") && !camaro.includes(">Reserve</a>") && !camaro.includes("buy.stripe.com"), "1973 Camaro sold: no Reserve/Make Offer buttons");
  assert.ok(camaro.includes('data-status="sold"') && camaro.includes("<span>Status</span>Sold"), "1973 Camaro status Sold");
  const z28 = core.muscleCardHtml({ id: "909b6e25-9ac5-43ba-ab31-db71201c8f98", title: "1970 Camero", price: 33000, location: "Brownsville Texas", detail: "", status: "live", photos: ["https://x.co/a.jpg"] });
  assert.ok(z28.includes("124870N532974"), "Z28 VIN override");
  assert.ok(z28.includes("1970 Chevrolet Camaro Z28"), "Z28 title/description override");
  assert.ok(z28.includes("silver with black racing stripes"), "Z28 description override");
  assert.ok(z28.includes("Robstown, Texas") && !z28.includes("Brownsville"), "Z28 location override Robstown");
  assert.ok(z28.includes('<div class="sold-banner reserved-banner">RESERVED</div>'), "Z28 RESERVED banner across photo");
  assert.ok(!z28.includes(">Make Offer</a>") && !z28.includes(">Reserve</a>") && !z28.includes("buy.stripe.com"), "Z28 reserved: no Reserve/Make Offer buttons");
  assert.ok(z28.includes('data-status="reserved"') && z28.includes("<span>Status</span>Reserved"), "Z28 status Reserved");
  assert.ok(!html.includes("$2,500"), "no $2,500 on homepage card");
  assert.ok(!html.includes("sold-banner"));
  const sold = core.muscleCardHtml({ title: "X", price: 1, status: "sold", photos: ["https://x.co/a.jpg"] });
  assert.ok(sold.includes('<div class="sold-banner">SOLD</div>') && !sold.includes("Make Offer") && !sold.includes("buy.stripe.com"));
  assert.ok(!/just in|class="kicker"|<p><b>SOLD/i.test(sold), "sold banner only, no sold kicker/paragraph");
});

console.log(`\n${passed} tests passed`);
