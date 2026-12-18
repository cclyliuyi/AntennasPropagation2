export const UNIFIED_REVIEW_CSS = `
/* =========================================================
   Unified Knowledge Graph (.ukg-*) & Review Cards (.urc-*)
   Shared across Chapters 1-12 (including Chapter 5 iframe)
   ========================================================= */

.ukg-shell,
.urc-shell {
  font-family: var(--f-ui);
  color: var(--c-ink);
  background: var(--c-panel);
  border: 1px solid var(--c-rule);
  border-radius: 10px;
  padding: 20px 22px 22px;
  margin: 20px 0 28px;
}

.ukg-head,
.urc-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px 18px;
  margin-bottom: 14px;
}

.ukg-eyebrow,
.urc-eyebrow {
  font-family: var(--f-mono);
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--c-copper, #b35223);
  font-weight: 600;
  margin: 0 0 3px;
}

.ukg-title,
.urc-title {
  font-family: var(--f-edition, var(--f-head, serif));
  font-size: 19px;
  font-weight: 700;
  line-height: 1.32;
  color: var(--c-pine, var(--c-ink));
  margin: 0;
}

.ukg-subtitle,
.urc-subtitle {
  font-size: 13px;
  line-height: 1.55;
  color: var(--c-ink2);
  margin: 4px 0 0;
}

.ukg-controls,
.urc-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.ukg-meta,
.urc-meta {
  font-family: var(--f-mono);
  font-size: 12px;
  color: var(--c-ink3);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.ukg-seg,
.urc-seg {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border: 1px solid var(--c-rule);
  border-radius: 7px;
  background: var(--c-sunk);
}

.ukg-seg-btn,
.urc-seg-btn {
  appearance: none;
  border: none;
  background: transparent;
  color: var(--c-ink2);
  font-family: var(--f-ui);
  font-size: 12px;
  line-height: 1.2;
  padding: 6px 10px;
  border-radius: 5px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  transition: background-color 0.15s ease, color 0.15s ease;
  white-space: nowrap;
}

.ukg-seg-btn:hover,
.urc-seg-btn:hover {
  color: var(--c-ink);
}

.ukg-seg-btn.is-active,
.urc-seg-btn.is-active {
  background: var(--c-panel);
  color: var(--c-ink);
  font-weight: 500;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
}

.ukg-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex: none;
}

.ukg-highways {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  padding: 8px 12px;
  border: 1px solid var(--c-rule);
  border-radius: 8px;
  background: var(--c-sunk);
  font-size: 12px;
  color: var(--c-ink2);
}

.ukg-hw-label {
  font-weight: 500;
  color: var(--c-ink);
  margin-right: 2px;
}

.ukg-hw-btn {
  appearance: none;
  border: 1px solid var(--c-rule);
  background: var(--c-panel);
  color: var(--c-ink2);
  font-size: 12px;
  padding: 4px 10px;
  border-radius: 6px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  transition: border-color 0.15s ease, color 0.15s ease, background-color 0.15s ease;
}

.ukg-hw-btn:hover {
  border-color: var(--c-rule2);
  color: var(--c-ink);
}

.ukg-hw-btn.is-active {
  border-color: var(--c-ink);
  color: var(--c-ink);
  font-weight: 500;
}

.ukg-hw-desc {
  width: 100%;
  font-size: 12px;
  color: var(--c-ink2);
  margin-top: 2px;
}

.ukg-svg-frame {
  border: 1px solid var(--c-rule);
  border-radius: 8px;
  background: var(--c-paper);
  overflow-x: auto;
  overflow-y: hidden;
  padding: 6px 4px;
}

.ukg-svg {
  display: block;
  width: 100%;
  min-width: 760px;
  height: auto;
  user-select: none;
}

.ukg-node-group {
  cursor: pointer;
  outline: none;
}

.ukg-node-group:focus-visible rect {
  stroke-width: 2.2;
}

.ukg-legend {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 18px;
  margin-top: 10px;
  padding: 0 2px;
  font-size: 12px;
  color: var(--c-ink3);
}

.ukg-legend-items {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
}

.ukg-legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.ukg-legend-line {
  display: inline-block;
  width: 20px;
  height: 0;
  border-top: 1.5px solid var(--c-ink2);
}

.ukg-legend-line.is-tradeoff {
  border-top-style: dashed;
  border-top-color: var(--c-warn, var(--c-grating));
}

.ukg-legend-line.is-bridge {
  border-top-style: dotted;
  border-top-color: var(--c-beam);
}

/* Unified 3-column causal narrative inspector */
.ukg-inspector {
  margin-top: 14px;
  padding: 16px 18px;
  border: 1px solid var(--c-rule);
  border-radius: 8px;
  background: var(--c-sunk);
  display: grid;
  grid-template-columns: minmax(240px, 1.25fr) minmax(200px, 1fr) minmax(200px, 1fr);
  gap: 16px 20px;
  align-items: start;
}

@media (max-width: 860px) {
  .ukg-inspector {
    grid-template-columns: 1fr;
  }
}

.ukg-insp-col {
  min-width: 0;
}

.ukg-insp-col + .ukg-insp-col {
  border-left: 1px solid var(--c-rule);
  padding-left: 18px;
}

@media (max-width: 860px) {
  .ukg-insp-col + .ukg-insp-col {
    border-left: none;
    border-top: 1px solid var(--c-rule);
    padding-left: 0;
    padding-top: 12px;
  }
}

.ukg-insp-kicker {
  font-family: var(--f-mono);
  font-size: 11px;
  letter-spacing: 0.04em;
  color: var(--c-ink3);
  margin: 0 0 6px;
  display: flex;
  align-items: center;
  gap: 6px;
}

.ukg-insp-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--c-ink);
  line-height: 1.35;
  margin: 0;
}

.ukg-insp-attrs {
  font-family: var(--f-mono);
  font-size: 12px;
  color: var(--c-ink3);
  margin: 4px 0 0;
}

.ukg-insp-note {
  font-size: 13px;
  line-height: 1.6;
  color: var(--c-ink2);
  margin: 8px 0 0;
}

.ukg-insp-actions {
  margin-top: 10px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.ukg-jump-btn {
  appearance: none;
  border: 1px solid var(--c-rule2);
  background: var(--c-panel);
  color: var(--c-ink);
  font-family: var(--f-ui);
  font-size: 12px;
  font-weight: 500;
  padding: 5px 11px;
  border-radius: 6px;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.ukg-jump-btn:hover {
  border-color: var(--c-ink);
  background: var(--c-paper);
}

.ukg-rel-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.ukg-rel-item {
  margin: 0;
}

.ukg-rel-btn {
  appearance: none;
  width: 100%;
  text-align: left;
  border: 1px solid transparent;
  background: var(--c-panel);
  color: var(--c-ink);
  padding: 6px 9px;
  border-radius: 6px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 2px;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.ukg-rel-btn:hover {
  border-color: var(--c-rule2);
}

.ukg-rel-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  font-size: 12.5px;
  font-weight: 500;
  line-height: 1.35;
}

.ukg-rel-kind {
  font-family: var(--f-mono);
  font-size: 11px;
  font-weight: 400;
  color: var(--c-ink3);
  white-space: nowrap;
}

.ukg-rel-kind.is-tradeoff {
  color: var(--c-warn, var(--c-grating));
}

.ukg-rel-note {
  font-size: 11.5px;
  color: var(--c-ink2);
  line-height: 1.4;
}

.ukg-rel-empty {
  font-size: 12.5px;
  color: var(--c-ink3);
  margin: 2px 0 0;
  line-height: 1.5;
}

/* =========================================================
   Unified Review Cards (.urc-*)
   ========================================================= */

.urc-progress-track {
  width: 100%;
  height: 3px;
  background: var(--c-rule);
  border-radius: 99px;
  overflow: hidden;
  margin-bottom: 16px;
}

.urc-progress-fill {
  height: 100%;
  background: var(--c-ok);
  border-radius: 99px;
  transition: width 0.25s ease;
}

.urc-util-btn {
  appearance: none;
  border: 1px solid var(--c-rule);
  background: var(--c-panel);
  color: var(--c-ink2);
  font-family: var(--f-ui);
  font-size: 12px;
  padding: 6px 10px;
  border-radius: 6px;
  cursor: pointer;
  transition: border-color 0.15s ease, color 0.15s ease;
  white-space: nowrap;
}

.urc-util-btn:hover {
  border-color: var(--c-rule2);
  color: var(--c-ink);
}

.urc-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(295px, 1fr));
  gap: 14px;
}

.urc-card {
  display: flex;
  flex-direction: column;
  background: var(--c-paper);
  border: 1px solid var(--c-rule);
  border-radius: 9px;
  overflow: hidden;
  transition: border-color 0.18s ease, background-color 0.18s ease;
}

.urc-card:hover {
  border-color: var(--c-rule2);
}

.urc-card.is-mastered {
  border-color: color-mix(in srgb, var(--c-ok) 55%, var(--c-rule));
}

.urc-card-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  padding: 11px 14px 8px;
  border-bottom: 1px solid var(--c-rule);
  background: var(--c-panel);
}

.urc-card-meta {
  display: flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
  font-size: 11.5px;
  color: var(--c-ink3);
  line-height: 1.4;
  white-space: nowrap;
  overflow: hidden;
}

.urc-card-topic {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.urc-card-index {
  font-family: var(--f-mono);
  font-variant-numeric: tabular-nums;
  color: var(--c-ink2);
  font-weight: 500;
  flex: none;
}

.urc-card-side {
  font-family: var(--f-mono);
  font-size: 11px;
  color: var(--c-ink3);
  white-space: nowrap;
  flex: none;
}

.urc-card-side.is-back {
  color: var(--c-beam);
  font-weight: 500;
}

.urc-card-body {
  appearance: none;
  border: none;
  background: transparent;
  text-align: left;
  width: 100%;
  flex: 1;
  min-height: 126px;
  padding: 14px 15px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  gap: 8px;
  transition: background-color 0.15s ease;
}

.urc-card-body:hover {
  background: color-mix(in srgb, var(--c-sunk) 65%, transparent);
}

.urc-card-body.is-flipped {
  background: var(--c-sunk);
}

.urc-question-wrap {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.urc-contrast-line {
  font-size: 11.5px;
  line-height: 1.45;
  color: var(--c-geom);
  margin: 0;
}

.urc-question {
  font-size: 14px;
  font-weight: 500;
  line-height: 1.65;
  color: var(--c-ink);
  margin: 0;
}

.urc-answer-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.urc-answer-question-recap {
  font-size: 12px;
  line-height: 1.5;
  color: var(--c-ink3);
  margin: 0;
  padding-bottom: 6px;
  border-bottom: 1px dashed var(--c-rule);
}

.urc-answer {
  font-size: 13.5px;
  font-weight: 400;
  line-height: 1.68;
  color: var(--c-ink);
  margin: 0;
}

.urc-card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px;
  border-top: 1px solid var(--c-rule);
  background: var(--c-panel);
}

.urc-foot-left {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.urc-card-btn {
  appearance: none;
  border: 1px solid transparent;
  background: transparent;
  color: var(--c-ink2);
  font-family: var(--f-ui);
  font-size: 12px;
  padding: 4px 8px;
  border-radius: 5px;
  cursor: pointer;
  transition: color 0.15s ease, background-color 0.15s ease, border-color 0.15s ease;
}

.urc-card-btn:hover {
  color: var(--c-ink);
  background: var(--c-sunk);
}

.urc-master-btn {
  appearance: none;
  border: 1px solid var(--c-rule);
  background: var(--c-paper);
  color: var(--c-ink2);
  font-family: var(--f-ui);
  font-size: 12px;
  padding: 4px 10px;
  border-radius: 5px;
  cursor: pointer;
  transition: border-color 0.15s ease, color 0.15s ease, background-color 0.15s ease;
}

.urc-master-btn:hover {
  border-color: var(--c-rule2);
  color: var(--c-ink);
}

.urc-master-btn.is-mastered {
  border-color: var(--c-ok);
  color: var(--c-ok);
  background: color-mix(in srgb, var(--c-ok) 9%, var(--c-panel));
  font-weight: 500;
}

.urc-empty {
  padding: 28px 16px;
  text-align: center;
  border: 1px dashed var(--c-rule);
  border-radius: 8px;
  background: var(--c-paper);
  font-size: 13px;
  color: var(--c-ink2);
}

/* =========================================================
   Unified Cross-Course Methodology & Transfer Studio (.umb-*)
   Shared across Chapters 1-12 (including Chapter 5 iframe)
   ========================================================= */

.umb-shell {
  font-family: var(--f-ui);
  color: var(--c-ink);
  background: var(--c-panel);
  border: 1px solid var(--c-rule);
  border-radius: 10px;
  padding: 20px 22px 22px;
  margin: 20px 0 28px;
}

.umb-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px 18px;
  margin-bottom: 14px;
}

.umb-head > div:first-child {
  flex: 1 1 480px;
  min-width: 0;
}

.umb-head .umb-mode-seg {
  min-width: 0;
  max-width: 100%;
  flex-wrap: wrap;
}
.umb-head .umb-mode-seg button {
  white-space: normal;
  overflow-wrap: anywhere;
}

.umb-eyebrow {
  font-family: var(--f-mono);
  font-size: 11px;
  letter-spacing: 0.08em;
  color: var(--c-copper, #b35223);
  font-weight: 600;
  margin: 0 0 4px;
}

.umb-title {
  font-family: var(--f-edition, var(--f-head, serif));
  font-size: 19px;
  font-weight: 700;
  line-height: 1.34;
  color: var(--c-pine, var(--c-ink));
  margin: 0;
  text-wrap: balance;
}

.umb-thesis {
  font-size: 13px;
  line-height: 1.6;
  color: var(--c-ink2);
  margin: 5px 0 0;
  max-width: 72ch;
}

.umb-mode-seg {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border: 1px solid var(--c-rule);
  border-radius: 7px;
  background: var(--c-sunk);
}

.umb-seg-btn {
  appearance: none;
  border: none;
  background: transparent;
  color: var(--c-ink2);
  font-family: var(--f-ui);
  font-size: 12px;
  line-height: 1.2;
  padding: 6px 11px;
  border-radius: 5px;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.umb-seg-btn:hover {
  color: var(--c-ink);
}

.umb-seg-btn.is-active {
  background: var(--c-panel);
  color: var(--c-ink);
  font-weight: 500;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
}

.umb-method-strip {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 10px;
  margin-bottom: 16px;
}

.umb-method-card {
  background: var(--c-paper);
  border: 1px solid var(--c-rule);
  border-radius: 8px;
  padding: 11px 13px;
}

.umb-method-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 4px;
}

.umb-method-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--c-ink);
}

.umb-method-q {
  font-size: 12px;
  line-height: 1.55;
  color: var(--c-ink2);
  margin: 0;
}

.umb-subtabs {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--c-rule);
}

.umb-subtab-label {
  font-size: 12px;
  color: var(--c-ink3);
}

.umb-iso-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  align-items: stretch;
}

@media (max-width: 860px) {
  .umb-iso-grid {
    grid-template-columns: 1fr;
  }
}

.umb-iso-col {
  background: var(--c-paper);
  border: 1px solid var(--c-rule);
  border-radius: 8px;
  padding: 14px 15px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.umb-iso-col.is-bridge {
  background: var(--c-sunk);
  border-color: var(--c-rule2);
}

.umb-iso-kicker {
  font-family: var(--f-mono);
  font-size: 11px;
  color: var(--c-ink3);
  margin: 0;
}

.umb-iso-heading {
  font-size: 14px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--c-ink);
  margin: 0;
}

.umb-iso-formula {
  padding: 8px 10px;
  border-radius: 6px;
  border: 1px solid var(--c-rule);
  background: var(--c-panel);
  overflow-x: auto;
  font-size: 13px;
}

.umb-iso-formula .katex {
  white-space: nowrap;
}

.umb-iso-copy {
  font-size: 13px;
  line-height: 1.62;
  color: var(--c-ink2);
  margin: 0;
}

.umb-iso-foot {
  margin-top: auto;
  padding-top: 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

/* 4-step Transfer Protocol */
.umb-steps-bar {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  margin-bottom: 12px;
}

@media (max-width: 780px) {
  .umb-steps-bar {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.umb-step-btn {
  appearance: none;
  text-align: left;
  border: 1px solid var(--c-rule);
  background: var(--c-paper);
  color: var(--c-ink2);
  border-radius: 7px;
  padding: 9px 11px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 2px;
  transition: border-color 0.15s ease, background-color 0.15s ease, color 0.15s ease;
}

.umb-step-btn:hover {
  border-color: var(--c-rule2);
  color: var(--c-ink);
}

.umb-step-btn.is-active {
  background: var(--c-sunk);
  border-color: var(--c-beam);
  color: var(--c-ink);
}

.umb-step-btn.is-break.is-active {
  border-color: var(--c-warn, var(--c-grating));
}

.umb-step-num {
  font-family: var(--f-mono);
  font-size: 10.5px;
  color: var(--c-ink3);
}

.umb-step-title {
  font-size: 12.5px;
  font-weight: 600;
}

.umb-step-stage {
  background: var(--c-paper);
  border: 1px solid var(--c-rule);
  border-radius: 8px;
  padding: 16px 18px;
}

.umb-step-stage-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 8px;
}

.umb-step-stage-title {
  font-size: 14.5px;
  font-weight: 600;
  color: var(--c-ink);
  margin: 0;
}

.umb-step-stage-case {
  font-size: 12px;
  color: var(--c-ink3);
}

.umb-step-stage-text {
  font-size: 13.5px;
  line-height: 1.72;
  color: var(--c-ink);
  margin: 0;
}

.umb-step-nav {
  margin-top: 14px;
  padding-top: 10px;
  border-top: 1px solid var(--c-rule);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.umb-overview-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

@media (max-width: 780px) {
  .umb-overview-grid {
    grid-template-columns: 1fr;
  }
}

.umb-overview-item {
  background: var(--c-paper);
  border: 1px solid var(--c-rule);
  border-radius: 8px;
  padding: 13px 14px;
}

.umb-overview-item h4 {
  font-size: 13px;
  font-weight: 600;
  color: var(--c-ink);
  margin: 0 0 6px;
}

.umb-overview-item p {
  font-size: 12.5px;
  line-height: 1.62;
  color: var(--c-ink2);
  margin: 0;
}

/* Transfer Self-Check */
.umb-quiz-box {
  background: var(--c-paper);
  border: 1px solid var(--c-rule);
  border-radius: 8px;
  padding: 16px 18px;
}

.umb-quiz-prompt {
  font-size: 14px;
  font-weight: 500;
  line-height: 1.68;
  color: var(--c-ink);
  margin: 6px 0 12px;
}

.umb-quiz-options {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.umb-quiz-opt {
  appearance: none;
  text-align: left;
  width: 100%;
  border: 1px solid var(--c-rule);
  background: var(--c-panel);
  color: var(--c-ink);
  border-radius: 7px;
  padding: 10px 13px;
  font-family: var(--f-ui);
  font-size: 13px;
  line-height: 1.55;
  cursor: pointer;
  display: flex;
  align-items: baseline;
  gap: 10px;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.umb-quiz-opt:hover {
  border-color: var(--c-rule2);
  background: var(--c-sunk);
}

.umb-quiz-opt.is-correct {
  border-color: var(--c-ok);
  background: color-mix(in srgb, var(--c-ok) 10%, var(--c-panel));
}

.umb-quiz-opt.is-wrong {
  border-color: var(--c-warn, var(--c-grating));
  background: color-mix(in srgb, var(--c-warn, var(--c-grating)) 10%, var(--c-panel));
}

.umb-quiz-letter {
  font-family: var(--f-mono);
  font-size: 12px;
  font-weight: 600;
  color: var(--c-ink3);
  flex: none;
}

.umb-quiz-feedback {
  margin-top: 12px;
  padding: 12px 14px;
  border-radius: 7px;
  border: 1px solid var(--c-rule2);
  background: var(--c-sunk);
  font-size: 13px;
  line-height: 1.65;
  color: var(--c-ink);
}

.umb-quiz-feedback strong {
  display: block;
  margin-bottom: 4px;
}

.umb-footer-bridge {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--c-rule);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 12.5px;
  color: var(--c-ink2);
}

.umb-ch-links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

/* =========================================================
   Whole-Book Cross-Course Methodology Atlas (.bma-*)
   ========================================================= */

.bma-shell {
  margin-top: 28px;
}

.bma-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}

.bma-tabs {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  margin-bottom: 16px;
}

@media (max-width: 900px) {
  .bma-tabs {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.bma-method-btn {
  appearance: none;
  text-align: left;
  border: 1px solid var(--c-binding, var(--c-rule));
  background: var(--c-sheet, var(--c-panel));
  color: var(--c-caption, var(--c-ink2));
  border-radius: 8px;
  padding: 10px 12px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 3px;
  transition: border-color 0.15s ease, background-color 0.15s ease, color 0.15s ease;
}

.bma-method-btn:hover {
  border-color: var(--c-copper, #a74a1f);
  color: var(--c-pine, var(--c-ink));
}

.bma-method-btn.is-active {
  border-color: var(--c-copper, #a74a1f);
  background: color-mix(in srgb, var(--c-copper, #a74a1f) 7%, var(--c-sheet, var(--c-sunk)));
  color: var(--c-pine, var(--c-ink));
  box-shadow: inset 0 0 0 1px var(--c-copper, #a74a1f);
}

.bma-method-id {
  font-family: var(--f-mono);
  font-size: 11px;
  color: var(--c-copper, #a74a1f);
  font-weight: 600;
}

.bma-method-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--c-pine, var(--c-ink));
  line-height: 1.3;
}

.bma-method-count {
  font-size: 11.5px;
  color: var(--c-caption, var(--c-ink3));
}

.bma-detail {
  background: var(--c-sheet, var(--c-panel));
  border: 1px solid var(--c-binding, var(--c-rule));
  border-radius: 10px;
  padding: 18px 20px;
}

.bma-detail-grid {
  display: grid;
  grid-template-columns: minmax(260px, 1.05fr) minmax(300px, 1.45fr);
  gap: 20px;
  align-items: start;
}

@media (max-width: 880px) {
  .bma-detail-grid {
    grid-template-columns: 1fr;
  }
}

.bma-detail-left {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.bma-detail-title {
  font-family: var(--f-edition, var(--f-head, serif));
  font-size: 19px;
  font-weight: 700;
  color: var(--c-pine, var(--c-ink));
  margin: 0;
}

.bma-meta-q {
  font-size: 14px;
  font-weight: 500;
  line-height: 1.6;
  color: var(--c-ink);
  margin: 0;
}

.bma-copy {
  font-size: 13px;
  line-height: 1.65;
  color: var(--c-ink2);
  margin: 0;
}

.bma-kv-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--c-rule);
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--c-ink2);
}

.bma-kv-list strong {
  color: var(--c-ink);
}

.bma-chapter-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 10px;
}

.bma-ch-card {
  appearance: none;
  text-align: left;
  border: 1px solid var(--c-rule);
  background: var(--c-paper);
  border-radius: 8px;
  padding: 12px 13px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 5px;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.bma-ch-card:hover {
  border-color: var(--c-copper, #a74a1f);
  background: color-mix(in srgb, var(--c-copper, #a74a1f) 5%, var(--c-sheet, var(--c-sunk)));
}

.bma-ch-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  color: var(--c-caption, var(--c-ink3));
}

.bma-ch-title {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--c-pine, var(--c-ink));
}

.bma-ch-case {
  font-size: 12px;
  line-height: 1.5;
  color: var(--c-caption, var(--c-ink2));
}

.bma-course-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 14px;
}

.bma-course-btn {
  appearance: none;
  border: 1px solid var(--c-binding, var(--c-rule));
  background: var(--c-sheet, var(--c-panel));
  color: var(--c-caption, var(--c-ink2));
  font-family: var(--f-ui);
  font-size: 12.5px;
  padding: 7px 12px;
  border-radius: 7px;
  cursor: pointer;
  white-space: nowrap;
  transition: border-color 0.15s ease, background-color 0.15s ease, color 0.15s ease;
}

.bma-course-btn:hover {
  border-color: var(--c-copper, #a74a1f);
  color: var(--c-pine, var(--c-ink));
}

.bma-course-btn.is-active {
  border-color: var(--c-copper, #a74a1f);
  background: color-mix(in srgb, var(--c-copper, #a74a1f) 8%, var(--c-sheet, var(--c-sunk)));
  color: var(--c-pine, var(--c-ink));
  font-weight: 600;
}

/* =========================================================
   Editorial Engineering Case Card (.eng-case-*)
   Shared into Chapter 5 iframe portal for visual parity
   ========================================================= */
.eng-case-card {
  margin: 20px 0 24px;
  padding: 18px 20px;
  border: 1px solid var(--c-rule);
  border-radius: 10px;
  background: var(--c-panel);
  color: var(--c-ink);
  font-family: var(--f-ui);
}

.eng-case-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 14px;
  padding-bottom: 10px;
  margin-bottom: 10px;
  border-bottom: 1px solid var(--c-rule);
}

.eng-case-kicker {
  font-family: var(--f-mono);
  font-size: 11.5px;
  letter-spacing: 0.04em;
  color: var(--c-copper, #b35223);
  font-weight: 600;
}

.eng-case-title {
  margin: 0 0 8px;
  font-family: var(--f-edition, var(--f-head, serif));
  font-size: 17.5px;
  font-weight: 700;
  line-height: 1.4;
  color: var(--c-pine, var(--c-ink));
}

.eng-case-prose {
  margin: 0 0 12px;
  font-size: 13.5px;
  line-height: 1.72;
  color: var(--c-ink2);
}

.eng-case-prose strong {
  color: var(--c-ink);
}

.eng-case-metrics {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 8px;
  margin: 12px 0;
}

.eng-case-metric {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 9px 11px;
  border: 1px solid var(--c-rule);
  border-radius: 7px;
  background: var(--c-sunk);
  min-width: 0;
}

.eng-case-metric-lb {
  font-size: 11px;
  color: var(--c-ink3);
  line-height: 1.35;
}

.eng-case-metric-val {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--c-ink);
  line-height: 1.35;
}

.eng-case-formula {
  margin: 12px 0;
  padding: 10px 14px;
  border: 1px solid var(--c-rule);
  border-radius: 7px;
  background: var(--c-paper);
  overflow-x: auto;
}

.eng-case-ethics {
  margin: 10px 0 0;
  padding-top: 10px;
  border-top: 1px solid var(--c-rule);
  font-size: 13px;
  line-height: 1.68;
  color: var(--c-ink2);
}

.eng-case-ethics strong {
  color: var(--c-ink);
}

.t2-lab-export {
  margin: 18px 0 8px;
  border: 1px solid var(--c-rule2);
  border-radius: 10px;
  background: var(--c-panel);
  overflow: hidden;
}

.t2-lab-export-bar {
  padding: 14px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}

.t2-lab-export-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1 1 260px;
}

.t2-lab-export-kicker {
  font-family: var(--f-mono);
  font-size: 11px;
  color: var(--c-copper, #a74a1f);
}

.t2-lab-export-meta strong {
  font-size: 14.5px;
  color: var(--c-ink);
}

.t2-lab-export-meta small {
  font-size: 12px;
  color: var(--c-ink3);
}

.t2-lab-export-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.t2-student-drawer {
  padding: 12px 16px;
  border-top: 1px solid var(--c-rule);
  background: var(--c-paper);
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px 18px;
}

.t2-inline-input {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  color: var(--c-ink2);
}

.t2-inline-input input {
  height: 30px;
  padding: 0 9px;
  border: 1px solid var(--c-rule2);
  border-radius: 6px;
  background: var(--c-panel);
  color: var(--c-ink);
  font-size: 12.5px;
  width: 148px;
}

.t2-code-drawer {
  border-top: 1px solid var(--c-rule);
  background: var(--c-sunk);
}

.t2-code-head {
  padding: 10px 16px;
  border-bottom: 1px solid var(--c-rule);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  font-size: 12px;
  color: var(--c-ink2);
}

.t2-code-pre {
  margin: 0;
  padding: 14px 16px;
  overflow-x: auto;
  font-family: var(--f-mono);
  font-size: 12.2px;
  line-height: 1.62;
  color: var(--c-ink);
  background: var(--c-paper);
}

html[data-presenter="on"] .rail,
html[data-presenter="on"] aside {
  display: none !important;
}

html[data-presenter="on"] main,
html[data-presenter="on"] .col,
html[data-presenter="on"] .wide {
  max-width: 1320px !important;
  margin-left: auto !important;
  margin-right: auto !important;
}

html[data-presenter="on"] p,
html[data-presenter="on"] li {
  font-size: 1.15rem !important;
  line-height: 1.8 !important;
}

html[data-presenter="on"] .katex {
  font-size: 1.22em !important;
}
`;
