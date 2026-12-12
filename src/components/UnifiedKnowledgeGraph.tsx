import React, { useEffect, useId, useMemo, useState } from 'react';
import type { ActiveChapter } from '../data/bookCatalog.ts';
import {
  computeUnifiedKgLayout,
  getNodeCausality,
  getRelationLabel,
  getRoleLabel,
  sectionToAnchorId,
  type UnifiedKgEdge,
  type UnifiedKgLane,
  type UnifiedKgNode,
} from '../utils/knowledgeGraphLayout.ts';
import { RichText } from './RichText.tsx';
import { UNIFIED_REVIEW_CSS } from '../styles/unifiedReviewCss.ts';

export interface UnifiedKgHighlightGroup {
  id: string;
  label: string;
  color: string;
  description?: string;
}

export interface UnifiedKnowledgeGraphProps {
  chapter: number;
  title?: string;
  subtitle: string;
  lanes: UnifiedKgLane[];
  nodes: UnifiedKgNode[];
  edges: UnifiedKgEdge[];
  defaultSelectedId?: string;
  onSelectChapter?: (ch: ActiveChapter) => void;
  onNavigateSection?: (section: string, sectionId?: string) => void;
  highlightGroups?: UnifiedKgHighlightGroup[];
  extraHeaderSlot?: React.ReactNode;
}

export function ensureUnifiedReviewStyles(doc: Document | null | undefined): void {
  if (!doc || !doc.head) return;
  if (doc.getElementById('unified-review-styles')) return;
  const style = doc.createElement('style');
  style.id = 'unified-review-styles';
  style.textContent = UNIFIED_REVIEW_CSS;
  doc.head.appendChild(style);
}

function truncateSvgLabel(label: string, maxUnits: number): string[] {
  const measure = (s: string) => {
    let u = 0;
    for (const ch of s) {
      u += /[\u4e00-\u9fff\uff00-\uffef]/.test(ch) ? 1 : 0.56;
    }
    return u;
  };

  if (measure(label) <= maxUnits) return [label];

  // Try splitting cleanly near middle at separator or punctuation
  const total = measure(label);
  const half = total / 2;
  let bestIdx = -1;
  let bestDist = Infinity;
  let acc = 0;

  for (let i = 0; i < label.length; i++) {
    const ch = label[i];
    acc += /[\u4e00-\u9fff\uff00-\uffef]/.test(ch) ? 1 : 0.56;
    if (i > 1 && i < label.length - 1) {
      const isSep = ch === ' ' || ch === '/' || ch === '·' || ch === '与' || ch === '和' || ch === '及';
      const dist = Math.abs(acc - half) - (isSep ? 0.8 : 0);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = ch === ' ' ? i : i + 1;
      }
    }
  }

  if (bestIdx <= 0) return [label];
  const line1 = label.slice(0, bestIdx).trim();
  const line2 = label.slice(bestIdx).trim();
  return line2 ? [line1, line2] : [line1];
}

export function UnifiedKnowledgeGraph({
  chapter,
  title = '本章知识图谱',
  subtitle,
  lanes,
  nodes,
  edges,
  defaultSelectedId,
  onSelectChapter,
  onNavigateSection,
  highlightGroups,
  extraHeaderSlot,
}: UnifiedKnowledgeGraphProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const [activeLane, setActiveLane] = useState<string>('all');
  const [activeGroup, setActiveGroup] = useState<string>('all');

  const initialNodeId = useMemo(() => {
    if (defaultSelectedId && nodes.some((n) => n.id === defaultSelectedId)) {
      return defaultSelectedId;
    }
    const theorem = nodes.find((n) => n.role === 'theorem');
    if (theorem) return theorem.id;
    const core = nodes.find((n) => n.role === 'core');
    return core?.id ?? nodes[0]?.id ?? null;
  }, [defaultSelectedId, nodes]);

  const [selectedId, setSelectedId] = useState<string | null>(initialNodeId);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  useEffect(() => {
    ensureUnifiedReviewStyles(typeof document !== 'undefined' ? document : null);
  }, []);

  useEffect(() => {
    setSelectedId(initialNodeId);
  }, [initialNodeId]);

  const layout = useMemo(
    () => computeUnifiedKgLayout(lanes, nodes, edges),
    [lanes, nodes, edges]
  );

  const focusId = hoveredId ?? selectedId;

  const causality = useMemo(
    () => getNodeCausality(selectedId, nodes, edges),
    [selectedId, nodes, edges]
  );

  const connectedToFocus = useMemo(() => {
    const set = new Set<string>();
    if (!focusId) return set;
    set.add(focusId);
    for (const e of edges) {
      if (e.from === focusId) set.add(e.to);
      if (e.to === focusId) set.add(e.from);
    }
    return set;
  }, [focusId, edges]);

  const activeGroupObj = useMemo(
    () => highlightGroups?.find((g) => g.id === activeGroup) ?? null,
    [highlightGroups, activeGroup]
  );

  const nodeMatchesFilter = (node: UnifiedKgNode): boolean => {
    if (activeGroup !== 'all') {
      return Boolean(node.tags?.includes(activeGroup));
    }
    if (activeLane === 'all') return true;
    if (node.lane === activeLane) return true;
    // Also keep directly linked prereq/forward/method nodes partially visible when connected to active lane
    return edges.some((e) => {
      if (e.from === node.id) {
        const target = layout.nodeMap[e.to]?.node;
        return target?.lane === activeLane;
      }
      if (e.to === node.id) {
        const source = layout.nodeMap[e.from]?.node;
        return source?.lane === activeLane;
      }
      return false;
    });
  };

  const handleJumpToSection = (section: string, sectionId?: string) => {
    if (onNavigateSection) {
      onNavigateSection(section, sectionId);
      return;
    }
    const anchor = sectionId ?? sectionToAnchorId(section);
    const el = document.getElementById(anchor);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleJumpToChapter = (targetChapter: number) => {
    if (onSelectChapter && targetChapter >= 1 && targetChapter <= 12) {
      onSelectChapter(targetChapter as ActiveChapter);
    }
  };

  const selectedNode = causality.node;
  const selectedLaneObj = selectedNode
    ? lanes.find((l) => l.id === selectedNode.lane)
    : undefined;

  return (
    <section
      className="ukg-shell"
      aria-label={`第 ${chapter} 章知识图谱`}
      data-unified-kg={`ch${String(chapter).padStart(2, '0')}`}
    >
      <div className="ukg-head">
        <div>
          <p className="ukg-eyebrow">第 {chapter} 章 · 知识图谱</p>
          <h3 className="ukg-title">{title}</h3>
          <p className="ukg-subtitle">
            <RichText text={subtitle} />
          </p>
        </div>

        <div className="ukg-controls">
          <span className="ukg-meta">
            {nodes.length} 个概念 · {edges.length} 条因果关联
          </span>
          {extraHeaderSlot}
          <div className="ukg-seg" role="tablist" aria-label="按本章主线筛选">
            <button
              type="button"
              role="tab"
              aria-selected={activeLane === 'all' && activeGroup === 'all'}
              className={`ukg-seg-btn ${activeLane === 'all' && activeGroup === 'all' ? 'is-active' : ''}`}
              onClick={() => {
                setActiveLane('all');
                setActiveGroup('all');
              }}
            >
              全部主线
            </button>
            {lanes.map((lane) => (
              <button
                key={lane.id}
                type="button"
                role="tab"
                aria-selected={activeLane === lane.id && activeGroup === 'all'}
                className={`ukg-seg-btn ${activeLane === lane.id && activeGroup === 'all' ? 'is-active' : ''}`}
                onClick={() => {
                  setActiveGroup('all');
                  setActiveLane(lane.id);
                }}
              >
                <span className="ukg-dot" style={{ background: lane.color }} aria-hidden="true" />
                {lane.indexLabel} {lane.title}
              </button>
            ))}
          </div>
        </div>
      </div>

      {highlightGroups && highlightGroups.length > 0 && (
        <div className="ukg-highways">
          <span className="ukg-hw-label">贯通脉络高亮</span>
          <button
            type="button"
            className={`ukg-hw-btn ${activeGroup === 'all' ? 'is-active' : ''}`}
            onClick={() => setActiveGroup('all')}
          >
            全部显示
          </button>
          {highlightGroups.map((g) => (
            <button
              key={g.id}
              type="button"
              className={`ukg-hw-btn ${activeGroup === g.id ? 'is-active' : ''}`}
              onClick={() => {
                setActiveLane('all');
                setActiveGroup(activeGroup === g.id ? 'all' : g.id);
              }}
            >
              <span className="ukg-dot" style={{ background: g.color }} aria-hidden="true" />
              {g.label}
            </button>
          ))}
          {activeGroupObj?.description && (
            <span className="ukg-hw-desc">
              <RichText text={activeGroupObj.description} />
            </span>
          )}
        </div>
      )}

      <div className="ukg-svg-frame">
        <svg
          className="ukg-svg"
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          role="img"
          aria-label={`第 ${chapter} 章知识图谱：包含先修基础、三条核心主线与启后延伸`}
        >
          <defs>
            <marker
              id={`ukg-arrow-base-${uid}`}
              viewBox="0 0 8 8"
              refX="7"
              refY="4"
              markerWidth="5.5"
              markerHeight="5.5"
              orient="auto-start-reverse"
            >
              <path d="M1,1.2 L7,4 L1,6.8 Z" fill="var(--c-ink2)" />
            </marker>
            <marker
              id={`ukg-arrow-tradeoff-${uid}`}
              viewBox="0 0 8 8"
              refX="7"
              refY="4"
              markerWidth="5.5"
              markerHeight="5.5"
              orient="auto-start-reverse"
            >
              <path d="M1,1.2 L7,4 L1,6.8 Z" fill="var(--c-warn, var(--c-grating))" />
            </marker>
            <marker
              id={`ukg-arrow-bridge-${uid}`}
              viewBox="0 0 8 8"
              refX="7"
              refY="4"
              markerWidth="5.5"
              markerHeight="5.5"
              orient="auto-start-reverse"
            >
              <path d="M1,1.2 L7,4 L1,6.8 Z" fill="var(--c-beam)" />
            </marker>
          </defs>

          {/* Band 1: Prereq */}
          {layout.prereqBand && (
            <g>
              <rect
                x={layout.prereqBand.x}
                y={layout.prereqBand.y}
                width={layout.prereqBand.w}
                height={layout.prereqBand.h}
                rx={8}
                fill="var(--c-sunk)"
                stroke="var(--c-rule)"
                strokeDasharray="4 4"
                strokeWidth={1}
              />
              <text
                x={layout.prereqBand.x + 14}
                y={layout.prereqBand.y + 18}
                fontSize={11}
                fontWeight={600}
                fill="var(--c-ink3)"
                style={{ fontFamily: 'var(--f-mono)' }}
              >
                {layout.prereqBand.label}
              </text>
            </g>
          )}

          {/* Band 2: Three narrative lane columns */}
          {layout.laneColumns.map((col) => {
            const laneDimmed =
              activeGroup === 'all' &&
              activeLane !== 'all' &&
              activeLane !== col.lane.id;
            return (
              <g key={col.lane.id} opacity={laneDimmed ? 0.32 : 1}>
                <rect
                  x={col.x}
                  y={col.y}
                  width={col.w}
                  height={col.h}
                  rx={8}
                  fill="var(--c-sunk)"
                  stroke="var(--c-rule)"
                  strokeWidth={1}
                />
                {/* Crisp 2px top accent rule */}
                <line
                  x1={col.x + 8}
                  y1={col.y + 1}
                  x2={col.x + col.w - 8}
                  y2={col.y + 1}
                  stroke={col.lane.color}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                />
                <text
                  x={col.x + 14}
                  y={col.y + 24}
                  fontSize={13}
                  fontWeight={600}
                  fill="var(--c-ink)"
                  style={{ fontFamily: 'var(--f-ui)' }}
                >
                  {col.lane.indexLabel} {col.lane.title}
                </text>
                {col.lane.sectionRange && (
                  <text
                    x={col.x + col.w - 14}
                    y={col.y + 24}
                    textAnchor="end"
                    fontSize={11}
                    fill="var(--c-ink3)"
                    style={{ fontFamily: 'var(--f-mono)' }}
                  >
                    §{col.lane.sectionRange}
                  </text>
                )}
                <text
                  x={col.x + 14}
                  y={col.y + 44}
                  fontSize={11}
                  fill="var(--c-ink2)"
                  style={{ fontFamily: 'var(--f-ui)' }}
                >
                  {col.lane.question.length > 26
                    ? `${col.lane.question.slice(0, 26)}…`
                    : col.lane.question}
                </text>
                <line
                  x1={col.x + 12}
                  y1={col.y + 54}
                  x2={col.x + col.w - 12}
                  y2={col.y + 54}
                  stroke="var(--c-rule)"
                  strokeWidth={1}
                />
              </g>
            );
          })}

          {/* Optional Band 3: Methods */}
          {layout.methodBand && (
            <g>
              <rect
                x={layout.methodBand.x}
                y={layout.methodBand.y}
                width={layout.methodBand.w}
                height={layout.methodBand.h}
                rx={8}
                fill="var(--c-sunk)"
                stroke="var(--c-rule)"
                strokeWidth={1}
              />
              <text
                x={layout.methodBand.x + 14}
                y={layout.methodBand.y + 18}
                fontSize={11}
                fontWeight={600}
                fill="var(--c-amp)"
                style={{ fontFamily: 'var(--f-mono)' }}
              >
                {layout.methodBand.label}
              </text>
            </g>
          )}

          {/* Band 4: Forward / Applications */}
          {layout.forwardBand && (
            <g>
              <rect
                x={layout.forwardBand.x}
                y={layout.forwardBand.y}
                width={layout.forwardBand.w}
                height={layout.forwardBand.h}
                rx={8}
                fill="var(--c-sunk)"
                stroke="var(--c-rule)"
                strokeDasharray="4 4"
                strokeWidth={1}
              />
              <text
                x={layout.forwardBand.x + 14}
                y={layout.forwardBand.y + 18}
                fontSize={11}
                fontWeight={600}
                fill="var(--c-beam)"
                style={{ fontFamily: 'var(--f-mono)' }}
              >
                {layout.forwardBand.label}
              </text>
            </g>
          )}

          {/* Edges */}
          <g>
            {layout.edges.map((item, idx) => {
              const { edge, path } = item;
              const srcNode = layout.nodeMap[edge.from]?.node;
              const dstNode = layout.nodeMap[edge.to]?.node;
              if (!srcNode || !dstNode) return null;

              const isIncident =
                focusId !== null && (edge.from === focusId || edge.to === focusId);
              const passesFilter =
                activeGroup !== 'all'
                  ? Boolean(
                      srcNode.tags?.includes(activeGroup) &&
                        dstNode.tags?.includes(activeGroup)
                    )
                  : activeLane === 'all' ||
                    srcNode.lane === activeLane ||
                    dstNode.lane === activeLane;

              let opacity = 0.24;
              if (activeGroup !== 'all') {
                opacity = passesFilter ? (isIncident ? 0.95 : 0.72) : 0.06;
              } else if (isIncident) {
                opacity = 0.92;
              } else if (focusId !== null) {
                opacity = passesFilter ? 0.12 : 0.05;
              } else if (!passesFilter) {
                opacity = 0.06;
              }

              const isTradeoff = edge.relation === 'tradeoff';
              const isBridge =
                edge.relation === 'prereq' ||
                edge.relation === 'forward' ||
                edge.relation === 'analogy' ||
                edge.relation === 'method';

              const strokeColor =
                activeGroup !== 'all' && passesFilter && activeGroupObj
                  ? activeGroupObj.color
                  : isTradeoff
                    ? 'var(--c-warn, var(--c-grating))'
                    : isBridge
                      ? 'var(--c-beam)'
                      : 'var(--c-ink2)';

              const dashArray = isTradeoff
                ? '5 3'
                : isBridge
                  ? '2.5 3.5'
                  : undefined;

              const markerEnd = isTradeoff
                ? `url(#ukg-arrow-tradeoff-${uid})`
                : isBridge
                  ? `url(#ukg-arrow-bridge-${uid})`
                  : `url(#ukg-arrow-base-${uid})`;

              return (
                <path
                  key={`${edge.from}-${edge.to}-${idx}`}
                  d={path}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={isIncident ? 1.85 : 1.15}
                  strokeDasharray={dashArray}
                  opacity={opacity}
                  markerEnd={markerEnd}
                />
              );
            })}
          </g>

          {/* Nodes */}
          <g>
            {layout.nodes.map((item) => {
              const { node, x, y, w, h, cx, cy, color, band } = item;
              const isSelected = node.id === selectedId;
              const isHovered = node.id === hoveredId;
              const isConnected = focusId ? connectedToFocus.has(node.id) : true;
              const inFilter = nodeMatchesFilter(node);

              let opacity = 1;
              if (!inFilter) {
                opacity = 0.22;
              } else if (focusId && !isConnected && activeGroup === 'all') {
                opacity = 0.44;
              }

              const isDashed = band === 'prereq' || band === 'forward';
              const isTheorem = node.role === 'theorem';
              const strokeColor = isSelected || isHovered
                ? color
                : isTheorem
                  ? color
                  : 'var(--c-rule2)';
              const strokeW = isSelected ? 2.1 : isHovered || isTheorem ? 1.55 : 1;

              const maxUnits = Math.max(7, Math.floor((w - 22) / 11.2));
              const lines =
                band === 'lane'
                  ? truncateSvgLabel(node.label, maxUnits)
                  : [node.label];
              const metaText =
                band === 'lane'
                  ? node.section
                    ? `§${node.section}`
                    : ''
                  : node.originLabel ?? '';

              return (
                <g
                  key={node.id}
                  className="ukg-node-group"
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected}
                  aria-label={`${node.label}${metaText ? `（${metaText}）` : ''}`}
                  onClick={() => setSelectedId(node.id)}
                  onMouseEnter={() => setHoveredId(node.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedId(node.id);
                    }
                  }}
                >
                  {/* Opaque backing prevents background edges from bleeding through dimmed cards */}
                  <rect
                    x={x}
                    y={y}
                    width={w}
                    height={h}
                    rx={6}
                    fill={band === 'lane' ? 'var(--c-panel)' : 'var(--c-paper)'}
                    stroke="none"
                  />

                  <g opacity={opacity}>
                    <rect
                      x={x}
                      y={y}
                      width={w}
                      height={h}
                      rx={6}
                      fill={
                        isSelected
                          ? 'color-mix(in srgb, var(--c-panel) 94%, var(--c-beam))'
                          : 'transparent'
                      }
                      stroke={strokeColor}
                      strokeWidth={strokeW}
                      strokeDasharray={isDashed ? '4 2.5' : undefined}
                    />

                    {/* Subtle role dot for theorems or selected node */}
                    {(isTheorem || isSelected) && (
                      <circle
                        cx={x + 9}
                        cy={y + 9}
                        r={3}
                        fill={color}
                      />
                    )}

                    {band === 'lane' && lines.length === 2 ? (
                      <>
                        <text
                          x={cx}
                          y={y + 17}
                          textAnchor="middle"
                          fontSize={11.5}
                          fontWeight={isSelected || isTheorem ? 600 : 500}
                          fill="var(--c-ink)"
                          style={{ fontFamily: 'var(--f-ui)' }}
                        >
                          {lines[0]}
                        </text>
                        <text
                          x={cx}
                          y={y + 32}
                          textAnchor="middle"
                          fontSize={11.5}
                          fontWeight={isSelected || isTheorem ? 600 : 500}
                          fill="var(--c-ink)"
                          style={{ fontFamily: 'var(--f-ui)' }}
                        >
                          {lines[1]}
                        </text>
                      </>
                    ) : (
                      <>
                        <text
                          x={cx}
                          y={metaText && band === 'lane' ? y + 19 : cy + 4}
                          textAnchor="middle"
                          fontSize={band === 'lane' ? 12 : 11.2}
                          fontWeight={isSelected || isTheorem ? 600 : 500}
                          fill={band === 'prereq' ? 'var(--c-ink2)' : 'var(--c-ink)'}
                          style={{ fontFamily: 'var(--f-ui)' }}
                        >
                          {lines[0]}
                        </text>
                        {metaText && band === 'lane' && (
                          <text
                            x={cx}
                            y={y + 34}
                            textAnchor="middle"
                            fontSize={10}
                            fill="var(--c-ink3)"
                            style={{ fontFamily: 'var(--f-mono)' }}
                          >
                            {metaText}
                          </text>
                        )}
                      </>
                    )}
                  </g>
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      {/* Quiet edge legend */}
      <div className="ukg-legend">
        <div className="ukg-legend-items">
          <span className="ukg-legend-item">
            <span className="ukg-legend-line" aria-hidden="true" />
            推导演进
          </span>
          <span className="ukg-legend-item">
            <span className="ukg-legend-line is-tradeoff" aria-hidden="true" />
            工程折衷
          </span>
          <span className="ukg-legend-item">
            <span className="ukg-legend-line is-bridge" aria-hidden="true" />
            承前启后 / 对偶与方法
          </span>
        </div>
        <span>点击任意概念节点，可沿下方因果链前后追溯或直达正文</span>
      </div>

      {/* Unified 3-part causal narrative inspector */}
      {selectedNode && (
        <div className="ukg-inspector" aria-live="polite">
          {/* Column 1: Current concept */}
          <div className="ukg-insp-col">
            <p className="ukg-insp-kicker">
              <span
                className="ukg-dot"
                style={{
                  background:
                    layout.nodeMap[selectedNode.id]?.color ?? 'var(--c-ink3)',
                }}
                aria-hidden="true"
              />
              当前概念 · {getRoleLabel(selectedNode.role)}
              {selectedLaneObj ? ` · ${selectedLaneObj.indexLabel} ${selectedLaneObj.title}` : ''}
            </p>
            <h4 className="ukg-insp-name">
              <RichText text={selectedNode.label} />
            </h4>
            <p className="ukg-insp-attrs">
              {[
                selectedNode.section ? `§${selectedNode.section}` : null,
                selectedNode.originLabel ?? null,
                selectedNode.derivation ? `推导 ${selectedNode.derivation}` : null,
                selectedNode.sandbox ? `实验 ${selectedNode.sandbox}` : null,
              ]
                .filter(Boolean)
                .join(' · ') || `第 ${chapter} 章核心节点`}
            </p>
            {selectedNode.note && (
              <p className="ukg-insp-note">
                <RichText text={selectedNode.note} />
              </p>
            )}
            <div className="ukg-insp-actions">
              {selectedNode.section && (
                <button
                  type="button"
                  className="ukg-jump-btn"
                  onClick={() =>
                    handleJumpToSection(selectedNode.section!, selectedNode.sectionId)
                  }
                >
                  跳转至 §{selectedNode.section} 正文 →
                </button>
              )}
              {selectedNode.targetChapter &&
                selectedNode.targetChapter !== chapter &&
                onSelectChapter && (
                  <button
                    type="button"
                    className="ukg-jump-btn"
                    onClick={() => handleJumpToChapter(selectedNode.targetChapter!)}
                  >
                    前往第 {selectedNode.targetChapter} 章 →
                  </button>
                )}
            </div>
          </div>

          {/* Column 2: Upstream prerequisites */}
          <div className="ukg-insp-col">
            <p className="ukg-insp-kicker">
              承前依据（来自何处 · {causality.upstream.length}）
            </p>
            {causality.upstream.length > 0 ? (
              <ul className="ukg-rel-list">
                {causality.upstream.map((item) => (
                  <li key={item.node.id} className="ukg-rel-item">
                    <button
                      type="button"
                      className="ukg-rel-btn"
                      onClick={() => setSelectedId(item.node.id)}
                    >
                      <span className="ukg-rel-head">
                        <span>← {item.node.label}</span>
                        <span
                          className={`ukg-rel-kind ${item.relation === 'tradeoff' ? 'is-tradeoff' : ''}`}
                        >
                          {getRelationLabel(item.relation)}
                        </span>
                      </span>
                      {item.note && (
                        <span className="ukg-rel-note">
                          <RichText text={item.note} />
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="ukg-rel-empty">
                此节点为本章逻辑起点之一，直接由物理公理或先修基础引入。
              </p>
            )}
          </div>

          {/* Column 3: Downstream evolution */}
          <div className="ukg-insp-col">
            <p className="ukg-insp-kicker">
              启后演进（引向何方 · {causality.downstream.length}）
            </p>
            {causality.downstream.length > 0 ? (
              <ul className="ukg-rel-list">
                {causality.downstream.map((item) => (
                  <li key={item.node.id} className="ukg-rel-item">
                    <button
                      type="button"
                      className="ukg-rel-btn"
                      onClick={() => setSelectedId(item.node.id)}
                    >
                      <span className="ukg-rel-head">
                        <span>{item.node.label} →</span>
                        <span
                          className={`ukg-rel-kind ${item.relation === 'tradeoff' ? 'is-tradeoff' : ''}`}
                        >
                          {getRelationLabel(item.relation)}
                        </span>
                      </span>
                      {item.note && (
                        <span className="ukg-rel-note">
                          <RichText text={item.note} />
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="ukg-rel-empty">
                此节点为本章终点或跨章出口，用于工程落地与后续章节展开。
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
