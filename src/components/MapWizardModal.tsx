import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { EARTH_BRANCH_PALETTES } from '../types';
import type {
  BranchPalette,
  MapEdge,
  MapNode,
  MindMapDocument,
} from '../types';
import { applyOrganicAutoLayout } from '../utils/graphMetrics';
import { makeId } from '../utils/storage';

interface MapWizardModalProps {
  onClose: () => void;
  onCreate: (doc: MindMapDocument) => void;
}

interface DraftBranch {
  id: string;
  name: string;
  colorIndex: number;
  keywords: string;
}

const DEFAULT_BRANCHES: DraftBranch[] = [
  { id: 'b1', name: 'Baggrund & kontekst', colorIndex: 0, keywords: 'historie, rammer' },
  { id: 'b2', name: 'Kernebegreber', colorIndex: 1, keywords: 'definition, principper' },
  { id: 'b3', name: 'Argumenter & perspektiver', colorIndex: 2, keywords: 'for, imod' },
  { id: 'b4', name: 'Handling & næste skridt', colorIndex: 3, keywords: 'idéer, mål' },
];

export const MapWizardModal: React.FC<MapWizardModalProps> = ({
  onClose,
  onCreate,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [branches, setBranches] = useState<DraftBranch[]>(DEFAULT_BRANCHES);

  const addBranch = () => {
    if (branches.length >= 6) return;
    setBranches((prev) => [
      ...prev,
      {
        id: makeId('wb'),
        name: `Ny hovedgren ${prev.length + 1}`,
        colorIndex: prev.length % EARTH_BRANCH_PALETTES.length,
        keywords: '',
      },
    ]);
  };

  const removeBranch = (id: string) => {
    if (branches.length <= 2) return;
    setBranches((prev) => prev.filter((b) => b.id !== id));
  };

  const handleFinish = () => {
    const cleanTitle = title.trim() || 'Nyt Tankevæv-kort';
    const now = new Date().toISOString();
    const centerId = makeId('n');

    const builtBranches: BranchPalette[] = branches.map((b, i) => ({
      id: makeId('br'),
      name: b.name.trim() || `Gren ${i + 1}`,
      ...EARTH_BRANCH_PALETTES[b.colorIndex % EARTH_BRANCH_PALETTES.length],
    }));

    const nodes: MapNode[] = [
      {
        id: centerId,
        title: cleanTitle,
        description: subtitle.trim(),
        bodyText: '',
        tags: [],
        kind: 'center',
        x: 0,
        y: 0,
        icon: 'compass',
        links: [],
        media: [],
      },
    ];
    const edges: MapEdge[] = [];

    branches.forEach((draft, idx) => {
      const palette = builtBranches[idx];
      const bNodeId = makeId('n');
      nodes.push({
        id: bNodeId,
        title: palette.name,
        description: '',
        bodyText: '',
        tags: ['hovedgren'],
        kind: 'associative',
        x: 0,
        y: 0,
        branchId: palette.id,
        icon: 'sparkles',
        links: [],
        media: [],
      });
      edges.push({
        id: makeId('e'),
        sourceId: centerId,
        targetId: bNodeId,
        type: 'hierarchy',
        label: 'består af',
      });

      const kwList = draft.keywords
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean)
        .slice(0, 5);

      kwList.forEach((kw) => {
        const kNodeId = makeId('n');
        nodes.push({
          id: kNodeId,
          title: kw,
          description: '',
          bodyText: '',
          tags: [],
          kind: 'associative',
          x: 0,
          y: 0,
          branchId: palette.id,
          links: [],
          media: [],
        });
        edges.push({
          id: makeId('e'),
          sourceId: bNodeId,
          targetId: kNodeId,
          type: 'association',
          label: '',
        });
      });
    });

    const draftDoc: MindMapDocument = {
      id: makeId('map'),
      title: cleanTitle,
      subtitle: subtitle.trim() || 'Oprettet med Tankevævs opstartsguide',
      tags: [],
      nodes,
      edges,
      branches: builtBranches,
      workflowStep: 1,
      createdAt: now,
      updatedAt: now,
    };

    draftDoc.nodes = applyOrganicAutoLayout(draftDoc);
    onCreate(draftDoc);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--accent)', display: 'inline-flex', alignItems: 'center', gap: 5, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              <Sparkles size={13} /> Opstartsguide · Trin {step} af 3
            </div>
            <h2>Byg skelettet til dit nye kort</h2>
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          {step === 1 && (
            <>
              <p style={{ margin: 0, color: 'var(--ink-secondary)', fontSize: 14, lineHeight: 1.5 }}>
                Et godt Tankevæv-kort starter med ét tydeligt center-emne. Det fungerer som dit rumlige anker for hele kortet.
              </p>
              <div className="field-group">
                <label className="field-label">Center-emne / titel</label>
                <input
                  className="input"
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="f.eks. Produktstrategi 2027, Renæssancen eller Eksamensnoter…"
                />
              </div>
              <div className="field-group">
                <label className="field-label">Kort undertitel / formål (valgfri)</label>
                <input
                  className="input"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="Hvad vil du forstå, udforske eller beslutte med dette kort?"
                />
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <p style={{ margin: 0, color: 'var(--ink-secondary)', fontSize: 14, lineHeight: 1.55 }}>
                <strong>Hovedgrene</strong> er de 3–6 overordnede kategorier eller synsvinkler, som dit emne naturligt falder i — lidt som kapitlerne i en bog.
              </p>
              <div className="helper-note">
                <div>
                  Hver hovedgren får sin egen faste farve, så du hurtigt kan se, hvilken del af kortet en idé hører til.
                </div>
                <div className="helper-note-example">
                  Eks.: Planlægger du en rejse, kunne hovedgrenene være <em>Destination</em>, <em>Budget</em>, <em>Pakkeliste</em> og <em>Oplevelser</em>.
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {branches.map((br, idx) => (
                  <div
                    key={br.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '8px 10px',
                      borderRadius: 12,
                      background: 'var(--bg-canvas)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <button
                      type="button"
                      title="Skift farve"
                      onClick={() =>
                        setBranches((prev) =>
                          prev.map((x) =>
                            x.id === br.id
                              ? { ...x, colorIndex: (x.colorIndex + 1) % EARTH_BRANCH_PALETTES.length }
                              : x
                          )
                        )
                      }
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: '50%',
                        flexShrink: 0,
                        border: '2px solid var(--bg-surface)',
                        background: EARTH_BRANCH_PALETTES[br.colorIndex].primary,
                        boxShadow: 'var(--shadow-xs)',
                      }}
                    />
                    <input
                      className="input"
                      style={{ border: 'none', background: 'transparent', padding: '4px 6px' }}
                      value={br.name}
                      onChange={(e) =>
                        setBranches((prev) =>
                          prev.map((x) => (x.id === br.id ? { ...x, name: e.target.value } : x))
                        )
                      }
                      placeholder={`Hovedgren ${idx + 1}`}
                    />
                    {branches.length > 2 && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        onClick={() => removeBranch(br.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {branches.length < 6 && (
                <button type="button" className="btn btn-sm" style={{ alignSelf: 'flex-start' }} onClick={addBranch}>
                  <Plus size={14} /> Tilføj hovedgren ({branches.length}/6)
                </button>
              )}
            </>
          )}

          {step === 3 && (
            <>
              <p style={{ margin: 0, color: 'var(--ink-secondary)', fontSize: 14, lineHeight: 1.55 }}>
                <strong>Nøgleord</strong> bliver de første små idé-bobler (associationer), der vokser ud fra hver hovedgren. Adskil dem med komma.
              </p>
              <div className="helper-note">
                <div>
                  Brug 1–3 korte ord i stedet for lange sætninger — det giver hurtigere overblik og gør det let senere at forbinde dem på tværs, tilføje noter eller ændre dem til <strong>begreber</strong> og <strong>påstande</strong>.
                </div>
                <div className="helper-note-example">
                  Eks.: Under <em>Budget</em> → <em>fly, hotel, mad</em>.
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {branches.map((br) => (
                  <div key={br.id} className="field-group">
                    <label
                      className="field-label"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    >
                      <span
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: '50%',
                          background: EARTH_BRANCH_PALETTES[br.colorIndex].primary,
                        }}
                      />
                      {br.name || 'Hovedgren'}
                    </label>
                    <input
                      className="input"
                      value={br.keywords}
                      onChange={(e) =>
                        setBranches((prev) =>
                          prev.map((x) => (x.id === br.id ? { ...x, keywords: e.target.value } : x))
                        )
                      }
                      placeholder="f.eks. idé 1, idé 2, idé 3"
                    />
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="modal-footer">
          <div>
            {step > 1 && (
              <button type="button" className="btn" onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3)}>
                <ArrowLeft size={14} /> Tilbage
              </button>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Annullér
            </button>
            {step < 3 ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3)}
              >
                Næste <ArrowRight size={14} />
              </button>
            ) : (
              <button type="button" className="btn btn-primary" onClick={handleFinish}>
                <Sparkles size={14} /> Opret Tankevæv-kort
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
