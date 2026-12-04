"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown, ArrowUp, BarChart3, Check, Chrome, Code2, Crosshair, ExternalLink,
  Eye, KeyRound, Layers, Lock, Plus, RefreshCw, Save, Settings, Sliders, Trash2, Upload,
} from "lucide-react";
import type {
  ApiTokenSummary, DemoFunnelAnalytics, DemoStep, DemoSummary,
  DemoWithSteps, HighlightShape, TooltipPlacement,
} from "@/lib/types";
import { clampHotspotCoord, clampZoom } from "@/lib/validation";
import { GuydeLogo } from "./GuydeLogo";
import { DemoPlayer } from "./DemoPlayer";
import { CopyButton } from "./CopyButton";

const SAMPLE_SLIDES = [
  { label: "01 · Console", url: "/samples/slide-1.svg" },
  { label: "02 · Repo", url: "/samples/slide-2.svg" },
  { label: "03 · Regions", url: "/samples/slide-3.svg" },
  { label: "04 · Funnel", url: "/samples/slide-4.svg" },
  { label: "05 · Embed", url: "/samples/slide-5.svg" },
];
const ACCENT_PRESETS = ["#38BDF8", "#4CC38A", "#F59E0B", "#E5484D", "#A78BFA", "#EDEDED"];

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/60";
const INPUT = `h-10 w-full rounded-lg border border-[rgba(237,237,237,0.08)] bg-[#19191B] px-3 text-[16px] text-[#EDEDED] placeholder:text-[#85858B] focus:border-[#38BDF8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/40 sm:h-9 sm:text-[13px]`;
const TEXTAREA = `w-full rounded-lg border border-[rgba(237,237,237,0.08)] bg-[#19191B] px-3 py-2 text-[16px] leading-5 text-[#EDEDED] placeholder:text-[#85858B] focus:border-[#38BDF8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/40 sm:text-[13px]`;
const CARD = "rounded-xl border border-[rgba(237,237,237,0.08)] bg-[#19191B] p-4";
const BTN_PRIMARY = `inline-flex items-center justify-center gap-2 rounded-lg bg-[#EDEDED] text-[13px] font-medium text-[#0F0F10] transition-[background-color,transform] duration-150 hover:bg-white active:scale-[0.98] ${FOCUS}`;
const BTN_GHOST = `inline-flex items-center justify-center gap-1.5 rounded-lg border border-[rgba(237,237,237,0.08)] bg-[#19191B] text-[13px] font-medium text-[#A1A1A6] transition-[border-color,color,transform] duration-150 hover:border-[rgba(237,237,237,0.16)] hover:text-[#EDEDED] active:scale-[0.98] ${FOCUS}`;

type InspectorTab = "step" | "settings" | "analytics" | "embed";

interface StudioWorkspaceProps {
  initialDemos: DemoSummary[];
  initialActiveDemo: DemoWithSteps | null;
  initialAnalytics: DemoFunnelAnalytics | null;
  appOrigin: string;
}

const pluralSteps = (n: number) => `${n} ${n === 1 ? "step" : "steps"}`;

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1.5 block text-[12px] text-[#A1A1A6]">{label}</label>
      {children}
    </div>
  );
}

export function StudioWorkspace({ initialDemos, initialActiveDemo, initialAnalytics, appOrigin }: StudioWorkspaceProps) {
  const router = useRouter();
  const [demos, setDemos] = useState(initialDemos);
  const [demo, setDemo] = useState(initialActiveDemo);
  const [selectedStepId, setSelectedStepId] = useState(initialActiveDemo?.steps[0]?.id ?? "");
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("step");
  const [canvasMode, setCanvasMode] = useState<"edit" | "preview">("edit");
  const [analytics, setAnalytics] = useState(initialAnalytics);
  const [tokens, setTokens] = useState<ApiTokenSummary[]>([]);
  const [newlyCreatedToken, setNewlyCreatedToken] = useState<string | null>(null);
  const [newTokenName, setNewTokenName] = useState("Chrome Extension");

  const [authReady, setAuthReady] = useState(false);
  const [needsPassword, setNeedsPassword] = useState(false);
  const [studioPassword, setStudioPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [canRemoveWatermark, setCanRemoveWatermark] = useState(false);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [showNewDemoModal, setShowNewDemoModal] = useState(false);
  const [newDemoTitle, setNewDemoTitle] = useState("");
  const [newDemoSlug, setNewDemoSlug] = useState("");
  const [dragging, setDragging] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const addStepFileInputRef = useRef<HTMLInputElement | null>(null);

  const [settingsForm, setSettingsForm] = useState({
    title: initialActiveDemo?.title ?? "", slug: initialActiveDemo?.slug ?? "",
    description: initialActiveDemo?.description ?? "", accent_color: initialActiveDemo?.accent_color ?? "#38BDF8",
    cta_title: initialActiveDemo?.cta_title ?? "", cta_description: initialActiveDemo?.cta_description ?? "",
    cta_button_label: initialActiveDemo?.cta_button_label ?? "", cta_url: initialActiveDemo?.cta_url ?? "",
  });

  const activeStep: DemoStep | null = demo?.steps.find((s) => s.id === selectedStepId) ?? demo?.steps[0] ?? null;
  const activeAccent = demo?.accent_color || "#38BDF8";

  const flashStatus = useCallback((msg: string) => {
    setErrorMessage(null);
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage((p) => (p === msg ? null : p)), 2400);
  }, []);

  const flashError = useCallback((msg: string) => { setStatusMessage(null); setErrorMessage(msg); }, []);

  // Shared JSON API helper
  const apiJson = useCallback(async <T,>(url: string, init?: RequestInit, fallbackErr = "Request failed"): Promise<T | null> => {
    const res = await fetch(url, {
      ...init,
      headers: init?.body && !(init.body instanceof FormData)
        ? { "Content-Type": "application/json", ...init.headers }
        : init?.headers,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { flashError(data.error || fallbackErr); return null; }
    return data as T;
  }, [flashError]);

  useEffect(() => {
    if (!demo) return;
    setSettingsForm({
      title: demo.title, slug: demo.slug, description: demo.description, accent_color: demo.accent_color,
      cta_title: demo.cta_title, cta_description: demo.cta_description,
      cta_button_label: demo.cta_button_label, cta_url: demo.cta_url,
    });
    if (!demo.steps.some((s) => s.id === selectedStepId)) setSelectedStepId(demo.steps[0]?.id ?? "");
  }, [demo, selectedStepId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await (await fetch("/api/auth/session")).json();
        if (cancelled) return;
        setCanRemoveWatermark(Boolean(data.features?.removeWatermark));
        if (data.authenticated) return setAuthReady(true);
        if (data.passwordRequired) return setNeedsPassword(true);
        const post = await fetch("/api/auth/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
        if (!cancelled && post.ok) setAuthReady(true);
      } catch { if (!cancelled) setAuthReady(true); }
    })();
    return () => { cancelled = true; };
  }, []);

  const loadTokens = useCallback(async () => {
    const res = await fetch("/api/tokens").catch(() => null);
    if (res?.ok) setTokens((await res.json()).tokens ?? []);
  }, []);

  const refreshAnalytics = useCallback(async () => {
    if (!demo) return;
    const res = await fetch(`/api/demos/${demo.id}/analytics`, { cache: "no-store" }).catch(() => null);
    if (res?.ok) setAnalytics((await res.json()).analytics ?? null);
  }, [demo]);

  const refreshDemoList = useCallback(async () => {
    const res = await fetch("/api/demos", { cache: "no-store" }).catch(() => null);
    if (res?.ok) setDemos((await res.json()).demos ?? []);
  }, []);

  useEffect(() => { if (authReady && inspectorTab === "embed") loadTokens(); }, [authReady, inspectorTab, loadTokens]);
  useEffect(() => { if (inspectorTab === "analytics") refreshAnalytics(); }, [inspectorTab, refreshAnalytics]);

  const patchStepLocal = useCallback((stepId: string, patch: Partial<DemoStep>) => {
    setDemo((p) => (p ? { ...p, steps: p.steps.map((s) => (s.id === stepId ? { ...s, ...patch } : s)) } : p));
  }, []);

  const persistStepPatch = useCallback(async (stepId: string, patch: Partial<DemoStep>, quiet = false) => {
    if (!demo) return;
    setSaving(true);
    try {
      const data = await apiJson<{ step: DemoStep }>(`/api/demos/${demo.id}/steps/${stepId}`, { method: "PATCH", body: JSON.stringify(patch) }, "Failed to update step");
      if (!data) return;
      setDemo((p) => (p ? { ...p, steps: p.steps.map((s) => (s.id === stepId ? data.step : s)) } : p));
      if (!quiet) flashStatus("Step saved");
    } finally { setSaving(false); }
  }, [apiJson, demo, flashStatus]);

  const coordsFromEvent = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return null;
    return { x: clampHotspotCoord(((e.clientX - rect.left) / rect.width) * 100), y: clampHotspotCoord(((e.clientY - rect.top) / rect.height) * 100) };
  };

  const handlePointer = (phase: "down" | "move" | "up") => (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activeStep || (phase === "down" ? canvasMode !== "edit" : !dragging)) return;
    const coords = coordsFromEvent(e);
    if (phase === "down") {
      if (!coords) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      setDragging(true);
      patchStepLocal(activeStep.id, { hotspot_x: coords.x, hotspot_y: coords.y });
    } else if (phase === "move") {
      if (coords) patchStepLocal(activeStep.id, { hotspot_x: coords.x, hotspot_y: coords.y });
    } else {
      setDragging(false);
      const hotspot_x = coords?.x ?? activeStep.hotspot_x;
      const hotspot_y = coords?.y ?? activeStep.hotspot_y;
      patchStepLocal(activeStep.id, { hotspot_x, hotspot_y });
      persistStepPatch(activeStep.id, { hotspot_x, hotspot_y });
    }
  };

  const uploadFile = async (file: File) => {
    setUploading(true);
    setErrorMessage(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      return (await apiJson<{ url: string }>("/api/uploads", { method: "POST", body: fd }, "Upload failed"))?.url ?? null;
    } finally { setUploading(false); }
  };

  const addStep = async (image_url: string, title?: string) => {
    if (!demo) return;
    setSaving(true);
    try {
      const data = await apiJson<{ step: DemoStep }>(`/api/demos/${demo.id}/steps`, {
        method: "POST",
        body: JSON.stringify({
          title: title || `Step ${demo.steps.length + 1}: Highlight key action`,
          description: "Click anywhere on this slide to place the hotspot pin.",
          image_url, hotspot_x: 50, hotspot_y: 50, zoom: 1.2, tooltip_placement: "auto", highlight_shape: "pulse",
        }),
      }, "Failed to add step");
      if (!data) return;
      setDemo((p) => (p ? { ...p, steps: [...p.steps, data.step] } : p));
      setSelectedStepId(data.step.id);
      flashStatus("Step added");
      refreshDemoList();
    } finally { setSaving(false); }
  };

  const onFileInput = (mode: "replace" | "add") => async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || (mode === "replace" && !activeStep)) return;
    const url = await uploadFile(file);
    if (!url) return;
    if (mode === "replace" && activeStep) {
      patchStepLocal(activeStep.id, { image_url: url });
      await persistStepPatch(activeStep.id, { image_url: url });
      flashStatus("Screenshot uploaded");
    } else {
      await addStep(url, file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").slice(0, 80) || undefined);
    }
  };

  const handleDeleteStep = async (stepId: string) => {
    if (!demo || demo.steps.length <= 1) return flashError("A demo must have at least one step");
    if (!(await apiJson(`/api/demos/${demo.id}/steps/${stepId}`, { method: "DELETE" }, "Could not delete step"))) return;
    const remaining = demo.steps.filter((s) => s.id !== stepId).map((s, idx) => ({ ...s, position: idx }));
    setDemo({ ...demo, steps: remaining });
    if (selectedStepId === stepId) setSelectedStepId(remaining[0]?.id ?? "");
    flashStatus("Step deleted");
    refreshDemoList();
  };

  const handleMoveStep = async (index: number, dir: -1 | 1) => {
    if (!demo || index + dir < 0 || index + dir >= demo.steps.length) return;
    const reordered = [...demo.steps];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(index + dir, 0, moved);
    setDemo({ ...demo, steps: reordered.map((s, idx) => ({ ...s, position: idx })) });
    const data = await apiJson<{ steps: DemoStep[] }>(`/api/demos/${demo.id}/steps`, {
      method: "PATCH", body: JSON.stringify({ stepIds: reordered.map((s) => s.id) }),
    });
    if (data) { setDemo((p) => (p ? { ...p, steps: data.steps } : p)); flashStatus("Order saved"); }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!demo) return;
    setSaving(true);
    try {
      const data = await apiJson<{ demo: DemoWithSteps }>(`/api/demos/${demo.id}`, { method: "PATCH", body: JSON.stringify(settingsForm) }, "Failed to save settings");
      if (data) { setDemo(data.demo); flashStatus("Demo settings saved"); refreshDemoList(); }
    } finally { setSaving(false); }
  };

  const handleCreateDemo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDemoTitle.trim()) return;
    setSaving(true);
    try {
      const data = await apiJson<{ demo: DemoWithSteps }>("/api/demos", {
        method: "POST", body: JSON.stringify({ title: newDemoTitle.trim(), slug: newDemoSlug.trim() || undefined, use_sample_slides: true }),
      }, "Failed to create demo");
      if (!data) return;
      setShowNewDemoModal(false); setNewDemoTitle(""); setNewDemoSlug("");
      setDemo(data.demo); setSelectedStepId(data.demo.steps[0]?.id ?? "");
      await refreshDemoList();
      router.push(`/studio/${data.demo.id}`);
      flashStatus("New demo created");
    } finally { setSaving(false); }
  };

  const handleDeleteDemo = async () => {
    if (!demo || !(await apiJson(`/api/demos/${demo.id}`, { method: "DELETE" }, "Failed to delete demo"))) return;
    const nextList = demos.filter((d) => d.id !== demo.id);
    setDemos(nextList);
    if (nextList[0]) router.push(`/studio/${nextList[0].id}`);
    else setDemo(null);
    flashStatus("Demo deleted");
  };

  const handleCreateToken = async (e: React.FormEvent) => {
    e.preventDefault();
    const data = await apiJson<{ token: ApiTokenSummary; rawToken: string }>("/api/tokens", {
      method: "POST", body: JSON.stringify({ name: newTokenName.trim() || "Chrome Extension" }),
    }, "Could not create API token");
    if (data) { setNewlyCreatedToken(data.rawToken); setTokens((p) => [data.token, ...p]); flashStatus("API token minted"); }
  };

  if (needsPassword) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#141415] p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-[#EDEDED]">
        <form
          onSubmit={async (e) => {
            e.preventDefault(); setAuthError(null);
            const res = await fetch("/api/auth/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: studioPassword }) });
            if (res.ok) { setNeedsPassword(false); setAuthReady(true); }
            else setAuthError((await res.json().catch(() => ({}))).error || "Invalid password");
          }}
          className="w-full max-w-sm rounded-2xl border border-[rgba(237,237,237,0.08)] bg-[#19191B] p-8"
        >
          <div className="mb-4 flex items-center gap-3">
            <Lock className="h-4 w-4 text-[#85858B]" strokeWidth={1.5} />
            <h1 className="text-[18px] font-medium">Unlock Guyde Studio</h1>
          </div>
          <p className="mb-4 text-[13px] leading-5 text-[#A1A1A6]">Protected by <code className="font-mono text-[#EDEDED]">GUYDE_STUDIO_PASSWORD</code>.</p>
          <input type="password" value={studioPassword} onChange={(e) => setStudioPassword(e.target.value)} placeholder="Studio password" className={INPUT} />
          {authError && <p className="mt-2 text-[12px] text-[#E5484D]">{authError}</p>}
          <button type="submit" className={`mt-4 h-10 w-full ${BTN_PRIMARY}`}>Sign in</button>
        </form>
      </div>
    );
  }

  const cleanOrigin = appOrigin.replace(/\/$/, "");
  const embedSnippets = demo
    ? [
        { title: "Script embed", copyLabel: "Copy script", code: `<div data-guyde-demo="${demo.slug}" data-guyde-height="620"></div>\n<script src="${cleanOrigin}/embed.js" async></script>` },
        { title: "Responsive iframe", copyLabel: "Copy iframe", code: `<iframe\n  src="${cleanOrigin}/embed/${demo.slug}"\n  title="${demo.title.replace(/"/g, "&quot;")}"\n  width="100%"\n  height="620"\n  style="border:0;border-radius:14px;overflow:hidden;"\n  allow="clipboard-write; fullscreen"\n  loading="lazy"\n></iframe>` },
      ]
    : [];

  return (
    <div className="flex min-h-dvh flex-col bg-[#141415] pb-[env(safe-area-inset-bottom)] text-[#EDEDED]">
      <header className="sticky top-0 z-30 flex min-h-14 flex-wrap items-center justify-between gap-2 border-b border-[rgba(237,237,237,0.08)] bg-[#0F0F10] px-3 py-2 sm:flex-nowrap sm:gap-4 sm:px-4 sm:py-0">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <Link href="/" className={`shrink-0 rounded-md hover:opacity-85 ${FOCUS}`}><GuydeLogo size={20} tone="graphite" /></Link>
          <span className="h-4 w-px shrink-0 bg-[rgba(237,237,237,0.08)]" />
          <select
            aria-label="Select demo"
            value={demo?.id ?? ""}
            onChange={(e) => { if (e.target.value) router.push(`/studio/${e.target.value}`); }}
            className="h-8 max-w-[180px] truncate rounded-lg border border-[rgba(237,237,237,0.08)] bg-[#19191B] px-2.5 text-[16px] font-medium text-[#EDEDED] focus:border-[#38BDF8] focus:outline-none sm:max-w-[240px] sm:text-[13px]"
          >
            {demos.map((item) => <option key={item.id} value={item.id}>{item.title} ({pluralSteps(item.step_count)})</option>)}
          </select>
          <button type="button" onClick={() => setShowNewDemoModal(true)} className={`h-8 shrink-0 px-2.5 sm:px-3 ${BTN_GHOST}`}>
            <Plus className="h-4 w-4 text-[#85858B]" strokeWidth={1.5} /><span className="hidden sm:inline">New demo</span>
          </button>
        </div>

        <div className="flex items-center rounded-[10px] border border-[rgba(237,237,237,0.08)] bg-[#19191B] p-0.5">
          {([["edit", "Hotspot canvas", "Edit", Crosshair], ["preview", "Live player", "Preview", Eye]] as const).map(([id, full, short, Icon]) => (
            <button
              key={id} type="button" onClick={() => setCanvasMode(id)}
              className={`inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-medium transition-colors duration-150 active:scale-[0.98] sm:gap-2 sm:px-3 sm:text-[13px] ${FOCUS} ${
                canvasMode === id ? "bg-[#232325] text-[#EDEDED] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]" : "text-[#85858B] hover:text-[#EDEDED]"
              }`}
            >
              <Icon className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${canvasMode === id ? "text-[#38BDF8]" : "text-[#85858B]"}`} strokeWidth={1.5} />
              <span className="sm:hidden">{short}</span><span className="hidden sm:inline">{full}</span>
            </button>
          ))}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="hidden min-w-[112px] justify-end font-mono text-[12px] md:inline-flex" aria-live="polite">
            {statusMessage && <span className="inline-flex items-center gap-1 text-[#4CC38A]"><Check className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} /><span className="truncate">{statusMessage}</span></span>}
            {!statusMessage && errorMessage && <span className="truncate text-[#E5484D]">{errorMessage}</span>}
          </span>
          {demo && (
            <>
              <button type="button" onClick={() => setInspectorTab("embed")} className={`h-8 px-2.5 text-[#EDEDED] sm:px-3 ${BTN_GHOST}`}>
                <Code2 className="h-4 w-4 text-[#85858B]" strokeWidth={1.5} /><span className="hidden sm:inline">Embed</span>
              </button>
              <Link href={`/d/${demo.slug}`} target="_blank" className={`h-8 px-2.5 sm:px-3 ${BTN_PRIMARY}`}>
                <span>Player</span><ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
              </Link>
            </>
          )}
        </div>
      </header>

      {!demo ? (
        <div className="flex flex-1 flex-col items-center justify-center p-12 text-center">
          <p className="text-[14px] text-[#A1A1A6]">No demos found in your workspace.</p>
          <button type="button" onClick={() => setShowNewDemoModal(true)} className={`mt-4 h-10 px-4 ${BTN_PRIMARY}`}>
            <Plus className="h-4 w-4" strokeWidth={1.5} /><span>Create your first demo</span>
          </button>
        </div>
      ) : (
        <div className="grid flex-1 grid-cols-1 lg:grid-cols-[256px_minmax(0,1fr)_320px]">
          {/* LEFT RAIL: Steps Filmstrip */}
          <aside className="flex flex-col border-b border-[rgba(237,237,237,0.08)] bg-[#0F0F10] lg:border-b-0 lg:border-r">
            <div className="flex h-12 items-center justify-between border-b border-[rgba(237,237,237,0.08)] px-3">
              <div className="flex items-center gap-1.5 text-[13px] font-medium text-[#A1A1A6]">
                <Layers className="h-4 w-4 text-[#85858B]" strokeWidth={1.5} /><span>Steps</span>
                <span className="font-mono text-[12px] tabular-nums text-[#85858B]">{demo.steps.length}</span>
              </div>
              <div className="flex items-center gap-1">
                <input ref={addStepFileInputRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={onFileInput("add")} className="hidden" />
                <button type="button" onClick={() => addStepFileInputRef.current?.click()} disabled={uploading} title="Upload screenshot as new step" className={`h-7 px-2 text-[12px] ${BTN_GHOST}`}>
                  <Upload className="h-3.5 w-3.5 text-[#85858B]" strokeWidth={1.5} /><span>Upload</span>
                </button>
                <button type="button" onClick={() => addStep(SAMPLE_SLIDES[demo.steps.length % SAMPLE_SLIDES.length].url)} title="Add sample slide step" className={`h-7 bg-[#232325] px-2 text-[12px] text-[#EDEDED] ${BTN_GHOST}`}>
                  <Plus className="h-3.5 w-3.5 text-[#A1A1A6]" strokeWidth={1.5} /><span>Slide</span>
                </button>
              </div>
            </div>
            <div className="flex gap-2 overflow-x-auto overscroll-contain p-3 lg:block lg:max-h-[calc(100dvh-104px)] lg:flex-1 lg:space-y-2 lg:overflow-x-visible lg:overflow-y-auto">
              {demo.steps.map((step, idx) => (
                <div
                  key={step.id} onClick={() => setSelectedStepId(step.id)} role="button" tabIndex={0}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelectedStepId(step.id); } }}
                  className={`group w-[176px] shrink-0 cursor-pointer rounded-xl border p-2 transition-colors duration-150 lg:w-full ${FOCUS} ${
                    activeStep?.id === step.id ? "border-[rgba(56,189,248,0.45)] bg-[#232325] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]" : "border-[rgba(237,237,237,0.08)] bg-[#19191B] hover:border-[rgba(237,237,237,0.14)]"
                  }`}
                >
                  <div className="relative aspect-[16/10] overflow-hidden rounded-md bg-[#0F0F10]">
                    <img src={step.image_url} alt={step.title} width={320} height={200} className="h-full w-full object-cover" />
                    <span className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#EDEDED]" style={{ left: `${step.hotspot_x}%`, top: `${step.hotspot_y}%`, backgroundColor: activeAccent }} />
                    <span className="absolute left-1.5 top-1.5 rounded bg-[#0F0F10]/85 px-1.5 py-0.5 font-mono text-[11px] leading-none tabular-nums">{idx + 1}</span>
                    {step.zoom > 1.05 && <span className="absolute right-1.5 top-1.5 rounded bg-[#0F0F10]/85 px-1.5 py-0.5 font-mono text-[11px] leading-none tabular-nums text-[#A1A1A6]">{step.zoom.toFixed(1)}x</span>}
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <p title={step.title} className="min-w-0 truncate text-[13px]">{step.title}</p>
                    <div className="flex shrink-0 items-center gap-0.5 opacity-80 group-hover:opacity-100">
                      <button type="button" onClick={(e) => { e.stopPropagation(); handleMoveStep(idx, -1); }} disabled={idx === 0} aria-label="Move step up" className={`rounded p-1 text-[#85858B] hover:bg-[rgba(237,237,237,0.08)] hover:text-[#EDEDED] disabled:opacity-25 ${FOCUS}`}><ArrowUp className="h-3.5 w-3.5" strokeWidth={1.5} /></button>
                      <button type="button" onClick={(e) => { e.stopPropagation(); handleMoveStep(idx, 1); }} disabled={idx === demo.steps.length - 1} aria-label="Move step down" className={`rounded p-1 text-[#85858B] hover:bg-[rgba(237,237,237,0.08)] hover:text-[#EDEDED] disabled:opacity-25 ${FOCUS}`}><ArrowDown className="h-3.5 w-3.5" strokeWidth={1.5} /></button>
                      <button type="button" onClick={(e) => { e.stopPropagation(); handleDeleteStep(step.id); }} aria-label="Delete step" className={`rounded p-1 text-[#85858B] hover:bg-[#E5484D]/15 hover:text-[#E5484D] ${FOCUS}`}><Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} /></button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </aside>

          {/* CENTER STAGE */}
          <section className="flex min-w-0 flex-col bg-[#141415] p-4 sm:p-6">
            {canvasMode === "preview" ? (
              <div className="mx-auto w-full max-w-4xl">
                <DemoPlayer demo={demo} trackAnalytics={false} tone="graphite" initialStepIndex={Math.max(0, demo.steps.findIndex((s) => s.id === activeStep?.id))} />
              </div>
            ) : activeStep ? (
              <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[rgba(237,237,237,0.08)] bg-[#19191B] px-4 py-2.5 text-[13px]">
                  <div className="flex items-center gap-2 text-[#A1A1A6]"><Crosshair className="h-4 w-4 shrink-0 text-[#85858B]" strokeWidth={1.5} /><span>Click or drag on the slide to position the hotspot</span></div>
                  <div className="flex items-center gap-4 font-mono text-[12px] tabular-nums">
                    <span>{activeStep.hotspot_x.toFixed(1)}% · {activeStep.hotspot_y.toFixed(1)}%</span>
                    <span className="text-[#38BDF8]">{activeStep.zoom.toFixed(2)}x</span>
                  </div>
                </div>
                <div
                  ref={stageRef} onPointerDown={handlePointer("down")} onPointerMove={handlePointer("move")} onPointerUp={handlePointer("up")}
                  data-testid="studio-canvas"
                  className="relative aspect-[16/10] w-full cursor-crosshair select-none touch-none overflow-hidden rounded-2xl border border-[rgba(237,237,237,0.1)] bg-[#0F0F10]"
                >
                  <img src={activeStep.image_url} alt={activeStep.title} width={1280} height={800} draggable={false} className="pointer-events-none h-full w-full object-cover" />
                  {dragging && (
                    <>
                      <div className="pointer-events-none absolute inset-y-0 w-px bg-[#38BDF8]/50" style={{ left: `${activeStep.hotspot_x}%` }} />
                      <div className="pointer-events-none absolute inset-x-0 h-px bg-[#38BDF8]/50" style={{ top: `${activeStep.hotspot_y}%` }} />
                    </>
                  )}
                  <div className="pointer-events-none absolute z-10" style={{ left: `${activeStep.hotspot_x}%`, top: `${activeStep.hotspot_y}%` }}>
                    <span className="absolute left-0 top-0 h-9 w-9 -translate-x-1/2 -translate-y-1/2 rounded-full border" style={{ borderColor: `${activeAccent}99` }} />
                    <span className="relative block h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#EDEDED]" style={{ backgroundColor: activeAccent }} />
                  </div>
                  <div className="pointer-events-none absolute bottom-3 right-3 z-10 hidden max-w-[min(272px,calc(100%-24px))] rounded-xl border border-[rgba(237,237,237,0.12)] bg-[#19191B]/95 p-3.5 backdrop-blur-sm sm:block">
                    <p className="font-mono text-[11px]" style={{ color: activeAccent }}>Tooltip preview · {activeStep.tooltip_placement}</p>
                    <p className="mt-1 line-clamp-2 break-words text-[13px] font-medium">{activeStep.title}</p>
                    {activeStep.description && <p className="mt-1 line-clamp-2 break-words text-[12px] leading-5 text-[#A1A1A6]">{activeStep.description}</p>}
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[rgba(237,237,237,0.08)] bg-[#19191B] px-4 py-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 text-[12px] text-[#85858B]">Quick slide</span>
                    {SAMPLE_SLIDES.map((s) => (
                      <button
                        key={s.url} type="button"
                        onClick={() => { patchStepLocal(activeStep.id, { image_url: s.url }); persistStepPatch(activeStep.id, { image_url: s.url }); }}
                        className={`h-7 rounded-md px-2.5 font-mono text-[12px] active:scale-[0.98] ${FOCUS} ${activeStep.image_url === s.url ? "border border-[rgba(56,189,248,0.4)] bg-[#232325] text-[#EDEDED]" : "border border-transparent bg-[#232325]/60 text-[#A1A1A6] hover:text-[#EDEDED]"}`}
                      >{s.label}</button>
                    ))}
                  </div>
                  <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={onFileInput("replace")} className="hidden" />
                  <button type="button" onClick={() => fileInputRef.current?.click()} disabled={uploading} className={`h-8 bg-[#232325] px-3 text-[12px] text-[#EDEDED] ${BTN_GHOST}`}>
                    <Upload className="h-4 w-4 text-[#85858B]" strokeWidth={1.5} /><span>{uploading ? "Uploading" : "Replace image"}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="mx-auto flex aspect-[16/10] w-full max-w-4xl flex-col items-center justify-center rounded-2xl border border-dashed border-[rgba(237,237,237,0.14)] bg-[#19191B] p-8 text-center">
                <p className="text-[14px] text-[#A1A1A6]">No slides in this demo yet.</p>
                <button type="button" onClick={() => addStep(SAMPLE_SLIDES[0].url)} className={`mt-4 h-9 px-4 ${BTN_PRIMARY}`}>
                  <Plus className="h-4 w-4" strokeWidth={1.5} /><span>Add first slide</span>
                </button>
              </div>
            )}
          </section>

          {/* RIGHT INSPECTOR PANEL */}
          <aside className="flex flex-col border-t border-[rgba(237,237,237,0.08)] bg-[#0F0F10] lg:border-l lg:border-t-0">
            <div className="grid h-12 grid-cols-4 border-b border-[rgba(237,237,237,0.08)]">
              {([["step", "Step", Sliders], ["settings", "Demo", Settings], ["analytics", "Funnel", BarChart3], ["embed", "Embed", Code2]] as const).map(([id, label, Icon]) => (
                <button
                  key={id} type="button" onClick={() => setInspectorTab(id)}
                  className={`flex items-center justify-center gap-1 border-b-2 px-1 text-[12px] font-medium transition-colors duration-150 ${FOCUS} ${
                    inspectorTab === id ? "border-[#38BDF8] bg-[#19191B] text-[#EDEDED]" : "border-transparent text-[#85858B] hover:text-[#EDEDED]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} /><span>{label}</span>
                </button>
              ))}
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto overscroll-contain p-4 lg:max-h-[calc(100dvh-104px)]">
              {inspectorTab === "step" && activeStep && (
                <div className="space-y-4">
                  <Field label="Tooltip title">
                    <input type="text" maxLength={120} value={activeStep.title} onChange={(e) => patchStepLocal(activeStep.id, { title: e.target.value })} onBlur={() => persistStepPatch(activeStep.id, { title: activeStep.title })} className={INPUT} />
                  </Field>
                  <Field label="Tooltip description">
                    <textarea rows={3} maxLength={500} value={activeStep.description} onChange={(e) => patchStepLocal(activeStep.id, { description: e.target.value })} onBlur={() => persistStepPatch(activeStep.id, { description: activeStep.description })} className={TEXTAREA} />
                  </Field>
                  <div className={CARD}>
                    <div className="mb-2 flex items-center justify-between">
                      <label className="text-[12px] text-[#A1A1A6]">Zoom on hotspot</label>
                      <span className="font-mono text-[12px] font-medium tabular-nums text-[#38BDF8]">{activeStep.zoom.toFixed(2)}x</span>
                    </div>
                    <input
                      type="range" min="1" max="3" step="0.05" value={activeStep.zoom}
                      onChange={(e) => patchStepLocal(activeStep.id, { zoom: clampZoom(parseFloat(e.target.value)) })}
                      onMouseUp={() => persistStepPatch(activeStep.id, { zoom: activeStep.zoom })}
                      onTouchEnd={() => persistStepPatch(activeStep.id, { zoom: activeStep.zoom })}
                      className="w-full accent-[#38BDF8]"
                    />
                    <div className="mt-1.5 flex justify-between font-mono text-[11px] tabular-nums text-[#85858B]">
                      <span>1.0x Full</span><span>1.6x Focus</span><span>3.0x Macro</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {(["hotspot_x", "hotspot_y"] as const).map((field) => (
                      <Field key={field} label={field === "hotspot_x" ? "Hotspot X (%)" : "Hotspot Y (%)"}>
                        <input
                          type="number" inputMode="decimal" min={0} max={100} step={0.5} value={activeStep[field]}
                          onChange={(e) => patchStepLocal(activeStep.id, { [field]: clampHotspotCoord(parseFloat(e.target.value)) })}
                          onBlur={() => persistStepPatch(activeStep.id, { [field]: activeStep[field] })}
                          className={`${INPUT} font-mono tabular-nums`}
                        />
                      </Field>
                    ))}
                  </div>
                  <Field label="Tooltip placement">
                    <div className="grid grid-cols-5 gap-1">
                      {(["auto", "top", "bottom", "left", "right"] as TooltipPlacement[]).map((p) => (
                        <button
                          key={p} type="button"
                          onClick={() => { patchStepLocal(activeStep.id, { tooltip_placement: p }); persistStepPatch(activeStep.id, { tooltip_placement: p }); }}
                          className={`h-8 rounded-md text-[12px] font-medium capitalize active:scale-[0.98] ${FOCUS} ${activeStep.tooltip_placement === p ? "border border-[rgba(56,189,248,0.45)] bg-[#232325] text-[#EDEDED]" : "border border-[rgba(237,237,237,0.08)] bg-[#19191B] text-[#85858B] hover:text-[#EDEDED]"}`}
                        >{p}</button>
                      ))}
                    </div>
                  </Field>
                  <Field label="Hotspot style">
                    <div className="grid grid-cols-3 gap-2">
                      {(["pulse", "ring", "beacon"] as HighlightShape[]).map((sh) => (
                        <button
                          key={sh} type="button"
                          onClick={() => { patchStepLocal(activeStep.id, { highlight_shape: sh }); persistStepPatch(activeStep.id, { highlight_shape: sh }); }}
                          className={`h-8 rounded-lg text-[12px] font-medium capitalize active:scale-[0.98] ${FOCUS} ${activeStep.highlight_shape === sh ? "border border-[rgba(56,189,248,0.45)] bg-[#232325] text-[#EDEDED]" : "border border-[rgba(237,237,237,0.08)] bg-[#19191B] text-[#85858B] hover:text-[#EDEDED]"}`}
                        >{sh}</button>
                      ))}
                    </div>
                  </Field>
                  <button
                    type="button" disabled={saving}
                    onClick={() => persistStepPatch(activeStep.id, { title: activeStep.title, description: activeStep.description, hotspot_x: activeStep.hotspot_x, hotspot_y: activeStep.hotspot_y, zoom: activeStep.zoom, tooltip_placement: activeStep.tooltip_placement, highlight_shape: activeStep.highlight_shape })}
                    className={`h-9 w-full bg-[#232325] text-[#EDEDED] hover:bg-[#2C2C2F] ${BTN_GHOST}`}
                  >
                    <Save className="h-4 w-4 text-[#A1A1A6]" strokeWidth={1.5} /><span>{saving ? "Saving" : "Save step changes"}</span>
                  </button>
                </div>
              )}

              {inspectorTab === "settings" && (
                <form onSubmit={handleSaveSettings} className="space-y-4">
                  <Field label="Demo title">
                    <input type="text" maxLength={120} value={settingsForm.title} onChange={(e) => setSettingsForm((f) => ({ ...f, title: e.target.value }))} className={INPUT} />
                  </Field>
                  <Field label="Public slug (/d/slug)">
                    <input type="text" autoCapitalize="none" autoCorrect="off" value={settingsForm.slug} onChange={(e) => setSettingsForm((f) => ({ ...f, slug: e.target.value.toLowerCase() }))} className={`${INPUT} font-mono`} />
                  </Field>
                  <Field label="Hotspot accent color">
                    <div className="flex items-center gap-2">
                      {ACCENT_PRESETS.map((hex) => (
                        <button
                          key={hex} type="button" onClick={() => setSettingsForm((f) => ({ ...f, accent_color: hex }))} aria-label={`Set accent ${hex}`}
                          className={`h-6 w-6 shrink-0 rounded-full border-2 active:scale-95 ${FOCUS} ${settingsForm.accent_color.toLowerCase() === hex.toLowerCase() ? "border-[#EDEDED]" : "border-transparent"}`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                      <input type="text" value={settingsForm.accent_color} onChange={(e) => setSettingsForm((f) => ({ ...f, accent_color: e.target.value }))} className="ml-auto h-8 w-24 rounded-md border border-[rgba(237,237,237,0.08)] bg-[#19191B] px-2 font-mono text-[16px] text-[#EDEDED] focus:border-[#38BDF8] focus:outline-none sm:h-7 sm:w-20 sm:text-[12px]" />
                    </div>
                  </Field>
                  <div className="space-y-3 border-t border-[rgba(237,237,237,0.08)] pt-4">
                    <p className="text-[13px] font-medium">Completion end-card CTA</p>
                    <input type="text" placeholder="End-card headline" value={settingsForm.cta_title} onChange={(e) => setSettingsForm((f) => ({ ...f, cta_title: e.target.value }))} className={INPUT} />
                    <textarea rows={2} placeholder="End-card subtext" value={settingsForm.cta_description} onChange={(e) => setSettingsForm((f) => ({ ...f, cta_description: e.target.value }))} className={TEXTAREA} />
                    <input type="text" placeholder="Button label" value={settingsForm.cta_button_label} onChange={(e) => setSettingsForm((f) => ({ ...f, cta_button_label: e.target.value }))} className={INPUT} />
                    <input type="url" placeholder="https://yourproduct.com/signup" value={settingsForm.cta_url} onChange={(e) => setSettingsForm((f) => ({ ...f, cta_url: e.target.value }))} className={`${INPUT} font-mono`} />
                  </div>
                  <div className={CARD}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-medium">Remove Guyde badge</span>
                      <span className="font-mono text-[12px] text-[#85858B]">{canRemoveWatermark ? "Pro active" : "Cloud Pro"}</span>
                    </div>
                    <p className="mt-1.5 text-[12px] leading-5 text-[#A1A1A6]">
                      {canRemoveWatermark ? "Enterprise license active via ee/ boundary." : "Community AGPL-3.0 shows a subtle badge. Set GUYDE_LICENSE_KEY or upgrade to Cloud Pro ($25/mo) to remove it."}
                    </p>
                  </div>
                  <button type="submit" disabled={saving} className={`h-9 w-full ${BTN_PRIMARY}`}>
                    <Save className="h-4 w-4" strokeWidth={1.5} /><span>{saving ? "Saving" : "Save demo settings"}</span>
                  </button>
                  <div className="border-t border-[rgba(237,237,237,0.08)] pt-4">
                    <button type="button" onClick={handleDeleteDemo} className={`flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-[#E5484D]/30 bg-[#E5484D]/10 text-[13px] font-medium text-[#E5484D] hover:bg-[#E5484D]/15 active:scale-[0.98] ${FOCUS}`}>
                      <Trash2 className="h-4 w-4" strokeWidth={1.5} /><span>Delete demo</span>
                    </button>
                  </div>
                </form>
              )}

              {inspectorTab === "analytics" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[13px] font-medium">Step funnel metrics</h3>
                    <button type="button" onClick={refreshAnalytics} className={`h-7 px-2.5 text-[12px] ${BTN_GHOST}`}>
                      <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} /><span>Refresh</span>
                    </button>
                  </div>
                  {analytics ? (
                    <>
                      <div className="grid grid-cols-2 gap-3">
                        {[
                          { label: "Unique views", value: String(analytics.totalViews), cls: "text-[#EDEDED]" },
                          { label: "Completion rate", value: `${analytics.completionRate.toFixed(1)}%`, cls: "text-[#4CC38A]" },
                          { label: "Completions", value: String(analytics.completions), cls: "text-[#EDEDED]" },
                          { label: "CTA clicks", value: String(analytics.ctaClicks), sub: `${analytics.ctaClickRate.toFixed(1)}% of views`, cls: "text-[#EDEDED]" },
                        ].map((m) => (
                          <div key={m.label} className={CARD}>
                            <p className="text-[12px] text-[#85858B]">{m.label}</p>
                            <p className={`mt-2 font-mono text-[24px] font-medium leading-none tabular-nums ${m.cls}`}>{m.value}</p>
                            {m.sub && <p className="mt-1 font-mono text-[11px] tabular-nums text-[#85858B]">{m.sub}</p>}
                          </div>
                        ))}
                      </div>
                      {analytics.totalViews === 0 ? (
                        <div className={`${CARD} text-center`}>
                          <p className="text-[13px] font-medium">No viewer sessions yet</p>
                          <p className="mt-1 text-[12px] leading-5 text-[#85858B]">Open the standalone player or embed this walkthrough to record live step-by-step drop-off.</p>
                        </div>
                      ) : (
                        <div className={`space-y-4 ${CARD}`}>
                          <p className="text-[13px] font-medium">Per-step retention and drop-off</p>
                          {analytics.steps.map((e) => (
                            <div key={e.stepId} className="space-y-1.5">
                              <div className="flex items-center justify-between gap-2 text-[12px]">
                                <span title={e.title} className="min-w-0 truncate"><span className="mr-1.5 font-mono tabular-nums text-[#85858B]">{e.stepIndex + 1}</span>{e.title}</span>
                                <span className="shrink-0 font-mono tabular-nums text-[#A1A1A6]">{e.reachedCount} · {e.retentionRate.toFixed(0)}%</span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#232325]">
                                <div className="guyde-progress h-full w-full origin-left rounded-full" style={{ transform: `scaleX(${Math.max(0, Math.min(1, e.retentionRate / 100))})`, backgroundColor: activeAccent }} />
                              </div>
                              {e.dropOffCount > 0 && <p className="font-mono text-[11px] tabular-nums text-[#85858B]">-{e.dropOffCount} dropped ({e.dropOffRate.toFixed(0)}% vs prev step)</p>}
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="text-[13px] text-[#85858B]">Loading analytics</p>
                  )}
                </div>
              )}

              {inspectorTab === "embed" && (
                <div className="space-y-4">
                  {embedSnippets.map((snip) => (
                    <div key={snip.title} className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[13px] font-medium">{snip.title}</span>
                        <CopyButton text={snip.code} label={snip.copyLabel} tone="graphite" />
                      </div>
                      <pre className="overflow-x-auto rounded-lg border border-[rgba(237,237,237,0.08)] bg-[#141415] p-3 font-mono text-[12px] leading-5 text-[#A1A1A6]">{snip.code}</pre>
                    </div>
                  ))}
                  <div className={`space-y-3 ${CARD}`}>
                    <div className="flex items-center gap-2 text-[13px] font-medium"><Chrome className="h-4 w-4 text-[#85858B]" strokeWidth={1.5} /><span>Chrome extension capture</span></div>
                    <ol className="list-decimal space-y-1.5 pl-4 text-[12px] leading-5 text-[#A1A1A6]">
                      <li>Open <code className="font-mono text-[#EDEDED]">chrome://extensions</code> and enable Developer mode.</li>
                      <li>Click Load unpacked and pick <code className="font-mono text-[#EDEDED]">/extension</code>.</li>
                      <li>Mint a token below and paste it with <code className="font-mono text-[#EDEDED]">{cleanOrigin}</code>.</li>
                      <li>Record clicks to import via <code className="font-mono text-[#EDEDED]">/api/demos/import-capture</code>.</li>
                    </ol>
                    <form onSubmit={handleCreateToken} className="flex gap-2 pt-1">
                      <input type="text" value={newTokenName} onChange={(e) => setNewTokenName(e.target.value)} placeholder="Token label" className="h-9 min-w-0 flex-1 rounded-lg border border-[rgba(237,237,237,0.08)] bg-[#141415] px-2.5 text-[16px] text-[#EDEDED] placeholder:text-[#85858B] focus:border-[#38BDF8] focus:outline-none sm:h-8 sm:text-[12px]" />
                      <button type="submit" className={`h-9 shrink-0 px-3 text-[12px] sm:h-8 ${BTN_PRIMARY}`}>
                        <KeyRound className="h-3.5 w-3.5" strokeWidth={1.5} /><span>Mint token</span>
                      </button>
                    </form>
                    {newlyCreatedToken && (
                      <div className="rounded-lg border border-[#4CC38A]/30 bg-[#4CC38A]/10 p-3">
                        <p className="text-[12px] font-medium text-[#4CC38A]">Copy now — shown once</p>
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <code className="min-w-0 truncate font-mono text-[12px]">{newlyCreatedToken}</code>
                          <CopyButton text={newlyCreatedToken} label="Copy" tone="graphite" />
                        </div>
                      </div>
                    )}
                    {tokens.length > 0 && (
                      <div className="space-y-2 pt-1">
                        {tokens.map((tok) => (
                          <div key={tok.id} className="flex items-center justify-between gap-2 rounded-lg border border-[rgba(237,237,237,0.08)] bg-[#141415] px-3 py-2 text-[12px]">
                            <div className="min-w-0"><p className="truncate font-medium">{tok.name}</p><p className="font-mono text-[11px] text-[#85858B]">{tok.token_prefix}</p></div>
                            <button
                              type="button" aria-label="Revoke token"
                              onClick={async () => { if (await apiJson(`/api/tokens/${tok.id}`, { method: "DELETE" })) { setTokens((p) => p.filter((t) => t.id !== tok.id)); flashStatus("Token revoked"); } }}
                              className={`shrink-0 rounded p-1 text-[#85858B] hover:bg-[#E5484D]/15 hover:text-[#E5484D] ${FOCUS}`}
                            ><Trash2 className="h-4 w-4" strokeWidth={1.5} /></button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {showNewDemoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F0F10]/80 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] backdrop-blur-sm">
          <form onSubmit={handleCreateDemo} className="w-full max-w-md rounded-2xl border border-[rgba(237,237,237,0.12)] bg-[#19191B] p-6">
            <h2 className="text-[16px] font-medium">Create interactive demo</h2>
            <p className="mt-1.5 text-[13px] leading-5 text-[#A1A1A6]">Starts with 2 ready-to-edit slides so you can position hotspots or upload screenshots immediately.</p>
            <div className="mt-4 space-y-4">
              <Field label="Title"><input type="text" required maxLength={120} value={newDemoTitle} onChange={(e) => setNewDemoTitle(e.target.value)} placeholder="Onboarding flow walkthrough" className={INPUT} /></Field>
              <Field label="Custom slug (optional)"><input type="text" autoCapitalize="none" autoCorrect="off" value={newDemoSlug} onChange={(e) => setNewDemoSlug(e.target.value.toLowerCase())} placeholder="onboarding-flow" className={`${INPUT} font-mono`} /></Field>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={() => setShowNewDemoModal(false)} className={`h-9 bg-[#232325] px-4 ${BTN_GHOST}`}>Cancel</button>
              <button type="submit" disabled={saving} className={`h-9 px-4 ${BTN_PRIMARY}`}>{saving ? "Creating" : "Create demo"}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
