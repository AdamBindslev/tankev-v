import React, { useMemo, useRef, useState } from 'react';
import {
  FilePlus2,
  Moon,
  Search,
  Sparkles,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import type { MindMapDocument, ThemeMode } from '../types';
import { computeGraphMetrics } from '../utils/graphMetrics';

interface LibraryViewProps {
  maps: MindMapDocument[];
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenMap: (id: string) => void;
  onStartWizard: () => void;
  onCreateBlank: () => void;
  onDeleteMap: (id: string) => void;
  onImportFile: (file: File) => void;
}

const MiniMapPreview: React.FC<{ doc: MindMapDocument }> = ({ doc }) => {
  const metrics = useMemo(() => computeGraphMetrics(doc), [doc]);
  const nodeMap = useMemo(
    () => new Map(doc.nodes.map((n) => [n.id, n])),
    [doc.nodes]
  );

  return (
    <svg viewBox="-780 -440 1560 880" style={{ width: '100%', height: '100%' }}>
      {doc.edges.map((e) => {
        const s = nodeMap.get(e.sourceId);
        const t = nodeMap.get(e.targetId);
        if (!s || !t) return null;
        const color =
          e.type === 'argument'
            ? e.polarity === 'refutes'
              ? '#B53A32'
              : '#2F7A4D'
            : metrics[t.id]?.color || '#6E6659';
        return (
          <line
            key={e.id}
            x1={s.x}
            y1={s.y}
            x2={t.x}
            y2={t.y}
            stroke={color}
            strokeWidth={e.type === 'cross-link' ? 6 : 11}
            strokeDasharray={e.type === 'cross-link' ? '22 16' : undefined}
            strokeLinecap="round"
            opacity="0.7"
          />
        );
      })}
      {doc.nodes.map((n) => (
        <circle
          key={n.id}
          cx={n.x}
          cy={n.y}
          r={n.kind === 'center' ? 42 : 24}
          fill={n.kind === 'center' ? 'var(--ink-primary)' : metrics[n.id]?.color || '#6E6659'}
          stroke="var(--bg-surface)"
          strokeWidth={8}
        />
      ))}
    </svg>
  );
};

export const LibraryView: React.FC<LibraryViewProps> = ({
  maps,
  theme,
  onToggleTheme,
  onOpenMap,
  onStartWizard,
  onCreateBlank,
  onDeleteMap,
  onImportFile,
}) => {
  const [query, setQuery] = useState('');
  const importRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return maps;
    return maps.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.subtitle.toLowerCase().includes(q) ||
        m.tags.some((t) => t.toLowerCase().includes(q))
    );
  }, [maps, query]);

  return (
    <div className="library-page">
      <div className="library-container">
        <div className="library-hero">
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 9, marginBottom: 10 }}>
              <img src="./icon.svg" alt="" style={{ width: 32, height: 32 }} />
              <span style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 600 }}>
                Tankevæv
              </span>
            </div>
            <h1>Dine kort & tankesystemer</h1>
            <p>
              Kombinér frie mindmaps, præcise begrebskort og kritiske argumentkort på ét varmt, organisk lærred. Alt gemmes automatisk lokalt på din enhed.
            </p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button type="button" className="btn btn-icon" onClick={onToggleTheme} title="Skift tema">
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <button type="button" className="btn" onClick={() => importRef.current?.click()}>
              <Upload size={15} /> Importér fil
            </button>
            <input
              ref={importRef}
              type="file"
              accept=".json,.mindmap"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onImportFile(f);
                e.target.value = '';
              }}
            />
            <button type="button" className="btn" onClick={onCreateBlank}>
              <FilePlus2 size={15} /> Tomt kort
            </button>
            <button type="button" className="btn btn-primary" onClick={onStartWizard}>
              <Sparkles size={15} /> Start med guide
            </button>
          </div>
        </div>

        {/* Search */}
        <div style={{ position: 'relative', maxWidth: 420 }}>
          <Search
            size={15}
            style={{
              position: 'absolute',
              left: 12,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--ink-muted)',
            }}
          />
          <input
            className="input"
            style={{ paddingLeft: 36 }}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Søg i korttitler, beskrivelser eller tags…"
          />
        </div>

        {/* Cards grid */}
        <div className="map-grid">
          {filtered.map((doc) => (
            <div
              key={doc.id}
              className="map-card"
              onClick={() => onOpenMap(doc.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter') onOpenMap(doc.id);
              }}
            >
              <div className="map-card-preview">
                <MiniMapPreview doc={doc} />
                {doc.isDemo && (
                  <span
                    className="pill"
                    style={{
                      position: 'absolute',
                      top: 8,
                      left: 8,
                      background: 'var(--bg-surface)',
                    }}
                  >
                    Demo-kort
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div style={{ minWidth: 0 }}>
                  <h3 className="map-card-title">{doc.title}</h3>
                  {doc.subtitle && <p className="map-card-sub">{doc.subtitle}</p>}
                </div>
                {maps.length > 1 && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    title="Slet kort"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteMap(doc.id);
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 'auto' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  <span className="mono-tag">{doc.nodes.length} noder</span>
                  <span className="mono-tag">{doc.edges.length} forbindelser</span>
                </div>
                <span style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                  {new Date(doc.updatedAt).toLocaleDateString('da-DK')}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
