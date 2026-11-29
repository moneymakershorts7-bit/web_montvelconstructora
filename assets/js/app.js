/**
 * app.js — Empresa, menú, tema claro/oscuro (Montvel)
 */
var COMPANY = {
  name: "Montvel Constructora",
  city: "Quito",
  // ⚠️ REEMPLAZAR por el número real (Ecuador 593, sin 0 inicial)
  whatsapp: "593XXXXXXXXX",
  email: "contacto@montvelconstructora.com",
  years: "+10",
  projects: "6",
  clients: "2"
};

(function () {
  /* ——— Theme ——— */
  var THEME_KEY = "mv-theme";
  function getTheme() {
    var t = document.documentElement.getAttribute("data-theme");
    return t === "light" ? "light" : "dark";
  }
  function applyTheme(theme) {
    if (theme !== "light" && theme !== "dark") theme = "dark";
    document.documentElement.setAttribute("data-theme", theme);
    try { localStorage.setItem(THEME_KEY, theme); } catch (e) {}
    var meta = document.getElementById("theme-color-meta");
    if (meta) meta.setAttribute("content", theme === "light" ? "#F2F2F2" : "#333333");
    var btn = document.getElementById("theme-toggle");
    if (btn) {
      var next = theme === "dark" ? "claro" : "oscuro";
      btn.setAttribute("aria-label", "Cambiar a modo " + next);
      btn.setAttribute("title", "Modo " + (theme === "dark" ? "oscuro" : "claro") + " · clic para cambiar");
    }
  }
  function toggleTheme() {
    applyTheme(getTheme() === "dark" ? "light" : "dark");
  }
  if (!document.documentElement.getAttribute("data-theme")) {
    var saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch (e) {}
    if (!saved) {
      saved = window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
    }
    applyTheme(saved);
  } else {
    applyTheme(getTheme());
  }
  var themeBtn = document.getElementById("theme-toggle");
  if (themeBtn) themeBtn.addEventListener("click", toggleTheme);

  document.querySelectorAll("[data-c]").forEach(function (el) {
    var prop = el.getAttribute("data-c");
    if (COMPANY[prop] !== undefined) el.textContent = COMPANY[prop];
  });

  document.querySelectorAll("[data-wa]").forEach(function (a) {
    var msg = a.getAttribute("data-wa") || "Hola, quiero cotizar un proyecto con Montvel.";
    a.href = "https://wa.me/" + COMPANY.whatsapp + "?text=" + encodeURIComponent(msg);
    if (!a.getAttribute("aria-label")) {
      a.setAttribute("aria-label", (a.textContent || "WhatsApp").trim() + " (se abre en una ventana nueva)");
    }
  });

  document.querySelectorAll("[data-wa-number]").forEach(function (el) {
    el.textContent = COMPANY.whatsapp.indexOf("X") >= 0 ? "WhatsApp" : ("+" + COMPANY.whatsapp);
  });

  document.querySelectorAll("[data-mail]").forEach(function (a) {
    var subject = a.getAttribute("data-mail") || "Cotización";
    a.href = "mailto:" + COMPANY.email + "?subject=" + encodeURIComponent(subject);
  });

  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  var burger = document.querySelector(".burger");
  var menu = document.getElementById("menu");
  if (burger && menu) {
    function closeMenu() {
      menu.classList.remove("open");
      burger.setAttribute("aria-expanded", "false");
      burger.setAttribute("aria-label", "Abrir menú de navegación");
    }
    function openMenu() {
      menu.classList.add("open");
      burger.setAttribute("aria-expanded", "true");
      burger.setAttribute("aria-label", "Cerrar menú de navegación");
    }
    burger.addEventListener("click", function () {
      if (menu.classList.contains("open")) closeMenu();
      else openMenu();
    });
    menu.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", closeMenu);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeMenu();
    });
  }
})();
