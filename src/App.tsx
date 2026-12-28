import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Box,
  CheckCircle2,
  Download,
  Eye,
  LayoutGrid,
  Lightbulb,
  Moon,
  Sparkles,
  Sun,
} from 'lucide-react';
import type {
  ArgumentPolarity,
  ConnectionType,
  GapAuditSession,
  MapEdge,
  MapNode,
  MindMapDocument,
  ThemeMode,
  WorkflowStep,
} from './types';
import { UI_DA, WORKFLOW_STEPS } from './i18n/da';
import { applyOrganicAutoLayout } from './utils/graphMetrics';
import { importProjectFile } from './utils/exporters';
import {
  createBranchPalette,
  loadMaps,
  loadTheme,
  makeId,
  saveMaps,
  saveTheme,
} from './utils/storage';
import { LibraryView } from './components/LibraryView';
import { MindMapCanvas } from './components/MindMapCanvas';
import { MindMap3DView } from './components/MindMap3DView';
import { NodeInspector } from './components/NodeInspector';
import { MapWizardModal } from './components/MapWizardModal';
import { ExportModal } from './components/ExportModal';

type ActiveView = 'library' | 'editor';
type EditorMode = '2d' | '3d';

export default function App() {
  const [maps, setMaps] = useState<MindMapDocument[]>([]);
  const [activeMapId, setActiveMapId] = useState<string | null>(null);
  const [view, setView] = useState<ActiveView>('library');
  const [editorMode, setEditorMode] = useState<EditorMode>('2d');
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [ready, setReady] = useState(false);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [showWizard, setShowWizard] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [showTip, setShowTip] = useState(true);

  const [gapAudit, setGapAudit] = useState<GapAuditSession | null>(null);

  // Initial load from IndexedDB
  useEffect(() => {
    Promise.all([loadMaps(), loadTheme()]).then(([loadedMaps, loadedTheme]) => {
      setMaps(loadedMaps);
      setTheme(loadedTheme);
      document.documentElement.setAttribute('data-theme', loadedTheme);
      // Open demo map directly if only the demo exists so users land inside something stunning?
      // User requested a simple library + demo card, so start on Library!
      setActiveMapId(loadedMaps[0]?.id ?? null);
      setReady(true);
    });
  }, []);

  // Persist maps automatically
  useEffect(() => {
    if (!ready) return;
    saveMaps(maps);
  }, [maps, ready]);

  // Persist theme
  const toggleTheme = () => {
    setTheme((prev) => {
      const next: ThemeMode = prev === 'light' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', next);
      saveTheme(next);
      return next;
    });
  };

  const activeMap = useMemo(
    () => maps.find((m) => m.id === activeMapId) ?? null,
    [maps, activeMapId]
  );

  const updateActiveMap = (updater: (doc: MindMapDocument) => MindMapDocument) => {
    if (!activeMapId) return;
    setMaps((prev) =>
      prev.map((m) =>
        m.id === activeMapId
          ? { ...updater(m), updatedAt: new Date().toISOString() }
          : m
      )
    );
  };

  const selectedNode = useMemo(() => {
    if (!activeMap || !selectedNodeId) return null;
    if (gapAudit?.phase === 'recall') {
      return gapAudit.recallNodes.find((n) => n.id === selectedNodeId) ?? null;
    }
    return activeMap.nodes.find((n) => n.id === selectedNodeId) ?? null;
  }, [activeMap, selectedNodeId, gapAudit]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.key === 'Escape') {
        setInspectorOpen(false);
        setShowWizard(false);
        setShowExport(false);
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && view === 'editor') {
        if (selectedEdgeId && activeMap) {
          updateActiveMap((d) => ({
            ...d,
            edges: d.edges.filter((ed) => ed.id !== selectedEdgeId),
          }));
          setSelectedEdgeId(null);
        } else if (selectedNodeId && activeMap && !gapAudit) {
          const target = activeMap.nodes.find((n) => n.id === selectedNodeId);
          if (target && target.kind !== 'center') {
            updateActiveMap((d) => ({
              ...d,
              nodes: d.nodes.filter((n) => n.id !== selectedNodeId),
              edges: d.edges.filter(
                (ed) => ed.sourceId !== selectedNodeId && ed.targetId !== selectedNodeId
              ),
            }));
            setSelectedNodeId(null);
            setInspectorOpen(false);
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Gap Audit comparison (nodes & edges missed during recall)
  const contrastGapIds = useMemo(() => {
    if (!activeMap || !gapAudit || gapAudit.phase !== 'compare') {
      return { nodes: new Set<string>(), edges: new Set<string>() };
    }
    const recalledTitles = new Set(
      gapAudit.recallNodes.map((n) => n.title.trim().toLowerCase())
    );
    const missingNodes = new Set<string>();
    const missingNodeTitleById = new Set<string>();
    for (const n of activeMap.nodes) {
      const key = n.title.trim().toLowerCase();
      if (!recalledTitles.has(key)) {
        missingNodes.add(n.id);
        missingNodeTitleById.add(n.id);
      }
    }
    const missingEdges = new Set<string>();
    for (const e of activeMap.edges) {
      if (missingNodeTitleById.has(e.sourceId) || missingNodeTitleById.has(e.targetId)) {
        missingEdges.add(e.id);
      }
    }
    return { nodes: missingNodes, edges: missingEdges };
  }, [activeMap, gapAudit]);

  const startGapAudit = () => {
    if (!activeMap) return;
    const center = activeMap.nodes.find((n) => n.kind === 'center') ?? activeMap.nodes[0];
    setEditorMode('2d');
    setInspectorOpen(false);
    setSelectedNodeId(null);
    setGapAudit({
      active: true,
      phase: 'recall',
      recallNodes: center ? [{ ...center, x: 0, y: 0 }] : [],
      recallEdges: [],
      contrastColor: '#C84B31',
      startedAt: new Date().toISOString(),
    });
  };

  const handleCreateBlank = () => {
    const now = new Date().toISOString();
    const b1 = createBranchPalette('Hovedgren 1', 0);
    const b2 = createBranchPalette('Hovedgren 2', 1);
    const b3 = createBranchPalette('Hovedgren 3', 2);
    const newDoc: MindMapDocument = {
      id: makeId('map'),
      title: 'Nyt Tankevæv',
      subtitle: 'Dobbeltklik på lærredet for at tilføje noder',
      tags: [],
      branches: [b1, b2, b3],
      nodes: [
        {
          id: makeId('n'),
          title: 'Centralt emne',
          description: '',
          bodyText: '',
          tags: [],
          kind: 'center',
          x: 0,
          y: 0,
          icon: 'compass',
          links: [],
          media: [],
        },
      ],
      edges: [],
      workflowStep: 1,
      createdAt: now,
      updatedAt: now,
    };
    setMaps((prev) => [newDoc, ...prev]);
    setActiveMapId(newDoc.id);
    setView('editor');
    setEditorMode('2d');
  };

  const handleImportFile = async (file: File) => {
    try {
      const doc = await importProjectFile(file);
      const uniqueDoc = { ...doc, id: makeId('map') };
      setMaps((prev) => [uniqueDoc, ...prev]);
      setActiveMapId(uniqueDoc.id);
      setView('editor');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Kunne ikke importere filen.');
    }
  };

  const crossLinkCount = useMemo(
    () => activeMap?.edges.filter((e) => e.type === 'cross-link').length ?? 0,
    [activeMap]
  );

  // Canvas mutation helpers (work for both normal mode and Gap Audit recall phase)
  const displayedDoc: MindMapDocument | null = useMemo(() => {
    if (!activeMap) return null;
    if (gapAudit?.phase === 'recall') {
      return {
        ...activeMap,
        nodes: gapAudit.recallNodes,
        edges: gapAudit.recallEdges,
      };
    }
    return activeMap;
  }, [activeMap, gapAudit]);

  const handleUpdateNodePosition = (id: string, x: number, y: number) => {
    if (gapAudit?.phase === 'recall') {
      setGapAudit((prev) =>
        prev
          ? {
              ...prev,
              recallNodes: prev.recallNodes.map((n) => (n.id === id ? { ...n, x, y } : n)),
            }
          : null
      );
      return;
    }
    updateActiveMap((d) => ({
      ...d,
      nodes: d.nodes.map((n) => (n.id === id ? { ...n, x, y } : n)),
    }));
  };

  const handleAddNodeAt = (x: number, y: number, parentId?: string) => {
    if (!displayedDoc) return;
    const parent = parentId
      ? displayedDoc.nodes.find((n) => n.id === parentId)
      : undefined;
    const newNode: MapNode = {
      id: makeId('n'),
      title: 'Ny idé',
      description: '',
      bodyText: '',
      tags: [],
      kind: 'associative',
      x,
      y,
      branchId: parent?.branchId || displayedDoc.branches[0]?.id,
      links: [],
      media: [],
    };
    const newEdge: MapEdge | null = parent
      ? {
          id: makeId('e'),
          sourceId: parent.id,
          targetId: newNode.id,
          type: 'association',
          label: '',
        }
      : null;

    if (gapAudit?.phase === 'recall') {
      setGapAudit((prev) =>
        prev
          ? {
              ...prev,
              recallNodes: [...prev.recallNodes, newNode],
              recallEdges: newEdge ? [...prev.recallEdges, newEdge] : prev.recallEdges,
            }
          : null
      );
    } else {
      updateActiveMap((d) => ({
        ...d,
        nodes: [...d.nodes, newNode],
        edges: newEdge ? [...d.edges, newEdge] : d.edges,
      }));
    }
    setSelectedNodeId(newNode.id);
    setInspectorOpen(true);
  };

  const handleCreateEdge = (
    sourceId: string,
    targetId: string,
    type: ConnectionType,
    label: string,
    polarity?: ArgumentPolarity
  ) => {
    const edge: MapEdge = {
      id: makeId('e'),
      sourceId,
      targetId,
      type,
      label,
      polarity,
    };
    if (gapAudit?.phase === 'recall') {
      setGapAudit((prev) =>
        prev ? { ...prev, recallEdges: [...prev.recallEdges, edge] } : null
      );
    } else {
      updateActiveMap((d) => ({ ...d, edges: [...d.edges, edge] }));
    }
  };

  const handleUpdateEdge = (id: string, patch: Partial<MapEdge>) => {
    if (gapAudit?.phase === 'recall') {
      setGapAudit((prev) =>
        prev
          ? {
              ...prev,
              recallEdges: prev.recallEdges.map((e) => (e.id === id ? { ...e, ...patch } : e)),
            }
          : null
      );
      return;
    }
    updateActiveMap((d) => ({
      ...d,
      edges: d.edges.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    }));
  };

  const handleDeleteEdge = (id: string) => {
    if (gapAudit?.phase === 'recall') {
      setGapAudit((prev) =>
        prev ? { ...prev, recallEdges: prev.recallEdges.filter((e) => e.id !== id) } : null
      );
    } else {
      updateActiveMap((d) => ({ ...d, edges: d.edges.filter((e) => e.id !== id) }));
    }
    setSelectedEdgeId(null);
  };

  const handleUpdateNode = (id: string, patch: Partial<MapNode>) => {
    if (gapAudit?.phase === 'recall') {
      setGapAudit((prev) =>
        prev
          ? {
              ...prev,
              recallNodes: prev.recallNodes.map((n) => (n.id === id ? { ...n, ...patch } : n)),
            }
          : null
      );
      return;
    }
    updateActiveMap((d) => ({
      ...d,
      nodes: d.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)),
    }));
  };

  const handleDeleteNode = (id: string) => {
    if (gapAudit?.phase === 'recall') {
      setGapAudit((prev) =>
        prev
          ? {
              ...prev,
              recallNodes: prev.recallNodes.filter((n) => n.id !== id),
              recallEdges: prev.recallEdges.filter(
                (e) => e.sourceId !== id && e.targetId !== id
              ),
            }
          : null
      );
    } else {
      updateActiveMap((d) => ({
        ...d,
        nodes: d.nodes.filter((n) => n.id !== id),
        edges: d.edges.filter((e) => e.sourceId !== id && e.targetId !== id),
      }));
    }
    setSelectedNodeId(null);
    setInspectorOpen(false);
  };

  if (!ready) {
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          fontFamily: 'var(--font-display)',
          fontSize: 20,
          color: 'var(--ink-secondary)',
        }}
      >
        Indlæser Tankevæv…
      </div>
    );
  }

  return (
    <div className="app-shell">
      {view === 'library' || !activeMap || !displayedDoc ? (
        <LibraryView
          maps={maps}
          theme={theme}
          onToggleTheme={toggleTheme}
          onOpenMap={(id) => {
            setActiveMapId(id);
            setGapAudit(null);
            setSelectedNodeId(null);
            setInspectorOpen(false);
            setView('editor');
          }}
          onStartWizard={() => setShowWizard(true)}
          onCreateBlank={handleCreateBlank}
          onDeleteMap={(id) => {
            setMaps((prev) => prev.filter((m) => m.id !== id));
            if (activeMapId === id) setActiveMapId(null);
          }}
          onImportFile={handleImportFile}
        />
      ) : (
        <>
          {/* Topbar */}
          <header className="topbar">
            <div className="topbar-left">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setGapAudit(null);
                  setInspectorOpen(false);
                  setView('library');
                }}
                title="Tilbage til bibliotek"
              >
                <ArrowLeft size={15} />
                <span className="hide-sm">Bibliotek</span>
              </button>

              <span style={{ width: 1, height: 20, background: 'var(--border-subtle)' }} />

              <input
                className="map-title-input"
                value={activeMap.title}
                onChange={(e) => updateActiveMap((d) => ({ ...d, title: e.target.value }))}
                aria-label="Kortets titel"
              />

              <span
                className="hide-sm"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: 11.5,
                  color: 'var(--ink-muted)',
                }}
              >
                <CheckCircle2 size={13} color="var(--support-color)" />
                {UI_DA.savedLocally}
              </span>
            </div>

            <div className="topbar-center">
              <div className="segmented" role="tablist" aria-label="Visningstilstand">
                <button
                  type="button"
                  role="tab"
                  aria-selected={editorMode === '2d'}
                  className={editorMode === '2d' ? 'is-active' : ''}
                  onClick={() => setEditorMode('2d')}
                >
                  <LayoutGrid size={13} /> 2D
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={editorMode === '3d'}
                  className={editorMode === '3d' ? 'is-active' : ''}
                  onClick={() => setEditorMode('3d')}
                >
                  <Box size={13} /> 3D
                </button>
              </div>
            </div>

            <div className="topbar-right">
              <button
                type="button"
                className="btn btn-sm hide-sm"
                onClick={() => setShowWizard(true)}
                title="Start et nyt kort med guiden"
              >
                <Sparkles size={14} /> Guide
              </button>
              <button
                type="button"
                className="btn btn-icon"
                onClick={toggleTheme}
                title={theme === 'light' ? 'Skift til mørkt tema' : 'Skift til lyst tema'}
              >
                {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setShowExport(true)}
              >
                <Download size={14} />
                <span className="hide-sm">Eksportér</span>
              </button>
            </div>
          </header>

          {/* Main workspace */}
          <main className="workspace">
            {/* 4-Step Workflow Bar (shown in 2D when not in Gap Audit) */}
            {editorMode === '2d' && !gapAudit && (
              <>
                <div className="workflow-bar" role="group" aria-label="4-trins arbejdsgang">
                  {([1, 2, 3, 4] as WorkflowStep[]).map((s) => (
                    <button
                      key={s}
                      type="button"
                      className={`workflow-step-btn ${activeMap.workflowStep === s ? 'is-active' : ''}`}
                      onClick={() => {
                        if (s === 4) {
                          updateActiveMap((d) => ({ ...d, workflowStep: 4 }));
                          startGapAudit();
                        } else {
                          updateActiveMap((d) => ({ ...d, workflowStep: s }));
                          setShowTip(true);
                        }
                      }}
                    >
                      <span className="workflow-step-num">{s}</span>
                      <span>{WORKFLOW_STEPS[s].shortTitle}</span>
                    </button>
                  ))}
                </div>

                {showTip && (
                  <div
                    className={`workflow-tip-banner ${
                      activeMap.workflowStep === 2 && crossLinkCount >= 5 ? 'is-warning' : ''
                    }`}
                  >
                    {activeMap.workflowStep === 2 && crossLinkCount >= 5 ? (
                      <AlertTriangle size={15} style={{ flexShrink: 0 }} />
                    ) : (
                      <Lightbulb size={15} style={{ flexShrink: 0, color: 'var(--accent)' }} />
                    )}
                    <span>
                      {activeMap.workflowStep === 2 && crossLinkCount >= 5
                        ? UI_DA.crossLinkWarning(crossLinkCount)
                        : WORKFLOW_STEPS[activeMap.workflowStep].tip}
                    </span>
                    <button
                      type="button"
                      style={{
                        border: 'none',
                        background: 'none',
                        color: 'inherit',
                        opacity: 0.65,
                        fontSize: 12,
                        marginLeft: 'auto',
                        flexShrink: 0,
                      }}
                      onClick={() => setShowTip(false)}
                    >
                      Skjul
                    </button>
                  </div>
                )}
              </>
            )}

            {/* Gap Audit Banner */}
            {gapAudit && (
              <div className="gap-audit-banner">
                <strong style={{ color: 'var(--contrast-gap)' }}>
                  {gapAudit.phase === 'recall'
                    ? 'Gap Audit · Tegn fra hukommelsen'
                    : `Gap Audit · ${contrastGapIds.nodes.size} manglende node(r) markeret`}
                </strong>
                {gapAudit.phase === 'recall' ? (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ background: 'var(--contrast-gap)' }}
                    onClick={() =>
                      setGapAudit((prev) => (prev ? { ...prev, phase: 'compare' } : null))
                    }
                  >
                    <Eye size={13} /> Sammenlign med original
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      setGapAudit((prev) => (prev ? { ...prev, phase: 'recall' } : null))
                    }
                  >
                    Prøv igen
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setGapAudit(null);
                    updateActiveMap((d) => ({ ...d, workflowStep: 3 }));
                  }}
                >
                  Afslut
                </button>
              </div>
            )}

            {/* 2D Canvas or 3D View */}
            {editorMode === '2d' ? (
              <MindMapCanvas
                doc={displayedDoc}
                selectedNodeId={selectedNodeId}
                selectedEdgeId={selectedEdgeId}
                onSelectNode={(id) => {
                  setSelectedNodeId(id);
                  if (!id) setInspectorOpen(false);
                }}
                onSelectEdge={setSelectedEdgeId}
                onUpdateNodePosition={handleUpdateNodePosition}
                onAddNodeAt={handleAddNodeAt}
                onCreateEdge={handleCreateEdge}
                onUpdateEdge={handleUpdateEdge}
                onDeleteEdge={handleDeleteEdge}
                onAutoLayout={() =>
                  updateActiveMap((d) => ({ ...d, nodes: applyOrganicAutoLayout(d) }))
                }
                onOpenInspector={(id) => {
                  setSelectedNodeId(id);
                  setInspectorOpen(true);
                }}
                gapAudit={gapAudit}
                contrastGapIds={contrastGapIds}
              />
            ) : (
              <MindMap3DView
                doc={activeMap}
                theme={theme}
                selectedNodeId={selectedNodeId}
                onSelectNode={(id) => {
                  setSelectedNodeId(id);
                  setInspectorOpen(true);
                }}
              />
            )}

            {/* Sliding Node Inspector */}
            {inspectorOpen && selectedNode && (
              <NodeInspector
                node={selectedNode}
                branches={activeMap.branches}
                onChange={(patch) => handleUpdateNode(selectedNode.id, patch)}
                onAddChild={() =>
                  handleAddNodeAt(
                    selectedNode.x + 190,
                    selectedNode.y + Math.round((Math.random() - 0.5) * 110),
                    selectedNode.id
                  )
                }
                onDelete={() => handleDeleteNode(selectedNode.id)}
                onClose={() => setInspectorOpen(false)}
              />
            )}
          </main>
        </>
      )}

      {/* Modals */}
      {showWizard && (
        <MapWizardModal
          onClose={() => setShowWizard(false)}
          onCreate={(newDoc) => {
            setMaps((prev) => [newDoc, ...prev]);
            setActiveMapId(newDoc.id);
            setShowWizard(false);
            setGapAudit(null);
            setSelectedNodeId(null);
            setInspectorOpen(false);
            setView('editor');
            setEditorMode('2d');
          }}
        />
      )}

      {showExport && activeMap && (
        <ExportModal
          doc={activeMap}
          theme={theme}
          onClose={() => setShowExport(false)}
        />
      )}
    </div>
  );
}
