export type UnifiedKgRole =
  | 'prereq'
  | 'core'
  | 'theorem'
  | 'engineering'
  | 'forward'
  | 'method';

export type UnifiedKgRelation =
  | 'derives'
  | 'tradeoff'
  | 'prereq'
  | 'forward'
  | 'analogy'
  | 'method';

export interface UnifiedKgLane {
  id: string;
  indexLabel: string;
  title: string;
  sectionRange?: string;
  question: string;
  color: string;
}

export interface UnifiedKgNode {
  id: string;
  label: string;
  lane: string;
  role: UnifiedKgRole;
  section?: string;
  sectionId?: string;
  derivation?: string;
  sandbox?: string;
  targetChapter?: number;
  originLabel?: string;
  note?: string;
  tags?: string[];
}

export interface UnifiedKgEdge {
  from: string;
  to: string;
  relation: UnifiedKgRelation;
  note?: string;
}

export interface LayoutBandBox {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LayoutLaneColumn {
  lane: UnifiedKgLane;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PositionedKgNode {
  node: UnifiedKgNode;
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
  band: 'prereq' | 'lane' | 'method' | 'forward';
  color: string;
}

export interface PositionedKgEdge {
  edge: UnifiedKgEdge;
  path: string;
}

export interface UnifiedKgLayout {
  width: number;
  height: number;
  prereqBand?: LayoutBandBox;
  laneColumns: LayoutLaneColumn[];
  methodBand?: LayoutBandBox;
  forwardBand?: LayoutBandBox;
  nodes: PositionedKgNode[];
  nodeMap: Record<string, PositionedKgNode>;
  edges: PositionedKgEdge[];
}

export interface NodeCausalityEntry {
  node: UnifiedKgNode;
  relation: UnifiedKgRelation;
  note?: string;
}

export interface NodeCausality {
  node: UnifiedKgNode | null;
  upstream: NodeCausalityEntry[];
  downstream: NodeCausalityEntry[];
}

export interface KgValidationResult {
  valid: boolean;
  danglingEdges: Array<{ from: string; to: string }>;
  duplicateIds: string[];
  overlappingPairs: Array<[string, string]>;
  unmatchedLanes: Array<{ nodeId: string; lane: string }>;
  emptyLanes: string[];
}

const SVG_WIDTH = 1080;
const OUTER_X = 20;
const INNER_WIDTH = SVG_WIDTH - OUTER_X * 2;

export function parseSectionOrder(section?: string): number {
  if (!section) return 9999;
  const cleaned = section.replace(/^§\s*/, '').replace(/^s/i, '').trim();
  const workshopMatch = cleaned.match(/(\d+)[.-]([Ww])/);
  if (workshopMatch) {
    return Number(workshopMatch[1]) * 100 + 90;
  }
  const reviewMatch = cleaned.match(/(\d+)[.-]([Rr])/);
  if (reviewMatch) {
    return Number(reviewMatch[1]) * 100 + 95;
  }
  const match = cleaned.match(/(\d+)[.-](\d+)/);
  if (match) {
    return Number(match[1]) * 100 + Number(match[2]);
  }
  const single = cleaned.match(/(\d+)/);
  return single ? Number(single[1]) * 100 : 9999;
}

export function parseChapterFromRef(ref?: string): number | undefined {
  if (!ref) return undefined;
  const match = ref.match(/ch0?(\d{1,2})/i) ?? ref.match(/第\s*(\d{1,2})\s*章/);
  if (!match) return undefined;
  const num = Number(match[1]);
  return Number.isInteger(num) && num >= 1 && num <= 12 ? num : undefined;
}

export function sectionToAnchorId(section: string): string {
  const cleaned = section.replace(/^§\s*/, '').trim();
  const special = cleaned.match(/(\d+)\.([WwRr])/);
  if (special) {
    return `s${special[1]}-${special[2].toLowerCase()}`;
  }
  const match = cleaned.match(/(\d+)\.(\d+)/);
  if (match) {
    return `s${match[1]}-${match[2]}`;
  }
  return cleaned;
}

function estimatePillWidth(label: string, minW: number, maxW: number): number {
  let units = 0;
  for (const ch of label) {
    if (/[\u4e00-\u9fff\uff00-\uffef]/.test(ch)) {
      units += 1.05;
    } else if (/[A-Z0-9]/.test(ch)) {
      units += 0.68;
    } else {
      units += 0.56;
    }
  }
  const raw = Math.round(units * 12.2 + 28);
  return Math.max(minW, Math.min(maxW, raw));
}

interface HorizontalRowItem {
  node: UnifiedKgNode;
  w: number;
}

function layoutHorizontalBand(
  nodes: UnifiedKgNode[],
  startY: number,
  bandId: string,
  bandLabel: string,
  bandType: 'prereq' | 'method' | 'forward',
  nodeHeight: number,
  minW: number,
  maxW: number,
  colorForNode: (node: UnifiedKgNode) => string
): { band: LayoutBandBox; positioned: PositionedKgNode[]; nextY: number } {
  const padX = 16;
  const gapX = 10;
  const gapY = 10;
  const headerH = 28;
  const padBottom = 14;
  const maxRowW = INNER_WIDTH - padX * 2;

  const items: HorizontalRowItem[] = nodes.map((node) => ({
    node,
    w: estimatePillWidth(node.label, minW, maxW),
  }));

  const rows: HorizontalRowItem[][] = [];
  let currentRow: HorizontalRowItem[] = [];
  let currentW = 0;

  for (const item of items) {
    const added = currentRow.length === 0 ? item.w : gapX + item.w;
    if (currentRow.length > 0 && currentW + added > maxRowW) {
      rows.push(currentRow);
      currentRow = [item];
      currentW = item.w;
    } else {
      currentRow.push(item);
      currentW += added;
    }
  }
  if (currentRow.length > 0) {
    rows.push(currentRow);
  }

  // Rebalance 2-row layouts so the second row isn't a lone orphan when possible
  if (rows.length === 2 && rows[1].length === 1 && rows[0].length >= 4) {
    const moved = rows[0].pop()!;
    rows[1].unshift(moved);
  }

  const positioned: PositionedKgNode[] = [];
  rows.forEach((row, rowIdx) => {
    const rowTotalW =
      row.reduce((sum, item) => sum + item.w, 0) + gapX * Math.max(0, row.length - 1);
    let cursorX = OUTER_X + Math.round((INNER_WIDTH - rowTotalW) / 2);
    const y = startY + headerH + rowIdx * (nodeHeight + gapY);

    for (const item of row) {
      positioned.push({
        node: item.node,
        x: cursorX,
        y,
        w: item.w,
        h: nodeHeight,
        cx: cursorX + item.w / 2,
        cy: y + nodeHeight / 2,
        band: bandType,
        color: colorForNode(item.node),
      });
      cursorX += item.w + gapX;
    }
  });

  const bandH =
    headerH + rows.length * nodeHeight + Math.max(0, rows.length - 1) * gapY + padBottom;

  return {
    band: {
      id: bandId,
      label: bandLabel,
      x: OUTER_X,
      y: startY,
      w: INNER_WIDTH,
      h: bandH,
    },
    positioned,
    nextY: startY + bandH,
  };
}

function computeEdgePath(src: PositionedKgNode, dst: PositionedKgNode): string {
  const dx = dst.cx - src.cx;
  const dy = dst.cy - src.cy;

  // Strongly vertical downward
  if (dy > 24 && Math.abs(dy) >= Math.abs(dx) * 0.45) {
    const sx = src.cx;
    const sy = src.y + src.h;
    const tx = dst.cx;
    const ty = dst.y;
    const midY = sy + (ty - sy) * 0.5;
    return `M${sx.toFixed(1)},${sy.toFixed(1)} C${sx.toFixed(1)},${midY.toFixed(1)} ${tx.toFixed(1)},${midY.toFixed(1)} ${tx.toFixed(1)},${ty.toFixed(1)}`;
  }

  // Strongly vertical upward (rare feedback / tradeoff edge)
  if (dy < -24 && Math.abs(dy) >= Math.abs(dx) * 0.5) {
    const sx = src.cx;
    const sy = src.y;
    const tx = dst.cx;
    const ty = dst.y + dst.h;
    const midY = sy + (ty - sy) * 0.5;
    return `M${sx.toFixed(1)},${sy.toFixed(1)} C${sx.toFixed(1)},${midY.toFixed(1)} ${tx.toFixed(1)},${midY.toFixed(1)} ${tx.toFixed(1)},${ty.toFixed(1)}`;
  }

  // Horizontal / cross-lane connection
  const goingRight = dx >= 0;
  const sx = goingRight ? src.x + src.w : src.x;
  const sy = src.cy;
  const tx = goingRight ? dst.x : dst.x + dst.w;
  const ty = dst.cy;
  const ctrlOffset = Math.max(28, Math.min(90, Math.abs(tx - sx) * 0.38));
  const c1x = goingRight ? sx + ctrlOffset : sx - ctrlOffset;
  const c2x = goingRight ? tx - ctrlOffset : tx + ctrlOffset;
  // Add gentle vertical arch if almost same Y so horizontal links stay readable
  const arch = Math.abs(dy) < 10 ? -14 : 0;
  return `M${sx.toFixed(1)},${sy.toFixed(1)} C${c1x.toFixed(1)},${(sy + arch).toFixed(1)} ${c2x.toFixed(1)},${(ty + arch).toFixed(1)} ${tx.toFixed(1)},${ty.toFixed(1)}`;
}

export function computeUnifiedKgLayout(
  lanes: UnifiedKgLane[],
  nodes: UnifiedKgNode[],
  edges: UnifiedKgEdge[]
): UnifiedKgLayout {
  const laneColorMap = new Map<string, string>();
  for (const lane of lanes) {
    laneColorMap.set(lane.id, lane.color);
  }
  const fallbackLaneId = lanes[0]?.id ?? 'L1';

  const prereqNodes = nodes.filter((n) => n.role === 'prereq');
  const methodNodes = nodes.filter((n) => n.role === 'method');
  const forwardNodes = nodes.filter((n) => n.role === 'forward');
  const laneNodes = nodes.filter(
    (n) => n.role !== 'prereq' && n.role !== 'method' && n.role !== 'forward'
  );

  const positioned: PositionedKgNode[] = [];
  let cursorY = 14;
  let prereqBand: LayoutBandBox | undefined;

  if (prereqNodes.length > 0) {
    const res = layoutHorizontalBand(
      prereqNodes,
      cursorY,
      'band-prereq',
      '承前 · 先修基础',
      'prereq',
      34,
      118,
      204,
      () => 'var(--c-ink3)'
    );
    prereqBand = res.band;
    positioned.push(...res.positioned);
    cursorY = res.nextY + 18;
  }

  // Middle lane columns
  const colCount = Math.max(1, lanes.length);
  const colGap = 16;
  const colW = Math.floor((INNER_WIDTH - colGap * (colCount - 1)) / colCount);
  const laneHeaderH = 66;
  const nodeH = 44;
  const nodeGapY = 12;
  const subColGap = 10;
  const colPadX = 12;
  const colPadBottom = 16;

  // Group nodes into lanes sorted by section order (stable fallback to original order)
  const nodesByLane = new Map<string, UnifiedKgNode[]>();
  for (const lane of lanes) {
    nodesByLane.set(lane.id, []);
  }
  laneNodes.forEach((node) => {
    const bucket = nodesByLane.get(node.lane) ?? nodesByLane.get(fallbackLaneId);
    if (bucket) bucket.push(node);
  });

  // Sort each lane stably by section order
  const originalOrder = new Map<string, number>();
  nodes.forEach((n, i) => originalOrder.set(n.id, i));

  let maxRowsAcrossLanes = 1;
  const laneGridSpec = new Map<string, { list: UnifiedKgNode[]; subCols: number; rows: number }>();
  for (const lane of lanes) {
    const list = [...(nodesByLane.get(lane.id) ?? [])].sort((a, b) => {
      const diff = parseSectionOrder(a.section) - parseSectionOrder(b.section);
      if (diff !== 0) return diff;
      return (originalOrder.get(a.id) ?? 0) - (originalOrder.get(b.id) ?? 0);
    });
    const subCols = list.length >= 6 && colW >= 290 ? 2 : 1;
    const rows = Math.max(1, Math.ceil(list.length / subCols));
    if (rows > maxRowsAcrossLanes) maxRowsAcrossLanes = rows;
    laneGridSpec.set(lane.id, { list, subCols, rows });
  }

  const lanesBodyH =
    laneHeaderH +
    maxRowsAcrossLanes * nodeH +
    Math.max(0, maxRowsAcrossLanes - 1) * nodeGapY +
    colPadBottom;

  const laneColumns: LayoutLaneColumn[] = [];
  lanes.forEach((lane, laneIdx) => {
    const colX = OUTER_X + laneIdx * (colW + colGap);
    laneColumns.push({
      lane,
      x: colX,
      y: cursorY,
      w: colW,
      h: lanesBodyH,
    });

    const spec = laneGridSpec.get(lane.id)!;
    const usableW = colW - colPadX * 2;
    const cellW =
      spec.subCols === 2
        ? Math.floor((usableW - subColGap) / 2)
        : Math.min(usableW, Math.max(200, usableW - 12));

    const totalLaneNodesH =
      spec.rows * nodeH + Math.max(0, spec.rows - 1) * nodeGapY;
    const availableNodesH = lanesBodyH - laneHeaderH - colPadBottom;
    const startNodesY =
      cursorY + laneHeaderH + Math.round((availableNodesH - totalLaneNodesH) / 2);

    spec.list.forEach((node, idx) => {
      const row = Math.floor(idx / spec.subCols);
      const col = idx % spec.subCols;
      const isLastLoneInTwoCol =
        spec.subCols === 2 &&
        col === 0 &&
        idx === spec.list.length - 1;

      const w = isLastLoneInTwoCol ? Math.min(usableW, cellW + 40) : cellW;
      const x = isLastLoneInTwoCol
        ? colX + Math.round((colW - w) / 2)
        : spec.subCols === 2
          ? colX + colPadX + col * (cellW + subColGap)
          : colX + Math.round((colW - w) / 2);
      const y = startNodesY + row * (nodeH + nodeGapY);

      positioned.push({
        node,
        x,
        y,
        w,
        h: nodeH,
        cx: x + w / 2,
        cy: y + nodeH / 2,
        band: 'lane',
        color: lane.color,
      });
    });
  });

  cursorY += lanesBodyH;

  let methodBand: LayoutBandBox | undefined;
  if (methodNodes.length > 0) {
    cursorY += 16;
    const res = layoutHorizontalBand(
      methodNodes,
      cursorY,
      'band-method',
      '方法支撑 · 通用物理分析工具',
      'method',
      34,
      116,
      195,
      () => 'var(--c-amp)'
    );
    methodBand = res.band;
    positioned.push(...res.positioned);
    cursorY = res.nextY;
  }

  let forwardBand: LayoutBandBox | undefined;
  if (forwardNodes.length > 0) {
    cursorY += 18;
    const res = layoutHorizontalBand(
      forwardNodes,
      cursorY,
      'band-forward',
      '启后 · 工程应用与后续章节衔接',
      'forward',
      34,
      120,
      210,
      () => 'var(--c-beam)'
    );
    forwardBand = res.band;
    positioned.push(...res.positioned);
    cursorY = res.nextY;
  }

  const nodeMap: Record<string, PositionedKgNode> = {};
  for (const item of positioned) {
    nodeMap[item.node.id] = item;
  }

  const positionedEdges: PositionedKgEdge[] = [];
  for (const edge of edges) {
    const src = nodeMap[edge.from];
    const dst = nodeMap[edge.to];
    if (!src || !dst) continue;
    positionedEdges.push({
      edge,
      path: computeEdgePath(src, dst),
    });
  }

  return {
    width: SVG_WIDTH,
    height: cursorY + 14,
    prereqBand,
    laneColumns,
    methodBand,
    forwardBand,
    nodes: positioned,
    nodeMap,
    edges: positionedEdges,
  };
}

export function getNodeCausality(
  nodeId: string | null,
  nodes: UnifiedKgNode[],
  edges: UnifiedKgEdge[]
): NodeCausality {
  if (!nodeId) {
    return { node: null, upstream: [], downstream: [] };
  }
  const byId = new Map<string, UnifiedKgNode>();
  for (const n of nodes) byId.set(n.id, n);
  const current = byId.get(nodeId) ?? null;
  if (!current) {
    return { node: null, upstream: [], downstream: [] };
  }

  const upstream: NodeCausalityEntry[] = [];
  const downstream: NodeCausalityEntry[] = [];
  const seenUp = new Set<string>();
  const seenDown = new Set<string>();

  for (const edge of edges) {
    if (edge.to === nodeId && !seenUp.has(edge.from)) {
      const n = byId.get(edge.from);
      if (n) {
        seenUp.add(edge.from);
        upstream.push({ node: n, relation: edge.relation, note: edge.note });
      }
    }
    if (edge.from === nodeId && !seenDown.has(edge.to)) {
      const n = byId.get(edge.to);
      if (n) {
        seenDown.add(edge.to);
        downstream.push({ node: n, relation: edge.relation, note: edge.note });
      }
    }
  }

  return { node: current, upstream, downstream };
}

export function validateUnifiedKg(
  lanes: UnifiedKgLane[],
  nodes: UnifiedKgNode[],
  edges: UnifiedKgEdge[]
): KgValidationResult {
  const seen = new Set<string>();
  const duplicateIds: string[] = [];
  for (const n of nodes) {
    if (seen.has(n.id)) duplicateIds.push(n.id);
    seen.add(n.id);
  }

  const danglingEdges: Array<{ from: string; to: string }> = [];
  for (const e of edges) {
    if (!seen.has(e.from) || !seen.has(e.to)) {
      danglingEdges.push({ from: e.from, to: e.to });
    }
  }

  const layout = computeUnifiedKgLayout(lanes, nodes, edges);
  const overlappingPairs: Array<[string, string]> = [];
  for (let i = 0; i < layout.nodes.length; i++) {
    const a = layout.nodes[i];
    for (let j = i + 1; j < layout.nodes.length; j++) {
      const b = layout.nodes[j];
      const overlaps =
        a.x < b.x + b.w &&
        a.x + a.w > b.x &&
        a.y < b.y + b.h &&
        a.y + a.h > b.y;
      if (overlaps) {
        overlappingPairs.push([a.node.id, b.node.id]);
      }
    }
  }

  const laneIdSet = new Set(lanes.map((l) => l.id));
  const laneCounts = new Map<string, number>(lanes.map((l) => [l.id, 0]));
  const unmatchedLanes: Array<{ nodeId: string; lane: string }> = [];
  for (const n of nodes) {
    if (n.role === 'prereq' || n.role === 'method' || n.role === 'forward') continue;
    if (laneIdSet.has(n.lane)) {
      laneCounts.set(n.lane, (laneCounts.get(n.lane) ?? 0) + 1);
    } else {
      unmatchedLanes.push({ nodeId: n.id, lane: n.lane });
    }
  }
  const emptyLanes = lanes.filter((l) => (laneCounts.get(l.id) ?? 0) === 0).map((l) => l.id);

  return {
    valid:
      danglingEdges.length === 0 &&
      duplicateIds.length === 0 &&
      overlappingPairs.length === 0 &&
      unmatchedLanes.length === 0 &&
      emptyLanes.length === 0,
    danglingEdges,
    duplicateIds,
    overlappingPairs,
    unmatchedLanes,
    emptyLanes,
  };
}

export function getRelationLabel(relation: UnifiedKgRelation): string {
  switch (relation) {
    case 'derives':
      return '推导演进';
    case 'tradeoff':
      return '工程折衷';
    case 'prereq':
      return '先修依赖';
    case 'forward':
      return '启后延伸';
    case 'analogy':
      return '物理对偶';
    case 'method':
      return '方法支撑';
  }
}

export function getRoleLabel(role: UnifiedKgRole): string {
  switch (role) {
    case 'prereq':
      return '先修基础';
    case 'core':
      return '核心概念';
    case 'theorem':
      return '核心定理';
    case 'engineering':
      return '工程实践';
    case 'forward':
      return '启后衔接';
    case 'method':
      return '分析方法';
  }
}
