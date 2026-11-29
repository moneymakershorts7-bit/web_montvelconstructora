/**
 * app.js — Datos de empresa + menú accesible (Montvel)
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
