import { jsPDF } from 'jspdf';
import type { MindMapDocument } from '../types';
import { CONNECTION_META } from '../i18n/da';
import {
  computeGraphMetrics,
  getEdgeCurveData,
  getEdgeStrokeWidth,
  getTaperedAssociationPath,
} from './graphMetrics';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function slugify(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/æ/g, 'ae')
      .replace(/ø/g, 'oe')
      .replace(/å/g, 'aa')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'tankevaev-kort'
  );
}

/**
 * Generates a standalone SVG string of the mindmap with full visual rules.
 */
export function generateMapSvg(
  doc: MindMapDocument,
  options: { transparent?: boolean; dark?: boolean } = {}
): { svg: string; width: number; height: number } {
  const metrics = computeGraphMetrics(doc);
  const nodeMap = new Map(doc.nodes.map((n) => [n.id, n]));

  const padding = 160;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const n of doc.nodes) {
    minX = Math.min(minX, n.x - 120);
    maxX = Math.max(maxX, n.x + 120);
    minY = Math.min(minY, n.y - 60);
    maxY = Math.max(maxY, n.y + 60);
  }
  if (!Number.isFinite(minX)) {
    minX = -400;
    maxX = 400;
    minY = -250;
    maxY = 250;
  }

  const width = Math.max(960, Math.ceil(maxX - minX + padding * 2));
  const height = Math.max(620, Math.ceil(maxY - minY + padding * 2));
  const offsetX = -minX + padding;
  const offsetY = -minY + padding;

  const bg = options.dark ? '#1F1B17' : '#F7F2E8';
  const surface = options.dark ? '#2A241F' : '#FFFCF6';
  const ink = options.dark ? '#F4EDE3' : '#2B231D';
  const muted = options.dark ? '#CBBDAE' : '#5C5045';

  const edgeSvgParts: string[] = [];
  const labelSvgParts: string[] = [];

  for (const edge of doc.edges) {
    const src = nodeMap.get(edge.sourceId);
    const tgt = nodeMap.get(edge.targetId);
    if (!src || !tgt) continue;

    const x1 = src.x + offsetX;
    const y1 = src.y + offsetY;
    const x2 = tgt.x + offsetX;
    const y2 = tgt.y + offsetY;

    const tgtM = metrics[tgt.id];
    const strokeW = getEdgeStrokeWidth(edge, metrics);

    let color = tgtM?.color || '#6E6659';
    if (edge.type === 'argument') {
      color =
        edge.polarity === 'refutes'
          ? options.dark
            ? '#E06C64'
            : '#B53A32'
          : edge.polarity === 'supports'
            ? options.dark
              ? '#62B882'
              : '#2F7A4D'
            : '#6E6659';
    } else if (edge.type === 'cross-link') {
      color = options.dark ? '#CBBDAE' : '#7A6B5C';
    }

    const curve = getEdgeCurveData(x1, y1, x2, y2, edge.curveOffset ?? 0);

    if (edge.type === 'association') {
      const pathD = getTaperedAssociationPath(
        x1,
        y1,
        x2,
        y2,
        strokeW * 2.2,
        Math.max(2, strokeW * 0.6),
        edge.curveOffset ?? 0
      );
      edgeSvgParts.push(`<path d="${pathD}" fill="${color}" opacity="0.72" />`);
    } else {
      const dash = edge.type === 'cross-link' ? 'stroke-dasharray="8 6"' : '';
      const marker =
        edge.type === 'hierarchy' ||
        edge.type === 'causality' ||
        edge.type === 'cross-link' ||
        edge.type === 'argument'
          ? `marker-end="url(#arrow-${edge.id})"`
          : '';
      edgeSvgParts.push(
        `<defs><marker id="arrow-${edge.id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="${color}" /></marker></defs>` +
          `<path d="${curve.path}" fill="none" stroke="${color}" stroke-width="${strokeW}" stroke-linecap="round" ${dash} ${marker} opacity="0.88" />`
      );
    }

    if (edge.label.trim()) {
      const labelW = Math.max(46, edge.label.length * 7.2 + 16);
      labelSvgParts.push(
        `<g transform="translate(${curve.midX.toFixed(1)}, ${curve.midY.toFixed(1)})">` +
          `<rect x="${(-labelW / 2).toFixed(1)}" y="-11" width="${labelW.toFixed(1)}" height="22" rx="11" fill="${surface}" stroke="${color}" stroke-width="1.2" opacity="0.96"/>` +
          `<text x="0" y="4" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" font-weight="600" fill="${color}">${escapeXml(edge.label)}</text>` +
          `</g>`
      );
    }
  }

  const nodeSvgParts: string[] = [];
  for (const node of doc.nodes) {
    const m = metrics[node.id];
    const x = node.x + offsetX;
    const y = node.y + offsetY;
    const isCenter = node.kind === 'center';
    const isArg = node.kind === 'argument';
    const isRel = node.kind === 'relational';

    const title = node.title;
    const boxW = Math.min(250, Math.max(isCenter ? 170 : 112, title.length * 7.8 + 38));
    const lines = wrapText(title, Math.floor((boxW - 26) / 7.2));
    const boxH = Math.max(isCenter ? 54 : 38, lines.length * 17 + 22);
    const rx = isCenter || node.kind === 'associative' ? boxH / 2 : 12;

    const fill = isCenter ? ink : node.kind === 'associative' ? m.softBg : surface;
    const stroke = isCenter ? surface : isRel || isArg ? m.color : m.borderColor;
    const strokeW = isCenter ? 3 : 2;
    const dash = isArg ? 'stroke-dasharray="6 4"' : '';
    const textFill = isCenter ? bg : ink;

    const textLines = lines
      .map((line, i) => {
        const ly = (i - (lines.length - 1) / 2) * 16 + 4.5;
        return `<text x="0" y="${ly.toFixed(1)}" text-anchor="middle" font-family="${
          isCenter ? 'Fraunces, Georgia, serif' : 'Plus Jakarta Sans, sans-serif'
        }" font-size="${isCenter ? 16 : 13}" font-weight="${isCenter ? 600 : 600}" fill="${textFill}">${escapeXml(line)}</text>`;
      })
      .join('');

    nodeSvgParts.push(
      `<g transform="translate(${x.toFixed(1)}, ${y.toFixed(1)})">` +
        `<rect x="${(-boxW / 2).toFixed(1)}" y="${(-boxH / 2).toFixed(1)}" width="${boxW.toFixed(1)}" height="${boxH.toFixed(1)}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeW}" ${dash}/>` +
        textLines +
        `</g>`
    );
  }

  const header =
    `<text x="48" y="54" font-family="Fraunces, Georgia, serif" font-size="26" font-weight="600" fill="${ink}">${escapeXml(doc.title)}</text>` +
    `<text x="48" y="78" font-family="Plus Jakarta Sans, sans-serif" font-size="13" fill="${muted}">${escapeXml(doc.subtitle || 'Eksporteret fra Tankevæv')}</text>`;

  const bgRect = options.transparent
    ? ''
    : `<rect width="${width}" height="${height}" fill="${bg}" />`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  ${bgRect}
  ${header}
  ${edgeSvgParts.join('\n  ')}
  ${nodeSvgParts.join('\n  ')}
  ${labelSvgParts.join('\n  ')}
</svg>`;

  return { svg, width, height };
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if ((current + ' ' + w).trim().length > maxChars && current) {
      lines.push(current);
      current = w;
    } else {
      current = (current + ' ' + w).trim();
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 4);
}

async function svgToCanvas(
  svg: string,
  width: number,
  height: number,
  scale = 2,
  bgColor?: string
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d')!;
  if (bgColor) {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = (e) => reject(e);
    img.src = url;
  });
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  URL.revokeObjectURL(url);
  return canvas;
}

export function exportSvg(
  doc: MindMapDocument,
  options: { transparent?: boolean; dark?: boolean } = {}
) {
  const { svg } = generateMapSvg(doc, options);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  downloadBlob(blob, `${slugify(doc.title)}.svg`);
}

export async function exportPng(
  doc: MindMapDocument,
  options: { transparent?: boolean; dark?: boolean } = {}
) {
  const { svg, width, height } = generateMapSvg(doc, options);
  const canvas = await svgToCanvas(
    svg,
    width,
    height,
    2,
    options.transparent ? undefined : options.dark ? '#1F1B17' : '#F7F2E8'
  );
  await new Promise<void>((resolve) => {
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, `${slugify(doc.title)}.png`);
      resolve();
    }, 'image/png');
  });
}

export async function exportJpg(
  doc: MindMapDocument,
  options: { dark?: boolean } = {}
) {
  const { svg, width, height } = generateMapSvg(doc, {
    transparent: false,
    dark: options.dark,
  });
  const canvas = await svgToCanvas(
    svg,
    width,
    height,
    2,
    options.dark ? '#1F1B17' : '#F7F2E8'
  );
  await new Promise<void>((resolve) => {
    canvas.toBlob(
      (blob) => {
        if (blob) downloadBlob(blob, `${slugify(doc.title)}.jpg`);
        resolve();
      },
      'image/jpeg',
      0.92
    );
  });
}

export async function exportPdf(
  doc: MindMapDocument,
  options: { dark?: boolean } = {}
) {
  const { svg, width, height } = generateMapSvg(doc, {
    transparent: false,
    dark: options.dark,
  });
  const canvas = await svgToCanvas(
    svg,
    width,
    height,
    2,
    options.dark ? '#1F1B17' : '#F7F2E8'
  );
  const imgData = canvas.toDataURL('image/jpeg', 0.92);

  const orientation = width >= height ? 'landscape' : 'portrait';
  const pdf = new jsPDF({
    orientation,
    unit: 'pt',
    format: 'a4',
  });

  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 24;
  const availW = pageW - margin * 2;
  const availH = pageH - margin * 2;
  const ratio = Math.min(availW / width, availH / height);
  const drawW = width * ratio;
  const drawH = height * ratio;
  const x = (pageW - drawW) / 2;
  const y = (pageH - drawH) / 2;

  pdf.addImage(imgData, 'JPEG', x, y, drawW, drawH);
  pdf.save(`${slugify(doc.title)}.pdf`);
}

export function generateMarkdown(doc: MindMapDocument): string {
  const nodeMap = new Map(doc.nodes.map((n) => [n.id, n]));
  const center = doc.nodes.find((n) => n.kind === 'center') ?? doc.nodes[0];

  const lines: string[] = [];
  lines.push(`# ${doc.title}`);
  if (doc.subtitle) lines.push(`\n> ${doc.subtitle}`);
  if (doc.tags.length > 0) {
    lines.push(`\n**Tags:** ${doc.tags.map((t) => `\`#${t}\``).join(' ')}`);
  }
  lines.push(`\n_Eksporteret fra Tankevæv den ${new Date().toLocaleDateString('da-DK')}_\n`);

  // Hierarchy tree
  lines.push('## Struktur & Indhold\n');
  const visited = new Set<string>();

  const childrenByParent = new Map<string, { targetId: string; label: string; type: string }[]>();
  for (const e of doc.edges) {
    if (e.type === 'cross-link' || e.type === 'argument') continue;
    if (!childrenByParent.has(e.sourceId)) childrenByParent.set(e.sourceId, []);
    childrenByParent.get(e.sourceId)!.push({
      targetId: e.targetId,
      label: e.label,
      type: e.type,
    });
  }

  const writeNode = (nodeId: string, depth: number) => {
    if (visited.has(nodeId)) return;
    visited.add(nodeId);
    const node = nodeMap.get(nodeId);
    if (!node) return;
    const indent = '  '.repeat(Math.max(0, depth));
    const kindBadge =
      node.kind === 'argument'
        ? '[Argument]'
        : node.kind === 'relational'
          ? '[Begreb]'
          : '';
    lines.push(`${indent}- **${node.title}** ${kindBadge}`.trimEnd());
    if (node.description) {
      lines.push(`${indent}  - _${node.description}_`);
    }
    if (node.bodyText) {
      const cleaned = node.bodyText.replace(/\n+/g, ' ');
      lines.push(`${indent}  - ${cleaned}`);
    }
    if (node.tags.length > 0) {
      lines.push(`${indent}  - Tags: ${node.tags.map((t) => `#${t}`).join(', ')}`);
    }
    for (const l of node.links) {
      lines.push(`${indent}  - Link: [${l.title || l.url}](${l.url})`);
    }
    for (const kid of childrenByParent.get(nodeId) ?? []) {
      writeNode(kid.targetId, depth + 1);
    }
  };

  if (center) {
    writeNode(center.id, 0);
  }
  for (const n of doc.nodes) {
    if (!visited.has(n.id)) writeNode(n.id, 0);
  }

  // Relations & Arguments Table
  const specialEdges = doc.edges.filter(
    (e) => e.type === 'cross-link' || e.type === 'argument' || e.type === 'causality'
  );
  if (specialEdges.length > 0) {
    lines.push('\n## Relationer, Kausalitet & Argumenter\n');
    lines.push('| Fra | Type | Mærkat | Til |');
    lines.push('| :--- | :--- | :--- | :--- |');
    for (const e of specialEdges) {
      const src = nodeMap.get(e.sourceId)?.title ?? e.sourceId;
      const tgt = nodeMap.get(e.targetId)?.title ?? e.targetId;
      const typeName = CONNECTION_META[e.type].shortLabel;
      const polarity =
        e.type === 'argument'
          ? e.polarity === 'refutes'
            ? ' (modargument)'
            : ' (støtter)'
          : '';
      lines.push(`| ${src} | ${typeName}${polarity} | ${e.label || '—'} | ${tgt} |`);
    }
  }

  // Mermaid Diagram
  lines.push('\n## Mermaid-diagram\n');
  lines.push('```mermaid');
  lines.push('graph TD');
  for (const n of doc.nodes) {
    const safeLabel = n.title.replace(/"/g, "'");
    if (n.kind === 'center') {
      lines.push(`  ${n.id}(("${safeLabel}"))`);
    } else if (n.kind === 'relational' || n.kind === 'argument') {
      lines.push(`  ${n.id}["${safeLabel}"]`);
    } else {
      lines.push(`  ${n.id}("${safeLabel}")`);
    }
  }
  for (const e of doc.edges) {
    const lbl = e.label ? `|"${e.label.replace(/"/g, "'")}"|` : '';
    const arrow =
      e.type === 'cross-link'
        ? '-.->'
        : e.type === 'association'
          ? '---'
          : '-->';
    lines.push(`  ${e.sourceId} ${arrow}${lbl} ${e.targetId}`);
  }
  lines.push('```');

  return lines.join('\n');
}

export function exportMarkdown(doc: MindMapDocument) {
  const md = generateMarkdown(doc);
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  downloadBlob(blob, `${slugify(doc.title)}.md`);
}

export function exportProjectFile(doc: MindMapDocument) {
  const payload = JSON.stringify(
    {
      format: 'tankevaev-map',
      version: 1,
      exportedAt: new Date().toISOString(),
      document: doc,
    },
    null,
    2
  );
  const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
  downloadBlob(blob, `${slugify(doc.title)}.mindmap.json`);
}

export async function importProjectFile(file: File): Promise<MindMapDocument> {
  const text = await file.text();
  const parsed = JSON.parse(text);
  const doc: MindMapDocument = parsed.document ?? parsed;
  if (!doc || !Array.isArray(doc.nodes) || !Array.isArray(doc.edges)) {
    throw new Error('Filen er ikke en gyldig Tankevæv-projektfil.');
  }
  return {
    ...doc,
    id: doc.id || `imp_${Date.now().toString(36)}`,
    updatedAt: new Date().toISOString(),
    branches: Array.isArray(doc.branches) ? doc.branches : [],
    tags: Array.isArray(doc.tags) ? doc.tags : [],
  };
}
