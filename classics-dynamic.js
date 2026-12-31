// Muscle Classics TX homepage dynamic feed.
// Renders ONLY Classic Cars created after core.MUSCLE_DYNAMIC_CUTOFF — the
// backend is shared with the older Classics site, and its older listings
// must never leak onto muscleclassicstx.com. Filtered server-side in the
// query AND again client-side (core.isMuscleListing) as a second guard.
// Fail-open: if the backend is unreachable, the hardcoded listings and
// counts render exactly as before.
(function () {
  "use strict";
  var core = window.ClassicsCore;
  if (!core) return;
  window.__dynListings = [];

  function isMock() {
    return /[?&]mock=1\b/.test(location.search) || localStorage.getItem("classics_mock") === "1";
  }

  function renderDynamic() {
    var listings = core.muscleListings(window.__dynListings);
    var mount = document.getElementById("dynamic-listings");
    if (mount) mount.innerHTML = listings.map(core.muscleCardHtml).join("");
    var counts = core.muscleCounts(window.__dynListings);
    document.querySelectorAll("[data-car-count]").forEach(function (el) {
      el.textContent = counts.listed + (counts.listed === 1 ? " car listed" : " cars listed");
    });
    document.querySelectorAll("[data-car-count-short]").forEach(function (el) {
      el.textContent = counts.listed + " listed";
    });
    document.querySelectorAll("[data-sold-count]").forEach(function (el) {
      el.textContent = counts.sold + " sold";
    });
  }
  window.__renderDynamicListings = renderDynamic;

  // Gallery delegation for dynamic cards, mirroring the hardcoded cards:
  // thumbnail swaps the main photo, main photo opens the lightbox.
  document.addEventListener("click", function (e) {
    var thumb = e.target.closest ? e.target.closest("[data-thumb]") : null;
    if (thumb) {
      var feature = thumb.closest(".feature");
      var main = feature && feature.querySelector(".gallery-main");
      if (main) { main.src = thumb.src; main.alt = thumb.alt; }
      return;
    }
    var mainImg = e.target.closest ? e.target.closest("[data-gallery-main]") : null;
    if (mainImg && typeof window.openLb === "function") {
      window.openLb(mainImg.src, mainImg.alt);
    }
  });

  function loadMock() {
    try { window.__dynListings = JSON.parse(localStorage.getItem("classics_mock_listings") || "[]"); }
    catch (e) { window.__dynListings = []; }
    renderDynamic();
  }

  function loadRemote() {
    var cfg = window.CLASSICS_CONFIG || {};
    if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) { renderDynamic(); return; }
    var base = cfg.supabaseUrl.replace(/\/$/, "");
    var path = "/rest/v1/classics_listings" +
      "?select=id,category,title,price,location,detail,photos,status,created_at" +
      "&category=eq." + encodeURIComponent("Classic Cars") +
      "&created_at=gt." + encodeURIComponent(core.MUSCLE_DYNAMIC_CUTOFF) +
      "&order=created_at.desc";
    fetch(base + path, {
      headers: { apikey: cfg.supabaseAnonKey, Authorization: "Bearer " + cfg.supabaseAnonKey }
    }).then(function (r) {
      if (!r.ok) throw new Error("listings " + r.status);
      return r.json();
    }).then(function (rows) {
      window.__dynListings = Array.isArray(rows) ? rows : [];
      renderDynamic();
    }).catch(function () {
      window.__dynListings = [];
      renderDynamic();
    });
  }

  if (isMock()) loadMock(); else loadRemote();
})();
