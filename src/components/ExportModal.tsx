import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  FileImage,
  FileJson,
  FileText,
  X,
} from 'lucide-react';
import type { MindMapDocument, ThemeMode } from '../types';
import {
  exportJpg,
  exportMarkdown,
  exportPdf,
  exportPng,
  exportProjectFile,
  exportSvg,
  generateMarkdown,
} from '../utils/exporters';

interface ExportModalProps {
  doc: MindMapDocument;
  theme: ThemeMode;
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({ doc, theme, onClose }) => {
  const [transparentPng, setTransparentPng] = useState(false);
  const [useDark, setUseDark] = useState(theme === 'dark');
  const [copied, setCopied] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const mdPreview = useMemo(() => generateMarkdown(doc), [doc]);

  const notify = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 2600);
  };

  const handleCopyMd = async () => {
    try {
      await navigator.clipboard.writeText(mdPreview);
      setCopied(true);
      notify('Markdown kopieret til udklipsholder');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      notify('Kunne ikke kopiere — brug Download Markdown i stedet.');
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>Eksportér & del</h2>
            <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--ink-secondary)' }}>
              Vælg det format, der passer til dit næste skridt — fra trykklare billeder til komplet Markdown og backup.
            </p>
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, fontSize: 13 }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={useDark}
                onChange={(e) => setUseDark(e.target.checked)}
              />
              Mørk baggrund i grafik
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={transparentPng}
                onChange={(e) => setTransparentPng(e.target.checked)}
              />
              Transparent baggrund (PNG/SVG)
            </label>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(168px, 1fr))', gap: 10 }}>
            <button
              type="button"
              className="btn"
              style={{ flexDirection: 'column', padding: '16px 12px', gap: 8, height: 'auto' }}
              onClick={async () => {
                await exportPdf(doc, { dark: useDark });
                notify('PDF downloadet');
              }}
            >
              <FileText size={22} color="var(--accent)" />
              <div style={{ fontWeight: 650 }}>PDF-dokument</div>
              <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>A4 klar til print</div>
            </button>

            <button
              type="button"
              className="btn"
              style={{ flexDirection: 'column', padding: '16px 12px', gap: 8, height: 'auto' }}
              onClick={async () => {
                await exportJpg(doc, { dark: useDark });
                notify('JPG downloadet');
              }}
            >
              <FileImage size={22} color="#4F775A" />
              <div style={{ fontWeight: 650 }}>JPG-billede</div>
              <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>Høj opløsning (2x)</div>
            </button>

            <button
              type="button"
              className="btn"
              style={{ flexDirection: 'column', padding: '16px 12px', gap: 8, height: 'auto' }}
              onClick={async () => {
                await exportPng(doc, { dark: useDark, transparent: transparentPng });
                notify('PNG downloadet');
              }}
            >
              <FileImage size={22} color="#3B6E8C" />
              <div style={{ fontWeight: 650 }}>PNG-billede</div>
              <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>Skarp {transparentPng ? 'transparent' : 'baggrund'}</div>
            </button>

            <button
              type="button"
              className="btn"
              style={{ flexDirection: 'column', padding: '16px 12px', gap: 8, height: 'auto' }}
              onClick={() => {
                exportSvg(doc, { dark: useDark, transparent: transparentPng });
                notify('SVG downloadet');
              }}
            >
              <FileCode2 size={22} color="#C18B34" />
              <div style={{ fontWeight: 650 }}>SVG-vektor</div>
              <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>Til Figma & tryk</div>
            </button>

            <button
              type="button"
              className="btn"
              style={{ flexDirection: 'column', padding: '16px 12px', gap: 8, height: 'auto' }}
              onClick={() => {
                exportMarkdown(doc);
                notify('Markdown downloadet');
              }}
            >
              <Download size={22} color="#8A5A70" />
              <div style={{ fontWeight: 650 }}>Markdown (.md)</div>
              <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>Inkl. tabel & Mermaid</div>
            </button>

            <button
              type="button"
              className="btn"
              style={{ flexDirection: 'column', padding: '16px 12px', gap: 8, height: 'auto' }}
              onClick={() => {
                exportProjectFile(doc);
                notify('Projektfil downloadet');
              }}
            >
              <FileJson size={22} color="var(--ink-secondary)" />
              <div style={{ fontWeight: 650 }}>Projektfil</div>
              <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>Backup inkl. billeder</div>
            </button>
          </div>

          <div className="field-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label className="field-label">Forhåndsvisning af Markdown + Mermaid</label>
              <button type="button" className="btn btn-ghost btn-sm" onClick={handleCopyMd}>
                {copied ? <Check size={13} /> : <Copy size={13} />}
                {copied ? 'Kopieret' : 'Kopiér'}
              </button>
            </div>
            <pre
              style={{
                margin: 0,
                padding: 12,
                borderRadius: 10,
                background: 'var(--bg-canvas)',
                border: '1px solid var(--border-subtle)',
                fontFamily: 'var(--font-mono)',
                fontSize: 11.5,
                lineHeight: 1.5,
                maxHeight: 135,
                overflow: 'auto',
                whiteSpace: 'pre-wrap',
                color: 'var(--ink-secondary)',
              }}
            >
              {mdPreview}
            </pre>
          </div>
        </div>

        <div className="modal-footer">
          <span style={{ fontSize: 12.5, color: 'var(--support-color)', fontWeight: 600 }}>
            {statusMsg}
          </span>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Færdig
          </button>
        </div>
      </div>
    </div>
  );
};
