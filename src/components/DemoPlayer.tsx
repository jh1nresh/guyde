"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, ExternalLink, Maximize2, Minimize2, RotateCcw, ZoomIn } from "lucide-react";
import type { DemoWithSteps } from "@/lib/types";
import { computeCameraTransform, computeSafeTooltipBox, validateSafeHttpUrl } from "@/lib/validation";
import { GuydeLogo } from "./GuydeLogo";

interface DemoPlayerProps {
  demo: DemoWithSteps;
  trackAnalytics?: boolean;
  embedded?: boolean;
  tone?: "ink" | "graphite";
  initialStepIndex?: number;
  onStepChange?: (index: number) => void;
}

const TONES = {
  ink: {
    frame: "bg-[#11141C]", stage: "bg-[#07080D]", raised: "bg-[#1A1E28]",
    line: "border-[rgba(238,240,245,0.08)]", lineStrong: "border-[rgba(238,240,245,0.14)]",
    text: "text-[#EEF0F5]", sub: "text-[#A3A9B8]", muted: "text-[#7A8296]",
    primary: "bg-[#EEF0F5] text-[#07080D] hover:bg-white", keycap: "guyde-keycap",
  },
  graphite: {
    frame: "bg-[#19191B]", stage: "bg-[#0F0F10]", raised: "bg-[#232325]",
    line: "border-[rgba(237,237,237,0.08)]", lineStrong: "border-[rgba(237,237,237,0.14)]",
    text: "text-[#EDEDED]", sub: "text-[#A1A1A6]", muted: "text-[#85858B]",
    primary: "bg-[#EDEDED] text-[#0F0F10] hover:bg-white", keycap: "guyde-keycap-graphite",
  },
} as const;

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/60";

function getOrCreateSessionId(demoId: string): string {
  if (typeof window === "undefined") return "ssr_session";
  const key = `guyde_sid_${demoId}`;
  const fallback = `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  try {
    const existing = window.sessionStorage.getItem(key);
    if (existing) return existing;
    window.sessionStorage.setItem(key, fallback);
  } catch { /* private mode */ }
  return fallback;
}

export function DemoPlayer({ demo, trackAnalytics = true, embedded = false, tone = "ink", initialStepIndex = 0, onStepChange }: DemoPlayerProps) {
  const totalSteps = demo.steps.length;
  const [stepIndex, setStepIndex] = useState(() => Math.min(Math.max(0, initialStepIndex), Math.max(0, totalSteps - 1)));
  const [completed, setCompleted] = useState(false);
  const [zoomEnabled, setZoomEnabled] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [pressedKey, setPressedKey] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const sessionIdRef = useRef("");
  const sentViewRef = useRef(false);
  const sentStepsRef = useRef<Set<string>>(new Set());
  const sentCompleteRef = useRef(false);

  const currentStep = demo.steps[stepIndex] ?? null;
  const accent = demo.accent_color || "#38BDF8";
  const t = TONES[tone];
  const safeCtaUrl = useMemo(() => { const c = validateSafeHttpUrl(demo.cta_url); return c.ok ? c.url : ""; }, [demo.cta_url]);

  useEffect(() => { if (totalSteps > 0 && stepIndex >= totalSteps) setStepIndex(totalSteps - 1); }, [totalSteps, stepIndex]);

  const sendEvent = useCallback((eventType: "view" | "step_view" | "complete" | "cta_click", stepId: string | null, idx: number) => {
    if (!trackAnalytics || typeof window === "undefined") return;
    if (!sessionIdRef.current) sessionIdRef.current = getOrCreateSessionId(demo.id);
    const payload = JSON.stringify({ demoId: demo.id, slug: demo.slug, stepId, stepIndex: idx, sessionId: sessionIdRef.current, eventType, referrer: document.referrer || "" });
    try {
      if (navigator.sendBeacon) navigator.sendBeacon("/api/analytics/event", new Blob([payload], { type: "application/json" }));
      else fetch("/api/analytics/event", { method: "POST", headers: { "Content-Type": "application/json" }, body: payload, keepalive: true }).catch(() => {});
    } catch { /* ignore */ }
  }, [demo.id, demo.slug, trackAnalytics]);

  useEffect(() => {
    if (!trackAnalytics || sentViewRef.current || totalSteps === 0) return;
    sentViewRef.current = true;
    sendEvent("view", demo.steps[0]?.id ?? null, 0);
  }, [demo.steps, sendEvent, totalSteps, trackAnalytics]);

  useEffect(() => {
    if (!trackAnalytics || !currentStep || completed || sentStepsRef.current.has(currentStep.id)) return;
    sentStepsRef.current.add(currentStep.id);
    sendEvent("step_view", currentStep.id, stepIndex);
  }, [completed, currentStep, sendEvent, stepIndex, trackAnalytics]);

  useEffect(() => {
    if (!embedded || typeof window === "undefined" || window.parent === window) return;
    const notify = () => {
      const h = containerRef.current?.getBoundingClientRect().height ?? 0;
      if (h > 200) window.parent.postMessage({ type: "guyde:resize", slug: demo.slug, height: h }, "*");
    };
    notify();
    const ro = new ResizeObserver(notify);
    if (containerRef.current) ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, [demo.slug, embedded]);

  const goToStep = useCallback((nextIdx: number) => {
    if (totalSteps === 0) return;
    if (nextIdx >= totalSteps) {
      setCompleted(true);
      if (!sentCompleteRef.current) { sentCompleteRef.current = true; sendEvent("complete", demo.steps[totalSteps - 1]?.id ?? null, totalSteps - 1); }
      return;
    }
    const clamped = Math.max(0, Math.min(totalSteps - 1, nextIdx));
    setCompleted(false); setStepIndex(clamped); onStepChange?.(clamped);
  }, [demo.steps, onStepChange, sendEvent, totalSteps]);

  const handleNext = useCallback(() => { if (!completed) goToStep(stepIndex + 1); }, [completed, goToStep, stepIndex]);
  const handlePrev = useCallback(() => {
    if (completed) { setCompleted(false); setStepIndex(Math.max(0, totalSteps - 1)); }
    else if (stepIndex > 0) goToStep(stepIndex - 1);
  }, [completed, goToStep, stepIndex, totalSteps]);
  const handleRestart = useCallback(() => { setCompleted(false); setStepIndex(0); onStepChange?.(0); }, [onStepChange]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName) || el.isContentEditable)) return;
      if (e.key === "ArrowRight" || e.key === " ") { if (e.key === " ") e.preventDefault(); setPressedKey(e.key); handleNext(); }
      else if (e.key === "ArrowLeft") { setPressedKey(e.key); handlePrev(); }
      else if (e.key === "Escape") { setPressedKey(e.key); if (completed || !zoomEnabled) handleRestart(); else setZoomEnabled(false); }
    };
    const onKeyUp = () => setPressedKey(null);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => { window.removeEventListener("keydown", onKeyDown); window.removeEventListener("keyup", onKeyUp); };
  }, [completed, handleNext, handlePrev, handleRestart, zoomEnabled]);

  const toggleFullscreen = useCallback(async () => {
    if (!containerRef.current || typeof document === "undefined") return;
    try {
      if (!document.fullscreenElement) { await containerRef.current.requestFullscreen(); setIsFullscreen(true); }
      else { await document.exitFullscreen(); setIsFullscreen(false); }
    } catch { /* sandboxed iframe */ }
  }, []);

  const camera = useMemo(
    () => (currentStep ? computeCameraTransform(currentStep.hotspot_x, currentStep.hotspot_y, zoomEnabled && !completed ? currentStep.zoom : 1.0) : { tx: 0, ty: 0, zoom: 1, viewX: 50, viewY: 50 }),
    [completed, currentStep, zoomEnabled]
  );
  const safeBox = useMemo(() => computeSafeTooltipBox(camera.viewX, camera.viewY, currentStep?.tooltip_placement ?? "auto"), [camera.viewX, camera.viewY, currentStep?.tooltip_placement]);
  const progressRatio = totalSteps === 0 ? 0 : completed ? 1 : (stepIndex + 1) / totalSteps;
  const iconBtn = `guyde-hover-surface inline-flex h-7 w-7 items-center justify-center rounded-md ${t.muted} transition-colors duration-150 active:scale-[0.96] ${FOCUS}`;

  if (totalSteps === 0) {
    return (
      <div className={`flex aspect-[16/10] flex-col items-center justify-center rounded-2xl border ${t.line} ${t.frame} p-8 text-center`} data-testid="guyde-player">
        <p className={`text-[14px] ${t.sub}`}>This demo has no steps yet.</p>
        <Link href={`/studio/${demo.id}`} className={`mt-4 inline-flex h-9 items-center rounded-lg px-4 text-[13px] font-medium active:scale-[0.98] ${t.primary}`}>Add slides in Studio</Link>
      </div>
    );
  }

  return (
    <div ref={containerRef} className={`relative flex flex-col overflow-hidden rounded-2xl border ${t.line} ${t.frame} shadow-[0_24px_64px_-20px_rgba(0,0,0,0.72)]`} data-testid="guyde-player">
      <div className="h-[2px] w-full bg-[rgba(238,240,245,0.06)]">
        <div className="guyde-progress h-full w-full origin-left" style={{ transform: `scaleX(${progressRatio})`, backgroundColor: accent }} />
      </div>

      <div className={`flex h-11 items-center justify-between gap-3 border-b ${t.line} px-3 sm:px-4`}>
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <div className="hidden items-center gap-1.5 sm:flex" aria-hidden="true">
            {[0, 1, 2].map((i) => <span key={i} className="h-2.5 w-2.5 rounded-full bg-[rgba(238,240,245,0.14)]" />)}
          </div>
          <span title={demo.title} className={`truncate text-[13px] font-medium ${t.text}`}>{demo.title}</span>
          {currentStep && !completed && currentStep.zoom > 1.05 && (
            <button type="button" onClick={() => setZoomEnabled((z) => !z)} title="Toggle hotspot zoom" className={`hidden h-6 min-w-[66px] shrink-0 items-center justify-center gap-1.5 rounded-md border ${t.line} ${t.raised} px-2 font-mono text-[11px] tabular-nums ${t.sub} active:scale-[0.98] sm:inline-flex ${FOCUS}`}>
              <ZoomIn className="h-3.5 w-3.5 shrink-0" style={{ color: zoomEnabled ? accent : undefined }} strokeWidth={1.5} />
              <span>{zoomEnabled ? `${currentStep.zoom.toFixed(2)}x` : "1.00x"}</span>
            </button>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
          {currentStep && !completed && (
            <span className={`hidden font-mono text-[12px] tabular-nums ${t.muted} sm:inline`} title="Active hotspot coordinates">
              {Math.round(currentStep.hotspot_x)}% · {Math.round(currentStep.hotspot_y)}%
            </span>
          )}
          <span className={`min-w-[60px] text-right font-mono text-[12px] tabular-nums ${t.sub}`}>{completed ? "Complete" : `${stepIndex + 1} / ${totalSteps}`}</span>
          <div className="flex items-center gap-1">
            <button type="button" onClick={handleRestart} aria-label="Restart demo" className={iconBtn}><RotateCcw className="h-4 w-4" strokeWidth={1.5} /></button>
            <button type="button" onClick={toggleFullscreen} aria-label="Toggle fullscreen" className={iconBtn}>{isFullscreen ? <Minimize2 className="h-4 w-4" strokeWidth={1.5} /> : <Maximize2 className="h-4 w-4" strokeWidth={1.5} />}</button>
          </div>
        </div>
      </div>

      {/* 16:10 Optical Stage */}
      <div className={`relative aspect-[16/10] w-full overflow-hidden ${t.stage} select-none`}>
        {currentStep && (
          <div className="guyde-camera absolute inset-0 will-change-transform" style={{ transformOrigin: "0 0", transform: `translate(${camera.tx}%, ${camera.ty}%) scale(${camera.zoom})` }}>
            <img src={currentStep.image_url} alt={currentStep.title} width={1280} height={800} draggable={false} className="h-full w-full object-cover" />
          </div>
        )}

        {currentStep && !completed && (
          <div className="absolute inset-0 z-10">
            <button
              type="button" onClick={handleNext} aria-label={`Click hotspot: ${currentStep.title}`} data-testid="guyde-hotspot"
              className={`absolute cursor-pointer rounded-full ${FOCUS}`} style={{ left: `${camera.viewX}%`, top: `${camera.viewY}%` }}
            >
              <span className="guyde-hotspot-ring pointer-events-none absolute left-0 top-0 h-10 w-10 rounded-full border" style={{ borderColor: accent }} />
              {currentStep.highlight_shape === "ring" && <span className="pointer-events-none absolute left-0 top-0 h-9 w-9 -translate-x-1/2 -translate-y-1/2 rounded-full border" style={{ borderColor: accent }} />}
              {currentStep.highlight_shape === "beacon" && <span className="pointer-events-none absolute left-0 top-0 h-11 w-11 -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed" style={{ borderColor: `${accent}99` }} />}
              <span className="relative block h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#EEF0F5] transition-transform duration-150 active:scale-95" style={{ backgroundColor: accent }} />
            </button>

            <div
              data-testid="guyde-tooltip"
              style={{ left: `${safeBox.leftPct}%`, top: `${safeBox.topPct}%`, transformOrigin: safeBox.origin }}
              className={`guyde-tooltip absolute z-20 hidden max-h-[calc(100%-20px)] w-[min(308px,34%)] min-w-[236px] max-w-[calc(100%-20px)] overflow-y-auto rounded-xl border ${t.lineStrong} ${t.frame} p-4 text-left shadow-[0_18px_48px_rgba(0,0,0,0.72)] sm:block`}
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="shrink-0 font-mono text-[12px] tabular-nums" style={{ color: accent }}>Step {stepIndex + 1} of {totalSteps}</span>
                <span className={`inline-flex shrink-0 items-center gap-1.5 text-[12px] ${t.muted}`}><span>Click pin or</span><kbd className={t.keycap} data-pressed={pressedKey === "ArrowRight"}>→</kbd></span>
              </div>
              <h3 title={currentStep.title} className={`line-clamp-3 break-words text-[14px] font-medium leading-5 ${t.text}`}>{currentStep.title}</h3>
              {currentStep.description && <p className={`mt-1.5 line-clamp-4 break-words text-[13px] leading-5 ${t.sub}`}>{currentStep.description}</p>}
              <div className={`mt-4 flex items-center justify-between gap-2 border-t ${t.line} pt-3`}>
                <button type="button" onClick={handlePrev} disabled={stepIndex === 0} className={`guyde-hover-surface inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-[13px] font-medium ${t.sub} active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-35 ${FOCUS}`}>
                  <ArrowLeft className="h-4 w-4 shrink-0" strokeWidth={1.5} /><span>Back</span>
                </button>
                <button type="button" onClick={handleNext} className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium transition-[background-color,transform] duration-150 active:scale-[0.98] ${FOCUS} ${t.primary}`}>
                  <span>{stepIndex === totalSteps - 1 ? "Finish" : "Next"}</span><ArrowRight className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                </button>
              </div>
            </div>
          </div>
        )}

        {completed && (
          <div className="absolute inset-0 z-30 flex items-center justify-center overflow-y-auto bg-[#07080D]/84 p-4 backdrop-blur-sm sm:p-6">
            <div className={`w-full max-w-md rounded-2xl border ${t.lineStrong} ${t.frame} p-6 text-center shadow-[0_24px_64px_rgba(0,0,0,0.7)] sm:p-8`}>
              <div className={`mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-lg border ${t.line} ${t.raised}`}><CheckCircle2 className="h-4 w-4 text-[#4CC38A]" strokeWidth={1.5} /></div>
              <p className={`font-mono text-[12px] ${t.muted}`}>Walkthrough complete</p>
              <h3 className={`mt-2 break-words text-[18px] font-medium leading-snug sm:text-[20px] ${t.text}`}>{demo.cta_title || "Ready to try it yourself"}</h3>
              {demo.cta_description && <p className={`mt-2 line-clamp-4 break-words text-[14px] leading-6 ${t.sub}`}>{demo.cta_description}</p>}
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                {safeCtaUrl && (
                  <a href={safeCtaUrl} target="_blank" rel="noopener noreferrer" onClick={() => sendEvent("cta_click", demo.steps[totalSteps - 1]?.id ?? null, totalSteps - 1)} className={`inline-flex h-10 items-center gap-2 rounded-lg px-4 text-[14px] font-medium active:scale-[0.98] ${FOCUS} ${t.primary}`}>
                    <span>{demo.cta_button_label || "Get started"}</span><ExternalLink className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                  </a>
                )}
                <button type="button" onClick={handleRestart} className={`inline-flex h-10 items-center gap-2 rounded-lg border ${t.lineStrong} ${t.raised} px-4 text-[14px] font-medium ${t.text} active:scale-[0.98] ${FOCUS}`}>
                  <RotateCcw className={`h-4 w-4 shrink-0 ${t.muted}`} strokeWidth={1.5} /><span>Replay</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {demo.show_watermark && (
          <Link href="/" target={embedded ? "_blank" : undefined} className={`absolute bottom-2.5 left-2.5 z-20 inline-flex h-7 items-center gap-1.5 rounded-md border ${t.line} bg-[#0B0D14]/88 px-2.5 text-[12px] ${t.sub} backdrop-blur-sm ${FOCUS}`}>
            <GuydeLogo size={14} showWordmark={false} tone={tone} /><span>Made with Guyde</span>
          </Link>
        )}
      </div>

      {/* Mobile Docked Step Callout */}
      {currentStep && !completed && (
        <div className={`border-t ${t.line} px-4 py-3 text-left sm:hidden`}>
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] tabular-nums" style={{ color: accent }}>Step {stepIndex + 1} of {totalSteps}</span>
            {currentStep.zoom > 1.05 && (
              <button type="button" onClick={() => setZoomEnabled((z) => !z)} className={`inline-flex h-6 items-center gap-1 rounded border ${t.line} ${t.raised} px-2 font-mono text-[11px] tabular-nums ${t.sub}`}>
                <ZoomIn className="h-3 w-3" style={{ color: zoomEnabled ? accent : undefined }} strokeWidth={1.5} />
                <span>{zoomEnabled ? `${currentStep.zoom.toFixed(1)}x` : "1.0x"}</span>
              </button>
            )}
          </div>
          <h3 className={`mt-1 break-words text-[14px] font-medium leading-5 ${t.text}`}>{currentStep.title}</h3>
          {currentStep.description && <p className={`mt-1 line-clamp-3 break-words text-[13px] leading-5 ${t.sub}`}>{currentStep.description}</p>}
        </div>
      )}

      {/* Bottom Step Navigation Bar */}
      <div className={`flex min-h-12 items-center justify-between gap-3 border-t ${t.line} px-3 py-2 sm:h-12 sm:px-4 sm:py-0`}>
        <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto py-1">
          {demo.steps.map((s, idx) => {
            const isActive = !completed && idx === stepIndex;
            const isPast = completed || idx < stepIndex;
            return (
              <button
                key={s.id} type="button" onClick={() => goToStep(idx)} title={`Step ${idx + 1}: ${s.title}`} aria-label={`Go to step ${idx + 1}`}
                className={`h-2 shrink-0 rounded-full transition-colors duration-150 sm:h-1.5 ${FOCUS} ${isActive ? "w-6" : "w-2"}`}
                style={{ backgroundColor: isActive ? accent : isPast ? `${accent}66` : "rgba(238,240,245,0.16)" }}
              />
            );
          })}
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <div className="hidden items-center gap-1.5 md:flex" aria-label="Keyboard shortcuts">
            {([["ArrowLeft", "←"], ["ArrowRight", "→"], [" ", "Space"], ["Escape", "Esc"]] as const).map(([k, label]) => (
              <kbd key={k} className={t.keycap} data-pressed={pressedKey === k}>{label}</kbd>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={handlePrev} disabled={!completed && stepIndex === 0} className={`inline-flex h-9 items-center rounded-lg border ${t.line} ${t.raised} px-3.5 text-[13px] font-medium ${t.sub} active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-35 sm:h-8 sm:px-3 ${FOCUS}`}>Prev</button>
            <button type="button" onClick={completed ? handleRestart : handleNext} className={`inline-flex h-9 items-center rounded-lg px-3.5 text-[13px] font-medium transition-[background-color,transform] duration-150 active:scale-[0.98] sm:h-8 sm:px-3 ${FOCUS} ${t.primary}`}>
              {completed ? "Replay" : stepIndex === totalSteps - 1 ? "Finish" : "Next"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
