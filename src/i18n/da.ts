import type { ConnectionMeta, ConnectionType, WorkflowStep } from '../types';

export const CONNECTION_META: Record<ConnectionType, ConnectionMeta> = {
  association: {
    type: 'association',
    label: 'Association',
    shortLabel: 'Association',
    description: 'Blød, organisk linje uden pil — en løs idé-kobling',
    whenToUse: 'Når noget blot minder dig om noget andet, f.eks. under brainstorming.',
    example: '“Sommer” → “Is”',
    defaultLabel: '',
    suggestions: ['minder om', 'inspirerer', 'kobler til', 'stemning'],
    hasArrow: false,
  },
  hierarchy: {
    type: 'hierarchy',
    label: 'Hierarkisk detaljering',
    shortLabel: 'Hierarki',
    description: 'Fast linje fra overordnet emne til underemner',
    whenToUse: 'Når du deler et stort emne op i mindre dele eller eksempler.',
    example: '“Budget” — består af → “Hotel”',
    defaultLabel: 'består af',
    suggestions: ['består af', 'omfatter', 'eksempel på', 'indeholder'],
    hasArrow: true,
  },
  causality: {
    type: 'causality',
    label: 'Kausalitet & flow',
    shortLabel: 'Flow',
    description: 'Pil der viser årsag, virkning eller rækkefølge',
    whenToUse: 'Når én ting udløser, påvirker eller kommer før en anden.',
    example: '“Mere motion” — fører til → “Bedre søvn”',
    defaultLabel: 'fører til',
    suggestions: ['fører til', 'forårsager', 'forudsætter', 'efterfølges af', 'forstærker'],
    hasArrow: true,
  },
  'cross-link': {
    type: 'cross-link',
    label: 'Tværgående relation',
    shortLabel: 'Cross-link',
    description: 'Stiplet linje der forbinder to forskellige hovedgrene',
    whenToUse: 'Når du opdager en sammenhæng eller kontrast mellem to adskilte dele af kortet.',
    example: '“Pris” (Budget) - - i kontrast til - - “Komfort” (Hotel)',
    defaultLabel: 'i forhold til',
    suggestions: ['i forhold til', 'i kontrast til', 'afhænger af', 'svarer til', 'supplerer'],
    dash: '7 6',
    hasArrow: true,
  },
  argument: {
    type: 'argument',
    label: 'Logisk / argumenterende',
    shortLabel: 'Argument',
    description: 'Grøn linje (støtter) eller rød linje (modargument)',
    whenToUse: 'Når du vil vurdere en påstand med argumenter for eller imod.',
    example: '“Fjernarbejde sparer pendling” — støtter → “Højere trivsel”',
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
    shortLabel: 'Center',
    description: 'Det overordnede emne midt i kortet, som alle hovedgrene udgår fra.',
    example: '“Sommerferie” eller “Klimastrategi”',
  },
  associative: {
    label: 'Association',
    shortLabel: 'Association',
    description: 'Et frit nøgleord eller en løs idé — vises som en blød boble. God til hurtig brainstorming.',
    example: '“Strand”, “solcreme” eller “ro”',
  },
  relational: {
    label: 'Relationelt begreb',
    shortLabel: 'Begreb',
    description: 'Et konkret, afgrænset fagbegreb eller tema — vises i en fast boks. Bruges når du vil beskrive, hvordan ting hænger sammen.',
    example: '“Fotosyntese”, “Budget” eller “Målgruppe”',
  },
  argument: {
    label: 'Argument / påstand',
    shortLabel: 'Påstand',
    description: 'En hel sætning eller holdning, der kan diskuteres, støttes eller modbevises med grønne og røde linjer.',
    example: '“Fjernarbejde øger medarbejdertrivslen”',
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
