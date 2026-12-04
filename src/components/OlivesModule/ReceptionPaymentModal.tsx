import React, { useState } from 'react';
import { X, CheckCircle, DollarSign, AlertCircle, ShieldCheck, CreditCard, Banknote, FileText } from 'lucide-react';
import { OliveReception } from '../../types/production';
import { Language, formatPaymentModeLabel } from '../../lib/i18n';
import { getLocalTodayIsoDate } from '../../lib/dateUtils';

export interface ReceptionPaymentSubmitPayload {
  receptionId: string;
  amountTnd: number;
  paymentMode: 'ESPECES' | 'CHEQUE' | 'VIREMENT' | 'NATURE';
  reference?: string;
  paymentDate: string;
  notes?: string;
}

interface ReceptionPaymentModalProps {
  reception: OliveReception;
  currentOperator: string;
  lang: Language;
  onClose: () => void;
  onConfirmPayment: (payload: ReceptionPaymentSubmitPayload) => Promise<void>;
}

export const ReceptionPaymentModal: React.FC<ReceptionPaymentModalProps> = ({
  reception,
  lang,
  onClose,
  onConfirmPayment,
}) => {
  const isAr = lang === 'ar';
  const remaining = Math.max(0, reception.remaining_amount_tnd);
  const todayStr = getLocalTodayIsoDate();

  const [paymentAmount, setPaymentAmount] = useState<number | ''>(remaining > 0 ? remaining : '');
  const [paymentMode, setPaymentMode] = useState<'ESPECES' | 'CHEQUE' | 'VIREMENT' | 'NATURE'>('ESPECES');
  const [paymentDate, setPaymentDate] = useState<string>(todayStr);
  const [reference, setReference] = useState<string>('');
  const [notes] = useState<string>('');

  const [showConfirm, setShowConfirm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const numAmount = typeof paymentAmount === 'number' ? paymentAmount : 0;

  const handleValidateClick = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (numAmount <= 0) {
      setErrorMessage(isAr ? 'يجب أن يكون مبلغ الدفع أكبر من الصفر.' : 'Le montant du règlement doit être strictement supérieur à zéro.');
      return;
    }

    if (numAmount > remaining + 0.0001) {
      setErrorMessage(
        isAr
          ? `المبلغ المدخل (${numAmount.toFixed(3)} د.ت) يتجاوز الباقي المطلوب (${remaining.toFixed(3)} د.ت).`
          : `Le montant saisi (${numAmount.toFixed(3)} TND) dépasse le reste à payer (${remaining.toFixed(3)} TND).`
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
        receptionId: reception.id,
        amountTnd: Math.round(numAmount * 1000) / 1000,
        paymentMode,
        reference: reference.trim() || undefined,
        paymentDate: paymentDate || todayStr,
        notes: notes.trim() || undefined,
      });
      onClose();
    } catch (err: any) {
      setErrorMessage(err?.message || (isAr ? 'خطأ أثناء تسجيل الدفع.' : 'Erreur lors de l’enregistrement du paiement.'));
      setIsSubmitting(false);
      setShowConfirm(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="erp-glass-surface rounded-3xl max-w-lg w-full overflow-hidden flex flex-col">
        <div className="px-6 py-4 bg-[#1c1730]/95 text-white border-b border-violet-300/12 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 flex items-center justify-center font-bold">
              <DollarSign className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-extrabold text-sm sm:text-base leading-tight">
                {isAr ? 'تسجيل خلاص وصل الاستلام' : 'Règlement Bon de Réception'}
              </h2>
              <span className="text-[11px] text-violet-300 font-mono font-bold">
                {reception.ticket_number} · {reception.party_name}
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isSubmitting}
            className="p-1.5 hover:bg-white/10 rounded-xl text-violet-300/70 hover:text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!showConfirm ? (
          <form onSubmit={handleValidateClick} className="p-6 space-y-5">
            <div className="grid grid-cols-3 gap-2.5 p-3.5 bg-white/[0.04] rounded-2xl border border-violet-300/12 text-center">
              <div>
                <span className="text-[10px] text-violet-300/70 font-bold uppercase block">
                  {isAr ? 'المبلغ المطلوب' : 'Total à Payer'}
                </span>
                <span className="font-mono tabular-nums text-xs sm:text-sm font-black text-white">
                  {reception.total_milling_fee_tnd.toFixed(3)}
                </span>
                <span className="text-[9px] text-violet-300/55 block">{isAr ? 'د.ت' : 'TND'}</span>
              </div>

              <div>
                <span className="text-[10px] text-emerald-300 font-bold uppercase block">
                  {isAr ? 'المقبوض سابقاً' : 'Déjà Encaissé'}
                </span>
                <span className="font-mono tabular-nums text-xs sm:text-sm font-black text-emerald-300">
                  {reception.paid_amount_tnd.toFixed(3)}
                </span>
                <span className="text-[9px] text-violet-300/55 block">{isAr ? 'د.ت' : 'TND'}</span>
              </div>

              <div className="bg-amber-500/15 p-1.5 rounded-xl border border-amber-400/30">
                <span className="text-[10px] text-amber-200 font-extrabold uppercase block">
                  {isAr ? 'الباقي للخلاص' : 'Reste à Payer'}
                </span>
                <span className="font-mono tabular-nums text-xs sm:text-sm font-black text-amber-200">{remaining.toFixed(3)}</span>
                <span className="text-[9px] text-amber-300/80 font-bold block">{isAr ? 'د.ت' : 'TND'}</span>
              </div>
            </div>

            {errorMessage && (
              <div className="p-3 bg-rose-500/15 border border-rose-400/30 rounded-xl text-rose-100 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-300" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-violet-100 flex items-center gap-1.5">
                  <Banknote className="w-4 h-4 text-emerald-300" />
                  <span>{isAr ? 'مبلغ الدفعة (د.ت) *' : 'Montant du Règlement (TND) *'}</span>
                </label>
                <button
                  type="button"
                  onClick={() => setPaymentAmount(remaining)}
                  className="text-[11px] text-emerald-300 hover:text-emerald-200 font-bold underline cursor-pointer"
                >
                  {isAr ? `خلاص كامل الباقي (${remaining.toFixed(3)} د.ت)` : `Régler la totalité (${remaining.toFixed(3)} TND)`}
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
                  onChange={(e) => setPaymentAmount(e.target.value === '' ? '' : Number(e.target.value))}
                  placeholder="0.000"
                  className="w-full px-3.5 py-2.5 bg-[#120f1e]/90 border border-violet-300/20 focus:border-emerald-400 focus:ring-2 focus:ring-emerald-500/25 rounded-xl text-base font-mono font-black text-white outline-none transition"
                />
                <span className={`absolute ${isAr ? 'left-3.5' : 'right-3.5'} top-1/2 -translate-y-1/2 font-mono text-xs font-bold text-violet-300/60`}>
                  {isAr ? 'د.ت' : 'TND'}
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-violet-100 mb-2">
                {isAr ? 'طريقة الدفع *' : 'Mode de Règlement *'}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                {[
                  { id: 'ESPECES', label: isAr ? 'نقداً' : 'Espèces (نقدا)', icon: Banknote },
                  { id: 'CHEQUE', label: isAr ? 'صك بنكي' : 'Chèque (شيك)', icon: CreditCard },
                  { id: 'VIREMENT', label: isAr ? 'تحويل بنكي' : 'Virement (تحويل)', icon: FileText },
                  { id: 'NATURE', label: isAr ? 'بالفائدة (زيت)' : 'En Nature / Fayda', icon: DollarSign },
                ].map((m) => {
                  const Icon = m.icon;
                  const isSel = paymentMode === m.id;
                  return (
                    <button
                      type="button"
                      key={m.id}
                      onClick={() => setPaymentMode(m.id as any)}
                      className={`p-2.5 rounded-xl border text-center flex flex-col items-center justify-center gap-1 transition cursor-pointer ${
                        isSel
                          ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200 font-bold shadow-xs'
                          : 'bg-white/[0.04] border-violet-300/12 text-violet-200/75 hover:bg-white/[0.08]'
                      }`}
                    >
                      <Icon className={`w-4 h-4 ${isSel ? 'text-emerald-300' : 'text-violet-300/60'}`} />
                      <span className="text-[11px] leading-tight">{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-violet-200/80 mb-1">
                  {isAr ? 'تاريخ الخلاص *' : 'Date de Paiement *'}
                </label>
                <input
                  type="date"
                  required
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full p-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-mono font-medium text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-violet-200/80 mb-1">
                  {isAr ? 'مرجع الصك / التحويل' : 'Réf. Chèque / Virement'}
                </label>
                <input
                  type="text"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder={isAr ? 'رقم الصك، البنك...' : 'N° Chèque, banque...'}
                  className="w-full p-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs text-white placeholder-violet-300/40"
                />
              </div>
            </div>

            {reception.payments && reception.payments.length > 0 && (
              <div className="pt-2 border-t border-violet-300/12">
                <span className="text-[11px] font-bold text-violet-200/80 block mb-1.5 uppercase">
                  {isAr
                    ? `سجل الدفعات السابقة (${reception.payments.length})`
                    : `Historique des versements précédents (${reception.payments.length})`}
                </span>
                <div className="space-y-1.5 max-h-28 overflow-y-auto pr-1">
                  {reception.payments.map((p, idx) => (
                    <div
                      key={p.id || idx}
                      className="p-2 bg-white/[0.04] rounded-xl border border-violet-300/12 flex items-center justify-between text-[11px]"
                    >
                      <div>
                        <span className="font-mono font-bold text-emerald-300">
                          {p.amount_tnd.toFixed(3)} {isAr ? 'د.ت' : 'TND'}
                        </span>
                        <span className="text-violet-300/70 mx-2">({formatPaymentModeLabel(p.payment_mode, lang)})</span>
                      </div>
                      <span className="text-violet-300/65 font-mono text-[10px]">{p.payment_date}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-violet-300/12">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-violet-300/20 hover:bg-white/[0.08] text-violet-100 rounded-full text-xs font-semibold transition cursor-pointer"
              >
                {isAr ? 'إلغاء' : 'Annuler'}
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 bg-emerald-600/90 hover:bg-emerald-500 text-white rounded-full text-xs font-bold flex items-center gap-1.5 shadow-md transition active:scale-95 cursor-pointer"
              >
                <CheckCircle className="w-4 h-4" />
                <span>{isAr ? 'تثبيت الخلاص' : 'Valider le Règlement'}</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="p-6 space-y-5 text-center">
            <div className="w-14 h-14 rounded-full bg-emerald-500/20 border border-emerald-400/35 text-emerald-300 flex items-center justify-center mx-auto">
              <ShieldCheck className="w-8 h-8" />
            </div>

            <div>
              <h3 className="text-base font-extrabold text-white">
                {isAr ? 'هل تؤكد تسجيل هذه الدفعة؟' : 'Confirmer l’enregistrement du paiement ?'}
              </h3>
              <p className="text-xs text-violet-200/75 mt-1 max-w-sm mx-auto">
                {isAr ? (
                  <>
                    سيتم إضافة هذا المبلغ فوراً إلى الصندوق واحتسابه في الوصل{' '}
                    <span className="font-mono font-bold text-white">{reception.ticket_number}</span>.
                  </>
                ) : (
                  <>
                    Ce règlement sera immédiatement consigné dans la caisse de l’huilerie et imputé au bon{' '}
                    <span className="font-mono font-bold text-white">{reception.ticket_number}</span>.
                  </>
                )}
              </p>
            </div>

            <div className={`p-4 bg-emerald-500/10 rounded-2xl border border-emerald-400/25 max-w-sm mx-auto ${isAr ? 'text-right' : 'text-left'} space-y-1.5 text-xs`}>
              <div className="flex justify-between">
                <span className="text-violet-200/75">{isAr ? 'المبلغ المدفوع:' : 'Montant versé :'}</span>
                <span className="font-mono font-black text-emerald-300">
                  {numAmount.toFixed(3)} {isAr ? 'د.ت' : 'TND'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-violet-200/75">{isAr ? 'طريقة الدفع:' : 'Mode :'}</span>
                <span className="font-semibold text-white">{formatPaymentModeLabel(paymentMode, lang)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-violet-200/75">{isAr ? 'التاريخ:' : 'Date :'}</span>
                <span className="font-mono text-white">{paymentDate}</span>
              </div>
              <div className="flex justify-between pt-1 border-t border-emerald-400/20">
                <span className="text-violet-100 font-bold">{isAr ? 'الباقي بعد الدفع:' : 'Nouveau reste à payer :'}</span>
                <span className="font-mono font-black text-amber-300">
                  {Math.max(0, remaining - numAmount).toFixed(3)} {isAr ? 'د.ت' : 'TND'}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setShowConfirm(false)}
                className="px-4 py-2 border border-violet-300/20 hover:bg-white/[0.08] text-violet-100 rounded-full text-xs font-semibold transition cursor-pointer"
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

