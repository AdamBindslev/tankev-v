import { get, set } from 'idb-keyval';
import { EARTH_BRANCH_PALETTES } from '../types';
import type { BranchPalette, MindMapDocument } from '../types';

const MAPS_KEY = 'tankevaev_maps_v1';
const THEME_KEY = 'tankevaev_theme_v1';

export function makeId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createBranchPalette(
  name: string,
  index: number,
  customPrimary?: string
): BranchPalette {
  const base = EARTH_BRANCH_PALETTES[index % EARTH_BRANCH_PALETTES.length];
  if (customPrimary) {
    return {
      id: makeId('br'),
      name,
      primary: customPrimary,
      soft: `${customPrimary}1D`,
      border: `${customPrimary}88`,
      text: customPrimary,
    };
  }
  return {
    id: makeId('br'),
    name,
    ...base,
  };
}

export function createDemoMap(): MindMapDocument {
  const now = new Date().toISOString();
  const b1: BranchPalette = {
    id: 'br_assoc',
    name: 'Associativ tænkning',
    ...EARTH_BRANCH_PALETTES[0],
  };
  const b2: BranchPalette = {
    id: 'br_rel',
    name: 'Relationel struktur',
    ...EARTH_BRANCH_PALETTES[1],
  };
  const b3: BranchPalette = {
    id: 'br_arg',
    name: 'Kritisk argumentation',
    ...EARTH_BRANCH_PALETTES[2],
  };
  const b4: BranchPalette = {
    id: 'br_mem',
    name: 'Hukommelsesankre',
    ...EARTH_BRANCH_PALETTES[3],
  };

  return {
    id: 'demo_tankevaev_2026',
    title: 'Bæredygtig Byudvikling',
    subtitle: 'Demo-kort der viser alle 5 forbindelsestyper, 3 nodetyper og visuelle regler',
    tags: ['demo', 'byudvikling', 'strategi', 'læring'],
    workflowStep: 3,
    isDemo: true,
    createdAt: now,
    updatedAt: now,
    branches: [b1, b2, b3, b4],
    nodes: [
      {
        id: 'n_center',
        title: 'Bæredygtig By',
        description: 'Hvordan vi forener livskvalitet, natur og lavt klimaaftryk i fremtidens byrum.',
        bodyText:
          'Dette demo-kort kombinerer frie associationer (brainstorming), definerede begreber (bokse) og fulde argumenter (påstande med støtte og modargumenter).\n\nPrøv at trække en ny linje fra en node, åbn 3D-visningen eller start Gap Audit for at teste din hukommelse.',
        tags: ['kerne', 'vision'],
        kind: 'center',
        x: 0,
        y: 0,
        icon: 'compass',
        links: [
          {
            id: 'l_1',
            title: 'FN Verdensmål 11: Bæredygtige byer',
            url: 'https://www.verdensmaalene.dk/maal/11',
          },
        ],
        media: [],
      },
      // Branch 1: Grøn mobilitet (Terrakotta)
      {
        id: 'n_mob',
        title: 'Mobilitet',
        description: 'Bevægelse gennem byen uden unødig biltrafik.',
        bodyText: '15-minutters byen handler om korte afstande mellem hjem, arbejde, skole og kultur.',
        tags: ['hovedgren', 'transport'],
        kind: 'associative',
        x: -290,
        y: -140,
        branchId: b1.id,
        icon: 'wind',
        links: [],
        media: [],
      },
      {
        id: 'n_cykel',
        title: 'Cykelinfrastruktur',
        description: 'Sammenhængende supercykelstier og sikker parkering.',
        bodyText: 'Når cyklen er hurtigere og tryggere end bilen, flytter hverdagsture sig automatisk.',
        tags: ['praksis'],
        kind: 'relational',
        x: -510,
        y: -255,
        branchId: b1.id,
        icon: 'map-pin',
        links: [],
        media: [],
      },
      {
        id: 'n_bilfri',
        title: 'Bilfrie zoner',
        description: 'Mindre støj, bedre luft og mere plads til byliv.',
        bodyText: '',
        tags: ['idé'],
        kind: 'associative',
        x: -500,
        y: -60,
        branchId: b1.id,
        icon: 'sparkles',
        links: [],
        media: [],
      },
      // Branch 2: Byens natur (Salviegrøn)
      {
        id: 'n_natur',
        title: 'Byens natur',
        description: 'Biodiversitet, træer og regnvandsløsninger integreret i gadebilledet.',
        bodyText: 'Grønne korridorer køler byen ned om sommeren og forebygger oversvømmelser ved skybrud.',
        tags: ['hovedgren', 'klima'],
        kind: 'relational',
        x: 290,
        y: -140,
        branchId: b2.id,
        icon: 'leaf',
        links: [],
        media: [],
      },
      {
        id: 'n_skybrud',
        title: 'Skybrudssikring',
        description: 'Regnbede, permeable belægninger og grønne tage.',
        bodyText: '',
        tags: ['tilpasning'],
        kind: 'relational',
        x: 525,
        y: -245,
        branchId: b2.id,
        icon: 'shield',
        links: [],
        media: [],
      },
      {
        id: 'n_mikroklima',
        title: 'Køligere mikroklima',
        description: 'Trækroner sænker temperaturen i tætte kvarterer.',
        bodyText: '',
        tags: ['effekt'],
        kind: 'associative',
        x: 515,
        y: -45,
        branchId: b2.id,
        icon: 'feather',
        links: [],
        media: [],
      },
      // Branch 3: Argumentation & Debat (Fjordblå)
      {
        id: 'n_debat',
        title: 'Tættere byer bør prioriteres over forstæder',
        description: 'Centrale påstande for og imod fortætning.',
        bodyText: 'Her bruger vi fulde udsagn i bokse til at vurdere logisk holdbarhed mellem præmisser og konklusion.',
        tags: ['påstand', 'debat'],
        kind: 'argument',
        x: 280,
        y: 175,
        branchId: b3.id,
        icon: 'scale',
        links: [],
        media: [],
      },
      {
        id: 'n_arg_for',
        title: 'Fortætning reducerer transportbehovet per indbygger',
        description: 'Kortere afstande gør gang, cykel og kollektiv trafik konkurrencedygtigt.',
        bodyText: 'Belæg fra nordiske byer viser markant lavere CO2-udledning pr. husholdning i tætte bydele.',
        tags: ['støtte'],
        kind: 'argument',
        x: 520,
        y: 120,
        branchId: b3.id,
        icon: 'check',
        links: [],
        media: [],
      },
      {
        id: 'n_arg_mod',
        title: 'For høj tæthed kan presse grønne åndehuller og dagslys',
        description: 'Modargument som kræver tydelige planlægningskrav.',
        bodyText: 'Uden bevidst bevaring af parker og sollys falder trivslen i tætte boligområder.',
        tags: ['modargument'],
        kind: 'argument',
        x: 505,
        y: 285,
        branchId: b3.id,
        icon: 'flag',
        links: [],
        media: [],
      },
      // Branch 4: Socialt fællesskab (Okker)
      {
        id: 'n_social',
        title: 'Fællesskab',
        description: 'Mødesteder, tryghed og blandede boligformer.',
        bodyText: 'En bæredygtig by skal også være socialt holdbar på tværs af generationer og indkomster.',
        tags: ['hovedgren', 'trivsel'],
        kind: 'associative',
        x: -275,
        y: 175,
        branchId: b4.id,
        icon: 'heart',
        links: [],
        media: [],
      },
      {
        id: 'n_byrum',
        title: 'Åbne mødesteder',
        description: 'Biblioteker, pladser og dele-værksteder uden købstvang.',
        bodyText: '',
        tags: ['kultur'],
        kind: 'relational',
        x: -495,
        y: 245,
        branchId: b4.id,
        icon: 'message-circle',
        links: [],
        media: [],
      },
    ],
    edges: [
      { id: 'e1', sourceId: 'n_center', targetId: 'n_mob', type: 'association', label: 'bevægelse', curveOffset: -22 },
      { id: 'e2', sourceId: 'n_center', targetId: 'n_natur', type: 'hierarchy', label: 'består af', curveOffset: 22 },
      { id: 'e3', sourceId: 'n_center', targetId: 'n_debat', type: 'hierarchy', label: 'rejser påstand', curveOffset: -18 },
      { id: 'e4', sourceId: 'n_center', targetId: 'n_social', type: 'association', label: 'livskvalitet', curveOffset: 20 },

      { id: 'e5', sourceId: 'n_mob', targetId: 'n_cykel', type: 'hierarchy', label: 'består af', curveOffset: -12 },
      { id: 'e6', sourceId: 'n_mob', targetId: 'n_bilfri', type: 'causality', label: 'muliggør', curveOffset: 16 },

      { id: 'e7', sourceId: 'n_natur', targetId: 'n_skybrud', type: 'hierarchy', label: 'omfatter', curveOffset: 14 },
      { id: 'e8', sourceId: 'n_natur', targetId: 'n_mikroklima', type: 'causality', label: 'fører til', curveOffset: -14 },

      { id: 'e9', sourceId: 'n_arg_for', targetId: 'n_debat', type: 'argument', polarity: 'supports', label: 'fordi', curveOffset: -18 },
      { id: 'e10', sourceId: 'n_arg_mod', targetId: 'n_debat', type: 'argument', polarity: 'refutes', label: 'dog', curveOffset: 20 },

      { id: 'e11', sourceId: 'n_social', targetId: 'n_byrum', type: 'hierarchy', label: 'består af', curveOffset: 14 },

      // Intentional selective cross-links
      { id: 'e12', sourceId: 'n_bilfri', targetId: 'n_byrum', type: 'cross-link', label: 'skaber plads til', curveOffset: -36 },
      { id: 'e13', sourceId: 'n_cykel', targetId: 'n_arg_for', type: 'cross-link', label: 'i forhold til', curveOffset: -60 },
    ],
  };
}

export async function loadMaps(): Promise<MindMapDocument[]> {
  try {
    const stored = await get<MindMapDocument[]>(MAPS_KEY);
    if (Array.isArray(stored) && stored.length > 0) {
      return stored;
    }
  } catch {
    // Fallback if IndexedDB unavailable
  }
  const demo = createDemoMap();
  await saveMaps([demo]);
  return [demo];
}

export async function saveMaps(maps: MindMapDocument[]): Promise<void> {
  try {
    await set(MAPS_KEY, maps);
  } catch {
    // Ignore storage quota / private mode errors softly
  }
}

export async function loadTheme(): Promise<'light' | 'dark'> {
  try {
    const t = await get<'light' | 'dark'>(THEME_KEY);
    if (t === 'dark' || t === 'light') return t;
  } catch {
    // ignore
  }
  return 'light';
}

export async function saveTheme(theme: 'light' | 'dark'): Promise<void> {
  try {
    await set(THEME_KEY, theme);
  } catch {
    // ignore
  }
}
