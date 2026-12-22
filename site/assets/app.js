/* AI & IT DAILY — unified site behaviour (portal + product tour, vanilla JS, zero dependencies) */
(function () {
  "use strict";

  var root = document.documentElement;
  var THEME_KEY = "aiit-theme";
  var LEGACY_THEME_KEY = "ai_it_daily_theme";
  var metaColor = document.getElementById("dynamic-theme-color");
  var themeToggle = document.querySelector("[data-theme-toggle]");
  var toastTimer = null;

  /* ---------- Toast ---------- */
  function showToast(message) {
    var toast = document.getElementById("toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toast.classList.remove("show");
    }, 2600);
  }

  /* ---------- Theme toggle (persisted; inline head script sets initial value) ---------- */
  function currentTheme() {
    var attr = root.getAttribute("data-theme");
    if (attr === "light" || attr === "dark") return attr;
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches
      ? "light"
      : "dark";
  }

  function applyTheme(theme, persist) {
    if (theme !== "light" && theme !== "dark") return;
    root.setAttribute("data-theme", theme);
    if (persist) {
      try {
        localStorage.setItem(THEME_KEY, theme);
        localStorage.setItem(LEGACY_THEME_KEY, theme);
      } catch (err) {
        /* storage blocked — theme still switches for this session */
      }
    }
    if (metaColor) {
      metaColor.setAttribute("content", theme === "light" ? "#f4f6fa" : "#05090f");
    }
    if (themeToggle) {
      themeToggle.setAttribute(
        "aria-label",
        theme === "dark" ? "Switch to light theme" : "Switch to dark theme"
      );
    }
  }

  applyTheme(currentTheme(), false);

  if (themeToggle) {
    themeToggle.addEventListener("click", function () {
      applyTheme(currentTheme() === "dark" ? "light" : "dark", true);
    });
  }

  document.addEventListener("keydown", function (event) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key !== "t" && event.key !== "T") return;
    var target = event.target;
    var tag = target && target.tagName ? target.tagName.toLowerCase() : "";
    if (tag === "input" || tag === "textarea" || tag === "select") return;
    if (target && target.isContentEditable) return;
    applyTheme(currentTheme() === "dark" ? "light" : "dark", true);
  });

  /* ---------- Header state + scroll progress + back-to-top ---------- */
  var header = document.querySelector("[data-header]");
  var progress = document.querySelector("[data-progress]");
  var backToTop = document.querySelector("[data-back-to-top]");
  var ticking = false;

  function onScroll() {
    var y = window.scrollY || window.pageYOffset || 0;
    if (header) header.classList.toggle("is-scrolled", y > 8);
    if (backToTop) backToTop.classList.toggle("is-visible", y > 640);
    if (progress) {
      var doc = document.documentElement;
      var max = (doc.scrollHeight || 0) - window.innerHeight;
      var pct = max > 0 ? Math.min(100, Math.max(0, (y / max) * 100)) : 0;
      progress.style.width = pct + "%";
    }
    ticking = false;
  }

  window.addEventListener(
    "scroll",
    function () {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(onScroll);
      }
    },
    { passive: true }
  );
  onScroll();

  /* ---------- Mobile navigation ---------- */
  var navToggle = document.querySelector("[data-nav-toggle]");
  var navLinks = document.querySelector("[data-nav-links]");

  function setNav(open) {
    if (!navToggle || !navLinks) return;
    navToggle.setAttribute("aria-expanded", open ? "true" : "false");
    navLinks.classList.toggle("is-open", open);
  }

  if (navToggle && navLinks) {
    navToggle.addEventListener("click", function () {
      setNav(navToggle.getAttribute("aria-expanded") !== "true");
    });

    navLinks.addEventListener("click", function (event) {
      if (event.target && event.target.closest("a")) setNav(false);
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") setNav(false);
    });

    document.addEventListener("click", function (event) {
      if (!navLinks.classList.contains("is-open")) return;
      if (navToggle.contains(event.target) || navLinks.contains(event.target)) return;
      setNav(false);
    });

    window.addEventListener("resize", function () {
      if (window.innerWidth > 880) setNav(false);
    });
  }

  /* ---------- Active section highlighting ---------- */
  var navAnchors = Array.prototype.slice.call(
    document.querySelectorAll('.nav-links a[href^="#"]')
  );
  var sections = navAnchors
    .map(function (a) {
      var id = a.getAttribute("href").slice(1);
      var el = document.getElementById(id);
      return el ? { link: a, el: el } : null;
    })
    .filter(Boolean);

  if ("IntersectionObserver" in window && sections.length) {
    var activeObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          sections.forEach(function (item) {
            var isActive = item.el === entry.target;
            item.link.classList.toggle("is-active", isActive);
            if (isActive) {
              item.link.setAttribute("aria-current", "true");
            } else {
              item.link.removeAttribute("aria-current");
            }
          });
        });
      },
      { rootMargin: "-40% 0px -52% 0px", threshold: 0 }
    );
    sections.forEach(function (item) {
      activeObserver.observe(item.el);
    });
  }

  /* ---------- Scroll reveal ---------- */
  var revealItems = Array.prototype.slice.call(document.querySelectorAll(".reveal"));
  var reduceMotion =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (reduceMotion || !("IntersectionObserver" in window)) {
    revealItems.forEach(function (el) {
      el.classList.add("is-visible");
    });
  } else {
    var revealObserver = new IntersectionObserver(
      function (entries, observer) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
    revealItems.forEach(function (el) {
      revealObserver.observe(el);
    });
  }

  /* ---------- Clipboard helper + copy buttons ---------- */
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      try {
        var ok = document.execCommand("copy");
        document.body.removeChild(area);
        ok ? resolve() : reject(new Error("copy command failed"));
      } catch (err) {
        document.body.removeChild(area);
        reject(err);
      }
    });
  }

  document.addEventListener("click", function (event) {
    var btn = event.target && event.target.closest("[data-copy]");
    if (!btn) return;

    var selector = btn.getAttribute("data-copy");
    var source = selector ? document.querySelector(selector) : null;
    if (!source) return;
    var text = (source.innerText || source.textContent || "").trim();

    var label = btn.querySelector("[data-copy-label]");
    var original = label ? label.textContent : "Copy";

    copyText(text)
      .then(function () {
        btn.classList.add("copied");
        if (label) label.textContent = "Copied";
        window.setTimeout(function () {
          btn.classList.remove("copied");
          if (label) label.textContent = original;
        }, 1800);
      })
      .catch(function () {
        if (label) label.textContent = "Press Ctrl+C";
        window.setTimeout(function () {
          if (label) label.textContent = original;
        }, 1800);
      });
  });

  /* ---------- Card spotlight (subtle pointer-follow glow) ---------- */
  if (!reduceMotion) {
    document.querySelectorAll(".card").forEach(function (card) {
      card.addEventListener("pointermove", function (event) {
        var rect = card.getBoundingClientRect();
        card.style.setProperty("--mx", ((event.clientX - rect.left) / rect.width) * 100 + "%");
        card.style.setProperty("--my", ((event.clientY - rect.top) / rect.height) * 100 + "%");
      });
    });
  }

  /* ---------- Message contract tabs (accessible) ---------- */
  document.querySelectorAll("[data-tabs]").forEach(function (group) {
    var buttons = Array.prototype.slice.call(group.querySelectorAll("[data-tab]"));
    var panels = Array.prototype.slice.call(group.querySelectorAll("[data-panel]"));
    if (!buttons.length || !panels.length) return;

    function activate(name) {
      buttons.forEach(function (btn) {
        var active = btn.getAttribute("data-tab") === name;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-selected", active ? "true" : "false");
        btn.tabIndex = active ? 0 : -1;
      });
      panels.forEach(function (panel) {
        var active = panel.getAttribute("data-panel") === name;
        panel.classList.toggle("is-active", active);
        panel.hidden = !active;
      });
    }

    buttons.forEach(function (btn, index) {
      btn.addEventListener("click", function () {
        activate(btn.getAttribute("data-tab"));
      });

      btn.addEventListener("keydown", function (event) {
        var nextIndex = null;
        if (event.key === "ArrowRight") nextIndex = (index + 1) % buttons.length;
        else if (event.key === "ArrowLeft") nextIndex = (index - 1 + buttons.length) % buttons.length;
        else if (event.key === "Home") nextIndex = 0;
        else if (event.key === "End") nextIndex = buttons.length - 1;
        if (nextIndex === null) return;
        event.preventDefault();
        buttons[nextIndex].focus();
        activate(buttons[nextIndex].getAttribute("data-tab"));
      });
    });
  });

  /* ---------- Stoat message formatter (mirrors Code.gs / Python) ---------- */
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function parseIsoDate(value) {
    var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((value || "").trim());
    if (!match) return null;
    var y = Number(match[1]);
    var m = Number(match[2]);
    var d = Number(match[3]);
    var date = new Date(Date.UTC(y, m - 1, d));
    if (
      date.getUTCFullYear() !== y ||
      date.getUTCMonth() !== m - 1 ||
      date.getUTCDate() !== d
    ) {
      return null;
    }
    return { display: d + " " + MONTHS[m - 1] + " " + y };
  }

  function isHttpUrl(value) {
    try {
      var url = new URL(value);
      return url.protocol === "https:" || url.protocol === "http:";
    } catch (err) {
      return false;
    }
  }

  function formatStoatMessage(options) {
    var edition = options.edition === "Night" ? "Night" : "Morning";
    var mode = options.mode || "full";
    var dateInfo = parseIsoDate(options.dateValue || "");
    var hindi = (options.hindi || "").trim();
    var english = (options.english || "").trim();
    var warnings = [];

    if (!dateInfo) {
      warnings.push("Enter a valid calendar date (YYYY-MM-DD).");
    }
    if (hindi && !isHttpUrl(hindi)) warnings.push("The Hindi PDF link is not a valid http(s) URL.");
    if (english && !isHttpUrl(english)) warnings.push("The English PDF link is not a valid http(s) URL.");

    if (mode === "legacy") {
      var legacyUrl = hindi || english;
      if (!legacyUrl) warnings.push("Add one PDF link to preview the legacy message.");
      if (!dateInfo || !legacyUrl || warnings.length) {
        return { ok: false, text: "— fix the highlighted fields to preview the message —", warnings: warnings };
      }
      return {
        ok: true,
        warnings: [],
        text: [
          "📰 AI & IT DAILY",
          edition + " Edition | " + dateInfo.display + " | " + (edition === "Morning" ? "09:00 AM IST" : "09:00 PM IST"),
          edition === "Morning"
            ? "Today's technology newspaper is ready!"
            : "Today's evening technology intelligence report is ready!",
          edition === "Morning"
            ? "🌍 Global Tech | 🤖 AI | 🇮🇳 India | 📍 Bihar | 💻 Developer News | 🎯 Jobs"
            : "Fresh research, AI developments, Bihar updates, verified opportunities & developer news.",
          "📄 PDF: " + legacyUrl,
        ].join("\n"),
      };
    }

    if (!hindi && !english) warnings.push("Add at least one PDF link to preview the message.");
    if (!dateInfo || warnings.length) {
      return { ok: false, text: "— fix the highlighted fields to preview the message —", warnings: warnings };
    }

    var isMorning = edition === "Morning";
    var both = Boolean(hindi && english);
    var lines = [];

    if (mode === "update") {
      lines.push("🔄 AI & IT DAILY — Update");
      lines.push(edition + " Edition | " + dateInfo.display);
      lines.push("New PDF(s) added to this edition:");
    } else {
      lines.push("📰 AI & IT DAILY");
      if (isMorning) {
        lines.push("Morning Edition | " + dateInfo.display + " | 09:00 AM IST");
        lines.push(
          both
            ? "Today's technology newspaper is ready in Hindi & English!"
            : "Today's technology newspaper is ready!"
        );
        lines.push("🌍 Global Tech | 🤖 AI | 🇮🇳 India | 📍 Bihar | 💻 Developer News | 🎯 Jobs");
      } else {
        lines.push("Night Edition | " + dateInfo.display + " | 09:00 PM IST");
        lines.push(
          both
            ? "Today's evening technology intelligence report is ready in Hindi & English!"
            : "Today's evening technology intelligence report is ready!"
        );
        lines.push(
          "Fresh research, AI developments, Bihar updates, verified opportunities & developer news."
        );
      }
    }

    if (hindi) lines.push("🇮🇳 Hindi PDF: " + hindi);
    if (english) lines.push("🇬🇧 English PDF: " + english);

    return { ok: true, warnings: [], text: lines.join("\n") };
  }

  /* ---------- Interactive playground ---------- */
  var playgroundForm = document.getElementById("playground-form");
  var pgEdition = document.getElementById("pg-edition");
  var pgDate = document.getElementById("pg-date");
  var pgMode = document.getElementById("pg-mode");
  var pgHindi = document.getElementById("pg-hindi");
  var pgEnglish = document.getElementById("pg-english");
  var pgWarning = document.getElementById("pg-warning");
  var pgOutput = document.getElementById("playground-output");

  function buildPlaygroundMessage() {
    if (!pgOutput) return;
    var result = formatStoatMessage({
      edition: pgEdition ? pgEdition.value : "Morning",
      mode: pgMode ? pgMode.value : "full",
      dateValue: pgDate ? pgDate.value : "",
      hindi: pgHindi ? pgHindi.value : "",
      english: pgEnglish ? pgEnglish.value : "",
    });
    if (pgWarning) pgWarning.textContent = result.warnings.join(" ");
    pgOutput.textContent = result.text;
  }

  if (playgroundForm) {
    playgroundForm.addEventListener("input", buildPlaygroundMessage);
    playgroundForm.addEventListener("change", buildPlaygroundMessage);
    buildPlaygroundMessage();
  }

  /* ---------- Delivery preview (Morning / Night, Code.gs parity) ---------- */
  var btnMorning = document.getElementById("btn-morning");
  var btnNight = document.getElementById("btn-night");
  var stoatPreview = document.getElementById("stoat-preview");

  function renderDeliveryPreview(edition) {
    if (!stoatPreview) return;
    var result = formatStoatMessage({
      edition: edition,
      mode: "full",
      dateValue: "2026-12-22",
      hindi: "https://drive.google.com/file/d/EXAMPLE_HINDI/view",
      english: "https://drive.google.com/file/d/EXAMPLE_ENGLISH/view",
    });
    stoatPreview.textContent = result.text;
    if (btnMorning) {
      var morningActive = edition === "Morning";
      btnMorning.classList.toggle("active", morningActive);
      btnMorning.setAttribute("aria-pressed", morningActive ? "true" : "false");
    }
    if (btnNight) {
      var nightActive = edition === "Night";
      btnNight.classList.toggle("active", nightActive);
      btnNight.setAttribute("aria-pressed", nightActive ? "true" : "false");
    }
  }

  if (btnMorning) {
    btnMorning.addEventListener("click", function () {
      renderDeliveryPreview("Morning");
    });
  }
  if (btnNight) {
    btnNight.addEventListener("click", function () {
      renderDeliveryPreview("Night");
    });
  }
  renderDeliveryPreview("Morning");

  /* ---------- Animated stat counters ---------- */
  var countEls = Array.prototype.slice.call(document.querySelectorAll("[data-count]"));
  if (countEls.length && !reduceMotion && "IntersectionObserver" in window) {
    var countObserver = new IntersectionObserver(
      function (entries, observer) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var el = entry.target;
          observer.unobserve(el);
          var target = Number(el.getAttribute("data-count"));
          var suffix = el.getAttribute("data-suffix") || "";
          if (!isFinite(target) || target <= 0) return;
          var start = null;
          var duration = 1100;
          function tick(now) {
            if (start === null) start = now;
            var p = Math.min(1, (now - start) / duration);
            var eased = 1 - Math.pow(1 - p, 3);
            el.textContent = String(Math.round(target * eased)) + suffix;
            if (p < 1) window.requestAnimationFrame(tick);
            else el.textContent = String(target) + suffix;
          }
          window.requestAnimationFrame(tick);
        });
      },
      { threshold: 0.4 }
    );
    countEls.forEach(function (el) {
      countObserver.observe(el);
    });
  }

  /* ---------- Footer year ---------- */
  var yearEl = document.querySelector("[data-year]");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ======================================================================
     Live portal: IST clock, countdown, edition archive & inline PDF reader
     ====================================================================== */

  /* ---------- Live IST clock & next-edition countdown ---------- */
  var istClock = document.getElementById("ist-clock");
  var nextEdition = document.getElementById("next-edition");

  function updateISTClock() {
    if (!istClock && !nextEdition) return;
    var now = new Date();
    try {
      if (istClock) {
        var istStr = new Intl.DateTimeFormat("en-IN", {
          timeZone: "Asia/Kolkata",
          weekday: "short",
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: true,
        }).format(now);
        istClock.textContent = istStr + " IST";
      }

      if (nextEdition) {
        var parts = new Intl.DateTimeFormat("en-GB", {
          timeZone: "Asia/Kolkata",
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        }).formatToParts(now);
        var hourPart = null;
        var minutePart = null;
        parts.forEach(function (part) {
          if (part.type === "hour") hourPart = part.value;
          if (part.type === "minute") minutePart = part.value;
        });
        var h = parseInt(hourPart, 10);
        var m = parseInt(minutePart, 10);
        if (!isFinite(h) || !isFinite(m)) return;
        var minsNow = h * 60 + m;
        var morningMins = 9 * 60;
        var nightMins = 21 * 60;
        var label = "";
        var diff;
        if (minsNow < morningMins) {
          diff = morningMins - minsNow;
          label = "Morning in " + Math.floor(diff / 60) + "h " + (diff % 60) + "m";
        } else if (minsNow < nightMins) {
          diff = nightMins - minsNow;
          label = "Night in " + Math.floor(diff / 60) + "h " + (diff % 60) + "m";
        } else {
          diff = 24 * 60 - minsNow + morningMins;
          label = "Morning in " + Math.floor(diff / 60) + "h " + (diff % 60) + "m";
        }
        nextEdition.textContent = label;
      }
    } catch (err) {
      if (istClock) istClock.textContent = "IST";
    }
  }

  updateISTClock();
  window.setInterval(updateISTClock, 1000);

  /* ---------- Portal state & elements ---------- */
  var siteConfig = { drive_folder_id: "", drive_folder_url: "", gas_feed_url: "", configured: false };
  var manifestData = { editions: [] };
  var currentFilter = "all";
  var searchQuery = "";
  var activePdf = null;

  var iframe = document.getElementById("pdf-iframe");
  var emptyEl = document.getElementById("viewer-empty");
  var viewerTitle = document.getElementById("viewer-title");
  var openBtn = document.getElementById("viewer-open-btn");
  var dlBtn = document.getElementById("viewer-download-btn");
  var tabPdf = document.getElementById("tab-pdf");
  var tabFolder = document.getElementById("tab-folder");
  var feedStatusSub = document.getElementById("feed-status-sub");
  var cinemaBtn = document.getElementById("cinema-toggle");
  var readerLayout = document.getElementById("reader-layout");

  var ICON_DOC =
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></svg>';
  var ICON_EXT =
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3"/></svg>';

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showEmptyState(show) {
    if (emptyEl) emptyEl.classList.toggle("show", show);
    if (iframe) iframe.style.visibility = show ? "hidden" : "visible";
  }

  function setViewerPdf(pdfObj, titleLabel) {
    if (!pdfObj) return;
    activePdf = { pdfObj: pdfObj, titleLabel: titleLabel };
    showEmptyState(false);
    if (tabPdf) tabPdf.classList.add("active");
    if (tabFolder) tabFolder.classList.remove("active");
    if (viewerTitle) viewerTitle.textContent = titleLabel;
    if (iframe) iframe.src = pdfObj.preview_url || pdfObj.view_url || "";
    if (openBtn) openBtn.href = pdfObj.view_url || "#";
    if (dlBtn) dlBtn.href = pdfObj.download_url || pdfObj.view_url || "#";
  }

  function setViewerFolder() {
    var folderId = siteConfig.drive_folder_id || "";
    var folderUrl =
      siteConfig.drive_folder_url ||
      (folderId ? "https://drive.google.com/drive/folders/" + encodeURIComponent(folderId) : "");
    if (tabFolder) tabFolder.classList.add("active");
    if (tabPdf) tabPdf.classList.remove("active");
    if (!folderId) {
      if (viewerTitle) viewerTitle.textContent = "Live Google Drive Folder (Env Not Set)";
      showEmptyState(true);
      var guide =
        "https://github.com/SudhirDevOps1/ai-it-daily-cloud/blob/main/docs/SECRETS_AND_ENV_SETUP.md";
      if (openBtn) openBtn.href = guide;
      if (dlBtn) dlBtn.href = guide;
      return;
    }
    showEmptyState(false);
    if (viewerTitle) viewerTitle.textContent = "Live Google Drive Folder Archive";
    if (iframe) {
      iframe.src =
        "https://drive.google.com/embeddedfolderview?id=" + encodeURIComponent(folderId) + "#list";
    }
    if (openBtn) openBtn.href = folderUrl || "#";
    if (dlBtn) dlBtn.href = folderUrl || "#";
  }

  if (tabPdf) {
    tabPdf.addEventListener("click", function () {
      if (activePdf) setViewerPdf(activePdf.pdfObj, activePdf.titleLabel);
      else setViewerFolder();
    });
  }
  if (tabFolder) tabFolder.addEventListener("click", setViewerFolder);

  function renderEditions() {
    var listEl = document.getElementById("edition-list");
    var countEl = document.getElementById("edition-count");
    if (!listEl) return;
    var editions =
      manifestData && Array.isArray(manifestData.editions) ? manifestData.editions : [];

    var q = searchQuery.trim().toLowerCase();
    var filtered = editions.filter(function (ed) {
      if (!ed || typeof ed !== "object") return false;
      var matchEd = currentFilter === "all" || ed.edition === currentFilter;
      if (!matchEd) return false;
      if (!q) return true;
      var hay = [
        ed.display_date,
        ed.date,
        ed.edition,
        ed.lead_headline,
      ]
        .concat(
          Object.keys(ed.pdfs || {}).map(function (key) {
            var p = ed.pdfs[key] || {};
            return (p.filename || "") + " " + (p.label || "");
          })
        )
        .join(" ")
        .toLowerCase();
      return hay.indexOf(q) !== -1;
    });

    if (countEl) {
      countEl.textContent = filtered.length + " Edition" + (filtered.length === 1 ? "" : "s");
    }
    listEl.innerHTML = "";

    if (filtered.length === 0) {
      var hasDrive = Boolean(siteConfig.drive_folder_id);
      var hasGas = Boolean(siteConfig.gas_feed_url);
      listEl.innerHTML = q
        ? '<p>No PDFs matched your search query.</p>'
        : hasDrive || hasGas
          ? '<p>Live Google Drive archive is connected. Any newly uploaded PDF will automatically appear here.</p>'
          : '<p>Zero credentials are stored in git. Set <code>GAS_FEED_URL</code> or <code>DRIVE_FOLDER_ID</code> in GitHub Environment <strong>github-pages</strong> to connect your live PDF archive.</p>';
      if (!activePdf) setViewerFolder();
      return;
    }

    filtered.forEach(function (ed, idx) {
      var card = document.createElement("div");
      card.className = "ed-item" + (idx === 0 ? " active-ed" : "");

      var badgeClass = ed.edition === "Morning" ? "badge-gold" : "badge-blue";
      var pdfEntries = Object.keys(ed.pdfs || {}).map(function (key) {
        return [key, ed.pdfs[key] || {}];
      });
      var filenames = pdfEntries
        .map(function (entry) {
          var p = entry[1];
          if (!p.filename) return "";
          return p.filename + (p.size_kb ? " (" + p.size_kb + " KB)" : "");
        })
        .filter(Boolean);

      card.innerHTML =
        '<div class="ed-meta">' +
        '<span class="badge ' +
        badgeClass +
        '">' +
        escapeHtml(ed.edition) +
        " · " +
        escapeHtml(ed.time_ist) +
        "</span>" +
        "<span>" +
        escapeHtml(ed.display_date) +
        "</span>" +
        "</div>" +
        '<div class="ed-headline">' +
        escapeHtml(ed.lead_headline) +
        "</div>" +
        (filenames.length
          ? '<div class="ed-filemeta">' +
            filenames
              .map(function (f) {
                return escapeHtml(f);
              })
              .join("<br/>") +
            "</div>"
          : "") +
        '<div class="ed-actions"></div>';

      var actionsEl = card.querySelector(".ed-actions");
      pdfEntries.forEach(function (entry) {
        var key = entry[0];
        var pdf = entry[1];
        var tag = key === "hindi" ? "HI" : key === "english" ? "EN" : "PDF";
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn btn-primary btn-sm";
        btn.innerHTML =
          ICON_DOC + " [" + escapeHtml(tag) + "] Read " + escapeHtml(pdf.label || tag);
        btn.addEventListener("click", function () {
          listEl.querySelectorAll(".ed-item").forEach(function (el) {
            el.classList.remove("active-ed");
          });
          card.classList.add("active-ed");
          setViewerPdf(
            pdf,
            (ed.display_date || "") +
              " — " +
              (ed.edition || "") +
              " (" +
              (pdf.label || tag) +
              ")"
          );
        });
        if (actionsEl) actionsEl.appendChild(btn);

        var link = document.createElement("a");
        link.className = "btn btn-secondary btn-sm";
        link.href = pdf.view_url || "#";
        link.target = "_blank";
        link.rel = "noopener";
        link.innerHTML = ICON_EXT + " Drive";
        link.setAttribute(
          "aria-label",
          "Open " + (pdf.label || tag) + " in Google Drive"
        );
        if (actionsEl) actionsEl.appendChild(link);
      });

      listEl.appendChild(card);

      if (idx === 0 && !activePdf && pdfEntries.length > 0) {
        var firstPdf = pdfEntries[0][1];
        if (firstPdf) {
          setViewerPdf(
            firstPdf,
            (ed.display_date || "") +
              " — " +
              (ed.edition || "") +
              " (" +
              (firstPdf.label || "PDF") +
              ")"
          );
        }
      }
    });
  }

  document.querySelectorAll(".filter-bar .pill-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      document.querySelectorAll(".filter-bar .pill-btn").forEach(function (b) {
        b.classList.remove("active");
      });
      btn.classList.add("active");
      currentFilter = btn.getAttribute("data-filter") || "all";
      renderEditions();
    });
  });

  var searchInput = document.getElementById("edition-search");
  if (searchInput) {
    searchInput.addEventListener("input", function (event) {
      searchQuery = event.target.value || "";
      renderEditions();
    });
  }

  /* ---------- Wide / Cinema reader mode ---------- */
  if (cinemaBtn && readerLayout) {
    cinemaBtn.addEventListener("click", function () {
      var active = readerLayout.classList.toggle("cinema-mode");
      cinemaBtn.setAttribute("aria-pressed", active ? "true" : "false");
      var label = cinemaBtn.querySelector("[data-cinema-label]");
      if (label) label.textContent = active ? "Show Editions List" : "Wide Reader Mode";
    });
  }

  /* ---------- Copy active PDF / folder link ---------- */
  var copyBtn = document.getElementById("viewer-copy-btn");
  if (copyBtn) {
    copyBtn.addEventListener("click", function () {
      var targetUrl =
        (activePdf && activePdf.pdfObj && activePdf.pdfObj.view_url) ||
        siteConfig.drive_folder_url ||
        window.location.href;
      copyText(targetUrl)
        .then(function () {
          showToast("PDF link copied to clipboard.");
        })
        .catch(function () {
          showToast("Link ready: " + targetUrl);
        });
    });
  }

  /* ---------- Fullscreen PDF ---------- */
  var fsBtn = document.getElementById("viewer-fullscreen-btn");
  var wrap = document.querySelector(".viewer-frame-wrap");
  if (fsBtn && wrap) {
    fsBtn.addEventListener("click", function () {
      var el = wrap.requestFullscreen ? wrap : iframe;
      if (document.fullscreenElement) {
        if (document.exitFullscreen) document.exitFullscreen().catch(function () {});
      } else if (el && el.requestFullscreen) {
        el.requestFullscreen().catch(function () {});
      }
    });
  }

  /* ---------- Boot data pipeline: config.json -> GAS feed -> editions.json ---------- */
  function initPortal() {
    if (!window.fetch) return;
    fetch("./config.json", { cache: "no-store" })
      .then(function (res) {
        return res.ok ? res.json() : {};
      })
      .catch(function () {
        return {};
      })
      .then(function (cfg) {
        siteConfig = Object.assign(siteConfig, cfg || {});

        var driveCta = document.getElementById("drive-folder-cta");
        var folderUrl =
          siteConfig.drive_folder_url ||
          (siteConfig.drive_folder_id
            ? "https://drive.google.com/drive/folders/" +
              encodeURIComponent(siteConfig.drive_folder_id)
            : "");
        if (folderUrl && driveCta) {
          driveCta.href = folderUrl;
          driveCta.target = "_blank";
          driveCta.rel = "noopener";
        }

        var gasPromise = siteConfig.gas_feed_url
          ? fetch(siteConfig.gas_feed_url, { redirect: "follow" })
              .then(function (res) {
                return res.ok ? res.json() : null;
              })
              .catch(function () {
                return null;
              })
          : Promise.resolve(null);

        return gasPromise
          .then(function (liveJson) {
            var loadedFromGas = false;
            if (liveJson && liveJson.ok && Array.isArray(liveJson.editions)) {
              manifestData = liveJson;
              loadedFromGas = true;
              if (feedStatusSub) {
                feedStatusSub.textContent =
                  "Auto-synced live from Google Drive (" +
                  (liveJson.total_pdfs || liveJson.editions.length) +
                  " PDFs detected)";
              }
            }
            if (loadedFromGas) return null;
            return fetch("./editions.json", { cache: "no-store" })
              .then(function (res) {
                return res.ok ? res.json() : { editions: [] };
              })
              .catch(function () {
                return { editions: [] };
              });
          })
          .then(function (fallback) {
            if (fallback) manifestData = fallback;
            renderEditions();
          });
      })
      .catch(function () {
        renderEditions();
      });
  }
  initPortal();

  /* ---------- PWA install prompt + service worker ---------- */
  var deferredPrompt = null;
  var installBtn = document.getElementById("install-btn");
  window.addEventListener("beforeinstallprompt", function (event) {
    event.preventDefault();
    deferredPrompt = event;
    if (installBtn) installBtn.hidden = false;
  });
  if (installBtn) {
    installBtn.addEventListener("click", function () {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      deferredPrompt.userChoice
        .then(function () {
          deferredPrompt = null;
          installBtn.hidden = true;
        })
        .catch(function () {
          deferredPrompt = null;
          installBtn.hidden = true;
        });
    });
  }
  window.addEventListener("appinstalled", function () {
    if (installBtn) installBtn.hidden = true;
  });
  if (
    "serviceWorker" in navigator &&
    (location.protocol === "https:" ||
      location.hostname === "localhost" ||
      location.hostname === "127.0.0.1")
  ) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("./sw.js").catch(function () {});
    });
  }
})();
