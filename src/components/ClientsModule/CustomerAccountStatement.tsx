import React, { useMemo, useState } from 'react';
import {
  X,
  Search,
  Printer,
  FileSpreadsheet,
  FileDown,
  Share2,
  Calendar,
  User,
  DollarSign,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  History,
  RefreshCw,
} from 'lucide-react';
import { AppSettings, Party } from '../../types/stock';
import { OliveReception, ReceptionPayment } from '../../types/production';
import {
  Language,
  formatPaymentModeLabel,
  formatPaymentStatusLabel,
} from '../../lib/i18n';
import { getLocalTodayIsoDate } from '../../lib/dateUtils';
import {
  CustomerAccountStatementData,
  buildAllCustomersOverview,
  buildCustomerAccountStatement,
} from '../../lib/statements';
import { exportCustomerStatementToExcel } from '../../lib/export';
import {
  downloadReceiptPDF,
  shareNatively,
  shareViaWhatsApp,
} from '../../services/receiptShare';
import { PdfStatementHeader, PdfStatementFooter } from '../Documents/PdfStatementChrome';

interface CustomerAccountStatementProps {
  parties: Party[];
  receptions: OliveReception[];
  receptionPayments: ReceptionPayment[];
  settings: AppSettings;
  initialPartyId?: string | null;
  canPay?: boolean;
  canExport?: boolean;
  lang: Language;
  onClose: () => void;
  onOpenPaymentModal: (reception: OliveReception) => void;
  onPrintStatement: (statement: CustomerAccountStatementData) => void;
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

export const CustomerAccountStatement: React.FC<CustomerAccountStatementProps> = ({
  parties,
  receptions,
  receptionPayments,
  settings,
  initialPartyId,
  canPay = false,
  canExport = false,
  lang,
  onClose,
  onOpenPaymentModal,
  onPrintStatement,
}) => {
  const isAr = lang === 'ar';
  const cur = isAr ? 'د.ت' : 'TND';
  const unitKg = isAr ? 'كغ' : 'KG';

  const customersOverview = useMemo(
    () => buildAllCustomersOverview(parties, receptions, receptionPayments),
    [parties, receptions, receptionPayments]
  );

  const [selectedPartyId, setSelectedPartyId] = useState<string>(() => {
    if (initialPartyId && parties.some((p) => p.id === initialPartyId)) {
      return initialPartyId;
    }
    return parties[0]?.id || '';
  });

  const [customerSearch, setCustomerSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [expandedReceptionIds, setExpandedReceptionIds] = useState<Record<string, boolean>>({});
  const [showPreviousTransactions, setShowPreviousTransactions] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customersOverview;
    return customersOverview.filter(
      (c) =>
        c.party.name.toLowerCase().includes(q) ||
        c.party.code.toLowerCase().includes(q) ||
        (c.party.phone || '').toLowerCase().includes(q)
    );
  }, [customersOverview, customerSearch]);

  const selectedParty = useMemo(
    () => parties.find((p) => p.id === selectedPartyId) || parties[0] || null,
    [parties, selectedPartyId]
  );

  const statement = useMemo(() => {
    if (!selectedParty) return null;
    return buildCustomerAccountStatement({
      party: selectedParty,
      receptions,
      receptionPayments,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
    });
  }, [selectedParty, receptions, receptionPayments, startDate, endDate]);

  const toggleExpand = (id: string) => {
    setExpandedReceptionIds((prev) => ({ ...prev, [id]: !prev[id] }));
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

  const buildShareText = (stmt: CustomerAccountStatementData): string => {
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
📄 *كشف حساب الحريف*
👤 *الحريف:* ${stmt.party.name} (${stmt.party.code})
📅 *الفترة:* ${periodLabel}
━━━━━━━━━━━━━━━━━━━━
🧾 عدد الوصولات (الفترة): ${stmt.periodSummary.receiptsCount}
⚖️ الكمية (الفترة): ${stmt.periodSummary.totalQuantityKg.toLocaleString()} كغ
💰 الإجمالي (الفترة): ${stmt.periodSummary.totalAmountTnd.toFixed(3)} د.ت
✅ المدفوع (الفترة): ${stmt.periodSummary.totalPaidTnd.toFixed(3)} د.ت
⚠️ المتبقي (الفترة): ${stmt.periodSummary.totalOutstandingTnd.toFixed(3)} د.ت
📌 *الرصيد الإجمالي العام للحساب:* ${stmt.overallSummary.totalOutstandingTnd.toFixed(3)} د.ت`;
    }

    return `🫒 *${settings.company_name}*
📄 *RELEVÉ DE COMPTE CLIENT*
👤 *Client :* ${stmt.party.name} (${stmt.party.code})
📅 *Période :* ${periodLabel}
━━━━━━━━━━━━━━━━━━━━
🧾 Bons (Période) : ${stmt.periodSummary.receiptsCount}
⚖️ Quantité reçue : ${stmt.periodSummary.totalQuantityKg.toLocaleString()} KG
💰 Total Facturé : ${stmt.periodSummary.totalAmountTnd.toFixed(3)} TND
✅ Déjà Payé : ${stmt.periodSummary.totalPaidTnd.toFixed(3)} TND
⚠️ Reste Impayé (Période) : ${stmt.periodSummary.totalOutstandingTnd.toFixed(3)} TND
📌 *Solde Global du Compte :* ${stmt.overallSummary.totalOutstandingTnd.toFixed(3)} TND`;
  };

  const handleExportPdf = async () => {
    if (!statement || isExportingPdf) return;
    setIsExportingPdf(true);
    setFeedbackMsg(null);
    try {
      const safeName = statement.party.name.replace(/[^\w\u0600-\u06FF]+/g, '_');
      const filename = `Releve_Client_${safeName}_${getLocalTodayIsoDate()}.pdf`;
      await downloadReceiptPDF('customer-statement-pdf-sheet', filename);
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
      const safeName = statement.party.name.replace(/[^\w\u0600-\u06FF]+/g, '_');
      const filename = `Releve_Client_${safeName}_${getLocalTodayIsoDate()}.pdf`;
      const shared = await shareNatively(
        text,
        `${settings.company_name} - ${statement.party.name}`,
        null,
        filename
      );
      if (!shared) {
        shareViaWhatsApp(text, statement.party.phone || undefined);
      }
    } finally {
      setIsSharing(false);
    }
  };

  const renderStatusBadge = (status: 'PAYE' | 'PARTIEL' | 'IMPAYE') => {
    if (status === 'PAYE') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-400/25">
          <CheckCircle2 className="w-3 h-3" />
          {formatPaymentStatusLabel(status, lang)}
        </span>
      );
    }
    if (status === 'PARTIEL') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-400/25">
          <Clock className="w-3 h-3" />
          {formatPaymentStatusLabel(status, lang)}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-300 border border-rose-400/25">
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
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
    >
      <div className="erp-glass-surface rounded-3xl shadow-2xl w-full max-w-7xl max-h-[94vh] flex flex-col overflow-hidden">
        {/* Top Modal Bar */}
        <div className="bg-[#1c1730]/95 border-b border-violet-300/12 text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/30 text-amber-300 flex items-center justify-center font-bold">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-extrabold text-sm sm:text-base leading-tight text-white">
                {isAr ? 'كشف حساب الحريف — وصولات الزيتون' : 'Relevé de Compte Client'}
              </h2>
              <p className="text-[11px] text-amber-300/90 font-medium">
                {isAr
                  ? 'متابعة جميع الوصولات، المدفوعات والمبالغ المتبقية حسب الفترة'
                  : 'Suivi détaillé des bons de réception, règlements partiels et soldes clients'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {statement && (
              <>
                <button
                  type="button"
                  onClick={() => onPrintStatement(statement)}
                  className="px-3.5 py-1.5 bg-white/[0.06] hover:bg-white/[0.14] text-violet-100 rounded-full text-xs font-bold flex items-center gap-1.5 border border-violet-300/18 transition cursor-pointer"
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
                      className="px-3.5 py-1.5 bg-rose-600/90 hover:bg-rose-500 disabled:opacity-50 text-white rounded-full text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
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
                        exportCustomerStatementToExcel(statement, settings.company_name, lang)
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
              className="p-1.5 hover:bg-white/[0.1] rounded-xl text-violet-300/70 hover:text-white transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body: Left Customer List + Right Statement */}
        <div className="flex-1 overflow-hidden flex flex-col lg:flex-row">
          {/* Customer Directory Sidebar */}
          <div className="w-full lg:w-72 xl:w-80 bg-[#151126]/85 border-b lg:border-b-0 lg:border-e border-violet-300/12 flex flex-col max-h-60 lg:max-h-none shrink-0">
            <div className="p-3 border-b border-violet-300/12 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold text-violet-200/80 uppercase tracking-wider">
                  {isAr
                    ? `قائمة الحرفاء (${customersOverview.length})`
                    : `Clients (${customersOverview.length})`}
                </span>
              </div>
              <div className="relative">
                <Search
                  className={`w-3.5 h-3.5 text-violet-300/60 absolute top-1/2 -translate-y-1/2 ${
                    isAr ? 'right-3' : 'left-3'
                  }`}
                />
                <input
                  type="text"
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  placeholder={isAr ? 'بحث عن حريف...' : 'Rechercher un client...'}
                  className={`w-full py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400 ${
                    isAr ? 'pr-8 pl-2.5' : 'pl-8 pr-2.5'
                  }`}
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-violet-300/8">
              {filteredCustomers.length === 0 ? (
                <div className="p-4 text-center text-xs text-violet-300/55 italic">
                  {isAr ? 'لا يوجد حريف مطابق.' : 'Aucun client trouvé.'}
                </div>
              ) : (
                filteredCustomers.map((entry) => {
                  const isSelected = selectedParty?.id === entry.party.id;
                  return (
                    <button
                      type="button"
                      key={entry.party.id}
                      onClick={() => {
                        setSelectedPartyId(entry.party.id);
                        setShowPreviousTransactions(false);
                      }}
                      className={`w-full p-3 text-start transition flex items-start justify-between gap-2 cursor-pointer ${
                        isSelected
                          ? 'bg-violet-500/20 border-s-4 border-violet-400'
                          : 'hover:bg-violet-400/[0.06]'
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="font-bold text-xs text-white block truncate">
                          {entry.party.name}
                        </span>
                        <span className="text-[10px] font-mono text-violet-300/70 block">
                          {entry.party.code}
                          {entry.party.phone ? ` · ${entry.party.phone}` : ''}
                        </span>
                        <span className="text-[10px] text-violet-300/55 block mt-0.5">
                          {entry.receiptsCount}{' '}
                          {isAr ? 'وصل استلام' : 'bon(s) de réception'}
                        </span>
                      </div>
                      <div className="text-end shrink-0">
                        {entry.totalOutstandingTnd > 0.001 ? (
                          <span className="inline-block px-2 py-0.5 rounded-full bg-rose-500/15 border border-rose-400/25 font-mono tabular-nums text-[10px] font-black text-rose-300">
                            {entry.totalOutstandingTnd.toFixed(3)} {cur}
                          </span>
                        ) : (
                          <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/25 font-mono text-[10px] font-bold text-emerald-300">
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
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-[#120f1d]/70">
            {feedbackMsg && (
              <div className="p-3 bg-emerald-500/15 border border-emerald-400/25 rounded-xl text-xs text-emerald-200 font-semibold flex items-center justify-between">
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
                  <label className="block text-[10px] font-bold text-violet-300/75 uppercase mb-1 flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    <span>{isAr ? 'من تاريخ' : 'Date de début'}</span>
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="px-2.5 py-1.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-mono font-semibold text-white focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-violet-300/75 uppercase mb-1 flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    <span>{isAr ? 'إلى تاريخ' : 'Date de fin'}</span>
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="px-2.5 py-1.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-mono font-semibold text-white focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => applyPreset('ALL')}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition cursor-pointer ${
                    !startDate && !endDate
                      ? 'erp-pill-cta text-white border-transparent'
                      : 'bg-white/[0.06] text-violet-200 border-violet-300/18 hover:bg-white/[0.12]'
                  }`}
                >
                  {isAr ? 'الكل' : 'Toutes dates'}
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('THIS_MONTH')}
                  className="px-3 py-1.5 rounded-full text-[11px] font-bold bg-white/[0.06] text-violet-200 border border-violet-300/18 hover:bg-white/[0.12] transition cursor-pointer"
                >
                  {isAr ? 'هذا الشهر' : 'Ce mois'}
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('LAST_30')}
                  className="px-3 py-1.5 rounded-full text-[11px] font-bold bg-white/[0.06] text-violet-200 border border-violet-300/18 hover:bg-white/[0.12] transition cursor-pointer"
                >
                  {isAr ? 'آخر 30 يوماً' : '30 derniers jours'}
                </button>
              </div>
            </div>

            {!statement ? (
              <div className="erp-glass-card p-10 rounded-2xl text-center text-sm text-violet-200/75">
                {isAr
                  ? 'يرجى اختيار حريف لعرض كشف حسابه.'
                  : 'Veuillez sélectionner un client pour afficher son relevé.'}
              </div>
            ) : (
              <>
                {/* Company & Customer Statement Header */}
                <div className="erp-glass-card p-5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black uppercase tracking-wider text-amber-300">
                        {settings.company_name}
                      </span>
                      <span className="text-violet-300/40">•</span>
                      <span className="text-xs text-violet-200/75">{settings.address}</span>
                    </div>
                    <h3 className="text-lg font-black text-white mt-1">
                      {statement.party.name}{' '}
                      <span className="text-xs font-mono font-bold text-violet-300/75">
                        ({statement.party.code})
                      </span>
                    </h3>
                    <p className="text-xs text-violet-200/75 mt-0.5">
                      {statement.party.phone
                        ? `${isAr ? 'الهاتف:' : 'Tél:'} ${statement.party.phone} · `
                        : ''}
                      {isAr ? 'الفترة:' : 'Période :'} <strong className="text-white">{periodRangeText}</strong>
                    </p>
                  </div>
                  <div className="text-start sm:text-end text-xs text-violet-200/75">
                    <span className="block text-[10px] uppercase font-bold text-violet-300/60">
                      {isAr ? 'تاريخ الإصدار' : 'Généré le'}
                    </span>
                    <span className="font-mono font-bold text-white">
                      {new Date(statement.generatedAt).toLocaleString('fr-TN')}
                    </span>
                  </div>
                </div>

                {/* Period Summary vs Overall Account Balance */}
                <div className="space-y-3">
                  {/* Period Financial Summary */}
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                    <div className="erp-glass-card p-3.5 rounded-2xl">
                      <span className="text-[10px] font-bold text-violet-300/70 uppercase block">
                        {isAr ? 'عدد الوصولات (الفترة)' : 'Bons (Période)'}
                      </span>
                      <span className="font-mono tabular-nums text-xl font-black text-white mt-1 block">
                        {statement.periodSummary.receiptsCount}
                      </span>
                    </div>

                    <div className="erp-glass-card p-3.5 rounded-2xl">
                      <span className="text-[10px] font-bold text-violet-300/70 uppercase block">
                        {isAr ? 'الكمية المستلمة' : 'Quantité Reçue'}
                      </span>
                      <span className="font-mono tabular-nums text-xl font-black text-white mt-1 block">
                        {statement.periodSummary.totalQuantityKg.toLocaleString()}{' '}
                        <span className="text-xs font-normal text-violet-300/65">{unitKg}</span>
                      </span>
                    </div>

                    <div className="erp-glass-card p-3.5 rounded-2xl">
                      <span className="text-[10px] font-bold text-violet-300/70 uppercase block">
                        {isAr ? 'إجمالي الفترة' : 'Total Période'}
                      </span>
                      <span className="font-mono tabular-nums text-xl font-black text-white mt-1 block">
                        {statement.periodSummary.totalAmountTnd.toFixed(3)}{' '}
                        <span className="text-xs font-normal text-violet-300/65">{cur}</span>
                      </span>
                    </div>

                    <div className="bg-emerald-500/[0.08] p-3.5 rounded-2xl border border-emerald-400/25">
                      <span className="text-[10px] font-bold text-emerald-300 uppercase block">
                        {isAr ? 'المدفوع (الفترة)' : 'Total Payé (Période)'}
                      </span>
                      <span className="font-mono tabular-nums text-xl font-black text-emerald-300 mt-1 block">
                        {statement.periodSummary.totalPaidTnd.toFixed(3)}{' '}
                        <span className="text-xs font-normal text-emerald-200/70">{cur}</span>
                      </span>
                    </div>

                    <div
                      className={`p-3.5 rounded-2xl border ${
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
                        {isAr ? 'الرصيد المتبقي (الفترة)' : 'Solde Période Impayé'}
                      </span>
                      <span
                        className={`font-mono tabular-nums text-xl font-black mt-1 block ${
                          statement.periodSummary.totalOutstandingTnd > 0.001
                            ? 'text-rose-300'
                            : 'text-emerald-300'
                        }`}
                      >
                        {statement.periodSummary.totalOutstandingTnd.toFixed(3)}{' '}
                        <span className="text-xs font-normal">{cur}</span>
                      </span>
                    </div>
                  </div>

                  {/* Overall Account Balance Banner */}
                  <div className="bg-gradient-to-r from-[#241c42]/95 via-[#1f1938]/95 to-[#2b1f4c]/95 border border-violet-300/20 text-white p-4 rounded-2xl flex flex-wrap items-center justify-between gap-4 shadow-lg">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 block">
                        {isAr
                          ? 'الرصيد الإجمالي العام للحساب (جميع الفترات)'
                          : 'Solde Global du Compte (Toutes Périodes Confondues)'}
                      </span>
                      <p className="text-xs text-violet-200/80 mt-0.5">
                        {isAr
                          ? `${statement.overallSummary.receiptsCount} وصل إجمالي · إجمالي الفواتير: ${statement.overallSummary.totalAmountTnd.toFixed(3)} ${cur} · المدفوع: ${statement.overallSummary.totalPaidTnd.toFixed(3)} ${cur}`
                          : `${statement.overallSummary.receiptsCount} bon(s) au total · Facturé : ${statement.overallSummary.totalAmountTnd.toFixed(3)} TND · Encaissé : ${statement.overallSummary.totalPaidTnd.toFixed(3)} TND`}
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      {startDate && statement.previousReceipts.length > 0 && (
                        <div className="text-end border-e border-violet-300/20 pe-4">
                          <span className="text-[10px] text-violet-300/75 block">
                            {isAr ? 'رصيد ما قبل الفترة' : 'Solde Antérieur'}
                          </span>
                          <span className="font-mono tabular-nums text-sm font-bold text-amber-300">
                            {statement.previousPeriodOutstandingTnd.toFixed(3)} {cur}
                          </span>
                        </div>
                      )}
                      <div className="text-end">
                        <span className="text-[10px] text-violet-300/75 uppercase block">
                          {isAr ? 'المتبقي الكلي على الحريف' : 'Solde Global Restant Dû'}
                        </span>
                        <span
                          className={`font-mono tabular-nums text-xl font-black ${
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

                {/* Receipts Table */}
                <div className="erp-glass-surface rounded-2xl overflow-hidden">
                  <div className="px-4 py-3 bg-[#1c1730]/90 border-b border-violet-300/12 flex items-center justify-between">
                    <h4 className="font-bold text-white text-xs uppercase tracking-wider">
                      {isAr
                        ? `وصولات الاستلام خلال الفترة (${statement.receipts.length})`
                        : `Bons de Réception sur la Période (${statement.receipts.length})`}
                    </h4>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-start">
                      <thead className="bg-[#251f3f]/90 text-violet-200/80 font-bold border-b border-violet-300/12 uppercase text-[10px]">
                        <tr>
                          <th className="p-3">{isAr ? 'رقم الوصل' : 'N° Bon'}</th>
                          <th className="p-3">{isAr ? 'التاريخ والتوقيت' : 'Date & Heure'}</th>
                          <th className="p-3 text-end">{isAr ? 'الكمية (كغ)' : 'Quantité (KG)'}</th>
                          <th className="p-3 text-end">{isAr ? 'المبلغ الجملي' : 'Montant Total'}</th>
                          <th className="p-3 text-end">{isAr ? 'المدفوع' : 'Déjà Payé'}</th>
                          <th className="p-3 text-end">{isAr ? 'المتبقي' : 'Reste Impayé'}</th>
                          <th className="p-3 text-center">{isAr ? 'الحالة' : 'Statut'}</th>
                          <th className="p-3 text-end">{isAr ? 'الإجراءات' : 'Actions'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-violet-300/8">
                        {statement.receipts.length === 0 ? (
                          <tr>
                            <td colSpan={8} className="p-8 text-center text-violet-300/55 italic">
                              {isAr
                                ? 'لا توجد وصولات استلام لهذا الحريف في الفترة المحددة.'
                                : 'Aucun bon de réception trouvé pour ce client sur la période sélectionnée.'}
                            </td>
                          </tr>
                        ) : (
                          statement.receipts.map((line) => {
                            const isExpanded = !!expandedReceptionIds[line.reception.id];
                            return (
                              <React.Fragment key={line.reception.id}>
                                <tr className="hover:bg-violet-400/[0.06] transition-colors">
                                  <td className="p-3 font-mono font-bold text-white">
                                    {line.reception.ticket_number}
                                  </td>
                                  <td className="p-3 font-mono text-violet-200/75 whitespace-nowrap">
                                    {line.dateTimeDisplay}
                                  </td>
                                  <td className="p-3 text-end font-mono tabular-nums font-bold text-violet-100">
                                    {line.netWeightKg.toLocaleString()} {unitKg}
                                  </td>
                                  <td className="p-3 text-end font-mono tabular-nums font-bold text-white">
                                    {line.totalAmountTnd.toFixed(3)} {cur}
                                  </td>
                                  <td className="p-3 text-end font-mono tabular-nums font-bold text-emerald-300">
                                    {line.paidAmountTnd.toFixed(3)} {cur}
                                  </td>
                                  <td
                                    className={`p-3 text-end font-mono tabular-nums font-black ${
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
                                          onClick={() => toggleExpand(line.reception.id)}
                                          className="px-2.5 py-1 bg-white/[0.06] hover:bg-white/[0.14] border border-violet-300/18 text-violet-100 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                        >
                                          {isExpanded ? (
                                            <ChevronUp className="w-3 h-3" />
                                          ) : (
                                            <ChevronDown className="w-3 h-3" />
                                          )}
                                          <span>
                                            {isAr
                                              ? `الدفعات (${line.payments.length})`
                                              : `Paiements (${line.payments.length})`}
                                          </span>
                                        </button>
                                      )}
                                      {canPay && line.remainingAmountTnd > 0.001 && (
                                        <button
                                          type="button"
                                          onClick={() => onOpenPaymentModal(line.reception)}
                                          className="px-3 py-1 bg-emerald-600/90 hover:bg-emerald-500 text-white rounded-full text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                        >
                                          <DollarSign className="w-3 h-3" />
                                          <span>{isAr ? 'خلاص' : 'Encaisser'}</span>
                                        </button>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                                {isExpanded && line.payments.length > 0 && (
                                  <tr className="bg-[#151126]/85">
                                    <td colSpan={8} className="px-6 py-2.5">
                                      <div className="space-y-1.5">
                                        <span className="text-[10px] font-bold uppercase text-violet-300/70 block">
                                          {isAr ? 'تفاصيل الدفعات:' : 'Détail des encaissements :'}
                                        </span>
                                        {line.payments.map((p) => (
                                          <div
                                            key={p.id}
                                            className="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-[#1e1934]/90 px-3 py-1.5 rounded-xl border border-violet-300/15"
                                          >
                                            <div className="flex items-center gap-2">
                                              <span className="font-mono text-violet-200/75">
                                                {formatDateDisplay(p.payment_date)}
                                              </span>
                                              <span className="font-semibold text-white">
                                                {formatPaymentModeLabel(p.payment_mode, lang)}
                                              </span>
                                              {p.reference && (
                                                <span className="font-mono text-[10px] text-violet-300/65">
                                                  ({p.reference})
                                                </span>
                                              )}
                                            </div>
                                            <span className="font-mono tabular-nums font-bold text-emerald-300">
                                              +{Number(p.amount_tnd).toFixed(3)} {cur}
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

                {/* Previous Transactions Section when startDate filters out earlier receipts */}
                {startDate && statement.previousReceipts.length > 0 && (
                  <div className="erp-glass-surface rounded-2xl border-amber-400/25 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setShowPreviousTransactions((v) => !v)}
                      className="w-full px-4 py-3 bg-amber-500/10 hover:bg-amber-500/15 flex items-center justify-between text-xs font-bold text-amber-200 transition cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <History className="w-4 h-4 text-amber-300" />
                        <span>
                          {isAr
                            ? `الوصولات السابقة (قبل ${formatDateDisplay(startDate)}): ${statement.previousReceipts.length} وصل · المتبقي: ${statement.previousPeriodOutstandingTnd.toFixed(3)} ${cur}`
                            : `Transactions antérieures (avant le ${formatDateDisplay(startDate)}) : ${statement.previousReceipts.length} bon(s) · Solde antérieur : ${statement.previousPeriodOutstandingTnd.toFixed(3)} TND`}
                        </span>
                      </div>
                      {showPreviousTransactions ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>

                    {showPreviousTransactions && (
                      <div className="overflow-x-auto border-t border-amber-400/20">
                        <table className="w-full text-xs text-start">
                          <thead className="bg-[#251f3f]/90 text-violet-200/80 font-bold text-[10px] uppercase">
                            <tr>
                              <th className="p-2.5">{isAr ? 'رقم الوصل' : 'N° Bon'}</th>
                              <th className="p-2.5">{isAr ? 'التاريخ' : 'Date'}</th>
                              <th className="p-2.5 text-end">{isAr ? 'الكمية' : 'Quantité'}</th>
                              <th className="p-2.5 text-end">{isAr ? 'الإجمالي' : 'Total'}</th>
                              <th className="p-2.5 text-end">{isAr ? 'المدفوع' : 'Payé'}</th>
                              <th className="p-2.5 text-end">{isAr ? 'المتبقي' : 'Reste'}</th>
                              <th className="p-2.5 text-center">{isAr ? 'الحالة' : 'Statut'}</th>
                              <th className="p-2.5 text-end">{isAr ? 'إجراء' : 'Action'}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-violet-300/8">
                            {statement.previousReceipts.map((line) => (
                              <tr key={line.reception.id} className="hover:bg-violet-400/[0.06]">
                                <td className="p-2.5 font-mono font-bold text-white">
                                  {line.reception.ticket_number}
                                </td>
                                <td className="p-2.5 font-mono text-violet-200/75">
                                  {line.dateTimeDisplay}
                                </td>
                                <td className="p-2.5 text-end font-mono tabular-nums text-violet-100">
                                  {line.netWeightKg.toLocaleString()} {unitKg}
                                </td>
                                <td className="p-2.5 text-end font-mono tabular-nums text-white">
                                  {line.totalAmountTnd.toFixed(3)} {cur}
                                </td>
                                <td className="p-2.5 text-end font-mono tabular-nums text-emerald-300">
                                  {line.paidAmountTnd.toFixed(3)} {cur}
                                </td>
                                <td className="p-2.5 text-end font-mono tabular-nums font-bold text-rose-300">
                                  {line.remainingAmountTnd.toFixed(3)} {cur}
                                </td>
                                <td className="p-2.5 text-center">
                                  {renderStatusBadge(line.paymentStatus)}
                                </td>
                                <td className="p-2.5 text-end">
                                  {canPay && line.remainingAmountTnd > 0.001 && (
                                    <button
                                      type="button"
                                      onClick={() => onOpenPaymentModal(line.reception)}
                                      className="px-2.5 py-0.5 bg-emerald-600/90 hover:bg-emerald-500 text-white rounded-full text-[10px] font-bold cursor-pointer"
                                    >
                                      {isAr ? 'خلاص' : 'Encaisser'}
                                    </button>
                                  )}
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
            id="customer-statement-pdf-sheet"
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
              category={isAr ? 'كشف مالي' : 'État Financier'}
              title={isAr ? 'كشف حساب الحريف — العصر' : 'RELEVÉ DE COMPTE CLIENT'}
              arabicSubtitle="كشف حساب الحريف المفصل"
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
                  {isAr ? 'الحريف / الفلاح' : 'Client / Producteur'}
                </div>
                <div style={{ fontWeight: 900, fontSize: '12px', color: '#000000' }}>
                  {statement.party.name} ({statement.party.code})
                </div>
                <div style={{ color: '#52525b', fontSize: '10px', fontFamily: 'monospace' }}>
                  {statement.party.phone || '-'}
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
                      {isAr ? 'الوصولات' : 'Bons'}
                    </div>
                    <strong style={{ fontSize: '12px', fontFamily: 'monospace' }}>
                      {statement.periodSummary.receiptsCount}
                    </strong>
                  </td>
                  <td style={{ border: '1px solid #d4d4d8', padding: '7px' }}>
                    <div style={{ fontSize: '8.5px', color: '#71717a', fontWeight: 700, textTransform: 'uppercase' }}>
                      {isAr ? 'الكمية' : 'Quantité'}
                    </div>
                    <strong style={{ fontSize: '12px', fontFamily: 'monospace' }}>
                      {statement.periodSummary.totalQuantityKg.toLocaleString()} {unitKg}
                    </strong>
                  </td>
                  <td style={{ border: '1px solid #d4d4d8', padding: '7px' }}>
                    <div style={{ fontSize: '8.5px', color: '#71717a', fontWeight: 700, textTransform: 'uppercase' }}>
                      {isAr ? 'إجمالي الفترة' : 'Total Période'}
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
                  <td colSpan={5} style={{ border: '2px solid #000000', padding: '8px 10px', fontWeight: 900, fontSize: '11px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span>
                        {isAr
                          ? 'الرصيد الإجمالي العام للحساب (كل الفترات):'
                          : 'SOLDE GLOBAL DU COMPTE (Toutes périodes) :'}
                      </span>
                      <span style={{ fontFamily: 'monospace', fontSize: '12px' }}>
                        {statement.overallSummary.totalOutstandingTnd.toFixed(3)} {cur}
                      </span>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>

            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '10px', border: '1px solid #a1a1aa' }}>
              <thead>
                <tr style={{ backgroundColor: '#f4f4f5', color: '#000000', borderBottom: '2px solid #000000' }}>
                  <th style={{ border: '1px solid #d4d4d8', padding: '6px', textAlign: isAr ? 'right' : 'left', fontWeight: 800, fontSize: '9px', textTransform: 'uppercase' }}>
                    {isAr ? 'رقم الوصل' : 'N° Bon'}
                  </th>
                  <th style={{ border: '1px solid #d4d4d8', padding: '6px', textAlign: isAr ? 'right' : 'left', fontWeight: 800, fontSize: '9px', textTransform: 'uppercase' }}>
                    {isAr ? 'التاريخ والتوقيت' : 'Date & Heure'}
                  </th>
                  <th style={{ border: '1px solid #d4d4d8', padding: '6px', textAlign: isAr ? 'left' : 'right', fontWeight: 800, fontSize: '9px', textTransform: 'uppercase' }}>
                    {isAr ? 'الكمية (كغ)' : 'Quantité (KG)'}
                  </th>
                  <th style={{ border: '1px solid #d4d4d8', padding: '6px', textAlign: isAr ? 'left' : 'right', fontWeight: 800, fontSize: '9px', textTransform: 'uppercase' }}>
                    {isAr ? 'الإجمالي' : 'Total'}
                  </th>
                  <th style={{ border: '1px solid #d4d4d8', padding: '6px', textAlign: isAr ? 'left' : 'right', fontWeight: 800, fontSize: '9px', textTransform: 'uppercase' }}>
                    {isAr ? 'المدفوع' : 'Payé'}
                  </th>
                  <th style={{ border: '1px solid #d4d4d8', padding: '6px', textAlign: isAr ? 'left' : 'right', fontWeight: 800, fontSize: '9px', textTransform: 'uppercase' }}>
                    {isAr ? 'المتبقي' : 'Reste'}
                  </th>
                  <th style={{ border: '1px solid #d4d4d8', padding: '6px', textAlign: 'center', fontWeight: 800, fontSize: '9px', textTransform: 'uppercase' }}>
                    {isAr ? 'الحالة' : 'Statut'}
                  </th>
                </tr>
              </thead>
              <tbody>
                {statement.receipts.map((line, idx) => (
                  <tr key={line.reception.id} style={{ backgroundColor: idx % 2 === 1 ? '#fafafa' : '#ffffff' }}>
                    <td style={{ border: '1px solid #d4d4d8', padding: '5px', fontWeight: 700, fontFamily: 'monospace' }}>
                      {line.reception.ticket_number}
                    </td>
                    <td style={{ border: '1px solid #d4d4d8', padding: '5px', fontFamily: 'monospace' }}>
                      {line.dateTimeDisplay}
                    </td>
                    <td style={{ border: '1px solid #d4d4d8', padding: '5px', textAlign: isAr ? 'left' : 'right', fontFamily: 'monospace' }}>
                      {line.netWeightKg.toLocaleString()} {unitKg}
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
                    <td style={{ border: '1px solid #d4d4d8', padding: '5px', textAlign: 'center', fontWeight: 800, fontSize: '9px', textTransform: 'uppercase' }}>
                      {formatPaymentStatusLabel(line.paymentStatus, lang)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <PdfStatementFooter
              settings={settings}
              partyRoleFr="Signature du Client / Producteur"
              partyRoleAr="توقيع الحريف / الفلاح"
              lang={lang}
            />
          </div>
        </div>
      )}
    </div>
  );
};
