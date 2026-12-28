import type { ConnectionMeta, ConnectionType, WorkflowStep } from '../types';

export const CONNECTION_META: Record<ConnectionType, ConnectionMeta> = {
  association: {
    type: 'association',
    label: 'Association',
    shortLabel: 'Association',
    description: 'Blød, organisk linje uden pil (tykkest ved midten)',
    whenToUse: 'Brainstorming, idéudvikling og frie koblinger mellem emner.',
    defaultLabel: '',
    suggestions: ['minder om', 'inspirerer', 'kobler til', 'stemning'],
    hasArrow: false,
  },
  hierarchy: {
    type: 'hierarchy',
    label: 'Hierarkisk detaljering',
    shortLabel: 'Hierarki',
    description: 'Forgrenet linje fra overordnet til underordnet',
    whenToUse: 'Når du folder et hovedtema ud i del-begreber og detaljer.',
    defaultLabel: 'består af',
    suggestions: ['består af', 'omfatter', 'eksempel på', 'indeholder'],
    hasArrow: true,
  },
  causality: {
    type: 'causality',
    label: 'Kausalitet & flow',
    shortLabel: 'Flow',
    description: 'Retningsbestemt pil mellem noder',
    whenToUse: 'Årsag-virkning, påvirkning eller kronologisk rækkefølge.',
    defaultLabel: 'fører til',
    suggestions: ['fører til', 'forårsager', 'forudsætter', 'efterfølges af', 'forstærker'],
    hasArrow: true,
  },
  'cross-link': {
    type: 'cross-link',
    label: 'Tværgående relation',
    shortLabel: 'Cross-link',
    description: 'Eksplicit stiplet linje på tværs af hovedgrene',
    whenToUse: 'Kontraster, sammenhænge eller afhængigheder på tværs af emner.',
    defaultLabel: 'i forhold til',
    suggestions: ['i forhold til', 'i kontrast til', 'afhænger af', 'svarer til', 'supplerer'],
    dash: '7 6',
    hasArrow: true,
  },
  argument: {
    type: 'argument',
    label: 'Logisk / argumenterende',
    shortLabel: 'Argument',
    description: 'Farvekodet linje for støtte (grøn) eller modargument (rød)',
    whenToUse: 'Når du vurderer påstande og belæg kritisk (støtter eller gendriver).',
    defaultLabel: 'fordi',
    suggestions: ['fordi', 'derfor', 'ikke', 'dog', 'gendriver', 'begrænser'],
    hasArrow: true,
  },
};

export const WORKFLOW_STEPS: Record<
  WorkflowStep,
  { title: string; shortTitle: string; subtitle: string; tip: string }
> = {
  1: {
    title: '1. Byg skelettet',
    shortTitle: 'Skelet',
    subtitle: 'Macro-Structural Deconstruction',
    tip: 'Start med et centralt emne, gruppér idéer i 3–6 hovedgrene, og hold noderne til korte nøgleord.',
  },
  2: {
    title: '2. Væv relationer ind',
    shortTitle: 'Relationer',
    subtitle: 'Relational Weaving',
    tip: 'Scan på tværs af grenene efter årsag, flow og kontraster. Undgå at tegne alle forbindelser — vælg kun de vigtigste.',
  },
  3: {
    title: '3. Retning & visuelle ankre',
    shortTitle: 'Ankre',
    subtitle: 'Visual Scaffolding',
    tip: 'Tilføj pile, farvekoder, ikoner eller små frihåndstegninger ved nøglepunkter for stærkere hukommelse.',
  },
  4: {
    title: '4. Test hukommelsen',
    shortTitle: 'Gap Audit',
    subtitle: 'Gap Audit',
    tip: 'Gem kortet væk, tegn det frit fra hukommelsen, og afslør manglende grene og forbindelser i kontrastfarve.',
  },
};

export const NODE_KIND_META = {
  center: {
    label: 'Center-emne',
    description: 'Det overordnede anker midt i kortet.',
  },
  associative: {
    label: 'Associativ node',
    description: 'Enkelte nøgleord eller korte fraser — let og luftig.',
  },
  relational: {
    label: 'Relationelt begreb',
    description: 'Et defineret begreb i en tydelig boks.',
  },
  argument: {
    label: 'Argument / påstand',
    description: 'Et fuldt udsagn eller belæg til logisk vurdering.',
  },
};

export const UI_DA = {
  appName: 'Tankevæv',
  tagline: 'Mindmaps, begrebskort & argumentkort',
  library: 'Bibliotek',
  newMap: 'Nyt kort',
  startWizard: 'Start med guide',
  blankMap: 'Tomt kort',
  openDemo: 'Åbn demo',
  searchMaps: 'Søg i dine kort eller tags…',
  view2D: '2D-lærred',
  view3D: '3D-visning',
  export: 'Eksportér',
  importFile: 'Importér fil',
  legend: 'Signaturforklaring',
  autoLayout: 'Auto-layout',
  addNode: 'Ny node',
  fitView: 'Tilpas visning',
  gapAudit: 'Gap Audit',
  savedLocally: 'Gemt lokalt',
  crossLinkWarning: (count: number) =>
    `Du har ${count} tværgående relationer. Overvej kun at beholde dem, der virkelig uddyber forståelsen.`,
};
