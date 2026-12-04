import React, { useMemo, useState } from 'react';
import { SalesVoucher, SalesVoucherPayment, PaymentStatus } from '../../types/production';
import { Language, formatPaymentModeLabel, formatPaymentStatusLabel } from '../../lib/i18n';
import {
  buildSalesCustomerStatementLine,
  normalizeSalesCustomerKey,
} from '../../lib/statements';
import {
  Plus,
  Printer,
  Search,
  CheckCircle2,
  Clock,
  Eye,
  X,
  FileSpreadsheet,
  Receipt,
  Calendar,
  FileText,
  DollarSign,
  AlertTriangle,
} from 'lucide-react';

interface SalesVouchersListProps {
  vouchers: SalesVoucher[];
  voucherPayments?: SalesVoucherPayment[];
  legacyPayeFallback?: boolean;
  canCreate: boolean;
  canPay: boolean;
  canExport: boolean;
  lang: Language;
  onNewVoucher: () => void;
  onMarkAsPaid: (voucherId: string) => Promise<void>;
  onRecordPayment?: (voucher: SalesVoucher) => void;
  onOpenCustomerStatement?: (customerKey?: string) => void;
  onPrintA4: (voucher: SalesVoucher) => void;
  onPrintTicket: (voucher: SalesVoucher) => void;
  onExportExcel: () => void;
}

export const SalesVouchersList: React.FC<SalesVouchersListProps> = ({
  vouchers,
  voucherPayments = [],
  legacyPayeFallback = false,
  canCreate,
  canPay,
  canExport,
  lang,
  onNewVoucher,
  onMarkAsPaid,
  onRecordPayment,
  onOpenCustomerStatement,
  onPrintA4,
  onPrintTicket,
  onExportExcel,
}) => {
  const isAr = lang === 'ar';
  const cur = isAr ? 'د.ت' : 'TND';

  const [searchTerm, setSearchTerm] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | PaymentStatus>('ALL');
  const [selectedVoucherId, setSelectedVoucherId] = useState<string | null>(null);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const enrichedLines = useMemo(
    () =>
      vouchers.map((v) =>
        buildSalesCustomerStatementLine(v, voucherPayments, { legacyPayeFallback })
      ),
    [vouchers, voucherPayments, legacyPayeFallback]
  );

  const selectedLine = useMemo(
    () =>
      selectedVoucherId
        ? enrichedLines.find((l) => l.voucher.id === selectedVoucherId) || null
        : null,
    [enrichedLines, selectedVoucherId]
  );

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return enrichedLines.filter((line) => {
      const v = line.voucher;
      if (statusFilter !== 'ALL' && line.paymentStatus !== statusFilter) return false;
      if (dateFilter && line.isoDate !== dateFilter) return false;
      if (!q) return true;
      const matchesMeta =
        (v.doc_number || '').toLowerCase().includes(q) ||
        (v.client_name || '').toLowerCase().includes(q) ||
        (v.client_phone || '').toLowerCase().includes(q) ||
        (v.client_id_number || '').toLowerCase().includes(q) ||
        (v.tax_id || '').toLowerCase().includes(q) ||
        (v.date || '').toLowerCase().includes(q);
      const matchesItems = (v.items || []).some((it) =>
        (it.designation || '').toLowerCase().includes(q)
      );
      return matchesMeta || matchesItems;
    });
  }, [enrichedLines, searchTerm, dateFilter, statusFilter]);

  const stats = useMemo(() => {
    const totalCount = enrichedLines.length;
    const totalAmount = enrichedLines.reduce((s, l) => s + l.totalAmountTnd, 0);
    const paidAmount = enrichedLines.reduce((s, l) => s + l.paidAmountTnd, 0);
    const unpaidAmount = enrichedLines.reduce((s, l) => s + l.remainingAmountTnd, 0);
    return { totalCount, totalAmount, paidAmount, unpaidAmount };
  }, [enrichedLines]);

  const handlePayClick = async (voucher: SalesVoucher) => {
    if (voucher.payment_status === 'PAYE' || payingId === voucher.id) return;
    setActionError(null);
    setPayingId(voucher.id);
    try {
      await onMarkAsPaid(voucher.id);
    } catch (err: any) {
      setActionError(err?.message || 'Erreur lors de la validation du paiement.');
    } finally {
      setPayingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-white tracking-tight flex items-center gap-2.5">
            <Receipt className="w-6 h-6 text-violet-400" />
            <span>{isAr ? 'وصولات البيع' : 'Bons de Vente'}</span>
          </h2>
          <p className="text-sm text-violet-200/70 mt-0.5">
            {isAr
              ? 'إدارة وصولات البيع المستقلة عن المخزون — متابعة الدفعات الجزئية والكلية وكشوفات الحرفاء'
              : 'Gestion des bons de vente indépendants du stock — encaissements directs/partiels en Caisse et relevés clients'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onOpenCustomerStatement && (
            <button
              type="button"
              onClick={() => onOpenCustomerStatement()}
              className="flex items-center gap-2 px-4 py-2.5 bg-white/[0.06] hover:bg-white/[0.12] text-amber-300 border border-violet-300/20 rounded-full font-black text-xs shadow-sm transition-colors cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              <span>{isAr ? 'كشف حساب الحريف' : 'Relevé de Compte Client'}</span>
            </button>
          )}
          {canExport && (
            <button
              type="button"
              onClick={onExportExcel}
              className="flex items-center gap-2 px-4 py-2.5 bg-white/[0.06] hover:bg-white/[0.12] text-violet-100 border border-violet-300/20 rounded-full font-bold text-xs shadow-sm transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
              <span>{isAr ? 'تصدير إكسل' : 'Export Excel'}</span>
            </button>
          )}
          {canCreate && (
            <button
              type="button"
              onClick={onNewVoucher}
              className="erp-pill-cta flex items-center gap-2 px-5 py-2.5 text-white rounded-full font-black text-sm transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isAr ? 'وصل بيع جديد' : 'Nouveau Bon de Vente'}</span>
            </button>
          )}
        </div>
      </div>

      {actionError && (
        <div className="p-3 bg-rose-500/15 border border-rose-400/30 rounded-xl text-xs font-bold text-rose-200">
          {actionError}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="erp-glass-card p-4 rounded-2xl">
          <div className="text-[11px] font-black uppercase text-violet-300/75">
            {isAr ? 'عدد الوصولات' : 'Nombre de Bons'}
          </div>
          <div className="text-2xl font-black text-white mt-1 font-mono tabular-nums">
            {stats.totalCount}
          </div>
          <div className="text-[11px] text-violet-300/50 mt-0.5">
            {isAr ? 'السجل الكامل' : 'Historique complet'}
          </div>
        </div>
        <div className="erp-glass-card p-4 rounded-2xl">
          <div className="text-[11px] font-black uppercase text-violet-300/75">
            {isAr ? 'المبلغ الجملي' : 'Montant Global'}
          </div>
          <div className="text-2xl font-black text-white mt-1 font-mono tabular-nums">
            {stats.totalAmount.toFixed(3)}{' '}
            <span className="text-xs font-bold text-violet-300/70">{cur}</span>
          </div>
          <div className="text-[11px] text-violet-300/50 mt-0.5">
            {isAr ? 'مجموع الوصولات الصادرة' : 'Total émis'}
          </div>
        </div>
        <div className="erp-glass-card p-4 rounded-2xl border-emerald-400/25 bg-emerald-500/[0.08]">
          <div className="text-[11px] font-black uppercase text-emerald-300">
            {isAr ? 'المبلغ المستخلص (خالص)' : 'Encaissé (Reçu)'}
          </div>
          <div className="text-2xl font-black text-emerald-200 mt-1 font-mono tabular-nums">
            {stats.paidAmount.toFixed(3)}{' '}
            <span className="text-xs font-bold text-emerald-300/80">{cur}</span>
          </div>
          <div className="text-[11px] text-emerald-300/70 mt-0.5">
            {isAr ? 'مضاف إلى الصندوق' : 'Crédité dans la Caisse'}
          </div>
        </div>
        <div className="erp-glass-card p-4 rounded-2xl border-amber-400/25 bg-amber-500/[0.08]">
          <div className="text-[11px] font-black uppercase text-amber-300">
            {isAr ? 'قيد الانتظار (غير خالص)' : 'Reste à Encaisser'}
          </div>
          <div className="text-2xl font-black text-amber-200 mt-1 font-mono tabular-nums">
            {stats.unpaidAmount.toFixed(3)}{' '}
            <span className="text-xs font-bold text-amber-300/80">{cur}</span>
          </div>
          <div className="text-[11px] text-amber-300/70 mt-0.5">
            {isAr ? 'المتبقي للتحصيل' : 'Créances ventes en attente'}
          </div>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="erp-glass-card p-4 rounded-2xl flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="relative flex-1">
          <Search
            className={`w-4 h-4 text-violet-300/60 ${
              isAr ? 'right-3.5' : 'left-3.5'
            } absolute top-1/2 -translate-y-1/2`}
          />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={
              isAr
                ? 'بحث برقم الوصل، اسم الحريف، الهاتف، بطاقة التعريف أو الصنف...'
                : 'Rechercher par N° bon (BON-VTE...), nom du client, téléphone, ID ou article...'
            }
            className={`w-full ${
              isAr ? 'pr-10 pl-4' : 'pl-10 pr-4'
            } py-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-sm font-medium text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400`}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl px-3 py-1.5">
            <Calendar className="w-4 h-4 text-violet-300/70" />
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="bg-transparent text-xs font-bold text-white focus:outline-none"
            />
            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter('')}
                className="text-violet-300/60 hover:text-white cursor-pointer"
                title={isAr ? 'مسح التاريخ' : 'Effacer la date'}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center bg-[#120f1e]/90 border border-violet-300/15 p-1 rounded-xl">
            {(['ALL', 'IMPAYE', 'PARTIEL', 'PAYE'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  statusFilter === st
                    ? 'bg-[#2c2548] text-white border border-violet-400/25 shadow-sm'
                    : 'text-violet-200/70 hover:text-white'
                }`}
              >
                {isAr
                  ? st === 'ALL'
                    ? 'الكل'
                    : st === 'IMPAYE'
                    ? 'غير خالصة'
                    : st === 'PARTIEL'
                    ? 'جزئية'
                    : 'خالصة'
                  : st === 'ALL'
                  ? 'Tous'
                  : st === 'IMPAYE'
                  ? 'Non payés'
                  : st === 'PARTIEL'
                  ? 'Partiels'
                  : 'Payés'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* History Table */}
      <div className="erp-glass-surface rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className={`w-full ${isAr ? 'text-right' : 'text-left'} border-collapse`}>
            <thead>
              <tr className="bg-[#251f3f]/90 border-b border-violet-300/12 text-[11px] font-black uppercase tracking-wider text-violet-200/80">
                <th className="py-3.5 px-4">{isAr ? 'رقم الوصل والتاريخ' : 'N° Bon & Date'}</th>
                <th className="py-3.5 px-4">{isAr ? 'الحريف' : 'Client'}</th>
                <th className="py-3.5 px-4">{isAr ? 'المواد / الأصناف' : 'Articles'}</th>
                <th className={`py-3.5 px-4 ${isAr ? 'text-left' : 'text-right'}`}>
                  {isAr ? 'المبلغ الجملي' : 'Montant & Solde'}
                </th>
                <th className="py-3.5 px-4 text-center">{isAr ? 'الحالة' : 'Statut'}</th>
                <th className={`py-3.5 px-4 ${isAr ? 'text-left' : 'text-right'}`}>
                  {isAr ? 'الإجراءات' : 'Actions'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-violet-300/8 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-violet-300/50 font-medium">
                    {isAr ? 'لم يتم العثور على أي وصل بيع.' : 'Aucun bon de vente trouvé.'}
                  </td>
                </tr>
              ) : (
                filtered.map((line) => {
                  const v = line.voucher;
                  const isPaid = line.paymentStatus === 'PAYE';
                  const isPartial = line.paymentStatus === 'PARTIEL';
                  const itemsSummary = (v.items || [])
                    .map((it) => `${it.designation} (x${it.quantity})`)
                    .join(', ');
                  return (
                    <tr key={v.id} className="hover:bg-violet-400/[0.06] transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-mono font-black text-white text-xs">
                          {v.doc_number}
                        </div>
                        <div className="text-xs text-violet-300/60 font-semibold mt-0.5">{v.date}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          {onOpenCustomerStatement ? (
                            <button
                              type="button"
                              onClick={() =>
                                onOpenCustomerStatement(normalizeSalesCustomerKey(v.client_name))
                              }
                              className="font-bold text-white hover:text-violet-300 hover:underline text-start cursor-pointer"
                              title={
                                isAr ? 'فتح كشف حساب هذا الحريف' : 'Ouvrir le relevé de ce client'
                              }
                            >
                              {v.client_name}
                            </button>
                          ) : (
                            <span className="font-bold text-white">{v.client_name}</span>
                          )}
                        </div>
                        <div className="text-xs text-violet-300/60 flex flex-wrap gap-x-2">
                          {v.client_phone && (
                            <span>
                              {isAr ? 'الهاتف:' : 'Tél:'} {v.client_phone}
                            </span>
                          )}
                          {v.client_id_number && (
                            <span>
                              {isAr ? 'ب.ت.و:' : 'ID:'} {v.client_id_number}
                            </span>
                          )}
                          {v.tax_id && (
                            <span>
                              {isAr ? 'المعرّف الجبائي:' : 'MF:'} {v.tax_id}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 max-w-xs">
                        <div
                          className="text-xs font-medium text-violet-100/85 truncate"
                          title={itemsSummary}
                        >
                          {itemsSummary || '-'}
                        </div>
                        <div className="text-[11px] text-violet-300/50">
                          {isAr
                            ? `${(v.items || []).length} صنف`
                            : `${(v.items || []).length} article${
                                (v.items || []).length > 1 ? 's' : ''
                              }`}
                        </div>
                      </td>
                      <td
                        className={`py-3.5 px-4 ${
                          isAr ? 'text-left' : 'text-right'
                        } font-black text-white font-mono tabular-nums`}
                      >
                        <div>
                          {line.totalAmountTnd.toFixed(3)}{' '}
                          <span className="text-xs font-bold text-violet-300/70">{cur}</span>
                        </div>
                        {(isPartial || (!isPaid && line.paidAmountTnd > 0.001)) && (
                          <div className="text-[10px] font-mono mt-0.5 space-x-1.5">
                            <span className="text-emerald-300">
                              {isAr ? 'مدفوع:' : 'Payé:'} {line.paidAmountTnd.toFixed(3)}
                            </span>
                            <span className="text-rose-300">
                              · {isAr ? 'متبقي:' : 'Reste:'} {line.remainingAmountTnd.toFixed(3)}
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        {isPaid ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black bg-emerald-500/15 text-emerald-300 border border-emerald-400/25">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{formatPaymentStatusLabel('PAYE', lang)}</span>
                          </span>
                        ) : isPartial ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black bg-amber-500/15 text-amber-300 border border-amber-400/25">
                            <Clock className="w-3.5 h-3.5" />
                            <span>{formatPaymentStatusLabel('PARTIEL', lang)}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black bg-rose-500/15 text-rose-300 border border-rose-400/25">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>{formatPaymentStatusLabel('IMPAYE', lang)}</span>
                          </span>
                        )}
                      </td>
                      <td className={`py-3.5 px-4 ${isAr ? 'text-left' : 'text-right'}`}>
                        <div className="inline-flex items-center justify-end gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => setSelectedVoucherId(v.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white/[0.06] hover:bg-white/[0.12] border border-violet-300/15 text-violet-100 rounded-full text-xs font-bold transition-colors cursor-pointer"
                            title={isAr ? 'معاينة التفاصيل' : 'Consulter les détails'}
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{isAr ? 'التفاصيل' : 'Détails'}</span>
                          </button>

                          {!isPaid && canPay && onRecordPayment && (
                            <button
                              type="button"
                              onClick={() => onRecordPayment(v)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-amber-500/90 hover:bg-amber-400 text-slate-950 rounded-full text-xs font-black shadow-xs transition-colors cursor-pointer"
                              title={
                                isAr
                                  ? 'تسجيل دفعة جزئية أو كلية'
                                  : 'Enregistrer un paiement partiel ou total'
                              }
                            >
                              <DollarSign className="w-3.5 h-3.5" />
                              <span>{isAr ? 'دفعة' : 'Régler'}</span>
                            </button>
                          )}

                          {!isPaid && canPay && (
                            <button
                              type="button"
                              disabled={payingId === v.id}
                              onClick={() => handlePayClick(v)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-600/90 hover:bg-emerald-500 text-white rounded-full text-xs font-black shadow-sm transition-colors disabled:opacity-50 cursor-pointer"
                              title={
                                isAr
                                  ? 'تأكيد خلاص الباقي وإضافة المبلغ للصندوق'
                                  : 'Solder immédiatement et créditer la Caisse'
                              }
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>
                                {payingId === v.id
                                  ? isAr
                                    ? 'جاري التأكيد...'
                                    : 'Validation...'
                                  : isAr
                                  ? 'خالص'
                                  : 'Payée'}
                              </span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => onPrintA4(v)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white/[0.06] hover:bg-white/[0.12] text-violet-100 border border-violet-300/18 rounded-full text-xs font-bold transition-colors cursor-pointer"
                            title={isAr ? 'طباعة A4' : 'Imprimer format A4'}
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>A4</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onPrintTicket(v)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-violet-500/20 hover:bg-violet-500/30 border border-violet-400/25 text-violet-100 rounded-full text-xs font-bold transition-colors cursor-pointer"
                            title={isAr ? 'طباعة تذكرة' : 'Imprimer Ticket'}
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>{isAr ? 'تذكرة' : 'Ticket'}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Voucher Details Modal */}
      {selectedLine && (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="erp-glass-surface rounded-3xl w-full max-w-2xl overflow-hidden my-auto">
            <div className="bg-[#1c1730]/95 text-white px-6 py-4 border-b border-violet-300/12 flex items-center justify-between">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-violet-300 font-bold">
                  {isAr ? 'تفاصيل وصل البيع' : 'Détails du Bon de Vente'}
                </div>
                <h3 className="text-lg font-black font-mono text-white">
                  {selectedLine.voucher.doc_number}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedVoucherId(null)}
                className="p-2 text-violet-300/70 hover:text-white hover:bg-white/[0.08] rounded-xl cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-[#151126]/80 p-4 rounded-2xl border border-violet-300/12 text-xs">
                <div>
                  <span className="text-violet-300/60 uppercase font-bold block">
                    {isAr ? 'الحريف' : 'Client'}
                  </span>
                  <span className="font-black text-white text-sm">
                    {selectedLine.voucher.client_name}
                  </span>
                </div>
                <div>
                  <span className="text-violet-300/60 uppercase font-bold block">
                    {isAr ? 'الهاتف' : 'Téléphone'}
                  </span>
                  <span className="font-bold text-violet-100">
                    {selectedLine.voucher.client_phone || '-'}
                  </span>
                </div>
                <div>
                  <span className="text-violet-300/60 uppercase font-bold block">
                    {isAr ? 'تاريخ الوصل' : 'Date du bon'}
                  </span>
                  <span className="font-bold text-violet-100">{selectedLine.dateTimeDisplay}</span>
                </div>
                <div>
                  <span className="text-violet-300/60 uppercase font-bold block">
                    {isAr ? 'رقم التعريف' : 'Numéro ID'}
                  </span>
                  <span className="font-bold text-violet-100">
                    {selectedLine.voucher.client_id_number || '-'}
                  </span>
                </div>
                <div>
                  <span className="text-violet-300/60 uppercase font-bold block">
                    {isAr ? 'المعرّف الجبائي' : 'Matricule Fiscal'}
                  </span>
                  <span className="font-bold text-violet-100">
                    {selectedLine.voucher.tax_id || '-'}
                  </span>
                </div>
                <div>
                  <span className="text-violet-300/60 uppercase font-bold block">
                    {isAr ? 'وضعية الخلاص' : 'Statut Paiement'}
                  </span>
                  <span
                    className={`font-black ${
                      selectedLine.paymentStatus === 'PAYE'
                        ? 'text-emerald-300'
                        : selectedLine.paymentStatus === 'PARTIEL'
                        ? 'text-amber-300'
                        : 'text-rose-300'
                    }`}
                  >
                    {formatPaymentStatusLabel(selectedLine.paymentStatus, lang)}
                  </span>
                </div>
              </div>

              {/* Financial Breakdown */}
              <div className="grid grid-cols-3 gap-3 text-center text-xs bg-[#151126]/80 p-3 rounded-xl border border-violet-300/12">
                <div>
                  <span className="text-[10px] font-bold uppercase text-violet-300/60 block">
                    {isAr ? 'إجمالي الوصل' : 'Total'}
                  </span>
                  <span className="font-mono font-black text-sm text-white">
                    {selectedLine.totalAmountTnd.toFixed(3)} {cur}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-emerald-300 block">
                    {isAr ? 'المدفوع' : 'Déjà Encaissé'}
                  </span>
                  <span className="font-mono font-black text-sm text-emerald-300">
                    {selectedLine.paidAmountTnd.toFixed(3)} {cur}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-rose-300 block">
                    {isAr ? 'المتبقي' : 'Reste à Payer'}
                  </span>
                  <span className="font-mono font-black text-sm text-rose-300">
                    {selectedLine.remainingAmountTnd.toFixed(3)} {cur}
                  </span>
                </div>
              </div>

              <div className="border border-violet-300/15 rounded-2xl overflow-hidden">
                <table
                  className={`w-full ${
                    isAr ? 'text-right' : 'text-left'
                  } border-collapse text-xs`}
                >
                  <thead>
                    <tr className="bg-[#251f3f]/90 border-b border-violet-300/12 text-violet-200/80 uppercase font-black">
                      <th className="py-2.5 px-3">{isAr ? 'البيان / الصنف' : 'Désignation'}</th>
                      <th className={`py-2.5 px-3 ${isAr ? 'text-left' : 'text-right'}`}>
                        {isAr ? 'الكمية' : 'Quantité'}
                      </th>
                      <th className={`py-2.5 px-3 ${isAr ? 'text-left' : 'text-right'}`}>
                        {isAr ? 'سعر الوحدة' : 'Prix Unit.'}
                      </th>
                      <th className={`py-2.5 px-3 ${isAr ? 'text-left' : 'text-right'}`}>
                        {isAr ? 'المبلغ الجملي' : 'Prix Total'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-violet-300/8">
                    {(selectedLine.voucher.items || []).map((item, idx) => (
                      <tr key={idx}>
                        <td className="py-2.5 px-3 font-bold text-white">
                          {item.designation}
                        </td>
                        <td
                          className={`py-2.5 px-3 ${
                            isAr ? 'text-left' : 'text-right'
                          } font-semibold text-violet-100 font-mono tabular-nums`}
                        >
                          {Number(item.quantity).toFixed(3)}
                        </td>
                        <td
                          className={`py-2.5 px-3 ${
                            isAr ? 'text-left' : 'text-right'
                          } font-semibold text-violet-200/80 font-mono tabular-nums`}
                        >
                          {Number(item.unit_price_tnd).toFixed(3)} {cur}
                        </td>
                        <td
                          className={`py-2.5 px-3 ${
                            isAr ? 'text-left' : 'text-right'
                          } font-black text-white font-mono tabular-nums`}
                        >
                          {Number(item.total_price_tnd).toFixed(3)} {cur}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#1c1730] border-t border-violet-300/15 text-white">
                      <td
                        colSpan={3}
                        className={`py-3 px-3 ${
                          isAr ? 'text-left' : 'text-right'
                        } font-black uppercase`}
                      >
                        {isAr ? 'المجموع الجملي للوصل' : 'Total du Bon'}
                      </td>
                      <td
                        className={`py-3 px-3 ${
                          isAr ? 'text-left' : 'text-right'
                        } font-black text-emerald-300 text-sm font-mono tabular-nums`}
                      >
                        {selectedLine.totalAmountTnd.toFixed(3)} {cur}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Payment History inside Details Modal */}
              {selectedLine.payments.length > 0 && (
                <div className="border border-violet-300/15 rounded-xl p-3 space-y-1.5 bg-[#151126]/80">
                  <span className="text-[10px] font-black uppercase text-violet-300/70 block">
                    {isAr
                      ? `سجل الدفعات (${selectedLine.payments.length})`
                      : `Historique des Encaissements (${selectedLine.payments.length})`}
                  </span>
                  {selectedLine.payments.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between text-xs bg-[#1c1730]/90 px-3 py-1.5 rounded-lg border border-violet-300/12"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-violet-300/70">{p.payment_date}</span>
                        <span className="font-bold text-white">
                          {formatPaymentModeLabel(p.payment_mode, lang)}
                        </span>
                        {p.reference && (
                          <span className="font-mono text-[10px] text-violet-300/60">
                            ({p.reference})
                          </span>
                        )}
                      </div>
                      <span className="font-mono font-black text-emerald-300">
                        +{Number(p.amount_tnd).toFixed(3)} {cur}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {selectedLine.voucher.notes && (
                <div className="text-xs bg-[#151126]/80 p-3 rounded-xl border border-violet-300/12 text-violet-100">
                  <span className="font-bold">{isAr ? 'ملاحظات : ' : 'Notes : '}</span>
                  {selectedLine.voucher.notes}
                </div>
              )}

              {selectedLine.paymentStatus === 'PAYE' && selectedLine.voucher.paid_at && (
                <div className="text-xs bg-emerald-500/10 p-3 rounded-xl border border-emerald-400/25 text-emerald-200 font-semibold">
                  {isAr
                    ? `تم تحصيل المبلغ بالصندوق يوم ${new Date(
                        selectedLine.voucher.paid_at
                      ).toLocaleString('ar-TN')}${
                        selectedLine.voucher.paid_by
                          ? ` بواسطة ${selectedLine.voucher.paid_by}`
                          : ''
                      }.`
                    : `Encaissé en Caisse le ${new Date(
                        selectedLine.voucher.paid_at
                      ).toLocaleString('fr-TN')}${
                        selectedLine.voucher.paid_by
                          ? ` par ${selectedLine.voucher.paid_by}`
                          : ''
                      }.`}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-violet-300/12">
                {selectedLine.paymentStatus !== 'PAYE' && canPay && onRecordPayment && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedVoucherId(null);
                      onRecordPayment(selectedLine.voucher);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-500/90 hover:bg-amber-400 text-slate-950 rounded-full text-xs font-black transition-colors cursor-pointer"
                  >
                    <DollarSign className="w-4 h-4" />
                    <span>{isAr ? 'تسجيل دفعة / تسبقة' : 'Régler / Acompte'}</span>
                  </button>
                )}
                {selectedLine.paymentStatus !== 'PAYE' && canPay && (
                  <button
                    type="button"
                    disabled={payingId === selectedLine.voucher.id}
                    onClick={() => handlePayClick(selectedLine.voucher)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600/90 hover:bg-emerald-500 text-white rounded-full text-xs font-black transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {payingId === selectedLine.voucher.id
                        ? isAr
                          ? 'جاري التأكيد...'
                          : 'Validation...'
                        : isAr
                        ? 'خالص'
                        : 'Payée'}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onPrintA4(selectedLine.voucher)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-white/[0.06] hover:bg-white/[0.12] text-violet-100 border border-violet-300/18 rounded-full text-xs font-bold transition-colors cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>{isAr ? 'طباعة A4' : 'Imprimer A4'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onPrintTicket(selectedLine.voucher)}
                  className="erp-pill-cta inline-flex items-center gap-1.5 px-4 py-2 text-white rounded-full text-xs font-bold transition-colors cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>{isAr ? 'طباعة تذكرة' : 'Imprimer Ticket'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
