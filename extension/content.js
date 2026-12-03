// Guyde Capture — Content Script
// Tracks user clicks during active recording sessions, computes exact viewport (x%, y%),
// extracts human-readable element labels, and notifies the background worker.

(() => {
  if (window.__GUYDE_CONTENT_SCRIPT_LOADED__) return;
  window.__GUYDE_CONTENT_SCRIPT_LOADED__ = true;

  let isRecording = false;
  let badgeEl = null;

  function extractElementLabel(el) {
    if (!el || !(el instanceof Element)) return "";
    const candidates = [
      el.getAttribute("aria-label"),
      el.getAttribute("title"),
      el.getAttribute("placeholder"),
      el.getAttribute("alt"),
      el.textContent,
    ];
    for (const raw of candidates) {
      if (raw && typeof raw === "string") {
        const cleaned = raw.replace(/\s+/g, " ").trim();
        if (cleaned.length > 0 && cleaned.length <= 90) {
          return cleaned;
        }
        if (cleaned.length > 90) {
          return `${cleaned.slice(0, 87)}...`;
        }
      }
    }
    return el.tagName.toLowerCase();
  }

  function showRecordingBadge(active) {
    if (!active) {
      if (badgeEl && badgeEl.parentNode) {
        badgeEl.parentNode.removeChild(badgeEl);
      }
      badgeEl = null;
      return;
    }
    if (badgeEl) return;

    badgeEl = document.createElement("div");
    badgeEl.id = "guyde-capture-indicator";
    badgeEl.setAttribute("data-guyde-ignore", "1");
    badgeEl.style.cssText = [
      "position:fixed",
      "bottom:16px",
      "right:16px",
      "z-index:2147483647",
      "display:inline-flex",
      "align-items:center",
      "gap:8px",
      "padding:8px 14px",
      "border-radius:999px",
      "background:rgba(12,12,16,0.92)",
      "border:1px solid rgba(255,90,54,0.65)",
      "color:#F5F5F7",
      "font:600 12px/1 system-ui,-apple-system,sans-serif",
      "box-shadow:0 12px 32px rgba(0,0,0,0.45)",
      "pointer-events:none",
    ].join(";");
    badgeEl.innerHTML =
      '<span style="width:8px;height:8px;border-radius:999px;background:#FF5A36;display:inline-block;"></span>Guyde Recording · Click to capture step';
    document.documentElement.appendChild(badgeEl);
  }

  function flashClickRing(clientX, clientY) {
    const ring = document.createElement("div");
    ring.setAttribute("data-guyde-ignore", "1");
    ring.style.cssText = [
      "position:fixed",
      `left:${clientX}px`,
      `top:${clientY}px`,
      "width:28px",
      "height:28px",
      "border-radius:999px",
      "border:3px solid #FF5A36",
      "background:rgba(255,90,54,0.22)",
      "transform:translate(-50%,-50%) scale(0.8)",
      "transition:transform 280ms ease-out, opacity 280ms ease-out",
      "pointer-events:none",
      "z-index:2147483646",
    ].join(";");
    document.documentElement.appendChild(ring);
    requestAnimationFrame(() => {
      ring.style.transform = "translate(-50%,-50%) scale(1.9)";
      ring.style.opacity = "0";
    });
    setTimeout(() => ring.remove(), 320);
  }

  // Sync initial recording status on page load
  chrome.runtime.sendMessage({ type: "GUYDE_GET_STATE" }, (res) => {
    if (res?.ok && res.state?.recording) {
      isRecording = true;
      showRecordingBadge(true);
    }
  });

  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === "GUYDE_RECORDING_STATUS") {
      isRecording = Boolean(message.recording);
      showRecordingBadge(isRecording);
    }
  });

  // Capture pointer clicks in capture phase before navigation/mutations alter the screen
  window.addEventListener(
    "mousedown",
    (event) => {
      if (!isRecording || event.button !== 0) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest('[data-guyde-ignore="1"]')) return;

      const vw = window.innerWidth || 1;
      const vh = window.innerHeight || 1;
      const hotspot_x = Math.round(Math.min(100, Math.max(0, (event.clientX / vw) * 100)) * 100) / 100;
      const hotspot_y = Math.round(Math.min(100, Math.max(0, (event.clientY / vh) * 100)) * 100) / 100;
      const interactiveEl =
        target?.closest("button, a, input, select, textarea, [role='button'], [role='tab']") ||
        target;
      const elementLabel = extractElementLabel(interactiveEl);

      // Hide badge momentarily so screenshot is pristine
      if (badgeEl) badgeEl.style.visibility = "hidden";

      chrome.runtime.sendMessage(
        {
          type: "GUYDE_CAPTURE_CLICK",
          hotspot_x,
          hotspot_y,
          elementLabel,
          pageUrl: window.location.href,
        },
        () => {
          if (badgeEl) badgeEl.style.visibility = "visible";
          flashClickRing(event.clientX, event.clientY);
        }
      );
    },
    true
  );
})();
