import type {
  BranchPalette,
  ComputedNodeMetrics,
  MapEdge,
  MapNode,
  MindMapDocument,
} from '../types';

const DEFAULT_BRANCH: BranchPalette = {
  id: 'default',
  name: 'Standard',
  primary: '#6E6659',
  soft: '#EAE7E1',
  border: '#A79E90',
  text: '#3A352E',
};

/**
 * Computes depth from the center node (BFS) and resolves inherited branch colors
 * plus proportional scale and stroke width. Manual overrides always win.
 */
export function computeGraphMetrics(
  doc: MindMapDocument
): Record<string, ComputedNodeMetrics> {
  const result: Record<string, ComputedNodeMetrics> = {};
  const nodeMap = new Map(doc.nodes.map((n) => [n.id, n]));
  const branchMap = new Map(doc.branches.map((b) => [b.id, b]));

  const centerNode =
    doc.nodes.find((n) => n.kind === 'center') ?? doc.nodes[0];

  const adjacency = new Map<string, string[]>();
  for (const node of doc.nodes) {
    adjacency.set(node.id, []);
  }
  for (const edge of doc.edges) {
    if (edge.type === 'cross-link') continue;
    adjacency.get(edge.sourceId)?.push(edge.targetId);
    adjacency.get(edge.targetId)?.push(edge.sourceId);
  }

  const depthMap = new Map<string, number>();
  const inheritedBranch = new Map<string, string | undefined>();

  if (centerNode) {
    const queue: string[] = [centerNode.id];
    depthMap.set(centerNode.id, 0);

    while (queue.length > 0) {
      const currentId = queue.shift()!;
      const currentDepth = depthMap.get(currentId) ?? 0;
      const currentNode = nodeMap.get(currentId);
      const currentBranchId =
        currentNode?.branchId ?? inheritedBranch.get(currentId);

      for (const neighborId of adjacency.get(currentId) ?? []) {
        if (depthMap.has(neighborId)) continue;
        depthMap.set(neighborId, currentDepth + 1);
        const neighborNode = nodeMap.get(neighborId);
        if (!neighborNode?.branchId && currentBranchId) {
          inheritedBranch.set(neighborId, currentBranchId);
        } else if (neighborNode?.branchId) {
          inheritedBranch.set(neighborId, neighborNode.branchId);
        }
        queue.push(neighborId);
      }
    }
  }

  for (const node of doc.nodes) {
    const depth = depthMap.get(node.id) ?? (node.kind === 'center' ? 0 : 2);
    const branchId = node.branchId ?? inheritedBranch.get(node.id);
    const palette = (branchId && branchMap.get(branchId)) || DEFAULT_BRANCH;

    const autoScale =
      node.kind === 'center'
        ? 1.18
        : depth === 1
          ? 1.04
          : depth === 2
            ? 0.94
            : 0.86;

    const autoStroke =
      depth === 0 ? 6 : depth === 1 ? 4.8 : depth === 2 ? 3.2 : 2.1;

    const overrideColor = node.styleOverride?.color;
    const overrideScale = node.styleOverride?.scale;

    result[node.id] = {
      depth,
      branchId,
      color: overrideColor || palette.primary,
      softBg: overrideColor ? `${overrideColor}1F` : palette.soft,
      borderColor: overrideColor || palette.border,
      textColor: overrideColor || palette.text,
      scale: overrideScale ?? autoScale,
      strokeWidth: autoStroke,
    };
  }

  return result;
}

/**
 * Computes edge line thickness based on source/target depth and connection type.
 */
export function getEdgeStrokeWidth(
  edge: MapEdge,
  metrics: Record<string, ComputedNodeMetrics>
): number {
  const srcDepth = metrics[edge.sourceId]?.depth ?? 2;
  const tgtDepth = metrics[edge.targetId]?.depth ?? 2;
  const minDepth = Math.min(srcDepth, tgtDepth);

  if (edge.type === 'association') {
    return minDepth === 0 ? 6 : minDepth === 1 ? 4.2 : 2.8;
  }
  if (edge.type === 'hierarchy') {
    return minDepth === 0 ? 5.2 : minDepth === 1 ? 3.6 : 2.4;
  }
  if (edge.type === 'cross-link') {
    return 2.2;
  }
  if (edge.type === 'argument') {
    return 3.0;
  }
  return 2.8;
}

/**
 * Organic radial auto-layout preserving branch grouping around the center node.
 */
export function applyOrganicAutoLayout(doc: MindMapDocument): MapNode[] {
  const centerNode = doc.nodes.find((n) => n.kind === 'center') ?? doc.nodes[0];
  if (!centerNode) return doc.nodes;

  const childrenMap = new Map<string, string[]>();
  for (const n of doc.nodes) childrenMap.set(n.id, []);

  // Build spanning tree from center using non-cross-link edges
  const visited = new Set<string>([centerNode.id]);
  const queue: string[] = [centerNode.id];
  const adj = new Map<string, string[]>();
  for (const n of doc.nodes) adj.set(n.id, []);
  for (const e of doc.edges) {
    if (e.type === 'cross-link') continue;
    adj.get(e.sourceId)?.push(e.targetId);
    adj.get(e.targetId)?.push(e.sourceId);
  }

  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const next of adj.get(cur) ?? []) {
      if (visited.has(next)) continue;
      visited.add(next);
      childrenMap.get(cur)?.push(next);
      queue.push(next);
    }
  }

  const positions = new Map<string, { x: number; y: number }>();
  positions.set(centerNode.id, { x: 0, y: 0 });

  const levelOne = childrenMap.get(centerNode.id) ?? [];
  const totalL1 = Math.max(levelOne.length, 1);

  const placeSubtree = (
    nodeId: string,
    angleStart: number,
    angleEnd: number,
    depth: number
  ) => {
    const kids = childrenMap.get(nodeId) ?? [];
    if (kids.length === 0) return;

    const radius = depth === 1 ? 260 : depth === 2 ? 470 : 470 + (depth - 2) * 190;
    const span = angleEnd - angleStart;
    const step = span / kids.length;

    kids.forEach((kidId, idx) => {
      const a0 = angleStart + idx * step;
      const a1 = a0 + step;
      const mid = (a0 + a1) / 2;
      positions.set(kidId, {
        x: Math.round(Math.cos(mid) * radius),
        y: Math.round(Math.sin(mid) * radius),
      });
      placeSubtree(kidId, a0, a1, depth + 1);
    });
  };

  if (levelOne.length > 0) {
    const sector = (Math.PI * 2) / totalL1;
    const startOffset = -Math.PI / 2 - sector / 2;
    levelOne.forEach((childId, idx) => {
      const a0 = startOffset + idx * sector;
      const a1 = a0 + sector;
      const mid = (a0 + a1) / 2;
      positions.set(childId, {
        x: Math.round(Math.cos(mid) * 265),
        y: Math.round(Math.sin(mid) * 245),
      });
      placeSubtree(childId, a0 + sector * 0.08, a1 - sector * 0.08, 2);
    });
  }

  // Place any disconnected nodes gently in an outer arc
  const disconnected = doc.nodes.filter((n) => !positions.has(n.id));
  disconnected.forEach((n, idx) => {
    const angle = (Math.PI * 2 * idx) / Math.max(disconnected.length, 1);
    positions.set(n.id, {
      x: Math.round(Math.cos(angle) * 560),
      y: Math.round(Math.sin(angle) * 420),
    });
  });

  return doc.nodes.map((node) => {
    const pos = positions.get(node.id);
    return pos ? { ...node, x: pos.x, y: pos.y } : node;
  });
}

/**
 * Generates an organic tapered SVG path string between two points for Association edges,
 * or a smooth quadratic curve for other connection types.
 */
export function getEdgeCurveData(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  curveOffset = 0
): {
  path: string;
  cx: number;
  cy: number;
  midX: number;
  midY: number;
  angleDeg: number;
} {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = -dy / dist;
  const ny = dx / dist;

  // Natural subtle organic bend even when curveOffset is 0
  const bend = curveOffset === 0 ? Math.min(28, dist * 0.08) : curveOffset;
  const cx = (x1 + x2) / 2 + nx * bend;
  const cy = (y1 + y2) / 2 + ny * bend;

  const midX = 0.25 * x1 + 0.5 * cx + 0.25 * x2;
  const midY = 0.25 * y1 + 0.5 * cy + 0.25 * y2;
  const angleDeg = (Math.atan2(y2 - cy, x2 - cx) * 180) / Math.PI;

  return {
    path: `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`,
    cx,
    cy,
    midX,
    midY,
    angleDeg,
  };
}

/**
 * Creates a tapered organic filled shape for Association lines (thickest near source, thin at target).
 */
export function getTaperedAssociationPath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  startWidth: number,
  endWidth: number,
  curveOffset = 0
): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = -dy / dist;
  const ny = dx / dist;

  const bend = curveOffset === 0 ? Math.min(24, dist * 0.07) : curveOffset;
  const cx = (x1 + x2) / 2 + nx * bend;
  const cy = (y1 + y2) / 2 + ny * bend;

  const sHalf = startWidth / 2;
  const eHalf = endWidth / 2;
  const mHalf = (sHalf + eHalf) / 2;

  const s1x = x1 + nx * sHalf;
  const s1y = y1 + ny * sHalf;
  const c1x = cx + nx * mHalf;
  const c1y = cy + ny * mHalf;
  const e1x = x2 + nx * eHalf;
  const e1y = y2 + ny * eHalf;

  const e2x = x2 - nx * eHalf;
  const e2y = y2 - ny * eHalf;
  const c2x = cx - nx * mHalf;
  const c2y = cy - ny * mHalf;
  const s2x = x1 - nx * sHalf;
  const s2y = y1 - ny * sHalf;

  return [
    `M ${s1x.toFixed(1)} ${s1y.toFixed(1)}`,
    `Q ${c1x.toFixed(1)} ${c1y.toFixed(1)} ${e1x.toFixed(1)} ${e1y.toFixed(1)}`,
    `L ${e2x.toFixed(1)} ${e2y.toFixed(1)}`,
    `Q ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${s2x.toFixed(1)} ${s2y.toFixed(1)}`,
    'Z',
  ].join(' ');
}
