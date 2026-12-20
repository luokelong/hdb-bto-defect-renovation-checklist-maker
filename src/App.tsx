import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Download, Loader2, Lock } from 'lucide-react';
import { WorkspaceLayout } from './components/WorkspaceLayout';
import { BtoChecklistCanvas, getPackPageCount } from './components/BtoChecklistCanvas';
import {
  ALL_ROOMS,
  DEFAULT_FORM_STATE,
  FLAT_PRESETS,
  THEME_OPTIONS,
  TOOL_SLUG,
  TOOL_SUBTITLE,
  TOOL_TITLE,
  type AddonSections,
  type BtoFlatType,
  type BtoFormState,
  type DefectLogRowCount,
  type OcsSelections,
  type RoomId,
  buildRoomMapForPreset,
} from './data/btoChecklist';
import type { HostContext, HostTier, PaperSize, ThemeId, ToastNotice } from './types/print';
import {
  DEFAULT_HOST_CONTEXT,
  EXPORT_FALLBACK_TIMEOUT_MS,
  PAPER_CONFIGS,
  createExportRequestId,
  exportSvgStream,
  formatBytes,
  hasReceivedHostInit,
  isStandaloneWindow,
  subscribeExportComplete,
  subscribeHostInit,
} from './utils/printBridge';
import { buildStorageKey, usePersistedFormState } from './utils/formStorage';

const FORM_STORAGE_KEY = buildStorageKey(TOOL_SLUG, 1);

const VALID_THEME_IDS = new Set<ThemeId>(THEME_OPTIONS.map((option) => option.id));
const VALID_FLAT_TYPES = new Set<BtoFlatType>(FLAT_PRESETS.map((preset) => preset.id));
const VALID_ROW_COUNTS = new Set<DefectLogRowCount>([10, 15, 20]);

function sanitizeFormState(
  raw: Record<string, unknown>,
  defaults: BtoFormState
): BtoFormState {
  const title =
    typeof raw.title === 'string' ? raw.title.slice(0, 80) : defaults.title;
  const projectName =
    typeof raw.projectName === 'string'
      ? raw.projectName.slice(0, 60)
      : defaults.projectName;
  const unitNumber =
    typeof raw.unitNumber === 'string'
      ? raw.unitNumber.slice(0, 30)
      : defaults.unitNumber;
  const keyCollectionDate =
    typeof raw.keyCollectionDate === 'string'
      ? raw.keyCollectionDate.slice(0, 24)
      : defaults.keyCollectionDate;
  const contactRef =
    typeof raw.contactRef === 'string'
      ? raw.contactRef.slice(0, 60)
      : defaults.contactRef;

  const flatType: BtoFlatType =
    typeof raw.flatType === 'string' && VALID_FLAT_TYPES.has(raw.flatType as BtoFlatType)
      ? (raw.flatType as BtoFlatType)
      : defaults.flatType;

  const rawRooms =
    raw.enabledRooms && typeof raw.enabledRooms === 'object' && !Array.isArray(raw.enabledRooms)
      ? (raw.enabledRooms as Record<string, unknown>)
      : null;

  const enabledRooms = ALL_ROOMS.reduce(
    (acc, room) => {
      acc[room.id] =
        rawRooms && typeof rawRooms[room.id] === 'boolean'
          ? (rawRooms[room.id] as boolean)
          : defaults.enabledRooms[room.id];
      return acc;
    },
    {} as Record<RoomId, boolean>
  );

  const rawOcs =
    raw.ocs && typeof raw.ocs === 'object' && !Array.isArray(raw.ocs)
      ? (raw.ocs as Record<string, unknown>)
      : null;
  const ocs: OcsSelections = {
    flooring:
      rawOcs && typeof rawOcs.flooring === 'boolean'
        ? rawOcs.flooring
        : defaults.ocs.flooring,
    doors:
      rawOcs && typeof rawOcs.doors === 'boolean'
        ? rawOcs.doors
        : defaults.ocs.doors,
    sanitary:
      rawOcs && typeof rawOcs.sanitary === 'boolean'
        ? rawOcs.sanitary
        : defaults.ocs.sanitary,
  };

  const rawSections =
    raw.sections && typeof raw.sections === 'object' && !Array.isArray(raw.sections)
      ? (raw.sections as Record<string, unknown>)
      : null;
  const sections: AddonSections = {
    toolkit:
      rawSections && typeof rawSections.toolkit === 'boolean'
        ? rawSections.toolkit
        : defaults.sections.toolkit,
    bscTracker:
      rawSections && typeof rawSections.bscTracker === 'boolean'
        ? rawSections.bscTracker
        : defaults.sections.bscTracker,
    renoPayment:
      rawSections && typeof rawSections.renoPayment === 'boolean'
        ? rawSections.renoPayment
        : defaults.sections.renoPayment,
    floorPlanGrid:
      rawSections && typeof rawSections.floorPlanGrid === 'boolean'
        ? rawSections.floorPlanGrid
        : defaults.sections.floorPlanGrid,
  };

  const defectLogRows: DefectLogRowCount =
    typeof raw.defectLogRows === 'number' &&
    VALID_ROW_COUNTS.has(raw.defectLogRows as DefectLogRowCount)
      ? (raw.defectLogRows as DefectLogRowCount)
      : defaults.defectLogRows;

  const paperSize: PaperSize =
    raw.paperSize === 'letter' || raw.paperSize === 'a4'
      ? raw.paperSize
      : defaults.paperSize;

  const themeId: ThemeId =
    typeof raw.themeId === 'string' && VALID_THEME_IDS.has(raw.themeId as ThemeId)
      ? (raw.themeId as ThemeId)
      : defaults.themeId;

  return {
    title,
    projectName,
    unitNumber,
    keyCollectionDate,
    contactRef,
    flatType,
    enabledRooms,
    ocs,
    sections,
    defectLogRows,
    paperSize,
    themeId,
  };
}

function toSafeFilename(rawTitle: string): string {
  const slug = rawTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 56);
  return `${slug || TOOL_SLUG}.pdf`;
}

export default function App() {
  const [formState, setFormState] = usePersistedFormState(
    FORM_STORAGE_KEY,
    DEFAULT_FORM_STATE,
    sanitizeFormState
  );
  const {
    title,
    projectName,
    unitNumber,
    keyCollectionDate,
    contactRef,
    flatType,
    enabledRooms,
    ocs,
    sections,
    defectLogRows,
    paperSize,
    themeId,
  } = formState;

  const pageCount = useMemo(() => getPackPageCount(formState), [formState]);
  const activeRoomCount = useMemo(
    () => ALL_ROOMS.filter((room) => enabledRooms[room.id]).length,
    [enabledRooms]
  );

  const updateFormField = useCallback(
    <K extends keyof BtoFormState>(field: K, value: BtoFormState[K]) => {
      setFormState((prev) =>
        prev[field] === value ? prev : { ...prev, [field]: value }
      );
    },
    [setFormState]
  );

  const handleSelectFlatPreset = useCallback(
    (nextFlatType: BtoFlatType) => {
      setFormState((prev) => ({
        ...prev,
        flatType: nextFlatType,
        enabledRooms: buildRoomMapForPreset(nextFlatType),
      }));
    },
    [setFormState]
  );

  const handleToggleRoom = useCallback(
    (roomId: RoomId) => {
      setFormState((prev) => {
        const currentlyActiveCount = ALL_ROOMS.filter(
          (room) => prev.enabledRooms[room.id]
        ).length;
        if (prev.enabledRooms[roomId] && currentlyActiveCount <= 1) {
          return prev;
        }
        return {
          ...prev,
          enabledRooms: {
            ...prev.enabledRooms,
            [roomId]: !prev.enabledRooms[roomId],
          },
        };
      });
    },
    [setFormState]
  );

  const handleToggleOcs = useCallback(
    (key: keyof OcsSelections) => {
      setFormState((prev) => ({
        ...prev,
        ocs: {
          ...prev.ocs,
          [key]: !prev.ocs[key],
        },
      }));
    },
    [setFormState]
  );

  const handleToggleSection = useCallback(
    (key: keyof AddonSections) => {
      setFormState((prev) => ({
        ...prev,
        sections: {
          ...prev.sections,
          [key]: !prev.sections[key],
        },
      }));
    },
    [setFormState]
  );

  const [hostContext, setHostContext] = useState<HostContext>(DEFAULT_HOST_CONTEXT);
  const showDevTierToggle = useMemo(
    () => import.meta.env.DEV && isStandaloneWindow(),
    []
  );
  const [devTierOverride, setDevTierOverride] = useState<HostTier | null>(null);
  const [toast, setToast] = useState<ToastNotice | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const svgRefs = useRef<(SVGSVGElement | null)[]>([]);
  const toastTimerRef = useRef<number | null>(null);
  const isExportingRef = useRef(false);
  const activeExportRef = useRef<{
    requestId: string;
    filename: string;
    pageCount: number;
    paperLabel: string;
  } | null>(null);
  const exportTimerRef = useRef<number | null>(null);
  const exportRafRef = useRef<number | null>(null);
  const afterPrintCleanupRef = useRef<(() => void) | null>(null);

  const clearExportPending = useCallback(() => {
    if (exportTimerRef.current !== null) {
      window.clearTimeout(exportTimerRef.current);
      exportTimerRef.current = null;
    }
    if (exportRafRef.current !== null) {
      window.cancelAnimationFrame(exportRafRef.current);
      exportRafRef.current = null;
    }
    if (afterPrintCleanupRef.current) {
      afterPrintCleanupRef.current();
      afterPrintCleanupRef.current = null;
    }
  }, []);

  useEffect(() => {
    return subscribeHostInit((incoming) => {
      setHostContext(incoming);
    });
  }, []);

  // Keep ref array trimmed cleanly whenever dynamic pageCount changes
  useEffect(() => {
    svgRefs.current.length = pageCount;
  }, [pageCount]);

  useEffect(() => {
    return () => {
      clearExportPending();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, [clearExportPending]);

  const showToast = useCallback((notice: Omit<ToastNotice, 'id'>) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), ...notice });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 5500);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  const finishExport = useCallback(
    (notice?: Omit<ToastNotice, 'id'>) => {
      clearExportPending();
      activeExportRef.current = null;
      isExportingRef.current = false;
      setIsExporting(false);
      if (notice) {
        showToast(notice);
      }
    },
    [clearExportPending, showToast]
  );

  useEffect(() => {
    return subscribeExportComplete((event) => {
      if (!isExportingRef.current) {
        return;
      }
      const active = activeExportRef.current;
      if (event.requestId && active?.requestId && event.requestId !== active.requestId) {
        return;
      }

      if (event.status === 'error') {
        finishExport({
          tone: 'error',
          title: 'PDF export failed',
          detail:
            event.message ?? 'Unable to generate your vector PDF. Please try again.',
        });
        return;
      }

      if (event.status === 'cancelled') {
        finishExport(
          event.message
            ? {
                tone: 'info',
                title: 'Export cancelled',
                detail: event.message,
              }
            : undefined
        );
        return;
      }

      const pageWord = active?.pageCount === 1 ? 'page' : 'pages';
      finishExport({
        tone: 'success',
        title: 'Vector PDF downloaded',
        detail:
          event.message ??
          (active
            ? `${active.filename} · ${active.pageCount} ${pageWord} · ${active.paperLabel}`
            : 'Your vector PDF is ready.'),
      });
    });
  }, [finishExport]);

  const handleRegisterSvg = useCallback((pageIndex: number, el: SVGSVGElement | null) => {
    svgRefs.current[pageIndex] = el;
  }, []);

  const handleReset = useCallback(() => {
    setFormState(DEFAULT_FORM_STATE);
    showToast({
      tone: 'info',
      title: 'Checklist reset',
      detail: 'Restored default 4-Room BTO preset, OCS fittings, add-ons, and Ink Saver theme.',
    });
  }, [setFormState, showToast]);

  const paper = PAPER_CONFIGS[paperSize];
  const activeTheme =
    THEME_OPTIONS.find((option) => option.id === themeId) ?? THEME_OPTIONS[0];
  const effectiveTier: HostTier =
    showDevTierToggle && devTierOverride !== null ? devTierOverride : hostContext.tier;
  const showProLock = activeTheme.isPro && effectiveTier === 'free';

  const handleExport = () => {
    if (isExportingRef.current) {
      return;
    }

    const requestId = createExportRequestId();
    const filename = toSafeFilename(title);
    const activePaper = paper;
    const isProTheme = activeTheme.isPro;

    isExportingRef.current = true;
    setIsExporting(true);
    activeExportRef.current = {
      requestId,
      filename,
      pageCount,
      paperLabel: activePaper.shortLabel,
    };

    exportRafRef.current = window.requestAnimationFrame(() => {
      exportRafRef.current = window.requestAnimationFrame(() => {
        exportRafRef.current = null;
        if (!isExportingRef.current || activeExportRef.current?.requestId !== requestId) {
          return;
        }

        let result;
        try {
          const activeRefs = svgRefs.current.slice(0, pageCount);
          result = exportSvgStream(activeRefs, {
            pageSize: activePaper.id,
            widthPt: activePaper.widthPt,
            heightPt: activePaper.heightPt,
            filename,
            isProTheme,
            requestId,
          });
        } catch {
          finishExport({
            tone: 'error',
            title: 'PDF export failed',
            detail: 'Unable to serialize vector sheets for export. Please try again.',
          });
          return;
        }

        if (!isExportingRef.current || activeExportRef.current?.requestId !== requestId) {
          return;
        }

        if (result.pageCount === 0) {
          finishExport({
            tone: 'error',
            title: 'No printable vector sheets found',
            detail: 'Unable to serialize SVG stream from the preview stage.',
          });
          return;
        }

        const sizeLabel = formatBytes(result.totalBytes);
        const proFlag = isProTheme ? 'Pro theme' : 'Free theme';
        const pageWord = result.pageCount === 1 ? 'page' : 'pages';

        const shouldUseDevPdfDownload =
          import.meta.env.DEV &&
          (result.mode === 'standalone' ||
            (result.mode === 'iframe' && !hasReceivedHostInit()));

        if (import.meta.env.DEV && shouldUseDevPdfDownload) {
          void (async () => {
            try {
              const { exportDevVectorPdf } = await import('./utils/devPdfExport');
              const pdfResult = await exportDevVectorPdf(result.payload);
              if (!isExportingRef.current || activeExportRef.current?.requestId !== requestId) {
                return;
              }
              finishExport({
                tone: 'success',
                title: 'Vector PDF downloaded',
                detail: `${pdfResult.filename} · ${pdfResult.pageCount} ${pageWord} · ${activePaper.shortLabel} · ${formatBytes(pdfResult.pdfBytes)}`,
              });
            } catch {
              if (!isExportingRef.current || activeExportRef.current?.requestId !== requestId) {
                return;
              }
              finishExport({
                tone: 'error',
                title: 'PDF export failed',
                detail: 'Unable to compile your vector PDF in dev mode. Please try again.',
              });
            }
          })();
          return;
        }

        if (result.mode === 'standalone') {
          const completeStandalone = () => {
            finishExport({
              tone: 'success',
              title: 'Vector SVG stream generated',
              detail: `${result.pageCount} ${pageWord} · ${activePaper.shortLabel} · ${proFlag} · ${sizeLabel}`,
            });
          };

          const handleAfterPrint = () => {
            completeStandalone();
          };
          window.addEventListener('afterprint', handleAfterPrint, { once: true });
          afterPrintCleanupRef.current = () => {
            window.removeEventListener('afterprint', handleAfterPrint);
          };

          if (typeof window.print === 'function') {
            window.print();
          }

          exportTimerRef.current = window.setTimeout(() => {
            completeStandalone();
          }, 500);
          return;
        }

        const bridgeTitle =
          result.mode === 'iframe'
            ? 'Sent to PrintReady host'
            : result.mode === 'android'
              ? 'Sent to Android print bridge'
              : 'Sent to iOS print bridge';

        exportTimerRef.current = window.setTimeout(() => {
          finishExport({
            tone: 'info',
            title: bridgeTitle,
            detail: `${result.pageCount} ${pageWord} · ${activePaper.shortLabel} · ${sizeLabel}`,
          });
        }, EXPORT_FALLBACK_TIMEOUT_MS);
      });
    });
  };

  const headerActions = (
    <>
      <span className="text-xs font-medium text-slate-500 sm:hidden">Paper Size</span>

      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        {showDevTierToggle ? (
          <div
            role="group"
            aria-label="Simulate host tier"
            className="inline-flex items-center gap-0.5 p-1 bg-slate-200/70 sm:bg-slate-100 border border-slate-200/90 sm:border-slate-200/80 rounded-xl shrink-0"
          >
            {(['free', 'pro'] as const).map((tierValue) => {
              const active = effectiveTier === tierValue;
              return (
                <button
                  key={tierValue}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setDevTierOverride(tierValue)}
                  className={`min-h-[28px] sm:min-h-[30px] px-2.5 py-1 rounded-lg text-xs font-medium capitalize transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                    active
                      ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tierValue}
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Paper Size Selector */}
        <div
          role="group"
          aria-label="Paper size"
          className="inline-flex items-center gap-0.5 p-1 bg-slate-200/70 sm:bg-slate-100 border border-slate-200/90 sm:border-slate-200/80 rounded-xl shrink-0"
        >
          {(['letter', 'a4'] as PaperSize[]).map((sizeKey) => {
            const cfg = PAPER_CONFIGS[sizeKey];
            const isSelected = paperSize === sizeKey;
            return (
              <button
                key={sizeKey}
                type="button"
                aria-pressed={isSelected}
                onClick={() => updateFormField('paperSize', sizeKey)}
                className={`min-h-[28px] sm:min-h-[30px] px-2.5 sm:px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                  isSelected
                    ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cfg.shortLabel}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );

  const primaryAction = (
    <button
      type="button"
      onClick={handleExport}
      disabled={isExporting}
      aria-busy={isExporting}
      className="w-full lg:w-auto lg:min-w-[204px] min-h-[42px] lg:min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 active:bg-slate-950 disabled:bg-slate-900/75 disabled:text-white/90 disabled:hover:bg-slate-900/75 disabled:cursor-not-allowed shadow-xs transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap touch-manipulation cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
    >
      {isExporting ? (
        <Loader2 className="w-4 h-4 text-slate-200 shrink-0 animate-spin" aria-hidden="true" />
      ) : showProLock ? (
        <Lock className="w-4 h-4 text-slate-300 shrink-0" aria-hidden="true" />
      ) : (
        <Download className="w-4 h-4 text-slate-200 shrink-0" aria-hidden="true" />
      )}
      <span className="truncate">
        {isExporting ? 'Generating PDF...' : 'Download Vector PDF'}
      </span>
    </button>
  );

  const controls = (
    <>
      {/* 1. Flat & Project Details */}
      <section aria-labelledby="section-flat-details" className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 id="section-flat-details" className="text-xs font-semibold text-slate-900">
            1. Flat &amp; Project Details
          </h2>
          <button
            type="button"
            onClick={handleReset}
            className="text-xs font-medium text-slate-400 hover:text-slate-900 transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 rounded px-1 py-0.5"
          >
            Reset
          </button>
        </div>

        {/* BTO Flat Type Preset */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-700">BTO Flat Type Preset</span>
            <span className="text-[11px] text-slate-500 font-tabular">
              {pageCount} {pageCount === 1 ? 'page' : 'pages'}
            </span>
          </div>
          <div
            role="group"
            aria-label="BTO flat type preset"
            className="grid grid-cols-5 gap-1 p-1 bg-slate-100 border border-slate-200/80 rounded-xl"
          >
            {FLAT_PRESETS.map((preset) => {
              const isSelected = flatType === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleSelectFlatPreset(preset.id)}
                  className={`min-h-[32px] px-1.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                    isSelected
                      ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {preset.shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="sheet-title" className="text-xs font-medium text-slate-700">
              Binder Title
            </label>
            <span className="text-[11px] text-slate-400 font-mono font-tabular">
              {title.length}/80
            </span>
          </div>
          <input
            id="sheet-title"
            type="text"
            value={title}
            maxLength={80}
            onChange={(e) => updateFormField('title', e.target.value)}
            placeholder="HDB BTO Defect Check & Renovation Binder"
            className="w-full min-h-[40px] px-3 py-2 text-base lg:text-sm text-slate-900 bg-slate-50/70 border border-slate-300 rounded-xl placeholder:text-slate-400 hover:border-slate-400 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 focus:outline-none transition-colors"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="project-name" className="text-xs font-medium text-slate-700">
                BTO Project / Estate
              </label>
              <span className="text-[11px] text-slate-400 font-mono font-tabular">
                {projectName.length}/60
              </span>
            </div>
            <input
              id="project-name"
              type="text"
              value={projectName}
              maxLength={60}
              onChange={(e) => updateFormField('projectName', e.target.value)}
              placeholder="e.g. Tampines GreenGlen"
              className="w-full min-h-[40px] px-3 py-2 text-base lg:text-sm text-slate-900 bg-slate-50/70 border border-slate-300 rounded-xl placeholder:text-slate-400 hover:border-slate-400 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 focus:outline-none transition-colors"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="unit-number" className="text-xs font-medium text-slate-700">
                Block &amp; Unit
              </label>
              <span className="text-[11px] text-slate-400 font-mono font-tabular">
                {unitNumber.length}/30
              </span>
            </div>
            <input
              id="unit-number"
              type="text"
              value={unitNumber}
              maxLength={30}
              onChange={(e) => updateFormField('unitNumber', e.target.value)}
              placeholder="Blk 612A #08-142"
              className="w-full min-h-[40px] px-3 py-2 text-base lg:text-sm text-slate-900 bg-slate-50/70 border border-slate-300 rounded-xl placeholder:text-slate-400 hover:border-slate-400 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 focus:outline-none transition-colors"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="key-date" className="text-xs font-medium text-slate-700">
                Key Collection Date
              </label>
              <span className="text-[11px] text-slate-400 font-mono font-tabular">
                {keyCollectionDate.length}/24
              </span>
            </div>
            <input
              id="key-date"
              type="text"
              value={keyCollectionDate}
              maxLength={24}
              onChange={(e) => updateFormField('keyCollectionDate', e.target.value)}
              placeholder="May 15, 2026"
              className="w-full min-h-[40px] px-3 py-2 text-base lg:text-sm text-slate-900 bg-slate-50/70 border border-slate-300 rounded-xl placeholder:text-slate-400 hover:border-slate-400 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 focus:outline-none transition-colors"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="contact-ref" className="text-xs font-medium text-slate-700">
                BSC / ID Contact
              </label>
              <span className="text-[11px] text-slate-400 font-mono font-tabular">
                {contactRef.length}/60
              </span>
            </div>
            <input
              id="contact-ref"
              type="text"
              value={contactRef}
              maxLength={60}
              onChange={(e) => updateFormField('contactRef', e.target.value)}
              placeholder="BSC Office / ID Studio"
              className="w-full min-h-[40px] px-3 py-2 text-base lg:text-sm text-slate-900 bg-slate-50/70 border border-slate-300 rounded-xl placeholder:text-slate-400 hover:border-slate-400 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 focus:outline-none transition-colors"
            />
          </div>
        </div>
      </section>

      <div className="border-t border-slate-100" />

      {/* 2. Rooms & OCS Fittings */}
      <section aria-labelledby="section-rooms-ocs" className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 id="section-rooms-ocs" className="text-xs font-semibold text-slate-900">
            2. Rooms &amp; OCS Fittings
          </h2>
          <span className="text-[11px] text-slate-500 font-tabular whitespace-nowrap">
            {activeRoomCount} of {ALL_ROOMS.length} rooms
          </span>
        </div>

        {/* OCS Fittings Toggles */}
        <div className="space-y-1.5">
          <span className="text-xs font-medium text-slate-700 block">
            Optional Component Scheme (OCS)
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { key: 'flooring', label: 'OCS Flooring' },
                { key: 'doors', label: 'OCS Doors' },
                { key: 'sanitary', label: 'OCS Sanitary' },
              ] as const
            ).map((item) => {
              const checked = ocs[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={checked}
                  onClick={() => handleToggleOcs(item.key)}
                  className={`min-h-[36px] px-2 py-1.5 rounded-xl border text-xs font-medium transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                    checked
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                  }`}
                >
                  {checked ? <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> : null}
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-500 leading-snug">
            Adapts room checks between OCS finishes and bare BTO cement screed or rough-in points.
          </p>
        </div>

        {/* Toggleable Room Grid */}
        <div className="space-y-1.5">
          <span className="text-xs font-medium text-slate-700 block">
            Included Inspection Areas
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {ALL_ROOMS.map((room) => {
              const checked = enabledRooms[room.id];
              return (
                <button
                  key={room.id}
                  type="button"
                  aria-pressed={checked}
                  onClick={() => handleToggleRoom(room.id)}
                  className={`min-h-[34px] px-2.5 py-1.5 rounded-xl border text-left text-xs transition-colors flex items-center gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                    checked
                      ? 'border-slate-900 bg-slate-50/90 text-slate-900 font-medium'
                      : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:text-slate-700'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`w-3.5 h-3.5 rounded-xs border flex items-center justify-center shrink-0 transition-colors ${
                      checked
                        ? 'bg-slate-900 border-slate-900 text-white'
                        : 'bg-white border-slate-300'
                    }`}
                  >
                    {checked ? <Check className="w-2.5 h-2.5" strokeWidth={3} /> : null}
                  </span>
                  <span className="truncate">{room.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <div className="border-t border-slate-100" />

      {/* 3. Pack Sections & Log */}
      <section aria-labelledby="section-addons" className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 id="section-addons" className="text-xs font-semibold text-slate-900">
            3. Pack Sections &amp; Defect Log
          </h2>
          <span className="text-[11px] text-slate-500 whitespace-nowrap">
            Toggle add-ons
          </span>
        </div>

        <div className="space-y-2">
          {(
            [
              {
                key: 'toolkit',
                label: 'Key Collection Toolkit Checklist',
                detail: 'Tapping rod, spirit level, masking tape & essentials',
              },
              {
                key: 'bscTracker',
                label: 'Defect Tagging Legend & BSC Tracker',
                detail: '4-code tape legend plus BSC joint inspection log',
              },
              {
                key: 'renoPayment',
                label: 'Renovation Payment Tranche Tracker',
                detail: 'Milestone-linked payment schedule & handover sign-off',
              },
              {
                key: 'floorPlanGrid',
                label: 'Floor Plan & Electrical Point Grid',
                detail: 'Dedicated architectural sketch sheet & symbol legend',
              },
            ] as const
          ).map((addon) => {
            const checked = sections[addon.key];
            return (
              <button
                key={addon.key}
                type="button"
                role="checkbox"
                aria-checked={checked}
                onClick={() => handleToggleSection(addon.key)}
                className={`w-full p-2.5 rounded-xl border text-left transition-colors flex items-start gap-2.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                  checked
                    ? 'border-slate-900 bg-slate-50/90'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`mt-0.5 w-4 h-4 rounded-xs border flex items-center justify-center shrink-0 transition-colors ${
                    checked
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-white border-slate-300'
                  }`}
                >
                  {checked ? <Check className="w-3 h-3" strokeWidth={3} /> : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-slate-900 leading-snug">
                    {addon.label}
                  </span>
                  <span className="block text-[11px] text-slate-500 leading-snug mt-0.5">
                    {addon.detail}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {/* Defect Log Row Density */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-700">
              Master Defect Log Rows
            </span>
            <span className="text-[11px] text-slate-500 font-tabular">
              {defectLogRows} entries
            </span>
          </div>
          <div
            role="group"
            aria-label="Master defect log row count"
            className="grid grid-cols-3 gap-1 p-1 bg-slate-100 border border-slate-200/80 rounded-xl"
          >
            {([10, 15, 20] as DefectLogRowCount[]).map((count) => {
              const isSelected = defectLogRows === count;
              return (
                <button
                  key={count}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => updateFormField('defectLogRows', count)}
                  className={`min-h-[30px] px-2 py-1 rounded-lg text-xs font-medium font-tabular whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                    isSelected
                      ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {count} rows
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <div className="border-t border-slate-100" />

      {/* 4. Print Themes */}
      <section aria-labelledby="section-theme" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="section-theme" className="text-xs font-semibold text-slate-900">
            4. Print Themes
          </h2>
          <span className="text-[11px] text-slate-500 whitespace-nowrap">
            Live preview
          </span>
        </div>

        <div role="radiogroup" aria-label="Print theme" className="space-y-2.5">
          {THEME_OPTIONS.map((option) => {
            const isSelected = themeId === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => updateFormField('themeId', option.id)}
                className={`w-full p-3 rounded-xl border-2 text-left transition-colors flex items-center gap-3 cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                  isSelected
                    ? 'border-slate-900 bg-slate-50/90 shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                }`}
              >
                {/* Left Swatch Preview Tile */}
                <div
                  className="w-10 h-10 rounded-lg border border-slate-200 bg-white flex items-center justify-center shrink-0"
                  aria-hidden="true"
                >
                  <div className="flex items-center gap-1">
                    {option.swatchClasses.map((bgClass, idx) => (
                      <span
                        key={idx}
                        className={`w-2 h-5 rounded-xs border border-slate-900/10 block ${bgClass}`}
                      />
                    ))}
                  </div>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-slate-900 whitespace-nowrap">
                      {option.name}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span
                      className={`text-[11px] font-medium whitespace-nowrap ${
                        option.isPro ? 'text-slate-700' : 'text-slate-500'
                      }`}
                    >
                      {option.isPro ? 'Pro' : 'Free'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500 leading-snug">
                    {option.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </>
  );

  const proNotice = showProLock ? (
    <div className="bg-amber-50/90 border-b border-amber-200/90 px-4 sm:px-6 py-2 flex items-center gap-2 text-xs text-amber-950">
      <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
      <p className="leading-snug min-w-0">
        <span className="font-semibold">Pro Theme</span>
        <span aria-hidden="true" className="mx-1.5 text-amber-400">
          ·
        </span>
        <span>Free to preview, Pro required to download.</span>
      </p>
    </div>
  ) : undefined;

  const printGuide = (
    <section
      aria-labelledby="print-guide-heading"
      className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 text-xs text-slate-600"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-100">
        <h2 id="print-guide-heading" className="text-sm font-semibold text-slate-900">
          Print &amp; Site Inspection Guide
        </h2>
        <span className="text-[11px] text-slate-500 font-tabular">
          Recommended · A4 or US Letter · 80–120 gsm clipboard paper
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 leading-relaxed">
        <div>
          <strong className="text-slate-900 font-semibold block mb-0.5">
            1. Print at 100% / Actual Size
          </strong>
          Select &ldquo;Actual Size&rdquo; in your PDF viewer and switch the top selector to{' '}
          <strong className="font-medium text-slate-800">A4</strong> for Singapore printers so
          checkboxes and the architectural grid stay true to scale.
        </div>
        <div>
          <strong className="text-slate-900 font-semibold block mb-0.5">
            2. Clip &amp; Bring on Key Collection Day
          </strong>
          Print single-sided on 100 gsm paper for a sturdy clipboard pack—making it effortless to
          jot masking tape Tag IDs and collect BSC or ID signatures on site.
        </div>
        <div>
          <strong className="text-slate-900 font-semibold block mb-0.5">
            3. Keep Extra Defect Log Copies
          </strong>
          Print an extra copy of the Master Defect Rectification Log for your Building Service
          Centre (BSC) joint walk-through and file the signed sheets for your 1-year DLP record.
        </div>
      </div>
    </section>
  );

  return (
    <WorkspaceLayout
      toolTitle={TOOL_TITLE}
      toolSubtitle={TOOL_SUBTITLE}
      paper={paper}
      pageCount={pageCount}
      controls={controls}
      headerActions={headerActions}
      primaryAction={primaryAction}
      proNotice={proNotice}
      printGuide={printGuide}
      toast={toast}
      onDismissToast={dismissToast}
      renderPreview={(sheetWidthClass) => (
        <BtoChecklistCanvas
          formState={formState}
          paper={paper}
          hostTier={effectiveTier}
          sheetWidthClass={sheetWidthClass}
          onRegisterSvg={handleRegisterSvg}
        />
      )}
    />
  );
}
