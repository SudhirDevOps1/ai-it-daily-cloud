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

  function hasStoredTheme() {
    try {
      return Boolean(
        localStorage.getItem(THEME_KEY) || localStorage.getItem(LEGACY_THEME_KEY)
      );
    } catch (err) {
      return true;
    }
  }

  var themeMedia = window.matchMedia
    ? window.matchMedia("(prefers-color-scheme: light)")
    : null;
  if (themeMedia) {
    var onSchemeChange = function (event) {
      if (hasStoredTheme()) return;
      applyTheme(event.matches ? "light" : "dark", false);
    };
    if (themeMedia.addEventListener) themeMedia.addEventListener("change", onSchemeChange);
    else if (themeMedia.addListener) themeMedia.addListener(onSchemeChange);
  }

  document.addEventListener("keydown", function (event) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key !== "t" && event.key !== "T") return;
    var target = event.target;
    var tag = target && target.tagName ? target.tagName.toLowerCase() : "";
    if (tag === "input" || tag === "textarea" || tag === "select") return;
    if (
      target &&
      (target.isContentEditable ||
        (target.closest &&
          target.closest("[contenteditable]:not([contenteditable='false'])")))
    ) {
      return;
    }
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

  function setNav(open, returnFocus) {
    if (!navToggle || !navLinks) return;
    navToggle.setAttribute("aria-expanded", open ? "true" : "false");
    navToggle.setAttribute(
      "aria-label",
      open ? "Close navigation menu" : "Open navigation menu"
    );
    navLinks.classList.toggle("is-open", open);
    if (!open && returnFocus) navToggle.focus();
  }

  if (navToggle && navLinks) {
    navToggle.addEventListener("click", function () {
      setNav(navToggle.getAttribute("aria-expanded") !== "true");
    });

    navLinks.addEventListener("click", function (event) {
      if (event.target && event.target.closest("a")) setNav(false);
    });

    document.addEventListener("keydown", function (event) {
      if (!navLinks.classList.contains("is-open")) return;
      if (event.key === "Escape") {
        setNav(false, true);
        return;
      }
      if (event.key !== "Tab") return;
      var focusable = [navToggle].concat(
        Array.prototype.slice.call(navLinks.querySelectorAll("a[href]"))
      );
      var first = focusable[0];
      var last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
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
    if (label && !label.hasAttribute("data-copy-original")) {
      label.setAttribute("data-copy-original", label.textContent || "Copy");
    }
    function resetCopyLabel() {
      btn.classList.remove("copied");
      if (label) label.textContent = label.getAttribute("data-copy-original") || "Copy";
    }
    window.clearTimeout(btn.__copyTimer);
    resetCopyLabel();

    copyText(text)
      .then(function () {
        btn.classList.add("copied");
        if (label) label.textContent = "Copied";
        btn.__copyTimer = window.setTimeout(resetCopyLabel, 1800);
      })
      .catch(function () {
        if (label) label.textContent = "Press Ctrl+C";
        btn.__copyTimer = window.setTimeout(resetCopyLabel, 1800);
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
  var WEBSITE_URL = "https://sudhirdevops1.github.io/ai-it-daily-cloud/";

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
          "",
          "📄 PDF: " + legacyUrl,
          "",
          "🌐 Website: " + WEBSITE_URL,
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

    var pdfLines = [];
    if (hindi) pdfLines.push("🇮🇳 Hindi PDF: " + hindi);
    if (english) pdfLines.push("🇬🇧 English PDF: " + english);
    if (pdfLines.length) {
      lines.push("");
      lines.push.apply(lines, pdfLines);
    }

    lines.push("");
    lines.push("🌐 Website: " + WEBSITE_URL);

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
  var clockTimer = null;
  function startClock() {
    if (clockTimer !== null) return;
    clockTimer = window.setInterval(updateISTClock, 1000);
  }
  function stopClock() {
    if (clockTimer === null) return;
    window.clearInterval(clockTimer);
    clockTimer = null;
  }
  startClock();
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      stopClock();
    } else {
      updateISTClock();
      startClock();
    }
  });

  /* ---------- Portal state & elements ---------- */
  var siteConfig = { drive_folder_id: "", drive_folder_url: "", gas_feed_url: "", configured: false };
  var manifestData = { editions: [] };
  var liveFeedError = "";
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

  var GUIDE_URL =
    "https://github.com/SudhirDevOps1/ai-it-daily-cloud/blob/main/docs/SECRETS_AND_ENV_SETUP.md";

  function setLinkState(link, href, enabled) {
    if (!link) return;
    if (enabled && href) {
      link.href = href;
      link.removeAttribute("aria-disabled");
      link.removeAttribute("tabindex");
      link.removeAttribute("role");
    } else {
      link.href = "#";
      link.setAttribute("aria-disabled", "true");
      link.setAttribute("tabindex", "-1");
    }
  }

  function setViewerTabs(mode) {
    if (tabPdf) {
      var pdfActive = mode === "pdf";
      tabPdf.classList.toggle("active", pdfActive);
      tabPdf.setAttribute("aria-pressed", pdfActive ? "true" : "false");
    }
    if (tabFolder) {
      var folderActive = mode === "folder";
      tabFolder.classList.toggle("active", folderActive);
      tabFolder.setAttribute("aria-pressed", folderActive ? "true" : "false");
    }
  }

  function showEmptyState(show) {
    if (emptyEl) emptyEl.classList.toggle("show", show);
    if (iframe) iframe.style.visibility = show ? "hidden" : "visible";
  }

  function setGuideButtons() {
    setLinkState(openBtn, GUIDE_URL, true);
    setLinkState(dlBtn, GUIDE_URL, true);
  }

  function showDefaultPdfState() {
    setViewerTabs("pdf");
    if (viewerTitle) viewerTitle.textContent = "Live Newspaper Preview";
    if (iframe) iframe.removeAttribute("src");
    showEmptyState(true);
    setGuideButtons();
  }

  function folderUrlValue() {
    return (
      siteConfig.drive_folder_url ||
      (siteConfig.drive_folder_id
        ? "https://drive.google.com/drive/folders/" +
          encodeURIComponent(siteConfig.drive_folder_id)
        : "")
    );
  }

  function setViewerPdf(pdfObj, titleLabel) {
    if (!pdfObj) return;
    var previewUrl = pdfObj.preview_url || pdfObj.view_url || "";
    var driveUrl = pdfObj.view_url || previewUrl;
    var downloadUrl = pdfObj.download_url || driveUrl;
    if (!previewUrl) return;
    activePdf = { pdfObj: pdfObj, titleLabel: titleLabel };
    setViewerTabs("pdf");
    showEmptyState(false);
    if (viewerTitle) viewerTitle.textContent = titleLabel;
    if (iframe) iframe.src = previewUrl;
    setLinkState(openBtn, driveUrl, Boolean(driveUrl));
    setLinkState(dlBtn, downloadUrl, Boolean(downloadUrl));
  }

  function setViewerFolder() {
    var folderId = siteConfig.drive_folder_id || "";
    var folderUrl = folderUrlValue();
    setViewerTabs("folder");
    if (!folderId) {
      if (viewerTitle) viewerTitle.textContent = "Live Google Drive Folder (Env Not Set)";
      if (iframe) iframe.removeAttribute("src");
      showEmptyState(true);
      setGuideButtons();
      return;
    }
    showEmptyState(false);
    if (viewerTitle) viewerTitle.textContent = "Live Google Drive Folder Archive";
    if (iframe) {
      iframe.src =
        "https://drive.google.com/embeddedfolderview?id=" + encodeURIComponent(folderId) + "#list";
    }
    setLinkState(openBtn, folderUrl, Boolean(folderUrl));
    setLinkState(dlBtn, folderUrl, Boolean(folderUrl));
  }

  if (tabPdf) {
    tabPdf.addEventListener("click", function () {
      if (activePdf) setViewerPdf(activePdf.pdfObj, activePdf.titleLabel);
      else showDefaultPdfState();
    });
  }
  if (tabFolder) tabFolder.addEventListener("click", setViewerFolder);

  [openBtn, dlBtn].forEach(function (link) {
    if (!link) return;
    link.addEventListener("click", function (event) {
      if (link.getAttribute("aria-disabled") === "true") event.preventDefault();
    });
  });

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
      if (filtered.length === 0 && liveFeedError && !q) {
        countEl.textContent = "Feed error";
      } else {
        countEl.textContent = filtered.length + " Edition" + (filtered.length === 1 ? "" : "s");
      }
    }
    listEl.innerHTML = "";

    var hasDrive = Boolean(siteConfig.drive_folder_id);
    var hasGas = Boolean(siteConfig.gas_feed_url);
    if (filtered.length === 0) {
      var emptyMessage;
      if (q) {
        emptyMessage = '<p role="status">No PDFs matched your search query.</p>';
      } else if (liveFeedError) {
        emptyMessage =
          '<p role="status">Live Google Drive feed returned an error: <code>' +
          escapeHtml(liveFeedError.slice(0, 180)) +
          "</code>. Check the Apps Script Script Property <code>DRIVE_FOLDER_ID</code> (or <code>GDRIVE_FOLDER_ID</code>) and redeploy the web app, then reload this page.</p>";
      } else if (hasDrive || hasGas) {
        emptyMessage =
          '<p role="status">Live Google Drive archive is connected. Any newly uploaded PDF will automatically appear here.</p>';
      } else {
        emptyMessage =
          '<p role="status">Zero credentials are stored in git. Set <code>GAS_FEED_URL</code> or <code>DRIVE_FOLDER_ID</code> in GitHub Environment <strong>github-pages</strong> to connect your live PDF archive.</p>';
      }
      listEl.innerHTML = emptyMessage;
      if (!activePdf) {
        if (hasDrive) setViewerFolder();
        else showDefaultPdfState();
      }
      return;
    }

    var activeIndex = -1;
    var firstPdfIndex = -1;
    filtered.forEach(function (ed, idx) {
      var pdfs = ed && ed.pdfs && typeof ed.pdfs === "object" ? ed.pdfs : {};
      var pdfKeys = Object.keys(pdfs);
      if (activeIndex === -1 && activePdf && activePdf.pdfObj) {
        for (var i = 0; i < pdfKeys.length; i++) {
          if (pdfs[pdfKeys[i]] === activePdf.pdfObj) {
            activeIndex = idx;
            break;
          }
        }
      }
      if (!activePdf && firstPdfIndex === -1 && pdfKeys.length > 0) firstPdfIndex = idx;
    });

    filtered.forEach(function (ed, idx) {
      var card = document.createElement("div");
      card.className = "ed-item" + (idx === activeIndex || idx === firstPdfIndex ? " active-ed" : "");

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
        link.rel = "noopener noreferrer";
        link.innerHTML = ICON_EXT + " Drive";
        link.setAttribute(
          "aria-label",
          "Open " + (pdf.label || tag) + " in Google Drive"
        );
        if (actionsEl) actionsEl.appendChild(link);
      });

      listEl.appendChild(card);

      if (idx === firstPdfIndex && !activePdf && pdfEntries.length > 0) {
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

  var filterButtons = Array.prototype.slice.call(
    document.querySelectorAll(".filter-bar .pill-btn")
  );
  filterButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      filterButtons.forEach(function (b) {
        var isActive = b === btn;
        b.classList.toggle("active", isActive);
        b.setAttribute("aria-pressed", isActive ? "true" : "false");
      });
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
  var copyBtnLabel = copyBtn ? copyBtn.querySelector("[data-viewer-copy-label]") : null;
  var copyBtnOriginal = copyBtnLabel ? copyBtnLabel.textContent : "Copy Link";
  var copyBtnTimer = null;
  function flashViewerCopyLabel(text) {
    if (!copyBtnLabel) return;
    copyBtnLabel.textContent = text;
    window.clearTimeout(copyBtnTimer);
    copyBtnTimer = window.setTimeout(function () {
      copyBtnLabel.textContent = copyBtnOriginal;
    }, 1800);
  }
  if (copyBtn) {
    copyBtn.addEventListener("click", function () {
      var folderActive = tabFolder && tabFolder.classList.contains("active");
      var targetUrl =
        (folderActive && folderUrlValue()) ||
        (activePdf && activePdf.pdfObj && activePdf.pdfObj.view_url) ||
        siteConfig.drive_folder_url ||
        window.location.href;
      copyText(targetUrl)
        .then(function () {
          flashViewerCopyLabel("Copied");
          showToast("Link copied to clipboard.");
        })
        .catch(function () {
          flashViewerCopyLabel("Press Ctrl+C");
          showToast("Link ready: " + targetUrl);
        });
    });
  }

  /* ---------- Fullscreen PDF ---------- */
  var fsBtn = document.getElementById("viewer-fullscreen-btn");
  var fsLabel = fsBtn ? fsBtn.querySelector("[data-fs-label]") : null;
  var wrap = document.querySelector(".viewer-frame-wrap");
  function syncFullscreenState() {
    var active = Boolean(document.fullscreenElement);
    if (fsBtn) fsBtn.setAttribute("aria-pressed", active ? "true" : "false");
    if (fsLabel) fsLabel.textContent = active ? "Exit Fullscreen" : "Fullscreen";
  }
  if (fsBtn && wrap) {
    fsBtn.addEventListener("click", function () {
      if (document.fullscreenElement) {
        if (document.exitFullscreen) {
          var exitResult = document.exitFullscreen();
          if (exitResult && exitResult.catch) exitResult.catch(function () {});
        }
        return;
      }
      var el = wrap.requestFullscreen
        ? wrap
        : iframe && iframe.requestFullscreen
          ? iframe
          : null;
      if (!el) {
        showToast("Fullscreen is not available in this browser.");
        return;
      }
      var requestResult = el.requestFullscreen();
      if (requestResult && requestResult.catch) {
        requestResult.catch(function () {
          showToast("Fullscreen was blocked by the browser.");
        });
      }
    });
    document.addEventListener("fullscreenchange", syncFullscreenState);
    syncFullscreenState();
  }

  /* ---------- Boot data pipeline: config.json -> GAS feed -> editions.json ---------- */
  function fetchJsonWithTimeout(url, options, timeoutMs) {
    var opts = Object.assign({}, options || {});
    var controller = null;
    var timer = null;
    if (typeof AbortController === "function") {
      controller = new AbortController();
      opts.signal = controller.signal;
      timer = window.setTimeout(function () {
        controller.abort();
      }, timeoutMs || 8000);
    }
    return fetch(url, opts)
      .then(function (res) {
        if (!res.ok) return null;
        return res.json().catch(function () {
          return null;
        });
      })
      .catch(function () {
        return null;
      })
      .then(function (data) {
        if (timer !== null) window.clearTimeout(timer);
        return data;
      });
  }

  function sanitizeConfig(raw) {
    var cfg = raw && typeof raw === "object" ? raw : {};
    function str(value) {
      return typeof value === "string" ? value.trim() : "";
    }
    var folderId = str(cfg.drive_folder_id);
    var folderUrl = str(cfg.drive_folder_url);
    var gasUrl = str(cfg.gas_feed_url);
    if (folderUrl && !isHttpUrl(folderUrl)) folderUrl = "";
    if (gasUrl && !isHttpUrl(gasUrl)) gasUrl = "";
    return {
      drive_folder_id: folderId,
      drive_folder_url: folderUrl,
      gas_feed_url: gasUrl,
      configured: Boolean(folderId || folderUrl || gasUrl),
    };
  }

  function initPortal() {
    if (!window.fetch) {
      if (feedStatusSub) {
        feedStatusSub.textContent = "Live reader needs a browser with fetch support.";
      }
      manifestData = { editions: [] };
      renderEditions();
      showDefaultPdfState();
      return;
    }
    fetchJsonWithTimeout("./config.json", { cache: "no-store" }, 6000)
      .then(function (rawCfg) {
        siteConfig = Object.assign(siteConfig, sanitizeConfig(rawCfg));

        var driveCta = document.getElementById("drive-folder-cta");
        var folderUrl = folderUrlValue();
        if (folderUrl && driveCta) {
          driveCta.href = folderUrl;
          driveCta.target = "_blank";
          driveCta.rel = "noopener noreferrer";
        }

        liveFeedError = "";
        var gasPromise = siteConfig.gas_feed_url
          ? fetchJsonWithTimeout(
              siteConfig.gas_feed_url,
              { redirect: "follow", cache: "no-store" },
              12000
            )
          : Promise.resolve(null);

        return gasPromise
          .then(function (liveJson) {
            var loadedFromGas = false;
            if (liveJson && liveJson.ok && Array.isArray(liveJson.editions)) {
              manifestData = {
                editions: liveJson.editions.filter(function (ed) {
                  return ed && typeof ed === "object";
                }),
                total_pdfs: liveJson.total_pdfs,
              };
              loadedFromGas = true;
              liveFeedError = "";
              if (feedStatusSub) {
                var total = Number(liveJson.total_pdfs);
                if (!isFinite(total) || total < 0) total = manifestData.editions.length;
                feedStatusSub.textContent =
                  "Auto-synced live from Google Drive (" + total + " PDFs detected)";
              }
            } else if (siteConfig.gas_feed_url) {
              if (liveJson && typeof liveJson === "object") {
                var reason =
                  typeof liveJson.error === "string" && liveJson.error.trim()
                    ? liveJson.error.trim()
                    : "The feed responded without an editions list.";
                liveFeedError = reason;
              } else {
                liveFeedError = "The GAS web app did not respond with valid JSON.";
              }
              if (feedStatusSub) {
                feedStatusSub.textContent =
                  "Live Drive feed error: " + liveFeedError.slice(0, 140);
              }
            }
            if (loadedFromGas) return null;
            return fetchJsonWithTimeout("./editions.json", { cache: "no-store" }, 6000).then(
              function (fallback) {
                return fallback && typeof fallback === "object" ? fallback : { editions: [] };
              }
            );
          })
          .then(function (fallback) {
            if (fallback) {
              manifestData = {
                editions: Array.isArray(fallback.editions) ? fallback.editions : [],
              };
            }
            renderEditions();
          });
      })
      .catch(function () {
        if (feedStatusSub) {
          feedStatusSub.textContent =
            "Live archive is temporarily unavailable. Showing the empty state.";
        }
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
