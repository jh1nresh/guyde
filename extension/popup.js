// Guyde Capture — Extension Popup Controller

const serverUrlInput = document.getElementById("server-url");
const apiTokenInput = document.getElementById("api-token");
const demoTitleInput = document.getElementById("demo-title");
const statusPill = document.getElementById("status-pill");
const stepCountEl = document.getElementById("step-count");
const stepListEl = document.getElementById("step-list");
const toggleRecordBtn = document.getElementById("toggle-record-btn");
const uploadBtn = document.getElementById("upload-btn");
const undoBtn = document.getElementById("undo-btn");
const clearBtn = document.getElementById("clear-btn");
const feedbackEl = document.getElementById("feedback");

let currentState = null;

function setFeedback(text, tone = "") {
  feedbackEl.textContent = text || "";
  feedbackEl.className = `feedback ${tone}`.trim();
}

function render(state) {
  currentState = state;
  if (document.activeElement !== serverUrlInput) {
    serverUrlInput.value = state.serverUrl || "http://localhost:3103";
  }
  if (document.activeElement !== apiTokenInput) {
    apiTokenInput.value = state.apiToken || "";
  }
  if (document.activeElement !== demoTitleInput) {
    demoTitleInput.value = state.demoTitle || "Captured Product Tour";
  }

  const count = (state.steps || []).length;
  stepCountEl.textContent = String(count);

  if (state.recording) {
    statusPill.textContent = "Recording";
    statusPill.className = "pill recording";
    toggleRecordBtn.textContent = "Stop Recording";
    toggleRecordBtn.className = "btn-primary stop";
  } else {
    statusPill.textContent = "Idle";
    statusPill.className = "pill";
    toggleRecordBtn.textContent = "Start Recording";
    toggleRecordBtn.className = "btn-primary";
  }

  uploadBtn.disabled = count === 0;
  undoBtn.disabled = count === 0;
  clearBtn.disabled = count === 0;

  stepListEl.innerHTML = "";
  (state.steps || []).forEach((s, idx) => {
    const row = document.createElement("div");
    row.className = "step-row";
    const title = document.createElement("span");
    title.textContent = `${idx + 1}. ${s.title}`;
    title.style.overflow = "hidden";
    title.style.textOverflow = "ellipsis";
    title.style.whiteSpace = "nowrap";

    const coords = document.createElement("span");
    coords.className = "coords";
    coords.textContent = `${s.hotspot_x.toFixed(0)}%,${s.hotspot_y.toFixed(0)}%`;

    row.appendChild(title);
    row.appendChild(coords);
    stepListEl.appendChild(row);
  });
}

function send(message) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(message, (res) => resolve(res || { ok: false }));
  });
}

async function persistConfig() {
  const res = await send({
    type: "GUYDE_SAVE_CONFIG",
    serverUrl: serverUrlInput.value,
    apiToken: apiTokenInput.value,
    demoTitle: demoTitleInput.value,
  });
  if (res.ok) render(res.state);
}

serverUrlInput.addEventListener("change", persistConfig);
apiTokenInput.addEventListener("change", persistConfig);
demoTitleInput.addEventListener("change", persistConfig);

toggleRecordBtn.addEventListener("click", async () => {
  setFeedback("");
  if (currentState?.recording) {
    const res = await send({ type: "GUYDE_STOP_RECORDING" });
    if (res.ok) {
      render(res.state);
      setFeedback("Recording stopped. Ready to upload.", "success");
    }
  } else {
    const res = await send({
      type: "GUYDE_START_RECORDING",
      serverUrl: serverUrlInput.value,
      apiToken: apiTokenInput.value,
      demoTitle: demoTitleInput.value,
    });
    if (res.ok) {
      render(res.state);
      setFeedback("Recording active — click elements on the page.", "success");
    } else {
      setFeedback(res.error || "Could not start recording.", "error");
    }
  }
});

undoBtn.addEventListener("click", async () => {
  const res = await send({ type: "GUYDE_REMOVE_LAST_STEP" });
  if (res.ok) render(res.state);
});

clearBtn.addEventListener("click", async () => {
  const res = await send({ type: "GUYDE_CLEAR_STEPS" });
  if (res.ok) {
    render(res.state);
    setFeedback("Cleared captured steps.");
  }
});

uploadBtn.addEventListener("click", async () => {
  uploadBtn.disabled = true;
  setFeedback("Uploading steps to Guyde Studio...");
  const res = await send({
    type: "GUYDE_UPLOAD_CAPTURE",
    serverUrl: serverUrlInput.value,
    apiToken: apiTokenInput.value,
    demoTitle: demoTitleInput.value,
  });
  if (res.ok) {
    setFeedback("Uploaded! Opening Guyde Studio...", "success");
    const refreshed = await send({ type: "GUYDE_GET_STATE" });
    if (refreshed.ok) render(refreshed.state);
  } else {
    uploadBtn.disabled = false;
    setFeedback(res.error || "Upload failed.", "error");
  }
});

send({ type: "GUYDE_GET_STATE" }).then((res) => {
  if (res.ok) render(res.state);
});
