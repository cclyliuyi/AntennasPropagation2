import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Captions,
  ChevronRight,
  Expand,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  getAntennaById,
  type AntennaVideoChapter,
  type AntennaVideoExplainerSpec,
} from '../data/antennaGalleryData.ts';
import { withBaseUrl } from '../utils/assetUrl.ts';
import { findActiveCue, parseVtt, type VttCue } from '../utils/vttParser.ts';

export interface AntennaVideoExplainerProps {
  antennaId: string;
  /**
   * 'inline'     — Split editorial theater card inside AntennaShowcasePlate
   * 'strip'      — Compact 1-bar micro-lecture hook at chapter opening; click opens Cinema Modal
   * 'modal-pane' — Clean theater view inside AntennaAtlasDetailModal
   */
  variant?: 'inline' | 'strip' | 'modal-pane';
  /** Optional iframe Document (e.g. Chapter 5) so inline styles are injected into iframe head */
  portalDocument?: Document;
  /** Optional callback to navigate to a section (e.g. '5.5') when clicking a beat section tag */
  onJumpSection?: (sectionNum: string) => void;
}

const VIDEO_PLAY_BUS_EVENT = 'em-antenna-video-play';
const PLAYBACK_RATES = [1, 1.25, 1.5, 0.75] as const;

export const ANTENNA_VIDEO_CSS = `
/* ===== AntennaVideoExplainer — Editorial Monograph Micro-Lecture Player ===== */
.ant-vid-card {
  margin: 16px 0 20px;
  padding: 15px 16px 16px;
  border-radius: 6px;
  border: 1px solid var(--c-rule, rgba(28, 25, 23, 0.14));
  border-left: 3px solid var(--c-copper, #b35223);
  background: var(--c-sunk, #f4efe4);
  color: var(--c-ink, #161a1b);
  font-family: var(--f-ui, system-ui, -apple-system, sans-serif);
}
.ant-vid-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 14px;
  margin-bottom: 12px;
}
.ant-vid-head-left {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.ant-vid-kicker {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-family: var(--f-mono, ui-monospace, monospace);
  font-size: 11px;
  letter-spacing: 0.04em;
  color: var(--c-ink3, #6c7a7b);
}
.ant-vid-kicker-accent {
  color: var(--c-copper, #b35223);
  font-weight: 700;
}
.ant-vid-title {
  margin: 0;
  font-family: var(--f-head, var(--f-ui, sans-serif));
  font-size: 15.5px;
  line-height: 1.4;
  font-weight: 700;
  color: var(--c-pine, #133f40);
}
.ant-vid-expand-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 10px;
  border-radius: 4px;
  border: 1px solid var(--c-rule2, rgba(19, 63, 64, 0.22));
  background: var(--c-panel, #fffcf7);
  color: var(--c-ink2, #485455);
  font-family: var(--f-ui, sans-serif);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: border-color 160ms ease, color 160ms ease, background-color 160ms ease;
}
.ant-vid-expand-btn:hover,
.ant-vid-expand-btn:focus-visible {
  border-color: var(--c-copper, #b35223);
  color: var(--c-copper, #b35223);
  outline: none;
}

.ant-vid-split {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(240px, 1fr);
  gap: 16px;
  align-items: stretch;
}
.ant-vid-modal-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

/* 16:9 Video Stage */
.ant-vid-stage {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: 5px;
  overflow: hidden;
  border: 1px solid var(--c-rule2, rgba(19, 63, 64, 0.2));
  background: #0b1116;
  user-select: none;
}
.ant-vid-element {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  background: #0b1116;
  transform: scale(1.015);
  transition: transform 320ms cubic-bezier(0.16, 1, 0.3, 1), opacity 220ms ease;
}
.ant-vid-stage.is-started .ant-vid-element {
  transform: scale(1);
}
.ant-vid-click-surface {
  position: absolute;
  inset: 0;
  z-index: 2;
  cursor: pointer;
}

/* Poster Overlay (Resting State) */
.ant-vid-poster-layer {
  position: absolute;
  inset: 0;
  z-index: 3;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 12px 14px;
  border: 0;
  margin: 0;
  width: 100%;
  height: 100%;
  background: #0b1116;
  color: #f8fafc;
  text-align: left;
  cursor: pointer;
  transition: opacity 240ms cubic-bezier(0.16, 1, 0.3, 1);
}
.ant-vid-poster-layer.is-hidden {
  opacity: 0;
  pointer-events: none;
}
.ant-vid-poster-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 420ms cubic-bezier(0.16, 1, 0.3, 1), filter 260ms ease;
}
.ant-vid-poster-layer:hover .ant-vid-poster-img,
.ant-vid-poster-layer:focus-visible .ant-vid-poster-img {
  transform: scale(1.028);
  filter: brightness(1.05);
}
.ant-vid-poster-scrim {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(circle at 50% 50%, rgba(10, 18, 24, 0.22) 0%, rgba(8, 14, 19, 0.62) 100%),
    linear-gradient(to top, rgba(8, 14, 19, 0.78) 0%, rgba(8, 14, 19, 0.08) 45%, rgba(8, 14, 19, 0.45) 100%);
  pointer-events: none;
}
.ant-vid-poster-top {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.ant-vid-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px;
  border-radius: 999px;
  background: rgba(11, 18, 24, 0.74);
  border: 1px solid rgba(226, 232, 240, 0.22);
  backdrop-filter: blur(6px);
  color: #f1f5f9;
  font-family: var(--f-mono, ui-monospace, monospace);
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.02em;
}
.ant-vid-pill-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: #f59e0b;
}
.ant-vid-medallion-wrap {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin: auto 0;
}
.ant-vid-medallion {
  position: relative;
  width: 60px;
  height: 60px;
  border-radius: 999px;
  display: grid;
  place-items: center;
  background: linear-gradient(135deg, rgba(19, 63, 64, 0.94), rgba(179, 82, 35, 0.92));
  border: 1.5px solid rgba(255, 255, 255, 0.55);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
  color: #ffffff;
  transition: transform 280ms cubic-bezier(0.16, 1, 0.3, 1), box-shadow 280ms ease;
}
.ant-vid-medallion::after {
  content: '';
  position: absolute;
  inset: -7px;
  border-radius: 999px;
  border: 1px solid rgba(245, 158, 11, 0.48);
  opacity: 0.65;
  transform: scale(0.94);
  transition: transform 320ms cubic-bezier(0.16, 1, 0.3, 1), opacity 260ms ease;
}
.ant-vid-poster-layer:hover .ant-vid-medallion,
.ant-vid-poster-layer:focus-visible .ant-vid-medallion {
  transform: scale(1.08);
  box-shadow: 0 14px 36px rgba(179, 82, 35, 0.45);
}
.ant-vid-poster-layer:hover .ant-vid-medallion::after,
.ant-vid-poster-layer:focus-visible .ant-vid-medallion::after {
  transform: scale(1.12);
  opacity: 0.95;
}
.ant-vid-medallion-hint {
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(11, 18, 24, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.16);
  font-size: 11.5px;
  font-weight: 500;
  color: #f8fafc;
  letter-spacing: 0.02em;
}
.ant-vid-poster-bottom {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 11.5px;
  color: rgba(241, 245, 249, 0.88);
}

/* Status / Replay Overlay */
.ant-vid-status-overlay {
  position: absolute;
  inset: 0;
  z-index: 4;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  background: rgba(9, 15, 20, 0.64);
  backdrop-filter: blur(4px);
  color: #f8fafc;
  animation: antVidFadeIn 220ms ease;
}
.ant-vid-status-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px;
}
.ant-vid-status-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.28);
  background: linear-gradient(135deg, #133f40, #b35223);
  color: #ffffff;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: transform 180ms cubic-bezier(0.16, 1, 0.3, 1), filter 160ms ease;
}
.ant-vid-status-btn:hover {
  transform: translateY(-1px);
  filter: brightness(1.08);
}
.ant-vid-status-btn.is-ghost {
  background: rgba(15, 23, 32, 0.78);
  color: #e2e8f0;
}

/* Custom WebVTT Subtitle Overlay */
.ant-vid-captions {
  position: absolute;
  left: 16px;
  right: 16px;
  bottom: 14px;
  z-index: 5;
  display: flex;
  justify-content: center;
  pointer-events: none;
  transition: bottom 200ms cubic-bezier(0.16, 1, 0.3, 1);
}
.ant-vid-stage.has-hud .ant-vid-captions {
  bottom: 58px;
}
.ant-vid-captions-text {
  display: inline-block;
  max-width: min(92%, 620px);
  padding: 4px 11px;
  border-radius: 4px;
  background: rgba(9, 14, 19, 0.78);
  backdrop-filter: blur(4px);
  color: #f8fafc;
  font-family: var(--f-ui, sans-serif);
  font-size: 13.5px;
  line-height: 1.45;
  font-weight: 500;
  text-align: center;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.55);
}

/* Auto-Hiding Bottom Control HUD */
.ant-vid-hud {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 6;
  padding: 22px 12px 9px;
  background: linear-gradient(to top, rgba(7, 11, 15, 0.9) 0%, rgba(7, 11, 15, 0.58) 65%, transparent 100%);
  color: #f1f5f9;
  display: flex;
  flex-direction: column;
  gap: 6px;
  opacity: 0;
  transform: translateY(6px);
  pointer-events: none;
  transition: opacity 200ms ease, transform 220ms cubic-bezier(0.16, 1, 0.3, 1);
}
.ant-vid-stage.has-hud .ant-vid-hud {
  opacity: 1;
  transform: translateY(0);
  pointer-events: auto;
}

.ant-vid-scrub {
  position: relative;
  height: 14px;
  display: flex;
  align-items: center;
  cursor: pointer;
  touch-action: none;
}
.ant-vid-scrub-track {
  position: relative;
  width: 100%;
  height: 4px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.24);
  overflow: visible;
  transition: height 140ms ease;
}
.ant-vid-scrub:hover .ant-vid-scrub-track {
  height: 6px;
}
.ant-vid-scrub-fill {
  position: relative;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #2dd4bf, #f59e0b);
}
.ant-vid-scrub-thumb {
  position: absolute;
  right: -5px;
  top: 50%;
  width: 11px;
  height: 11px;
  border-radius: 999px;
  background: #ffffff;
  border: 2px solid #f59e0b;
  transform: translateY(-50%) scale(0.85);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.45);
  transition: transform 140ms ease;
}
.ant-vid-scrub:hover .ant-vid-scrub-thumb {
  transform: translateY(-50%) scale(1.1);
}
.ant-vid-scrub-tick {
  position: absolute;
  top: 50%;
  width: 2px;
  height: 8px;
  border-radius: 1px;
  background: rgba(255, 255, 255, 0.72);
  transform: translate(-50%, -50%);
  pointer-events: none;
}

.ant-vid-controls-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.ant-vid-controls-group {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.ant-vid-ctrl-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-width: 28px;
  height: 26px;
  padding: 0 6px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: #f1f5f9;
  font-family: var(--f-mono, ui-monospace, monospace);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease;
}
.ant-vid-ctrl-btn:hover,
.ant-vid-ctrl-btn:focus-visible {
  background: rgba(255, 255, 255, 0.16);
  outline: none;
}
.ant-vid-ctrl-btn.is-on {
  color: #fbbf24;
}
.ant-vid-time {
  font-family: var(--f-mono, ui-monospace, monospace);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: rgba(241, 245, 249, 0.88);
  padding: 0 4px;
  white-space: nowrap;
}

/* Chapter Beat Rail (Sidebar in inline, 3-col grid in modal) */
.ant-vid-side {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 10px;
}
.ant-vid-subtitle {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--c-ink2, #485455);
}
.ant-vid-beats {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.ant-vid-beats.is-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}
.ant-vid-beat {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  width: 100%;
  padding: 8px 10px;
  border-radius: 5px;
  border: 1px solid var(--c-rule, rgba(28, 25, 23, 0.14));
  background: var(--c-panel, #fffcf7);
  color: var(--c-ink, #161a1b);
  text-align: left;
  cursor: pointer;
  transition: border-color 160ms ease, background-color 160ms ease, transform 160ms cubic-bezier(0.16, 1, 0.3, 1);
}
.ant-vid-beat:hover,
.ant-vid-beat:focus-visible {
  border-color: var(--c-copper, #b35223);
  transform: translateY(-1px);
  outline: none;
}
.ant-vid-beat.is-active {
  border-color: var(--c-pine, #133f40);
  box-shadow: inset 3px 0 0 var(--c-copper, #b35223);
  background: var(--c-paper, #fdfaf4);
}
.ant-vid-beat-time {
  flex-shrink: 0;
  margin-top: 1px;
  padding: 2px 6px;
  border-radius: 3px;
  background: var(--c-sunk, #f4efe4);
  border: 1px solid var(--c-rule, rgba(28, 25, 23, 0.14));
  color: var(--c-pine, #133f40);
  font-family: var(--f-mono, ui-monospace, monospace);
  font-size: 10.5px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.ant-vid-beat.is-active .ant-vid-beat-time {
  background: var(--c-copper, #b35223);
  border-color: var(--c-copper, #b35223);
  color: #ffffff;
}
.ant-vid-beat-body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.ant-vid-beat-top {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--c-ink, #161a1b);
}
.ant-vid-beat-sec {
  font-family: var(--f-mono, ui-monospace, monospace);
  font-size: 10.5px;
  font-weight: 600;
  color: var(--c-phase, #2b696a);
}
.ant-vid-beat-detail {
  font-size: 11.5px;
  line-height: 1.45;
  color: var(--c-ink2, #485455);
}

/* Strip Variant (Chapter 5 §5.0 Opening Invitation) */
.ant-vid-strip {
  margin: 14px 0 6px;
  padding: 10px 14px;
  border-radius: 6px;
  border: 1px solid var(--c-rule, rgba(28, 25, 23, 0.16));
  border-left: 3px solid var(--c-copper, #b35223);
  background: var(--c-panel, #fffcf7);
  display: flex;
  align-items: center;
  gap: 14px;
  font-family: var(--f-ui, sans-serif);
  transition: border-color 180ms ease, box-shadow 180ms ease;
}
.ant-vid-strip:hover {
  border-color: var(--c-rule2, rgba(19, 63, 64, 0.34));
  box-shadow: 0 6px 20px rgba(19, 63, 64, 0.08);
}
.ant-vid-strip-thumb {
  position: relative;
  flex-shrink: 0;
  width: 132px;
  aspect-ratio: 16 / 9;
  border-radius: 4px;
  overflow: hidden;
  border: 1px solid var(--c-rule, rgba(28, 25, 23, 0.16));
  background: #0b1116;
  padding: 0;
  cursor: pointer;
}
.ant-vid-strip-thumb img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 280ms cubic-bezier(0.16, 1, 0.3, 1);
}
.ant-vid-strip:hover .ant-vid-strip-thumb img {
  transform: scale(1.04);
}
.ant-vid-strip-play {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: radial-gradient(circle, rgba(9, 15, 20, 0.18), rgba(9, 15, 20, 0.56));
  color: #ffffff;
}
.ant-vid-strip-play-circle {
  width: 32px;
  height: 32px;
  border-radius: 999px;
  display: grid;
  place-items: center;
  background: linear-gradient(135deg, rgba(19, 63, 64, 0.94), rgba(179, 82, 35, 0.94));
  border: 1px solid rgba(255, 255, 255, 0.6);
  transition: transform 220ms cubic-bezier(0.16, 1, 0.3, 1);
}
.ant-vid-strip:hover .ant-vid-strip-play-circle {
  transform: scale(1.1);
}
.ant-vid-strip-dur {
  position: absolute;
  right: 4px;
  bottom: 4px;
  padding: 1px 5px;
  border-radius: 3px;
  background: rgba(8, 13, 18, 0.8);
  color: #f8fafc;
  font-family: var(--f-mono, ui-monospace, monospace);
  font-size: 9.5px;
  font-weight: 600;
}
.ant-vid-strip-main {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.ant-vid-strip-kicker {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-family: var(--f-mono, ui-monospace, monospace);
  font-size: 10.5px;
  color: var(--c-ink3, #6c7a7b);
}
.ant-vid-strip-title {
  margin: 0;
  font-size: 14px;
  font-weight: 700;
  line-height: 1.35;
  color: var(--c-pine, #133f40);
}
.ant-vid-strip-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.ant-vid-strip-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px;
  border-radius: 3px;
  border: 1px solid var(--c-rule, rgba(28, 25, 23, 0.14));
  background: var(--c-sunk, #f4efe4);
  color: var(--c-ink2, #485455);
  font-size: 11px;
  cursor: pointer;
  transition: border-color 140ms ease, color 140ms ease;
}
.ant-vid-strip-chip:hover {
  border-color: var(--c-copper, #b35223);
  color: var(--c-copper, #b35223);
}
.ant-vid-strip-chip span {
  font-family: var(--f-mono, ui-monospace, monospace);
  font-size: 10px;
  color: var(--c-copper, #b35223);
  font-weight: 700;
}
.ant-vid-strip-cta {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: 999px;
  border: 1px solid transparent;
  background: var(--c-pine, #133f40);
  color: #fdfaf4;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: transform 180ms cubic-bezier(0.16, 1, 0.3, 1), background-color 160ms ease;
}
.ant-vid-strip-cta:hover,
.ant-vid-strip-cta:focus-visible {
  background: var(--c-copper, #b35223);
  transform: translateY(-1px);
  outline: none;
}

/* Cinema Theater Modal */
.ant-vid-cinema-backdrop {
  position: fixed;
  inset: 0;
  z-index: 10050;
  background: rgba(11, 16, 21, 0.8);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  animation: antVidFadeIn 220ms ease;
}
.ant-vid-cinema-dialog {
  width: min(1040px, 100%);
  max-height: 92vh;
  overflow-y: auto;
  border-radius: 8px;
  border: 1px solid var(--c-rule2, rgba(255, 255, 255, 0.18));
  border-top: 3px solid var(--c-copper, #b35223);
  background: var(--c-paper, #fdfaf4);
  color: var(--c-ink, #161a1b);
  padding: 16px 20px 18px;
  box-shadow: 0 28px 72px rgba(0, 0, 0, 0.5);
  animation: antVidSpringIn 280ms cubic-bezier(0.16, 1, 0.3, 1);
}
.ant-vid-cinema-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
  margin-bottom: 12px;
}
.ant-vid-cinema-close {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 11px;
  border-radius: 4px;
  border: 1px solid var(--c-rule, rgba(28, 25, 23, 0.18));
  background: var(--c-panel, #fffcf7);
  color: var(--c-ink, #161a1b);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}
.ant-vid-cinema-close:hover {
  border-color: var(--c-copper, #b35223);
  color: var(--c-copper, #b35223);
}

@keyframes antVidFadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}
@keyframes antVidSpringIn {
  from { opacity: 0; transform: translateY(10px) scale(0.96); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

@media (max-width: 840px) {
  .ant-vid-split,
  .ant-vid-beats.is-grid {
    grid-template-columns: 1fr;
  }
  .ant-vid-strip {
    flex-wrap: wrap;
    padding: 11px 12px;
  }
  .ant-vid-strip-thumb {
    width: 112px;
  }
  .ant-vid-strip-cta {
    width: 100%;
    justify-content: center;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ant-vid-element,
  .ant-vid-poster-layer,
  .ant-vid-poster-img,
  .ant-vid-medallion,
  .ant-vid-medallion::after,
  .ant-vid-hud,
  .ant-vid-captions,
  .ant-vid-beat,
  .ant-vid-cinema-backdrop,
  .ant-vid-cinema-dialog {
    transition: none !important;
    animation: none !important;
    transform: none !important;
  }
}
`;

export function ensureAntennaVideoStyles(doc: Document): void {
  const id = 'ant-video-explainer-styles';
  const existing = doc.getElementById(id);
  if (existing) {
    if (existing.textContent !== ANTENNA_VIDEO_CSS) {
      existing.textContent = ANTENNA_VIDEO_CSS;
    }
    return;
  }
  const style = doc.createElement('style');
  style.id = id;
  style.textContent = ANTENNA_VIDEO_CSS;
  doc.head?.appendChild(style);
}

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const rounded = Math.floor(sec);
  const m = Math.floor(rounded / 60);
  const s = rounded % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function getActiveBeatIndex(chapters: readonly AntennaVideoChapter[], currentTime: number): number {
  let idx = 0;
  for (let i = 0; i < chapters.length; i++) {
    if (currentTime + 0.15 >= chapters[i].timeSec) {
      idx = i;
    }
  }
  return idx;
}

function useVttCues(subtitlesSrc?: string): VttCue[] {
  const [cues, setCues] = useState<VttCue[]>([]);

  useEffect(() => {
    if (!subtitlesSrc) {
      setCues([]);
      return;
    }
    let cancelled = false;
    fetch(withBaseUrl(subtitlesSrc))
      .then((res) => (res.ok ? res.text() : ''))
      .then((text) => {
        if (!cancelled && text) {
          setCues(parseVtt(text));
        }
      })
      .catch(() => {
        if (!cancelled) setCues([]);
      });
    return () => {
      cancelled = true;
    };
  }, [subtitlesSrc]);

  return cues;
}

interface CoreVideoStageProps {
  spec: AntennaVideoExplainerSpec;
  cues: readonly VttCue[];
  instanceId: string;
  initialTimeSec?: number;
  autoStartOnMount?: boolean;
  observeScrollPause?: boolean;
  onExpandCinema?: (currentTime: number) => void;
  onTimeSync?: (currentTime: number) => void;
  layoutMode: 'split' | 'stack';
  onJumpSection?: (sectionNum: string) => void;
  videoRefExternal?: React.MutableRefObject<HTMLVideoElement | null>;
}

const CoreVideoStage: React.FC<CoreVideoStageProps> = ({
  spec,
  cues,
  instanceId,
  initialTimeSec = 0,
  autoStartOnMount = false,
  observeScrollPause = false,
  onExpandCinema,
  onTimeSync,
  layoutMode,
  onJumpSection,
  videoRefExternal,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scrubRef = useRef<HTMLDivElement | null>(null);
  const hudTimerRef = useRef<number | undefined>(undefined);

  const [preloadMode, setPreloadMode] = useState<'none' | 'auto'>(
    autoStartOnMount ? 'auto' : 'none',
  );
  const [started, setStarted] = useState<boolean>(autoStartOnMount);
  const [playing, setPlaying] = useState<boolean>(false);
  const [ended, setEnded] = useState<boolean>(false);
  const [scrollPaused, setScrollPaused] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);
  const [captionsOn, setCaptionsOn] = useState<boolean>(true);
  const [rateIdx, setRateIdx] = useState<number>(0);
  const [currentTime, setCurrentTime] = useState<number>(initialTimeSec);
  const [duration, setDuration] = useState<number>(spec.durationSec);
  const [hudVisible, setHudVisible] = useState<boolean>(true);

  const setMergedVideoRef = useCallback(
    (el: HTMLVideoElement | null) => {
      videoRef.current = el;
      if (videoRefExternal) {
        videoRefExternal.current = el;
      }
    },
    [videoRefExternal],
  );

  const scheduleHudHide = useCallback(() => {
    window.clearTimeout(hudTimerRef.current);
    setHudVisible(true);
    hudTimerRef.current = window.setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused) {
        setHudVisible(false);
      }
    }, 2200);
  }, []);

  useEffect(() => {
    return () => window.clearTimeout(hudTimerRef.current);
  }, []);

  const broadcastPlay = useCallback(() => {
    window.dispatchEvent(
      new CustomEvent(VIDEO_PLAY_BUS_EVENT, { detail: { instanceId } }),
    );
  }, [instanceId]);

  // Pause this player if another AntennaVideoExplainer begins playing
  useEffect(() => {
    const onOtherPlay = (ev: Event) => {
      const detail = (ev as CustomEvent<{ instanceId?: string }>).detail;
      if (detail?.instanceId !== instanceId && videoRef.current && !videoRef.current.paused) {
        videoRef.current.pause();
      }
    };
    window.addEventListener(VIDEO_PLAY_BUS_EVENT, onOtherPlay);
    return () => window.removeEventListener(VIDEO_PLAY_BUS_EVENT, onOtherPlay);
  }, [instanceId]);

  // Optional scroll-out auto-pause for inline player
  useEffect(() => {
    if (!observeScrollPause || !stageRef.current || typeof IntersectionObserver === 'undefined') {
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.intersectionRatio < 0.2 && videoRef.current && !videoRef.current.paused) {
          videoRef.current.pause();
          setScrollPaused(true);
        }
      },
      { threshold: [0, 0.2, 0.5] },
    );
    obs.observe(stageRef.current);
    return () => obs.disconnect();
  }, [observeScrollPause]);

  const startPlaybackAt = useCallback(
    (seekSec?: number) => {
      const video = videoRef.current;
      if (!video) return;
      setPreloadMode('auto');
      setStarted(true);
      setEnded(false);
      setScrollPaused(false);
      if (typeof seekSec === 'number' && Number.isFinite(seekSec)) {
        video.currentTime = Math.max(0, Math.min(seekSec, duration || spec.durationSec));
        setCurrentTime(video.currentTime);
      }
      broadcastPlay();
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // If browser blocks unmuted autoplay on programmatic open, fallback gracefully to paused HUD
          setPlaying(false);
          setHudVisible(true);
        });
      }
      scheduleHudHide();
    },
    [broadcastPlay, duration, scheduleHudHide, spec.durationSec],
  );

  // Auto-start when opened via strip / Cinema Modal
  useEffect(() => {
    if (!autoStartOnMount) return;
    startPlaybackAt(initialTimeSec);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStartOnMount]);

  const togglePlayPause = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (!started || video.paused || video.ended) {
      startPlaybackAt(video.ended ? 0 : undefined);
    } else {
      video.pause();
      setHudVisible(true);
    }
  }, [started, startPlaybackAt]);

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setMuted(video.muted);
    scheduleHudHide();
  }, [scheduleHudHide]);

  const cycleRate = useCallback(() => {
    const nextIdx = (rateIdx + 1) % PLAYBACK_RATES.length;
    setRateIdx(nextIdx);
    if (videoRef.current) {
      videoRef.current.playbackRate = PLAYBACK_RATES[nextIdx];
    }
    scheduleHudHide();
  }, [rateIdx, scheduleHudHide]);

  const handleNativeFullscreen = useCallback(() => {
    const el = stageRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen?.();
    } else {
      void el.requestFullscreen?.();
    }
  }, []);

  const seekByFraction = useCallback(
    (clientX: number) => {
      const bar = scrubRef.current;
      const video = videoRef.current;
      if (!bar || !video) return;
      const rect = bar.getBoundingClientRect();
      if (rect.width <= 0) return;
      const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const total = duration || spec.durationSec;
      const targetSec = pct * total;
      video.currentTime = targetSec;
      setCurrentTime(targetSec);
      onTimeSync?.(targetSec);
      setEnded(false);
      setScrollPaused(false);
      scheduleHudHide();
    },
    [duration, onTimeSync, scheduleHudHide, spec.durationSec],
  );

  const handleScrubPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    seekByFraction(e.clientX);
    const onMove = (ev: PointerEvent) => seekByFraction(ev.clientX);
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleStageKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === ' ' || e.key === 'k') {
      e.preventDefault();
      togglePlayPause();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (videoRef.current) {
        const next = Math.max(0, videoRef.current.currentTime - 5);
        videoRef.current.currentTime = next;
        setCurrentTime(next);
      }
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (videoRef.current) {
        const next = Math.min(duration || spec.durationSec, videoRef.current.currentTime + 5);
        videoRef.current.currentTime = next;
        setCurrentTime(next);
      }
    } else if (e.key === 'm' || e.key === 'M') {
      e.preventDefault();
      toggleMute();
    } else if (e.key === 'c' || e.key === 'C') {
      e.preventDefault();
      setCaptionsOn((v) => !v);
    }
  };

  const totalSec = duration || spec.durationSec;
  const progressPct = totalSec > 0 ? Math.min(100, Math.max(0, (currentTime / totalSec) * 100)) : 0;
  const activeCue = captionsOn && started ? findActiveCue(cues, currentTime) : null;
  const activeBeatIdx = getActiveBeatIndex(spec.chapters, currentTime);
  const showHud = started && (!playing || hudVisible);

  const stageEl = (
    <div
      ref={stageRef}
      className={`ant-vid-stage${started ? ' is-started' : ''}${showHud ? ' has-hud' : ''}`}
      tabIndex={0}
      role="region"
      aria-label={`${spec.title} 视频播放器`}
      onPointerEnter={() => setPreloadMode('auto')}
      onFocus={() => setPreloadMode('auto')}
      onPointerMove={() => {
        if (started) scheduleHudHide();
      }}
      onKeyDown={handleStageKeyDown}
    >
      <video
        ref={setMergedVideoRef}
        src={withBaseUrl(spec.videoSrc)}
        poster={withBaseUrl(spec.posterSrc)}
        preload={preloadMode}
        playsInline
        muted={muted}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
          if (initialTimeSec > 0 && e.currentTarget.currentTime < 0.1) {
            e.currentTarget.currentTime = initialTimeSec;
          }
        }}
        onTimeUpdate={(e) => {
          const t = e.currentTarget.currentTime;
          setCurrentTime(t);
          onTimeSync?.(t);
        }}
        onPlay={() => {
          setPlaying(true);
          setEnded(false);
          setScrollPaused(false);
          scheduleHudHide();
        }}
        onPause={() => {
          setPlaying(false);
          setHudVisible(true);
        }}
        onEnded={() => {
          setPlaying(false);
          setEnded(true);
          setHudVisible(true);
        }}
        className="ant-vid-element"
      />

      {started && (
        <div
          className="ant-vid-click-surface"
          onClick={togglePlayPause}
          aria-hidden="true"
        />
      )}

      {/* Resting Poster Overlay */}
      <button
        type="button"
        className={`ant-vid-poster-layer${started ? ' is-hidden' : ''}`}
        onClick={() => startPlaybackAt(0)}
        onPointerEnter={() => setPreloadMode('auto')}
        aria-label={`点击播放讲解视频：${spec.title}（${formatClock(spec.durationSec)}）`}
      >
        <img
          src={withBaseUrl(spec.posterSrc)}
          alt={spec.title}
          className="ant-vid-poster-img"
          loading="lazy"
          decoding="async"
        />
        <span className="ant-vid-poster-scrim" aria-hidden="true" />
        <div className="ant-vid-poster-top">
          <span className="ant-vid-pill">
            <span className="ant-vid-pill-dot" aria-hidden="true" />
            <span>{spec.speakerTag} · 附中文字幕</span>
          </span>
          <span className="ant-vid-pill">{formatClock(spec.durationSec)}</span>
        </div>

        <div className="ant-vid-medallion-wrap">
          <span className="ant-vid-medallion" aria-hidden="true">
            <Play size={24} fill="currentColor" style={{ marginLeft: 3 }} />
          </span>
          <span className="ant-vid-medallion-hint">点击有声播放 · 1080p60</span>
        </div>

        <div className="ant-vid-poster-bottom">
          <span>含 {spec.chapters.length} 个物理要点分段跳转</span>
          <span>Space 暂停 · M 静音</span>
        </div>
      </button>

      {/* Scroll-out Paused or Ended Overlay */}
      {started && (ended || scrollPaused) && !playing && (
        <div className="ant-vid-status-overlay">
          <span className="ant-vid-pill">
            {ended ? '讲解播放完毕 · 0:38' : '已随滚屏自动暂停，避免打断阅读'}
          </span>
          <div className="ant-vid-status-actions">
            <button
              type="button"
              className="ant-vid-status-btn"
              onClick={() => startPlaybackAt(ended ? 0 : currentTime)}
            >
              {ended ? <RotateCcw size={14} aria-hidden="true" /> : <Play size={14} fill="currentColor" aria-hidden="true" />}
              <span>{ended ? `重播 ${formatClock(totalSec)}` : '继续播放'}</span>
            </button>
            {ended && (
              <button
                type="button"
                className="ant-vid-status-btn is-ghost"
                onClick={() => {
                  if (videoRef.current) videoRef.current.currentTime = 0;
                  setCurrentTime(0);
                  setEnded(false);
                  setStarted(false);
                }}
              >
                <span>返回封面</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Custom WebVTT Subtitle Overlay */}
      {activeCue && (
        <div className="ant-vid-captions" aria-live="polite">
          <span className="ant-vid-captions-text">{activeCue.text}</span>
        </div>
      )}

      {/* Translucent Auto-Hiding HUD */}
      {started && (
        <div className="ant-vid-hud" onClick={(e) => e.stopPropagation()}>
          <div
            ref={scrubRef}
            className="ant-vid-scrub"
            role="slider"
            aria-label="视频播放进度"
            aria-valuemin={0}
            aria-valuemax={Math.round(totalSec)}
            aria-valuenow={Math.round(currentTime)}
            onPointerDown={handleScrubPointerDown}
          >
            <div className="ant-vid-scrub-track">
              <div className="ant-vid-scrub-fill" style={{ width: `${progressPct}%` }}>
                <span className="ant-vid-scrub-thumb" />
              </div>
              {spec.chapters.map((ch) => {
                if (ch.timeSec <= 0 || totalSec <= 0) return null;
                const leftPct = Math.min(98, Math.max(2, (ch.timeSec / totalSec) * 100));
                return (
                  <span
                    key={ch.label}
                    className="ant-vid-scrub-tick"
                    style={{ left: `${leftPct}%` }}
                    title={`${formatClock(ch.timeSec)} ${ch.label}`}
                  />
                );
              })}
            </div>
          </div>

          <div className="ant-vid-controls-row">
            <div className="ant-vid-controls-group">
              <button
                type="button"
                className="ant-vid-ctrl-btn"
                onClick={togglePlayPause}
                aria-label={playing ? '暂停' : '播放'}
              >
                {playing ? <Pause size={15} /> : <Play size={15} fill="currentColor" />}
              </button>
              <button
                type="button"
                className="ant-vid-ctrl-btn"
                onClick={toggleMute}
                aria-label={muted ? '取消静音' : '静音'}
              >
                {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
              </button>
              <span className="ant-vid-time">
                {formatClock(currentTime)} / {formatClock(totalSec)}
              </span>
            </div>

            <div className="ant-vid-controls-group">
              <button
                type="button"
                className="ant-vid-ctrl-btn"
                onClick={cycleRate}
                aria-label="切换倍速"
                title="点击切换播放倍速"
              >
                <span>{PLAYBACK_RATES[rateIdx]}×</span>
              </button>
              {cues.length > 0 && (
                <button
                  type="button"
                  className={`ant-vid-ctrl-btn${captionsOn ? ' is-on' : ''}`}
                  onClick={() => setCaptionsOn((v) => !v)}
                  aria-pressed={captionsOn}
                  aria-label={captionsOn ? '隐藏中文字幕' : '显示中文字幕'}
                >
                  <Captions size={14} aria-hidden="true" />
                  <span>字幕</span>
                </button>
              )}
              {onExpandCinema ? (
                <button
                  type="button"
                  className="ant-vid-ctrl-btn"
                  onClick={() => onExpandCinema(videoRef.current?.currentTime ?? currentTime)}
                  aria-label="影院放大播放"
                  title="影院模式放大播放"
                >
                  <Maximize2 size={14} aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  className="ant-vid-ctrl-btn"
                  onClick={handleNativeFullscreen}
                  aria-label="全屏播放"
                  title="全屏播放"
                >
                  <Expand size={14} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );

  const beatsEl = (
    <div
      className={`ant-vid-beats${layoutMode === 'stack' ? ' is-grid' : ''}`}
      role="list"
      aria-label="微课核心知识点时间轴"
    >
      {spec.chapters.map((beat, idx) => {
        const isActive = started && activeBeatIdx === idx;
        return (
          <button
            key={beat.label}
            type="button"
            role="listitem"
            className={`ant-vid-beat${isActive ? ' is-active' : ''}`}
            onClick={() => startPlaybackAt(beat.timeSec)}
          >
            <span className="ant-vid-beat-time">{formatClock(beat.timeSec)}</span>
            <span className="ant-vid-beat-body">
              <span className="ant-vid-beat-top">
                <span>{beat.label}</span>
                {beat.sectionRef && (
                  <span
                    className="ant-vid-beat-sec"
                    onClick={
                      onJumpSection
                        ? (ev) => {
                            ev.stopPropagation();
                            onJumpSection(beat.sectionRef!.replace(/^§/, ''));
                          }
                        : undefined
                    }
                  >
                    {beat.sectionRef}
                  </span>
                )}
              </span>
              <span className="ant-vid-beat-detail">{beat.detail}</span>
            </span>
          </button>
        );
      })}
    </div>
  );

  if (layoutMode === 'stack') {
    return (
      <div className="ant-vid-modal-stack">
        {stageEl}
        {beatsEl}
      </div>
    );
  }

  return (
    <div className="ant-vid-split">
      {stageEl}
      <div className="ant-vid-side">
        <p className="ant-vid-subtitle">{spec.subtitle}</p>
        {beatsEl}
      </div>
    </div>
  );
};

export const AntennaVideoExplainer: React.FC<AntennaVideoExplainerProps> = React.memo(({
  antennaId,
  variant = 'inline',
  portalDocument,
  onJumpSection,
}) => {
  const entry = getAntennaById(antennaId);
  const spec = entry?.videoExplainer;
  const reactId = useId();
  const inlineId = `${reactId}-inline`;
  const cinemaId = `${reactId}-cinema`;

  const inlineVideoRef = useRef<HTMLVideoElement | null>(null);
  const cues = useVttCues(spec?.subtitlesSrc);

  const [cinemaOpen, setCinemaOpen] = useState(false);
  const [cinemaSeedTime, setCinemaSeedTime] = useState(0);
  const cinemaLatestTimeRef = useRef(0);

  // Inject styles into both active portalDocument (Ch05 iframe) and top-level document (for Cinema Modal)
  useEffect(() => {
    if (portalDocument) {
      ensureAntennaVideoStyles(portalDocument);
    }
    if (typeof document !== 'undefined') {
      ensureAntennaVideoStyles(document);
    }
  }, [portalDocument]);

  // Close Cinema Modal on Escape & lock background scroll
  useEffect(() => {
    if (!cinemaOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCinemaOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [cinemaOpen]);

  const openCinemaAt = useCallback((timeSec: number) => {
    if (inlineVideoRef.current && !inlineVideoRef.current.paused) {
      inlineVideoRef.current.pause();
    }
    setCinemaSeedTime(timeSec);
    cinemaLatestTimeRef.current = timeSec;
    setCinemaOpen(true);
  }, []);

  const closeCinema = useCallback(() => {
    setCinemaOpen(false);
    if (inlineVideoRef.current && cinemaLatestTimeRef.current > 0) {
      inlineVideoRef.current.currentTime = cinemaLatestTimeRef.current;
    }
  }, []);

  const stripDurationLabel = useMemo(
    () => (spec ? formatClock(spec.durationSec) : '0:00'),
    [spec],
  );

  if (!entry || !spec) return null;

  const cinemaModal =
    cinemaOpen && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="ant-vid-cinema-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={`${spec.title} 视频影院`}
            data-antenna-video={entry.id}
            onClick={closeCinema}
          >
            <div className="ant-vid-cinema-dialog" onClick={(e) => e.stopPropagation()}>
              <div className="ant-vid-cinema-head">
                <div className="ant-vid-head-left">
                  <div className="ant-vid-kicker">
                    <span className="ant-vid-kicker-accent">微课视频精讲 · {entry.sectionRef}</span>
                    <span aria-hidden="true">·</span>
                    <span>{spec.speakerTag}</span>
                    <span aria-hidden="true">·</span>
                    <span>{stripDurationLabel}</span>
                  </div>
                  <h4 className="ant-vid-title">{spec.title}</h4>
                </div>
                <button
                  type="button"
                  className="ant-vid-cinema-close"
                  onClick={closeCinema}
                  aria-label="关闭视频影院"
                >
                  <X size={15} aria-hidden="true" />
                  <span>关闭</span>
                </button>
              </div>
              <CoreVideoStage
                spec={spec}
                cues={cues}
                instanceId={cinemaId}
                initialTimeSec={cinemaSeedTime}
                autoStartOnMount
                layoutMode="stack"
                onTimeSync={(t) => {
                  cinemaLatestTimeRef.current = t;
                }}
                onJumpSection={(sec) => {
                  closeCinema();
                  onJumpSection?.(sec);
                }}
              />
            </div>
          </div>,
          document.body,
        )
      : null;

  if (variant === 'strip') {
    return (
      <div className="ant-vid-strip" data-antenna-video={entry.id}>
        <button
          type="button"
          className="ant-vid-strip-thumb"
          onClick={() => openCinemaAt(0)}
          aria-label={`播放微课视频：${spec.title}（${stripDurationLabel}）`}
        >
          <img
            src={withBaseUrl(spec.posterSrc)}
            alt={spec.title}
            loading="lazy"
            decoding="async"
          />
          <span className="ant-vid-strip-play" aria-hidden="true">
            <span className="ant-vid-strip-play-circle">
              <Play size={14} fill="currentColor" style={{ marginLeft: 2 }} />
            </span>
          </span>
          <span className="ant-vid-strip-dur">{stripDurationLabel}</span>
        </button>

        <div className="ant-vid-strip-main">
          <div className="ant-vid-strip-kicker">
            <span className="ant-vid-kicker-accent">微课视频导读 · {stripDurationLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{spec.speakerTag}</span>
            <span aria-hidden="true">·</span>
            <span>点击即播，支持字幕与要点跳转</span>
          </div>
          <h4 className="ant-vid-strip-title">{spec.title}</h4>
          <div className="ant-vid-strip-chips">
            {spec.chapters.map((ch) => (
              <button
                key={ch.label}
                type="button"
                className="ant-vid-strip-chip"
                onClick={() => openCinemaAt(ch.timeSec)}
                title={`从 ${formatClock(ch.timeSec)} 开始播放：${ch.detail}`}
              >
                <span>{formatClock(ch.timeSec)}</span>
                {ch.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          className="ant-vid-strip-cta"
          onClick={() => openCinemaAt(0)}
        >
          <Play size={14} fill="currentColor" aria-hidden="true" />
          <span>观看讲解</span>
          <ChevronRight size={14} aria-hidden="true" />
        </button>

        {cinemaModal}
      </div>
    );
  }

  if (variant === 'modal-pane') {
    return (
      <div data-antenna-video={entry.id}>
        <CoreVideoStage
          spec={spec}
          cues={cues}
          instanceId={inlineId}
          layoutMode="stack"
          onJumpSection={onJumpSection}
        />
      </div>
    );
  }

  return (
    <section
      className="ant-vid-card"
      data-antenna-video={entry.id}
      aria-label={`微课视频讲解：${spec.title}`}
    >
      <div className="ant-vid-head">
        <div className="ant-vid-head-left">
          <div className="ant-vid-kicker">
            <span className="ant-vid-kicker-accent">微课视频精讲 · {stripDurationLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{spec.speakerTag}</span>
            <span aria-hidden="true">·</span>
            <span>1080p60 实景剖析</span>
          </div>
          <h5 className="ant-vid-title">{spec.title}</h5>
        </div>

        <button
          type="button"
          className="ant-vid-expand-btn"
          onClick={() => openCinemaAt(inlineVideoRef.current?.currentTime ?? 0)}
        >
          <Maximize2 size={13} aria-hidden="true" />
          <span>影院放大</span>
        </button>
      </div>

      <CoreVideoStage
        spec={spec}
        cues={cues}
        instanceId={inlineId}
        observeScrollPause
        layoutMode="split"
        onExpandCinema={openCinemaAt}
        onJumpSection={onJumpSection}
        videoRefExternal={inlineVideoRef}
      />

      {cinemaModal}
    </section>
  );
});
