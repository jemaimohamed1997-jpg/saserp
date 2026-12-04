import React, { useState } from 'react';
import {
  X,
  CheckCircle,
  DollarSign,
  AlertCircle,
  ShieldCheck,
  CreditCard,
  Banknote,
  FileText,
  Clock,
  Receipt,
} from 'lucide-react';
import {
  SalesVoucher,
  SalesVoucherPayment,
  SalesVoucherPaymentMode,
} from '../../types/production';
import { Language, formatPaymentModeLabel, formatPaymentStatusLabel } from '../../lib/i18n';
import { getLocalTodayIsoDate } from '../../lib/dateUtils';
import { derivePaymentStatus, round3 } from '../../lib/statements';

export interface SalesVoucherPaymentSubmitPayload {
  voucherId: string;
  amountTnd: number;
  paymentMode: SalesVoucherPaymentMode;
  reference?: string;
  paymentDate: string;
  notes?: string;
}

interface SalesVoucherPaymentModalProps {
  voucher: SalesVoucher;
  payments: SalesVoucherPayment[];
  legacyPayeFallback?: boolean;
  canPay?: boolean;
  currentOperator: string;
  lang: Language;
  onClose: () => void;
  onConfirmPayment: (payload: SalesVoucherPaymentSubmitPayload) => Promise<void>;
}

function formatDateSafe(val?: string | null): string {
  if (!val) return '-';
  if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
    const [y, m, d] = val.split('-');
    return `${d}/${m}/${y}`;
  }
  const dt = new Date(val);
  return Number.isNaN(dt.getTime()) ? val : dt.toLocaleDateString('fr-TN');
}

export const SalesVoucherPaymentModal: React.FC<SalesVoucherPaymentModalProps> = ({
  voucher,
  payments,
  legacyPayeFallback = false,
  canPay = false,
  lang,
  onClose,
  onConfirmPayment,
}) => {
  const isAr = lang === 'ar';
  const cur = isAr ? 'د.ت' : 'TND';
  const todayStr = getLocalTodayIsoDate();

  const sortedPayments = [...payments].sort((a, b) => {
    const dCmp = (b.payment_date || '').localeCompare(a.payment_date || '');
    if (dCmp !== 0) return dCmp;
    return (b.created_at || '').localeCompare(a.created_at || '');
  });

  const totalAmount = Math.max(0, round3(voucher.total_price_tnd));
  let paidAmount = round3(
    sortedPayments.reduce((sum, p) => sum + Math.max(0, Number(p.amount_tnd || 0)), 0)
  );
  if (
    sortedPayments.length === 0 &&
    (legacyPayeFallback || voucher.payment_status === 'PAYE') &&
    voucher.payment_status === 'PAYE'
  ) {
    paidAmount = totalAmount;
  }
  paidAmount = Math.min(totalAmount, paidAmount);
  const remaining = Math.max(0, round3(totalAmount - paidAmount));
  const computedStatus = derivePaymentStatus(totalAmount, paidAmount);

  const [paymentAmount, setPaymentAmount] = useState<number | ''>(remaining > 0 ? remaining : '');
  const [paymentMode, setPaymentMode] = useState<SalesVoucherPaymentMode>('ESPECES');
  const [paymentDate, setPaymentDate] = useState<string>(todayStr);
  const [reference, setReference] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const [showConfirm, setShowConfirm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const numAmount = typeof paymentAmount === 'number' ? paymentAmount : 0;
  const allowPaymentForm = canPay && remaining > 0.001;

  const handleValidateClick = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (numAmount <= 0) {
      setErrorMessage(
        isAr
          ? 'يجب أن يكون مبلغ الدفع أكبر من الصفر.'
          : 'Le montant encaissé doit être strictement supérieur à zéro.'
      );
      return;
    }

    if (numAmount > remaining + 0.001) {
      setErrorMessage(
        isAr
          ? `المبلغ المدخل (${numAmount.toFixed(3)} د.ت) يتجاوز المبلغ المتبقي على الحريف (${remaining.toFixed(3)} د.ت).`
          : `Le montant saisi (${numAmount.toFixed(3)} TND) dépasse le reste dû (${remaining.toFixed(3)} TND).`
      );
      return;
    }

    setShowConfirm(true);
  };

  const handleFinalSubmit = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      await onConfirmPayment({
        voucherId: voucher.id,
        amountTnd: round3(numAmount),
        paymentMode,
        reference: reference.trim() || undefined,
        paymentDate: paymentDate || todayStr,
        notes: notes.trim() || undefined,
      });
      onClose();
    } catch (err: any) {
      setErrorMessage(
        err?.message ||
          (isAr
            ? 'خطأ أثناء تسجيل الدفعة المالية.'
            : 'Erreur lors de l’enregistrement du règlement client.')
      );
      setIsSubmitting(false);
      setShowConfirm(false);
    }
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="erp-glass-surface rounded-3xl max-w-xl w-full overflow-hidden flex flex-col my-auto">
        {/* Header */}
        <div className="px-6 py-4 bg-[#1c1730]/95 text-white border-b border-violet-300/12 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/20 border border-emerald-400/25 text-emerald-300 flex items-center justify-center font-bold">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-extrabold text-sm sm:text-base leading-tight text-white">
                {allowPaymentForm
                  ? isAr
                    ? 'تفاصيل وصل البيع وتسجيل خلاص الحريف'
                    : 'Détails & Encaissement Bon de Vente'
                  : isAr
                  ? 'تفاصيل وصل البيع وسجل الدفعات'
                  : 'Détails du Bon de Vente & Encaissements'}
              </h2>
              <span className="text-[11px] text-violet-300 font-mono font-bold">
                {voucher.doc_number} · {voucher.client_name}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="p-1.5 hover:bg-white/[0.08] rounded-lg text-violet-300/70 hover:text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!showConfirm ? (
          <form onSubmit={handleValidateClick} className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
            {/* Voucher Metadata */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 bg-[#151126]/80 rounded-xl border border-violet-300/12 text-xs">
              <div>
                <span className="text-[10px] text-violet-300/60 font-bold uppercase block">
                  {isAr ? 'التاريخ' : 'Date'}
                </span>
                <span className="font-mono font-bold text-white">
                  {formatDateSafe(voucher.date)}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-violet-300/60 font-bold uppercase block">
                  {isAr ? 'الحريف' : 'Client'}
                </span>
                <span className="font-bold text-white truncate block">{voucher.client_name}</span>
              </div>
              <div>
                <span className="text-[10px] text-violet-300/60 font-bold uppercase block">
                  {isAr ? 'الهاتف' : 'Téléphone'}
                </span>
                <span className="font-mono font-bold text-violet-100">
                  {voucher.client_phone || '-'}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-violet-300/60 font-bold uppercase block">
                  {isAr ? 'عدد الأصناف' : 'Articles'}
                </span>
                <span className="font-mono font-bold text-violet-100">
                  {(voucher.items || []).length}
                </span>
              </div>
            </div>

            {/* Items Summary */}
            {(voucher.items || []).length > 0 && (
              <div className="border border-violet-300/15 rounded-xl overflow-hidden text-xs">
                <table className={`w-full ${isAr ? 'text-right' : 'text-left'} border-collapse`}>
                  <thead className="bg-[#251f3f]/90 text-[10px] uppercase font-black text-violet-200/80 border-b border-violet-300/12">
                    <tr>
                      <th className="py-2 px-3">{isAr ? 'الصنف' : 'Désignation'}</th>
                      <th className="py-2 px-3 text-end">{isAr ? 'الكمية' : 'Qté'}</th>
                      <th className="py-2 px-3 text-end">{isAr ? 'س.و' : 'P.U'}</th>
                      <th className="py-2 px-3 text-end">{isAr ? 'الإجمالي' : 'Total'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-violet-300/8">
                    {(voucher.items || []).map((item, idx) => (
                      <tr key={idx}>
                        <td className="py-1.5 px-3 font-semibold text-white">
                          {item.designation}
                        </td>
                        <td className="py-1.5 px-3 text-end font-mono text-violet-100">
                          {Number(item.quantity).toFixed(3)}
                        </td>
                        <td className="py-1.5 px-3 text-end font-mono text-violet-300/75">
                          {Number(item.unit_price_tnd).toFixed(3)}
                        </td>
                        <td className="py-1.5 px-3 text-end font-mono font-bold text-white">
                          {Number(item.total_price_tnd).toFixed(3)} {cur}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Balance Breakdown */}
            <div className="grid grid-cols-3 gap-2.5 p-3.5 bg-[#151126]/80 rounded-xl border border-violet-300/12 text-center">
              <div>
                <span className="text-[10px] text-violet-300/65 font-bold uppercase block">
                  {isAr ? 'إجمالي الفاتورة' : 'Total Facturé'}
                </span>
                <span className="font-mono text-xs sm:text-sm font-black text-white">
                  {totalAmount.toFixed(3)}
                </span>
                <span className="text-[9px] text-violet-300/50 block">{cur}</span>
              </div>

              <div>
                <span className="text-[10px] text-emerald-300 font-bold uppercase block">
                  {isAr ? 'المبلغ المستخلص' : 'Déjà Encaissé'}
                </span>
                <span className="font-mono text-xs sm:text-sm font-black text-emerald-300">
                  {paidAmount.toFixed(3)}
                </span>
                <span className="text-[9px] text-violet-300/50 block">{cur}</span>
              </div>

              <div
                className={`p-1.5 rounded-lg border ${
                  remaining > 0.001
                    ? 'bg-rose-500/12 border-rose-400/25'
                    : 'bg-emerald-500/12 border-emerald-400/25'
                }`}
              >
                <span
                  className={`text-[10px] font-extrabold uppercase block ${
                    remaining > 0.001 ? 'text-rose-300' : 'text-emerald-300'
                  }`}
                >
                  {isAr ? 'المتبقي للتحصيل' : 'Reste à Encaisser'}
                </span>
                <span
                  className={`font-mono text-xs sm:text-sm font-black ${
                    remaining > 0.001 ? 'text-rose-200' : 'text-emerald-200'
                  }`}
                >
                  {remaining.toFixed(3)}
                </span>
                <span className="text-[9px] font-bold block text-violet-300/70">
                  {formatPaymentStatusLabel(computedStatus, lang)}
                </span>
              </div>
            </div>

            {voucher.notes && (
              <div className="p-2.5 bg-amber-500/10 border border-amber-400/25 rounded-lg text-xs text-amber-200">
                <span className="font-bold">{isAr ? 'ملاحظات:' : 'Notes :'} </span>
                <span>{voucher.notes}</span>
              </div>
            )}

            {/* Payment History */}
            <div className="border border-violet-300/15 rounded-xl p-3.5 bg-[#151126]/70">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-extrabold text-violet-200 uppercase tracking-wider flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-emerald-400" />
                  <span>
                    {isAr
                      ? `سجل الدفعات المسجلة (${sortedPayments.length})`
                      : `Historique des Encaissements (${sortedPayments.length})`}
                  </span>
                </span>
              </div>

              {sortedPayments.length > 0 ? (
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  {sortedPayments.map((p, idx) => (
                    <div
                      key={p.id || idx}
                      className="p-2 bg-[#1c1730]/90 rounded-lg border border-violet-300/12 flex items-center justify-between gap-2 text-[11px]"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-black text-emerald-300">
                            +{Number(p.amount_tnd).toFixed(3)} {cur}
                          </span>
                          <span className="text-violet-200/80 font-semibold">
                            ({formatPaymentModeLabel(p.payment_mode, lang)})
                          </span>
                          {p.reference && (
                            <span className="px-1.5 py-0.5 bg-white/[0.06] border border-violet-300/15 rounded font-mono text-[10px] text-violet-200">
                              {p.reference}
                            </span>
                          )}
                        </div>
                        {p.notes && <p className="text-[10px] text-violet-300/60 mt-0.5">{p.notes}</p>}
                      </div>
                      <div className="text-end shrink-0">
                        <span className="text-violet-100 font-mono text-[10px] font-bold block">
                          {formatDateSafe(p.payment_date)}
                        </span>
                        <span className="text-[9px] text-violet-300/50">{p.operator}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-violet-300/50 italic py-2">
                  {isAr
                    ? 'لا توجد أي دفعات مسجلة على هذا الوصل حتى الآن.'
                    : 'Aucun encaissement enregistré pour ce bon de vente.'}
                </p>
              )}
            </div>

            {errorMessage && (
              <div className="p-3 bg-rose-500/15 border border-rose-400/30 rounded-xl text-rose-200 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-300" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Payment Form when remaining > 0 and authorized */}
            {allowPaymentForm && (
              <div className="pt-2 border-t border-violet-300/12 space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-violet-100 flex items-center gap-1.5">
                      <Banknote className="w-4 h-4 text-emerald-400" />
                      <span>
                        {isAr ? `مبلغ الدفعة الجديدة (${cur}) *` : 'Nouvel Encaissement (TND) *'}
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setPaymentAmount(remaining)}
                      className="text-[11px] text-emerald-300 hover:text-emerald-200 font-bold underline cursor-pointer"
                    >
                      {isAr
                        ? `خلاص كامل المتبقي (${remaining.toFixed(3)} ${cur})`
                        : `Solder le reste (${remaining.toFixed(3)} TND)`}
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.001"
                      min="0.001"
                      max={remaining}
                      required
                      value={paymentAmount}
                      onChange={(e) =>
                        setPaymentAmount(e.target.value === '' ? '' : Number(e.target.value))
                      }
                      placeholder="0.000"
                      className="w-full px-3.5 py-2.5 bg-[#120f1e]/90 border border-violet-300/20 focus:border-violet-400 focus:ring-2 focus:ring-violet-500/30 rounded-xl text-base font-mono font-black text-white placeholder-violet-300/40 outline-none transition"
                    />
                    <span
                      className={`absolute ${
                        isAr ? 'left-3.5' : 'right-3.5'
                      } top-1/2 -translate-y-1/2 font-mono text-xs font-bold text-violet-300/60`}
                    >
                      {cur}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-violet-100 mb-2">
                    {isAr ? 'طريقة الدفع *' : 'Mode de Règlement *'}
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    {[
                      { id: 'ESPECES', label: isAr ? 'نقداً' : 'Espèces', icon: Banknote },
                      { id: 'CHEQUE', label: isAr ? 'صك بنكي' : 'Chèque', icon: CreditCard },
                      { id: 'VIREMENT', label: isAr ? 'تحويل بنكي' : 'Virement', icon: FileText },
                      { id: 'A_TERME', label: isAr ? 'دفعة أخرى' : 'Autre / Terme', icon: DollarSign },
                    ].map((m) => {
                      const Icon = m.icon;
                      const isSel = paymentMode === m.id;
                      return (
                        <button
                          type="button"
                          key={m.id}
                          onClick={() => setPaymentMode(m.id as SalesVoucherPaymentMode)}
                          className={`p-2.5 rounded-xl border text-center flex flex-col items-center justify-center gap-1 transition cursor-pointer ${
                            isSel
                              ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200 font-bold shadow-xs'
                              : 'bg-white/[0.04] border-violet-300/15 text-violet-200/75 hover:bg-white/[0.08]'
                          }`}
                        >
                          <Icon
                            className={`w-4 h-4 ${isSel ? 'text-emerald-300' : 'text-violet-300/50'}`}
                          />
                          <span className="text-[11px] leading-tight">{m.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-violet-200/80 mb-1">
                      {isAr ? 'تاريخ الدفع *' : 'Date d’Encaissement *'}
                    </label>
                    <input
                      type="date"
                      required
                      value={paymentDate}
                      onChange={(e) => setPaymentDate(e.target.value)}
                      className="w-full p-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-mono font-medium text-white focus:outline-none focus:ring-2 focus:ring-violet-500/30"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-violet-200/80 mb-1">
                      {isAr ? 'المرجع (رقم الصك / التحويل)' : 'Référence (N° Chèque / Virement)'}
                    </label>
                    <input
                      type="text"
                      value={reference}
                      onChange={(e) => setReference(e.target.value)}
                      placeholder={isAr ? 'رقم الصك أو التحويل...' : 'N° Chèque, banque...'}
                      className="w-full p-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-violet-200/80 mb-1">
                    {isAr ? 'ملاحظات الدفع (اختياري)' : 'Notes du paiement (optionnel)'}
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={isAr ? 'مثال: تسبقة / دفعة أولى...' : 'Ex: Acompte client...'}
                    className="w-full p-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30"
                  />
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-violet-300/12">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 bg-white/[0.05] hover:bg-white/[0.1] border border-violet-300/18 text-violet-100 rounded-full text-xs font-semibold transition cursor-pointer"
              >
                {allowPaymentForm ? (isAr ? 'إلغاء' : 'Annuler') : isAr ? 'إغلاق' : 'Fermer'}
              </button>
              {allowPaymentForm && (
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-emerald-600/90 hover:bg-emerald-500 text-white rounded-full text-xs font-bold flex items-center gap-1.5 shadow-md transition active:scale-95 cursor-pointer"
                >
                  <CheckCircle className="w-4 h-4" />
                  <span>{isAr ? 'تسجيل الدفعة بالصندوق' : 'Enregistrer l’Encaissement'}</span>
                </button>
              )}
            </div>
          </form>
        ) : (
          <div className="p-6 space-y-5 text-center">
            <div className="w-14 h-14 rounded-full bg-emerald-500/15 border border-emerald-400/25 text-emerald-300 flex items-center justify-center mx-auto">
              <ShieldCheck className="w-8 h-8" />
            </div>

            <div>
              <h3 className="text-base font-extrabold text-white">
                {isAr
                  ? 'هل تؤكد استلام هذا المبلغ وإيداعه بالصندوق؟'
                  : 'Confirmer cet encaissement client ?'}
              </h3>
              <p className="text-xs text-violet-200/75 mt-1 max-w-sm mx-auto">
                {isAr ? (
                  <>
                    سيتم تسجيل المبلغ بالصندوق وتحديث رصيد الحريف على وصل{' '}
                    <span className="font-mono font-bold text-white">{voucher.doc_number}</span>.
                  </>
                ) : (
                  <>
                    Ce règlement sera enregistré dans le journal de Caisse pour le bon{' '}
                    <span className="font-mono font-bold text-white">{voucher.doc_number}</span>{' '}
                    et recalculera automatiquement le solde du client.
                  </>
                )}
              </p>
            </div>

            <div
              className={`p-4 bg-emerald-500/10 rounded-xl border border-emerald-400/25 max-w-sm mx-auto ${
                isAr ? 'text-right' : 'text-left'
              } space-y-1.5 text-xs`}
            >
              <div className="flex justify-between">
                <span className="text-violet-300/70">{isAr ? 'الحريف:' : 'Client :'}</span>
                <span className="font-bold text-white">{voucher.client_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-violet-300/70">{isAr ? 'المبلغ المدفوع:' : 'Montant encaissé :'}</span>
                <span className="font-mono font-black text-emerald-300">
                  +{numAmount.toFixed(3)} {cur}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-violet-300/70">{isAr ? 'طريقة الدفع:' : 'Mode :'}</span>
                <span className="font-semibold text-violet-100">
                  {formatPaymentModeLabel(paymentMode, lang)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-violet-300/70">{isAr ? 'التاريخ:' : 'Date :'}</span>
                <span className="font-mono text-violet-100">{formatDateSafe(paymentDate)}</span>
              </div>
              <div className="flex justify-between pt-1 border-t border-emerald-400/20">
                <span className="text-violet-200 font-bold">
                  {isAr ? 'الباقي الجديد على الحريف:' : 'Nouveau reste dû :'}
                </span>
                <span className="font-mono font-black text-rose-300">
                  {Math.max(0, round3(remaining - numAmount)).toFixed(3)} {cur}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setShowConfirm(false)}
                className="px-4 py-2 bg-white/[0.05] hover:bg-white/[0.1] border border-violet-300/18 text-violet-100 rounded-full text-xs font-semibold transition cursor-pointer"
              >
                {isAr ? 'تعديل' : 'Modifier'}
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleFinalSubmit}
                className="px-6 py-2.5 bg-emerald-600/90 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-full text-xs font-bold flex items-center gap-2 shadow-md transition active:scale-95 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>{isAr ? 'جاري التسجيل...' : 'Enregistrement...'}</span>
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-4 h-4" />
                    <span>{isAr ? 'تأكيد نهائي' : 'Confirmer Définitivement'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
