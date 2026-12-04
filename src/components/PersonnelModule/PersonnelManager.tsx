import React, { useState } from 'react';
import {
  Users,
  Plus,
  Banknote,
  Wallet,
  Printer,
  Receipt,
  FileSpreadsheet,
  Edit3,
  CheckCircle2,
  Clock,
  Calendar,
} from 'lucide-react';
import { Employee, SalaryAdvance, SalaryPayment } from '../../types/production';
import { Language } from '../../lib/i18n';
import { EmployeeModal, EmployeeFormPayload } from './EmployeeModal';
import { AdvanceModal } from './AdvanceModal';
import { PayrollSettlementModal } from './PayrollSettlementModal';

interface PersonnelManagerProps {
  employees: Employee[];
  salaryAdvances: SalaryAdvance[];
  salaryPayments: SalaryPayment[];
  canCreate?: boolean;
  canEdit?: boolean;
  canPay?: boolean;
  canExport?: boolean;
  lang: Language;
  onCreateEmployee: (payload: EmployeeFormPayload) => Promise<void>;
  onUpdateEmployee: (id: string, payload: EmployeeFormPayload) => Promise<void>;
  onRecordAdvance: (params: {
    employeeId: string;
    amountTnd: number;
    advanceDate: string;
    paymentMode: 'ESPECES' | 'CHEQUE' | 'VIREMENT';
    notes?: string;
  }) => Promise<SalaryAdvance>;
  onRecordSettlement: (params: {
    employeeId: string;
    periodMonth: string;
    paymentDate: string;
    paymentMode: 'ESPECES' | 'CHEQUE' | 'VIREMENT';
    notes?: string;
  }) => Promise<SalaryPayment>;
  onPrintAdvance: (adv: SalaryAdvance) => void;
  onPrintAdvanceRP80?: (adv: SalaryAdvance) => void;
  onPrintSettlement: (pay: SalaryPayment) => void;
  onExportExcel: () => void;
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

export const PersonnelManager: React.FC<PersonnelManagerProps> = ({
  employees,
  salaryAdvances,
  salaryPayments,
  canCreate = false,
  canEdit = false,
  canPay = false,
  canExport = false,
  lang = 'fr',
  onCreateEmployee,
  onUpdateEmployee,
  onRecordAdvance,
  onRecordSettlement,
  onPrintAdvance,
  onPrintAdvanceRP80,
  onPrintSettlement,
  onExportExcel,
}) => {
  const currentMonthStr = new Date().toISOString().slice(0, 7);
  const [periodMonth, setPeriodMonth] = useState<string>(currentMonthStr);
  const [activeTab, setActiveTab] = useState<'PAYROLL' | 'EMPLOYEES' | 'HISTORY'>('PAYROLL');

  const [isEmpModalOpen, setIsEmpModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [advanceModalPreselectId, setAdvanceModalPreselectId] = useState<string | undefined>(
    undefined
  );
  const [isAdvanceModalOpen, setIsAdvanceModalOpen] = useState(false);
  const [settlingEmployee, setSettlingEmployee] = useState<Employee | null>(null);

  const activeEmployees = employees.filter((e) => e.is_active);
  const monthAdvances = salaryAdvances.filter((a) => a.period_month === periodMonth);
  const monthPayments = salaryPayments.filter((p) => p.period_month === periodMonth);

  const totalBasePayroll = activeEmployees.reduce(
    (sum, e) => sum + Number(e.base_salary_tnd || 0),
    0
  );
  const totalMonthAdvances = monthAdvances.reduce(
    (sum, a) => sum + Number(a.amount_tnd || 0),
    0
  );
  const totalMonthNetPaid = monthPayments.reduce(
    (sum, p) => sum + Number(p.net_paid_tnd || 0),
    0
  );

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="erp-glass-card p-5 rounded-2xl flex items-center justify-between">
          <div>
            <span className="text-xs text-violet-200/75 font-medium block">
              {lang === 'ar' ? 'الموظفون المباشرون' : 'Effectif Actif'}
            </span>
            <span className="font-mono tabular-nums text-2xl font-black text-white mt-0.5 block">
              {activeEmployees.length} / {employees.length}
            </span>
          </div>
          <div className="p-2.5 bg-violet-500/15 border border-violet-400/25 text-violet-300 rounded-xl">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="erp-glass-card p-5 rounded-2xl flex items-center justify-between">
          <div>
            <span className="text-xs text-violet-200/75 font-medium block">
              {lang === 'ar' ? 'إجمالي الأجور الأساسية' : 'Masse Salariale Base'}
            </span>
            <span className="font-mono tabular-nums text-2xl font-black text-white mt-0.5 block">
              {totalBasePayroll.toFixed(3)} <span className="text-xs font-normal text-violet-300/65">{lang === 'ar' ? 'د.ت' : 'TND'}</span>
            </span>
          </div>
          <div className="p-2.5 bg-violet-500/15 border border-violet-400/25 text-violet-300 rounded-xl">
            <Wallet className="w-5 h-5" />
          </div>
        </div>

        <div className="erp-glass-card p-5 rounded-2xl border-amber-400/20 flex items-center justify-between">
          <div>
            <span className="text-xs text-violet-200/75 font-medium block">
              {lang === 'ar' ? `التسبقات (${periodMonth})` : `Avances (${periodMonth})`}
            </span>
            <span className="font-mono tabular-nums text-2xl font-black text-amber-300 mt-0.5 block">
              {totalMonthAdvances.toFixed(3)} <span className="text-xs font-normal text-amber-200/70">{lang === 'ar' ? 'د.ت' : 'TND'}</span>
            </span>
          </div>
          <div className="p-2.5 bg-amber-500/15 border border-amber-400/25 text-amber-300 rounded-xl">
            <Banknote className="w-5 h-5" />
          </div>
        </div>

        <div className="erp-glass-card p-5 rounded-2xl border-emerald-400/20 flex items-center justify-between">
          <div>
            <span className="text-xs text-violet-200/75 font-medium block">
              {lang === 'ar' ? `الرواتب الخالصة (${periodMonth})` : `Soldes Versés (${periodMonth})`}
            </span>
            <span className="font-mono tabular-nums text-2xl font-black text-emerald-300 mt-0.5 block">
              {totalMonthNetPaid.toFixed(3)} <span className="text-xs font-normal text-emerald-200/70">{lang === 'ar' ? 'د.ت' : 'TND'}</span>
            </span>
          </div>
          <div className="p-2.5 bg-emerald-500/15 border border-emerald-400/25 text-emerald-300 rounded-xl">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="erp-glass-card p-4 rounded-2xl flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('PAYROLL')}
            className={`px-4 py-2 rounded-full text-xs font-bold transition cursor-pointer ${
              activeTab === 'PAYROLL'
                ? 'erp-pill-cta text-white'
                : 'bg-white/[0.06] text-violet-200/80 hover:bg-white/[0.12] border border-violet-300/15'
            }`}
          >
            {lang === 'ar' ? `الرواتب الشهرية (${periodMonth})` : `Paie Mensuelle (${periodMonth})`}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('EMPLOYEES')}
            className={`px-4 py-2 rounded-full text-xs font-bold transition cursor-pointer ${
              activeTab === 'EMPLOYEES'
                ? 'erp-pill-cta text-white'
                : 'bg-white/[0.06] text-violet-200/80 hover:bg-white/[0.12] border border-violet-300/15'
            }`}
          >
            {lang === 'ar' ? `العملة والموظفون (${employees.length})` : `Employés (${employees.length})`}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('HISTORY')}
            className={`px-4 py-2 rounded-full text-xs font-bold transition cursor-pointer ${
              activeTab === 'HISTORY'
                ? 'erp-pill-cta text-white'
                : 'bg-white/[0.06] text-violet-200/80 hover:bg-white/[0.12] border border-violet-300/15'
            }`}
          >
            {lang === 'ar'
              ? `سجل التسبقات والخلاص (${salaryAdvances.length + salaryPayments.length})`
              : `Historique Avances & Règlements (${salaryAdvances.length + salaryPayments.length})`}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl px-3 py-1.5">
            <Calendar className="w-3.5 h-3.5 text-violet-300/70" />
            <input
              type="month"
              value={periodMonth}
              onChange={(e) => setPeriodMonth(e.target.value || currentMonthStr)}
              className="text-xs font-mono font-bold text-white bg-transparent focus:outline-none"
            />
          </div>

          {canExport && (
            <button
              type="button"
              onClick={onExportExcel}
              className="px-3.5 py-2 bg-white/[0.06] hover:bg-white/[0.12] border border-violet-300/18 text-violet-100 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-300" />
              <span>{lang === 'ar' ? 'تصدير Excel' : 'Excel'}</span>
            </button>
          )}

          {canCreate && (
            <>
              <button
                type="button"
                onClick={() => {
                  setAdvanceModalPreselectId(activeEmployees[0]?.id);
                  setIsAdvanceModalOpen(true);
                }}
                className="px-4 py-2 bg-amber-500/90 hover:bg-amber-400 text-slate-950 rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
              >
                <Banknote className="w-4 h-4" />
                <span>{lang === 'ar' ? 'تسبقة جديدة' : 'Nouvelle Avance'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setEditingEmployee(null);
                  setIsEmpModalOpen(true);
                }}
                className="erp-pill-cta px-4 py-2 text-white rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{lang === 'ar' ? 'عامل / موظف جديد' : 'Nouvel Employé'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* TAB 1: Monthly Payroll Table */}
      {activeTab === 'PAYROLL' && (
        <div className="erp-glass-surface rounded-2xl overflow-hidden">
          <div className="p-4 bg-[#1c1730]/90 border-b border-violet-300/12 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 className="font-bold text-xs uppercase tracking-wider text-white">
              {lang === 'ar'
                ? `احتساب وخلاص الرواتب — شهر ${periodMonth}`
                : `Calcul & Règlement de Paie — Période ${periodMonth}`}
            </h3>
            <span className="text-[11px] text-violet-200/70">
              {lang === 'ar'
                ? `الصيغة: الأجر الأساسي − التسبقات (${periodMonth}) − المدفوعات السابقة = الصافي للخلاص`
                : `Formule : Salaire Base − Avances (${periodMonth}) − Paiements Précédents = Net à Payer`}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className={`w-full text-xs ${lang === 'ar' ? 'text-right' : 'text-left'}`}>
              <thead className="bg-[#251f3f]/90 text-violet-200/80 font-bold border-b border-violet-300/12 uppercase text-[11px]">
                <tr>
                  <th className="p-3.5">{lang === 'ar' ? 'العامل / الموظف' : 'Employé'}</th>
                  <th className="p-3.5">{lang === 'ar' ? 'الخطة / الوظيفة' : 'Poste'}</th>
                  <th className={`p-3.5 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                    {lang === 'ar' ? 'الأجر الأساسي' : 'Salaire Base'}
                  </th>
                  <th className={`p-3.5 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                    {lang === 'ar' ? `التسبقات (${periodMonth})` : `Avances (${periodMonth})`}
                  </th>
                  <th className={`p-3.5 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                    {lang === 'ar' ? 'المدفوع مسبقاً' : 'Déjà Payé'}
                  </th>
                  <th className={`p-3.5 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                    {lang === 'ar' ? 'الصافي للدفع' : 'Net à Payer'}
                  </th>
                  <th className="p-3.5 text-center">{lang === 'ar' ? 'الحالة' : 'Statut'}</th>
                  <th className={`p-3.5 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                    {lang === 'ar' ? 'الإجراءات' : 'Actions'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-violet-300/8">
                {activeEmployees.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-violet-300/55 italic">
                      {lang === 'ar'
                        ? 'لا يوجد موظفون مباشرون مسجلون. اضغط على "عامل / موظف جديد".'
                        : 'Aucun employé actif enregistré. Cliquez sur "Nouvel Employé".'}
                    </td>
                  </tr>
                ) : (
                  activeEmployees.map((emp) => {
                    const empAdvances = monthAdvances.filter((a) => a.employee_id === emp.id);
                    const empSettlements = monthPayments.filter((p) => p.employee_id === emp.id);
                    const sumAdv = empAdvances.reduce(
                      (sum, a) => sum + Number(a.amount_tnd || 0),
                      0
                    );
                    const sumPrevPay = empSettlements.reduce(
                      (sum, p) => sum + Number(p.net_paid_tnd || 0),
                      0
                    );
                    const netRemaining = Math.max(
                      0,
                      Math.round((Number(emp.base_salary_tnd) - sumAdv - sumPrevPay) * 1000) / 1000
                    );
                    const settledRecord = empSettlements[0];

                    return (
                      <tr key={emp.id} className="hover:bg-violet-400/[0.06] transition-colors">
                        <td className="p-3.5">
                          <span className="font-bold text-white block">{emp.full_name}</span>
                          <span className="font-mono text-[10px] text-violet-300/65">{emp.code}</span>
                        </td>
                        <td className="p-3.5 text-violet-200/80 font-medium">{emp.role_title}</td>
                        <td
                          className={`p-3.5 font-mono tabular-nums font-bold text-white ${
                            lang === 'ar' ? 'text-left' : 'text-right'
                          }`}
                        >
                          {Number(emp.base_salary_tnd).toFixed(3)} {lang === 'ar' ? 'د.ت' : 'TND'}
                        </td>
                        <td
                          className={`p-3.5 font-mono tabular-nums font-bold text-amber-300 ${
                            lang === 'ar' ? 'text-left' : 'text-right'
                          }`}
                        >
                          {sumAdv > 0 ? `-${sumAdv.toFixed(3)}` : '0.000'}{' '}
                          {lang === 'ar' ? 'د.ت' : 'TND'}
                        </td>
                        <td
                          className={`p-3.5 font-mono tabular-nums text-violet-200/75 ${
                            lang === 'ar' ? 'text-left' : 'text-right'
                          }`}
                        >
                          {sumPrevPay.toFixed(3)} {lang === 'ar' ? 'د.ت' : 'TND'}
                        </td>
                        <td
                          className={`p-3.5 font-mono tabular-nums font-black text-emerald-300 text-sm ${
                            lang === 'ar' ? 'text-left' : 'text-right'
                          }`}
                        >
                          {settledRecord ? '0.000' : netRemaining.toFixed(3)}{' '}
                          {lang === 'ar' ? 'د.ت' : 'TND'}
                        </td>
                        <td className="p-3.5 text-center">
                          {settledRecord ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-400/25 px-2.5 py-0.5 rounded-full">
                              <CheckCircle2 className="w-3 h-3" />
                              {lang === 'ar'
                                ? `خالص (${settledRecord.doc_number})`
                                : `Réglé (${settledRecord.doc_number})`}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-400/25 px-2.5 py-0.5 rounded-full">
                              <Clock className="w-3 h-3" />
                              {lang === 'ar' ? 'في انتظار الخلاص' : 'À régler'}
                            </span>
                          )}
                        </td>
                        <td className={`p-3.5 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {!settledRecord && canCreate && (
                              <button
                                type="button"
                                onClick={() => {
                                  setAdvanceModalPreselectId(emp.id);
                                  setIsAdvanceModalOpen(true);
                                }}
                                className="px-2.5 py-1 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-400/25 rounded-full text-[11px] font-bold cursor-pointer transition"
                              >
                                {lang === 'ar' ? '+ تسبقة' : '+ Avance'}
                              </button>
                            )}
                            {!settledRecord && canPay && (
                              <button
                                type="button"
                                onClick={() => setSettlingEmployee(emp)}
                                className="px-3 py-1 bg-emerald-600/90 hover:bg-emerald-500 text-white rounded-full text-[11px] font-bold cursor-pointer transition"
                              >
                                {lang === 'ar' ? 'خلاص الراتب' : 'Régler Salaire'}
                              </button>
                            )}
                            {settledRecord && (
                              <button
                                type="button"
                                onClick={() => onPrintSettlement(settledRecord)}
                                className="px-3 py-1 bg-white/[0.06] hover:bg-white/[0.14] text-violet-100 border border-violet-300/18 rounded-full text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition"
                              >
                                <Printer className="w-3 h-3" />
                                <span>{lang === 'ar' ? 'كشف الراتب' : 'Bulletin'}</span>
                              </button>
                            )}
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
      )}

      {/* TAB 2: Employee Directory */}
      {activeTab === 'EMPLOYEES' && (
        <div className="erp-glass-surface rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className={`w-full text-xs ${lang === 'ar' ? 'text-right' : 'text-left'}`}>
              <thead className="bg-[#251f3f]/90 text-violet-200/80 font-bold border-b border-violet-300/12 uppercase text-[11px]">
                <tr>
                  <th className="p-3.5">{lang === 'ar' ? 'المعرف' : 'Code'}</th>
                  <th className="p-3.5">{lang === 'ar' ? 'الاسم الكامل' : 'Nom Complet'}</th>
                  <th className="p-3.5">{lang === 'ar' ? 'الوظيفة' : 'Poste'}</th>
                  <th className="p-3.5">{lang === 'ar' ? 'الهاتف' : 'Téléphone'}</th>
                  <th className={`p-3.5 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                    {lang === 'ar' ? 'الأجر الأساسي' : 'Salaire Base'}
                  </th>
                  <th className="p-3.5">{lang === 'ar' ? 'تاريخ الانتداب' : 'Embauche'}</th>
                  <th className="p-3.5">{lang === 'ar' ? 'الحالة' : 'Statut'}</th>
                  <th className={`p-3.5 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                    {lang === 'ar' ? 'الإجراءات' : 'Actions'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-violet-300/8">
                {employees.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-violet-300/55 italic">
                      {lang === 'ar' ? 'لا يوجد أي موظف مسجل.' : 'Aucun employé enregistré.'}
                    </td>
                  </tr>
                ) : (
                  employees.map((emp) => (
                    <tr key={emp.id} className="hover:bg-violet-400/[0.06] transition-colors">
                      <td className="p-3.5 font-mono font-bold text-violet-200">{emp.code}</td>
                      <td className="p-3.5 font-bold text-white">{emp.full_name}</td>
                      <td className="p-3.5 text-violet-200/80">{emp.role_title}</td>
                      <td className="p-3.5 font-mono text-violet-200/75">{emp.phone || '-'}</td>
                      <td
                        className={`p-3.5 font-mono tabular-nums font-bold text-white ${
                          lang === 'ar' ? 'text-left' : 'text-right'
                        }`}
                      >
                        {Number(emp.base_salary_tnd).toFixed(3)} {lang === 'ar' ? 'د.ت' : 'TND'}
                      </td>
                      <td className="p-3.5 font-mono text-violet-200/70">
                        {formatDateSafe(emp.hire_date)}
                      </td>
                      <td className="p-3.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            emp.is_active
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25'
                              : 'bg-white/[0.06] text-violet-300/60 border-violet-300/15'
                          }`}
                        >
                          {emp.is_active
                            ? lang === 'ar'
                              ? 'مباشر'
                              : 'Actif'
                            : lang === 'ar'
                              ? 'غير مباشر'
                              : 'Inactif'}
                        </span>
                      </td>
                      <td className={`p-3.5 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingEmployee(emp);
                              setIsEmpModalOpen(true);
                            }}
                            className="p-1.5 bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 border border-sky-400/25 rounded-lg cursor-pointer transition"
                            title={lang === 'ar' ? 'تعديل بطاقة الموظف' : 'Modifier la fiche employé'}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Advances & Settlements History */}
      {activeTab === 'HISTORY' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Advances List */}
          <div className="erp-glass-surface rounded-2xl overflow-hidden">
            <div className="p-4 bg-[#1c1730]/90 border-b border-violet-300/12 font-bold text-xs uppercase text-white">
              {lang === 'ar'
                ? `وصولات التسبقة المؤرخة (BON-ADV · ${salaryAdvances.length})`
                : `Bons d'Avance Horodatés (BON-ADV · ${salaryAdvances.length})`}
            </div>
            <div className="overflow-x-auto">
              <table className={`w-full text-xs ${lang === 'ar' ? 'text-right' : 'text-left'}`}>
                <thead className="bg-[#251f3f]/90 text-violet-200/80 font-bold text-[10px] uppercase border-b border-violet-300/12">
                  <tr>
                    <th className="p-3">{lang === 'ar' ? 'رقم الوصل والتاريخ' : 'N° Bon & Date'}</th>
                    <th className="p-3">{lang === 'ar' ? 'الموظف' : 'Employé'}</th>
                    <th className={`p-3 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                      {lang === 'ar' ? 'المبلغ' : 'Montant'}
                    </th>
                    <th className="p-3">{lang === 'ar' ? 'الحالة' : 'Statut'}</th>
                    <th className={`p-3 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                      {lang === 'ar' ? 'طباعة' : 'Impr.'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-violet-300/8">
                  {salaryAdvances.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-violet-300/55 italic">
                        {lang === 'ar' ? 'لم تُسجّل أي تسبقة.' : 'Aucune avance accordée.'}
                      </td>
                    </tr>
                  ) : (
                    salaryAdvances.map((a) => (
                      <tr key={a.id} className="hover:bg-violet-400/[0.06] transition-colors">
                        <td className="p-3">
                          <span className="font-mono font-bold text-white block">
                            {a.doc_number}
                          </span>
                          <span className="text-[10px] text-violet-300/65 font-mono">
                            {formatDateSafe(a.advance_date)} ({a.period_month})
                          </span>
                        </td>
                        <td className="p-3 font-bold text-violet-100">{a.employee_name}</td>
                        <td
                          className={`p-3 font-mono tabular-nums font-bold text-amber-300 ${
                            lang === 'ar' ? 'text-left' : 'text-right'
                          }`}
                        >
                          {Number(a.amount_tnd).toFixed(3)} {lang === 'ar' ? 'د.ت' : 'TND'}
                        </td>
                        <td className="p-3">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                              a.is_settled
                                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25'
                                : 'bg-amber-500/15 text-amber-300 border-amber-400/25'
                            }`}
                          >
                            {a.is_settled
                              ? lang === 'ar'
                                ? 'مخصومة'
                                : 'Soldé'
                              : lang === 'ar'
                                ? 'جارية'
                                : 'En cours'}
                          </span>
                        </td>
                        <td className={`p-3 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => onPrintAdvance(a)}
                              className="px-2.5 py-1 bg-white/[0.06] hover:bg-white/[0.14] border border-violet-300/18 rounded-full text-violet-100 font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer transition"
                              title={
                                lang === 'ar'
                                  ? 'طباعة وصل التسبقة (A4)'
                                  : "Imprimer le reçu d'avance (Format A4)"
                              }
                            >
                              <Printer className="w-3 h-3" />
                              <span>A4</span>
                            </button>
                            {onPrintAdvanceRP80 && (
                              <button
                                type="button"
                                onClick={() => onPrintAdvanceRP80(a)}
                                className="px-2.5 py-1 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-400/25 rounded-full font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition"
                                title={lang === 'ar' ? 'طباعة تذكرة' : 'Imprimer Ticket'}
                              >
                                <Receipt className="w-3 h-3 text-amber-300" />
                                <span>{lang === 'ar' ? 'تذكرة' : 'Ticket'}</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Settlements List */}
          <div className="erp-glass-surface rounded-2xl overflow-hidden">
            <div className="p-4 bg-[#1c1730]/90 border-b border-violet-300/12 font-bold text-xs uppercase text-white">
              {lang === 'ar'
                ? `خلاصات الرواتب الشهرية المختومة (BON-PAY · ${salaryPayments.length})`
                : `Règlements Mensuels Clôturés (BON-PAY · ${salaryPayments.length})`}
            </div>
            <div className="overflow-x-auto">
              <table className={`w-full text-xs ${lang === 'ar' ? 'text-right' : 'text-left'}`}>
                <thead className="bg-[#251f3f]/90 text-violet-200/80 font-bold text-[10px] uppercase border-b border-violet-300/12">
                  <tr>
                    <th className="p-3">{lang === 'ar' ? 'رقم الوصل والشهر' : 'N° Bon & Mois'}</th>
                    <th className="p-3">{lang === 'ar' ? 'الموظف' : 'Employé'}</th>
                    <th className={`p-3 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                      {lang === 'ar' ? 'الصافي المدفوع' : 'Net Versé'}
                    </th>
                    <th className={`p-3 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                      {lang === 'ar' ? 'طباعة' : 'Impr.'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-violet-300/8">
                  {salaryPayments.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="p-6 text-center text-violet-300/55 italic">
                        {lang === 'ar'
                          ? 'لم يُسجل أي خلاص شهري مختوم.'
                          : 'Aucun règlement mensuel clôturé.'}
                      </td>
                    </tr>
                  ) : (
                    salaryPayments.map((p) => (
                      <tr key={p.id} className="hover:bg-violet-400/[0.06] transition-colors">
                        <td className="p-3">
                          <span className="font-mono font-bold text-white block">
                            {p.doc_number}
                          </span>
                          <span className="text-[10px] text-violet-300/65 font-mono">
                            {lang === 'ar' ? 'شهر' : 'Mois'} {p.period_month} ·{' '}
                            {formatDateSafe(p.payment_date)}
                          </span>
                        </td>
                        <td className="p-3">
                          <span className="font-bold text-violet-100 block">{p.employee_name}</span>
                          <span className="text-[10px] text-violet-300/65 font-mono">
                            {lang === 'ar' ? 'الأساسي' : 'Base'} {Number(p.base_salary_tnd).toFixed(3)} −{' '}
                            {lang === 'ar' ? 'التسبقات' : 'Avances'}{' '}
                            {Number(p.total_advances_tnd).toFixed(3)}
                          </span>
                        </td>
                        <td
                          className={`p-3 font-mono tabular-nums font-black text-emerald-300 ${
                            lang === 'ar' ? 'text-left' : 'text-right'
                          }`}
                        >
                          {Number(p.net_paid_tnd).toFixed(3)} {lang === 'ar' ? 'د.ت' : 'TND'}
                        </td>
                        <td className={`p-3 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                          <button
                            type="button"
                            onClick={() => onPrintSettlement(p)}
                            className="p-1.5 bg-white/[0.06] hover:bg-white/[0.14] border border-violet-300/18 rounded-lg text-violet-100 cursor-pointer transition"
                            title={
                              lang === 'ar'
                                ? 'طباعة كشف / وصل الراتب'
                                : 'Imprimer le bulletin / reçu de salaire'
                            }
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      {isEmpModalOpen && (
        <EmployeeModal
          employee={editingEmployee}
          lang={lang}
          onClose={() => {
            setIsEmpModalOpen(false);
            setEditingEmployee(null);
          }}
          onSubmit={async (payload) => {
            if (editingEmployee) {
              await onUpdateEmployee(editingEmployee.id, payload);
            } else {
              await onCreateEmployee(payload);
            }
          }}
        />
      )}

      {isAdvanceModalOpen && (
        <AdvanceModal
          employees={employees}
          preselectedEmployeeId={advanceModalPreselectId}
          salaryAdvances={salaryAdvances}
          salaryPayments={salaryPayments}
          lang={lang}
          onClose={() => setIsAdvanceModalOpen(false)}
          onSubmit={async (params) => {
            const adv = await onRecordAdvance(params);
            onPrintAdvance(adv);
          }}
        />
      )}

      {settlingEmployee && (
        <PayrollSettlementModal
          employee={settlingEmployee}
          periodMonth={periodMonth}
          monthAdvances={monthAdvances.filter((a) => a.employee_id === settlingEmployee.id)}
          previousSettlements={monthPayments.filter(
            (p) => p.employee_id === settlingEmployee.id
          )}
          lang={lang}
          onClose={() => setSettlingEmployee(null)}
          onSubmit={async (params) => {
            const pay = await onRecordSettlement(params);
            onPrintSettlement(pay);
          }}
        />
      )}
    </div>
  );
};
