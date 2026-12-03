import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const origin =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    req.nextUrl.origin;

  const script = `(function () {
  if (window.__GUYDE_EMBED_LOADED__) return;
  window.__GUYDE_EMBED_LOADED__ = true;

  var DEFAULT_ORIGIN = ${JSON.stringify(origin)};

  function sanitizeSlug(raw) {
    if (!raw || typeof raw !== "string") return null;
    var s = raw.trim().toLowerCase();
    return /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/.test(s) ? s : null;
  }

  function createIframe(slug, baseOrigin, height) {
    var iframe = document.createElement("iframe");
    iframe.src = baseOrigin + "/embed/" + encodeURIComponent(slug);
    iframe.title = "Interactive product demo — Guyde";
    iframe.loading = "lazy";
    iframe.allow = "clipboard-write; fullscreen";
    iframe.style.width = "100%";
    iframe.style.height = (height || 620) + "px";
    iframe.style.border = "0";
    iframe.style.borderRadius = "14px";
    iframe.style.background = "#0A0A0C";
    iframe.style.boxShadow = "0 24px 60px -16px rgba(0,0,0,0.45)";
    iframe.setAttribute("data-guyde-iframe", slug);
    return iframe;
  }

  function mountElement(el) {
    if (el.getAttribute("data-guyde-mounted") === "1") return;
    var slug = sanitizeSlug(el.getAttribute("data-guyde-demo"));
    if (!slug) return;
    var baseOrigin = (el.getAttribute("data-guyde-origin") || DEFAULT_ORIGIN).replace(/\\/$/, "");
    var height = parseInt(el.getAttribute("data-guyde-height") || "620", 10);
    el.setAttribute("data-guyde-mounted", "1");
    el.innerHTML = "";
    el.appendChild(createIframe(slug, baseOrigin, isFinite(height) ? height : 620));
  }

  function mountAll() {
    var nodes = document.querySelectorAll("[data-guyde-demo]");
    for (var i = 0; i < nodes.length; i++) {
      mountElement(nodes[i]);
    }
  }

  window.addEventListener("message", function (event) {
    if (!event.data || event.data.type !== "guyde:resize") return;
    var slug = sanitizeSlug(event.data.slug);
    var height = Number(event.data.height);
    if (!slug || !isFinite(height) || height < 280 || height > 1600) return;
    var frames = document.querySelectorAll('iframe[data-guyde-iframe="' + slug + '"]');
    for (var i = 0; i < frames.length; i++) {
      frames[i].style.height = Math.round(height) + "px";
    }
  });

  window.Guyde = {
    mount: function (selectorOrEl, options) {
      var target = typeof selectorOrEl === "string" ? document.querySelector(selectorOrEl) : selectorOrEl;
      if (!target) return;
      var slug = sanitizeSlug(options && options.slug);
      if (!slug) return;
      target.setAttribute("data-guyde-demo", slug);
      if (options && options.height) target.setAttribute("data-guyde-height", String(options.height));
      if (options && options.origin) target.setAttribute("data-guyde-origin", String(options.origin));
      target.removeAttribute("data-guyde-mounted");
      mountElement(target);
    },
    openModal: function (slug, options) {
      var safeSlug = sanitizeSlug(slug);
      if (!safeSlug) return;
      var baseOrigin = ((options && options.origin) || DEFAULT_ORIGIN).replace(/\\/$/, "");
      var overlay = document.createElement("div");
      overlay.style.cssText = "position:fixed;inset:0;z-index:999999;background:rgba(6,6,8,0.82);backdrop-filter:blur(8px);display:flex;align-items:center;justify-content:center;padding:24px;";
      var box = document.createElement("div");
      box.style.cssText = "width:100%;max-width:1040px;position:relative;";
      var closeBtn = document.createElement("button");
      closeBtn.textContent = "×";
      closeBtn.setAttribute("aria-label", "Close demo");
      closeBtn.style.cssText = "position:absolute;top:-14px;right:-14px;width:36px;height:36px;border-radius:999px;border:1px solid rgba(255,255,255,0.2);background:#141418;color:#fff;font-size:20px;cursor:pointer;z-index:2;";
      closeBtn.onclick = function () { document.body.removeChild(overlay); };
      overlay.onclick = function (e) { if (e.target === overlay) document.body.removeChild(overlay); };
      box.appendChild(closeBtn);
      box.appendChild(createIframe(safeSlug, baseOrigin, 640));
      overlay.appendChild(box);
      document.body.appendChild(overlay);
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountAll);
  } else {
    mountAll();
  }
})();
`;

  return new NextResponse(script, {
    status: 200,
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=300",
    },
  });
}
