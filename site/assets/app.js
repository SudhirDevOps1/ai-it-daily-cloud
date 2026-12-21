/* AI & IT DAILY — landing site behaviour (vanilla JS, zero dependencies) */
(function () {
  "use strict";

  var root = document.documentElement;

  /* ---------- Theme toggle (persisted; inline head script sets initial value) ---------- */
  var themeToggle = document.querySelector("[data-theme-toggle]");

  function applyTheme(theme) {
    if (theme === "light" || theme === "dark") {
      root.setAttribute("data-theme", theme);
    }
  }

  function currentTheme() {
    var attr = root.getAttribute("data-theme");
    if (attr === "light" || attr === "dark") return attr;
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches
      ? "light"
      : "dark";
  }

  function syncThemeToggleLabel() {
    if (!themeToggle) return;
    themeToggle.setAttribute(
      "aria-label",
      currentTheme() === "dark" ? "Switch to light theme" : "Switch to dark theme"
    );
  }

  if (!root.getAttribute("data-theme")) {
    applyTheme(currentTheme());
  }
  syncThemeToggleLabel();

  if (themeToggle) {
    themeToggle.addEventListener("click", function () {
      var next = currentTheme() === "dark" ? "light" : "dark";
      applyTheme(next);
      try {
        localStorage.setItem("aiit-theme", next);
      } catch (err) {
        /* storage blocked — theme still switches for this session */
      }
      syncThemeToggleLabel();
    });
  }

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

  /* ---------- Copy-to-clipboard buttons ---------- */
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

  /* ---------- Interactive playground (mirrors Code.gs / Python formatter) ---------- */
  var playgroundForm = document.getElementById("playground-form");
  var pgEdition = document.getElementById("pg-edition");
  var pgDate = document.getElementById("pg-date");
  var pgMode = document.getElementById("pg-mode");
  var pgHindi = document.getElementById("pg-hindi");
  var pgEnglish = document.getElementById("pg-english");
  var pgWarning = document.getElementById("pg-warning");
  var pgOutput = document.getElementById("playground-output");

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

  function buildPlaygroundMessage() {
    if (!pgOutput) return;
    var edition = pgEdition ? pgEdition.value : "Morning";
    var mode = pgMode ? pgMode.value : "full";
    var dateInfo = parseIsoDate(pgDate ? pgDate.value : "");
    var hindi = (pgHindi ? pgHindi.value : "").trim();
    var english = (pgEnglish ? pgEnglish.value : "").trim();
    var warnings = [];

    if (!dateInfo) {
      warnings.push("Enter a valid calendar date (YYYY-MM-DD).");
    }
    if (hindi && !isHttpUrl(hindi)) warnings.push("The Hindi PDF link is not a valid http(s) URL.");
    if (english && !isHttpUrl(english)) warnings.push("The English PDF link is not a valid http(s) URL.");

    if (mode === "legacy") {
      var legacyUrl = hindi || english;
      if (!legacyUrl) warnings.push("Add one PDF link to preview the legacy message.");
      if (pgWarning) pgWarning.textContent = warnings.join(" ");
      if (!dateInfo || !legacyUrl || warnings.length) {
        pgOutput.textContent = "— fix the highlighted fields to preview the message —";
        return;
      }
      pgOutput.textContent = [
        "📰 AI & IT DAILY",
        edition + " Edition | " + dateInfo.display + " | " + (edition === "Morning" ? "09:00 AM IST" : "09:00 PM IST"),
        edition === "Morning"
          ? "Today's technology newspaper is ready!"
          : "Today's evening technology intelligence report is ready!",
        edition === "Morning"
          ? "🌍 Global Tech | 🤖 AI | 🇮🇳 India | 📍 Bihar | 💻 Developer News | 🎯 Jobs"
          : "Fresh research, AI developments, Bihar updates, verified opportunities & developer news.",
        "📄 PDF: " + legacyUrl,
      ].join("\n");
      return;
    }

    if (!hindi && !english) warnings.push("Add at least one PDF link to preview the message.");
    if (pgWarning) pgWarning.textContent = warnings.join(" ");
    if (!dateInfo || warnings.length) {
      pgOutput.textContent = "— fix the highlighted fields to preview the message —";
      return;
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
    pgOutput.textContent = lines.join("\n");
  }

  if (playgroundForm) {
    playgroundForm.addEventListener("input", buildPlaygroundMessage);
    playgroundForm.addEventListener("change", buildPlaygroundMessage);
    buildPlaygroundMessage();
  }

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
            var progress = Math.min(1, (now - start) / duration);
            var eased = 1 - Math.pow(1 - progress, 3);
            el.textContent = String(Math.round(target * eased)) + suffix;
            if (progress < 1) window.requestAnimationFrame(tick);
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
})();
