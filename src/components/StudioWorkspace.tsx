"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Check,
  Chrome,
  Code2,
  Crosshair,
  ExternalLink,
  Eye,
  KeyRound,
  Layers,
  Lock,
  Plus,
  RefreshCw,
  Save,
  Settings,
  Sliders,
  Trash2,
  Upload,
} from "lucide-react";
import type {
  ApiTokenSummary,
  DemoFunnelAnalytics,
  DemoStep,
  DemoSummary,
  DemoWithSteps,
  HighlightShape,
  TooltipPlacement,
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

const ACCENT_PRESETS = [
  "#38BDF8",
  "#4CC38A",
  "#F59E0B",
  "#E5484D",
  "#A78BFA",
  "#EDEDED",
];

type InspectorTab = "step" | "settings" | "analytics" | "embed";

interface StudioWorkspaceProps {
  initialDemos: DemoSummary[];
  initialActiveDemo: DemoWithSteps | null;
  initialAnalytics: DemoFunnelAnalytics | null;
  appOrigin: string;
}

export function StudioWorkspace({
  initialDemos,
  initialActiveDemo,
  initialAnalytics,
  appOrigin,
}: StudioWorkspaceProps) {
  const router = useRouter();
  const [demos, setDemos] = useState<DemoSummary[]>(initialDemos);
  const [demo, setDemo] = useState<DemoWithSteps | null>(initialActiveDemo);
  const [selectedStepId, setSelectedStepId] = useState<string>(
    initialActiveDemo?.steps[0]?.id ?? ""
  );
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("step");
  const [canvasMode, setCanvasMode] = useState<"edit" | "preview">("edit");
  const [analytics, setAnalytics] = useState<DemoFunnelAnalytics | null>(initialAnalytics);
  const [tokens, setTokens] = useState<ApiTokenSummary[]>([]);
  const [newlyCreatedToken, setNewlyCreatedToken] = useState<string | null>(null);
  const [newTokenName, setNewTokenName] = useState("Chrome Extension");

  // Auth state
  const [authReady, setAuthReady] = useState(false);
  const [needsPassword, setNeedsPassword] = useState(false);
  const [studioPassword, setStudioPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [canRemoveWatermark, setCanRemoveWatermark] = useState(false);

  // UI feedback
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [showNewDemoModal, setShowNewDemoModal] = useState(false);
  const [newDemoTitle, setNewDemoTitle] = useState("");
  const [newDemoSlug, setNewDemoSlug] = useState("");

  // Hotspot dragging
  const stageRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const addStepFileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  // Editable demo settings buffer
  const [settingsForm, setSettingsForm] = useState({
    title: initialActiveDemo?.title ?? "",
    slug: initialActiveDemo?.slug ?? "",
    description: initialActiveDemo?.description ?? "",
    accent_color: initialActiveDemo?.accent_color ?? "#38BDF8",
    cta_title: initialActiveDemo?.cta_title ?? "",
    cta_description: initialActiveDemo?.cta_description ?? "",
    cta_button_label: initialActiveDemo?.cta_button_label ?? "",
    cta_url: initialActiveDemo?.cta_url ?? "",
  });

  const activeStep: DemoStep | null =
    demo?.steps.find((s) => s.id === selectedStepId) ?? demo?.steps[0] ?? null;

  const activeAccent = demo?.accent_color || "#38BDF8";

  const flashStatus = useCallback((msg: string) => {
    setErrorMessage(null);
    setStatusMessage(msg);
    setTimeout(() => {
      setStatusMessage((prev) => (prev === msg ? null : prev));
    }, 2400);
  }, []);

  const flashError = useCallback((msg: string) => {
    setStatusMessage(null);
    setErrorMessage(msg);
  }, []);

  useEffect(() => {
    if (!demo) return;
    setSettingsForm({
      title: demo.title,
      slug: demo.slug,
      description: demo.description,
      accent_color: demo.accent_color,
      cta_title: demo.cta_title,
      cta_description: demo.cta_description,
      cta_button_label: demo.cta_button_label,
      cta_url: demo.cta_url,
    });
    if (!demo.steps.some((s) => s.id === selectedStepId)) {
      setSelectedStepId(demo.steps[0]?.id ?? "");
    }
  }, [demo, selectedStepId]);

  useEffect(() => {
    let cancelled = false;
    async function initSession() {
      try {
        const res = await fetch("/api/auth/session");
        const data = await res.json();
        if (cancelled) return;
        setCanRemoveWatermark(Boolean(data.features?.removeWatermark));

        if (data.authenticated) {
          setAuthReady(true);
          return;
        }
        if (data.passwordRequired) {
          setNeedsPassword(true);
          return;
        }
        const postRes = await fetch("/api/auth/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        });
        if (!cancelled && postRes.ok) {
          setAuthReady(true);
        }
      } catch {
        if (!cancelled) setAuthReady(true);
      }
    }
    initSession();
    return () => {
      cancelled = true;
    };
  }, []);

  const loadTokens = useCallback(async () => {
    try {
      const res = await fetch("/api/tokens");
      if (res.ok) {
        const data = await res.json();
        setTokens(data.tokens ?? []);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (authReady && inspectorTab === "embed") {
      loadTokens();
    }
  }, [authReady, inspectorTab, loadTokens]);

  const refreshAnalytics = useCallback(async () => {
    if (!demo) return;
    try {
      const res = await fetch(`/api/demos/${demo.id}/analytics`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setAnalytics(data.analytics ?? null);
      }
    } catch {
      // ignore
    }
  }, [demo]);

  useEffect(() => {
    if (inspectorTab === "analytics") {
      refreshAnalytics();
    }
  }, [inspectorTab, refreshAnalytics]);

  const refreshDemoList = useCallback(async () => {
    const res = await fetch("/api/demos", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setDemos(data.demos ?? []);
    }
  }, []);

  const handlePasswordUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const res = await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: studioPassword }),
    });
    if (res.ok) {
      setNeedsPassword(false);
      setAuthReady(true);
    } else {
      const data = await res.json().catch(() => ({}));
      setAuthError(data.error || "Invalid password");
    }
  };

  const persistStepPatch = useCallback(
    async (stepId: string, patch: Partial<DemoStep>, quiet = false) => {
      if (!demo) return;
      setSaving(true);
      try {
        const res = await fetch(`/api/demos/${demo.id}/steps/${stepId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        });
        const data = await res.json();
        if (!res.ok) {
          flashError(data.error || "Failed to update step");
          return;
        }
        setDemo((prev) =>
          prev
            ? {
                ...prev,
                steps: prev.steps.map((s) => (s.id === stepId ? data.step : s)),
              }
            : prev
        );
        if (!quiet) flashStatus("Step saved");
      } finally {
        setSaving(false);
      }
    },
    [demo, flashError, flashStatus]
  );

  const patchStepLocal = useCallback((stepId: string, patch: Partial<DemoStep>) => {
    setDemo((prev) =>
      prev
        ? {
            ...prev,
            steps: prev.steps.map((s) => (s.id === stepId ? { ...s, ...patch } : s)),
          }
        : prev
    );
  }, []);

  const computeCoordsFromPointer = useCallback((clientX: number, clientY: number) => {
    const el = stageRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const x = clampHotspotCoord(((clientX - rect.left) / rect.width) * 100);
    const y = clampHotspotCoord(((clientY - rect.top) / rect.height) * 100);
    return { x, y };
  }, []);

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (canvasMode !== "edit" || !activeStep) return;
    const coords = computeCoordsFromPointer(e.clientX, e.clientY);
    if (!coords) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    patchStepLocal(activeStep.id, { hotspot_x: coords.x, hotspot_y: coords.y });
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !activeStep) return;
    const coords = computeCoordsFromPointer(e.clientX, e.clientY);
    if (!coords) return;
    patchStepLocal(activeStep.id, { hotspot_x: coords.x, hotspot_y: coords.y });
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !activeStep) return;
    setDragging(false);
    const coords = computeCoordsFromPointer(e.clientX, e.clientY);
    const finalX = coords ? coords.x : activeStep.hotspot_x;
    const finalY = coords ? coords.y : activeStep.hotspot_y;
    patchStepLocal(activeStep.id, { hotspot_x: finalX, hotspot_y: finalY });
    persistStepPatch(activeStep.id, { hotspot_x: finalX, hotspot_y: finalY });
  };

  const uploadScreenshotFile = async (file: File): Promise<string | null> => {
    setUploading(true);
    setErrorMessage(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/uploads", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        flashError(data.error || "Upload failed");
        return null;
      }
      return data.url as string;
    } finally {
      setUploading(false);
    }
  };

  const handleReplaceSlideUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !activeStep) return;
    const url = await uploadScreenshotFile(file);
    if (url) {
      patchStepLocal(activeStep.id, { image_url: url });
      await persistStepPatch(activeStep.id, { image_url: url });
      flashStatus("Screenshot uploaded");
    }
  };

  const handleAddStepWithImage = async (imageUrl: string, title?: string) => {
    if (!demo) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/demos/${demo.id}/steps`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title || `Step ${demo.steps.length + 1}: Highlight key action`,
          description: "Click anywhere on this slide to place the hotspot pin.",
          image_url: imageUrl,
          hotspot_x: 50,
          hotspot_y: 50,
          zoom: 1.2,
          tooltip_placement: "auto",
          highlight_shape: "pulse",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        flashError(data.error || "Failed to add step");
        return;
      }
      setDemo((prev) => (prev ? { ...prev, steps: [...prev.steps, data.step] } : prev));
      setSelectedStepId(data.step.id);
      flashStatus("Step added");
      refreshDemoList();
    } finally {
      setSaving(false);
    }
  };

  const handleAddStepFromUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const url = await uploadScreenshotFile(file);
    if (url) {
      const cleanTitle = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").slice(0, 80);
      await handleAddStepWithImage(url, cleanTitle || undefined);
    }
  };

  const handleDeleteStep = async (stepId: string) => {
    if (!demo || demo.steps.length <= 1) {
      flashError("A demo must have at least one step");
      return;
    }
    const res = await fetch(`/api/demos/${demo.id}/steps/${stepId}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      flashError(data.error || "Could not delete step");
      return;
    }
    const remaining = demo.steps
      .filter((s) => s.id !== stepId)
      .map((s, idx) => ({ ...s, position: idx }));
    setDemo({ ...demo, steps: remaining });
    if (selectedStepId === stepId) {
      setSelectedStepId(remaining[0]?.id ?? "");
    }
    flashStatus("Step deleted");
    refreshDemoList();
  };

  const handleMoveStep = async (index: number, direction: -1 | 1) => {
    if (!demo) return;
    const target = index + direction;
    if (target < 0 || target >= demo.steps.length) return;
    const reordered = [...demo.steps];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(target, 0, moved);
    const stepIds = reordered.map((s) => s.id);

    setDemo({
      ...demo,
      steps: reordered.map((s, idx) => ({ ...s, position: idx })),
    });

    const res = await fetch(`/api/demos/${demo.id}/steps`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stepIds }),
    });
    if (res.ok) {
      const data = await res.json();
      setDemo((prev) => (prev ? { ...prev, steps: data.steps } : prev));
      flashStatus("Order saved");
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!demo) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/demos/${demo.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settingsForm),
      });
      const data = await res.json();
      if (!res.ok) {
        flashError(data.error || "Failed to save settings");
        return;
      }
      setDemo(data.demo);
      flashStatus("Demo settings saved");
      refreshDemoList();
    } finally {
      setSaving(false);
    }
  };

  const handleCreateDemo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDemoTitle.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/demos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newDemoTitle.trim(),
          slug: newDemoSlug.trim() || undefined,
          use_sample_slides: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        flashError(data.error || "Failed to create demo");
        return;
      }
      setShowNewDemoModal(false);
      setNewDemoTitle("");
      setNewDemoSlug("");
      setDemo(data.demo);
      setSelectedStepId(data.demo.steps[0]?.id ?? "");
      await refreshDemoList();
      router.push(`/studio/${data.demo.id}`);
      flashStatus("New demo created");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteDemo = async () => {
    if (!demo) return;
    const res = await fetch(`/api/demos/${demo.id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      flashError(data.error || "Failed to delete demo");
      return;
    }
    const nextList = demos.filter((d) => d.id !== demo.id);
    setDemos(nextList);
    if (nextList[0]) {
      router.push(`/studio/${nextList[0].id}`);
    } else {
      setDemo(null);
    }
    flashStatus("Demo deleted");
  };

  const handleCreateToken = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/tokens", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newTokenName.trim() || "Chrome Extension" }),
    });
    const data = await res.json();
    if (!res.ok) {
      flashError(data.error || "Could not create API token");
      return;
    }
    setNewlyCreatedToken(data.rawToken);
    setTokens((prev) => [data.token, ...prev]);
    flashStatus("API token minted");
  };

  const handleDeleteToken = async (tokenId: string) => {
    const res = await fetch(`/api/tokens/${tokenId}`, { method: "DELETE" });
    if (res.ok) {
      setTokens((prev) => prev.filter((t) => t.id !== tokenId));
      flashStatus("Token revoked");
    }
  };

  if (needsPassword) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#141415] p-6 text-[#EDEDED]">
        <form
          onSubmit={handlePasswordUnlock}
          className="w-full max-w-sm rounded-2xl border border-[rgba(237,237,237,0.08)] bg-[#19191B] p-8"
        >
          <div className="mb-4 flex items-center gap-3">
            <Lock className="h-4 w-4 text-[#85858B]" strokeWidth={1.5} />
            <h1 className="text-[18px] font-medium text-[#EDEDED]">Unlock Guyde Studio</h1>
          </div>
          <p className="mb-4 text-[13px] leading-5 text-[#A1A1A6]">
            This self-hosted instance is protected by{" "}
            <code className="font-mono text-[#EDEDED]">GUYDE_STUDIO_PASSWORD</code>.
          </p>
          <input
            type="password"
            value={studioPassword}
            onChange={(e) => setStudioPassword(e.target.value)}
            placeholder="Studio password"
            className="h-10 w-full rounded-lg border border-[rgba(237,237,237,0.1)] bg-[#232325] px-3 text-[14px] text-[#EDEDED] placeholder:text-[#85858B] focus:border-[#38BDF8] focus:outline-none"
          />
          {authError && <p className="mt-2 text-[12px] text-[#E5484D]">{authError}</p>}
          <button
            type="submit"
            className="mt-4 h-10 w-full rounded-lg bg-[#EDEDED] text-[14px] font-medium text-[#0F0F10] transition-[background-color,transform] duration-150 hover:bg-white active:scale-[0.98]"
          >
            Sign in
          </button>
        </form>
      </div>
    );
  }

  const cleanOrigin = appOrigin.replace(/\/$/, "");
  const iframeSnippet = demo
    ? `<iframe\n  src="${cleanOrigin}/embed/${demo.slug}"\n  title="${demo.title.replace(/"/g, "&quot;")}"\n  width="100%"\n  height="620"\n  style="border:0;border-radius:14px;overflow:hidden;"\n  allow="clipboard-write; fullscreen"\n  loading="lazy"\n></iframe>`
    : "";
  const scriptSnippet = demo
    ? `<div data-guyde-demo="${demo.slug}" data-guyde-height="620"></div>\n<script src="${cleanOrigin}/embed.js" async></script>`
    : "";

  return (
    <div className="flex min-h-screen flex-col bg-[#141415] text-[#EDEDED]">
      {/* Studio Top Bar — Graphite Dark #0F0F10 */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-[rgba(237,237,237,0.08)] bg-[#0F0F10] px-4">
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/" className="shrink-0 transition-opacity duration-150 hover:opacity-85">
            <GuydeLogo size={20} tone="graphite" />
          </Link>
          <span className="h-4 w-px bg-[rgba(237,237,237,0.08)]" />

          {/* Demo Selector */}
          <select
            aria-label="Select demo"
            value={demo?.id ?? ""}
            onChange={(e) => {
              if (e.target.value) router.push(`/studio/${e.target.value}`);
            }}
            className="h-8 max-w-[240px] truncate rounded-lg border border-[rgba(237,237,237,0.08)] bg-[#19191B] px-3 text-[13px] font-medium text-[#EDEDED] focus:border-[#38BDF8] focus:outline-none"
          >
            {demos.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title} ({item.step_count} steps)
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowNewDemoModal(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[rgba(237,237,237,0.08)] bg-[#19191B] px-3 text-[13px] font-medium text-[#A1A1A6] transition-colors duration-150 hover:border-[rgba(237,237,237,0.16)] hover:text-[#EDEDED]"
          >
            <Plus className="h-4 w-4 text-[#85858B]" strokeWidth={1.5} />
            <span>New demo</span>
          </button>
        </div>

        {/* Center Edit / Preview Segmented Switch */}
        <div className="hidden items-center rounded-[10px] border border-[rgba(237,237,237,0.08)] bg-[#19191B] p-0.5 sm:flex">
          <button
            type="button"
            onClick={() => setCanvasMode("edit")}
            className={`inline-flex h-7 items-center gap-2 rounded-lg px-3 text-[13px] font-medium transition-colors duration-150 ${
              canvasMode === "edit"
                ? "bg-[#232325] text-[#EDEDED] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                : "text-[#85858B] hover:text-[#EDEDED]"
            }`}
          >
            <Crosshair
              className={`h-4 w-4 ${canvasMode === "edit" ? "text-[#38BDF8]" : "text-[#85858B]"}`}
              strokeWidth={1.5}
            />
            <span>Hotspot canvas</span>
          </button>
          <button
            type="button"
            onClick={() => setCanvasMode("preview")}
            className={`inline-flex h-7 items-center gap-2 rounded-lg px-3 text-[13px] font-medium transition-colors duration-150 ${
              canvasMode === "preview"
                ? "bg-[#232325] text-[#EDEDED] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                : "text-[#85858B] hover:text-[#EDEDED]"
            }`}
          >
            <Eye
              className={`h-4 w-4 ${canvasMode === "preview" ? "text-[#38BDF8]" : "text-[#85858B]"}`}
              strokeWidth={1.5}
            />
            <span>Live player</span>
          </button>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2">
          {statusMessage && (
            <span className="hidden items-center gap-1.5 font-mono text-[12px] text-[#4CC38A] md:inline-flex">
              <Check className="h-4 w-4" strokeWidth={1.5} />
              <span>{statusMessage}</span>
            </span>
          )}
          {errorMessage && (
            <span className="hidden font-mono text-[12px] text-[#E5484D] md:inline-flex">
              {errorMessage}
            </span>
          )}
          {demo && (
            <>
              <button
                type="button"
                onClick={() => setInspectorTab("embed")}
                className="inline-flex h-8 items-center gap-2 rounded-lg border border-[rgba(237,237,237,0.08)] bg-[#19191B] px-3 text-[13px] font-medium text-[#EDEDED] transition-colors duration-150 hover:border-[rgba(237,237,237,0.16)] hover:bg-[#232325]"
              >
                <Code2 className="h-4 w-4 text-[#85858B]" strokeWidth={1.5} />
                <span>Embed</span>
              </button>
              <Link
                href={`/d/${demo.slug}`}
                target="_blank"
                className="inline-flex h-8 items-center gap-2 rounded-lg bg-[#EDEDED] px-3 text-[13px] font-medium text-[#0F0F10] transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-white active:scale-[0.98]"
              >
                <span>Open player</span>
                <ExternalLink className="h-4 w-4" strokeWidth={1.5} />
              </Link>
            </>
          )}
        </div>
      </header>

      {/* Main 3-Column Studio Body — 256px sidebar / fluid neutral canvas / 320px inspector */}
      {!demo ? (
        <div className="flex flex-1 flex-col items-center justify-center p-12 text-center">
          <p className="text-[14px] text-[#A1A1A6]">No demos found in your workspace.</p>
          <button
            type="button"
            onClick={() => setShowNewDemoModal(true)}
            className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-[#EDEDED] px-4 text-[14px] font-medium text-[#0F0F10] transition-[background-color,transform] duration-150 hover:bg-white active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            <span>Create your first demo</span>
          </button>
        </div>
      ) : (
        <div className="grid flex-1 grid-cols-1 lg:grid-cols-[256px_1fr_320px]">
          {/* LEFT RAIL: Steps Filmstrip (#0F0F10, 256px) */}
          <aside className="flex flex-col border-b border-[rgba(237,237,237,0.08)] bg-[#0F0F10] lg:border-b-0 lg:border-r">
            <div className="flex h-12 items-center justify-between border-b border-[rgba(237,237,237,0.08)] px-3">
              <div className="flex items-center gap-1.5 text-[13px] font-medium text-[#A1A1A6]">
                <Layers className="h-4 w-4 text-[#85858B]" strokeWidth={1.5} />
                <span>Steps</span>
                <span className="font-mono text-[12px] tabular-nums text-[#85858B]">
                  {demo.steps.length}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <input
                  ref={addStepFileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleAddStepFromUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => addStepFileInputRef.current?.click()}
                  disabled={uploading}
                  title="Upload screenshot as new step"
                  className="inline-flex h-7 items-center gap-1 rounded-md border border-[rgba(237,237,237,0.08)] bg-[#19191B] px-2 text-[12px] font-medium text-[#A1A1A6] transition-colors duration-150 hover:border-[rgba(237,237,237,0.16)] hover:text-[#EDEDED]"
                >
                  <Upload className="h-3.5 w-3.5 text-[#85858B]" strokeWidth={1.5} />
                  <span>Upload</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleAddStepWithImage(
                      SAMPLE_SLIDES[demo.steps.length % SAMPLE_SLIDES.length].url
                    )
                  }
                  title="Add sample slide step"
                  className="inline-flex h-7 items-center gap-1 rounded-md border border-[rgba(237,237,237,0.08)] bg-[#232325] px-2 text-[12px] font-medium text-[#EDEDED] transition-colors duration-150 hover:border-[rgba(237,237,237,0.18)]"
                >
                  <Plus className="h-3.5 w-3.5 text-[#A1A1A6]" strokeWidth={1.5} />
                  <span>Slide</span>
                </button>
              </div>
            </div>

            <div className="max-h-[320px] flex-1 space-y-2 overflow-y-auto p-3 lg:max-h-[calc(100vh-104px)]">
              {demo.steps.map((step, idx) => {
                const isSelected = activeStep?.id === step.id;
                return (
                  <div
                    key={step.id}
                    onClick={() => setSelectedStepId(step.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") setSelectedStepId(step.id);
                    }}
                    className={`group cursor-pointer rounded-xl border p-2 transition-colors duration-150 ${
                      isSelected
                        ? "border-[rgba(56,189,248,0.45)] bg-[#232325] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                        : "border-[rgba(237,237,237,0.08)] bg-[#19191B] hover:border-[rgba(237,237,237,0.14)]"
                    }`}
                  >
                    {/* Nested radius: outer 12px - padding 8px = 4px (rounded-[6px]) */}
                    <div className="relative aspect-[16/10] overflow-hidden rounded-md bg-[#0F0F10]">
                      <img
                        src={step.image_url}
                        alt={step.title}
                        className="h-full w-full object-cover"
                      />
                      <span
                        className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#EDEDED]"
                        style={{
                          left: `${step.hotspot_x}%`,
                          top: `${step.hotspot_y}%`,
                          backgroundColor: activeAccent,
                        }}
                      />
                      <span className="absolute left-1.5 top-1.5 rounded bg-[#0F0F10]/85 px-1.5 py-0.5 font-mono text-[11px] leading-none tabular-nums text-[#EDEDED]">
                        {idx + 1}
                      </span>
                      {step.zoom > 1.05 && (
                        <span className="absolute right-1.5 top-1.5 rounded bg-[#0F0F10]/85 px-1.5 py-0.5 font-mono text-[11px] leading-none tabular-nums text-[#A1A1A6]">
                          {step.zoom.toFixed(1)}x
                        </span>
                      )}
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-2">
                      <p className="truncate text-[13px] font-normal text-[#EDEDED]">
                        {step.title}
                      </p>
                      <div className="flex shrink-0 items-center gap-0.5 opacity-75 transition-opacity duration-150 group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMoveStep(idx, -1);
                          }}
                          disabled={idx === 0}
                          aria-label="Move step up"
                          className="rounded p-1 text-[#85858B] transition-colors duration-150 hover:bg-[rgba(237,237,237,0.08)] hover:text-[#EDEDED] disabled:opacity-25"
                        >
                          <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMoveStep(idx, 1);
                          }}
                          disabled={idx === demo.steps.length - 1}
                          aria-label="Move step down"
                          className="rounded p-1 text-[#85858B] transition-colors duration-150 hover:bg-[rgba(237,237,237,0.08)] hover:text-[#EDEDED] disabled:opacity-25"
                        >
                          <ArrowDown className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteStep(step.id);
                          }}
                          aria-label="Delete step"
                          className="rounded p-1 text-[#85858B] transition-colors duration-150 hover:bg-[#E5484D]/15 hover:text-[#E5484D]"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>

          {/* CENTER STAGE: Pure Neutral Graphite Dark Canvas (#141415, zero gridlines) */}
          <section className="flex flex-col bg-[#141415] p-6">
            {canvasMode === "preview" ? (
              <div className="mx-auto w-full max-w-4xl">
                <DemoPlayer
                  demo={demo}
                  trackAnalytics={false}
                  tone="graphite"
                  initialStepIndex={Math.max(
                    0,
                    demo.steps.findIndex((s) => s.id === activeStep?.id)
                  )}
                />
              </div>
            ) : activeStep ? (
              <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
                {/* Optical Stage Coordinate HUD */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[rgba(237,237,237,0.08)] bg-[#19191B] px-4 py-2.5 text-[13px]">
                  <div className="flex items-center gap-2 text-[#A1A1A6]">
                    <Crosshair className="h-4 w-4 text-[#85858B]" strokeWidth={1.5} />
                    <span>Click or drag on the slide to position the hotspot</span>
                  </div>
                  <div className="flex items-center gap-4 font-mono text-[12px] tabular-nums">
                    <span className="text-[#EDEDED]">
                      {activeStep.hotspot_x.toFixed(1)}% · {activeStep.hotspot_y.toFixed(1)}%
                    </span>
                    <span className="text-[#38BDF8]">
                      {activeStep.zoom.toFixed(2)}x
                    </span>
                  </div>
                </div>

                {/* Click-to-place Slide Stage */}
                <div
                  ref={stageRef}
                  onPointerDown={handleStagePointerDown}
                  onPointerMove={handleStagePointerMove}
                  onPointerUp={handleStagePointerUp}
                  data-testid="studio-canvas"
                  className="relative aspect-[16/10] w-full cursor-crosshair select-none touch-none overflow-hidden rounded-2xl border border-[rgba(237,237,237,0.1)] bg-[#0F0F10]"
                >
                  <img
                    src={activeStep.image_url}
                    alt={activeStep.title}
                    draggable={false}
                    className="pointer-events-none h-full w-full object-cover"
                  />

                  {/* Optical crosshair guide lines while dragging */}
                  {dragging && (
                    <>
                      <div
                        className="pointer-events-none absolute inset-y-0 w-px bg-[#38BDF8]/50"
                        style={{ left: `${activeStep.hotspot_x}%` }}
                      />
                      <div
                        className="pointer-events-none absolute inset-x-0 h-px bg-[#38BDF8]/50"
                        style={{ top: `${activeStep.hotspot_y}%` }}
                      />
                    </>
                  )}

                  {/* Precision Static Reticle Marker on Edit Canvas */}
                  <div
                    className="pointer-events-none absolute z-10"
                    style={{
                      left: `${activeStep.hotspot_x}%`,
                      top: `${activeStep.hotspot_y}%`,
                    }}
                  >
                    <span
                      className="absolute left-0 top-0 h-9 w-9 -translate-x-1/2 -translate-y-1/2 rounded-full border"
                      style={{
                        borderColor: `${activeAccent}99`,
                      }}
                    />
                    <span
                      className="relative block h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#EDEDED]"
                      style={{ backgroundColor: activeAccent }}
                    />
                  </div>

                  {/* Quiet Tooltip Preview Overlay */}
                  <div className="pointer-events-none absolute bottom-4 right-4 z-10 max-w-[272px] rounded-xl border border-[rgba(237,237,237,0.12)] bg-[#19191B]/95 p-4 backdrop-blur-sm">
                    <p
                      className="font-mono text-[12px] font-normal"
                      style={{ color: activeAccent }}
                    >
                      Tooltip preview · {activeStep.tooltip_placement}
                    </p>
                    <p className="mt-1.5 text-[13px] font-medium text-[#EDEDED]">
                      {activeStep.title}
                    </p>
                    {activeStep.description && (
                      <p className="mt-1 line-clamp-2 text-[12px] leading-5 text-[#A1A1A6]">
                        {activeStep.description}
                      </p>
                    )}
                  </div>
                </div>

                {/* Quick Sample Slide Switcher Strip */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[rgba(237,237,237,0.08)] bg-[#19191B] px-4 py-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-2 text-[12px] text-[#85858B]">Quick slide</span>
                    {SAMPLE_SLIDES.map((sample) => {
                      const isCurrent = activeStep.image_url === sample.url;
                      return (
                        <button
                          key={sample.url}
                          type="button"
                          onClick={() => {
                            patchStepLocal(activeStep.id, { image_url: sample.url });
                            persistStepPatch(activeStep.id, { image_url: sample.url });
                          }}
                          className={`h-7 rounded-md px-2.5 font-mono text-[12px] transition-colors duration-150 ${
                            isCurrent
                              ? "border border-[rgba(56,189,248,0.4)] bg-[#232325] text-[#EDEDED]"
                              : "border border-transparent bg-[#232325]/60 text-[#A1A1A6] hover:text-[#EDEDED]"
                          }`}
                        >
                          {sample.label}
                        </button>
                      );
                    })}
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleReplaceSlideUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="inline-flex h-8 items-center gap-2 rounded-lg border border-[rgba(237,237,237,0.08)] bg-[#232325] px-3 text-[12px] font-medium text-[#EDEDED] transition-colors duration-150 hover:border-[rgba(237,237,237,0.18)]"
                  >
                    <Upload className="h-4 w-4 text-[#85858B]" strokeWidth={1.5} />
                    <span>{uploading ? "Uploading" : "Replace image"}</span>
                  </button>
                </div>
              </div>
            ) : null}
          </section>

          {/* RIGHT INSPECTOR PANEL (#0F0F10, 320px) */}
          <aside className="flex flex-col border-t border-[rgba(237,237,237,0.08)] bg-[#0F0F10] lg:border-l lg:border-t-0">
            {/* Inspector Tabs */}
            <div className="grid h-12 grid-cols-4 border-b border-[rgba(237,237,237,0.08)] bg-[#0F0F10]">
              {(
                [
                  { id: "step", label: "Step", icon: Sliders },
                  { id: "settings", label: "Demo", icon: Settings },
                  { id: "analytics", label: "Funnel", icon: BarChart3 },
                  { id: "embed", label: "Embed", icon: Code2 },
                ] as const
              ).map(({ id, label, icon: Icon }) => {
                const isActive = inspectorTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setInspectorTab(id)}
                    className={`flex items-center justify-center gap-1 border-b-2 px-1 text-[12px] font-medium transition-colors duration-150 ${
                      isActive
                        ? "border-[#38BDF8] bg-[#19191B] text-[#EDEDED]"
                        : "border-transparent text-[#85858B] hover:text-[#EDEDED]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            <div className="max-h-[calc(100vh-104px)] flex-1 space-y-6 overflow-y-auto p-4">
              {/* TAB 1: STEP EDITOR */}
              {inspectorTab === "step" && activeStep && (
                <div className="space-y-4">
                  <div>
                    <label className="mb-1.5 block text-[12px] font-normal text-[#A1A1A6]">
                      Tooltip title
                    </label>
                    <input
                      type="text"
                      value={activeStep.title}
                      onChange={(e) => patchStepLocal(activeStep.id, { title: e.target.value })}
                      onBlur={() => persistStepPatch(activeStep.id, { title: activeStep.title })}
                      className="h-9 w-full rounded-lg border border-[rgba(237,237,237,0.08)] bg-[#19191B] px-3 text-[13px] text-[#EDEDED] focus:border-[#38BDF8] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-[12px] font-normal text-[#A1A1A6]">
                      Tooltip description
                    </label>
                    <textarea
                      rows={3}
                      value={activeStep.description}
                      onChange={(e) =>
                        patchStepLocal(activeStep.id, { description: e.target.value })
                      }
                      onBlur={() =>
                        persistStepPatch(activeStep.id, { description: activeStep.description })
                      }
                      className="w-full rounded-lg border border-[rgba(237,237,237,0.08)] bg-[#19191B] px-3 py-2 text-[13px] leading-5 text-[#EDEDED] focus:border-[#38BDF8] focus:outline-none"
                    />
                  </div>

                  {/* Zoom Slider */}
                  <div className="rounded-xl border border-[rgba(237,237,237,0.08)] bg-[#19191B] p-4">
                    <div className="mb-2 flex items-center justify-between">
                      <label className="text-[12px] font-normal text-[#A1A1A6]">
                        Zoom on hotspot
                      </label>
                      <span className="font-mono text-[12px] font-medium tabular-nums text-[#38BDF8]">
                        {activeStep.zoom.toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min="1"
                      max="3"
                      step="0.05"
                      value={activeStep.zoom}
                      onChange={(e) => {
                        const z = clampZoom(parseFloat(e.target.value));
                        patchStepLocal(activeStep.id, { zoom: z });
                      }}
                      onMouseUp={() => persistStepPatch(activeStep.id, { zoom: activeStep.zoom })}
                      onTouchEnd={() => persistStepPatch(activeStep.id, { zoom: activeStep.zoom })}
                      className="w-full accent-[#38BDF8]"
                    />
                    <div className="mt-1.5 flex justify-between font-mono text-[11px] tabular-nums text-[#85858B]">
                      <span>1.0x Full</span>
                      <span>1.6x Focus</span>
                      <span>3.0x Macro</span>
                    </div>
                  </div>

                  {/* Coordinates Direct Inputs */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1.5 block text-[12px] font-normal text-[#A1A1A6]">
                        Hotspot X (%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={0.5}
                        value={activeStep.hotspot_x}
                        onChange={(e) => {
                          const x = clampHotspotCoord(parseFloat(e.target.value));
                          patchStepLocal(activeStep.id, { hotspot_x: x });
                        }}
                        onBlur={() =>
                          persistStepPatch(activeStep.id, { hotspot_x: activeStep.hotspot_x })
                        }
                        className="h-9 w-full rounded-lg border border-[rgba(237,237,237,0.08)] bg-[#19191B] px-3 font-mono text-[13px] tabular-nums text-[#EDEDED] focus:border-[#38BDF8] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-[12px] font-normal text-[#A1A1A6]">
                        Hotspot Y (%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={0.5}
                        value={activeStep.hotspot_y}
                        onChange={(e) => {
                          const y = clampHotspotCoord(parseFloat(e.target.value));
                          patchStepLocal(activeStep.id, { hotspot_y: y });
                        }}
                        onBlur={() =>
                          persistStepPatch(activeStep.id, { hotspot_y: activeStep.hotspot_y })
                        }
                        className="h-9 w-full rounded-lg border border-[rgba(237,237,237,0.08)] bg-[#19191B] px-3 font-mono text-[13px] tabular-nums text-[#EDEDED] focus:border-[#38BDF8] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Tooltip Placement */}
                  <div>
                    <label className="mb-1.5 block text-[12px] font-normal text-[#A1A1A6]">
                      Tooltip placement
                    </label>
                    <div className="grid grid-cols-5 gap-1">
                      {(["auto", "top", "bottom", "left", "right"] as TooltipPlacement[]).map(
                        (placement) => {
                          const isSelected = activeStep.tooltip_placement === placement;
                          return (
                            <button
                              key={placement}
                              type="button"
                              onClick={() => {
                                patchStepLocal(activeStep.id, { tooltip_placement: placement });
                                persistStepPatch(activeStep.id, { tooltip_placement: placement });
                              }}
                              className={`h-8 rounded-md text-[12px] font-medium capitalize transition-colors duration-150 ${
                                isSelected
                                  ? "border border-[rgba(56,189,248,0.45)] bg-[#232325] text-[#EDEDED]"
                                  : "border border-[rgba(237,237,237,0.08)] bg-[#19191B] text-[#85858B] hover:text-[#EDEDED]"
                              }`}
                            >
                              {placement}
                            </button>
                          );
                        }
                      )}
                    </div>
                  </div>

                  {/* Hotspot Style */}
                  <div>
                    <label className="mb-1.5 block text-[12px] font-normal text-[#A1A1A6]">
                      Hotspot style
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {(["pulse", "ring", "beacon"] as HighlightShape[]).map((shape) => {
                        const isSelected = activeStep.highlight_shape === shape;
                        return (
                          <button
                            key={shape}
                            type="button"
                            onClick={() => {
                              patchStepLocal(activeStep.id, { highlight_shape: shape });
                              persistStepPatch(activeStep.id, { highlight_shape: shape });
                            }}
                            className={`h-8 rounded-lg text-[12px] font-medium capitalize transition-colors duration-150 ${
                              isSelected
                                ? "border border-[rgba(56,189,248,0.45)] bg-[#232325] text-[#EDEDED]"
                                : "border border-[rgba(237,237,237,0.08)] bg-[#19191B] text-[#85858B] hover:text-[#EDEDED]"
                            }`}
                          >
                            {shape}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      persistStepPatch(activeStep.id, {
                        title: activeStep.title,
                        description: activeStep.description,
                        hotspot_x: activeStep.hotspot_x,
                        hotspot_y: activeStep.hotspot_y,
                        zoom: activeStep.zoom,
                        tooltip_placement: activeStep.tooltip_placement,
                        highlight_shape: activeStep.highlight_shape,
                      })
                    }
                    className="flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-[rgba(237,237,237,0.1)] bg-[#232325] text-[13px] font-medium text-[#EDEDED] transition-[background-color,transform] duration-150 hover:bg-[#2C2C2F] active:scale-[0.98]"
                  >
                    <Save className="h-4 w-4 text-[#A1A1A6]" strokeWidth={1.5} />
                    <span>{saving ? "Saving" : "Save step changes"}</span>
                  </button>
                </div>
              )}

              {/* TAB 2: DEMO SETTINGS & CTA */}
              {inspectorTab === "settings" && (
                <form onSubmit={handleSaveSettings} className="space-y-4">
                  <div>
                    <label className="mb-1.5 block text-[12px] font-normal text-[#A1A1A6]">
                      Demo title
                    </label>
                    <input
                      type="text"
                      value={settingsForm.title}
                      onChange={(e) =>
                        setSettingsForm((f) => ({ ...f, title: e.target.value }))
                      }
                      className="h-9 w-full rounded-lg border border-[rgba(237,237,237,0.08)] bg-[#19191B] px-3 text-[13px] text-[#EDEDED] focus:border-[#38BDF8] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-[12px] font-normal text-[#A1A1A6]">
                      Public slug (/d/slug)
                    </label>
                    <input
                      type="text"
                      value={settingsForm.slug}
                      onChange={(e) =>
                        setSettingsForm((f) => ({ ...f, slug: e.target.value.toLowerCase() }))
                      }
                      className="h-9 w-full rounded-lg border border-[rgba(237,237,237,0.08)] bg-[#19191B] px-3 font-mono text-[13px] text-[#EDEDED] focus:border-[#38BDF8] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-[12px] font-normal text-[#A1A1A6]">
                      Hotspot accent color
                    </label>
                    <div className="flex items-center gap-2">
                      {ACCENT_PRESETS.map((hex) => {
                        const active =
                          settingsForm.accent_color.toLowerCase() === hex.toLowerCase();
                        return (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => setSettingsForm((f) => ({ ...f, accent_color: hex }))}
                            aria-label={`Set accent ${hex}`}
                            className={`h-6 w-6 rounded-full border-2 transition-colors duration-150 ${
                              active ? "border-[#EDEDED]" : "border-transparent"
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        );
                      })}
                      <input
                        type="text"
                        value={settingsForm.accent_color}
                        onChange={(e) =>
                          setSettingsForm((f) => ({ ...f, accent_color: e.target.value }))
                        }
                        className="ml-auto h-7 w-20 rounded-md border border-[rgba(237,237,237,0.08)] bg-[#19191B] px-2 font-mono text-[12px] text-[#EDEDED] focus:border-[#38BDF8] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="border-t border-[rgba(237,237,237,0.08)] pt-4">
                    <p className="mb-3 text-[13px] font-medium text-[#EDEDED]">
                      Completion end-card CTA
                    </p>
                    <div className="space-y-3">
                      <input
                        type="text"
                        placeholder="End-card headline"
                        value={settingsForm.cta_title}
                        onChange={(e) =>
                          setSettingsForm((f) => ({ ...f, cta_title: e.target.value }))
                        }
                        className="h-9 w-full rounded-lg border border-[rgba(237,237,237,0.08)] bg-[#19191B] px-3 text-[13px] text-[#EDEDED] placeholder:text-[#85858B] focus:border-[#38BDF8] focus:outline-none"
                      />
                      <textarea
                        rows={2}
                        placeholder="End-card subtext"
                        value={settingsForm.cta_description}
                        onChange={(e) =>
                          setSettingsForm((f) => ({ ...f, cta_description: e.target.value }))
                        }
                        className="w-full rounded-lg border border-[rgba(237,237,237,0.08)] bg-[#19191B] px-3 py-2 text-[13px] text-[#EDEDED] placeholder:text-[#85858B] focus:border-[#38BDF8] focus:outline-none"
                      />
                      <input
                        type="text"
                        placeholder="Button label"
                        value={settingsForm.cta_button_label}
                        onChange={(e) =>
                          setSettingsForm((f) => ({ ...f, cta_button_label: e.target.value }))
                        }
                        className="h-9 w-full rounded-lg border border-[rgba(237,237,237,0.08)] bg-[#19191B] px-3 text-[13px] text-[#EDEDED] placeholder:text-[#85858B] focus:border-[#38BDF8] focus:outline-none"
                      />
                      <input
                        type="url"
                        placeholder="https://yourproduct.com/signup"
                        value={settingsForm.cta_url}
                        onChange={(e) =>
                          setSettingsForm((f) => ({ ...f, cta_url: e.target.value }))
                        }
                        className="h-9 w-full rounded-lg border border-[rgba(237,237,237,0.08)] bg-[#19191B] px-3 font-mono text-[12px] text-[#EDEDED] placeholder:text-[#85858B] focus:border-[#38BDF8] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Open-Core Watermark Boundary */}
                  <div className="rounded-xl border border-[rgba(237,237,237,0.08)] bg-[#19191B] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-medium text-[#EDEDED]">
                        Remove Guyde badge
                      </span>
                      <span className="font-mono text-[12px] text-[#85858B]">
                        {canRemoveWatermark ? "Pro active" : "Cloud Pro"}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[12px] leading-5 text-[#A1A1A6]">
                      {canRemoveWatermark
                        ? "Enterprise license active via ee/ boundary."
                        : "Community AGPL-3.0 shows a subtle badge. Set GUYDE_LICENSE_KEY or upgrade to Cloud Pro ($25/mo) to remove it."}
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={saving}
                    className="flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-[#EDEDED] text-[13px] font-medium text-[#0F0F10] transition-[background-color,transform] duration-150 hover:bg-white active:scale-[0.98]"
                  >
                    <Save className="h-4 w-4" strokeWidth={1.5} />
                    <span>{saving ? "Saving" : "Save demo settings"}</span>
                  </button>

                  <div className="border-t border-[rgba(237,237,237,0.08)] pt-4">
                    <button
                      type="button"
                      onClick={handleDeleteDemo}
                      className="flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-[#E5484D]/30 bg-[#E5484D]/10 text-[13px] font-medium text-[#E5484D] transition-colors duration-150 hover:bg-[#E5484D]/15"
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                      <span>Delete demo</span>
                    </button>
                  </div>
                </form>
              )}

              {/* TAB 3: LIVE STEP FUNNEL ANALYTICS */}
              {inspectorTab === "analytics" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[13px] font-medium text-[#EDEDED]">
                      Step funnel metrics
                    </h3>
                    <button
                      type="button"
                      onClick={refreshAnalytics}
                      className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[rgba(237,237,237,0.08)] bg-[#19191B] px-2.5 text-[12px] text-[#A1A1A6] transition-colors duration-150 hover:text-[#EDEDED]"
                    >
                      <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>Refresh</span>
                    </button>
                  </div>

                  {analytics ? (
                    <>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="rounded-xl border border-[rgba(237,237,237,0.08)] bg-[#19191B] p-4">
                          <p className="text-[12px] text-[#85858B]">Unique views</p>
                          <p className="mt-2 font-mono text-[24px] font-medium leading-none tabular-nums text-[#EDEDED]">
                            {analytics.totalViews}
                          </p>
                        </div>
                        <div className="rounded-xl border border-[rgba(237,237,237,0.08)] bg-[#19191B] p-4">
                          <p className="text-[12px] text-[#85858B]">Completion rate</p>
                          <p className="mt-2 font-mono text-[24px] font-medium leading-none tabular-nums text-[#4CC38A]">
                            {analytics.completionRate.toFixed(1)}%
                          </p>
                        </div>
                        <div className="rounded-xl border border-[rgba(237,237,237,0.08)] bg-[#19191B] p-4">
                          <p className="text-[12px] text-[#85858B]">Completions</p>
                          <p className="mt-2 font-mono text-[24px] font-medium leading-none tabular-nums text-[#EDEDED]">
                            {analytics.completions}
                          </p>
                        </div>
                        <div className="rounded-xl border border-[rgba(237,237,237,0.08)] bg-[#19191B] p-4">
                          <p className="text-[12px] text-[#85858B]">CTA clicks</p>
                          <p className="mt-2 font-mono text-[24px] font-medium leading-none tabular-nums text-[#EDEDED]">
                            {analytics.ctaClicks}
                          </p>
                          <p className="mt-1 font-mono text-[11px] tabular-nums text-[#85858B]">
                            {analytics.ctaClickRate.toFixed(1)}% of views
                          </p>
                        </div>
                      </div>

                      <div className="space-y-4 rounded-xl border border-[rgba(237,237,237,0.08)] bg-[#19191B] p-4">
                        <p className="text-[13px] font-medium text-[#EDEDED]">
                          Per-step retention and drop-off
                        </p>
                        {analytics.steps.map((entry) => (
                          <div key={entry.stepId} className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2 text-[12px]">
                              <span className="truncate text-[#EDEDED]">
                                <span className="mr-1.5 font-mono tabular-nums text-[#85858B]">
                                  {entry.stepIndex + 1}
                                </span>
                                {entry.title}
                              </span>
                              <span className="shrink-0 font-mono tabular-nums text-[#A1A1A6]">
                                {entry.reachedCount} · {entry.retentionRate.toFixed(0)}%
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#232325]">
                              <div
                                className="h-full w-full origin-left rounded-full transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                                style={{
                                  transform: `scaleX(${Math.max(0, Math.min(1, entry.retentionRate / 100))})`,
                                  backgroundColor: activeAccent,
                                }}
                              />
                            </div>
                            {entry.dropOffCount > 0 && (
                              <p className="font-mono text-[11px] tabular-nums text-[#85858B]">
                                -{entry.dropOffCount} dropped ({entry.dropOffRate.toFixed(0)}% vs prev step)
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <p className="text-[13px] text-[#85858B]">Loading analytics</p>
                  )}
                </div>
              )}

              {/* TAB 4: EMBED SNIPPETS & CHROME EXTENSION */}
              {inspectorTab === "embed" && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[13px] font-medium text-[#EDEDED]">
                        Script embed
                      </span>
                      <CopyButton text={scriptSnippet} label="Copy script" tone="graphite" />
                    </div>
                    <pre className="overflow-x-auto rounded-lg border border-[rgba(237,237,237,0.08)] bg-[#141415] p-3 font-mono text-[12px] leading-5 text-[#A1A1A6]">
                      {scriptSnippet}
                    </pre>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[13px] font-medium text-[#EDEDED]">
                        Responsive iframe
                      </span>
                      <CopyButton text={iframeSnippet} label="Copy iframe" tone="graphite" />
                    </div>
                    <pre className="overflow-x-auto rounded-lg border border-[rgba(237,237,237,0.08)] bg-[#141415] p-3 font-mono text-[12px] leading-5 text-[#A1A1A6]">
                      {iframeSnippet}
                    </pre>
                  </div>

                  {/* Chrome Extension Capture Setup */}
                  <div className="space-y-3 rounded-xl border border-[rgba(237,237,237,0.08)] bg-[#19191B] p-4">
                    <div className="flex items-center gap-2 text-[13px] font-medium text-[#EDEDED]">
                      <Chrome className="h-4 w-4 text-[#85858B]" strokeWidth={1.5} />
                      <span>Chrome extension capture</span>
                    </div>
                    <ol className="list-decimal space-y-2 pl-4 text-[12px] leading-5 text-[#A1A1A6]">
                      <li>
                        Open <code className="font-mono text-[#EDEDED]">chrome://extensions</code> and
                        enable Developer mode.
                      </li>
                      <li>
                        Select Load unpacked and pick the{" "}
                        <code className="font-mono text-[#EDEDED]">/extension</code> folder in this
                        repository.
                      </li>
                      <li>
                        Mint an API token below and paste it with{" "}
                        <code className="font-mono text-[#EDEDED]">{cleanOrigin}</code> into the popup.
                      </li>
                      <li>
                        Start recording on any tab to import steps to{" "}
                        <code className="font-mono text-[#EDEDED]">/api/demos/import-capture</code>.
                      </li>
                    </ol>

                    <form onSubmit={handleCreateToken} className="flex gap-2 pt-1">
                      <input
                        type="text"
                        value={newTokenName}
                        onChange={(e) => setNewTokenName(e.target.value)}
                        placeholder="Token label"
                        className="h-8 min-w-0 flex-1 rounded-lg border border-[rgba(237,237,237,0.08)] bg-[#141415] px-2.5 text-[12px] text-[#EDEDED] placeholder:text-[#85858B] focus:border-[#38BDF8] focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[#EDEDED] px-3 text-[12px] font-medium text-[#0F0F10] transition-[background-color,transform] duration-150 hover:bg-white active:scale-[0.98]"
                      >
                        <KeyRound className="h-3.5 w-3.5" strokeWidth={1.5} />
                        <span>Mint token</span>
                      </button>
                    </form>

                    {newlyCreatedToken && (
                      <div className="rounded-lg border border-[#4CC38A]/30 bg-[#4CC38A]/10 p-3">
                        <p className="text-[12px] font-medium text-[#4CC38A]">
                          Copy now — shown once
                        </p>
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <code className="truncate font-mono text-[12px] text-[#EDEDED]">
                            {newlyCreatedToken}
                          </code>
                          <CopyButton text={newlyCreatedToken} label="Copy" tone="graphite" />
                        </div>
                      </div>
                    )}

                    {tokens.length > 0 && (
                      <div className="space-y-2 pt-1">
                        {tokens.map((tok) => (
                          <div
                            key={tok.id}
                            className="flex items-center justify-between rounded-lg border border-[rgba(237,237,237,0.08)] bg-[#141415] px-3 py-2 text-[12px]"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-medium text-[#EDEDED]">{tok.name}</p>
                              <p className="font-mono text-[11px] text-[#85858B]">
                                {tok.token_prefix}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteToken(tok.id)}
                              className="rounded p-1 text-[#85858B] transition-colors duration-150 hover:bg-[#E5484D]/15 hover:text-[#E5484D]"
                              aria-label="Revoke token"
                            >
                              <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                            </button>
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

      {/* New Demo Modal */}
      {showNewDemoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F0F10]/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleCreateDemo}
            className="w-full max-w-md rounded-2xl border border-[rgba(237,237,237,0.12)] bg-[#19191B] p-6"
          >
            <h2 className="text-[16px] font-medium text-[#EDEDED]">Create interactive demo</h2>
            <p className="mt-1.5 text-[13px] leading-5 text-[#A1A1A6]">
              Starts with 2 ready-to-edit slides so you can position hotspots or upload screenshots immediately.
            </p>
            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-[12px] text-[#A1A1A6]">Title</label>
                <input
                  type="text"
                  required
                  value={newDemoTitle}
                  onChange={(e) => setNewDemoTitle(e.target.value)}
                  placeholder="Onboarding flow walkthrough"
                  className="h-10 w-full rounded-lg border border-[rgba(237,237,237,0.1)] bg-[#141415] px-3 text-[14px] text-[#EDEDED] placeholder:text-[#85858B] focus:border-[#38BDF8] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[12px] text-[#A1A1A6]">
                  Custom slug (optional)
                </label>
                <input
                  type="text"
                  value={newDemoSlug}
                  onChange={(e) => setNewDemoSlug(e.target.value.toLowerCase())}
                  placeholder="onboarding-flow"
                  className="h-10 w-full rounded-lg border border-[rgba(237,237,237,0.1)] bg-[#141415] px-3 font-mono text-[13px] text-[#EDEDED] placeholder:text-[#85858B] focus:border-[#38BDF8] focus:outline-none"
                />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewDemoModal(false)}
                className="h-9 rounded-lg border border-[rgba(237,237,237,0.1)] bg-[#232325] px-4 text-[13px] font-medium text-[#A1A1A6] transition-colors duration-150 hover:text-[#EDEDED]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-9 rounded-lg bg-[#EDEDED] px-4 text-[13px] font-medium text-[#0F0F10] transition-[background-color,transform] duration-150 hover:bg-white active:scale-[0.98]"
              >
                {saving ? "Creating" : "Create demo"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
