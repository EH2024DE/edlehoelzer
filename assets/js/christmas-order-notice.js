(function () {
  "use strict";
  var customEnd = Date.parse("2026-12-13T00:00:00+01:00");
  var orderEnd = Date.parse("2026-12-19T00:00:00+01:00");
  var key = "edle-christmas-notice-2026";
  var delay = 6000;
  var english = document.documentElement.lang === "en";
  var notice, timer;
  var readyAt = Date.now() + delay;
  var dismissed = false;
  try { dismissed = sessionStorage.getItem(key) === "dismissed"; } catch (_) {}
  if (dismissed || Date.now() >= orderEnd) return;

  function dismiss() {
    dismissed = true;
    clearTimeout(timer);
    if (notice) notice.remove();
    try { sessionStorage.setItem(key, "dismissed"); } catch (_) {}
  }

  function render() {
    clearTimeout(timer);
    if (dismissed) return;
    var now = Date.now();
    if (now >= orderEnd) {
      if (notice) notice.remove();
      return;
    }
    if (now < readyAt) {
      timer = setTimeout(render, readyAt - now);
      return;
    }
    if (!notice) {
      notice = document.createElement("aside");
      notice.className = "christmasNotice";
      notice.setAttribute("aria-labelledby", "christmas-notice-title");
      notice.innerHTML = english
        ? '<h2 id="christmas-notice-title">Give something made to last.</h2><button class="christmasNotice__close" type="button" aria-label="Dismiss Christmas notice">×</button><p class="christmasNotice__custom">We’re taking custom board enquiries through <strong>12 December</strong>.</p><p>Order an in-stock board by <strong>18 December</strong> and we’ll dispatch it before Christmas.</p><div class="christmasNotice__actions"><a class="btn btn--emphasis" href="/en/products.html#products-grid">Explore available boards</a><a class="christmasNotice__custom christmasNotice__customLink" href="/en/custom-cutting-board/">Enquire about a custom board</a></div>'
        : '<h2 id="christmas-notice-title">Schenk etwas, das bleibt.</h2><button class="christmasNotice__close" type="button" aria-label="Weihnachtshinweis schließen">×</button><p class="christmasNotice__custom">Dein Brett nach Maß kannst du noch bis <strong>12. Dezember</strong> anfragen.</p><p>Bestell ein verfügbares Brett bis <strong>18. Dezember</strong>, dann verschicken wir es noch vor Weihnachten.</p><div class="christmasNotice__actions"><a class="btn btn--emphasis" href="/produkte.html#produkte-grid">Verfügbare Bretter ansehen</a><a class="christmasNotice__custom christmasNotice__customLink" href="/schneidebrett-nach-mass/">Brett nach Maß anfragen</a></div>';
      notice.querySelector("button").addEventListener("click", dismiss);
      document.body.appendChild(notice);
    }
    notice.querySelectorAll(".christmasNotice__custom").forEach(function (item) { item.hidden = now >= customEnd; });
    timer = setTimeout(render, Math.min((now < customEnd ? customEnd : orderEnd) - now, 2147483647));
  }

  document.addEventListener("visibilitychange", function () { if (!document.hidden) render(); });
  render();
})();
