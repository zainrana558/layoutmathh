(function () {
  var KEY = "lm-jobsheet-v1";
  var drawerEl = null;
  var backdropEl = null;
  var toastEl = null;
  var toastTimer = null;
  var lastFocus = null;

  function load() {
    try {
      var raw = JSON.parse(localStorage.getItem(KEY) || "null");
      if (raw && Array.isArray(raw.items)) {
        return { name: String(raw.name || ""), items: raw.items };
      }
    } catch (e) {}
    return { name: "", items: [] };
  }

  function save(data) {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch (e) {}
    updateBadges(data.items.length);
  }

  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function safeUrl(raw) {
    var u = String(raw || "").trim();
    if (/^\/(?!\/)/.test(u)) return u;
    if (/^https?:\/\//i.test(u)) return u;
    return "/tools/";
  }

  function extractHeadline(text) {
    var out = document.getElementById("out");
    if (out) {
      var big = out.querySelector(".big .v, .big strong, .st .v");
      var bigLabel = out.querySelector(".big .k, .st .k");
      if (big && big.textContent.trim()) {
        var lbl = bigLabel ? bigLabel.textContent.trim() + ": " : "";
        return (lbl + big.textContent.trim()).slice(0, 88);
      }
    }
    var lines = String(text || "")
      .split(/\r?\n/)
      .map(function (l) { return l.trim(); })
      .filter(Boolean);
    return (lines[1] || lines[0] || "Saved takeoff").slice(0, 88);
  }

  function updateBadges(count) {
    document.querySelectorAll("[data-js-count]").forEach(function (el) {
      el.textContent = String(count);
      el.dataset.nonzero = count > 0 ? "1" : "0";
    });
    document.querySelectorAll("[data-open-jobsheet]").forEach(function (btn) {
      btn.setAttribute(
        "aria-label",
        count > 0 ? "Open Job Sheet (" + count + " saved)" : "Open Job Sheet"
      );
    });
  }

  function pulseBadges() {
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;
    document.querySelectorAll("[data-open-jobsheet]").forEach(function (btn) {
      if (typeof btn.animate === "function") {
        btn.animate(
          [{ transform: "scale(1)" }, { transform: "scale(1.08)" }, { transform: "scale(1)" }],
          { duration: 320, easing: "ease-out" }
        );
      }
    });
  }

  function showToast(msg) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "js-toast";
      toastEl.setAttribute("role", "status");
      toastEl.setAttribute("aria-live", "polite");
      document.body.appendChild(toastEl);
    }
    toastEl.innerHTML =
      "<span>" + esc(msg) + "</span>" +
      '<button type="button" class="js-toast-btn">Open sheet →</button>';
    var openBtn = toastEl.querySelector(".js-toast-btn");
    if (openBtn) {
      openBtn.addEventListener("click", function () {
        hideToast();
        openDrawer();
      });
    }
    toastEl.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, 4200);
  }

  function hideToast() {
    if (toastEl) toastEl.classList.remove("on");
  }

  function buildCombinedText(data) {
    var title = (data.name || "LayoutMath Job Sheet").trim();
    var today = new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
    var header = [
      "=== " + title.toUpperCase() + " ===",
      "Date: " + today + " | Items: " + data.items.length,
      "Built on layoutmath.com",
      "",
    ];
    var body = data.items.map(function (item, idx) {
      return (
        "[" + (idx + 1) + "] " + item.title + "\n" +
        item.text.trim() + "\n" +
        "Reopen: " + safeUrl(item.url)
      );
    });
    return header.concat(body.join("\n\n---\n\n")).join("\n");
  }

  function copyText(str, btn, doneLabel) {
    var orig = btn ? btn.textContent : "";
    function finish() {
      if (!btn) return;
      btn.textContent = doneLabel || "Copied ✓";
      setTimeout(function () {
        btn.textContent = orig;
      }, 1700);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(str).then(finish, function () {
        fallbackCopy(str);
        finish();
      });
    } else {
      fallbackCopy(str);
      finish();
    }
  }

  function fallbackCopy(str) {
    var ta = document.createElement("textarea");
    ta.value = str;
    ta.className = "sr-only";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(ta);
  }

  function printSheet(data) {
    var title = (data.name || "LayoutMath Job Sheet").trim();
    var today = new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    var cards = data.items
      .map(function (it, i) {
        return (
          '<section class="card">' +
          '<div class="idx">Takeoff #' + (i + 1) + "</div>" +
          "<h2>" + esc(it.title) + "</h2>" +
          "<pre>" + esc(it.text) + "</pre>" +
          '<div class="url">Link: ' + esc(safeUrl(it.url)) + "</div>" +
          "</section>"
        );
      })
      .join("");
    var w = window.open("", "_blank", "noopener,width=820,height=900");
    if (!w) {
      window.print();
      return;
    }
    var docHtml =
      '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>' + esc(title) + "</title>" +
      "<style>" +
      "body{max-width:740px;margin:24px auto;padding:0 20px;font-family:system-ui,sans-serif;color:#1c1916}" +
      ".hd{border-bottom:3px solid #1b4d3e;padding-bottom:10px;margin-bottom:18px;display:flex;justify-content:space-between;align-items:flex-end;gap:12px}" +
      ".ey{font:700 11px/1 ui-monospace,monospace;letter-spacing:.1em;text-transform:uppercase;color:#934014}" +
      "h1{margin:4px 0 0;font-size:24px}.dt{font:12px/1.4 ui-monospace,monospace;color:#5e574e;text-align:right}" +
      ".card{border:1px solid #cfc2a8;border-radius:10px;padding:14px 16px;margin:0 0 12px;page-break-inside:avoid}" +
      ".idx{font:700 12px/1.2 ui-monospace,monospace;text-transform:uppercase;color:#1b4d3e;letter-spacing:.08em}" +
      "h2{margin:4px 0 8px;font:800 18px/1.2 system-ui,sans-serif}" +
      "pre{margin:0;white-space:pre-wrap;font:13px/1.5 ui-monospace,monospace;color:#1c1916}" +
      ".url{margin-top:8px;font:11px/1.3 ui-monospace,monospace;color:#5e574e}" +
      ".ft{margin-top:18px;font-size:12px;color:#5e574e}" +
      "</style></head><body>" +
      '<div class="hd"><div><div class="ey">LayoutMath Shop Sheet</div><h1>' + esc(title) + "</h1></div>" +
      '<div class="dt">' + esc(today) + "<br>" + data.items.length + " takeoff" + (data.items.length === 1 ? "" : "s") + "</div></div>" +
      cards +
      '<p class="ft">Planning estimates only. Verify stairs, guards, spans, and drainage with local building code before cutting or ordering.</p>' +
      "</body></html>";
    w.document.open();
    w.document.write(docHtml);
    w.document.close();
    w.focus();
    setTimeout(function () { w.print(); }, 180);
  }

  function getFocusable(root) {
    return [].slice.call(
      root.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),summary,[tabindex]:not([tabindex="-1"])')
    );
  }

  function onDrawerKeydown(e) {
    if (!drawerEl || drawerEl.hidden) return;
    if (e.key === "Escape") {
      closeDrawer();
      return;
    }
    if (e.key === "Tab") {
      var list = getFocusable(drawerEl);
      if (!list.length) return;
      var first = list[0];
      var last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  }

  function ensureDrawer() {
    if (drawerEl) return;
    backdropEl = document.createElement("div");
    backdropEl.className = "js-backdrop";
    backdropEl.hidden = true;
    backdropEl.addEventListener("click", closeDrawer);

    drawerEl = document.createElement("aside");
    drawerEl.id = "lm-jobsheet-drawer";
    drawerEl.className = "js-drawer";
    drawerEl.setAttribute("role", "dialog");
    drawerEl.setAttribute("aria-modal", "true");
    drawerEl.setAttribute("aria-label", "Project Job Sheet");
    drawerEl.hidden = true;

    document.body.appendChild(backdropEl);
    document.body.appendChild(drawerEl);
    document.addEventListener("keydown", onDrawerKeydown);
  }

  function renderDrawer() {
    ensureDrawer();
    var data = load();
    var count = data.items.length;

    var itemsHtml = !count
      ? '<div class="js-empty">' +
        '<p class="js-empty-h">One yard list across every calculator.</p>' +
        "<p>Click <strong>+ Job Sheet</strong> on any calculator to stack boards, stairs, balusters, concrete, or gravel into one printable takeoff — saved right in your browser with no account.</p>" +
        '<div class="js-starters">' +
        '<span class="js-st-lbl">Quick-start a project:</span>' +
        '<a href="/tools/deck-calculator/#length=192&width=144">12×16 Deck takeoff →</a>' +
        '<a href="/tools/stair-calculator/#rise=36">3-ft Deck stairs →</a>' +
        '<a href="/tools/concrete-calculator/#length=144&width=120&depth=4">10×12 Concrete slab →</a>' +
        "</div></div>"
      : '<ul class="js-list">' +
        data.items
          .map(function (it, idx) {
            return (
              '<li class="js-item">' +
              '<div class="js-item-top"><div><span class="js-idx">0' + (idx + 1) + "</span>" +
              "<strong>" + esc(it.title) + "</strong></div>" +
              '<button type="button" class="js-rm" data-js-rm="' + esc(it.id) + '" aria-label="Remove ' + esc(it.title) + '">×</button></div>' +
              '<div class="js-hl">' + esc(it.headline) + "</div>" +
              '<details class="js-det"><summary>Full takeoff lines</summary><pre>' + esc(it.text) + "</pre></details>" +
              '<div class="js-item-acts">' +
              '<a class="js-reopen" href="' + esc(safeUrl(it.url)) + '">Reopen inputs ↗</a>' +
              '<button type="button" class="js-copy-one" data-js-copy-one="' + esc(it.id) + '">Copy item</button>' +
              "</div></li>"
            );
          })
          .join("") +
        "</ul>";

    drawerEl.innerHTML =
      '<div class="js-ruler" aria-hidden="true"></div>' +
      '<div class="js-head"><div><div class="js-eyebrow">PROJECT JOB SHEET · ' + count + " " + (count === 1 ? "ITEM" : "ITEMS") + "</div>" +
      '<input type="text" class="js-name" value="' + esc(data.name) + '" placeholder="Name this job (e.g. Backyard 12×16 Deck)" aria-label="Project job name"></div>' +
      '<button type="button" class="js-close" aria-label="Close Job Sheet">×</button></div>' +
      '<div class="js-body">' + itemsHtml + "</div>" +
      '<div class="js-foot">' +
      '<button type="button" class="js-act-pri" data-js-copy-all' + (count ? "" : " disabled") + ">Copy full buy list</button>" +
      '<button type="button" class="js-act-sec" data-js-print' + (count ? "" : " disabled") + ">Print shop sheet</button>" +
      '<button type="button" class="js-act-clr" data-js-clear' + (count ? "" : " disabled") + ">Clear</button>" +
      "</div>";

    var closeBtn = drawerEl.querySelector(".js-close");
    if (closeBtn) closeBtn.addEventListener("click", closeDrawer);

    var nameInput = drawerEl.querySelector(".js-name");
    if (nameInput) {
      nameInput.addEventListener("input", function () {
        var cur = load();
        cur.name = nameInput.value;
        save(cur);
      });
    }

    drawerEl.querySelectorAll("[data-js-rm]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var cur = load();
        cur.items = cur.items.filter(function (x) { return x.id !== btn.dataset.jsRm; });
        save(cur);
        renderDrawer();
      });
    });

    drawerEl.querySelectorAll("[data-js-copy-one]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var cur = load();
        var hit = cur.items.find(function (x) { return x.id === btn.dataset.jsCopyOne; });
        if (hit) copyText(hit.text, btn, "Copied ✓");
      });
    });

    var copyAll = drawerEl.querySelector("[data-js-copy-all]");
    if (copyAll) {
      copyAll.addEventListener("click", function () {
        var cur = load();
        if (cur.items.length) copyText(buildCombinedText(cur), copyAll, "Copied full list ✓");
      });
    }

    var printBtn = drawerEl.querySelector("[data-js-print]");
    if (printBtn) {
      printBtn.addEventListener("click", function () {
        var cur = load();
        if (cur.items.length) printSheet(cur);
      });
    }

    var clearBtn = drawerEl.querySelector("[data-js-clear]");
    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        var cur = load();
        cur.items = [];
        save(cur);
        renderDrawer();
      });
    }
  }

  function openDrawer() {
    lastFocus = document.activeElement;
    renderDrawer();
    backdropEl.hidden = false;
    drawerEl.hidden = false;
    requestAnimationFrame(function () {
      backdropEl.classList.add("on");
      drawerEl.classList.add("on");
    });
    var focusTarget = drawerEl.querySelector(".js-name") || drawerEl.querySelector(".js-close");
    if (focusTarget) focusTarget.focus();
  }

  function closeDrawer() {
    if (!drawerEl) return;
    backdropEl.classList.remove("on");
    drawerEl.classList.remove("on");
    setTimeout(function () {
      if (backdropEl) backdropEl.hidden = true;
      if (drawerEl) drawerEl.hidden = true;
      if (lastFocus && typeof lastFocus.focus === "function") {
        lastFocus.focus();
        lastFocus = null;
      }
    }, 180);
  }

  window.__lmOpenJobSheet = openDrawer;
  window.__lmSafeUrl = safeUrl;
  window.__lmBuildCombinedText = function () { return buildCombinedText(load()); };
  window.__lmSaveJob = function (entry) {
    if (!entry || !entry.text) return false;
    var data = load();
    var headline = extractHeadline(entry.text);
    var item = {
      id: String(Date.now()) + "-" + Math.random().toString(36).slice(2, 6),
      slug: entry.slug || location.pathname,
      title: entry.title || "Calculator Takeoff",
      headline: headline,
      text: String(entry.text).trim(),
      url: safeUrl(entry.url || location.href),
      savedAt: Date.now(),
    };
    var existingIdx = data.items.findIndex(function (x) {
      return x.slug === item.slug && (x.url === item.url || x.text === item.text);
    });
    if (existingIdx !== -1) {
      data.items[existingIdx] = item;
    } else {
      data.items.unshift(item);
      if (data.items.length > 25) data.items.length = 25;
    }
    save(data);
    pulseBadges();
    if (entry.btn) {
      var orig = entry.btn.textContent;
      entry.btn.textContent = "Saved ✓";
      entry.btn.classList.add("saved");
      setTimeout(function () {
        entry.btn.textContent = orig;
        entry.btn.classList.remove("saved");
      }, 1700);
    }
    showToast("Saved " + item.title + " (" + data.items.length + " in Job Sheet)");
    return true;
  };

  function init() {
    updateBadges(load().items.length);
    document.addEventListener("click", function (e) {
      var trigger = e.target.closest && e.target.closest("[data-open-jobsheet]");
      if (trigger) {
        e.preventDefault();
        openDrawer();
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
