import React, { useMemo, useRef, useState } from 'react';
import {
  Cog,
  Play,
  CheckCircle,
  Clock,
  Lock,
  Printer,
  Receipt,
  FileSpreadsheet,
  AlertCircle,
  ShieldCheck,
  RefreshCw,
  Droplets,
  ArrowRight,
  Search,
  Calendar,
  X,
} from 'lucide-react';
import {
  MalaxeurAssignment,
  OliveReception,
  ProductionBatch,
} from '../../types/production';
import { translations, Language } from '../../lib/i18n';
import {
  checkBatchPaymentEligibility,
  filterProductionBatchesHistory,
  getClientAutocompleteSuggestions,
} from '../../lib/triturationWorkflow';

interface ProductionQueueProps {
  queueReceptions: OliveReception[];
  inProgressReceptions: OliveReception[];
  allReceptions?: OliveReception[];
  productionBatches: ProductionBatch[];
  malaxeurAssignments?: MalaxeurAssignment[];
  isLoadingHistory?: boolean;
  historyError?: string | null;
  canCreate: boolean;
  canEdit?: boolean;
  canConfirm: boolean;
  canExport: boolean;
  lang: Language;
  onOpenMalaxage?: (reception: OliveReception) => void;
  onStartOilEntry?: (reception: OliveReception, existingBatch?: ProductionBatch | null) => void;
  onStartMilling?: (reception: OliveReception) => void;
  onEditBatchOil?: (batch: ProductionBatch) => void;
  onConfirmBatch: (batchId: string) => Promise<void>;
  onPrintBatch: (batch: ProductionBatch) => void;
  onPrintBatchTicket?: (batch: ProductionBatch) => void;
  onExportExcel: () => void;
}

function formatDateSafe(val?: string | null): string {
  if (!val) return '-';
  if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
    const [y, m, d] = val.split('-');
    return `${d}/${m}/${y}`;
  }
  const dt = new Date(val);
  return Number.isNaN(dt.getTime()) ? String(val) : dt.toLocaleDateString('fr-TN');
}

function formatDateTimeSafe(val?: string | null): string {
  if (!val) return '-';
  if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
    const [y, m, d] = val.split('-');
    return `${d}/${m}/${y}`;
  }
  const dt = new Date(val);
  if (Number.isNaN(dt.getTime())) return String(val);
  return dt.toLocaleString('fr-TN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const ProductionQueue: React.FC<ProductionQueueProps> = ({
  queueReceptions,
  inProgressReceptions,
  allReceptions,
  productionBatches,
  malaxeurAssignments = [],
  isLoadingHistory = false,
  historyError = null,
  canCreate,
  canEdit = false,
  canConfirm,
  canExport,
  lang,
  onOpenMalaxage,
  onStartOilEntry,
  onStartMilling,
  onEditBatchOil,
  onConfirmBatch,
  onPrintBatch,
  onPrintBatchTicket,
  onExportExcel,
}) => {
  const t = translations[lang];
  const isAr = lang === 'ar';
  const [activeTab, setActiveTab] = useState<'QUEUE' | 'IN_PROGRESS' | 'COMPLETED'>('QUEUE');
  const [confirmPromptBatchId, setConfirmPromptBatchId] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const confirmLockRef = useRef<boolean>(false);

  // Part 3: Historique Client Prefix Autocomplete + Date Filter
  const [clientSearch, setClientSearch] = useState<string>('');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [autocompleteOpen, setAutocompleteOpen] = useState<boolean>(false);

  const receptionsLookup = allReceptions && allReceptions.length > 0
    ? allReceptions
    : [...queueReceptions, ...inProgressReceptions];

  const totalOlivesInQueue = queueReceptions.reduce(
    (sum, r) => sum + Number(r.net_weight_kg || 0),
    0
  );
  const confirmedBatches = productionBatches.filter((b) => b.is_confirmed);
  const totalConfirmedOil = confirmedBatches.reduce(
    (sum, b) => sum + Number(b.oil_quantity_litres || 0),
    0
  );

  const suggestions = useMemo(
    () => getClientAutocompleteSuggestions(productionBatches, clientSearch, 8),
    [productionBatches, clientSearch]
  );

  const filteredHistoryBatches = useMemo(
    () =>
      filterProductionBatchesHistory(productionBatches, {
        clientQuery: clientSearch,
        dateFilter,
      }),
    [productionBatches, clientSearch, dateFilter]
  );

  const handleRequestConfirmPrompt = (batch: ProductionBatch) => {
    setConfirmError(null);
    const check = checkBatchPaymentEligibility(batch, receptionsLookup);
    if (!check.eligible) {
      setConfirmPromptBatchId(null);
      setConfirmError(
        check.errorMessage ||
          'لا يمكن تأكيد تسليم الزيت. يجب تسديد معلوم استقبال الزيت أولاً.'
      );
      return;
    }
    setConfirmPromptBatchId(batch.id);
  };

  const handleConfirmClick = async (batch: ProductionBatch) => {
    if (confirmLockRef.current) return;
    setConfirmError(null);

    const check = checkBatchPaymentEligibility(batch, receptionsLookup);
    if (!check.eligible) {
      setConfirmPromptBatchId(null);
      setConfirmError(
        check.errorMessage ||
          'لا يمكن تأكيد تسليم الزيت. يجب تسديد معلوم استقبال الزيت أولاً.'
      );
      return;
    }

    confirmLockRef.current = true;
    setConfirmingId(batch.id);
    try {
      await onConfirmBatch(batch.id);
      setConfirmPromptBatchId(null);
    } catch (err: any) {
      setConfirmError(
        err?.message ||
          (isAr ? 'حدث خطأ أثناء تأكيد الدفعة.' : 'Erreur lors de la confirmation du lot.')
      );
    } finally {
      setConfirmingId(null);
      confirmLockRef.current = false;
    }
  };

  const handleTriggerMalaxage = (rec: OliveReception) => {
    if (onOpenMalaxage) {
      onOpenMalaxage(rec);
    } else if (onStartMilling) {
      onStartMilling(rec);
    }
  };

  const handleTriggerOilEntry = (
    rec: OliveReception,
    existingBatch?: ProductionBatch | null
  ) => {
    if (onStartOilEntry) {
      onStartOilEntry(rec, existingBatch);
    } else if (existingBatch && onEditBatchOil) {
      onEditBatchOil(existingBatch);
    } else if (onStartMilling) {
      onStartMilling(rec);
    }
  };

  const hasActiveHistoryFilters = Boolean(clientSearch.trim() || dateFilter.trim());

  return (
    <div className="space-y-6">
      {/* Metrics Header */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="erp-glass-card p-4 rounded-2xl flex items-center justify-between">
          <div>
            <span className="text-xs text-violet-300/75 font-medium block">{t.queueWaiting}</span>
            <span className="font-mono tabular-nums text-2xl font-black text-amber-200">
              {queueReceptions.length} {isAr ? 'دفعة' : 'lots'} ({totalOlivesInQueue.toLocaleString()}{' '}
              {isAr ? 'كغ' : 'KG'})
            </span>
          </div>
          <div className="p-2.5 bg-amber-500/15 border border-amber-400/25 text-amber-300 rounded-xl">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="erp-glass-card p-4 rounded-2xl flex items-center justify-between">
          <div>
            <span className="text-xs text-violet-300/75 font-medium block">
              {isAr ? 'الزيت المستخرج المؤكد' : 'Huile Extraite Confirmée'}
            </span>
            <span className="font-mono tabular-nums text-2xl font-black text-emerald-300">
              {totalConfirmedOil.toLocaleString('fr-FR', { maximumFractionDigits: 2 })}{' '}
              {isAr ? 'ل' : 'L'}
            </span>
            <span className="text-[11px] text-violet-300/60 block">
              {isAr
                ? `${inProgressReceptions.length} استلام زيتون قيد العصر`
                : `${inProgressReceptions.length} réception(s) olive en cours`}
            </span>
          </div>
          <div className="p-2.5 bg-emerald-500/15 border border-emerald-400/25 text-emerald-300 rounded-xl">
            <Cog className="w-5 h-5" />
          </div>
        </div>

        <div className="erp-glass-card p-4 rounded-2xl flex items-center justify-between">
          <div>
            <span className="text-xs text-violet-300/75 font-medium block">
              {isAr ? 'الدفعات المؤكدة والمقفلة' : 'Lots Confirmés & Verrouillés'}
            </span>
            <span className="font-mono tabular-nums text-2xl font-black text-white">
              {confirmedBatches.length} {isAr ? 'بطاقة' : 'fiches'}
            </span>
          </div>
          <div className="p-2.5 bg-violet-500/15 border border-violet-400/25 text-violet-300 rounded-xl">
            <Lock className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Tabs & Actions */}
      <div className="erp-glass-card flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 p-4 rounded-2xl">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('QUEUE')}
            className={`px-4 py-2 text-xs font-bold rounded-full transition-colors flex items-center gap-2 cursor-pointer ${
              activeTab === 'QUEUE'
                ? 'bg-amber-500/25 text-amber-100 border border-amber-400/35 shadow-sm'
                : 'bg-white/[0.05] text-violet-200/80 hover:bg-white/[0.1] border border-violet-300/10'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>
              {isAr ? `طابور العصر (${queueReceptions.length})` : `File d'Attente (${queueReceptions.length})`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('IN_PROGRESS')}
            className={`px-4 py-2 text-xs font-bold rounded-full transition-colors flex items-center gap-2 cursor-pointer ${
              activeTab === 'IN_PROGRESS'
                ? 'bg-sky-500/25 text-sky-100 border border-sky-400/35 shadow-sm'
                : 'bg-white/[0.05] text-violet-200/80 hover:bg-white/[0.1] border border-violet-300/10'
            }`}
          >
            <Cog className="w-4 h-4" />
            <span>
              {isAr
                ? `قيد العصر (${inProgressReceptions.length})`
                : `En cours (${inProgressReceptions.length})`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('COMPLETED')}
            className={`px-4 py-2 text-xs font-bold rounded-full transition-colors flex items-center gap-2 cursor-pointer ${
              activeTab === 'COMPLETED'
                ? 'bg-violet-600 text-white border border-violet-400/35 shadow-sm'
                : 'bg-white/[0.05] text-violet-200/80 hover:bg-white/[0.1] border border-violet-300/10'
            }`}
          >
            <CheckCircle className="w-4 h-4" />
            <span>
              {isAr
                ? `سجل عمليات العصر (${productionBatches.length})`
                : `Historique des Triturations (${productionBatches.length})`}
            </span>
          </button>
        </div>

        {canExport && (
          <button
            type="button"
            onClick={onExportExcel}
            className="px-4 py-2 bg-white/[0.06] hover:bg-white/[0.12] border border-violet-300/15 text-violet-100 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-300" />
            <span>{isAr ? 'تصدير سجل العصر (إكسل)' : 'Exporter Production Excel'}</span>
          </button>
        )}
      </div>

      {confirmError && (
        <div
          role="alert"
          className="p-3.5 bg-rose-500/15 border border-rose-400/35 rounded-2xl text-xs font-bold text-rose-100 flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
            <span>{confirmError}</span>
          </div>
          <button
            type="button"
            onClick={() => setConfirmError(null)}
            className="text-rose-200/75 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* TAB 1: FILE D'ATTENTE — MALAXAGE BUTTON */}
      {activeTab === 'QUEUE' && (
        <div className="erp-glass-surface rounded-2xl overflow-hidden">
          <div className="p-4 bg-[#251f3f]/70 border-b border-violet-300/12 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-white text-sm">
                {isAr
                  ? 'دفعات الزيتون الموزونة في انتظار المعجن'
                  : "Lots d'olives pesés en file d'attente"}
              </h3>
              <p className="text-xs text-violet-300/70">
                {isAr
                  ? 'اضغط على «المعجن / العجن» لتعيين رقم المعلف لبدء العصر.'
                  : 'Cliquez sur « Malaxage » pour attribuer un malaxeur disponible à la pâte d’olives.'}
              </p>
            </div>
            <span className="font-mono text-xs font-bold px-2.5 py-1 bg-amber-500/15 text-amber-200 border border-amber-400/25 rounded-full">
              {isAr ? `${queueReceptions.length} دفعة جاهزة` : `${queueReceptions.length} lot(s) prêt(s)`}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className={`w-full ${isAr ? 'text-right' : 'text-left'} text-xs`}>
              <thead className="bg-[#251f3f]/90 text-violet-200/80 font-bold border-b border-violet-300/12 uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="p-3.5">{isAr ? 'رقم وصل الاستلام' : 'N° Ticket Réception'}</th>
                  <th className="p-3.5">{isAr ? 'الفلاح / الحريف' : 'Producteur / Client'}</th>
                  <th className="p-3.5">{isAr ? 'تاريخ الاستلام' : 'Date Réception'}</th>
                  <th className="p-3.5 text-right">{isAr ? 'الوزن الصافي للزيتون' : "Poids Net d'Olives"}</th>
                  <th className="p-3.5 text-right">{isAr ? 'إجراء المشغّل' : 'Action Opérateur'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-violet-300/8">
                {queueReceptions.length > 0 ? (
                  queueReceptions.map((rec) => (
                    <tr key={rec.id} className="hover:bg-violet-400/[0.06] transition-colors">
                      <td className="p-3.5">
                        <span className="font-mono font-bold text-white block">
                          {rec.ticket_number}
                        </span>
                        {rec.vehicle_plate && (
                          <span className="text-[10px] text-violet-300/60 font-mono">
                            {rec.vehicle_plate}
                          </span>
                        )}
                      </td>

                      <td className="p-3.5">
                        <span className="font-bold text-violet-50 block">{rec.party_name}</span>
                        <span className="text-[11px] text-violet-300/65 font-mono">
                          {rec.party_code || 'CLI'}
                        </span>
                      </td>

                      <td className="p-3.5 text-violet-200/80 font-mono text-[11px]">
                        {formatDateSafe(rec.date)}
                      </td>

                      <td className="p-3.5 text-right tabular-nums">
                        <span className="font-mono font-black text-amber-200 text-base">
                          {Number(rec.net_weight_kg).toLocaleString()} {isAr ? 'كغ' : 'KG'}
                        </span>
                      </td>

                      <td className="p-3.5 text-right">
                        {canCreate ? (
                          <button
                            type="button"
                            onClick={() => handleTriggerMalaxage(rec)}
                            className="px-3.5 py-1.5 erp-pill-cta text-white rounded-full font-bold text-xs inline-flex items-center gap-1.5 transition cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                            <span>{isAr ? 'المعجن / العجن' : 'Malaxage'}</span>
                          </button>
                        ) : (
                          <span className="text-[11px] text-violet-300/50 italic">
                            {isAr ? 'قراءة فقط' : 'Lecture seule'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="p-12 text-center text-violet-300/55 italic">
                      {isAr
                        ? 'طابور العصر فارغ حالياً. قم بتسجيل وصولات استلام زيتون جديدة لتزويد خط العصر.'
                        : "La file d'attente de trituration est vide. Enregistrez de nouvelles réceptions d'olives pour alimenter la presse."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: EN COURS — MALAXEUR ASSIGNED -> SAISIE HUILE */}
      {activeTab === 'IN_PROGRESS' && (
        <div className="erp-glass-surface rounded-2xl overflow-hidden">
          <div className="p-4 bg-sky-500/10 border-b border-sky-400/20 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sky-200 text-sm">
                {isAr ? 'استلام زيتون قيد العصر' : 'Réception olive en cours'}
              </h3>
              <p className="text-xs text-sky-200/75">
                {isAr
                  ? 'الدفعات الموزعة على المعالف قيد العصر. اضغط على «إدخال الزيت» لتسجيل كمية الزيت المستخرجة.'
                  : 'Lots affectés aux malaxeurs en cours de trituration. Cliquez sur « Saisie Huile » pour enregistrer la quantité d’huile obtenue.'}
              </p>
            </div>
            <span className="font-mono text-xs font-bold px-2.5 py-1 bg-sky-500/20 text-sky-200 border border-sky-400/30 rounded-full">
              {isAr
                ? `${inProgressReceptions.length} دفعة قيد العصر`
                : `${inProgressReceptions.length} lot(s) en cours`}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className={`w-full ${isAr ? 'text-right' : 'text-left'} text-xs`}>
              <thead className="bg-[#251f3f]/90 text-violet-200/80 font-bold border-b border-violet-300/12 uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="p-3.5">{isAr ? 'رقم الوصل / البون' : 'N° Réception / Bon'}</th>
                  <th className="p-3.5">{isAr ? 'العميل / الفلاح' : 'Client / Producteur'}</th>
                  <th className="p-3.5">{isAr ? 'رقم المعلف' : 'Malaxeur N°'}</th>
                  <th className="p-3.5">{isAr ? 'تاريخ ووقت البدء' : 'Date / Heure début'}</th>
                  <th className="p-3.5 text-right">{isAr ? 'صافي الزيتون' : 'Olives Net'}</th>
                  <th className="p-3.5 text-center">{t.status}</th>
                  <th className="p-3.5 text-right">{isAr ? 'الإجراء' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-violet-300/8">
                {inProgressReceptions.length > 0 ? (
                  inProgressReceptions.map((rec) => {
                    const activeAssign = malaxeurAssignments.find(
                      (a) => a.status === 'ACTIVE' && a.reception_id === rec.id
                    );
                    const linkedBatch = productionBatches.find(
                      (b) => b.reception_id === rec.id && !b.is_confirmed
                    );
                    const malaxeurNum =
                      activeAssign?.malaxeur_number ?? linkedBatch?.malaxeur_number ?? null;
                    const assignedAt =
                      activeAssign?.assigned_at ||
                      linkedBatch?.malaxeur_assigned_at ||
                      linkedBatch?.started_at ||
                      rec.updated_at ||
                      rec.date;
                    const oilAlreadyEntered =
                      linkedBatch && Number(linkedBatch.oil_quantity_litres || 0) > 0;

                    return (
                      <tr key={rec.id} className="hover:bg-violet-400/[0.06] transition-colors">
                        <td className="p-3.5">
                          <span className="font-mono font-bold text-white block">
                            {rec.ticket_number}
                          </span>
                          {linkedBatch && (
                            <span className="text-[10px] text-violet-300/65 font-mono">
                              {linkedBatch.ticket_number}
                            </span>
                          )}
                        </td>

                        <td className="p-3.5">
                          <span className="font-bold text-violet-50 block">{rec.party_name}</span>
                          <span className="text-[11px] text-violet-300/65 font-mono">
                            {rec.party_code || 'CLI'}
                          </span>
                        </td>

                        <td className="p-3.5">
                          {malaxeurNum != null ? (
                            <span className="inline-flex items-center gap-1 text-xs font-black text-amber-200 bg-amber-500/15 px-2.5 py-1 rounded-full border border-amber-400/30 font-mono">
                              {isAr ? `المعلف رقم ${malaxeurNum}` : `Malaxeur N° ${malaxeurNum}`}
                            </span>
                          ) : (
                            <span className="text-[11px] text-violet-300/50 italic">
                              {isAr ? 'غير معيّن' : 'Non assigné'}
                            </span>
                          )}
                        </td>

                        <td className="p-3.5 font-mono text-violet-200/80 text-[11px]">
                          {formatDateTimeSafe(assignedAt)}
                        </td>

                        <td className="p-3.5 text-right font-mono tabular-nums">
                          <span className="font-black text-amber-200 text-base block">
                            {Number(rec.net_weight_kg).toLocaleString()} {isAr ? 'كغ' : 'KG'}
                          </span>
                          {oilAlreadyEntered && linkedBatch && (
                            <span className="text-[11px] text-emerald-300 font-bold">
                              {Number(linkedBatch.oil_quantity_kg).toFixed(1)} KG ·{' '}
                              {Number(linkedBatch.oil_quantity_litres).toFixed(1)} L
                            </span>
                          )}
                        </td>

                        <td className="p-3.5 text-center">
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-200 bg-sky-500/15 px-2.5 py-0.5 rounded-full border border-sky-400/25">
                            <Cog className="w-3 h-3" />
                            {isAr ? 'قيد العصر' : 'En cours'}
                          </span>
                        </td>

                        <td className="p-3.5 text-right">
                          {canCreate || canEdit ? (
                            <button
                              type="button"
                              onClick={() => handleTriggerOilEntry(rec, linkedBatch || null)}
                              className="px-3.5 py-1.5 bg-sky-600/90 hover:bg-sky-500 text-white rounded-full font-bold text-xs inline-flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer"
                            >
                              <Droplets className="w-3.5 h-3.5" />
                              <span>{isAr ? 'إدخال الزيت' : 'Saisie Huile'}</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <span className="text-[11px] text-violet-300/50 italic">
                              {isAr ? 'قراءة فقط' : 'Lecture seule'}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={7} className="p-12 text-center text-violet-300/55 italic">
                      {isAr
                        ? 'لا توجد دفعات زيتون قيد العصر حالياً. اضغط على «المعجن / العجن» من طابور العصر للبدء.'
                        : "Aucune réception d'olive en cours pour le moment. Cliquez sur « Malaxage » dans la file d'attente pour démarrer."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: HISTORIQUE DES TRITURATIONS — PREFIX SEARCH + CONFIRMATION */}
      {activeTab === 'COMPLETED' && (
        <div className="erp-glass-surface rounded-2xl overflow-hidden">
          {/* Part 3: Client Name Prefix Autocomplete + Optional Date Filter */}
          <div className="p-4 bg-[#251f3f]/70 border-b border-violet-300/12 space-y-3">
            <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
              {/* Client Autocomplete Input */}
              <div className="relative flex-1">
                <Search
                  className={`w-4 h-4 text-violet-300/60 absolute top-1/2 -translate-y-1/2 ${
                    isAr ? 'right-3.5' : 'left-3.5'
                  }`}
                />
                <input
                  type="text"
                  value={clientSearch}
                  onFocus={() => setAutocompleteOpen(true)}
                  onBlur={() => setTimeout(() => setAutocompleteOpen(false), 150)}
                  onChange={(e) => {
                    setClientSearch(e.target.value);
                    setAutocompleteOpen(true);
                  }}
                  placeholder={
                    isAr
                      ? 'ابحث باسم العميل (أحرف البداية، مثال: Moh)...'
                      : 'Rechercher par nom client (préfixe, ex: Moh)...'
                  }
                  className={`w-full py-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs text-white placeholder-violet-300/45 focus:outline-none focus:ring-2 focus:ring-violet-500/40 ${
                    isAr ? 'pr-10 pl-8' : 'pl-10 pr-8'
                  }`}
                />
                {clientSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setClientSearch('');
                      setAutocompleteOpen(false);
                    }}
                    className={`absolute top-1/2 -translate-y-1/2 text-violet-300/60 hover:text-white cursor-pointer ${
                      isAr ? 'left-3' : 'right-3'
                    }`}
                    title={isAr ? 'مسح البحث' : 'Effacer la recherche'}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}

                {autocompleteOpen && suggestions.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1 z-30 bg-[#1a152d] border border-violet-300/25 rounded-xl shadow-2xl max-h-56 overflow-y-auto py-1">
                    {suggestions.map((name) => (
                      <button
                        key={name}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setClientSearch(name);
                          setAutocompleteOpen(false);
                        }}
                        className={`w-full px-3.5 py-2 text-xs text-violet-100 hover:bg-violet-500/25 flex items-center justify-between cursor-pointer ${
                          isAr ? 'text-right' : 'text-left'
                        }`}
                      >
                        <span className="font-semibold">{name}</span>
                        <span className="text-[10px] text-violet-300/60">
                          {isAr ? 'تحديد' : 'Sélectionner'}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Optional Date Filter */}
              <div className="relative flex items-center gap-2">
                <div className="relative">
                  <Calendar
                    className={`w-4 h-4 text-violet-300/60 absolute top-1/2 -translate-y-1/2 pointer-events-none ${
                      isAr ? 'right-3' : 'left-3'
                    }`}
                  />
                  <input
                    type="date"
                    value={dateFilter}
                    onChange={(e) => setDateFilter(e.target.value)}
                    aria-label={isAr ? 'تصفية حسب التاريخ' : 'Filtrer par date'}
                    className={`py-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-violet-500/40 ${
                      isAr ? 'pr-9 pl-3' : 'pl-9 pr-3'
                    }`}
                  />
                </div>

                {hasActiveHistoryFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setClientSearch('');
                      setDateFilter('');
                      setAutocompleteOpen(false);
                    }}
                    className="px-3 py-2 bg-white/[0.08] hover:bg-white/[0.15] border border-violet-300/20 text-violet-100 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>{isAr ? 'مسح التصفية' : 'Effacer filtres'}</span>
                  </button>
                )}
              </div>
            </div>

            {historyError && (
              <div className="p-3 bg-rose-500/15 border border-rose-400/30 rounded-xl text-xs text-rose-100 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
                <span>{historyError}</span>
              </div>
            )}
          </div>

          {isLoadingHistory ? (
            <div className="p-12 flex flex-col items-center justify-center gap-2 text-violet-300/75 text-xs">
              <RefreshCw className="w-5 h-5 animate-spin text-violet-300" />
              <span>{isAr ? 'جاري تحميل سجل العصر...' : 'Chargement de l’historique...'}</span>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className={`w-full ${isAr ? 'text-right' : 'text-left'} text-xs`}>
                <thead className="bg-[#251f3f]/90 text-violet-200/80 font-bold border-b border-violet-300/12 uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="p-3.5">{isAr ? 'وصل العصر' : 'Bon Trituration'}</th>
                    <th className="p-3.5">{isAr ? 'الفلاح / العميل' : 'Producteur / Client'}</th>
                    <th className="p-3.5">{isAr ? 'المعلف' : 'Malaxeur N°'}</th>
                    <th className="p-3.5 text-right">{isAr ? 'صافي الزيتون' : 'Olives Net'}</th>
                    <th className="p-3.5 text-right">{isAr ? 'الكمية المدخلة' : 'Quantité Saisie'}</th>
                    <th className="p-3.5 text-right">{isAr ? 'الزيت (كغ / لتر)' : 'Huile (KG / L)'}</th>
                    <th className="p-3.5 text-right">{isAr ? 'الاستخراج' : 'Rendement'}</th>
                    <th className="p-3.5">{t.status}</th>
                    <th className="p-3.5 text-right">{t.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-violet-300/8">
                  {filteredHistoryBatches.length > 0 ? (
                    filteredHistoryBatches.map((b) => {
                      const isAwaitingPrompt = confirmPromptBatchId === b.id;
                      const isCurrentlyConfirming = confirmingId === b.id;
                      const enteredQty =
                        b.oil_quantity_entered ||
                        (b.oil_input_unit === 'L' ? b.oil_quantity_litres : b.oil_quantity_kg);
                      const enteredUnit =
                        b.oil_input_unit === 'L' ? (isAr ? 'ل' : 'L') : isAr ? 'كغ' : 'KG';
                      const canEnterOil =
                        (canCreate || canEdit) &&
                        !b.is_confirmed &&
                        b.oil_destination !== 'STOCKAGE_CUVE';
                      const linkedRec = receptionsLookup.find((r) => r.id === b.reception_id);
                      const isReceptionPaid = linkedRec
                        ? linkedRec.payment_status === 'PAYE' &&
                          Number(linkedRec.remaining_amount_tnd ?? 0) <= 0.001
                        : Boolean(b.milling_fee_paid);

                      return (
                        <tr key={b.id} className="hover:bg-violet-400/[0.06] transition-colors">
                          <td className="p-3.5">
                            <span className="font-mono font-bold text-white block">
                              {b.ticket_number}
                            </span>
                            <span className="text-[10px] text-violet-300/60">
                              {formatDateSafe(b.started_at)}
                            </span>
                          </td>

                          <td className="p-3.5">
                            <span className="font-bold text-violet-50 block">{b.party_name}</span>
                            <span className="text-[10px] text-violet-300/65">
                              {isAr ? 'مرجع:' : 'Réf:'} {b.reception_ticket}
                            </span>
                          </td>

                          <td className="p-3.5">
                            {b.malaxeur_number != null ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/25 text-amber-200 font-mono font-bold text-[11px]">
                                {isAr ? `المعلف ${b.malaxeur_number}` : `N° ${b.malaxeur_number}`}
                              </span>
                            ) : (
                              <span className="text-violet-300/50 text-[11px]">-</span>
                            )}
                          </td>

                          <td className="p-3.5 text-right font-mono tabular-nums text-violet-100">
                            {Number(b.olives_net_kg).toLocaleString()} {isAr ? 'كغ' : 'KG'}
                          </td>

                          <td className="p-3.5 text-right tabular-nums">
                            {Number(enteredQty) > 0 ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/25 text-amber-200 font-mono font-black text-xs">
                                {Number(enteredQty).toLocaleString('fr-FR', {
                                  maximumFractionDigits: 2,
                                })}{' '}
                                {enteredUnit}
                              </span>
                            ) : (
                              <span className="text-[11px] text-violet-300/50 italic">-</span>
                            )}
                          </td>

                          <td className="p-3.5 text-right font-mono tabular-nums">
                            <span className="font-bold text-white block">
                              {Number(b.oil_quantity_kg).toLocaleString('fr-FR', {
                                maximumFractionDigits: 2,
                              })}{' '}
                              {isAr ? 'كغ' : 'KG'}
                            </span>
                            <span className="text-[11px] font-black text-amber-200">
                              {Number(b.oil_quantity_litres).toLocaleString('fr-FR', {
                                maximumFractionDigits: 2,
                              })}{' '}
                              {isAr ? 'ل' : 'L'}
                            </span>
                          </td>

                          <td className="p-3.5 text-right font-mono tabular-nums">
                            <span className="font-black text-emerald-300 text-sm block">
                              {Number(b.yield_percentage).toFixed(2)} %
                            </span>
                            <span className="text-[10px] text-violet-200/80">
                              {Number(b.yield_litres_per_100kg).toFixed(2)} {isAr ? 'ل/100كغ' : 'L/100kg'}
                            </span>
                          </td>

                          <td className="p-3.5 space-y-1">
                            {b.is_confirmed ? (
                              <div>
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-200 bg-emerald-500/15 px-2 py-0.5 rounded-md border border-emerald-400/25">
                                  <Lock className="w-3 h-3 text-emerald-300" />
                                  {isAr ? 'مؤكد ومقفل' : 'Confirmé'}
                                </span>
                                {b.confirmed_by && (
                                  <span className="block text-[10px] text-violet-300/60 mt-0.5">
                                    {isAr ? `من طرف ${b.confirmed_by}` : `Par ${b.confirmed_by}`}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-200 bg-sky-500/15 px-2 py-0.5 rounded-md border border-sky-400/25">
                                <Cog className="w-3 h-3" />
                                {isAr ? 'قيد العصر' : 'En cours'}
                              </span>
                            )}
                            <div>
                              <span
                                className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                                  isReceptionPaid
                                    ? 'bg-emerald-500/10 text-emerald-300 border-emerald-400/25'
                                    : 'bg-rose-500/15 text-rose-200 border-rose-400/30'
                                }`}
                              >
                                {isReceptionPaid
                                  ? isAr
                                    ? 'الاستلام خالص'
                                    : 'Réception Payée'
                                  : isAr
                                  ? 'الاستلام غير خالص'
                                  : 'Réception Impayée'}
                              </span>
                            </div>
                          </td>

                          <td className="p-3.5 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5 flex-wrap">
                              {canEnterOil && onEditBatchOil && (
                                <button
                                  type="button"
                                  onClick={() => onEditBatchOil(b)}
                                  className="px-2.5 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/30 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Droplets className="w-3.5 h-3.5" />
                                  <span>{isAr ? 'إدخال الزيت' : 'Saisie Huile'}</span>
                                </button>
                              )}

                              {!b.is_confirmed && canConfirm && !isAwaitingPrompt && (
                                <button
                                  type="button"
                                  disabled={isCurrentlyConfirming}
                                  onClick={() => handleRequestConfirmPrompt(b)}
                                  className="px-2.5 py-1 bg-emerald-600/90 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <ShieldCheck className="w-3.5 h-3.5" />
                                  <span>{t.confirm}</span>
                                </button>
                              )}

                              {!b.is_confirmed && canConfirm && isAwaitingPrompt && (
                                <div className="inline-flex items-center gap-1 bg-amber-500/15 border border-amber-400/30 rounded-lg px-2 py-1">
                                  <button
                                    type="button"
                                    disabled={isCurrentlyConfirming}
                                    onClick={() => handleConfirmClick(b)}
                                    className="px-2 py-0.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    {isCurrentlyConfirming ? (
                                      <RefreshCw className="w-3 h-3 animate-spin" />
                                    ) : (
                                      <CheckCircle className="w-3 h-3" />
                                    )}
                                    <span>{isAr ? 'تثبيت' : 'Valider'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isCurrentlyConfirming}
                                    onClick={() => setConfirmPromptBatchId(null)}
                                    className="px-1.5 py-0.5 text-violet-200/75 hover:text-white text-[10px] font-semibold cursor-pointer"
                                  >
                                    {t.cancel}
                                  </button>
                                </div>
                              )}

                              <button
                                type="button"
                                onClick={() => onPrintBatch(b)}
                                className="px-2 py-1 bg-white/[0.05] hover:bg-white/[0.12] text-violet-100 border border-violet-300/15 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                title={isAr ? 'طباعة وصل العصر (A4)' : 'Imprimer le bon de trituration (A4)'}
                              >
                                <Printer className="w-3.5 h-3.5 text-violet-300" />
                                <span>A4</span>
                              </button>

                              {onPrintBatchTicket && (
                                <button
                                  type="button"
                                  onClick={() => onPrintBatchTicket(b)}
                                  className="px-2 py-1 bg-violet-500/15 hover:bg-violet-500/25 text-violet-200 border border-violet-400/30 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                  title={isAr ? 'طباعة تذكرة' : 'Imprimer Ticket'}
                                >
                                  <Receipt className="w-3.5 h-3.5 text-violet-300" />
                                  <span>{isAr ? 'تذكرة' : 'Ticket'}</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={9} className="p-10 text-center text-violet-300/60 italic space-y-2">
                        <div>
                          {hasActiveHistoryFilters
                            ? isAr
                              ? 'لا توجد نتائج مطابقة لبحث الحريف أو التاريخ المحدد.'
                              : 'Aucun lot trouvé pour les critères de recherche sélectionnés.'
                            : isAr
                            ? 'لم يتم تسجيل أي عملية عصر بعد.'
                            : 'Aucune trituration enregistrée pour le moment.'}
                        </div>
                        {hasActiveHistoryFilters && (
                          <button
                            type="button"
                            onClick={() => {
                              setClientSearch('');
                              setDateFilter('');
                            }}
                            className="mt-2 px-3 py-1 bg-white/[0.08] hover:bg-white/[0.15] text-violet-100 rounded-full text-[11px] font-bold cursor-pointer"
                          >
                            {isAr ? 'إعادة ضبط البحث' : 'Réinitialiser la recherche'}
                          </button>
                        )}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
