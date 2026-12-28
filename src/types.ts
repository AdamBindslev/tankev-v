export type ConnectionType =
  | 'association'
  | 'hierarchy'
  | 'causality'
  | 'cross-link'
  | 'argument';

export type ArgumentPolarity = 'supports' | 'refutes' | 'neutral';

export type NodeKind = 'center' | 'associative' | 'relational' | 'argument';

export type WorkflowStep = 1 | 2 | 3 | 4;

export type ThemeMode = 'light' | 'dark';

export type Locale = 'da' | 'en';

export interface MediaItem {
  id: string;
  kind: 'image';
  name: string;
  dataUrl: string;
  mimeType: string;
  createdAt: string;
}

export interface LinkItem {
  id: string;
  url: string;
  title: string;
}

export interface NodeStyleOverride {
  color?: string;
  scale?: number;
}

export interface MapNode {
  id: string;
  title: string;
  description: string;
  bodyText: string;
  tags: string[];
  kind: NodeKind;
  x: number;
  y: number;
  /** Optional explicit Z offset used in 3D view */
  z?: number;
  /** Optional branch ID that owns this node's color palette */
  branchId?: string;
  /** Icon name from lucide-react or short emoji/symbol */
  icon?: string;
  /** Small inline SVG path data URL for freehand "memory landmark" */
  sketchDataUrl?: string;
  links: LinkItem[];
  media: MediaItem[];
  styleOverride?: NodeStyleOverride;
  /** Used in Gap Audit mode to mark nodes recovered in contrast color */
  isGapMissing?: boolean;
}

export interface MapEdge {
  id: string;
  sourceId: string;
  targetId: string;
  type: ConnectionType;
  label: string;
  /** Only used when type === 'argument' */
  polarity?: ArgumentPolarity;
  /** Subtle curve bend offset for organic layout and avoiding overlap */
  curveOffset?: number;
}

export interface BranchPalette {
  id: string;
  name: string;
  primary: string;
  soft: string;
  border: string;
  text: string;
}

export interface GapAuditSession {
  active: boolean;
  phase: 'recall' | 'compare';
  recallNodes: MapNode[];
  recallEdges: MapEdge[];
  contrastColor: string;
  startedAt: string;
}

export interface MindMapDocument {
  id: string;
  title: string;
  subtitle: string;
  tags: string[];
  nodes: MapNode[];
  edges: MapEdge[];
  branches: BranchPalette[];
  workflowStep: WorkflowStep;
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
}

export interface ConnectionMeta {
  type: ConnectionType;
  label: string;
  shortLabel: string;
  description: string;
  whenToUse: string;
  example: string;
  defaultLabel: string;
  suggestions: string[];
  dash?: string;
  hasArrow: boolean;
}

export interface ComputedNodeMetrics {
  depth: number;
  branchId?: string;
  color: string;
  softBg: string;
  borderColor: string;
  textColor: string;
  scale: number;
  strokeWidth: number;
}

export const EARTH_BRANCH_PALETTES: Omit<BranchPalette, 'id' | 'name'>[] = [
  { primary: '#B85D3B', soft: '#F6E4DC', border: '#D48A6D', text: '#6D2E18' }, // Terrakotta
  { primary: '#4F775A', soft: '#E2EDE4', border: '#7EA588', text: '#24412D' }, // Salviegrøn
  { primary: '#3B6E8C', soft: '#DEEAF1', border: '#729DB7', text: '#1D3E52' }, // Fjordblå
  { primary: '#C18B34', soft: '#F7EDD8', border: '#DCB36E', text: '#664611' }, // Okker / Rav
  { primary: '#8A5A70', soft: '#F0E3E9', border: '#B68FA1', text: '#4E2C3B' }, // Lyng / Blomme
  { primary: '#6E6659', soft: '#EAE7E1', border: '#9E9689', text: '#3A352E' }, // Skifer / Ler
];

export const LANDMARK_ICONS = [
  'sparkles',
  'compass',
  'lightbulb',
  'book-open',
  'layers',
  'target',
  'flame',
  'leaf',
  'brain',
  'scale',
  'clock',
  'anchor',
  'heart',
  'eye',
  'puzzle',
  'message-circle',
  'shield',
  'map-pin',
  'star',
  'feather',
  'zap',
  'globe',
  'flag',
  'key',
] as const;

export type LandmarkIconName = (typeof LANDMARK_ICONS)[number];
