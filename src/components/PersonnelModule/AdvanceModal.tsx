import React, { useState } from 'react';
import { X, Banknote, CheckCircle, AlertCircle, RefreshCw, Calendar } from 'lucide-react';
import { Employee, SalaryAdvance, SalaryPayment } from '../../types/production';

import { Language } from '../../lib/i18n';
import { getLocalTodayIsoDate } from '../../lib/dateUtils';

interface AdvanceModalProps {
  employees: Employee[];
  preselectedEmployeeId?: string;
  salaryAdvances: SalaryAdvance[];
  salaryPayments: SalaryPayment[];
  lang?: Language;
  onClose: () => void;
  onSubmit: (params: {
    employeeId: string;
    amountTnd: number;
    advanceDate: string;
    paymentMode: 'ESPECES' | 'CHEQUE' | 'VIREMENT';
    notes?: string;
  }) => Promise<void>;
}

export const AdvanceModal: React.FC<AdvanceModalProps> = ({
  employees,
  preselectedEmployeeId,
  salaryAdvances,
  salaryPayments,
  lang = 'fr',
  onClose,
  onSubmit,
}) => {
  const activeEmployees = employees.filter((e) => e.is_active);
  const todayStr = getLocalTodayIsoDate();

  const [employeeId, setEmployeeId] = useState<string>(
    preselectedEmployeeId || activeEmployees[0]?.id || ''
  );
  const [advanceDate, setAdvanceDate] = useState<string>(todayStr);
  const [amountStr, setAmountStr] = useState<string>('');
  const [paymentMode, setPaymentMode] = useState<'ESPECES' | 'CHEQUE' | 'VIREMENT'>('ESPECES');
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedEmployee = activeEmployees.find((e) => e.id === employeeId);
  const periodMonth = (advanceDate || todayStr).slice(0, 7);

  const monthSettlement = salaryPayments.find(
    (p) => p.employee_id === employeeId && p.period_month === periodMonth
  );
  const existingAdvances = salaryAdvances
    .filter((a) => a.employee_id === employeeId && a.period_month === periodMonth)
    .reduce((sum, a) => sum + Number(a.amount_tnd || 0), 0);

  const baseSalary = Number(selectedEmployee?.base_salary_tnd || 0);
  const maxRemaining = Math.max(0, Math.round((baseSalary - existingAdvances) * 1000) / 1000);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!employeeId) {
      setErrorMsg(
        lang === 'ar'
          ? 'يرجى اختيار موظف مباشر.'
          : 'Veuillez sélectionner un employé actif.'
      );
      return;
    }
    if (monthSettlement) {
      setErrorMsg(
        lang === 'ar'
          ? `تم خلاص راتب شهر ${periodMonth} مسبقاً (${monthSettlement.doc_number}).`
          : `Le salaire du mois ${periodMonth} est déjà soldé (${monthSettlement.doc_number}).`
      );
      return;
    }

    const parsedAmount = Number(amountStr);
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg(
        lang === 'ar'
          ? 'مبلغ التسبقة يجب أن يكون موجباً.'
          : "Le montant de l'avance doit être strictement positif."
      );
      return;
    }
    if (parsedAmount > maxRemaining + 0.001) {
      setErrorMsg(
        lang === 'ar'
          ? `التسبقة مرتفعة جداً: السقف المتاح لشهر ${periodMonth} هو ${maxRemaining.toFixed(3)} د.ت.`
          : `Avance trop élevée : plafond disponible pour ${periodMonth} = ${maxRemaining.toFixed(3)} TND.`
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        employeeId,
        amountTnd: Math.round(parsedAmount * 1000) / 1000,
        advanceDate: advanceDate || todayStr,
        paymentMode,
        notes: notes.trim() || undefined,
      });
      onClose();
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          (lang === 'ar'
            ? 'تعذر تسجيل التسبقة.'
            : "Erreur lors de l'enregistrement de l'avance.")
      );
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="erp-glass-surface rounded-3xl shadow-2xl max-w-md w-full overflow-hidden">
        <div className="px-6 py-4 bg-[#1c1730]/95 border-b border-violet-300/12 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Banknote className="w-5 h-5 text-amber-300" />
            <div>
              <h3 className="font-extrabold text-sm">
                {lang === 'ar' ? 'منح تسبقة على الراتب' : 'Accorder une Avance sur Salaire'}
              </h3>
              <span className="text-[11px] text-violet-300/70">
                {lang === 'ar'
                  ? 'يصدر وصلاً مؤرخاً BON-ADV يُخصم من راتب الشهر'
                  : 'Génère un bon horodaté BON-ADV déductible du mois'}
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

          <div>
            <label className="block font-bold text-violet-200/80 mb-1">
              {lang === 'ar' ? 'الموظف المستفيد *' : 'Employé Bénéficiaire *'}
            </label>
            <select
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              className="w-full p-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl font-semibold text-white focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
            >
              {activeEmployees.length === 0 ? (
                <option value="">
                  {lang === 'ar' ? 'لا يوجد موظف مباشر' : 'Aucun employé actif'}
                </option>
              ) : (
                activeEmployees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.full_name} ({emp.code}) ·{' '}
                    {lang === 'ar' ? 'الأساسي:' : 'Base:'} {emp.base_salary_tnd.toFixed(3)}{' '}
                    {lang === 'ar' ? 'د.ت' : 'TND'}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-violet-200/80 mb-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-violet-300/70" />
                <span>{lang === 'ar' ? 'تاريخ التسبقة *' : "Date de l'Avance *"}</span>
              </label>
              <input
                type="date"
                required
                value={advanceDate}
                onChange={(e) => setAdvanceDate(e.target.value)}
                className="w-full p-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl font-mono font-bold text-white focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
              />
            </div>

            <div>
              <label className="block font-bold text-violet-200/80 mb-1">
                {lang === 'ar' ? 'طريقة الدفع' : 'Mode de Paiement'}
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

          {selectedEmployee && (
            <div className="p-3.5 bg-amber-500/[0.08] rounded-2xl border border-amber-400/25 space-y-1.5 font-mono">
              <div className="flex justify-between">
                <span className="text-violet-200/80 font-sans">
                  {lang === 'ar' ? 'شهر الخصم :' : "Période d'imputation :"}
                </span>
                <strong className="text-white">{periodMonth}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-violet-200/80 font-sans">
                  {lang === 'ar' ? 'الأجر الأساسي :' : 'Salaire de base :'}
                </span>
                <span className="font-bold text-white">
                  {baseSalary.toFixed(3)} {lang === 'ar' ? 'د.ت' : 'TND'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-violet-200/80 font-sans">
                  {lang === 'ar' ? 'التسبقات المأخوذة مسبقاً :' : 'Avances déjà prises :'}
                </span>
                <span className="font-bold text-amber-300">
                  {existingAdvances.toFixed(3)} {lang === 'ar' ? 'د.ت' : 'TND'}
                </span>
              </div>
              <div className="flex justify-between border-t border-amber-400/25 pt-1.5">
                <span className="text-amber-200 font-sans font-bold">
                  {lang === 'ar' ? 'السقف المتبقي المتاح :' : 'Plafond disponible :'}
                </span>
                <strong className="text-emerald-300">
                  {maxRemaining.toFixed(3)} {lang === 'ar' ? 'د.ت' : 'TND'}
                </strong>
              </div>
              {monthSettlement && (
                <div className="text-rose-300 font-sans font-bold pt-1">
                  {lang === 'ar'
                    ? `⚠ راتب شهر ${periodMonth} مختوم مسبقاً (${monthSettlement.doc_number}).`
                    : `⚠ Paie de ${periodMonth} déjà clôturée (${monthSettlement.doc_number}).`}
                </div>
              )}
            </div>
          )}

          <div>
            <label className="block font-bold text-violet-200/80 mb-1">
              {lang === 'ar' ? 'مبلغ التسبقة (د.ت) *' : "Montant de l'Avance (TND) *"}
            </label>
            <input
              type="number"
              step="0.001"
              min="0.001"
              max={maxRemaining > 0 ? maxRemaining : undefined}
              required
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              placeholder={lang === 'ar' ? 'مثال: 200.000' : 'Ex: 200.000'}
              className="w-full p-2.5 bg-amber-500/10 border border-amber-400/30 rounded-xl font-mono font-black text-base text-amber-200 placeholder-amber-200/40 focus:outline-none focus:ring-2 focus:ring-amber-400/30 focus:border-amber-400"
            />
          </div>

          <div>
            <label className="block font-semibold text-violet-200/80 mb-1">
              {lang === 'ar' ? 'السبب / ملاحظة' : 'Motif / Remarque'}
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={lang === 'ar' ? 'مثال: تسبقة نصف شهر...' : 'Ex: Acompte quinzaine...'}
              className="w-full p-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
            />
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
              disabled={isSubmitting || Boolean(monthSettlement) || activeEmployees.length === 0}
              className="px-5 py-2 bg-amber-500/90 hover:bg-amber-400 disabled:opacity-50 text-slate-950 rounded-full font-bold flex items-center gap-1.5 cursor-pointer"
            >
              {isSubmitting ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle className="w-3.5 h-3.5" />
              )}
              <span>
                {lang === 'ar' ? 'تأكيد وإصدار وصل التسبقة' : 'Valider & Émettre BON-ADV'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
