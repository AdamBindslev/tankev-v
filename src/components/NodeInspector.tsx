import React, { useRef, useState } from 'react';
import {
  ExternalLink,
  ImagePlus,
  Link2,
  PenTool,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { LANDMARK_ICONS } from '../types';
import type {
  BranchPalette,
  MapNode,
  NodeKind,
} from '../types';
import { NODE_KIND_META } from '../i18n/da';
import { makeId } from '../utils/storage';
import { IconGlyph } from './IconGlyph';

interface NodeInspectorProps {
  node: MapNode;
  branches: BranchPalette[];
  onChange: (patch: Partial<MapNode>) => void;
  onAddChild: () => void;
  onDelete: () => void;
  onClose: () => void;
}

export const NodeInspector: React.FC<NodeInspectorProps> = ({
  node,
  branches,
  onChange,
  onAddChild,
  onDelete,
  onClose,
}) => {
  const [tagInput, setTagInput] = useState('');
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [showSketch, setShowSketch] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Freehand sketch canvas state
  const sketchRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);

  const handleAddTag = () => {
    const cleaned = tagInput.trim().replace(/^#/, '');
    if (!cleaned || node.tags.includes(cleaned)) {
      setTagInput('');
      return;
    }
    onChange({ tags: [...node.tags, cleaned] });
    setTagInput('');
  };

  const handleAddLink = () => {
    const raw = linkUrl.trim();
    if (!raw) return;
    const url = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    onChange({
      links: [
        ...node.links,
        { id: makeId('lnk'), title: linkTitle.trim() || url.replace(/^https?:\/\//, ''), url },
      ],
    });
    setLinkTitle('');
    setLinkUrl('');
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const added = [];
    for (const file of Array.from(files)) {
      if (!file.type.startsWith('image/')) continue;
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.readAsDataURL(file);
      });
      added.push({
        id: makeId('med'),
        kind: 'image' as const,
        name: file.name,
        dataUrl,
        mimeType: file.type,
        createdAt: new Date().toISOString(),
      });
    }
    if (added.length > 0) {
      onChange({ media: [...node.media, ...added] });
    }
  };

  const startSketch = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sketchRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.strokeStyle = '#2B231D';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
    drawingRef.current = true;
    canvas.setPointerCapture(e.pointerId);
  };

  const moveSketch = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = sketchRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  };

  const endSketch = () => {
    drawingRef.current = false;
  };

  const saveSketch = () => {
    const canvas = sketchRef.current;
    if (!canvas) return;
    onChange({ sketchDataUrl: canvas.toDataURL('image/png') });
    setShowSketch(false);
  };

  const clearSketchCanvas = () => {
    const canvas = sketchRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
  };

  return (
    <aside className="inspector-drawer" aria-label="Redigér node">
      <div className="inspector-header">
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            {NODE_KIND_META[node.kind].label}
          </div>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 17, fontWeight: 600 }}>
            Redigér kort
          </div>
        </div>
        <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} title="Luk panel">
          <X size={16} />
        </button>
      </div>

      <div className="inspector-body">
        {/* Title */}
        <div className="field-group">
          <label className="field-label">Overskrift</label>
          <input
            className="input"
            value={node.title}
            onChange={(e) => onChange({ title: e.target.value })}
            placeholder="Kortets titel…"
          />
        </div>

        {/* Node Kind */}
        {node.kind !== 'center' && (
          <div className="field-group">
            <label className="field-label">Nodetype (visuel form)</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 }}>
              {(['associative', 'relational', 'argument'] as NodeKind[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  className={`btn btn-sm ${node.kind === k ? 'is-active' : ''}`}
                  onClick={() => onChange({ kind: k })}
                  title={NODE_KIND_META[k].description}
                >
                  {NODE_KIND_META[k].shortLabel}
                </button>
              ))}
            </div>
            <div className="helper-note">
              <div>{NODE_KIND_META[node.kind].description}</div>
              <div className="helper-note-example">Eks.: {NODE_KIND_META[node.kind].example}</div>
            </div>
          </div>
        )}

        {/* Short description */}
        <div className="field-group">
          <label className="field-label">Beskrivelse</label>
          <input
            className="input"
            value={node.description}
            onChange={(e) => onChange({ description: e.target.value })}
            placeholder="Kort opsummering i én linje…"
          />
        </div>

        {/* Longer notes/text */}
        <div className="field-group">
          <label className="field-label">Noter & uddybende tekst</label>
          <textarea
            className="textarea"
            value={node.bodyText}
            onChange={(e) => onChange({ bodyText: e.target.value })}
            placeholder="Tilføj detaljer, eksempler, citater eller refleksioner…"
          />
        </div>

        {/* Tags */}
        <div className="field-group">
          <label className="field-label">Tags</label>
          <div style={{ display: 'flex', gap: 6 }}>
            <input
              className="input"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddTag();
                }
              }}
              placeholder="Tilføj tag og tryk Enter…"
            />
            <button type="button" className="btn btn-sm" onClick={handleAddTag}>
              <Plus size={14} />
            </button>
          </div>
          {node.tags.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 4 }}>
              {node.tags.map((t) => (
                <span key={t} className="pill">
                  #{t}
                  <button
                    type="button"
                    style={{ border: 'none', background: 'none', padding: 0, display: 'inline-flex', color: 'var(--ink-muted)' }}
                    onClick={() => onChange({ tags: node.tags.filter((x) => x !== t) })}
                  >
                    <X size={11} />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Branch Color & Override */}
        {branches.length > 0 && node.kind !== 'center' && (
          <div className="field-group">
            <label className="field-label">Hovedgren & farve</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {branches.map((br) => (
                <button
                  key={br.id}
                  type="button"
                  title={br.name}
                  onClick={() => onChange({ branchId: br.id, styleOverride: { ...node.styleOverride, color: undefined } })}
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: '50%',
                    background: br.primary,
                    border: node.branchId === br.id ? '3px solid var(--ink-primary)' : '2px solid transparent',
                    boxShadow: 'var(--shadow-xs)',
                  }}
                />
              ))}
            </div>
          </div>
        )}

        {/* Scale override */}
        <div className="field-group">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <label className="field-label">Størrelse (proportion)</label>
            {node.styleOverride?.scale && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ padding: '2px 6px', fontSize: 11 }}
                onClick={() =>
                  onChange({
                    styleOverride: { ...node.styleOverride, scale: undefined },
                  })
                }
              >
                Nulstil til auto
              </button>
            )}
          </div>
          <input
            type="range"
            min={0.75}
            max={1.45}
            step={0.05}
            value={node.styleOverride?.scale ?? 1}
            onChange={(e) =>
              onChange({
                styleOverride: {
                  ...node.styleOverride,
                  scale: parseFloat(e.target.value),
                },
              })
            }
          />
        </div>

        {/* Icon / Memory Landmark */}
        <div className="field-group">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <label className="field-label">Ikon & visuelt anker</label>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setShowSketch((s) => !s)}
            >
              <PenTool size={12} /> Tegn symbol
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 4 }}>
            {LANDMARK_ICONS.map((iconName) => (
              <button
                key={iconName}
                type="button"
                className={`btn btn-ghost btn-icon ${node.icon === iconName ? 'is-active' : ''}`}
                style={{ width: '100%', height: 32, padding: 0 }}
                onClick={() =>
                  onChange({ icon: node.icon === iconName ? undefined : iconName })
                }
                title={iconName}
              >
                <IconGlyph name={iconName} size={14} />
              </button>
            ))}
          </div>

          {showSketch && (
            <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <canvas
                ref={sketchRef}
                width={300}
                height={120}
                onPointerDown={startSketch}
                onPointerMove={moveSketch}
                onPointerUp={endSketch}
                onPointerLeave={endSketch}
                style={{
                  width: '100%',
                  height: 120,
                  background: '#FFFCF6',
                  border: '1px dashed var(--border-strong)',
                  borderRadius: 10,
                  cursor: 'crosshair',
                  touchAction: 'none',
                }}
              />
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" className="btn btn-primary btn-sm" onClick={saveSketch}>
                  Gem tegning
                </button>
                <button type="button" className="btn btn-sm" onClick={clearSketchCanvas}>
                  Ryd
                </button>
              </div>
            </div>
          )}

          {node.sketchDataUrl && !showSketch && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4 }}>
              <img
                src={node.sketchDataUrl}
                alt="Frihåndstegning"
                style={{ height: 42, borderRadius: 6, border: '1px solid var(--border-subtle)', background: '#FFFCF6' }}
              />
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => onChange({ sketchDataUrl: undefined })}
              >
                Fjern tegning
              </button>
            </div>
          )}
        </div>

        {/* Links */}
        <div className="field-group">
          <label className="field-label">Eksterne links</label>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <input
              className="input"
              value={linkTitle}
              onChange={(e) => setLinkTitle(e.target.value)}
              placeholder="Titel på link (valgfri)"
            />
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                className="input"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddLink();
                  }
                }}
                placeholder="https://…"
              />
              <button type="button" className="btn btn-sm" onClick={handleAddLink}>
                <Link2 size={14} />
              </button>
            </div>
          </div>

          {node.links.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 4 }}>
              {node.links.map((l) => (
                <div
                  key={l.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '6px 9px',
                    borderRadius: 8,
                    background: 'var(--bg-canvas)',
                    border: '1px solid var(--border-subtle)',
                    fontSize: 12.5,
                  }}
                >
                  <a
                    href={l.url}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      color: 'var(--accent)',
                      textDecoration: 'none',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <ExternalLink size={12} />
                    {l.title}
                  </a>
                  <button
                    type="button"
                    style={{ border: 'none', background: 'none', color: 'var(--ink-muted)', padding: 2 }}
                    onClick={() => onChange({ links: node.links.filter((x) => x.id !== l.id) })}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Media (Images) */}
        <div className="field-group">
          <label className="field-label">Billeder & medier</label>
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleFiles(e.dataTransfer.files);
            }}
            onClick={() => fileInputRef.current?.click()}
            style={{
              border: '1.5px dashed var(--border-strong)',
              borderRadius: 10,
              padding: '12px',
              textAlign: 'center',
              fontSize: 12.5,
              color: 'var(--ink-secondary)',
              cursor: 'pointer',
              background: 'var(--bg-canvas)',
            }}
          >
            <ImagePlus size={18} style={{ marginBottom: 4, opacity: 0.7 }} />
            <div>Træk et billede hertil eller klik for at vælge</div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e) => handleFiles(e.target.files)}
            />
          </div>

          {node.media.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8, marginTop: 6 }}>
              {node.media.map((med) => (
                <div
                  key={med.id}
                  style={{
                    position: 'relative',
                    borderRadius: 9,
                    overflow: 'hidden',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <img
                    src={med.dataUrl}
                    alt={med.name}
                    style={{ width: '100%', height: 78, objectFit: 'cover', display: 'block' }}
                  />
                  <button
                    type="button"
                    title="Fjern billede"
                    onClick={() =>
                      onChange({ media: node.media.filter((x) => x.id !== med.id) })
                    }
                    style={{
                      position: 'absolute',
                      top: 4,
                      right: 4,
                      width: 22,
                      height: 22,
                      borderRadius: '50%',
                      border: 'none',
                      background: 'rgba(31,25,20,0.72)',
                      color: '#fff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Footer actions */}
      <div
        style={{
          display: 'flex',
          gap: 8,
          padding: '12px 16px',
          borderTop: '1px solid var(--border-subtle)',
        }}
      >
        <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={onAddChild}>
          <Plus size={14} /> Tilføj undernode
        </button>
        {node.kind !== 'center' && (
          <button type="button" className="btn btn-danger" onClick={onDelete} title="Slet node">
            <Trash2 size={14} />
          </button>
        )}
      </div>
    </aside>
  );
};
