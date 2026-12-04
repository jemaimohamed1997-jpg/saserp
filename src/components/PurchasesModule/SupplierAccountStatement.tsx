import React, { useMemo, useState } from 'react';
import {
  X,
  Search,
  Printer,
  FileSpreadsheet,
  FileDown,
  Share2,
  Calendar,
  Building2,
  DollarSign,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  History,
  RefreshCw,
  Eye,
} from 'lucide-react';
import { AppSettings } from '../../types/stock';
import { PurchaseBatch, PurchasePayment } from '../../types/production';
import {
  Language,
  formatPaymentModeLabel,
  formatPaymentStatusLabel,
} from '../../lib/i18n';
import { getLocalTodayIsoDate } from '../../lib/dateUtils';
import {
  SupplierAccountStatementData,
  buildSupplierAccountStatement,
  extractUniqueSuppliers,
  normalizeSupplierKey,
} from '../../lib/statements';
import { exportSupplierStatementToExcel } from '../../lib/export';
import {
  downloadReceiptPDF,
  shareNatively,
  shareViaWhatsApp,
} from '../../services/receiptShare';
import { PdfStatementHeader, PdfStatementFooter } from '../Documents/PdfStatementChrome';

interface SupplierAccountStatementProps {
  purchases: PurchaseBatch[];
  purchasePayments: PurchasePayment[];
  legacyPayeFallback?: boolean;
  settings: AppSettings;
  initialSupplierKey?: string | null;
  canPay?: boolean;
  canExport?: boolean;
  lang: Language;
  onClose: () => void;
  onOpenPurchasePaymentModal: (purchase: PurchaseBatch) => void;
  onPrintPurchase?: (purchase: PurchaseBatch) => void;
  onPrintStatement: (statement: SupplierAccountStatementData) => void;
}

function formatDateDisplay(iso?: string | null): string {
  if (!iso) return '-';
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const [y, m, d] = iso.split('-');
    return `${d}/${m}/${y}`;
  }
  const dt = new Date(iso);
  return Number.isNaN(dt.getTime()) ? iso : dt.toLocaleDateString('fr-TN');
}

export const SupplierAccountStatement: React.FC<SupplierAccountStatementProps> = ({
  purchases,
  purchasePayments,
  legacyPayeFallback = false,
  settings,
  initialSupplierKey,
  canPay = false,
  canExport = false,
  lang,
  onClose,
  onOpenPurchasePaymentModal,
  onPrintPurchase,
  onPrintStatement,
}) => {
  const isAr = lang === 'ar';
  const cur = isAr ? 'د.ت' : 'TND';

  const suppliers = useMemo(
    () =>
      extractUniqueSuppliers(purchases, purchasePayments, {
        legacyPayeFallback,
      }),
    [purchases, purchasePayments, legacyPayeFallback]
  );

  const [selectedSupplierKey, setSelectedSupplierKey] = useState<string>(() => {
    const normalizedInit = normalizeSupplierKey(initialSupplierKey);
    if (normalizedInit && suppliers.some((s) => s.key === normalizedInit)) {
      return normalizedInit;
    }
    return suppliers[0]?.key || '';
  });

  const [supplierSearch, setSupplierSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [expandedPurchaseIds, setExpandedPurchaseIds] = useState<Record<string, boolean>>({});
  const [showPreviousPurchases, setShowPreviousPurchases] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const filteredSuppliers = useMemo(() => {
    const q = supplierSearch.trim().toLowerCase();
    if (!q) return suppliers;
    return suppliers.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.phone || '').toLowerCase().includes(q)
    );
  }, [suppliers, supplierSearch]);

  const activeSupplierKey = useMemo(() => {
    if (selectedSupplierKey && suppliers.some((s) => s.key === selectedSupplierKey)) {
      return selectedSupplierKey;
    }
    return suppliers[0]?.key || '';
  }, [suppliers, selectedSupplierKey]);

  const statement = useMemo(() => {
    if (!activeSupplierKey) return null;
    return buildSupplierAccountStatement({
      supplierKey: activeSupplierKey,
      purchases,
      purchasePayments,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      legacyPayeFallback,
    });
  }, [activeSupplierKey, purchases, purchasePayments, startDate, endDate, legacyPayeFallback]);

  const toggleExpand = (id: string) => {
    setExpandedPurchaseIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const applyPreset = (preset: 'ALL' | 'THIS_MONTH' | 'LAST_30') => {
    const today = getLocalTodayIsoDate();
    if (preset === 'ALL') {
      setStartDate('');
      setEndDate('');
      return;
    }
    if (preset === 'THIS_MONTH') {
      setStartDate(`${today.slice(0, 7)}-01`);
      setEndDate(today);
      return;
    }
    const d = new Date();
    d.setDate(d.getDate() - 30);
    setStartDate(getLocalTodayIsoDate(d));
    setEndDate(today);
  };

  const buildShareText = (stmt: SupplierAccountStatementData): string => {
    const periodLabel =
      stmt.startDate || stmt.endDate
        ? `${stmt.startDate ? formatDateDisplay(stmt.startDate) : '...'} → ${
            stmt.endDate ? formatDateDisplay(stmt.endDate) : '...'
          }`
        : isAr
        ? 'جميع الفترات'
        : 'Toutes les dates';

    if (isAr) {
      return `🫒 *${settings.company_name}*
📄 *كشف حساب المزود*
🏢 *المزود:* ${stmt.supplier.name}
📅 *الفترة:* ${periodLabel}
━━━━━━━━━━━━━━━━━━━━
🧾 عدد المشتريات (الفترة): ${stmt.periodSummary.purchasesCount}
💰 إجمالي المشتريات (الفترة): ${stmt.periodSummary.totalAmountTnd.toFixed(3)} د.ت
✅ المدفوع للمزود (الفترة): ${stmt.periodSummary.totalPaidTnd.toFixed(3)} د.ت
⚠️ المتبقي المستحق (الفترة): ${stmt.periodSummary.totalOutstandingTnd.toFixed(3)} د.ت
📌 *الرصيد الإجمالي العام المستحق للمزود:* ${stmt.overallSummary.totalOutstandingTnd.toFixed(3)} د.ت`;
    }

    return `🫒 *${settings.company_name}*
📄 *RELEVÉ DE COMPTE FOURNISSEUR*
🏢 *Fournisseur :* ${stmt.supplier.name}
📅 *Période :* ${periodLabel}
━━━━━━━━━━━━━━━━━━━━
🧾 Achats (Période) : ${stmt.periodSummary.purchasesCount}
💰 Total Achats : ${stmt.periodSummary.totalAmountTnd.toFixed(3)} TND
✅ Total Payé : ${stmt.periodSummary.totalPaidTnd.toFixed(3)} TND
⚠️ Reste Dû (Période) : ${stmt.periodSummary.totalOutstandingTnd.toFixed(3)} TND
📌 *Solde Global Dû au Fournisseur :* ${stmt.overallSummary.totalOutstandingTnd.toFixed(3)} TND`;
  };

  const handleExportPdf = async () => {
    if (!statement || isExportingPdf) return;
    setIsExportingPdf(true);
    setFeedbackMsg(null);
    try {
      const safeName = statement.supplier.name.replace(/[^\w\u0600-\u06FF]+/g, '_');
      const filename = `Releve_Fournisseur_${safeName}_${getLocalTodayIsoDate()}.pdf`;
      await downloadReceiptPDF('supplier-statement-pdf-sheet', filename);
      setFeedbackMsg(isAr ? 'تم تحميل ملف PDF بنجاح.' : 'PDF généré et téléchargé avec succès.');
    } catch {
      setFeedbackMsg(isAr ? 'تعذر إنشاء ملف PDF.' : 'Erreur lors de la génération du PDF.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleShare = async () => {
    if (!statement || isSharing) return;
    setIsSharing(true);
    setFeedbackMsg(null);
    try {
      const text = buildShareText(statement);
      const safeName = statement.supplier.name.replace(/[^\w\u0600-\u06FF]+/g, '_');
      const filename = `Releve_Fournisseur_${safeName}_${getLocalTodayIsoDate()}.pdf`;
      const shared = await shareNatively(
        text,
        `${settings.company_name} - ${statement.supplier.name}`,
        null,
        filename
      );
      if (!shared) {
        shareViaWhatsApp(text, statement.supplier.phone || undefined);
      }
    } finally {
      setIsSharing(false);
    }
  };

  const renderStatusBadge = (status: 'PAYE' | 'PARTIEL' | 'IMPAYE') => {
    if (status === 'PAYE') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-400/25">
          <CheckCircle2 className="w-3 h-3" />
          {formatPaymentStatusLabel(status, lang)}
        </span>
      );
    }
    if (status === 'PARTIEL') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-400/25">
          <Clock className="w-3 h-3" />
          {formatPaymentStatusLabel(status, lang)}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-300 border border-rose-400/25">
        <AlertTriangle className="w-3 h-3" />
        {formatPaymentStatusLabel(status, lang)}
      </span>
    );
  };

  const periodRangeText =
    statement && (statement.startDate || statement.endDate)
      ? `${statement.startDate ? formatDateDisplay(statement.startDate) : '…'} → ${
          statement.endDate ? formatDateDisplay(statement.endDate) : '…'
        }`
      : isAr
      ? 'كامل السجل (كل التواريخ)'
      : 'Historique complet (Toutes dates)';

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
    >
      <div className="erp-glass-surface rounded-3xl w-full max-w-7xl max-h-[94vh] flex flex-col overflow-hidden">
        {/* Top Modal Bar */}
        <div className="bg-[#1c1730]/95 text-white px-5 py-3.5 border-b border-violet-300/12 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/30 text-amber-300 flex items-center justify-center font-bold">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-extrabold text-sm sm:text-base leading-tight text-white">
                {isAr ? 'كشف حساب المزود — المشتريات والدفعات' : 'Relevé de Compte Fournisseur'}
              </h2>
              <p className="text-[11px] text-amber-300 font-medium">
                {isAr
                  ? 'متابعة المشتريات، الدفعات الجزئية والكلية والمبالغ المستحقة للمزودين'
                  : 'Suivi détaillé des achats, règlements effectués et dettes fournisseurs'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {statement && (
              <>
                <button
                  type="button"
                  onClick={() => onPrintStatement(statement)}
                  className="px-3.5 py-1.5 bg-white/[0.06] hover:bg-white/[0.12] text-violet-100 rounded-full text-xs font-bold flex items-center gap-1.5 border border-violet-300/20 transition cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-amber-300" />
                  <span>{isAr ? 'طباعة' : 'Imprimer'}</span>
                </button>

                {canExport && (
                  <>
                    <button
                      type="button"
                      disabled={isExportingPdf}
                      onClick={handleExportPdf}
                      className="px-3.5 py-1.5 bg-rose-500/80 hover:bg-rose-500 disabled:opacity-50 text-white rounded-full text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                    >
                      {isExportingPdf ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <FileDown className="w-3.5 h-3.5" />
                      )}
                      <span>PDF</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        exportSupplierStatementToExcel(statement, settings.company_name, lang)
                      }
                      className="px-3.5 py-1.5 bg-emerald-600/90 hover:bg-emerald-500 text-white rounded-full text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      <span>Excel</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  disabled={isSharing}
                  onClick={handleShare}
                  className="px-3.5 py-1.5 bg-amber-500/90 hover:bg-amber-400 text-slate-950 rounded-full text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>{isAr ? 'مشاركة' : 'Partager'}</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 hover:bg-white/[0.08] rounded-lg text-violet-300/70 hover:text-white transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-hidden flex flex-col lg:flex-row">
          {/* Suppliers Sidebar */}
          <div className="w-full lg:w-72 xl:w-80 bg-[#151126]/75 border-b lg:border-b-0 lg:border-e border-violet-300/12 flex flex-col max-h-60 lg:max-h-none shrink-0">
            <div className="p-3 border-b border-violet-300/12 space-y-2">
              <span className="text-[11px] font-extrabold text-violet-200/80 uppercase tracking-wider block">
                {isAr ? `قائمة المزودين (${suppliers.length})` : `Fournisseurs (${suppliers.length})`}
              </span>
              <div className="relative">
                <Search
                  className={`w-3.5 h-3.5 text-violet-300/60 absolute top-1/2 -translate-y-1/2 ${
                    isAr ? 'right-2.5' : 'left-2.5'
                  }`}
                />
                <input
                  type="text"
                  value={supplierSearch}
                  onChange={(e) => setSupplierSearch(e.target.value)}
                  placeholder={isAr ? 'بحث عن مزود...' : 'Rechercher un fournisseur...'}
                  className={`w-full py-1.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30 ${
                    isAr ? 'pr-8 pl-2.5' : 'pl-8 pr-2.5'
                  }`}
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-violet-300/8">
              {filteredSuppliers.length === 0 ? (
                <div className="p-4 text-center text-xs text-violet-300/50 italic">
                  {isAr ? 'لا يوجد أي مزود مسجل.' : 'Aucun fournisseur enregistré.'}
                </div>
              ) : (
                filteredSuppliers.map((sup) => {
                  const isSelected = activeSupplierKey === sup.key;
                  return (
                    <button
                      type="button"
                      key={sup.key}
                      onClick={() => {
                        setSelectedSupplierKey(sup.key);
                        setShowPreviousPurchases(false);
                      }}
                      className={`w-full p-3 text-start transition flex items-start justify-between gap-2 cursor-pointer ${
                        isSelected
                          ? 'bg-amber-500/15 border-s-4 border-amber-400'
                          : 'hover:bg-violet-400/[0.06]'
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="font-bold text-xs text-white block truncate">
                          {sup.name}
                        </span>
                        {sup.phone && (
                          <span className="text-[10px] font-mono text-violet-300/65 block">
                            {sup.phone}
                          </span>
                        )}
                        <span className="text-[10px] text-violet-300/50 block mt-0.5">
                          {sup.purchasesCount} {isAr ? 'عملية شراء' : 'achat(s)'}
                        </span>
                      </div>
                      <div className="text-end shrink-0">
                        {sup.totalOutstandingTnd > 0.001 ? (
                          <span className="inline-block px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-400/25 font-mono text-[10px] font-black text-rose-300">
                            {sup.totalOutstandingTnd.toFixed(3)} {cur}
                          </span>
                        ) : (
                          <span className="inline-block px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/25 font-mono text-[10px] font-bold text-emerald-300">
                            {isAr ? 'خالص' : 'Soldé'}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Statement Content */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
            {feedbackMsg && (
              <div className="p-3 bg-emerald-500/15 border border-emerald-400/30 rounded-xl text-xs text-emerald-200 font-semibold flex items-center justify-between">
                <span>{feedbackMsg}</span>
                <button
                  type="button"
                  onClick={() => setFeedbackMsg(null)}
                  className="text-emerald-300 font-bold cursor-pointer"
                >
                  ✕
                </button>
              </div>
            )}

            {/* Date Filter Bar */}
            <div className="erp-glass-card p-4 rounded-2xl flex flex-wrap items-end justify-between gap-3">
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-violet-300/70 uppercase mb-1 flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    <span>{isAr ? 'من تاريخ' : 'Date de début'}</span>
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="px-2.5 py-1.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-mono font-semibold text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-violet-300/70 uppercase mb-1 flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    <span>{isAr ? 'إلى تاريخ' : 'Date de fin'}</span>
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="px-2.5 py-1.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-mono font-semibold text-white"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => applyPreset('ALL')}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition cursor-pointer ${
                    !startDate && !endDate
                      ? 'bg-violet-500/25 text-white border-violet-400/40'
                      : 'bg-white/[0.05] text-violet-200/80 border-violet-300/15 hover:bg-white/[0.1]'
                  }`}
                >
                  {isAr ? 'الكل' : 'Toutes dates'}
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('THIS_MONTH')}
                  className="px-3 py-1.5 rounded-full text-[11px] font-bold bg-white/[0.05] text-violet-200/80 border border-violet-300/15 hover:bg-white/[0.1] transition cursor-pointer"
                >
                  {isAr ? 'هذا الشهر' : 'Ce mois'}
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('LAST_30')}
                  className="px-3 py-1.5 rounded-full text-[11px] font-bold bg-white/[0.05] text-violet-200/80 border border-violet-300/15 hover:bg-white/[0.1] transition cursor-pointer"
                >
                  {isAr ? 'آخر 30 يوماً' : '30 derniers jours'}
                </button>
              </div>
            </div>

            {!statement ? (
              <div className="erp-glass-card p-10 rounded-2xl text-center text-sm text-violet-300/60">
                {isAr
                  ? 'لا توجد مشتريات مسجلة لعرض كشف حساب المزود.'
                  : 'Aucun achat enregistré pour afficher un relevé fournisseur.'}
              </div>
            ) : (
              <>
                {/* Company & Supplier Header */}
                <div className="erp-glass-card p-5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black uppercase tracking-wider text-amber-300">
                        {settings.company_name}
                      </span>
                      <span className="text-violet-300/40">•</span>
                      <span className="text-xs text-violet-200/70">{settings.address}</span>
                    </div>
                    <h3 className="text-lg font-black text-white mt-1">
                      {statement.supplier.name}
                    </h3>
                    <p className="text-xs text-violet-200/75 mt-0.5">
                      {statement.supplier.phone
                        ? `${isAr ? 'الهاتف:' : 'Tél:'} ${statement.supplier.phone} · `
                        : ''}
                      {isAr ? 'الفترة:' : 'Période :'} <strong className="text-white">{periodRangeText}</strong>
                    </p>
                  </div>
                  <div className="text-start sm:text-end text-xs text-violet-200/70">
                    <span className="block text-[10px] uppercase font-bold text-violet-300/55">
                      {isAr ? 'تاريخ الإصدار' : 'Généré le'}
                    </span>
                    <span className="font-mono font-bold text-white">
                      {new Date(statement.generatedAt).toLocaleString('fr-TN')}
                    </span>
                  </div>
                </div>

                {/* Period Summary vs Overall Account Balance */}
                <div className="space-y-3">
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                    <div className="erp-glass-card p-3.5 rounded-2xl">
                      <span className="text-[10px] font-bold text-violet-300/70 uppercase block">
                        {isAr ? 'عدد المشتريات (الفترة)' : 'Achats (Période)'}
                      </span>
                      <span className="font-mono text-xl font-black text-white mt-1 block">
                        {statement.periodSummary.purchasesCount}
                      </span>
                    </div>

                    <div className="erp-glass-card p-3.5 rounded-2xl">
                      <span className="text-[10px] font-bold text-violet-300/70 uppercase block">
                        {isAr ? 'الكميات المشتراة' : 'Quantités Achetées'}
                      </span>
                      <div className="mt-1 space-y-0.5">
                        {statement.periodSummary.totalOlivesKg > 0 && (
                          <span className="font-mono text-sm font-black text-white block">
                            {statement.periodSummary.totalOlivesKg.toLocaleString()}{' '}
                            {isAr ? 'كغ زيتون' : 'KG Olives'}
                          </span>
                        )}
                        {statement.periodSummary.totalOilLitres > 0 && (
                          <span className="font-mono text-sm font-black text-amber-300 block">
                            {statement.periodSummary.totalOilLitres.toLocaleString()}{' '}
                            {isAr ? 'ل زيت' : 'L Huile'}
                          </span>
                        )}
                        {statement.periodSummary.totalOlivesKg === 0 &&
                          statement.periodSummary.totalOilLitres === 0 && (
                            <span className="font-mono text-lg font-black text-violet-300/45 block">
                              0
                            </span>
                          )}
                      </div>
                    </div>

                    <div className="erp-glass-card p-3.5 rounded-2xl">
                      <span className="text-[10px] font-bold text-violet-300/70 uppercase block">
                        {isAr ? 'إجمالي المشتريات (الفترة)' : 'Total Achats (Période)'}
                      </span>
                      <span className="font-mono text-xl font-black text-white mt-1 block">
                        {statement.periodSummary.totalAmountTnd.toFixed(3)}{' '}
                        <span className="text-xs font-normal text-violet-300/70">{cur}</span>
                      </span>
                    </div>

                    <div className="erp-glass-card p-3.5 rounded-2xl bg-emerald-500/[0.08] border-emerald-400/25">
                      <span className="text-[10px] font-bold text-emerald-300 uppercase block">
                        {isAr ? 'المدفوع للمزود (الفترة)' : 'Total Payé (Période)'}
                      </span>
                      <span className="font-mono text-xl font-black text-emerald-200 mt-1 block">
                        {statement.periodSummary.totalPaidTnd.toFixed(3)}{' '}
                        <span className="text-xs font-normal text-emerald-300/80">{cur}</span>
                      </span>
                    </div>

                    <div
                      className={`erp-glass-card p-3.5 rounded-2xl ${
                        statement.periodSummary.totalOutstandingTnd > 0.001
                          ? 'bg-rose-500/[0.08] border-rose-400/25'
                          : 'bg-emerald-500/[0.08] border-emerald-400/25'
                      }`}
                    >
                      <span
                        className={`text-[10px] font-bold uppercase block ${
                          statement.periodSummary.totalOutstandingTnd > 0.001
                            ? 'text-rose-300'
                            : 'text-emerald-300'
                        }`}
                      >
                        {isAr ? 'المستحق للمزود (الفترة)' : 'Reste Dû (Période)'}
                      </span>
                      <span
                        className={`font-mono text-xl font-black mt-1 block ${
                          statement.periodSummary.totalOutstandingTnd > 0.001
                            ? 'text-rose-200'
                            : 'text-emerald-200'
                        }`}
                      >
                        {statement.periodSummary.totalOutstandingTnd.toFixed(3)}{' '}
                        <span className="text-xs font-normal">{cur}</span>
                      </span>
                    </div>
                  </div>

                  {/* Overall Account Balance Banner */}
                  <div className="bg-[#1c1730]/95 border border-violet-400/25 text-white p-4 rounded-2xl flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 block">
                        {isAr
                          ? 'الرصيد الإجمالي العام المستحق للمزود (كل الفترات)'
                          : 'Solde Global du Compte Fournisseur (Toutes Périodes)'}
                      </span>
                      <p className="text-xs text-violet-200/75 mt-0.5">
                        {isAr
                          ? `${statement.overallSummary.purchasesCount} عملية شراء · الإجمالي: ${statement.overallSummary.totalAmountTnd.toFixed(3)} ${cur} · المدفوع: ${statement.overallSummary.totalPaidTnd.toFixed(3)} ${cur}`
                          : `${statement.overallSummary.purchasesCount} achat(s) au total · Acheté : ${statement.overallSummary.totalAmountTnd.toFixed(3)} TND · Payé : ${statement.overallSummary.totalPaidTnd.toFixed(3)} TND`}
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      {startDate && statement.previousPurchases.length > 0 && (
                        <div className="text-end border-e border-violet-300/20 pe-4">
                          <span className="text-[10px] text-violet-300/65 block">
                            {isAr ? 'رصيد ما قبل الفترة' : 'Solde Antérieur'}
                          </span>
                          <span className="font-mono text-sm font-bold text-amber-300">
                            {statement.previousPeriodOutstandingTnd.toFixed(3)} {cur}
                          </span>
                        </div>
                      )}
                      <div className="text-end">
                        <span className="text-[10px] text-violet-300/65 uppercase block">
                          {isAr ? 'المبلغ الإجمالي المستحق للمزود' : 'Total Restant Dû au Fournisseur'}
                        </span>
                        <span
                          className={`font-mono text-xl font-black ${
                            statement.overallSummary.totalOutstandingTnd > 0.001
                              ? 'text-rose-300'
                              : 'text-emerald-300'
                          }`}
                        >
                          {statement.overallSummary.totalOutstandingTnd.toFixed(3)} {cur}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Purchases Table */}
                <div className="erp-glass-surface rounded-2xl overflow-hidden">
                  <div className="px-4 py-3 bg-[#1c1730]/80 border-b border-violet-300/12 flex items-center justify-between">
                    <h4 className="font-bold text-white text-xs uppercase tracking-wider">
                      {isAr
                        ? `تفاصيل المشتريات خلال الفترة (${statement.purchases.length})`
                        : `Achats Fournisseur sur la Période (${statement.purchases.length})`}
                    </h4>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-start">
                      <thead className="bg-[#251f3f]/90 text-violet-200/80 font-bold border-b border-violet-300/12 uppercase text-[10px]">
                        <tr>
                          <th className="p-3">{isAr ? 'رقم الوصل' : 'N° Document'}</th>
                          <th className="p-3">{isAr ? 'التاريخ' : 'Date'}</th>
                          <th className="p-3">{isAr ? 'المنتج / الوصف' : 'Description Produit'}</th>
                          <th className="p-3 text-end">{isAr ? 'الكمية' : 'Quantité'}</th>
                          <th className="p-3 text-end">{isAr ? 'سعر الوحدة' : 'Prix Unit.'}</th>
                          <th className="p-3 text-end">{isAr ? 'المبلغ الجملي' : 'Total Achat'}</th>
                          <th className="p-3 text-end">{isAr ? 'المدفوع' : 'Déjà Payé'}</th>
                          <th className="p-3 text-end">{isAr ? 'المتبقي' : 'Reste Dû'}</th>
                          <th className="p-3 text-center">{isAr ? 'الحالة' : 'Statut'}</th>
                          <th className="p-3 text-end">{isAr ? 'الإجراءات' : 'Actions'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-violet-300/8">
                        {statement.purchases.length === 0 ? (
                          <tr>
                            <td colSpan={10} className="p-8 text-center text-violet-300/50 italic">
                              {isAr
                                ? 'لا توجد مشتريات لهذا المزود في الفترة المحددة.'
                                : 'Aucun achat trouvé pour ce fournisseur sur la période sélectionnée.'}
                            </td>
                          </tr>
                        ) : (
                          statement.purchases.map((line) => {
                            const isExpanded = !!expandedPurchaseIds[line.purchase.id];
                            return (
                              <React.Fragment key={line.purchase.id}>
                                <tr className="hover:bg-violet-400/[0.06] transition-colors">
                                  <td className="p-3 font-mono font-bold text-white">
                                    {line.purchase.doc_number}
                                  </td>
                                  <td className="p-3 font-mono text-violet-200/75 whitespace-nowrap">
                                    {formatDateDisplay(line.isoDate)}
                                  </td>
                                  <td className="p-3">
                                    <span className="font-bold text-white block">
                                      {isAr ? line.productDescriptionAr : line.productDescriptionFr}
                                    </span>
                                    {line.purchase.notes && (
                                      <span className="text-[10px] text-violet-300/55 block">
                                        {line.purchase.notes}
                                      </span>
                                    )}
                                  </td>
                                  <td className="p-3 text-end font-mono font-bold text-white">
                                    {line.quantity.toLocaleString()}{' '}
                                    {isAr ? line.unitLabelAr : line.unitLabelFr}
                                  </td>
                                  <td className="p-3 text-end font-mono text-violet-200/75">
                                    {line.unitPriceTnd.toFixed(3)}
                                  </td>
                                  <td className="p-3 text-end font-mono font-bold text-white">
                                    {line.totalAmountTnd.toFixed(3)} {cur}
                                  </td>
                                  <td className="p-3 text-end font-mono font-bold text-emerald-300">
                                    {line.paidAmountTnd.toFixed(3)} {cur}
                                  </td>
                                  <td
                                    className={`p-3 text-end font-mono font-black ${
                                      line.remainingAmountTnd > 0.001
                                        ? 'text-rose-300'
                                        : 'text-violet-300/45'
                                    }`}
                                  >
                                    {line.remainingAmountTnd.toFixed(3)} {cur}
                                  </td>
                                  <td className="p-3 text-center">
                                    {renderStatusBadge(line.paymentStatus)}
                                  </td>
                                  <td className="p-3 text-end">
                                    <div className="inline-flex items-center gap-1.5">
                                      {line.payments.length > 0 && (
                                        <button
                                          type="button"
                                          onClick={() => toggleExpand(line.purchase.id)}
                                          className="px-2 py-1 bg-white/[0.06] hover:bg-white/[0.12] border border-violet-300/15 text-violet-100 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                        >
                                          {isExpanded ? (
                                            <ChevronUp className="w-3 h-3" />
                                          ) : (
                                            <ChevronDown className="w-3 h-3" />
                                          )}
                                          <span>({line.payments.length})</span>
                                        </button>
                                      )}

                                      <button
                                        type="button"
                                        onClick={() => onOpenPurchasePaymentModal(line.purchase)}
                                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                                          canPay && line.remainingAmountTnd > 0.001
                                            ? 'bg-emerald-600/90 hover:bg-emerald-500 text-white'
                                            : 'bg-white/[0.06] hover:bg-white/[0.12] text-violet-100 border border-violet-300/18'
                                        }`}
                                      >
                                        {canPay && line.remainingAmountTnd > 0.001 ? (
                                          <>
                                            <DollarSign className="w-3 h-3" />
                                            <span>{isAr ? 'دفع' : 'Payer'}</span>
                                          </>
                                        ) : (
                                          <>
                                            <Eye className="w-3 h-3" />
                                            <span>{isAr ? 'التفاصيل' : 'Détails'}</span>
                                          </>
                                        )}
                                      </button>

                                      {onPrintPurchase && (
                                        <button
                                          type="button"
                                          onClick={() => onPrintPurchase(line.purchase)}
                                          className="p-1.5 bg-white/[0.06] hover:bg-white/[0.12] text-violet-100 rounded-full border border-violet-300/18 cursor-pointer"
                                          title={isAr ? 'طباعة الوصل' : 'Imprimer A4'}
                                        >
                                          <Printer className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                                {isExpanded && line.payments.length > 0 && (
                                  <tr className="bg-[#151126]/70">
                                    <td colSpan={10} className="px-6 py-2.5">
                                      <div className="space-y-1">
                                        <span className="text-[10px] font-bold uppercase text-violet-300/65 block">
                                          {isAr ? 'تفاصيل الدفعات للمزود:' : 'Détail des règlements :'}
                                        </span>
                                        {line.payments.map((p) => (
                                          <div
                                            key={p.id}
                                            className="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-[#1c1730]/90 px-3 py-1.5 rounded-lg border border-violet-300/12"
                                          >
                                            <div className="flex items-center gap-2">
                                              <span className="font-mono text-violet-300/70">
                                                {formatDateDisplay(p.payment_date)}
                                              </span>
                                              <span className="font-semibold text-white">
                                                {formatPaymentModeLabel(p.payment_mode, lang)}
                                              </span>
                                              {p.reference && (
                                                <span className="font-mono text-[10px] text-violet-300/60">
                                                  ({p.reference})
                                                </span>
                                              )}
                                              {p.notes && (
                                                <span className="text-[10px] text-violet-300/50">
                                                  — {p.notes}
                                                </span>
                                              )}
                                            </div>
                                            <span className="font-mono font-bold text-emerald-300">
                                              {Number(p.amount_tnd).toFixed(3)} {cur}
                                            </span>
                                          </div>
                                        ))}
                                      </div>
                                    </td>
                                  </tr>
                                )}
                              </React.Fragment>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Previous Transactions Section */}
                {startDate && statement.previousPurchases.length > 0 && (
                  <div className="erp-glass-card rounded-2xl border-amber-400/25 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setShowPreviousPurchases((v) => !v)}
                      className="w-full px-4 py-3 bg-amber-500/12 hover:bg-amber-500/20 flex items-center justify-between text-xs font-bold text-amber-200 transition cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <History className="w-4 h-4 text-amber-300" />
                        <span>
                          {isAr
                            ? `المشتريات السابقة (قبل ${formatDateDisplay(startDate)}): ${statement.previousPurchases.length} عملية · المتبقي: ${statement.previousPeriodOutstandingTnd.toFixed(3)} ${cur}`
                            : `Transactions antérieures (avant le ${formatDateDisplay(startDate)}) : ${statement.previousPurchases.length} achat(s) · Solde antérieur : ${statement.previousPeriodOutstandingTnd.toFixed(3)} TND`}
                        </span>
                      </div>
                      {showPreviousPurchases ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>

                    {showPreviousPurchases && (
                      <div className="overflow-x-auto border-t border-amber-400/20">
                        <table className="w-full text-xs text-start">
                          <thead className="bg-[#251f3f]/90 text-violet-200/80 font-bold text-[10px] uppercase">
                            <tr>
                              <th className="p-2.5">{isAr ? 'رقم الوصل' : 'N° Document'}</th>
                              <th className="p-2.5">{isAr ? 'التاريخ' : 'Date'}</th>
                              <th className="p-2.5">{isAr ? 'المنتج' : 'Produit'}</th>
                              <th className="p-2.5 text-end">{isAr ? 'الكمية' : 'Quantité'}</th>
                              <th className="p-2.5 text-end">{isAr ? 'الإجمالي' : 'Total'}</th>
                              <th className="p-2.5 text-end">{isAr ? 'المدفوع' : 'Payé'}</th>
                              <th className="p-2.5 text-end">{isAr ? 'المتبقي' : 'Reste'}</th>
                              <th className="p-2.5 text-center">{isAr ? 'الحالة' : 'Statut'}</th>
                              <th className="p-2.5 text-end">{isAr ? 'إجراء' : 'Action'}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-violet-300/8">
                            {statement.previousPurchases.map((line) => (
                              <tr key={line.purchase.id} className="hover:bg-violet-400/[0.06]">
                                <td className="p-2.5 font-mono font-bold text-white">
                                  {line.purchase.doc_number}
                                </td>
                                <td className="p-2.5 font-mono text-violet-300/65">
                                  {formatDateDisplay(line.isoDate)}
                                </td>
                                <td className="p-2.5 text-violet-100/85">
                                  {isAr ? line.productDescriptionAr : line.productDescriptionFr}
                                </td>
                                <td className="p-2.5 text-end font-mono text-white">
                                  {line.quantity.toLocaleString()}{' '}
                                  {isAr ? line.unitLabelAr : line.unitLabelFr}
                                </td>
                                <td className="p-2.5 text-end font-mono text-white">
                                  {line.totalAmountTnd.toFixed(3)} {cur}
                                </td>
                                <td className="p-2.5 text-end font-mono text-emerald-300">
                                  {line.paidAmountTnd.toFixed(3)} {cur}
                                </td>
                                <td className="p-2.5 text-end font-mono font-bold text-rose-300">
                                  {line.remainingAmountTnd.toFixed(3)} {cur}
                                </td>
                                <td className="p-2.5 text-center">
                                  {renderStatusBadge(line.paymentStatus)}
                                </td>
                                <td className="p-2.5 text-end">
                                  <button
                                    type="button"
                                    onClick={() => onOpenPurchasePaymentModal(line.purchase)}
                                    className="px-2.5 py-0.5 bg-violet-500/20 hover:bg-violet-500/35 border border-violet-400/25 text-white rounded-full text-[10px] font-bold cursor-pointer"
                                  >
                                    {canPay && line.remainingAmountTnd > 0.001
                                      ? isAr
                                        ? 'دفع'
                                        : 'Payer'
                                      : isAr
                                      ? 'التفاصيل'
                                      : 'Détails'}
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Off-screen PDF-safe A4 Sheet (pure inline RGB/HEX monochrome B&W, html2canvas-safe) */}
      {statement && (
        <div
          style={{
            position: 'fixed',
            left: '-99999px',
            top: 0,
            width: '760px',
            pointerEvents: 'none',
          }}
        >
          <div
            id="supplier-statement-pdf-sheet"
            dir={isAr ? 'rtl' : 'ltr'}
            style={{
              backgroundColor: '#ffffff',
              color: '#000000',
              fontFamily: "'Plus Jakarta Sans', Arial, sans-serif",
              padding: '24px',
              fontSize: '11px',
              lineHeight: '1.45',
            }}
          >
            <PdfStatementHeader
              settings={settings}
              category={isAr ? 'كشف مالي' : 'État Fournisseur'}
              title={isAr ? 'كشف حساب المزود' : 'RELEVÉ DE COMPTE FOURNISSEUR'}
              arabicSubtitle="كشف حساب المزود المفصل"
              generatedAt={statement.generatedAt}
              lang={lang}
            />

            <div
              style={{
                backgroundColor: '#fafafa',
                border: '1px solid #d4d4d8',
                padding: '10px 12px',
                marginBottom: '12px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div>
                <div style={{ fontSize: '9px', fontWeight: 700, textTransform: 'uppercase', color: '#71717a' }}>
                  {isAr ? 'المزود / الفلاح' : 'Fournisseur'}
                </div>
                <div style={{ fontWeight: 900, fontSize: '12px', color: '#000000' }}>
                  {statement.supplier.name}
                </div>
                <div style={{ color: '#52525b', fontSize: '10px', fontFamily: 'monospace' }}>
                  {statement.supplier.phone || '-'}
                </div>
              </div>
              <div style={{ textAlign: isAr ? 'left' : 'right' }}>
                <div style={{ fontSize: '9px', fontWeight: 700, textTransform: 'uppercase', color: '#71717a' }}>
                  {isAr ? 'الفترة المختارة' : 'Période sélectionnée'}
                </div>
                <div style={{ fontWeight: 800, fontFamily: 'monospace', color: '#000000' }}>
                  {periodRangeText}
                </div>
              </div>
            </div>

            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                marginBottom: '12px',
                fontSize: '10px',
              }}
            >
              <tbody>
                <tr style={{ backgroundColor: '#ffffff' }}>
                  <td style={{ border: '1px solid #d4d4d8', padding: '7px' }}>
                    <div style={{ fontSize: '8.5px', color: '#71717a', fontWeight: 700, textTransform: 'uppercase' }}>
                      {isAr ? 'المشتريات' : 'Achats'}
                    </div>
                    <strong style={{ fontSize: '12px', fontFamily: 'monospace' }}>
                      {statement.periodSummary.purchasesCount}
                    </strong>
                  </td>
                  <td style={{ border: '1px solid #d4d4d8', padding: '7px' }}>
                    <div style={{ fontSize: '8.5px', color: '#71717a', fontWeight: 700, textTransform: 'uppercase' }}>
                      {isAr ? 'إجمالي المشتريات' : 'Total Achats'}
                    </div>
                    <strong style={{ fontSize: '12px', fontFamily: 'monospace' }}>
                      {statement.periodSummary.totalAmountTnd.toFixed(3)} {cur}
                    </strong>
                  </td>
                  <td style={{ border: '1px solid #d4d4d8', padding: '7px' }}>
                    <div style={{ fontSize: '8.5px', color: '#71717a', fontWeight: 700, textTransform: 'uppercase' }}>
                      {isAr ? 'المدفوع' : 'Payé'}
                    </div>
                    <strong style={{ fontSize: '12px', fontFamily: 'monospace' }}>
                      {statement.periodSummary.totalPaidTnd.toFixed(3)} {cur}
                    </strong>
                  </td>
                  <td style={{ border: '2px solid #000000', padding: '7px', backgroundColor: '#f4f4f5' }}>
                    <div style={{ fontSize: '8.5px', color: '#000000', fontWeight: 800, textTransform: 'uppercase' }}>
                      {isAr ? 'المتبقي (الفترة)' : 'Reste (Période)'}
                    </div>
                    <strong style={{ fontSize: '12px', fontFamily: 'monospace', fontWeight: 900 }}>
                      {statement.periodSummary.totalOutstandingTnd.toFixed(3)} {cur}
                    </strong>
                  </td>
                </tr>
                <tr style={{ backgroundColor: '#f4f4f5', color: '#000000' }}>
                  <td colSpan={4} style={{ border: '2px solid #000000', padding: '8px 10px', fontWeight: 900, fontSize: '11px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span>
                        {isAr
                          ? 'الرصيد الإجمالي العام المستحق للمزود (كل الفترات):'
                          : 'SOLDE GLOBAL DÛ AU FOURNISSEUR (Toutes périodes) :'}
                      </span>
                      <span style={{ fontFamily: 'monospace', fontSize: '12px' }}>
                        {statement.overallSummary.totalOutstandingTnd.toFixed(3)} {cur}
                      </span>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>

            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '9.5px', border: '1px solid #a1a1aa' }}>
              <thead>
                <tr style={{ backgroundColor: '#f4f4f5', color: '#000000', borderBottom: '2px solid #000000' }}>
                  <th style={{ border: '1px solid #d4d4d8', padding: '5px', textAlign: isAr ? 'right' : 'left', fontWeight: 800, fontSize: '8.5px', textTransform: 'uppercase' }}>
                    {isAr ? 'رقم الوصل' : 'N° Doc'}
                  </th>
                  <th style={{ border: '1px solid #d4d4d8', padding: '5px', textAlign: isAr ? 'right' : 'left', fontWeight: 800, fontSize: '8.5px', textTransform: 'uppercase' }}>
                    {isAr ? 'التاريخ' : 'Date'}
                  </th>
                  <th style={{ border: '1px solid #d4d4d8', padding: '5px', textAlign: isAr ? 'right' : 'left', fontWeight: 800, fontSize: '8.5px', textTransform: 'uppercase' }}>
                    {isAr ? 'المنتج' : 'Produit'}
                  </th>
                  <th style={{ border: '1px solid #d4d4d8', padding: '5px', textAlign: isAr ? 'left' : 'right', fontWeight: 800, fontSize: '8.5px', textTransform: 'uppercase' }}>
                    {isAr ? 'الكمية' : 'Qté'}
                  </th>
                  <th style={{ border: '1px solid #d4d4d8', padding: '5px', textAlign: isAr ? 'left' : 'right', fontWeight: 800, fontSize: '8.5px', textTransform: 'uppercase' }}>
                    {isAr ? 'س.و' : 'P.U'}
                  </th>
                  <th style={{ border: '1px solid #d4d4d8', padding: '5px', textAlign: isAr ? 'left' : 'right', fontWeight: 800, fontSize: '8.5px', textTransform: 'uppercase' }}>
                    {isAr ? 'الإجمالي' : 'Total'}
                  </th>
                  <th style={{ border: '1px solid #d4d4d8', padding: '5px', textAlign: isAr ? 'left' : 'right', fontWeight: 800, fontSize: '8.5px', textTransform: 'uppercase' }}>
                    {isAr ? 'المدفوع' : 'Payé'}
                  </th>
                  <th style={{ border: '1px solid #d4d4d8', padding: '5px', textAlign: isAr ? 'left' : 'right', fontWeight: 800, fontSize: '8.5px', textTransform: 'uppercase' }}>
                    {isAr ? 'المتبقي' : 'Reste'}
                  </th>
                  <th style={{ border: '1px solid #d4d4d8', padding: '5px', textAlign: 'center', fontWeight: 800, fontSize: '8.5px', textTransform: 'uppercase' }}>
                    {isAr ? 'الحالة' : 'Statut'}
                  </th>
                </tr>
              </thead>
              <tbody>
                {statement.purchases.map((line, idx) => (
                  <tr key={line.purchase.id} style={{ backgroundColor: idx % 2 === 1 ? '#fafafa' : '#ffffff' }}>
                    <td style={{ border: '1px solid #d4d4d8', padding: '5px', fontWeight: 700, fontFamily: 'monospace' }}>
                      {line.purchase.doc_number}
                    </td>
                    <td style={{ border: '1px solid #d4d4d8', padding: '5px', fontFamily: 'monospace' }}>
                      {formatDateDisplay(line.isoDate)}
                    </td>
                    <td style={{ border: '1px solid #d4d4d8', padding: '5px' }}>
                      {isAr ? line.productDescriptionAr : line.productDescriptionFr}
                    </td>
                    <td style={{ border: '1px solid #d4d4d8', padding: '5px', textAlign: isAr ? 'left' : 'right', fontFamily: 'monospace' }}>
                      {line.quantity.toLocaleString()} {isAr ? line.unitLabelAr : line.unitLabelFr}
                    </td>
                    <td style={{ border: '1px solid #d4d4d8', padding: '5px', textAlign: isAr ? 'left' : 'right', fontFamily: 'monospace' }}>
                      {line.unitPriceTnd.toFixed(3)}
                    </td>
                    <td style={{ border: '1px solid #d4d4d8', padding: '5px', textAlign: isAr ? 'left' : 'right', fontFamily: 'monospace' }}>
                      {line.totalAmountTnd.toFixed(3)} {cur}
                    </td>
                    <td style={{ border: '1px solid #d4d4d8', padding: '5px', textAlign: isAr ? 'left' : 'right', fontFamily: 'monospace' }}>
                      {line.paidAmountTnd.toFixed(3)} {cur}
                    </td>
                    <td style={{ border: '1px solid #d4d4d8', padding: '5px', textAlign: isAr ? 'left' : 'right', fontWeight: 800, fontFamily: 'monospace' }}>
                      {line.remainingAmountTnd.toFixed(3)} {cur}
                    </td>
                    <td style={{ border: '1px solid #d4d4d8', padding: '5px', textAlign: 'center', fontWeight: 800, fontSize: '8.5px', textTransform: 'uppercase' }}>
                      {formatPaymentStatusLabel(line.paymentStatus, lang)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <PdfStatementFooter
              settings={settings}
              partyRoleFr="Signature du Fournisseur"
              partyRoleAr="توقيع المزود"
              lang={lang}
            />
          </div>
        </div>
      )}
    </div>
  );
};
