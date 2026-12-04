import React, { useState } from 'react';
import { X, Users, CheckCircle, AlertCircle, RefreshCw } from 'lucide-react';
import { Employee } from '../../types/production';

import { Language } from '../../lib/i18n';
import { getLocalTodayIsoDate } from '../../lib/dateUtils';

export interface EmployeeFormPayload {
  full_name: string;
  phone?: string | null;
  role_title: string;
  base_salary_tnd: number;
  hire_date: string;
  is_active: boolean;
  notes?: string | null;
}

interface EmployeeModalProps {
  employee?: Employee | null;
  lang?: Language;
  onClose: () => void;
  onSubmit: (payload: EmployeeFormPayload) => Promise<void>;
}

export const EmployeeModal: React.FC<EmployeeModalProps> = ({
  employee,
  lang = 'fr',
  onClose,
  onSubmit,
}) => {
  const todayStr = getLocalTodayIsoDate();

  const [fullName, setFullName] = useState(employee?.full_name || '');
  const [phone, setPhone] = useState(employee?.phone || '');
  const [roleTitle, setRoleTitle] = useState(employee?.role_title || 'Opérateur Presse');
  const [baseSalary, setBaseSalary] = useState<string>(
    employee ? String(employee.base_salary_tnd) : '1200'
  );
  const [hireDate, setHireDate] = useState(employee?.hire_date?.slice(0, 10) || todayStr);
  const [isActive, setIsActive] = useState<boolean>(employee ? employee.is_active : true);
  const [notes, setNotes] = useState(employee?.notes || '');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsedSalary = Number(baseSalary);
    if (!fullName.trim()) {
      setErrorMsg(
        lang === 'ar'
          ? 'الاسم الكامل للعامل إجباري.'
          : "Le nom complet de l'employé est obligatoire."
      );
      return;
    }
    if (!roleTitle.trim()) {
      setErrorMsg(
        lang === 'ar'
          ? 'الخطة أو الوظيفة إجبارية.'
          : 'Le poste / fonction est obligatoire.'
      );
      return;
    }
    if (Number.isNaN(parsedSalary) || parsedSalary <= 0) {
      setErrorMsg(
        lang === 'ar'
          ? 'الأجر الشهري الأساسي يجب أن يفوق الصفر.'
          : 'Le salaire de base mensuel doit être strictement supérieur à zéro.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        full_name: fullName.trim(),
        phone: phone.trim() || null,
        role_title: roleTitle.trim(),
        base_salary_tnd: Math.round(parsedSalary * 1000) / 1000,
        hire_date: hireDate || todayStr,
        is_active: isActive,
        notes: notes.trim() || null,
      });
      onClose();
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          (lang === 'ar'
            ? 'تعذر تسجيل بطاقة الموظف.'
            : "Erreur lors de l'enregistrement de l'employé.")
      );
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="erp-glass-surface rounded-3xl shadow-2xl max-w-md w-full overflow-hidden">
        <div className="px-6 py-4 bg-[#1c1730]/95 border-b border-violet-300/12 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-amber-300" />
            <div>
              <h3 className="font-extrabold text-sm">
                {employee
                  ? lang === 'ar'
                    ? `تعديل الموظف (${employee.code})`
                    : `Modifier Employé (${employee.code})`
                  : lang === 'ar'
                    ? 'عامل / موظف جديد'
                    : 'Nouvel Employé'}
              </h3>
              <span className="text-[11px] text-violet-300/70">
                {lang === 'ar'
                  ? 'بطاقة العامل وقاعدة الراتب الشهري'
                  : 'Fiche salarié & base de paie mensuelle'}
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
              {lang === 'ar' ? 'الاسم الكامل *' : 'Nom Complet *'}
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={lang === 'ar' ? 'مثال: سامي بن عمر' : 'Ex: Sami Ben Amor'}
              className="w-full p-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl font-semibold text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-violet-200/80 mb-1">
                {lang === 'ar' ? 'الخطة / الوظيفة *' : 'Poste / Fonction *'}
              </label>
              <input
                type="text"
                required
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                placeholder={lang === 'ar' ? 'مثال: مشغّل المعصرة' : 'Ex: Opérateur Presse'}
                className="w-full p-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl font-medium text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
              />
            </div>
            <div>
              <label className="block font-bold text-violet-200/80 mb-1">
                {lang === 'ar' ? 'الهاتف' : 'Téléphone'}
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+216 ..."
                className="w-full p-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl font-mono text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-violet-200/80 mb-1">
                {lang === 'ar' ? 'الأجر الشهري الأساسي (د.ت) *' : 'Salaire de Base Mensuel (TND) *'}
              </label>
              <input
                type="number"
                step="0.001"
                min="1"
                required
                value={baseSalary}
                onChange={(e) => setBaseSalary(e.target.value)}
                className="w-full p-2.5 bg-amber-500/10 border border-amber-400/30 rounded-xl font-mono font-black text-amber-200 focus:outline-none focus:ring-2 focus:ring-amber-400/30 focus:border-amber-400"
              />
            </div>
            <div>
              <label className="block font-bold text-violet-200/80 mb-1">
                {lang === 'ar' ? 'تاريخ الانتداب *' : "Date d'Embauche *"}
              </label>
              <input
                type="date"
                required
                value={hireDate}
                onChange={(e) => setHireDate(e.target.value)}
                className="w-full p-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl font-mono text-white focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
              />
            </div>
          </div>

          {employee && (
            <label className="flex items-center justify-between p-3 bg-[#151126]/80 rounded-xl border border-violet-300/15 cursor-pointer">
              <span className="font-bold text-violet-100">
                {lang === 'ar' ? 'عامل مباشر ضمن كشف الرواتب' : 'Employé actif dans la paie'}
              </span>
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="w-4 h-4 accent-emerald-500 rounded"
              />
            </label>
          )}

          <div>
            <label className="block font-semibold text-violet-200/80 mb-1">
              {lang === 'ar' ? 'ملاحظات' : 'Notes'}
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={lang === 'ar' ? 'ملاحظات إدارية...' : 'Observations RH...'}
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
              disabled={isSubmitting}
              className="erp-pill-cta px-5 py-2 disabled:opacity-50 text-white rounded-full font-bold flex items-center gap-1.5 cursor-pointer"
            >
              {isSubmitting ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle className="w-3.5 h-3.5" />
              )}
              <span>
                {employee
                  ? lang === 'ar'
                    ? 'حفظ'
                    : 'Enregistrer'
                  : lang === 'ar'
                    ? 'إنشاء بطاقة الموظف'
                    : "Créer l'Employé"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
