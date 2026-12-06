(function () {
  "use strict";
  var customEnd = Date.parse("2026-12-13T00:00:00+01:00");
  var orderEnd = Date.parse("2026-12-19T00:00:00+01:00");
  var key = "edle-christmas-notice-2026";
  var delay = 6000;
  var english = document.documentElement.lang === "en";
  var notice, timer, observer, seenPhase;
  var readyAt = Date.now() + delay;
  var dismissed = false;
  try { dismissed = sessionStorage.getItem(key) === "dismissed"; } catch (_) {}
  if (dismissed || Date.now() >= orderEnd) return;

  function phase() {
    return Date.now() < customEnd ? "custom_and_stock" : "stock_only";
  }

  function track(event, label) {
    if (!window.EdleConsent?.get().analytics || !window.EdleAnalytics?.track) return false;
    window.EdleAnalytics.track(event, {source: "christmas_notice", label: label, language: english ? "en" : "de"});
    return true;
  }

  function recordView() {
    if (!notice || document.hidden || !notice.getClientRects().length || Date.now() >= orderEnd) return;
    var label = phase();
    if (seenPhase !== label && track("christmas_notice_view", label)) seenPhase = label;
  }

  function removeNotice() {
    if (observer) observer.disconnect();
    if (notice) notice.remove();
  }

  function dismiss() {
    recordView();
    track("christmas_notice_close", phase());
    dismissed = true;
    clearTimeout(timer);
    removeNotice();
    try { sessionStorage.setItem(key, "dismissed"); } catch (_) {}
  }

  function render() {
    clearTimeout(timer);
    if (dismissed) return;
    var now = Date.now();
    if (now >= orderEnd) {
      removeNotice();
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
        ? '<h2 id="christmas-notice-title">Give something made to last.</h2><button class="christmasNotice__close" type="button" aria-label="Dismiss Christmas notice">×</button><p class="christmasNotice__custom">Enquire about a custom board by <strong>12 December</strong>. If we confirm your order, your board will arrive before Christmas.</p><p>Order an in-stock board in its standard version by <strong>18 December</strong> and we’ll dispatch it before Christmas.</p><div class="christmasNotice__actions"><a class="btn btn--emphasis" href="/en/products.html?stock=christmas#products-grid">Explore available boards</a><a class="christmasNotice__custom christmasNotice__customLink" href="/en/custom-cutting-board/">Enquire about a custom board</a></div>'
        : '<h2 id="christmas-notice-title">Schenk etwas, das bleibt.</h2><button class="christmasNotice__close" type="button" aria-label="Weihnachtshinweis schließen">×</button><p class="christmasNotice__custom">Frag dein Brett nach Maß bis <strong>12. Dezember</strong> an. Wenn wir deinen Auftrag verbindlich bestätigen, kommt dein Brett noch vor Weihnachten an.</p><p>Bestell ein verfügbares Brett in der Standardausführung bis <strong>18. Dezember</strong>, dann verschicken wir es noch vor Weihnachten.</p><div class="christmasNotice__actions"><a class="btn btn--emphasis" href="/produkte.html?stock=christmas#produkte-grid">Verfügbare Bretter ansehen</a><a class="christmasNotice__custom christmasNotice__customLink" href="/schneidebrett-nach-mass/">Brett nach Maß anfragen</a></div>';
      notice.querySelector("button").addEventListener("click", dismiss);
      notice.querySelectorAll(".christmasNotice__actions a").forEach(function (link) {
        var event = link.classList.contains("christmasNotice__customLink")
          ? "christmas_notice_custom_click" : "christmas_notice_boards_click";
        function trackClick() {
          recordView();
          track(event, phase());
        }
        link.addEventListener("click", trackClick);
        link.addEventListener("auxclick", function (event) { if (event.button === 1) trackClick(); });
      });
      document.body.appendChild(notice);
      if ("IntersectionObserver" in window) {
        observer = new IntersectionObserver(function (entries) { if (entries[0].isIntersecting) recordView(); });
        observer.observe(notice);
      }
    }
    notice.querySelectorAll(".christmasNotice__custom").forEach(function (item) { item.hidden = now >= customEnd; });
    recordView();
    timer = setTimeout(render, Math.min((now < customEnd ? customEnd : orderEnd) - now, 2147483647));
  }

  document.addEventListener("visibilitychange", function () { if (!document.hidden) render(); });
  render();
})();
