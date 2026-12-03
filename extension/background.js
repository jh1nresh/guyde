// Guyde Capture — Manifest V3 Background Service Worker
// Captures visible tab screenshots paired with exact (x%, y%) click telemetry
// and uploads the recorded walkthrough directly to /api/demos/import-capture.

const STATE_KEY = "guyde_capture_state";

const DEFAULT_STATE = {
  recording: false,
  tabId: null,
  serverUrl: "http://localhost:3103",
  apiToken: "",
  demoTitle: "Captured Product Tour",
  steps: [],
};

async function getState() {
  const result = await chrome.storage.local.get(STATE_KEY);
  return { ...DEFAULT_STATE, ...(result[STATE_KEY] || {}) };
}

async function saveState(patch) {
  const next = { ...(await getState()), ...patch };
  await chrome.storage.local.set({ [STATE_KEY]: next });
  updateBadge(next);
  return next;
}

function updateBadge(state) {
  if (state.recording) {
    chrome.action.setBadgeText({ text: state.steps.length > 0 ? String(state.steps.length) : "REC" });
    chrome.action.setBadgeBackgroundColor({ color: "#FF5A36" });
  } else if (state.steps.length > 0) {
    chrome.action.setBadgeText({ text: String(state.steps.length) });
    chrome.action.setBadgeBackgroundColor({ color: "#27272A" });
  } else {
    chrome.action.setBadgeText({ text: "" });
  }
}

async function notifyTab(tabId, message) {
  if (!tabId) return;
  try {
    await chrome.tabs.sendMessage(tabId, message);
  } catch {
    // Tab may have navigated or not yet injected content script
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    if (message.type === "GUYDE_GET_STATE") {
      const state = await getState();
      sendResponse({ ok: true, state });
      return;
    }

    if (message.type === "GUYDE_SAVE_CONFIG") {
      const state = await saveState({
        serverUrl: (message.serverUrl || "http://localhost:3103").trim().replace(/\/$/, ""),
        apiToken: (message.apiToken || "").trim(),
        demoTitle: (message.demoTitle || "Captured Product Tour").trim(),
      });
      sendResponse({ ok: true, state });
      return;
    }

    if (message.type === "GUYDE_START_RECORDING") {
      const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!activeTab?.id) {
        sendResponse({ ok: false, error: "No active browser tab found." });
        return;
      }

      const state = await saveState({
        recording: true,
        tabId: activeTab.id,
        serverUrl: (message.serverUrl || "http://localhost:3103").trim().replace(/\/$/, ""),
        apiToken: (message.apiToken || "").trim(),
        demoTitle: (message.demoTitle || activeTab.title || "Captured Product Tour").trim(),
      });

      await notifyTab(activeTab.id, { type: "GUYDE_RECORDING_STATUS", recording: true });
      sendResponse({ ok: true, state });
      return;
    }

    if (message.type === "GUYDE_STOP_RECORDING") {
      const prev = await getState();
      const state = await saveState({ recording: false });
      await notifyTab(prev.tabId, { type: "GUYDE_RECORDING_STATUS", recording: false });
      sendResponse({ ok: true, state });
      return;
    }

    if (message.type === "GUYDE_CLEAR_STEPS") {
      const state = await saveState({ steps: [] });
      sendResponse({ ok: true, state });
      return;
    }

    if (message.type === "GUYDE_REMOVE_LAST_STEP") {
      const prev = await getState();
      const state = await saveState({ steps: prev.steps.slice(0, -1) });
      sendResponse({ ok: true, state });
      return;
    }

    if (message.type === "GUYDE_CAPTURE_CLICK") {
      const state = await getState();
      if (!state.recording) {
        sendResponse({ ok: false, ignored: true });
        return;
      }

      const windowId = sender.tab?.windowId ?? null;
      let screenshotDataUrl;
      try {
        screenshotDataUrl = await chrome.tabs.captureVisibleTab(windowId, { format: "png" });
      } catch (err) {
        sendResponse({ ok: false, error: String(err) });
        return;
      }

      const clamp = (v) => Math.round(Math.min(100, Math.max(0, Number(v) || 50)) * 100) / 100;
      const step = {
        hotspot_x: clamp(message.hotspot_x),
        hotspot_y: clamp(message.hotspot_y),
        elementLabel: (message.elementLabel || "").slice(0, 100),
        pageUrl: (message.pageUrl || sender.tab?.url || "").slice(0, 400),
        title: message.elementLabel
          ? `Click "${String(message.elementLabel).slice(0, 80)}"`
          : `Step ${state.steps.length + 1}`,
        description: message.pageUrl
          ? `Captured on ${new URL(message.pageUrl).pathname || "/"}`
          : "Click the highlighted hotspot to continue.",
        zoom: 1.35,
        tooltip_placement: "auto",
        screenshotDataUrl,
        capturedAt: new Date().toISOString(),
      };

      const nextSteps = [...state.steps, step].slice(0, 50);
      await saveState({ steps: nextSteps });
      sendResponse({ ok: true, count: nextSteps.length });
      return;
    }

    if (message.type === "GUYDE_UPLOAD_CAPTURE") {
      const state = await getState();
      const serverUrl = (message.serverUrl || state.serverUrl || "http://localhost:3103")
        .trim()
        .replace(/\/$/, "");
      const apiToken = (message.apiToken || state.apiToken || "").trim();
      const title = (message.demoTitle || state.demoTitle || "Captured Walkthrough").trim();

      if (!apiToken) {
        sendResponse({ ok: false, error: "API Token is required. Mint one in Guyde Studio → Embed." });
        return;
      }
      if (!state.steps.length) {
        sendResponse({ ok: false, error: "Record at least one step before uploading." });
        return;
      }

      try {
        const res = await fetch(`${serverUrl}/api/demos/import-capture`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiToken}`,
          },
          body: JSON.stringify({
            title,
            description: `Captured ${state.steps.length} interactive steps with the Guyde Chrome Extension.`,
            steps: state.steps,
          }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          sendResponse({
            ok: false,
            error: data.error || `Server responded with HTTP ${res.status}`,
          });
          return;
        }

        const studioFullUrl = `${serverUrl}${data.studioUrl || `/studio/${data.demo?.id || ""}`}`;
        await saveState({ recording: false, steps: [] });
        await chrome.tabs.create({ url: studioFullUrl });
        sendResponse({ ok: true, demo: data.demo, studioUrl: studioFullUrl });
      } catch (err) {
        sendResponse({
          ok: false,
          error: `Upload failed: ${err instanceof Error ? err.message : String(err)}`,
        });
      }
      return;
    }

    sendResponse({ ok: false, error: "Unknown message type." });
  })();

  return true; // Keep message channel open for async response
});
