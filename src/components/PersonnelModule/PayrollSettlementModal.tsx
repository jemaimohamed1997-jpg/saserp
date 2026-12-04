import React, { useState } from 'react';
import { X, Wallet, CheckCircle, AlertCircle, RefreshCw, Calendar, Lock } from 'lucide-react';
import { Employee, SalaryAdvance, SalaryPayment } from '../../types/production';

import { Language } from '../../lib/i18n';
import { getLocalTodayIsoDate } from '../../lib/dateUtils';

interface PayrollSettlementModalProps {
  employee: Employee;
  periodMonth: string;
  monthAdvances: SalaryAdvance[];
  previousSettlements: SalaryPayment[];
  lang?: Language;
  onClose: () => void;
  onSubmit: (params: {
    employeeId: string;
    periodMonth: string;
    paymentDate: string;
    paymentMode: 'ESPECES' | 'CHEQUE' | 'VIREMENT';
    notes?: string;
  }) => Promise<void>;
}

export const PayrollSettlementModal: React.FC<PayrollSettlementModalProps> = ({
  employee,
  periodMonth,
  monthAdvances,
  previousSettlements,
  lang = 'fr',
  onClose,
  onSubmit,
}) => {
  const todayStr = getLocalTodayIsoDate();
  const [paymentDate, setPaymentDate] = useState(todayStr);
  const [paymentMode, setPaymentMode] = useState<'ESPECES' | 'CHEQUE' | 'VIREMENT'>('ESPECES');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const baseSalary = Number(employee.base_salary_tnd || 0);
  const totalAdvances = monthAdvances.reduce((sum, a) => sum + Number(a.amount_tnd || 0), 0);
  const previousPaid = previousSettlements.reduce(
    (sum, p) => sum + Number(p.net_paid_tnd || 0),
    0
  );
  const netToPay = Math.max(
    0,
    Math.round((baseSalary - totalAdvances - previousPaid) * 1000) / 1000
  );

  const alreadySettled = previousSettlements.length > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (alreadySettled) {
      setErrorMsg(
        lang === 'ar'
          ? `تم خلاص شهر (${periodMonth}) للعامل ${employee.full_name} مسبقاً.`
          : `Ce mois (${periodMonth}) est déjà soldé pour ${employee.full_name}.`
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        employeeId: employee.id,
        periodMonth,
        paymentDate: paymentDate || todayStr,
        paymentMode,
        notes: notes.trim() || undefined,
      });
      onClose();
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          (lang === 'ar'
            ? 'تعذر ختم وخلاص الراتب.'
            : 'Erreur lors de la clôture du salaire.')
      );
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="erp-glass-surface rounded-3xl shadow-2xl max-w-md w-full overflow-hidden">
        <div className="px-6 py-4 bg-[#1c1730]/95 border-b border-violet-300/12 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Wallet className="w-5 h-5 text-emerald-300" />
            <div>
              <h3 className="font-extrabold text-sm">
                {lang === 'ar' ? 'خلاص وختم الراتب الشهري' : 'Règlement & Clôture de Paie'}
              </h3>
              <span className="text-[11px] text-violet-300/70">
                {employee.full_name} ({employee.code}) · {lang === 'ar' ? 'شهر' : 'Mois'} {periodMonth}
              </span>
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="p-1.5 hover:bg-white/[0.1] rounded-xl text-violet-300/70 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 bg-rose-500/15 border border-rose-400/30 rounded-xl text-rose-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Live Pay Breakdown */}
          <div className="p-4 bg-[#151126]/80 rounded-2xl border border-violet-300/12 space-y-2 font-mono">
            <div className="flex justify-between">
              <span className="font-sans text-violet-200/75">
                {lang === 'ar' ? 'الأجر الشهري الأساسي :' : 'Salaire de Base Mensuel :'}
              </span>
              <span className="font-bold text-white">
                {baseSalary.toFixed(3)} {lang === 'ar' ? 'د.ت' : 'TND'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="font-sans text-violet-200/75">
                {lang === 'ar'
                  ? `التسبقات المخصومة (${monthAdvances.length} وصل) :`
                  : `Avances déduites (${monthAdvances.length} bon(s)) :`}
              </span>
              <span className="font-bold text-amber-300">
                -{totalAdvances.toFixed(3)} {lang === 'ar' ? 'د.ت' : 'TND'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="font-sans text-violet-200/75">
                {lang === 'ar'
                  ? `مدفوعات سابقة (${periodMonth}) :`
                  : `Paiements précédents (${periodMonth}) :`}
              </span>
              <span className="font-bold text-violet-200/80">
                -{previousPaid.toFixed(3)} {lang === 'ar' ? 'د.ت' : 'TND'}
              </span>
            </div>
            <div className="flex justify-between border-t border-violet-300/15 pt-2 text-sm">
              <span className="font-sans font-extrabold text-emerald-300">
                {lang === 'ar' ? 'الصافي للدفع :' : 'Net à Payer :'}
              </span>
              <span className="font-black text-emerald-300 text-lg tabular-nums">
                {netToPay.toFixed(3)} {lang === 'ar' ? 'د.ت' : 'TND'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-violet-200/80 mb-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-violet-300/70" />
                <span>{lang === 'ar' ? 'تاريخ الخلاص *' : 'Date de Règlement *'}</span>
              </label>
              <input
                type="date"
                required
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full p-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl font-mono font-bold text-white focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
              />
            </div>

            <div>
              <label className="block font-bold text-violet-200/80 mb-1">
                {lang === 'ar' ? 'طريقة الخلاص' : 'Mode de Règlement'}
              </label>
              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value as any)}
                className="w-full p-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl font-semibold text-white focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
              >
                <option value="ESPECES">{lang === 'ar' ? 'نقداً (كاش)' : 'Espèces'}</option>
                <option value="CHEQUE">{lang === 'ar' ? 'شيك' : 'Chèque'}</option>
                <option value="VIREMENT">{lang === 'ar' ? 'تحويل بنكي' : 'Virement'}</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-violet-200/80 mb-1">
              {lang === 'ar' ? 'ملاحظات' : 'Notes'}
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                lang === 'ar' ? `خلاص راتب شهر ${periodMonth}` : `Solde de paie ${periodMonth}`
              }
              className="w-full p-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
            />
          </div>

          <div className="p-3 bg-emerald-500/10 border border-emerald-400/25 rounded-xl flex items-start gap-2 text-[11px] text-emerald-200">
            <Lock className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
            <span>
              {lang === 'ar' ? (
                <>
                  خلاص شهري وحيد: تُصدر هذه العملية <strong>وصل خلاص رسمي (BON-PAY)</strong> نهائياً، وتخصم تسبقات الشهر وتُسجّل آلياً كمصاريف خارجة من الصندوق.
                </>
              ) : (
                <>
                  Règlement mensuel unique : cette opération génère un <strong>BON-PAY</strong> définitif, marque les avances du mois comme soldées et s&apos;impute automatiquement en sortie de caisse.
                </>
              )}
            </span>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-violet-300/12">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 bg-white/[0.06] hover:bg-white/[0.12] border border-violet-300/18 rounded-full font-semibold text-violet-100 cursor-pointer"
            >
              {lang === 'ar' ? 'إلغاء' : 'Annuler'}
            </button>
            <button
              type="submit"
              disabled={isSubmitting || alreadySettled}
              className="px-5 py-2 bg-emerald-600/90 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-full font-bold flex items-center gap-1.5 cursor-pointer"
            >
              {isSubmitting ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle className="w-3.5 h-3.5" />
              )}
              <span>
                {lang === 'ar'
                  ? `تأكيد الخلاص (${netToPay.toFixed(3)} د.ت)`
                  : `Confirmer le Règlement (${netToPay.toFixed(3)} TND)`}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
