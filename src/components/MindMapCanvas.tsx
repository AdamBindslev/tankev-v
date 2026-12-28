import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Link2,
  Maximize2,
  Minus,
  Plus,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import type {
  ArgumentPolarity,
  ConnectionType,
  GapAuditSession,
  MapEdge,
  MapNode,
  MindMapDocument,
} from '../types';
import { CONNECTION_META, NODE_KIND_META } from '../i18n/da';
import {
  computeGraphMetrics,
  getEdgeCurveData,
  getEdgeStrokeWidth,
  getTaperedAssociationPath,
} from '../utils/graphMetrics';
import { IconGlyph } from './IconGlyph';

interface MindMapCanvasProps {
  doc: MindMapDocument;
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  onSelectNode: (id: string | null) => void;
  onSelectEdge: (id: string | null) => void;
  onUpdateNodePosition: (id: string, x: number, y: number) => void;
  onAddNodeAt: (x: number, y: number, parentId?: string) => void;
  onCreateEdge: (
    sourceId: string,
    targetId: string,
    type: ConnectionType,
    label: string,
    polarity?: ArgumentPolarity
  ) => void;
  onUpdateEdge: (id: string, patch: Partial<MapEdge>) => void;
  onDeleteEdge: (id: string) => void;
  onAutoLayout: () => void;
  onOpenInspector: (nodeId: string) => void;
  gapAudit?: GapAuditSession | null;
  contrastGapIds?: { nodes: Set<string>; edges: Set<string> };
}

interface PendingConnection {
  sourceId: string;
  targetId: string;
  screenX: number;
  screenY: number;
}

const ALL_TYPES: ConnectionType[] = [
  'association',
  'hierarchy',
  'causality',
  'cross-link',
  'argument',
];

export const MindMapCanvas: React.FC<MindMapCanvasProps> = ({
  doc,
  selectedNodeId,
  selectedEdgeId,
  onSelectNode,
  onSelectEdge,
  onUpdateNodePosition,
  onAddNodeAt,
  onCreateEdge,
  onUpdateEdge,
  onDeleteEdge,
  onAutoLayout,
  onOpenInspector,
  gapAudit,
  contrastGapIds,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  const [pan, setPan] = useState({ x: 0, y: 18 });
  const [zoom, setZoom] = useState(0.78);
  const [isPanning, setIsPanning] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  const [hiddenTypes, setHiddenTypes] = useState<Set<ConnectionType>>(new Set());

  // Dragging node
  const dragNodeRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  const panRef = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  // Connecting line drag
  const [connecting, setConnecting] = useState<{
    sourceId: string;
    cursorX: number;
    cursorY: number;
  } | null>(null);

  const [pendingConn, setPendingConn] = useState<PendingConnection | null>(null);
  const [draftType, setDraftType] = useState<ConnectionType>('hierarchy');
  const [draftLabel, setDraftLabel] = useState('består af');
  const [draftPolarity, setDraftPolarity] = useState<ArgumentPolarity>('supports');

  // Editing an existing edge popover
  const [edgeMenuPos, setEdgeMenuPos] = useState<{ x: number; y: number } | null>(null);

  const metrics = useMemo(() => computeGraphMetrics(doc), [doc]);
  const nodeMap = useMemo(
    () => new Map(doc.nodes.map((n) => [n.id, n])),
    [doc.nodes]
  );

  const screenToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      const cx = rect.width / 2;
      const cy = rect.height / 2;
      return {
        x: (clientX - rect.left - cx - pan.x) / zoom,
        y: (clientY - rect.top - cy - pan.y) / zoom,
      };
    },
    [pan.x, pan.y, zoom]
  );

  const handleFitView = useCallback(() => {
    if (!containerRef.current || doc.nodes.length === 0) {
      setPan({ x: 0, y: 18 });
      setZoom(0.82);
      return;
    }
    const rect = containerRef.current.getBoundingClientRect();
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const n of doc.nodes) {
      minX = Math.min(minX, n.x - 140);
      maxX = Math.max(maxX, n.x + 140);
      minY = Math.min(minY, n.y - 68);
      maxY = Math.max(maxY, n.y + 68);
    }
    const w = Math.max(200, maxX - minX);
    const h = Math.max(200, maxY - minY);
    const targetZoom = Math.max(
      0.38,
      Math.min(0.95, Math.min((rect.width - 120) / w, (rect.height - 220) / h))
    );
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;
    setZoom(targetZoom);
    setPan({ x: -midX * targetZoom, y: -midY * targetZoom + 26 });
  }, [doc.nodes]);

  // Fit view automatically whenever switching maps
  React.useEffect(() => {
    handleFitView();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc.id]);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.09 : 0.92;
    setZoom((z) => Math.max(0.32, Math.min(2.1, z * factor)));
  };

  const handleCanvasPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('.node-card, .edge-label-pill, .conn-popover, .legend-panel, .canvas-dock, .workflow-bar, .workflow-tip-banner, .gap-audit-banner')) {
      return;
    }
    setPendingConn(null);
    setEdgeMenuPos(null);
    onSelectNode(null);
    onSelectEdge(null);
    panRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: pan.x,
      originY: pan.y,
    };
    setIsPanning(true);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent) => {
    if (connecting) {
      const world = screenToWorld(e.clientX, e.clientY);
      setConnecting((prev) =>
        prev ? { ...prev, cursorX: world.x, cursorY: world.y } : null
      );
      return;
    }
    if (dragNodeRef.current) {
      const dx = (e.clientX - dragNodeRef.current.startX) / zoom;
      const dy = (e.clientY - dragNodeRef.current.startY) / zoom;
      if (Math.hypot(dx, dy) > 2) {
        dragNodeRef.current.moved = true;
      }
      onUpdateNodePosition(
        dragNodeRef.current.id,
        Math.round(dragNodeRef.current.originX + dx),
        Math.round(dragNodeRef.current.originY + dy)
      );
      return;
    }
    if (panRef.current) {
      setPan({
        x: panRef.current.originX + (e.clientX - panRef.current.startX),
        y: panRef.current.originY + (e.clientY - panRef.current.startY),
      });
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent) => {
    if (connecting) {
      const targetEl = document
        .elementFromPoint(e.clientX, e.clientY)
        ?.closest('[data-node-id]') as HTMLElement | null;
      const targetId = targetEl?.getAttribute('data-node-id');
      if (targetId && targetId !== connecting.sourceId) {
        setDraftType('hierarchy');
        setDraftLabel(CONNECTION_META.hierarchy.defaultLabel);
        setDraftPolarity('supports');
        setPendingConn({
          sourceId: connecting.sourceId,
          targetId,
          screenX: Math.min(window.innerWidth - 315, Math.max(12, e.clientX - 120)),
          screenY: Math.min(window.innerHeight - 360, Math.max(70, e.clientY + 12)),
        });
      }
      setConnecting(null);
      return;
    }
    dragNodeRef.current = null;
    panRef.current = null;
    setIsPanning(false);
  };

  const handleCanvasDoubleClick = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('.node-card, .edge-label-pill')) return;
    const world = screenToWorld(e.clientX, e.clientY);
    onAddNodeAt(Math.round(world.x), Math.round(world.y), selectedNodeId ?? undefined);
  };

  const toggleFilterType = (t: ConnectionType) => {
    setHiddenTypes((prev) => {
      const next = new Set(prev);
      if (next.has(t)) next.delete(t);
      else next.add(t);
      return next;
    });
  };

  const visibleEdges = useMemo(
    () => doc.edges.filter((e) => !hiddenTypes.has(e.type)),
    [doc.edges, hiddenTypes]
  );

  const selectedEdge = useMemo(
    () => (selectedEdgeId ? doc.edges.find((e) => e.id === selectedEdgeId) ?? null : null),
    [doc.edges, selectedEdgeId]
  );

  const confirmPendingConnection = (typeOverride?: ConnectionType) => {
    if (!pendingConn) return;
    const chosenType = typeOverride ?? draftType;
    onCreateEdge(
      pendingConn.sourceId,
      pendingConn.targetId,
      chosenType,
      draftLabel,
      chosenType === 'argument' ? draftPolarity : undefined
    );
    setPendingConn(null);
  };

  const getEdgeColor = (edge: MapEdge) => {
    if (gapAudit?.phase === 'compare' && contrastGapIds?.edges.has(edge.id)) {
      return gapAudit.contrastColor;
    }
    if (edge.type === 'argument') {
      if (edge.polarity === 'refutes') return 'var(--refute-color)';
      if (edge.polarity === 'supports') return 'var(--support-color)';
      return 'var(--ink-secondary)';
    }
    if (edge.type === 'cross-link') {
      return 'var(--ink-secondary)';
    }
    return metrics[edge.targetId]?.color || metrics[edge.sourceId]?.color || '#6E6659';
  };

  return (
    <div
      ref={containerRef}
      className={`canvas-root ${isPanning ? 'is-panning' : ''} ${connecting ? 'is-connecting' : ''}`}
      onWheel={handleWheel}
      onPointerDown={handleCanvasPointerDown}
      onPointerMove={handleCanvasPointerMove}
      onPointerUp={handleCanvasPointerUp}
      onPointerCancel={handleCanvasPointerUp}
      onDoubleClick={handleCanvasDoubleClick}
    >
      {/* Transformed world layer */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: '0 0',
        }}
      >
        {/* SVG Edges Layer */}
        <svg
          width="4800"
          height="3600"
          viewBox="-2400 -1800 4800 3600"
          style={{
            position: 'absolute',
            left: -2400,
            top: -1800,
            overflow: 'visible',
            pointerEvents: 'none',
          }}
        >
          <defs>
            {visibleEdges.map((edge) => {
              const color = getEdgeColor(edge);
              return (
                <marker
                  key={`mk_${edge.id}`}
                  id={`arrow_${edge.id}`}
                  viewBox="0 0 10 10"
                  refX="8.5"
                  refY="5"
                  markerWidth="6.5"
                  markerHeight="6.5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.2 L 9.5 5 L 0 8.8 z" fill={color} />
                </marker>
              );
            })}
          </defs>

          {visibleEdges.map((edge) => {
            const src = nodeMap.get(edge.sourceId);
            const tgt = nodeMap.get(edge.targetId);
            if (!src || !tgt) return null;

            const isGapMissing =
              gapAudit?.phase === 'compare' && contrastGapIds?.edges.has(edge.id);
            const color = getEdgeColor(edge);
            const strokeW = getEdgeStrokeWidth(edge, metrics);
            const isSelected = selectedEdgeId === edge.id;
            const curve = getEdgeCurveData(
              src.x,
              src.y,
              tgt.x,
              tgt.y,
              edge.curveOffset ?? 0
            );

            // Shorten line end slightly so arrowheads land visibly near node edge
            const angle = Math.atan2(tgt.y - curve.cy, tgt.x - curve.cx);
            const shorten = tgt.kind === 'center' ? 76 : tgt.kind === 'argument' ? 74 : 52;
            const ex = tgt.x - Math.cos(angle) * shorten;
            const ey = tgt.y - Math.sin(angle) * (shorten * 0.55);
            const arrowCurve = getEdgeCurveData(
              src.x,
              src.y,
              ex,
              ey,
              edge.curveOffset ?? 0
            );

            return (
              <g key={edge.id} style={{ pointerEvents: 'auto' }}>
                {edge.type === 'association' && !isGapMissing ? (
                  <path
                    d={getTaperedAssociationPath(
                      src.x,
                      src.y,
                      tgt.x,
                      tgt.y,
                      strokeW * 2.2,
                      Math.max(2, strokeW * 0.65),
                      edge.curveOffset ?? 0
                    )}
                    fill={color}
                    opacity={isSelected ? 0.95 : 0.72}
                    style={{ cursor: 'pointer' }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectEdge(edge.id);
                      onSelectNode(null);
                      setEdgeMenuPos({
                        x: Math.min(window.innerWidth - 315, Math.max(12, e.clientX - 100)),
                        y: Math.min(window.innerHeight - 360, Math.max(70, e.clientY + 12)),
                      });
                    }}
                  />
                ) : (
                  <path
                    d={edge.type === 'association' ? curve.path : arrowCurve.path}
                    fill="none"
                    stroke={color}
                    strokeWidth={isSelected ? strokeW + 1.8 : strokeW}
                    strokeLinecap="round"
                    strokeDasharray={
                      isGapMissing
                        ? '6 5'
                        : edge.type === 'cross-link'
                          ? '8 6'
                          : undefined
                    }
                    markerEnd={
                      edge.type !== 'association' ? `url(#arrow_${edge.id})` : undefined
                    }
                    opacity={isSelected ? 1 : 0.86}
                    style={{ cursor: 'pointer' }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectEdge(edge.id);
                      onSelectNode(null);
                      setEdgeMenuPos({
                        x: Math.min(window.innerWidth - 315, Math.max(12, e.clientX - 100)),
                        y: Math.min(window.innerHeight - 360, Math.max(70, e.clientY + 12)),
                      });
                    }}
                  />
                )}

                {/* Invisible wider hit target */}
                <path
                  d={curve.path}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={16}
                  style={{ cursor: 'pointer' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectEdge(edge.id);
                    onSelectNode(null);
                    setEdgeMenuPos({
                      x: Math.min(window.innerWidth - 315, Math.max(12, e.clientX - 100)),
                      y: Math.min(window.innerHeight - 360, Math.max(70, e.clientY + 12)),
                    });
                  }}
                />
              </g>
            );
          })}

          {/* Live connection preview line */}
          {connecting && nodeMap.get(connecting.sourceId) && (
            <line
              x1={nodeMap.get(connecting.sourceId)!.x}
              y1={nodeMap.get(connecting.sourceId)!.y}
              x2={connecting.cursorX}
              y2={connecting.cursorY}
              stroke="var(--accent)"
              strokeWidth={3}
              strokeDasharray="6 5"
              strokeLinecap="round"
            />
          )}
        </svg>

        {/* Edge Label Pills (HTML layer for crisp font rendering) */}
        {visibleEdges.map((edge) => {
          if (!edge.label.trim()) return null;
          const src = nodeMap.get(edge.sourceId);
          const tgt = nodeMap.get(edge.targetId);
          if (!src || !tgt) return null;
          const curve = getEdgeCurveData(src.x, src.y, tgt.x, tgt.y, edge.curveOffset ?? 0);
          const color = getEdgeColor(edge);
          const isAssoc = edge.type === 'association';

          return (
            <button
              key={`lbl_${edge.id}`}
              type="button"
              className="edge-label-pill"
              onClick={(e) => {
                e.stopPropagation();
                onSelectEdge(edge.id);
                onSelectNode(null);
                setEdgeMenuPos({
                  x: Math.min(window.innerWidth - 315, Math.max(12, e.clientX - 100)),
                  y: Math.min(window.innerHeight - 360, Math.max(70, e.clientY + 12)),
                });
              }}
              style={{
                position: 'absolute',
                left: curve.midX,
                top: curve.midY,
                transform: 'translate(-50%, -50%)',
                background: 'var(--bg-surface)',
                border: `1.5px solid ${color}`,
                color: color,
                borderRadius: 999,
                padding: isAssoc ? '1px 9px' : '2px 9px',
                fontSize: isAssoc ? 15 : 11.5,
                fontFamily: isAssoc ? 'var(--font-hand)' : 'var(--font-sans)',
                fontWeight: isAssoc ? 600 : 650,
                boxShadow: 'var(--shadow-xs)',
                whiteSpace: 'nowrap',
                zIndex: selectedEdgeId === edge.id ? 14 : 6,
              }}
            >
              {edge.label}
            </button>
          );
        })}

        {/* Nodes Layer */}
        {doc.nodes.map((node: MapNode) => {
          const m = metrics[node.id];
          const isSelected = selectedNodeId === node.id;
          const isGapMissing =
            gapAudit?.phase === 'compare' && contrastGapIds?.nodes.has(node.id);
          const firstImage = node.media?.[0];

          return (
            <div
              key={node.id}
              data-node-id={node.id}
              className={`node-card kind-${node.kind} ${isSelected ? 'is-selected' : ''} ${
                isGapMissing ? 'is-gap-missing' : ''
              }`}
              style={
                {
                  left: node.x,
                  top: node.y,
                  transform: `translate(-50%, -50%) scale(${m?.scale ?? 1})`,
                  zIndex: node.kind === 'center' ? 12 : isSelected ? 15 : 10,
                  '--node-color': isGapMissing ? gapAudit?.contrastColor : m?.color,
                  '--node-soft': m?.softBg,
                  '--node-border': isGapMissing ? gapAudit?.contrastColor : m?.borderColor,
                } as React.CSSProperties
              }
              onPointerDown={(e) => {
                if ((e.target as HTMLElement).closest('.node-connect-handle')) return;
                e.stopPropagation();
                onSelectNode(node.id);
                onSelectEdge(null);
                setEdgeMenuPos(null);
                setPendingConn(null);
                dragNodeRef.current = {
                  id: node.id,
                  startX: e.clientX,
                  startY: e.clientY,
                  originX: node.x,
                  originY: node.y,
                  moved: false,
                };
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                onOpenInspector(node.id);
              }}
            >
              {firstImage && (
                <img
                  src={firstImage.dataUrl}
                  alt={firstImage.name}
                  className="node-thumb"
                  draggable={false}
                />
              )}

              {node.sketchDataUrl && (
                <img
                  src={node.sketchDataUrl}
                  alt="Tegnet anker"
                  className="node-sketch-thumb"
                  draggable={false}
                />
              )}

              <div
                style={{
                  display: 'flex',
                  alignItems: node.kind === 'argument' ? 'flex-start' : 'center',
                  gap: 6,
                }}
              >
                {node.icon && (
                  <span
                    style={{
                      display: 'inline-flex',
                      color:
                        node.kind === 'center'
                          ? 'var(--ink-inverse)'
                          : isGapMissing
                            ? gapAudit?.contrastColor
                            : m?.color,
                      flexShrink: 0,
                      marginTop: node.kind === 'argument' ? 2 : 0,
                    }}
                  >
                    <IconGlyph name={node.icon} size={node.kind === 'center' ? 17 : 14} />
                  </span>
                )}
                <span className="node-title-text">{node.title}</span>
              </div>

              {(node.tags.length > 0 || node.links.length > 0 || node.media.length > 0 || isGapMissing) && (
                <div className="node-meta-row">
                  {isGapMissing && (
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        color: gapAudit?.contrastColor,
                      }}
                    >
                      glemt
                    </span>
                  )}
                  {node.tags.slice(0, 3).map((tag) => (
                    <span
                      key={tag}
                      className="node-tag-dot"
                      title={`#${tag}`}
                      style={{
                        background:
                          node.kind === 'center'
                            ? 'rgba(255,255,255,0.65)'
                            : m?.color,
                      }}
                    />
                  ))}
                  {node.links.length > 0 && (
                    <span
                      title={`${node.links.length} link(s)`}
                      style={{ display: 'inline-flex', opacity: 0.72 }}
                    >
                      <Link2 size={11} />
                    </span>
                  )}
                  {node.media.length > 0 && (
                    <span
                      title={`${node.media.length} billede(r)`}
                      style={{ display: 'inline-flex', opacity: 0.72 }}
                    >
                      <ImageIcon size={11} />
                    </span>
                  )}
                </div>
              )}

              {/* Connect handle */}
              <button
                type="button"
                className="node-connect-handle"
                title="Træk for at forbinde til en anden node"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  const world = screenToWorld(e.clientX, e.clientY);
                  setConnecting({
                    sourceId: node.id,
                    cursorX: world.x,
                    cursorY: world.y,
                  });
                }}
              >
                <Plus size={12} strokeWidth={2.5} />
              </button>
            </div>
          );
        })}
      </div>

      {/* Collapsible Legend (Signaturforklaring) */}
      <div className={`legend-panel ${legendOpen ? '' : 'is-collapsed'}`}>
        <button
          type="button"
          className="legend-header"
          onClick={() => setLegendOpen((o) => !o)}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Sparkles size={13} color="var(--accent)" />
            Signaturforklaring
          </span>
          {legendOpen ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
        </button>

        {legendOpen && (
          <div className="legend-body">
            <div className="legend-section-label">Forbindelser (linjerne)</div>
            {ALL_TYPES.map((type) => {
              const meta = CONNECTION_META[type];
              const isHidden = hiddenTypes.has(type);
              return (
                <button
                  key={type}
                  type="button"
                  className={`legend-item ${isHidden ? 'is-dimmed' : ''}`}
                  onClick={() => toggleFilterType(type)}
                  title={`${meta.whenToUse} Klik for at ${isHidden ? 'vise' : 'skjule'}.`}
                >
                  <svg className="legend-swatch" viewBox="0 0 36 14">
                    {type === 'association' && (
                      <path
                        d="M2 5 Q18 1 34 7 Q18 9 2 9 Z"
                        fill="var(--accent)"
                        opacity="0.85"
                      />
                    )}
                    {type === 'hierarchy' && (
                      <>
                        <line x1="2" y1="7" x2="29" y2="7" stroke="#4F775A" strokeWidth="2.5" strokeLinecap="round" />
                        <path d="M26 3 L33 7 L26 11 Z" fill="#4F775A" />
                      </>
                    )}
                    {type === 'causality' && (
                      <>
                        <path d="M2 9 Q18 2 29 7" fill="none" stroke="#C18B34" strokeWidth="2.5" strokeLinecap="round" />
                        <path d="M26 3 L33 7 L26 11 Z" fill="#C18B34" />
                      </>
                    )}
                    {type === 'cross-link' && (
                      <>
                        <line x1="2" y1="7" x2="29" y2="7" stroke="var(--ink-secondary)" strokeWidth="2" strokeDasharray="4 3" strokeLinecap="round" />
                        <path d="M26 4 L33 7 L26 10 Z" fill="var(--ink-secondary)" />
                      </>
                    )}
                    {type === 'argument' && (
                      <>
                        <line x1="2" y1="4.5" x2="32" y2="4.5" stroke="var(--support-color)" strokeWidth="2.4" strokeLinecap="round" />
                        <line x1="2" y1="10" x2="32" y2="10" stroke="var(--refute-color)" strokeWidth="2.4" strokeLinecap="round" />
                      </>
                    )}
                  </svg>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 12 }}>{meta.shortLabel}</div>
                    <div className="legend-item-desc">
                      {meta.whenToUse}
                    </div>
                  </div>
                  <span style={{ color: 'var(--ink-muted)', display: 'inline-flex', flexShrink: 0 }}>
                    {isHidden ? <EyeOff size={13} /> : <Eye size={13} />}
                  </span>
                </button>
              );
            })}

            <div className="legend-divider" />
            <div className="legend-section-label">Nodetyper (kortets former)</div>
            <div className="legend-node-types">
              <div className="legend-node-row">
                <span className="legend-shape legend-shape-assoc" aria-hidden="true" />
                <div>
                  <div className="legend-node-title">{NODE_KIND_META.associative.shortLabel}</div>
                  <div className="legend-item-desc">Frit nøgleord eller løs idé til brainstorming.</div>
                </div>
              </div>
              <div className="legend-node-row">
                <span className="legend-shape legend-shape-rel" aria-hidden="true" />
                <div>
                  <div className="legend-node-title">{NODE_KIND_META.relational.shortLabel}</div>
                  <div className="legend-item-desc">Afgrænset fagbegreb i en fast boks.</div>
                </div>
              </div>
              <div className="legend-node-row">
                <span className="legend-shape legend-shape-arg" aria-hidden="true" />
                <div>
                  <div className="legend-node-title">{NODE_KIND_META.argument.shortLabel}</div>
                  <div className="legend-item-desc">Hel sætning, der kan støttes eller modsiges.</div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Floating Dock */}
      <div className="canvas-dock">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => {
            const parent = selectedNodeId ? nodeMap.get(selectedNodeId) : undefined;
            const px = parent ? parent.x + 170 : 0;
            const py = parent ? parent.y + (Math.random() - 0.5) * 90 : 120;
            onAddNodeAt(Math.round(px), Math.round(py), selectedNodeId ?? undefined);
          }}
        >
          <Plus size={14} /> Ny node
        </button>

        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={onAutoLayout}
          title="Arrangér kortet organisk i hovedgrene"
        >
          <Wand2 size={14} /> Auto-layout
        </button>

        <span style={{ width: 1, height: 20, background: 'var(--border-subtle)', margin: '0 2px' }} />

        <button
          type="button"
          className="btn btn-ghost btn-icon"
          onClick={() => setZoom((z) => Math.max(0.32, z * 0.85))}
          title="Zoom ud"
        >
          <Minus size={14} />
        </button>
        <span style={{ fontSize: 11.5, fontFamily: 'var(--font-mono)', minWidth: 38, textAlign: 'center', color: 'var(--ink-secondary)' }}>
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          className="btn btn-ghost btn-icon"
          onClick={() => setZoom((z) => Math.min(2.1, z * 1.15))}
          title="Zoom ind"
        >
          <Plus size={14} />
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-icon"
          onClick={handleFitView}
          title="Tilpas til skærm"
        >
          <Maximize2 size={14} />
        </button>
      </div>

      {/* Quick Popover: Create new connection */}
      {pendingConn && (
        <div
          className="conn-popover"
          style={{ left: pendingConn.screenX, top: pendingConn.screenY }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: 13 }}>Vælg forbindelsestype</strong>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setPendingConn(null)}
            >
              Luk
            </button>
          </div>

          <div className="conn-chip-list">
            {ALL_TYPES.map((type) => {
              const meta = CONNECTION_META[type];
              return (
                <button
                  key={type}
                  type="button"
                  className={`conn-chip ${draftType === type ? 'is-selected' : ''}`}
                  onClick={() => {
                    setDraftType(type);
                    setDraftLabel(meta.defaultLabel);
                  }}
                >
                  <span>{meta.label}</span>
                  <span style={{ fontSize: 10.5, color: 'var(--ink-muted)' }}>
                    {meta.defaultLabel || 'fri'}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="helper-note">
            <div>{CONNECTION_META[draftType].whenToUse}</div>
            <div className="helper-note-example">Eks.: {CONNECTION_META[draftType].example}</div>
          </div>

          {draftType === 'argument' && (
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className={`btn btn-sm ${draftPolarity === 'supports' ? 'is-active' : ''}`}
                style={{
                  flex: 1,
                  background: draftPolarity === 'supports' ? 'var(--support-color)' : undefined,
                  color: draftPolarity === 'supports' ? '#fff' : 'var(--support-color)',
                }}
                onClick={() => {
                  setDraftPolarity('supports');
                  setDraftLabel('fordi');
                }}
              >
                Støtter
              </button>
              <button
                type="button"
                className={`btn btn-sm ${draftPolarity === 'refutes' ? 'is-active' : ''}`}
                style={{
                  flex: 1,
                  background: draftPolarity === 'refutes' ? 'var(--refute-color)' : undefined,
                  color: draftPolarity === 'refutes' ? '#fff' : 'var(--refute-color)',
                }}
                onClick={() => {
                  setDraftPolarity('refutes');
                  setDraftLabel('dog');
                }}
              >
                Modargument
              </button>
            </div>
          )}

          <div className="field-group">
            <label className="field-label">Mærkat / forbindelsesord</label>
            <input
              className="input"
              value={draftLabel}
              onChange={(e) => setDraftLabel(e.target.value)}
              placeholder="f.eks. består af, fører til…"
            />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 2 }}>
              {CONNECTION_META[draftType].suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  className="pill"
                  onClick={() => setDraftLabel(s)}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            className="btn btn-primary"
            onClick={() => confirmPendingConnection()}
          >
            Opret forbindelse
          </button>
        </div>
      )}

      {/* Quick Popover: Edit existing edge */}
      {selectedEdge && edgeMenuPos && !pendingConn && (
        <div
          className="conn-popover"
          style={{ left: edgeMenuPos.x, top: edgeMenuPos.y }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: 13 }}>Redigér forbindelse</strong>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setEdgeMenuPos(null);
                onSelectEdge(null);
              }}
            >
              Luk
            </button>
          </div>

          <div className="conn-chip-list">
            {ALL_TYPES.map((type) => {
              const meta = CONNECTION_META[type];
              return (
                <button
                  key={type}
                  type="button"
                  className={`conn-chip ${selectedEdge.type === type ? 'is-selected' : ''}`}
                  onClick={() =>
                    onUpdateEdge(selectedEdge.id, {
                      type,
                      polarity: type === 'argument' ? selectedEdge.polarity || 'supports' : undefined,
                      label: selectedEdge.label || meta.defaultLabel,
                    })
                  }
                >
                  <span>{meta.label}</span>
                  <span style={{ fontSize: 10.5, color: 'var(--ink-muted)' }}>
                    {meta.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="helper-note">
            <div>{CONNECTION_META[selectedEdge.type].whenToUse}</div>
            <div className="helper-note-example">Eks.: {CONNECTION_META[selectedEdge.type].example}</div>
          </div>

          {selectedEdge.type === 'argument' && (
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className="btn btn-sm"
                style={{
                  flex: 1,
                  background: selectedEdge.polarity === 'supports' ? 'var(--support-color)' : undefined,
                  color: selectedEdge.polarity === 'supports' ? '#fff' : 'var(--support-color)',
                }}
                onClick={() => onUpdateEdge(selectedEdge.id, { polarity: 'supports' })}
              >
                Støtter
              </button>
              <button
                type="button"
                className="btn btn-sm"
                style={{
                  flex: 1,
                  background: selectedEdge.polarity === 'refutes' ? 'var(--refute-color)' : undefined,
                  color: selectedEdge.polarity === 'refutes' ? '#fff' : 'var(--refute-color)',
                }}
                onClick={() => onUpdateEdge(selectedEdge.id, { polarity: 'refutes' })}
              >
                Modargument
              </button>
            </div>
          )}

          <div className="field-group">
            <label className="field-label">Mærkat</label>
            <input
              className="input"
              value={selectedEdge.label}
              onChange={(e) => onUpdateEdge(selectedEdge.id, { label: e.target.value })}
              placeholder="Forbindelsesord…"
            />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
              {CONNECTION_META[selectedEdge.type].suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  className="pill"
                  onClick={() => onUpdateEdge(selectedEdge.id, { label: s })}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => {
              onDeleteEdge(selectedEdge.id);
              setEdgeMenuPos(null);
            }}
          >
            <Trash2 size={13} /> Slet forbindelse
          </button>
        </div>
      )}
    </div>
  );
};
