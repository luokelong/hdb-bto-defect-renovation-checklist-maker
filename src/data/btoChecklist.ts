import type { ThemeOption } from '../types/print';

export type BtoFlatType = '2-room' | '3-room' | '4-room' | '5-room' | '3gen';

export type RoomId =
  | 'foyer'
  | 'living'
  | 'kitchen'
  | 'service-yard'
  | 'shelter'
  | 'master-bed'
  | 'master-bath'
  | 'bed-2'
  | 'bed-3'
  | 'bed-4'
  | 'common-bath'
  | 'balcony';

export type DefectLogRowCount = 10 | 15 | 20;

export interface OcsSelections {
  flooring: boolean;
  doors: boolean;
  sanitary: boolean;
}

export interface AddonSections {
  toolkit: boolean;
  bscTracker: boolean;
  renoPayment: boolean;
  floorPlanGrid: boolean;
}

export interface BtoFormState extends Record<string, unknown> {
  title: string;
  projectName: string;
  unitNumber: string;
  keyCollectionDate: string;
  contactRef: string;
  flatType: BtoFlatType;
  enabledRooms: Record<RoomId, boolean>;
  ocs: OcsSelections;
  sections: AddonSections;
  defectLogRows: DefectLogRowCount;
  paperSize: 'letter' | 'a4';
  themeId: 'ink-saver' | 'blueprint-navy' | 'warm-oak' | 'sage-minimal';
}

export const TOOL_TITLE = 'HDB BTO Defect & Renovation Checklist Maker';
export const TOOL_SUBTITLE = 'Customize flat type, OCS rooms, defect logs & reno stages';
export const TOOL_SLUG = 'hdb-bto-defect-renovation-checklist-maker';

export const THEME_OPTIONS: ThemeOption[] = [
  {
    id: 'ink-saver',
    name: 'Ink Saver',
    description: 'Crisp black & white architectural layout for low-ink printing',
    isPro: false,
    swatchClasses: ['bg-[#FFFFFF]', 'bg-[#111111]', 'bg-[#71717A]'],
  },
  {
    id: 'blueprint-navy',
    name: 'Blueprint Navy',
    description: 'Deep drafting navy header band with cool slate rules',
    isPro: true,
    swatchClasses: ['bg-[#FFFFFF]', 'bg-[#1E3A5F]', 'bg-[#64748B]'],
  },
  {
    id: 'warm-oak',
    name: 'Warm Oak',
    description: 'Soft studio cream paper with oak accents & serif titles',
    isPro: true,
    swatchClasses: ['bg-[#FAF7F2]', 'bg-[#9A6B42]', 'bg-[#2E2620]'],
  },
  {
    id: 'sage-minimal',
    name: 'Sage Minimal',
    description: 'Botanical sage headers with airy mist summary tints',
    isPro: true,
    swatchClasses: ['bg-[#FFFFFF]', 'bg-[#3F6254]', 'bg-[#D4E0DA]'],
  },
];

export interface FlatPreset {
  id: BtoFlatType;
  shortLabel: string;
  label: string;
  defaultRooms: RoomId[];
}

export const FLAT_PRESETS: FlatPreset[] = [
  {
    id: '2-room',
    shortLabel: '2-Rm',
    label: '2-Room Flexi',
    defaultRooms: ['foyer', 'living', 'kitchen', 'shelter', 'master-bed', 'common-bath'],
  },
  {
    id: '3-room',
    shortLabel: '3-Rm',
    label: '3-Room BTO',
    defaultRooms: [
      'foyer',
      'living',
      'kitchen',
      'service-yard',
      'shelter',
      'master-bed',
      'master-bath',
      'bed-2',
      'common-bath',
    ],
  },
  {
    id: '4-room',
    shortLabel: '4-Rm',
    label: '4-Room BTO',
    defaultRooms: [
      'foyer',
      'living',
      'kitchen',
      'service-yard',
      'shelter',
      'master-bed',
      'master-bath',
      'bed-2',
      'bed-3',
      'common-bath',
    ],
  },
  {
    id: '5-room',
    shortLabel: '5-Rm',
    label: '5-Room BTO',
    defaultRooms: [
      'foyer',
      'living',
      'kitchen',
      'service-yard',
      'shelter',
      'master-bed',
      'master-bath',
      'bed-2',
      'bed-3',
      'common-bath',
      'balcony',
    ],
  },
  {
    id: '3gen',
    shortLabel: '3Gen',
    label: '3Gen BTO',
    defaultRooms: [
      'foyer',
      'living',
      'kitchen',
      'service-yard',
      'shelter',
      'master-bed',
      'master-bath',
      'bed-2',
      'bed-3',
      'bed-4',
      'common-bath',
    ],
  },
];

export interface RoomMeta {
  id: RoomId;
  shortLabel: string;
  label: string;
  code: string;
}

export const ALL_ROOMS: RoomMeta[] = [
  { id: 'foyer', shortLabel: 'Foyer & Main Door', label: 'Foyer, Main Door & DB Box', code: 'A1' },
  { id: 'living', shortLabel: 'Living & Dining', label: 'Living & Dining Area', code: 'A2' },
  { id: 'kitchen', shortLabel: 'Kitchen', label: 'Kitchen', code: 'A3' },
  { id: 'service-yard', shortLabel: 'Service Yard', label: 'Service Yard', code: 'A4' },
  { id: 'shelter', shortLabel: 'Household Shelter', label: 'Household Shelter (Bomb Shelter)', code: 'A5' },
  { id: 'master-bed', shortLabel: 'Master Bedroom', label: 'Master Bedroom', code: 'B1' },
  { id: 'master-bath', shortLabel: 'Master Bath', label: 'Master Bathroom', code: 'B2' },
  { id: 'bed-2', shortLabel: 'Bedroom 2', label: 'Bedroom 2', code: 'B3' },
  { id: 'bed-3', shortLabel: 'Bedroom 3', label: 'Bedroom 3', code: 'B4' },
  { id: 'bed-4', shortLabel: 'Bedroom 4 / Study', label: 'Bedroom 4 / Study', code: 'B5' },
  { id: 'common-bath', shortLabel: 'Common Bath', label: 'Common Bathroom', code: 'B6' },
  { id: 'balcony', shortLabel: 'Balcony', label: 'Balcony / Aircon Ledge', code: 'C1' },
];

export function buildRoomMapForPreset(presetId: BtoFlatType): Record<RoomId, boolean> {
  const preset = FLAT_PRESETS.find((p) => p.id === presetId) ?? FLAT_PRESETS[2];
  const included = new Set<RoomId>(preset.defaultRooms);
  return ALL_ROOMS.reduce(
    (acc, room) => {
      acc[room.id] = included.has(room.id);
      return acc;
    },
    {} as Record<RoomId, boolean>
  );
}

export const DEFAULT_FORM_STATE: BtoFormState = {
  title: 'HDB BTO Defect Check & Renovation Binder',
  projectName: 'Tampines GreenGlen BTO',
  unitNumber: 'Blk 612A #08-142',
  keyCollectionDate: 'May 15, 2026',
  contactRef: 'BSC Office / ID Studio',
  flatType: '4-room',
  enabledRooms: buildRoomMapForPreset('4-room'),
  ocs: {
    flooring: true,
    doors: true,
    sanitary: true,
  },
  sections: {
    toolkit: true,
    bscTracker: true,
    renoPayment: true,
    floorPlanGrid: true,
  },
  defectLogRows: 15,
  paperSize: 'letter',
  themeId: 'ink-saver',
};

export interface RoomChecklistBlock {
  id: RoomId;
  code: string;
  label: string;
  items: string[];
}

/**
 * Generate authentic HDB BTO inspection items per room, dynamically adapted to OCS selections.
 * Every label is kept concise (<= 40 chars) so it never clips inside 2-column SVG cards.
 */
export function buildRoomChecklist(roomId: RoomId, ocs: OcsSelections): RoomChecklistBlock {
  const meta = ALL_ROOMS.find((r) => r.id === roomId)!;

  switch (roomId) {
    case 'foyer':
      return {
        id: roomId,
        code: meta.code,
        label: meta.label,
        items: [
          'Main gate & door align, latch smoothly',
          'Door closer, viewer & hinges secure',
          'Gate/door paint & edges scratch-free',
          'DB Box circuits labeled & switches trip',
          'Doorbell, intercom & foyer light work',
        ],
      };
    case 'living':
      return {
        id: roomId,
        code: meta.code,
        label: meta.label,
        items: [
          ocs.flooring
            ? 'OCS tiles: tap for hollowness & lippage'
            : 'Bare floor screed level, crack-free',
          ocs.flooring
            ? 'Skirting flush to wall, neat grouting'
            : 'Wall-to-floor corners straight & dry',
          'Walls & ceiling: no cracks or damp marks',
          'Windows open/lock smoothly; seals intact',
          'All power, TV & fibre points live & flush',
        ],
      };
    case 'kitchen':
      return {
        id: roomId,
        code: meta.code,
        label: meta.label,
        items: [
          'Wall & floor tiles: tap for hollow tiles',
          'Floor grading slopes cleanly to trap',
          'Water inlet, gas point & drainage dry',
          'Kitchen windows, handles & latches firm',
          'Sockets, cooker & hood switches tested',
        ],
      };
    case 'service-yard':
      return {
        id: roomId,
        code: meta.code,
        label: meta.label,
        items: [
          'Floor tiles hollow-free; water drains fast',
          'Washer tap & drain pipe leak-free',
          'Drying rack / ceiling hooks aligned',
          'Aircon ledge access & safety gate secure',
          'Yard window/louvres & sockets tested',
        ],
      };
    case 'shelter':
      return {
        id: roomId,
        code: meta.code,
        label: meta.label,
        items: [
          'Blast door opens/closes smoothly; seal ok',
          'Ventilation sleeves & cover plates tight',
          'Floor tiles/screed & skirting even',
          'Internal power sockets, TV & light work',
          'Walls dry with even plaster & paint',
        ],
      };
    case 'master-bed':
      return {
        id: roomId,
        code: meta.code,
        label: meta.label,
        items: [
          ocs.flooring
            ? 'OCS vinyl/timber flush; no hollow lift'
            : 'Bare cement screed level & crack-free',
          ocs.doors
            ? 'OCS bedroom door latches & no warping'
            : 'Door opening plumb & frame undamaged',
          'Windows, glass & rubber gaskets sealed',
          'All power sockets & aircon switch live',
          'Walls, ceiling & corners free of cracks',
        ],
      };
    case 'master-bath':
    case 'common-bath':
      return {
        id: roomId,
        code: meta.code,
        label: meta.label,
        items: [
          'Floor ponding test: drains to floor trap',
          'Wall & floor tiles: tap for hollowness',
          ocs.sanitary
            ? 'OCS basin, mixer tap & WC leak-free'
            : 'Water points, WC outlet & trap clear',
          ocs.doors
            ? 'OCS bi-fold/door aligns & seals dry'
            : 'Bathroom door frame & kerb undamaged',
          'Exhaust vent, window & heater switch ok',
        ],
      };
    case 'bed-2':
    case 'bed-3':
    case 'bed-4':
      return {
        id: roomId,
        code: meta.code,
        label: meta.label,
        items: [
          ocs.flooring
            ? 'OCS flooring level, scratch & gap-free'
            : 'Bare floor screed level & dust-sealed',
          ocs.doors
            ? 'OCS door swings cleanly; handle tight'
            : 'Door opening square & plaster intact',
          'Window panes scratch-free; locks secure',
          'Power sockets, light & aircon point live',
          'Walls & ceiling smooth, even paintwork',
        ],
      };
    case 'balcony':
      return {
        id: roomId,
        code: meta.code,
        label: meta.label,
        items: [
          'Sliding door glides smoothly & locks',
          'Balcony floor drains cleanly; no ponding',
          'Railing/glass balustrade rigid & intact',
          'External power point & light weatherproof',
          'Ceiling & exterior wall free of seepage',
        ],
      };
  }
}

export const KEY_COLLECTION_TOOLKIT: string[] = [
  'Masking / Painter’s Tape (2–3 rolls)',
  'Permanent Marker & Clipboard',
  'Tapping Rod or Heavy Coin (Hollow Tiles)',
  'Phone Charger / Socket Tester',
  'Spirit Level & Glass Marble (Grading)',
  'Torchlight / High-Lumen Flashlight',
  'Small Water Pail & Rag (Ponding Test)',
  'Temporary Padlock / Digital Lock',
  'Measuring Tape (5m+) & Laser Measure',
  'HDB Welcome Kit, Keys & Floor Plan',
];

export const PRE_CHECK_UTILITIES: string[] = [
  'SP Group electricity, water & gas activated',
  'PUB water mains & valve turned on (no leaks)',
  'All HDB keys, gate keys & welcome kit verified',
  'DB Box switches tested & clearly labeled',
];

export const DEFECT_TAG_LEGEND = [
  { code: 'F', label: 'Floor / Tiles / Hollow', hint: 'Blue / Yellow Tape' },
  { code: 'W', label: 'Wall / Ceiling / Paint', hint: 'Green / White Tape' },
  { code: 'D', label: 'Doors / Windows / Seals', hint: 'Orange / Pink Tape' },
  { code: 'P', label: 'Plumbing / Electrical', hint: 'Red Tape' },
];

export const PRE_RENO_COMPLIANCE: string[] = [
  'All BSC defects rectified & signed off before reno',
  'HDB Renovation Permit approved & displayed on door',
  '3-year bathroom tile hacking ban noted by ID/contractor',
  'Corridor & lift floor protection laid prior to works',
];

export interface RenoStage {
  number: string;
  title: string;
  checks: string[];
}

export const RENO_STAGES: RenoStage[] = [
  {
    number: '01',
    title: 'Hacking, Masonry & Wet Works',
    checks: [
      'Approved walls hacked cleanly; debris cleared',
      'Kerbs, cabinet bases & tile overlays level',
      'Waterproofing ponding test passed (if wet area)',
    ],
  },
  {
    number: '02',
    title: 'Electrical, Plumbing & Aircon',
    checks: [
      'Power, LAN, lighting points match layout plan',
      'Aircon piping insulated & pressure-tested',
      'Concealed pipes pressure-checked, zero leaks',
    ],
  },
  {
    number: '03',
    title: 'Ceiling, Partition & Painting',
    checks: [
      'False ceiling, cove & pelmets aligned straight',
      'Plastering smooth; primer + 2 coats applied',
      'Color codes match room schedule; neat edges',
    ],
  },
  {
    number: '04',
    title: 'Carpentry & Countertops',
    checks: [
      'Laminates, internal PVC & soft-close hinges ok',
      'Kitchen countertop seams & silicone neat',
      'Drawers glide smoothly; clearances verified',
    ],
  },
  {
    number: '05',
    title: 'Fixtures, Glass & Deep Cleaning',
    checks: [
      'Shower screen, mirrors, lights & fans installed',
      'Sanitary wares, sink & hood tested under load',
      'Post-reno chemical & general wash completed',
    ],
  },
  {
    number: '06',
    title: 'Final ID Handover & Defect Touch-Up',
    checks: [
      'All reno snags logged & touch-up completed',
      'Spare tiles, paint codes & warranties handed over',
      'Temporary lock changed to permanent lockset',
    ],
  },
];

export const PAYMENT_TRANCHES = [
  { stage: '1. Confirmation / Deposit', pct: '10%' },
  { stage: '2. Commencement of Works', pct: '20%' },
  { stage: '3. Carpentry Measurement', pct: '30%' },
  { stage: '4. Delivery & Installation', pct: '30%' },
  { stage: '5. Final Handover Sign-Off', pct: '10%' },
];

export const KEY_MEASUREMENTS_PROMPTS = [
  'Living TV Wall (W × H):',
  'Sofa to TV Clearance:',
  'Dining Table Footprint:',
  'Kitchen Fridge Recess:',
  'Master Bed & Walkway:',
  'Service Yard Washer Slot:',
];

export interface RoomPageGroup {
  rooms: RoomChecklistBlock[];
}

/**
 * Splits active room blocks cleanly across 1 or 2 inspection pages so cards never
 * overflow the safe margin on US Letter (612x792) or A4 (595.28x841.89).
 * 2-column layout fits up to 8 rooms (4 rows × 2 cols) cleanly on one page.
 */
export function paginateRoomChecklists(
  enabledRooms: Record<RoomId, boolean>,
  ocs: OcsSelections
): RoomPageGroup[] {
  const activeRooms = ALL_ROOMS.filter((r) => enabledRooms[r.id]).map((r) =>
    buildRoomChecklist(r.id, ocs)
  );

  // Fallback if user unticks all rooms: keep Living & Dining so sheet is never empty
  const list =
    activeRooms.length > 0 ? activeRooms : [buildRoomChecklist('living', ocs)];

  const MAX_ROOMS_PER_PAGE = 8; // 4 rows × 2 columns comfortably inside 36pt margins
  const pages: RoomPageGroup[] = [];
  for (let i = 0; i < list.length; i += MAX_ROOMS_PER_PAGE) {
    pages.push({ rooms: list.slice(i, i + MAX_ROOMS_PER_PAGE) });
  }
  return pages;
}

export function computeDlpExpiryDate(keyDateStr: string): string {
  const trimmed = keyDateStr.trim();
  if (!trimmed) return '1 Year from Key Collection';
  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed)) {
    return '12 Months from Key Date';
  }
  const d = new Date(parsed);
  d.setFullYear(d.getFullYear() + 1);
  d.setDate(d.getDate() - 1);
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatOcsSummary(ocs: OcsSelections): string {
  const picked: string[] = [];
  if (ocs.flooring) picked.push('Flooring');
  if (ocs.doors) picked.push('Doors');
  if (ocs.sanitary) picked.push('Sanitary');
  return picked.length > 0 ? `OCS: ${picked.join(', ')}` : 'Bare BTO (No OCS)';
}
