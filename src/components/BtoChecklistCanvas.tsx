import React from 'react';
import type { HostTier, PaperConfig, ThemeId } from '../types/print';
import {
  type BtoFormState,
  DEFECT_TAG_LEGEND,
  FLAT_PRESETS,
  KEY_COLLECTION_TOOLKIT,
  KEY_MEASUREMENTS_PROMPTS,
  PAYMENT_TRANCHES,
  PRE_CHECK_UTILITIES,
  PRE_RENO_COMPLIANCE,
  RENO_STAGES,
  THEME_OPTIONS,
  computeDlpExpiryDate,
  formatOcsSummary,
  paginateRoomChecklists,
} from '../data/btoChecklist';

interface ThemeVectorPalette {
  pageFill: string;
  headerBandFill: string | null;
  headerBandTitle: string;
  headerBandSub: string;
  accent: string;
  accentSoftFill: string;
  inkPrimary: string;
  inkSecondary: string;
  inkMuted: string;
  ruleStrong: string;
  ruleHairline: string;
  gridMinor: string;
  gridMajor: string;
  checkboxStroke: string;
  titleFont: string;
  bodyFont: string;
  metaFont: string;
}

const THEME_PALETTES: Record<ThemeId, ThemeVectorPalette> = {
  'ink-saver': {
    pageFill: '#FFFFFF',
    headerBandFill: null,
    headerBandTitle: '#111111',
    headerBandSub: '#4B5563',
    accent: '#111111',
    accentSoftFill: '#F4F4F5',
    inkPrimary: '#111111',
    inkSecondary: '#374151',
    inkMuted: '#6B7280',
    ruleStrong: '#111111',
    ruleHairline: '#D4D4D8',
    gridMinor: '#E4E4E7',
    gridMajor: '#A1A1AA',
    checkboxStroke: '#27272A',
    titleFont: '"Helvetica", Arial, sans-serif',
    bodyFont: '"Helvetica", Arial, sans-serif',
    metaFont: '"Courier", monospace',
  },
  'blueprint-navy': {
    pageFill: '#FFFFFF',
    headerBandFill: '#1E3A5F',
    headerBandTitle: '#FFFFFF',
    headerBandSub: '#CBD5E1',
    accent: '#1E3A5F',
    accentSoftFill: '#F1F5F9',
    inkPrimary: '#0F172A',
    inkSecondary: '#334155',
    inkMuted: '#64748B',
    ruleStrong: '#1E3A5F',
    ruleHairline: '#CBD5E1',
    gridMinor: '#E2E8F0',
    gridMajor: '#94A3B8',
    checkboxStroke: '#1E3A5F',
    titleFont: '"Helvetica", Arial, sans-serif',
    bodyFont: '"Helvetica", Arial, sans-serif',
    metaFont: '"Courier", monospace',
  },
  'warm-oak': {
    pageFill: '#FAF7F2',
    headerBandFill: null,
    headerBandTitle: '#2E2620',
    headerBandSub: '#6B5849',
    accent: '#9A6B42',
    accentSoftFill: '#F1EAE0',
    inkPrimary: '#2E2620',
    inkSecondary: '#54453B',
    inkMuted: '#7E6D61',
    ruleStrong: '#9A6B42',
    ruleHairline: '#DDD3C7',
    gridMinor: '#E6DDD2',
    gridMajor: '#C2B3A3',
    checkboxStroke: '#7A5434',
    titleFont: '"Times", Georgia, serif',
    bodyFont: '"Helvetica", Arial, sans-serif',
    metaFont: '"Courier", monospace',
  },
  'sage-minimal': {
    pageFill: '#FFFFFF',
    headerBandFill: null,
    headerBandTitle: '#263B32',
    headerBandSub: '#4F6A5E',
    accent: '#3F6254',
    accentSoftFill: '#F2F6F4',
    inkPrimary: '#1E2D26',
    inkSecondary: '#41574D',
    inkMuted: '#6B8277',
    ruleStrong: '#3F6254',
    ruleHairline: '#D4E0DA',
    gridMinor: '#E3ECE7',
    gridMajor: '#A8BFB3',
    checkboxStroke: '#3F6254',
    titleFont: '"Helvetica", Arial, sans-serif',
    bodyFont: '"Helvetica", Arial, sans-serif',
    metaFont: '"Courier", monospace',
  },
};

function clampText(text: string, maxChars: number): string {
  const cleaned = text.trim();
  if (cleaned.length <= maxChars) {
    return cleaned;
  }
  return `${cleaned.slice(0, maxChars - 1).trimEnd()}…`;
}

export function getPackPageCount(formState: BtoFormState): number {
  const roomPages = paginateRoomChecklists(formState.enabledRooms, formState.ocs);
  // Page 1 (Cover/Toolkit/BSC) + Room Pages + Master Defect Log + Renovation Tracker + optional Floor Plan Grid
  return 1 + roomPages.length + 1 + 1 + (formState.sections.floorPlanGrid ? 1 : 0);
}

export interface BtoChecklistCanvasProps {
  formState: BtoFormState;
  paper: PaperConfig;
  hostTier?: HostTier;
  sheetWidthClass?: string;
  onRegisterSvg: (pageIndex: number, el: SVGSVGElement | null) => void;
}

export function BtoChecklistCanvas({
  formState,
  paper,
  hostTier = 'free',
  sheetWidthClass = 'sheet-fit-letter',
  onRegisterSvg,
}: BtoChecklistCanvasProps) {
  const palette = THEME_PALETTES[formState.themeId] ?? THEME_PALETTES['ink-saver'];
  const activeTheme =
    THEME_OPTIONS.find((option) => option.id === formState.themeId) ?? THEME_OPTIONS[0];
  const showFreeWatermark = hostTier !== 'pro' && !activeTheme.isPro;

  const { widthPt, heightPt, marginPt } = paper;
  const innerX = marginPt;
  const innerY = marginPt;
  const innerW = widthPt - marginPt * 2;
  const innerH = heightPt - marginPt * 2;
  const contentX = innerX + 8;
  const contentW = innerW - 16;
  const centerX = widthPt / 2;
  const footerY = innerY + innerH - 8;
  const contentMaxY = footerY - 22;

  const flatPreset =
    FLAT_PRESETS.find((p) => p.id === formState.flatType) ?? FLAT_PRESETS[2];
  const roomPages = paginateRoomChecklists(formState.enabledRooms, formState.ocs);
  const totalPages = getPackPageCount(formState);

  const displayTitle = clampText(
    formState.title || 'HDB BTO Defect Check & Renovation Binder',
    48
  );
  const projectLabel = clampText(formState.projectName || '______________________', 34);
  const unitLabel = clampText(formState.unitNumber || 'Blk ____  #__-____', 24);
  const keyDateLabel = clampText(formState.keyCollectionDate || '____ / ____ / 20__', 22);
  const dlpExpiryLabel = computeDlpExpiryDate(formState.keyCollectionDate);
  const contactLabel = clampText(formState.contactRef || '______________________', 34);
  const ocsSummary = formatOcsSummary(formState.ocs);
  const metaRight = `${flatPreset.label}  ·  ${ocsSummary}`;

  const aspectClass =
    paper.id === 'a4' ? 'aspect-[595.28/841.89]' : 'aspect-[612/792]';

  // Reusable pure-SVG vector helpers (inline attributes only, zero Tailwind classes)
  const renderCheckbox = (x: number, y: number, size = 8.5) => (
    <rect
      x={x}
      y={y}
      width={size}
      height={size}
      rx={1}
      fill="none"
      stroke={palette.checkboxStroke}
      strokeWidth={0.85}
    />
  );

  const renderSectionHeading = (x: number, y: number, label: string, rightMeta?: string) => (
    <g>
      <text
        x={x}
        y={y}
        fill={palette.accent}
        fontFamily={palette.titleFont}
        fontSize={9.5}
        fontWeight={700}
        letterSpacing={0.5}
        dominantBaseline="alphabetic"
      >
        {label}
      </text>
      {rightMeta ? (
        <text
          x={x + contentW}
          y={y}
          fill={palette.inkMuted}
          fontFamily={palette.metaFont}
          fontSize={7.5}
          textAnchor="end"
          dominantBaseline="alphabetic"
        >
          {rightMeta}
        </text>
      ) : null}
      <line
        x1={x}
        y1={y + 4.5}
        x2={x + contentW}
        y2={y + 4.5}
        stroke={palette.ruleStrong}
        strokeWidth={0.8}
      />
    </g>
  );

  const renderPageShell = (
    pageIndex: number,
    pageNumber: number,
    sectionTitle: string,
    children: React.ReactNode
  ) => (
    <div
      key={`${paper.id}-p${pageNumber}`}
      className={`print-sheet-frame mx-auto shrink-0 overflow-hidden ${aspectClass} ${sheetWidthClass} bg-white shadow-[0_12px_32px_rgba(15,23,42,0.12),0_2px_6px_rgba(15,23,42,0.06)] ring-1 ring-slate-900/8`}
    >
      <svg
        ref={(el) => onRegisterSvg(pageIndex, el)}
        xmlns="http://www.w3.org/2000/svg"
        width={widthPt}
        height={heightPt}
        viewBox={`0 0 ${widthPt} ${heightPt}`}
        preserveAspectRatio="xMidYMid meet"
        className="w-full h-auto block"
        role="img"
        aria-label={`${displayTitle} - ${sectionTitle} (Page ${pageNumber} of ${totalPages})`}
      >
        {/* Full-bleed flat sheet background */}
        <rect x={0} y={0} width={widthPt} height={heightPt} fill={palette.pageFill} />

        {children}

        {/* Subtle footer hairline */}
        <line
          x1={contentX}
          y1={footerY - 12}
          x2={contentX + contentW}
          y2={footerY - 12}
          stroke={palette.ruleHairline}
          strokeWidth={0.6}
        />

        {/* Footer Left: Unit & Section */}
        <text
          x={contentX}
          y={footerY}
          fill={palette.inkMuted}
          fontFamily={palette.metaFont}
          fontSize={7.5}
          dominantBaseline="alphabetic"
        >
          {clampText(`${unitLabel}  ·  ${sectionTitle}`, 44)}
        </text>

        {/* Conditional Centered Free Watermark (NEVER on Pro themes or Pro tier) */}
        {showFreeWatermark ? (
          <text
            x={centerX}
            y={footerY}
            fill="#999999"
            fontFamily={palette.bodyFont}
            fontSize={8}
            fontWeight={400}
            letterSpacing={0.4}
            textAnchor="middle"
            dominantBaseline="alphabetic"
          >
            PrintReadyTool.com
          </text>
        ) : null}

        {/* Footer Right: Page Number */}
        <text
          x={contentX + contentW}
          y={footerY}
          fill={palette.inkPrimary}
          fontFamily={palette.metaFont}
          fontSize={7.5}
          fontWeight={700}
          textAnchor="end"
          dominantBaseline="alphabetic"
        >
          {`Page ${pageNumber} of ${totalPages}`}
        </text>
      </svg>
    </div>
  );

  const renderContinuationHeader = (sectionTitle: string, subtitleRight: string) => (
    <g>
      {palette.headerBandFill ? (
        <g>
          <rect
            x={innerX}
            y={innerY}
            width={innerW}
            height={42}
            fill={palette.headerBandFill}
          />
          <text
            x={contentX + 4}
            y={innerY + 19}
            fill={palette.headerBandTitle}
            fontFamily={palette.titleFont}
            fontSize={13}
            fontWeight={700}
            dominantBaseline="alphabetic"
          >
            {sectionTitle}
          </text>
          <text
            x={contentX + 4}
            y={innerY + 33}
            fill={palette.headerBandSub}
            fontFamily={palette.bodyFont}
            fontSize={8}
            dominantBaseline="alphabetic"
          >
            {clampText(`${displayTitle}  —  ${projectLabel} (${unitLabel})`, 66)}
          </text>
          <text
            x={contentX + contentW - 4}
            y={innerY + 19}
            fill={palette.headerBandSub}
            fontFamily={palette.metaFont}
            fontSize={7.5}
            textAnchor="end"
            dominantBaseline="alphabetic"
          >
            {subtitleRight}
          </text>
        </g>
      ) : (
        <g>
          <line
            x1={contentX}
            y1={innerY + 2}
            x2={contentX + contentW}
            y2={innerY + 2}
            stroke={palette.ruleStrong}
            strokeWidth={1.6}
          />
          <text
            x={contentX}
            y={innerY + 22}
            fill={palette.inkPrimary}
            fontFamily={palette.titleFont}
            fontSize={13.5}
            fontWeight={700}
            dominantBaseline="alphabetic"
          >
            {sectionTitle}
          </text>
          <text
            x={contentX}
            y={innerY + 35}
            fill={palette.inkMuted}
            fontFamily={palette.bodyFont}
            fontSize={8}
            dominantBaseline="alphabetic"
          >
            {clampText(`${displayTitle}  ·  ${projectLabel} (${unitLabel})`, 66)}
          </text>
          <text
            x={contentX + contentW}
            y={innerY + 22}
            fill={palette.accent}
            fontFamily={palette.metaFont}
            fontSize={7.5}
            fontWeight={700}
            textAnchor="end"
            dominantBaseline="alphabetic"
          >
            {subtitleRight}
          </text>
          <line
            x1={contentX}
            y1={innerY + 42}
            x2={contentX + contentW}
            y2={innerY + 42}
            stroke={palette.ruleHairline}
            strokeWidth={0.7}
          />
        </g>
      )}
    </g>
  );

  // Build ordered list of page renderers
  const renderedPages: React.ReactNode[] = [];
  let currentPageIndex = 0;

  // =========================================================================
  // PAGE 1: KEY COLLECTION COVER, UTILITIES, TOOLKIT & BSC SUBMISSION TRACKER
  // =========================================================================
  {
    const pageIndex = currentPageIndex++;
    const pageNumber = pageIndex + 1;

    // Layout cursor Y coordinates
    const infoTopY = innerY + 76;
    const utilitiesY = infoTopY + 92;
    let cursorY = utilitiesY + 66;

    const toolkitY = cursorY;
    if (formState.sections.toolkit) {
      cursorY += 124;
    }

    const bscY = cursorY;
    if (formState.sections.bscTracker) {
      cursorY += 218;
    }

    const notesY = cursorY;
    const notesRemaining = contentMaxY - notesY;
    const notesLineCount = notesRemaining >= 56 ? Math.min(8, Math.floor((notesRemaining - 22) / 20)) : 0;

    const col3W = contentW / 3;
    const halfW = (contentW - 16) / 2;

    renderedPages.push(
      renderPageShell(
        pageIndex,
        pageNumber,
        'Key Collection & BSC Overview',
        <g>
          {/* Page 1 Header */}
          {palette.headerBandFill ? (
            <g>
              <rect
                x={innerX}
                y={innerY}
                width={innerW}
                height={66}
                fill={palette.headerBandFill}
              />
              <text
                x={contentX + 4}
                y={innerY + 28}
                fill={palette.headerBandTitle}
                fontFamily={palette.titleFont}
                fontSize={17}
                fontWeight={700}
                dominantBaseline="alphabetic"
              >
                {displayTitle}
              </text>
              <text
                x={contentX + 4}
                y={innerY + 48}
                fill={palette.headerBandSub}
                fontFamily={palette.bodyFont}
                fontSize={9}
                dominantBaseline="alphabetic"
              >
                {`Singapore HDB BTO Key Collection, 1-Year DLP Defect Check & Renovation Handover Pack`}
              </text>
              <text
                x={contentX + contentW - 4}
                y={innerY + 26}
                fill={palette.headerBandSub}
                fontFamily={palette.metaFont}
                fontSize={8}
                textAnchor="end"
                dominantBaseline="alphabetic"
              >
                {flatPreset.label.toUpperCase()}
              </text>
            </g>
          ) : (
            <g>
              <line
                x1={contentX}
                y1={innerY + 2}
                x2={contentX + contentW}
                y2={innerY + 2}
                stroke={palette.ruleStrong}
                strokeWidth={2}
              />
              <text
                x={contentX}
                y={innerY + 28}
                fill={palette.inkPrimary}
                fontFamily={palette.titleFont}
                fontSize={18}
                fontWeight={700}
                dominantBaseline="alphabetic"
              >
                {displayTitle}
              </text>
              <text
                x={contentX}
                y={innerY + 46}
                fill={palette.inkSecondary}
                fontFamily={palette.bodyFont}
                fontSize={9}
                dominantBaseline="alphabetic"
              >
                {`HDB BTO Key Collection, 1-Year DLP Defect Inspection & Renovation Handover Pack`}
              </text>
              <text
                x={contentX + contentW}
                y={innerY + 26}
                fill={palette.accent}
                fontFamily={palette.metaFont}
                fontSize={8.5}
                fontWeight={700}
                textAnchor="end"
                dominantBaseline="alphabetic"
              >
                {flatPreset.label.toUpperCase()}
              </text>
              <line
                x1={contentX}
                y1={innerY + 58}
                x2={contentX + contentW}
                y2={innerY + 58}
                stroke={palette.ruleHairline}
                strokeWidth={0.7}
              />
            </g>
          )}

          {/* Flat & DLP Summary Block (2 rows x 3 columns, flat subtle tint) */}
          <rect
            x={contentX}
            y={infoTopY}
            width={contentW}
            height={66}
            fill={palette.accentSoftFill}
          />
          <line
            x1={contentX}
            y1={infoTopY + 33}
            x2={contentX + contentW}
            y2={infoTopY + 33}
            stroke={palette.ruleHairline}
            strokeWidth={0.6}
          />
          <line
            x1={contentX + col3W}
            y1={infoTopY + 6}
            x2={contentX + col3W}
            y2={infoTopY + 60}
            stroke={palette.ruleHairline}
            strokeWidth={0.6}
          />
          <line
            x1={contentX + col3W * 2}
            y1={infoTopY + 6}
            x2={contentX + col3W * 2}
            y2={infoTopY + 60}
            stroke={palette.ruleHairline}
            strokeWidth={0.6}
          />

          {[
            { col: 0, row: 0, k: 'BTO PROJECT / ESTATE', v: projectLabel },
            { col: 1, row: 0, k: 'BLOCK & UNIT NUMBER', v: unitLabel },
            { col: 2, row: 0, k: 'FLAT TYPE & OCS', v: `${flatPreset.shortLabel} · ${ocsSummary}` },
            { col: 0, row: 1, k: 'KEY COLLECTION DATE', v: keyDateLabel },
            { col: 1, row: 1, k: '1-YEAR DLP EXPIRY', v: dlpExpiryLabel },
            { col: 2, row: 1, k: 'BSC / ID CONTACT REF', v: contactLabel },
          ].map((cell) => {
            const cx = contentX + cell.col * col3W + 8;
            const cy = infoTopY + cell.row * 33;
            return (
              <g key={cell.k}>
                <text
                  x={cx}
                  y={cy + 12}
                  fill={palette.inkMuted}
                  fontFamily={palette.metaFont}
                  fontSize={6.5}
                  fontWeight={700}
                  letterSpacing={0.3}
                  dominantBaseline="alphabetic"
                >
                  {cell.k}
                </text>
                <text
                  x={cx}
                  y={cy + 25}
                  fill={palette.inkPrimary}
                  fontFamily={palette.bodyFont}
                  fontSize={8.8}
                  fontWeight={700}
                  dominantBaseline="alphabetic"
                >
                  {clampText(cell.v, 28)}
                </text>
              </g>
            );
          })}

          {/* Utilities & Pre-Inspection Readiness */}
          {renderSectionHeading(
            contentX,
            utilitiesY,
            'PRE-INSPECTION UTILITIES & HANDOVER READINESS',
            'Complete on Day 1'
          )}
          {PRE_CHECK_UTILITIES.map((item, idx) => {
            const col = idx % 2;
            const row = Math.floor(idx / 2);
            const ix = contentX + col * (halfW + 16);
            const iy = utilitiesY + 14 + row * 19;
            return (
              <g key={item}>
                {renderCheckbox(ix, iy, 8.5)}
                <text
                  x={ix + 14}
                  y={iy + 7.2}
                  fill={palette.inkPrimary}
                  fontFamily={palette.bodyFont}
                  fontSize={8.5}
                  dominantBaseline="alphabetic"
                >
                  {item}
                </text>
              </g>
            );
          })}

          {/* Optional Add-on 1: Key Collection Inspection Toolkit */}
          {formState.sections.toolkit ? (
            <g>
              {renderSectionHeading(
                contentX,
                toolkitY,
                'KEY COLLECTION INSPECTION TOOLKIT',
                'Bring to Defect Check'
              )}
              {KEY_COLLECTION_TOOLKIT.map((item, idx) => {
                const col = idx < 5 ? 0 : 1;
                const row = idx % 5;
                const ix = contentX + col * (halfW + 16);
                const iy = toolkitY + 14 + row * 19;
                return (
                  <g key={item}>
                    {renderCheckbox(ix, iy, 8.5)}
                    <text
                      x={ix + 14}
                      y={iy + 7.2}
                      fill={palette.inkPrimary}
                      fontFamily={palette.bodyFont}
                      fontSize={8.4}
                      dominantBaseline="alphabetic"
                    >
                      {item}
                    </text>
                  </g>
                );
              })}
            </g>
          ) : null}

          {/* Optional Add-on 2: Defect Tagging Legend & BSC Submission Tracker */}
          {formState.sections.bscTracker ? (
            <g>
              {renderSectionHeading(
                contentX,
                bscY,
                'DEFECT TAGGING LEGEND & BSC SUBMISSION TRACKER',
                'Submit before starting reno'
              )}

              {/* 4-Code Masking Tape Tagging Legend */}
              {DEFECT_TAG_LEGEND.map((tag, idx) => {
                const segW = contentW / 4;
                const tx = contentX + idx * segW;
                const ty = bscY + 12;
                return (
                  <g key={tag.code}>
                    <rect
                      x={tx}
                      y={ty}
                      width={16}
                      height={16}
                      fill={palette.accentSoftFill}
                      stroke={palette.ruleStrong}
                      strokeWidth={0.7}
                    />
                    <text
                      x={tx + 8}
                      y={ty + 11.5}
                      fill={palette.accent}
                      fontFamily={palette.metaFont}
                      fontSize={9}
                      fontWeight={700}
                      textAnchor="middle"
                      dominantBaseline="alphabetic"
                    >
                      {tag.code}
                    </text>
                    <text
                      x={tx + 21}
                      y={ty + 7.5}
                      fill={palette.inkPrimary}
                      fontFamily={palette.bodyFont}
                      fontSize={7.6}
                      fontWeight={700}
                      dominantBaseline="alphabetic"
                    >
                      {tag.label}
                    </text>
                    <text
                      x={tx + 21}
                      y={ty + 16}
                      fill={palette.inkMuted}
                      fontFamily={palette.bodyFont}
                      fontSize={6.8}
                      dominantBaseline="alphabetic"
                    >
                      {tag.hint}
                    </text>
                  </g>
                );
              })}

              {/* BSC Submission & Joint Inspection Log Table */}
              {(() => {
                const tblY = bscY + 40;
                const cols = [
                  { label: 'Batch', w: contentW * 0.13 },
                  { label: 'Date Submitted', w: contentW * 0.17 },
                  { label: 'BSC Ref / Officer', w: contentW * 0.24 },
                  { label: 'Joint Inspection', w: contentW * 0.17 },
                  { label: 'Rectified Date', w: contentW * 0.16 },
                  { label: 'Sign-Off', w: contentW * 0.13 },
                ];
                let colCursor = contentX;
                const colOffsets = cols.map((c) => {
                  const start = colCursor;
                  colCursor += c.w;
                  return { ...c, x: start };
                });

                const rowH = 24;
                const rows = ['1st Round', '2nd Round', '3rd Round', 'Follow-Up', 'DLP Final'];

                return (
                  <g>
                    <rect
                      x={contentX}
                      y={tblY}
                      width={contentW}
                      height={18}
                      fill={palette.accentSoftFill}
                    />
                    {colOffsets.map((col) => (
                      <text
                        key={col.label}
                        x={col.x + 5}
                        y={tblY + 12}
                        fill={palette.inkPrimary}
                        fontFamily={palette.bodyFont}
                        fontSize={7.3}
                        fontWeight={700}
                        dominantBaseline="alphabetic"
                      >
                        {col.label}
                      </text>
                    ))}
                    <line
                      x1={contentX}
                      y1={tblY + 18}
                      x2={contentX + contentW}
                      y2={tblY + 18}
                      stroke={palette.ruleStrong}
                      strokeWidth={0.7}
                    />
                    {rows.map((batchName, rIdx) => {
                      const ry = tblY + 18 + rIdx * rowH;
                      return (
                        <g key={batchName}>
                          <text
                            x={colOffsets[0].x + 5}
                            y={ry + 15}
                            fill={palette.inkSecondary}
                            fontFamily={palette.metaFont}
                            fontSize={7.3}
                            dominantBaseline="alphabetic"
                          >
                            {batchName}
                          </text>
                          <line
                            x1={contentX}
                            y1={ry + rowH}
                            x2={contentX + contentW}
                            y2={ry + rowH}
                            stroke={palette.ruleHairline}
                            strokeWidth={0.6}
                          />
                        </g>
                      );
                    })}
                    {/* Subtle vertical table separators */}
                    {colOffsets.slice(1).map((col) => (
                      <line
                        key={`v-${col.label}`}
                        x1={col.x}
                        y1={tblY}
                        x2={col.x}
                        y2={tblY + 18 + rows.length * rowH}
                        stroke={palette.ruleHairline}
                        strokeWidth={0.5}
                      />
                    ))}
                    {/* Concise DLP Reminder */}
                    <text
                      x={contentX}
                      y={tblY + 18 + rows.length * rowH + 14}
                      fill={palette.inkMuted}
                      fontFamily={palette.bodyFont}
                      fontSize={7.4}
                      dominantBaseline="alphabetic"
                    >
                      Tip: Report all HDB &amp; OCS defects within 30 days of key collection and clear BSC rectification before renovation starts.
                    </text>
                  </g>
                );
              })()}
            </g>
          ) : null}

          {/* Dynamic Balanced Key Collection Notes if vertical room remains */}
          {notesLineCount > 0 ? (
            <g>
              {renderSectionHeading(
                contentX,
                notesY,
                'KEY COLLECTION & HANDOVER NOTES',
                'Meter readings, keys & access codes'
              )}
              {Array.from({ length: notesLineCount }, (_, idx) => {
                const ly = notesY + 24 + idx * 20;
                return (
                  <line
                    key={idx}
                    x1={contentX}
                    y1={ly}
                    x2={contentX + contentW}
                    y2={ly}
                    stroke={palette.ruleHairline}
                    strokeWidth={0.65}
                  />
                );
              })}
            </g>
          ) : null}
        </g>
      )
    );
  }

  // =========================================================================
  // PAGES 2..N: ROOM-BY-ROOM HDB BTO DEFECT INSPECTION CHECKLISTS
  // =========================================================================
  roomPages.forEach((group, groupIdx) => {
    const pageIndex = currentPageIndex++;
    const pageNumber = pageIndex + 1;
    const partSuffix =
      roomPages.length > 1 ? ` (${groupIdx + 1} of ${roomPages.length})` : '';
    const sectionTitle = `Room-by-Room Defect Check${partSuffix}`;

    const colGap = 18;
    const colW = (contentW - colGap) / 2;
    const startY = innerY + 68;
    const rowStepY = paper.id === 'a4' ? 160 : 149;

    renderedPages.push(
      renderPageShell(
        pageIndex,
        pageNumber,
        sectionTitle,
        <g>
          {renderContinuationHeader(sectionTitle, metaRight)}

          {/* Compact Legend Bar */}
          <g>
            <rect
              x={contentX}
              y={innerY + 48}
              width={contentW}
              height={16}
              fill={palette.accentSoftFill}
            />
            {renderCheckbox(contentX + 6, innerY + 52, 7.5)}
            <text
              x={contentX + 17}
              y={innerY + 58.5}
              fill={palette.inkPrimary}
              fontFamily={palette.bodyFont}
              fontSize={7.3}
              fontWeight={700}
              dominantBaseline="alphabetic"
            >
              P = Pass
            </text>
            {renderCheckbox(contentX + 68, innerY + 52, 7.5)}
            <text
              x={contentX + 79}
              y={innerY + 58.5}
              fill={palette.inkPrimary}
              fontFamily={palette.bodyFont}
              fontSize={7.3}
              fontWeight={700}
              dominantBaseline="alphabetic"
            >
              D = Defect Tagged
            </text>
            <text
              x={contentX + contentW - 6}
              y={innerY + 58.5}
              fill={palette.inkMuted}
              fontFamily={palette.metaFont}
              fontSize={7.2}
              textAnchor="end"
              dominantBaseline="alphabetic"
            >
              Write masking tape Tag # on right (e.g. F1, W2)
            </text>
          </g>

          {/* 2-Column Room Inspection Cards */}
          {group.rooms.map((room, rIdx) => {
            const col = rIdx % 2;
            const row = Math.floor(rIdx / 2);
            const rx = contentX + col * (colW + colGap);
            const ry = startY + row * rowStepY;

            return (
              <g key={room.id}>
                {/* Room Header with Code & Column Mini-Labels */}
                <line
                  x1={rx}
                  y1={ry}
                  x2={rx + colW}
                  y2={ry}
                  stroke={palette.ruleStrong}
                  strokeWidth={1.1}
                />
                <text
                  x={rx}
                  y={ry + 13}
                  fill={palette.accent}
                  fontFamily={palette.metaFont}
                  fontSize={7.5}
                  fontWeight={700}
                  dominantBaseline="alphabetic"
                >
                  {room.code}
                </text>
                <text
                  x={rx + 18}
                  y={ry + 13}
                  fill={palette.inkPrimary}
                  fontFamily={palette.titleFont}
                  fontSize={9.2}
                  fontWeight={700}
                  dominantBaseline="alphabetic"
                >
                  {clampText(room.label, 28)}
                </text>
                <text
                  x={rx + colW}
                  y={ry + 13}
                  fill={palette.inkMuted}
                  fontFamily={palette.metaFont}
                  fontSize={6.5}
                  textAnchor="end"
                  dominantBaseline="alphabetic"
                >
                  TAG #
                </text>
                <line
                  x1={rx}
                  y1={ry + 17.5}
                  x2={rx + colW}
                  y2={ry + 17.5}
                  stroke={palette.ruleHairline}
                  strokeWidth={0.6}
                />

                {/* P / D Mini Header */}
                <text
                  x={rx + 2}
                  y={ry + 25}
                  fill={palette.inkMuted}
                  fontFamily={palette.metaFont}
                  fontSize={6}
                  dominantBaseline="alphabetic"
                >
                  P
                </text>
                <text
                  x={rx + 14}
                  y={ry + 25}
                  fill={palette.inkMuted}
                  fontFamily={palette.metaFont}
                  fontSize={6}
                  dominantBaseline="alphabetic"
                >
                  D
                </text>

                {/* Room Inspection Items */}
                {room.items.map((itemText, iIdx) => {
                  const iy = ry + 30 + iIdx * 20;
                  return (
                    <g key={iIdx}>
                      {renderCheckbox(rx, iy, 7.8)}
                      {renderCheckbox(rx + 11.5, iy, 7.8)}
                      <text
                        x={rx + 24}
                        y={iy + 6.8}
                        fill={palette.inkPrimary}
                        fontFamily={palette.bodyFont}
                        fontSize={7.7}
                        dominantBaseline="alphabetic"
                      >
                        {clampText(itemText, 38)}
                      </text>
                      {/* Short write-in Tag # blank */}
                      <line
                        x1={rx + colW - 26}
                        y1={iy + 8}
                        x2={rx + colW}
                        y2={iy + 8}
                        stroke={palette.ruleHairline}
                        strokeWidth={0.65}
                      />
                    </g>
                  );
                })}

                {/* Room Quick Notes Line */}
                <text
                  x={rx}
                  y={ry + 138}
                  fill={palette.inkMuted}
                  fontFamily={palette.metaFont}
                  fontSize={6.7}
                  dominantBaseline="alphabetic"
                >
                  Notes:
                </text>
                <line
                  x1={rx + 28}
                  y1={ry + 139}
                  x2={rx + colW}
                  y2={ry + 139}
                  stroke={palette.ruleHairline}
                  strokeWidth={0.6}
                  strokeDasharray="2 2"
                />
              </g>
            );
          })}
        </g>
      )
    );
  });

  // =========================================================================
  // MASTER DEFECT RECTIFICATION LOG PAGE
  // =========================================================================
  {
    const pageIndex = currentPageIndex++;
    const pageNumber = pageIndex + 1;
    const sectionTitle = 'Master Defect Rectification Log';

    const tableTopY = innerY + 72;
    const signOffTopY = contentMaxY - 56;
    const tableHeaderH = 20;
    const availableRowsH = signOffTopY - (tableTopY + tableHeaderH) - 14;
    const rowCount = formState.defectLogRows;
    const rowH = Math.floor((availableRowsH / rowCount) * 10) / 10;

    const cols = [
      { label: '#', w: contentW * 0.05 },
      { label: 'Tag ID', w: contentW * 0.085 },
      { label: 'Room / Area', w: contentW * 0.175 },
      { label: 'Defect Description & Exact Location', w: contentW * 0.42 },
      { label: 'Priority', w: contentW * 0.09 },
      { label: 'Fixed', w: contentW * 0.08 },
      { label: 'Verified', w: contentW * 0.1 },
    ];
    let colCursor = contentX;
    const colOffsets = cols.map((c) => {
      const start = colCursor;
      colCursor += c.w;
      return { ...c, x: start };
    });

    renderedPages.push(
      renderPageShell(
        pageIndex,
        pageNumber,
        sectionTitle,
        <g>
          {renderContinuationHeader(sectionTitle, `${rowCount} Defect Entries`)}

          {/* Instruction Strip */}
          <text
            x={contentX}
            y={innerY + 59}
            fill={palette.inkSecondary}
            fontFamily={palette.bodyFont}
            fontSize={8}
            dominantBaseline="alphabetic"
          >
            Log each masked tag sequentially before your BSC joint inspection. Mark Priority as H (High), M (Medium), or L (Low).
          </text>

          {/* Table Header */}
          <rect
            x={contentX}
            y={tableTopY}
            width={contentW}
            height={tableHeaderH}
            fill={palette.accentSoftFill}
          />
          {colOffsets.map((col) => (
            <text
              key={col.label}
              x={col.x + 4}
              y={tableTopY + 13}
              fill={palette.inkPrimary}
              fontFamily={palette.bodyFont}
              fontSize={7.5}
              fontWeight={700}
              dominantBaseline="alphabetic"
            >
              {col.label}
            </text>
          ))}
          <line
            x1={contentX}
            y1={tableTopY + tableHeaderH}
            x2={contentX + contentW}
            y2={tableTopY + tableHeaderH}
            stroke={palette.ruleStrong}
            strokeWidth={0.85}
          />

          {/* Table Rows */}
          {Array.from({ length: rowCount }, (_, rIdx) => {
            const ry = tableTopY + tableHeaderH + rIdx * rowH;
            const midY = ry + rowH * 0.62;
            const cbSize = 8;
            const cbY = ry + (rowH - cbSize) / 2;

            return (
              <g key={rIdx}>
                <text
                  x={colOffsets[0].x + 5}
                  y={midY}
                  fill={palette.inkMuted}
                  fontFamily={palette.metaFont}
                  fontSize={7.5}
                  dominantBaseline="alphabetic"
                >
                  {String(rIdx + 1).padStart(2, '0')}
                </text>
                {/* Priority quick guide */}
                <text
                  x={colOffsets[4].x + colOffsets[4].w / 2}
                  y={midY}
                  fill={palette.ruleHairline}
                  fontFamily={palette.metaFont}
                  fontSize={6.8}
                  textAnchor="middle"
                  dominantBaseline="alphabetic"
                >
                  H / M / L
                </text>
                {/* Fixed Checkbox */}
                {renderCheckbox(
                  colOffsets[5].x + (colOffsets[5].w - cbSize) / 2,
                  cbY,
                  cbSize
                )}
                {/* Verified Checkbox */}
                {renderCheckbox(
                  colOffsets[6].x + (colOffsets[6].w - cbSize) / 2,
                  cbY,
                  cbSize
                )}
                <line
                  x1={contentX}
                  y1={ry + rowH}
                  x2={contentX + contentW}
                  y2={ry + rowH}
                  stroke={palette.ruleHairline}
                  strokeWidth={0.55}
                />
              </g>
            );
          })}

          {/* Vertical Column Guides */}
          {colOffsets.slice(1).map((col) => (
            <line
              key={`dl-v-${col.label}`}
              x1={col.x}
              y1={tableTopY}
              x2={col.x}
              y2={tableTopY + tableHeaderH + rowCount * rowH}
              stroke={palette.ruleHairline}
              strokeWidth={0.5}
            />
          ))}

          {/* Bottom BSC Joint Inspection Sign-Off Block */}
          <rect
            x={contentX}
            y={signOffTopY}
            width={contentW}
            height={52}
            fill={palette.accentSoftFill}
          />
          <text
            x={contentX + 8}
            y={signOffTopY + 14}
            fill={palette.accent}
            fontFamily={palette.titleFont}
            fontSize={8.2}
            fontWeight={700}
            letterSpacing={0.4}
            dominantBaseline="alphabetic"
          >
            BSC RECTIFICATION CLOSING SIGN-OFF
          </text>
          <text
            x={contentX + 8}
            y={signOffTopY + 38}
            fill={palette.inkSecondary}
            fontFamily={palette.bodyFont}
            fontSize={7.8}
            dominantBaseline="alphabetic"
          >
            Homeowner Sign / Date:
          </text>
          <line
            x1={contentX + 102}
            y1={signOffTopY + 40}
            x2={contentX + contentW * 0.48}
            y2={signOffTopY + 40}
            stroke={palette.ruleStrong}
            strokeWidth={0.6}
          />
          <text
            x={contentX + contentW * 0.52}
            y={signOffTopY + 38}
            fill={palette.inkSecondary}
            fontFamily={palette.bodyFont}
            fontSize={7.8}
            dominantBaseline="alphabetic"
          >
            BSC Officer Sign / Date:
          </text>
          <line
            x1={contentX + contentW * 0.52 + 94}
            y1={signOffTopY + 40}
            x2={contentX + contentW - 8}
            y2={signOffTopY + 40}
            stroke={palette.ruleStrong}
            strokeWidth={0.6}
          />
        </g>
      )
    );
  }

  // =========================================================================
  // RENOVATION PROGRESS, HDB COMPLIANCE & HANDOVER TRACKER PAGE
  // =========================================================================
  {
    const pageIndex = currentPageIndex++;
    const pageNumber = pageIndex + 1;
    const sectionTitle = 'Renovation Milestones & Handover Tracker';

    const complianceY = innerY + 60;
    const stagesY = complianceY + 64;
    const halfW = (contentW - 18) / 2;
    const stageRowH = 92;
    const paymentY = stagesY + 16 + stageRowH * 3 + 8;
    const handoverSignY = contentMaxY - 46;

    renderedPages.push(
      renderPageShell(
        pageIndex,
        pageNumber,
        sectionTitle,
        <g>
          {renderContinuationHeader(sectionTitle, 'Pre-Reno to Final Handover')}

          {/* Pre-Reno HDB Compliance */}
          {renderSectionHeading(
            contentX,
            complianceY,
            'HDB PRE-RENOVATION COMPLIANCE',
            'Verify before hacking or delivery'
          )}
          {PRE_RENO_COMPLIANCE.map((item, idx) => {
            const col = idx % 2;
            const row = Math.floor(idx / 2);
            const ix = contentX + col * (halfW + 18);
            const iy = complianceY + 13 + row * 19;
            return (
              <g key={item}>
                {renderCheckbox(ix, iy, 8.2)}
                <text
                  x={ix + 13}
                  y={iy + 7}
                  fill={palette.inkPrimary}
                  fontFamily={palette.bodyFont}
                  fontSize={7.9}
                  dominantBaseline="alphabetic"
                >
                  {clampText(item, 44)}
                </text>
              </g>
            );
          })}

          {/* 6-Stage Renovation Sign-Off Grid */}
          {renderSectionHeading(
            contentX,
            stagesY,
            'STAGE-BY-STAGE RENOVATION MILESTONES',
            'Inspect each stage before next payment'
          )}

          {RENO_STAGES.map((stage, idx) => {
            const col = idx % 2;
            const row = Math.floor(idx / 2);
            const sx = contentX + col * (halfW + 18);
            const sy = stagesY + 14 + row * stageRowH;

            return (
              <g key={stage.number}>
                <text
                  x={sx}
                  y={sy + 10}
                  fill={palette.accent}
                  fontFamily={palette.metaFont}
                  fontSize={8}
                  fontWeight={700}
                  dominantBaseline="alphabetic"
                >
                  {`STAGE ${stage.number}`}
                </text>
                <text
                  x={sx + 46}
                  y={sy + 10}
                  fill={palette.inkPrimary}
                  fontFamily={palette.titleFont}
                  fontSize={8.8}
                  fontWeight={700}
                  dominantBaseline="alphabetic"
                >
                  {stage.title}
                </text>
                <line
                  x1={sx}
                  y1={sy + 14}
                  x2={sx + halfW}
                  y2={sy + 14}
                  stroke={palette.ruleHairline}
                  strokeWidth={0.65}
                />

                {stage.checks.map((chk, cIdx) => {
                  const cy = sy + 20 + cIdx * 17;
                  return (
                    <g key={cIdx}>
                      {renderCheckbox(sx, cy, 7.6)}
                      <text
                        x={sx + 12}
                        y={cy + 6.6}
                        fill={palette.inkSecondary}
                        fontFamily={palette.bodyFont}
                        fontSize={7.6}
                        dominantBaseline="alphabetic"
                      >
                        {clampText(chk, 42)}
                      </text>
                    </g>
                  );
                })}

                <text
                  x={sx}
                  y={sy + 79}
                  fill={palette.inkMuted}
                  fontFamily={palette.metaFont}
                  fontSize={6.8}
                  dominantBaseline="alphabetic"
                >
                  Approved Date:
                </text>
                <line
                  x1={sx + 62}
                  y1={sy + 80}
                  x2={sx + halfW * 0.55}
                  y2={sy + 80}
                  stroke={palette.ruleHairline}
                  strokeWidth={0.6}
                />
                <text
                  x={sx + halfW * 0.58}
                  y={sy + 79}
                  fill={palette.inkMuted}
                  fontFamily={palette.metaFont}
                  fontSize={6.8}
                  dominantBaseline="alphabetic"
                >
                  Initial:
                </text>
                <line
                  x1={sx + halfW * 0.58 + 34}
                  y1={sy + 80}
                  x2={sx + halfW}
                  y2={sy + 80}
                  stroke={palette.ruleHairline}
                  strokeWidth={0.6}
                />
              </g>
            );
          })}

          {/* Optional Add-on 3: Payment Tranche & Sign-Off Tracker */}
          {formState.sections.renoPayment ? (
            <g>
              {renderSectionHeading(
                contentX,
                paymentY,
                'RENOVATION PAYMENT TRANCHE & SIGN-OFF TRACKER',
                'Release funds only on milestone pass'
              )}
              {(() => {
                const tblY = paymentY + 12;
                const cols = [
                  { label: 'Payment Tranche / Milestone', w: contentW * 0.34 },
                  { label: '%', w: contentW * 0.08 },
                  { label: 'Budget ($)', w: contentW * 0.15 },
                  { label: 'Target Date', w: contentW * 0.14 },
                  { label: 'Paid Date', w: contentW * 0.14 },
                  { label: 'ID / Owner Sign', w: contentW * 0.15 },
                ];
                let colCursor = contentX;
                const colOffsets = cols.map((c) => {
                  const start = colCursor;
                  colCursor += c.w;
                  return { ...c, x: start };
                });

                const maxTableH = handoverSignY - tblY - 12;
                const rowH = Math.min(25, Math.floor((maxTableH - 18) / (PAYMENT_TRANCHES.length + 1)));

                return (
                  <g>
                    <rect
                      x={contentX}
                      y={tblY}
                      width={contentW}
                      height={18}
                      fill={palette.accentSoftFill}
                    />
                    {colOffsets.map((col) => (
                      <text
                        key={col.label}
                        x={col.x + 4}
                        y={tblY + 12}
                        fill={palette.inkPrimary}
                        fontFamily={palette.bodyFont}
                        fontSize={7.2}
                        fontWeight={700}
                        dominantBaseline="alphabetic"
                      >
                        {col.label}
                      </text>
                    ))}
                    <line
                      x1={contentX}
                      y1={tblY + 18}
                      x2={contentX + contentW}
                      y2={tblY + 18}
                      stroke={palette.ruleStrong}
                      strokeWidth={0.75}
                    />

                    {PAYMENT_TRANCHES.map((tr, tIdx) => {
                      const ry = tblY + 18 + tIdx * rowH;
                      return (
                        <g key={tr.stage}>
                          <text
                            x={colOffsets[0].x + 4}
                            y={ry + rowH * 0.65}
                            fill={palette.inkPrimary}
                            fontFamily={palette.bodyFont}
                            fontSize={7.6}
                            dominantBaseline="alphabetic"
                          >
                            {tr.stage}
                          </text>
                          <text
                            x={colOffsets[1].x + 4}
                            y={ry + rowH * 0.65}
                            fill={palette.inkMuted}
                            fontFamily={palette.metaFont}
                            fontSize={7.5}
                            dominantBaseline="alphabetic"
                          >
                            {tr.pct}
                          </text>
                          <line
                            x1={contentX}
                            y1={ry + rowH}
                            x2={contentX + contentW}
                            y2={ry + rowH}
                            stroke={palette.ruleHairline}
                            strokeWidth={0.55}
                          />
                        </g>
                      );
                    })}

                    {/* Total Row */}
                    {(() => {
                      const totalY = tblY + 18 + PAYMENT_TRANCHES.length * rowH;
                      return (
                        <g>
                          <rect
                            x={contentX}
                            y={totalY}
                            width={contentW}
                            height={rowH}
                            fill={palette.accentSoftFill}
                          />
                          <text
                            x={colOffsets[0].x + 4}
                            y={totalY + rowH * 0.66}
                            fill={palette.inkPrimary}
                            fontFamily={palette.bodyFont}
                            fontSize={7.7}
                            fontWeight={700}
                            dominantBaseline="alphabetic"
                          >
                            Total Contract + Approved VOs
                          </text>
                          <text
                            x={colOffsets[1].x + 4}
                            y={totalY + rowH * 0.66}
                            fill={palette.accent}
                            fontFamily={palette.metaFont}
                            fontSize={7.5}
                            fontWeight={700}
                            dominantBaseline="alphabetic"
                          >
                            100%
                          </text>
                          <line
                            x1={contentX}
                            y1={totalY + rowH}
                            x2={contentX + contentW}
                            y2={totalY + rowH}
                            stroke={palette.ruleStrong}
                            strokeWidth={0.75}
                          />
                        </g>
                      );
                    })()}

                    {colOffsets.slice(1).map((col) => (
                      <line
                        key={`pt-v-${col.label}`}
                        x1={col.x}
                        y1={tblY}
                        x2={col.x}
                        y2={tblY + 18 + (PAYMENT_TRANCHES.length + 1) * rowH}
                        stroke={palette.ruleHairline}
                        strokeWidth={0.5}
                      />
                    ))}
                  </g>
                );
              })()}
            </g>
          ) : (
            <g>
              {renderSectionHeading(
                contentX,
                paymentY,
                'POST-RENOVATION TOUCH-UP & WARRANTY NOTES',
                'Paint codes, laminates & appliance serials'
              )}
              {Array.from(
                { length: Math.max(4, Math.floor((handoverSignY - paymentY - 26) / 22)) },
                (_, idx) => {
                  const ly = paymentY + 26 + idx * 22;
                  return (
                    <line
                      key={idx}
                      x1={contentX}
                      y1={ly}
                      x2={contentX + contentW}
                      y2={ly}
                      stroke={palette.ruleHairline}
                      strokeWidth={0.65}
                    />
                  );
                }
              )}
            </g>
          )}

          {/* Final Handover Sign-Off Footer Bar */}
          <rect
            x={contentX}
            y={handoverSignY}
            width={contentW}
            height={42}
            fill={palette.accentSoftFill}
          />
          <text
            x={contentX + 8}
            y={handoverSignY + 13}
            fill={palette.accent}
            fontFamily={palette.titleFont}
            fontSize={7.8}
            fontWeight={700}
            letterSpacing={0.4}
            dominantBaseline="alphabetic"
          >
            FINAL RENOVATION HANDOVER SIGN-OFF
          </text>
          <text
            x={contentX + 8}
            y={handoverSignY + 32}
            fill={palette.inkSecondary}
            fontFamily={palette.bodyFont}
            fontSize={7.6}
            dominantBaseline="alphabetic"
          >
            Homeowner Sign / Date:
          </text>
          <line
            x1={contentX + 100}
            y1={handoverSignY + 34}
            x2={contentX + contentW * 0.48}
            y2={handoverSignY + 34}
            stroke={palette.ruleStrong}
            strokeWidth={0.6}
          />
          <text
            x={contentX + contentW * 0.52}
            y={handoverSignY + 32}
            fill={palette.inkSecondary}
            fontFamily={palette.bodyFont}
            fontSize={7.6}
            dominantBaseline="alphabetic"
          >
            ID / Contractor Sign / Date:
          </text>
          <line
            x1={contentX + contentW * 0.52 + 106}
            y1={handoverSignY + 34}
            x2={contentX + contentW - 8}
            y2={handoverSignY + 34}
            stroke={palette.ruleStrong}
            strokeWidth={0.6}
          />
        </g>
      )
    );
  }

  // =========================================================================
  // OPTIONAL PAGE: FLOOR PLAN SKETCH & ELECTRICAL POINT NOTES GRID
  // =========================================================================
  if (formState.sections.floorPlanGrid) {
    const pageIndex = currentPageIndex++;
    const pageNumber = pageIndex + 1;
    const sectionTitle = 'Floor Plan Sketch & Electrical Point Grid';

    const legendY = innerY + 50;
    const gridX = contentX;
    const gridY = innerY + 92;
    const gridStep = 12;
    const majorEvery = 5;
    const measurementsBlockH = 92;
    const rawGridH = contentMaxY - gridY - measurementsBlockH - 14;
    const gridRows = Math.floor(rawGridH / gridStep);
    const gridCols = Math.floor(contentW / gridStep);
    const gridW = gridCols * gridStep;
    const gridH = gridRows * gridStep;
    const gridStartX = contentX + (contentW - gridW) / 2;
    const notesStartY = gridY + gridH + 18;
    const halfW = (contentW - 18) / 2;

    const legendItems = [
      { id: 'socket', label: '13A Socket' },
      { id: 'light', label: 'Light Point' },
      { id: 'lan', label: 'Data / LAN' },
      { id: 'aircon', label: 'Aircon FCU' },
      { id: 'water', label: 'Water Point' },
      { id: 'cabinet', label: 'Carpentry' },
    ];
    const legSegW = contentW / legendItems.length;

    renderedPages.push(
      renderPageShell(
        pageIndex,
        pageNumber,
        sectionTitle,
        <g>
          {renderContinuationHeader(sectionTitle, '12 pt Architectural Grid')}

          {/* Pure Vector Electrical & Fixture Legend Strip */}
          <rect
            x={contentX}
            y={legendY}
            width={contentW}
            height={30}
            fill={palette.accentSoftFill}
          />
          {legendItems.map((sym, idx) => {
            const sx = contentX + idx * legSegW + 8;
            const cy = legendY + 15;
            return (
              <g key={sym.id}>
                {sym.id === 'socket' ? (
                  <g>
                    <circle cx={sx + 5} cy={cy} r={4.5} fill="none" stroke={palette.accent} strokeWidth={0.9} />
                    <line x1={sx + 5} y1={cy - 4.5} x2={sx + 5} y2={cy + 4.5} stroke={palette.accent} strokeWidth={0.7} />
                  </g>
                ) : sym.id === 'light' ? (
                  <g>
                    <circle cx={sx + 5} cy={cy} r={4.5} fill="none" stroke={palette.accent} strokeWidth={0.9} />
                    <line x1={sx + 2} y1={cy - 3} x2={sx + 8} y2={cy + 3} stroke={palette.accent} strokeWidth={0.75} />
                    <line x1={sx + 8} y1={cy - 3} x2={sx + 2} y2={cy + 3} stroke={palette.accent} strokeWidth={0.75} />
                  </g>
                ) : sym.id === 'lan' ? (
                  <polygon
                    points={`${sx + 5},${cy - 4.5} ${sx + 9.5},${cy + 4} ${sx + 0.5},${cy + 4}`}
                    fill="none"
                    stroke={palette.accent}
                    strokeWidth={0.9}
                  />
                ) : sym.id === 'aircon' ? (
                  <g>
                    <rect x={sx} y={cy - 3.5} width={11} height={7} fill="none" stroke={palette.accent} strokeWidth={0.9} />
                    <line x1={sx + 2} y1={cy} x2={sx + 9} y2={cy} stroke={palette.accent} strokeWidth={0.7} />
                  </g>
                ) : sym.id === 'water' ? (
                  <path
                    d={`M ${sx + 5} ${cy - 4.5} Q ${sx + 9} ${cy + 1} ${sx + 5} ${cy + 4.5} Q ${sx + 1} ${cy + 1} ${sx + 5} ${cy - 4.5} Z`}
                    fill="none"
                    stroke={palette.accent}
                    strokeWidth={0.9}
                  />
                ) : (
                  <g>
                    <rect x={sx} y={cy - 4} width={10} height={8} fill="none" stroke={palette.accent} strokeWidth={0.9} />
                    <line x1={sx} y1={cy - 4} x2={sx + 10} y2={cy + 4} stroke={palette.accent} strokeWidth={0.65} />
                  </g>
                )}
                <text
                  x={sx + 15}
                  y={cy + 2.8}
                  fill={palette.inkPrimary}
                  fontFamily={palette.bodyFont}
                  fontSize={7.3}
                  fontWeight={700}
                  dominantBaseline="alphabetic"
                >
                  {sym.label}
                </text>
              </g>
            );
          })}

          {/* Architectural Vector Technical Grid */}
          <g>
            {Array.from({ length: gridCols + 1 }, (_, c) => {
              const xPos = gridStartX + c * gridStep;
              const isMajor = c % majorEvery === 0;
              return (
                <line
                  key={`gx-${c}`}
                  x1={xPos}
                  y1={gridY}
                  x2={xPos}
                  y2={gridY + gridH}
                  stroke={isMajor ? palette.gridMajor : palette.gridMinor}
                  strokeWidth={isMajor ? 0.65 : 0.35}
                />
              );
            })}
            {Array.from({ length: gridRows + 1 }, (_, r) => {
              const yPos = gridY + r * gridStep;
              const isMajor = r % majorEvery === 0;
              return (
                <line
                  key={`gy-${r}`}
                  x1={gridStartX}
                  y1={yPos}
                  x2={gridStartX + gridW}
                  y2={yPos}
                  stroke={isMajor ? palette.gridMajor : palette.gridMinor}
                  strokeWidth={isMajor ? 0.65 : 0.35}
                />
              );
            })}
            {/* Clean Grid Boundary */}
            <rect
              x={gridStartX}
              y={gridY}
              width={gridW}
              height={gridH}
              fill="none"
              stroke={palette.ruleStrong}
              strokeWidth={0.9}
            />
            {/* Corner Scale Stamp */}
            <rect
              x={gridStartX + gridW - 148}
              y={gridY + gridH - 18}
              width={148}
              height={18}
              fill={palette.pageFill}
              stroke={palette.ruleHairline}
              strokeWidth={0.6}
            />
            <text
              x={gridStartX + gridW - 74}
              y={gridY + gridH - 6.5}
              fill={palette.inkMuted}
              fontFamily={palette.metaFont}
              fontSize={6.8}
              textAnchor="middle"
              dominantBaseline="alphabetic"
            >
              Scale: 1 Major Sq = _____ m
            </text>
          </g>

          {/* Key Measurements & Carpentry Clearances */}
          {renderSectionHeading(
            gridX,
            notesStartY,
            'KEY ROOM MEASUREMENTS & CARPENTRY CLEARANCES',
            'Record in mm or cm'
          )}
          {KEY_MEASUREMENTS_PROMPTS.map((prompt, idx) => {
            const col = idx % 2;
            const row = Math.floor(idx / 2);
            const mx = contentX + col * (halfW + 18);
            const my = notesStartY + 22 + row * 22;
            return (
              <g key={prompt}>
                <text
                  x={mx}
                  y={my}
                  fill={palette.inkPrimary}
                  fontFamily={palette.bodyFont}
                  fontSize={7.8}
                  fontWeight={700}
                  dominantBaseline="alphabetic"
                >
                  {prompt}
                </text>
                <line
                  x1={mx + 106}
                  y1={my + 1.5}
                  x2={mx + halfW}
                  y2={my + 1.5}
                  stroke={palette.ruleHairline}
                  strokeWidth={0.7}
                />
              </g>
            );
          })}
        </g>
      )
    );
  }

  return <>{renderedPages}</>;
}
