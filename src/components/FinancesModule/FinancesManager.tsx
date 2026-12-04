import React, { useState } from 'react';
import {
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  TrendingUp,
  Plus,
  FileSpreadsheet,
  Receipt,
  Tag,
  AlertCircle,
  RefreshCw,
  Users,
} from 'lucide-react';
import {
  ProductionBatch,
  GrignonSale,
  PurchaseBatch,
  PurchasePayment,
  ExpenseItem,
  OliveReception,
  ReceptionPayment,
  SalaryAdvance,
  SalaryPayment,
  SalesVoucher,
  SalesVoucherPayment,
} from '../../types/production';
import { Language, formatPaymentModeLabel } from '../../lib/i18n';
import {
  buildSupplierStatementLine,
  buildSalesCustomerStatementLine,
} from '../../lib/statements';
import { getLocalTodayIsoDate } from '../../lib/dateUtils';

export type ExpenseCreateInput = Omit<ExpenseItem, 'id' | 'created_at'>;

interface FinancesManagerProps {
  receptions?: OliveReception[];
  receptionPayments?: ReceptionPayment[];
  productionBatches: ProductionBatch[];
  grignonSales: GrignonSale[];
  salesVouchers?: SalesVoucher[];
  salesVoucherPayments?: SalesVoucherPayment[];
  legacySalesPayeFallback?: boolean;
  purchases: PurchaseBatch[];
  purchasePayments?: PurchasePayment[];
  legacyPayeFallback?: boolean;
  expenses: ExpenseItem[];
  salaryAdvances?: SalaryAdvance[];
  salaryPayments?: SalaryPayment[];
  canCreate?: boolean;
  canExport?: boolean;
  currentOperator: string;
  lang: Language;
  onAddExpense: (expense: ExpenseCreateInput) => Promise<void>;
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

export const FinancesManager: React.FC<FinancesManagerProps> = ({
  receptions = [],
  receptionPayments = [],
  grignonSales,
  salesVouchers = [],
  salesVoucherPayments = [],
  legacySalesPayeFallback = false,
  purchases,
  purchasePayments = [],
  legacyPayeFallback = false,
  expenses,
  salaryAdvances = [],
  salaryPayments = [],
  canCreate = false,
  canExport = false,
  currentOperator,
  lang,
  onAddExpense,
  onExportExcel,
}) => {
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [expDate, setExpDate] = useState(getLocalTodayIsoDate());
  const [expCategory, setExpCategory] =
    useState<ExpenseItem['category']>('ENERGIE_ELECTRICITE');
  const [expLabel, setExpLabel] = useState('');
  const [expAmount, setExpAmount] = useState<string>('');
  const [expBeneficiary, setExpBeneficiary] = useState('');
  const [expPaymentMode, setExpPaymentMode] =
    useState<ExpenseItem['payment_mode']>('ESPECES');
  const [isSubmittingExpense, setIsSubmittingExpense] = useState(false);
  const [expenseError, setExpenseError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<
    'OVERVIEW' | 'RECEPTIONS_CASH' | 'EXPENSES' | 'PAYROLL'
  >('OVERVIEW');

  // 1. Réceptions Olives
  const receptionsFactureTotal = receptions.reduce(
    (sum, r) => sum + Number(r.total_milling_fee_tnd || 0),
    0
  );
  const receptionsEncaisseReel = receptionPayments.reduce(
    (sum, p) => sum + Number(p.amount_tnd || 0),
    0
  );
  const receptionsEncaisseCash = receptionPayments
    .filter((p) => p.payment_mode === 'ESPECES')
    .reduce((sum, p) => sum + Number(p.amount_tnd || 0), 0);
  const receptionsRestantAEncaisser = receptions.reduce(
    (sum, r) => sum + Number(r.remaining_amount_tnd || 0),
    0
  );

  const receptionsPayesCount = receptions.filter((r) => r.payment_status === 'PAYE').length;
  const receptionsPartielsCount = receptions.filter((r) => r.payment_status === 'PARTIEL').length;
  const receptionsImpayesCount = receptions.filter((r) => r.payment_status === 'IMPAYE').length;

  // 2. Grignons & Bons de Vente
  const grignonRevenue = grignonSales
    .filter((s) => s.payment_status === 'PAYE')
    .reduce((acc, s) => acc + Number(s.total_price_tnd || 0), 0);

  const grignonUnpaid = grignonSales
    .filter((s) => s.payment_status === 'IMPAYE')
    .reduce((acc, s) => acc + Number(s.total_price_tnd || 0), 0);

  const salesLines = salesVouchers.map((v) =>
    buildSalesCustomerStatementLine(v, salesVoucherPayments, {
      legacyPayeFallback: legacySalesPayeFallback,
    })
  );
  const bonVentePaidRevenue = salesLines.reduce((acc, line) => acc + line.paidAmountTnd, 0);
  const bonVenteUnpaid = salesLines.reduce((acc, line) => acc + line.remainingAmountTnd, 0);
  const salesPaymentFeed = [
    ...salesVoucherPayments.map((p) => ({
      id: p.id,
      date: p.payment_date || p.created_at.slice(0, 10),
      doc_number: p.doc_number,
      client_name: p.client_name,
      mode: p.payment_mode,
      operator: p.operator,
      amount: Number(p.amount_tnd || 0),
    })),
    ...salesLines
      .filter((l) => l.payments.length === 0 && l.paidAmountTnd > 0.001)
      .map((l) => ({
        id: `legacy-${l.voucher.id}`,
        date: l.isoDate,
        doc_number: l.voucher.doc_number,
        client_name: l.voucher.client_name,
        mode: 'ESPECES' as const,
        operator: l.voucher.paid_by || l.voucher.operator,
        amount: l.paidAmountTnd,
      })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  // 3. Décaissements réels (Paiements achats réels + Charges + Masse salariale)
  const purchaseLines = purchases.map((p) =>
    buildSupplierStatementLine(p, purchasePayments, { legacyPayeFallback })
  );
  const purchasesOutflow = purchaseLines.reduce((acc, line) => acc + line.paidAmountTnd, 0);
  const purchasesSupplierDebt = purchaseLines.reduce(
    (acc, line) => acc + line.remainingAmountTnd,
    0
  );

  const expensesOutflow = expenses.reduce((acc, e) => acc + Number(e.amount_tnd || 0), 0);

  const advancesOutflow = salaryAdvances.reduce((acc, a) => acc + Number(a.amount_tnd || 0), 0);
  const netSalariesOutflow = salaryPayments.reduce(
    (acc, p) => acc + Number(p.net_paid_tnd || 0),
    0
  );
  const payrollOutflow = advancesOutflow + netSalariesOutflow;

  // 4. Totaux de trésorerie RÉELLE
  const totalInflows = receptionsEncaisseReel + grignonRevenue + bonVentePaidRevenue;
  const totalOutflows = purchasesOutflow + expensesOutflow + payrollOutflow;
  const netCashflow = totalInflows - totalOutflows;

  const totalCreancesGlobales =
    receptionsRestantAEncaisser + grignonUnpaid + bonVenteUnpaid;

  // Daily Cash breakdown from receptionPayments
  const dailyCashBreakdown = React.useMemo(() => {
    const map = new Map<
      string,
      { total: number; count: number; especes: number; cheques: number }
    >();
    receptionPayments.forEach((p) => {
      const d = p.payment_date || p.created_at.slice(0, 10);
      const curr = map.get(d) || { total: 0, count: 0, especes: 0, cheques: 0 };
      curr.total += Number(p.amount_tnd || 0);
      curr.count += 1;
      if (p.payment_mode === 'ESPECES') curr.especes += Number(p.amount_tnd || 0);
      else curr.cheques += Number(p.amount_tnd || 0);
      map.set(d, curr);
    });
    return Array.from(map.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([date, data]) => ({ date, ...data }));
  }, [receptionPayments]);

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setExpenseError(null);

    const parsedAmount = Number(expAmount);
    if (!expLabel.trim()) {
      setExpenseError(
        lang === 'ar' ? 'يرجى إدخال بيان المصروف.' : 'Veuillez saisir le libellé de la dépense.'
      );
      return;
    }
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      setExpenseError(
        lang === 'ar' ? 'يرجى إدخال مبلغ صالح (> 0).' : 'Veuillez saisir un montant valide (> 0).'
      );
      return;
    }

    setIsSubmittingExpense(true);
    try {
      await onAddExpense({
        date: expDate || getLocalTodayIsoDate(),
        category: expCategory,
        label: expLabel.trim(),
        amount_tnd: Math.round(parsedAmount * 1000) / 1000,
        beneficiary: expBeneficiary.trim() || undefined,
        payment_mode: expPaymentMode,
        operator: currentOperator,
      });
      setIsExpenseModalOpen(false);
      setExpLabel('');
      setExpAmount('');
      setExpBeneficiary('');
    } catch (err: any) {
      setExpenseError(
        err?.message ||
          (lang === 'ar'
            ? 'حدث خطأ أثناء تسجيل المصروف.'
            : "Erreur lors de l'enregistrement de la dépense.")
      );
    } finally {
      setIsSubmittingExpense(false);
    }
  };

  const formatExpenseCategory = (cat: ExpenseItem['category']): string => {
    if (lang !== 'ar') return cat.replace('_', ' ');
    switch (cat) {
      case 'ENERGIE_ELECTRICITE':
        return 'الكهرباء والطاقة (STEG)';
      case 'MAIN_DOEUVRE':
        return 'اليد العاملة الموسمية';
      case 'MAINTENANCE_PIECES':
        return 'الصيانة وقطع الغيار';
      case 'EAU_ASSAINISSEMENT':
        return 'الماء والتنظيف';
      case 'TRANSPORT':
        return 'الوقود والنقل';
      default:
        return 'مصاريف متنوعة';
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Top KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Recettes Réelles Encaissées */}
        <div className="erp-glass-card p-5 rounded-2xl border-emerald-400/20">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-violet-200/75">
              {lang === 'ar' ? 'المقابيض الفعلية بالصندوق' : 'Recettes Réelles Encaissées'}
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-400/25 flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4 text-emerald-300" />
            </div>
          </div>
          <div className="text-2xl font-black text-emerald-300 font-mono tabular-nums">
            {totalInflows.toLocaleString(undefined, {
              minimumFractionDigits: 3,
              maximumFractionDigits: 3,
            })}{' '}
            <span className="text-xs font-normal text-emerald-200/70">{lang === 'ar' ? 'د.ت' : 'TND'}</span>
          </div>
          <div className="text-[11px] text-violet-200/70 mt-1.5 flex items-center gap-2 flex-wrap">
            <span>
              {lang === 'ar' ? 'الاستلامات:' : 'Réceptions:'} {receptionsEncaisseReel.toFixed(3)}
            </span>{' '}
            &bull;{' '}
            <span>
              {lang === 'ar' ? 'الفيتورة:' : 'Grignons:'} {grignonRevenue.toFixed(3)}
            </span>{' '}
            &bull;{' '}
            <span>
              {lang === 'ar' ? 'وصولات البيع:' : 'Bons de vente:'} {bonVentePaidRevenue.toFixed(3)}
            </span>
          </div>
        </div>

        {/* Total Décaissements (Achats + Charges + Salaires) */}
        <div className="erp-glass-card p-5 rounded-2xl border-rose-400/20">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-violet-200/75">
              {lang === 'ar'
                ? 'المصاريف والمشتريات والأجور'
                : 'Décaissements (Achats, Charges, Paie)'}
            </span>
            <div className="w-8 h-8 rounded-xl bg-rose-500/15 border border-rose-400/25 flex items-center justify-center">
              <ArrowDownRight className="w-4 h-4 text-rose-300" />
            </div>
          </div>
          <div className="text-2xl font-black text-rose-300 font-mono tabular-nums">
            {totalOutflows.toLocaleString(undefined, {
              minimumFractionDigits: 3,
              maximumFractionDigits: 3,
            })}{' '}
            <span className="text-xs font-normal text-rose-200/70">{lang === 'ar' ? 'د.ت' : 'TND'}</span>
          </div>
          <div className="text-[11px] text-violet-200/70 mt-1.5 flex items-center gap-1.5 flex-wrap">
            <span>
              {lang === 'ar' ? 'المشتريات:' : 'Achats:'} {purchasesOutflow.toFixed(3)}
            </span>{' '}
            &bull;{' '}
            <span>
              {lang === 'ar' ? 'المصاريف:' : 'Charges:'} {expensesOutflow.toFixed(3)}
            </span>{' '}
            &bull;{' '}
            <span>
              {lang === 'ar' ? 'الأجور:' : 'Paie:'} {payrollOutflow.toFixed(3)}
            </span>
            {purchasesSupplierDebt > 0.001 && (
              <span className="text-rose-300 font-semibold">
                &bull; {lang === 'ar' ? 'ديون المزودين:' : 'Dettes fourn.:'}{' '}
                {purchasesSupplierDebt.toFixed(3)}
              </span>
            )}
          </div>
        </div>

        {/* Solde Net de Caisse */}
        <div
          className={`p-5 rounded-2xl border backdrop-blur-xl shadow-lg ${
            netCashflow >= 0
              ? 'bg-gradient-to-br from-[#211b3b]/95 via-[#1c1733]/95 to-emerald-950/75 text-white border-emerald-400/25'
              : 'bg-gradient-to-br from-[#211b3b]/95 via-[#1c1733]/95 to-rose-950/75 text-white border-rose-400/25'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-violet-200/80">
              {lang === 'ar' ? 'السيولة الصافية بالصندوق' : 'Solde Net de Caisse'}
            </span>
            <div className="w-8 h-8 rounded-xl bg-white/[0.08] border border-violet-300/20 flex items-center justify-center">
              <Wallet className="w-4 h-4 text-amber-300" />
            </div>
          </div>
          <div className="text-2xl font-black font-mono tabular-nums text-white">
            {netCashflow.toLocaleString(undefined, {
              minimumFractionDigits: 3,
              maximumFractionDigits: 3,
            })}{' '}
            <span className="text-xs font-normal text-violet-200/75">{lang === 'ar' ? 'د.ت' : 'TND'}</span>
          </div>
          <div
            className={`text-[11px] mt-1.5 font-semibold ${
              netCashflow >= 0 ? 'text-emerald-300' : 'text-rose-300'
            }`}
          >
            {netCashflow >= 0
              ? lang === 'ar'
                ? '✓ رصيد إيجابي بالصندوق'
                : '✓ Trésorerie positive'
              : lang === 'ar'
              ? '⚠ عجز في السيولة'
              : '⚠ Trésorerie négative'}
          </div>
        </div>

        {/* Créances à Recouvrer */}
        <div className="erp-glass-card p-5 rounded-2xl border-amber-400/20">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-violet-200/75">
              {lang === 'ar' ? 'مستحقات معلقة بالذمة' : 'Créances Clients à Recouvrer'}
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-400/25 flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-amber-300" />
            </div>
          </div>
          <div className="text-2xl font-black text-amber-300 font-mono tabular-nums">
            {totalCreancesGlobales.toLocaleString(undefined, {
              minimumFractionDigits: 3,
              maximumFractionDigits: 3,
            })}{' '}
            <span className="text-xs font-normal text-amber-200/70">{lang === 'ar' ? 'د.ت' : 'TND'}</span>
          </div>
          <div className="text-[11px] text-violet-200/70 mt-1.5">
            {lang === 'ar'
              ? `الاستلامات: ${receptionsRestantAEncaisser.toFixed(3)} · الفيتورة: ${grignonUnpaid.toFixed(
                  3
                )} · وصولات البيع: ${bonVenteUnpaid.toFixed(3)}`
              : `Réceptions: ${receptionsRestantAEncaisser.toFixed(3)} · Grignons: ${grignonUnpaid.toFixed(
                  3
                )} · Bons de vente: ${bonVenteUnpaid.toFixed(3)}`}
          </div>
        </div>
      </div>

      {/* 2. Synthèse Détaillée Réceptions Olives */}
      <div className="erp-glass-card p-5 rounded-2xl">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-violet-300/12">
          <div>
            <h3 className="font-extrabold text-sm text-white flex items-center gap-2">
              <Receipt className="w-4 h-4 text-amber-300" />
              <span>
                {lang === 'ar'
                  ? 'الملخص المالي لوصولات استلام الزيتون'
                  : "Synthèse Financière des Réceptions d'Olives"}
              </span>
            </h3>
            <p className="text-xs text-violet-200/70 mt-0.5">
              {lang === 'ar'
                ? 'مطابقة معاليم العصر المفوترة مع المبالغ المستخلصة فعلياً'
                : 'Rapprochement entre facturation de trituration et encaissements effectifs'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
            <span className="px-2.5 py-1 bg-emerald-500/15 text-emerald-300 border border-emerald-400/25 font-bold rounded-full">
              {receptionsPayesCount} {lang === 'ar' ? 'خالصة' : 'Soldés'}
            </span>
            <span className="px-2.5 py-1 bg-amber-500/15 text-amber-300 border border-amber-400/25 font-bold rounded-full">
              {receptionsPartielsCount} {lang === 'ar' ? 'جزئية' : 'Partiels'}
            </span>
            <span className="px-2.5 py-1 bg-rose-500/15 text-rose-300 border border-rose-400/25 font-bold rounded-full">
              {receptionsImpayesCount} {lang === 'ar' ? 'غير خالصة' : 'Impayés'}
            </span>
            {canExport && (
              <button
                type="button"
                onClick={onExportExcel}
                className="px-3.5 py-1.5 bg-white/[0.06] hover:bg-white/[0.12] border border-violet-300/18 rounded-full text-xs font-sans font-bold text-violet-100 flex items-center gap-1.5 transition cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-300" />
                <span>{lang === 'ar' ? 'تصدير الميزانية' : 'Exporter Bilan'}</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-center">
          <div className="p-4 bg-[#151126]/80 rounded-2xl border border-violet-300/12">
            <span className="text-xs text-violet-300/70 font-bold uppercase block">
              {lang === 'ar' ? '1. إجمالي معاليم العصر' : '1. Total Facturé (Théorique)'}
            </span>
            <span className="font-mono tabular-nums text-2xl font-black text-white block mt-1">
              {receptionsFactureTotal.toFixed(3)}{' '}
              <span className="text-xs font-normal text-violet-300/65">{lang === 'ar' ? 'د.ت' : 'TND'}</span>
            </span>
          </div>

          <div className="p-4 bg-emerald-500/[0.08] rounded-2xl border border-emerald-400/25">
            <span className="text-xs text-emerald-300 font-bold uppercase block">
              {lang === 'ar' ? '2. المستخلص الفعلي بالصندوق' : '2. Total Réellement Encaissé'}
            </span>
            <span className="font-mono tabular-nums text-2xl font-black text-emerald-300 block mt-1">
              {receptionsEncaisseReel.toFixed(3)}{' '}
              <span className="text-xs font-normal text-emerald-200/75">{lang === 'ar' ? 'د.ت' : 'TND'}</span>
            </span>
            <span className="text-[11px] text-emerald-200/80 mt-0.5 block">
              {lang === 'ar'
                ? `منها ${receptionsEncaisseCash.toFixed(3)} د.ت نقداً`
                : `Dont ${receptionsEncaisseCash.toFixed(3)} TND en espèces`}
            </span>
          </div>

          <div className="p-4 bg-amber-500/[0.08] rounded-2xl border border-amber-400/25">
            <span className="text-xs text-amber-300 font-bold uppercase block">
              {lang === 'ar' ? '3. المتبقي بالذمة للتحصيل' : '3. Reste à Encaisser (Créances)'}
            </span>
            <span className="font-mono tabular-nums text-2xl font-black text-amber-300 block mt-1">
              {receptionsRestantAEncaisser.toFixed(3)}{' '}
              <span className="text-xs font-normal text-amber-200/75">{lang === 'ar' ? 'د.ت' : 'TND'}</span>
            </span>
          </div>
        </div>
      </div>

      {/* 3. Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-violet-300/12 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('OVERVIEW')}
          className={`px-4 py-2 rounded-full text-xs font-bold transition cursor-pointer ${
            activeTab === 'OVERVIEW'
              ? 'erp-pill-cta text-white'
              : 'bg-white/[0.06] text-violet-200/80 hover:bg-white/[0.12] border border-violet-300/15'
          }`}
        >
          {lang === 'ar'
            ? `سجل المقابيض (${receptionPayments.length})`
            : `Journal des Encaissements (${receptionPayments.length})`}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('RECEPTIONS_CASH')}
          className={`px-4 py-2 rounded-full text-xs font-bold transition cursor-pointer ${
            activeTab === 'RECEPTIONS_CASH'
              ? 'erp-pill-cta text-white'
              : 'bg-white/[0.06] text-violet-200/80 hover:bg-white/[0.12] border border-violet-300/15'
          }`}
        >
          {lang === 'ar' ? 'الملخص اليومي' : 'Récapitulatif Journalier'}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('EXPENSES')}
          className={`px-4 py-2 rounded-full text-xs font-bold transition cursor-pointer ${
            activeTab === 'EXPENSES'
              ? 'erp-pill-cta text-white'
              : 'bg-white/[0.06] text-violet-200/80 hover:bg-white/[0.12] border border-violet-300/15'
          }`}
        >
          {lang === 'ar'
            ? `المصاريف والتكاليف (${expenses.length})`
            : `Charges & Dépenses (${expenses.length})`}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('PAYROLL')}
          className={`px-4 py-2 rounded-full text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'PAYROLL'
              ? 'erp-pill-cta text-white'
              : 'bg-white/[0.06] text-violet-200/80 hover:bg-white/[0.12] border border-violet-300/15'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>
            {lang === 'ar'
              ? `الأجور والتسبقات (${salaryAdvances.length + salaryPayments.length})`
              : `Salaires & Avances (${salaryAdvances.length + salaryPayments.length})`}
          </span>
        </button>
      </div>

      {/* TAB 1: Journal des Versements Réceptions & Bons de Vente Encaissés */}
      {activeTab === 'OVERVIEW' && (
        <div className="space-y-4">
          <div className="erp-glass-surface rounded-2xl overflow-hidden">
            <div className="p-4 bg-[#1c1730]/90 border-b border-violet-300/12 flex items-center justify-between">
              <h3 className="font-bold text-xs uppercase tracking-wider text-white">
                {lang === 'ar'
                  ? 'سجل الدفعات المستخلصة (وصولات الاستلام)'
                  : 'Historique des Versements Reçus (Bons de Réception)'}
              </h3>
              <span className="font-mono tabular-nums text-xs text-violet-200/75">
                {lang === 'ar' ? 'مجموع المقابيض:' : 'Total perçu :'} {receptionsEncaisseReel.toFixed(3)}{' '}
                {lang === 'ar' ? 'د.ت' : 'TND'}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className={`w-full ${lang === 'ar' ? 'text-right' : 'text-left'} text-xs`}>
                <thead className="bg-[#251f3f]/90 text-violet-200/80 font-bold uppercase text-[10px] border-b border-violet-300/12">
                  <tr>
                    <th className="p-3">{lang === 'ar' ? 'التاريخ' : 'Date'}</th>
                    <th className="p-3">{lang === 'ar' ? 'رقم الوصل' : 'N° Bon'}</th>
                    <th className="p-3">{lang === 'ar' ? 'الحريف / الفلاح' : 'Client / Producteur'}</th>
                    <th className="p-3">{lang === 'ar' ? 'طريقة الدفع' : 'Mode'}</th>
                    <th className="p-3">{lang === 'ar' ? 'المرجع' : 'Référence'}</th>
                    <th className="p-3">{lang === 'ar' ? 'المسؤول' : 'Opérateur'}</th>
                    <th className={`p-3 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                      {lang === 'ar' ? 'المبلغ المستخلص' : 'Montant Encaissé'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-violet-300/8 font-medium">
                  {receptionPayments.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-violet-300/55 italic">
                        {lang === 'ar'
                          ? 'لا توجد أي دفعات مسجلة حالياً.'
                          : "Aucun versement enregistré pour l'instant."}
                      </td>
                    </tr>
                  ) : (
                    receptionPayments.map((p) => (
                      <tr key={p.id} className="hover:bg-violet-400/[0.06] transition-colors">
                        <td className="p-3 font-mono text-violet-200/75">
                          {formatDateSafe(p.payment_date || p.created_at.slice(0, 10))}
                        </td>
                        <td className="p-3 font-mono font-bold text-white">
                          {p.ticket_number}
                        </td>
                        <td className="p-3 font-bold text-violet-100">{p.party_name}</td>
                        <td className="p-3">
                          <span className="font-mono text-[10px] bg-white/[0.07] border border-violet-300/15 text-violet-100 px-2.5 py-0.5 rounded-full font-bold">
                            {formatPaymentModeLabel(p.payment_mode, lang)}
                          </span>
                        </td>
                        <td className="p-3 text-violet-300/70 font-mono text-[11px]">
                          {p.reference || '—'}
                        </td>
                        <td className="p-3 text-violet-200/75">{p.operator}</td>
                        <td className={`p-3 ${lang === 'ar' ? 'text-left' : 'text-right'} font-mono tabular-nums font-black text-emerald-300 text-sm`}>
                          +{Number(p.amount_tnd).toFixed(3)} {lang === 'ar' ? 'د.ت' : 'TND'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="erp-glass-surface rounded-2xl overflow-hidden">
            <div className="p-4 bg-emerald-500/[0.08] border-b border-emerald-400/20 flex items-center justify-between">
              <h3 className="font-bold text-xs uppercase tracking-wider text-emerald-200">
                {lang === 'ar' ? 'مقابيض وصولات البيع' : 'Encaissements Bons de Vente (BON-VTE)'}
              </h3>
              <span className="font-mono tabular-nums text-xs font-bold text-emerald-300">
                {salesPaymentFeed.length} {lang === 'ar' ? 'دفعة' : 'règlement(s)'} · +{bonVentePaidRevenue.toFixed(3)}{' '}
                {lang === 'ar' ? 'د.ت' : 'TND'}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className={`w-full ${lang === 'ar' ? 'text-right' : 'text-left'} text-xs`}>
                <thead className="bg-[#251f3f]/90 text-violet-200/80 font-bold uppercase text-[10px] border-b border-violet-300/12">
                  <tr>
                    <th className="p-3">{lang === 'ar' ? 'التاريخ' : 'Date'}</th>
                    <th className="p-3">{lang === 'ar' ? 'رقم الوصل' : 'N° Bon'}</th>
                    <th className="p-3">{lang === 'ar' ? 'الحريف' : 'Client'}</th>
                    <th className="p-3">{lang === 'ar' ? 'الطريقة' : 'Mode'}</th>
                    <th className="p-3">{lang === 'ar' ? 'المسؤول' : 'Validé par'}</th>
                    <th className={`p-3 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                      {lang === 'ar' ? 'المبلغ المستخلص' : 'Montant Encaissé'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-violet-300/8 font-medium">
                  {salesPaymentFeed.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-6 text-center text-violet-300/55 italic">
                        {lang === 'ar'
                          ? 'لا توجد دفعات مستخلصة على وصولات البيع حالياً.'
                          : "Aucun encaissement sur bon de vente enregistré pour l'instant."}
                      </td>
                    </tr>
                  ) : (
                    salesPaymentFeed.map((item) => (
                      <tr key={item.id} className="hover:bg-violet-400/[0.06] transition-colors">
                        <td className="p-3 font-mono text-violet-200/75">
                          {formatDateSafe(item.date)}
                        </td>
                        <td className="p-3 font-mono font-bold text-white">
                          {item.doc_number}
                        </td>
                        <td className="p-3 font-bold text-violet-100">{item.client_name}</td>
                        <td className="p-3">
                          <span className="font-mono text-[10px] bg-white/[0.07] border border-violet-300/15 text-violet-100 px-2.5 py-0.5 rounded-full font-bold">
                            {formatPaymentModeLabel(item.mode, lang)}
                          </span>
                        </td>
                        <td className="p-3 text-violet-200/75">{item.operator}</td>
                        <td className={`p-3 ${lang === 'ar' ? 'text-left' : 'text-right'} font-mono tabular-nums font-black text-emerald-300 text-sm`}>
                          +{Number(item.amount).toFixed(3)} {lang === 'ar' ? 'د.ت' : 'TND'}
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

      {/* TAB 2: Récapitulatif Journalier des Encaissements */}
      {activeTab === 'RECEPTIONS_CASH' && (
        <div className="erp-glass-surface rounded-2xl overflow-hidden">
          <div className="p-4 bg-[#1c1730]/90 border-b border-violet-300/12 flex items-center justify-between">
            <h3 className="font-bold text-xs uppercase tracking-wider text-white">
              {lang === 'ar' ? 'المقابيض المجمعة حسب اليوم' : 'Encaissements Groupés par Journée'}
            </h3>
            <span className="font-mono tabular-nums text-xs text-violet-200/75">
              {dailyCashBreakdown.length} {lang === 'ar' ? 'يوم' : 'journée(s)'}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className={`w-full ${lang === 'ar' ? 'text-right' : 'text-left'} text-xs`}>
              <thead className="bg-[#251f3f]/90 text-violet-200/80 font-bold uppercase text-[10px] border-b border-violet-300/12">
                <tr>
                  <th className="p-3">{lang === 'ar' ? 'التاريخ' : 'Date'}</th>
                  <th className="p-3 text-center">{lang === 'ar' ? 'عدد الدفعات' : 'Nombre Versements'}</th>
                  <th className={`p-3 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                    {lang === 'ar' ? 'نقداً (د.ت)' : 'Espèces (TND)'}
                  </th>
                  <th className={`p-3 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                    {lang === 'ar' ? 'صكوك / أخرى (د.ت)' : 'Chèques / Autres (TND)'}
                  </th>
                  <th className={`p-3 ${lang === 'ar' ? 'text-left' : 'text-right'} text-emerald-300 font-bold`}>
                    {lang === 'ar' ? 'إجمالي المقابيض (د.ت)' : 'Total Encaissé (TND)'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-violet-300/8 font-medium">
                {dailyCashBreakdown.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-violet-300/55 italic">
                      {lang === 'ar'
                        ? 'لا توجد مقابيض يومية للعرض.'
                        : 'Aucun encaissement journalier à afficher.'}
                    </td>
                  </tr>
                ) : (
                  dailyCashBreakdown.map((row) => (
                    <tr key={row.date} className="hover:bg-violet-400/[0.06] transition-colors">
                      <td className="p-3 font-mono font-bold text-white">
                        {formatDateSafe(row.date)}
                      </td>
                      <td className="p-3 text-center font-mono tabular-nums text-violet-200">{row.count}</td>
                      <td className={`p-3 ${lang === 'ar' ? 'text-left' : 'text-right'} font-mono tabular-nums text-violet-100`}>
                        {row.especes.toFixed(3)}
                      </td>
                      <td className={`p-3 ${lang === 'ar' ? 'text-left' : 'text-right'} font-mono tabular-nums text-violet-200/75`}>
                        {row.cheques.toFixed(3)}
                      </td>
                      <td className={`p-3 ${lang === 'ar' ? 'text-left' : 'text-right'} font-mono tabular-nums font-black text-emerald-300 text-sm`}>
                        +{row.total.toFixed(3)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Charges & Dépenses d'Exploitation */}
      {activeTab === 'EXPENSES' && (
        <div className="space-y-4">
          <div className="erp-glass-card p-4 rounded-2xl flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-extrabold text-sm text-white">
                {lang === 'ar'
                  ? 'سجل مصاريف وتكاليف استغلال المعصرة'
                  : 'Journal des Charges d’Exploitation de l’Huilerie'}
              </h3>
              <p className="text-xs text-violet-200/70">
                {lang === 'ar'
                  ? 'متابعة المصاريف الجارية (الكهرباء، الصيانة، النقل، مصاريف متنوعة)'
                  : 'Suivi des dépenses courantes (électricité STEG, maintenance, transport, divers)'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {canExport && (
                <button
                  type="button"
                  onClick={onExportExcel}
                  className="px-3.5 py-2 bg-white/[0.06] hover:bg-white/[0.12] border border-violet-300/18 rounded-full text-xs font-bold text-violet-100 flex items-center gap-1.5 transition cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-300" />
                  <span className="hidden sm:inline">
                    {lang === 'ar' ? 'تصدير الملخص' : 'Exporter Synthèse'}
                  </span>
                </button>
              )}

              {canCreate && (
                <button
                  type="button"
                  onClick={() => {
                    setExpenseError(null);
                    setIsExpenseModalOpen(true);
                  }}
                  className="px-4 py-2 bg-rose-600/90 hover:bg-rose-500 text-white rounded-full text-xs font-bold shadow-md flex items-center gap-1.5 transition active:scale-95 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'تسجيل مصروف جديد' : 'Enregistrer une Charge'}</span>
                </button>
              )}
            </div>
          </div>

          <div className="erp-glass-surface rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className={`w-full ${lang === 'ar' ? 'text-right' : 'text-left'} text-xs text-violet-200/80`}>
                <thead className="bg-[#251f3f]/90 border-b border-violet-300/12 text-violet-200/80 font-bold uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="px-4 py-3">{lang === 'ar' ? 'التاريخ' : 'Date'}</th>
                    <th className="px-4 py-3">{lang === 'ar' ? 'الصنف' : 'Catégorie'}</th>
                    <th className="px-4 py-3">{lang === 'ar' ? 'بيان المصروف' : 'Libellé de la Dépense'}</th>
                    <th className="px-4 py-3">{lang === 'ar' ? 'المستفيد' : 'Bénéficiaire'}</th>
                    <th className="px-4 py-3">{lang === 'ar' ? 'الطريقة' : 'Mode'}</th>
                    <th className={`px-4 py-3 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                      {lang === 'ar' ? 'المبلغ (د.ت)' : 'Montant (TND)'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-violet-300/8 font-medium">
                  {expenses.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-violet-300/55">
                        {lang === 'ar'
                          ? 'لا توجد مصاريف مسجلة حالياً.'
                          : "Aucune dépense d'exploitation enregistrée pour l'instant."}
                      </td>
                    </tr>
                  ) : (
                    expenses.map((e) => (
                      <tr key={e.id} className="hover:bg-violet-400/[0.06] transition-colors">
                        <td className="px-4 py-3 text-violet-200/75 whitespace-nowrap font-mono">
                          {formatDateSafe(e.date)}
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/[0.07] border border-violet-300/15 text-violet-100 font-bold text-[10px]">
                            <Tag className="w-3 h-3 text-violet-300" />
                            {formatExpenseCategory(e.category)}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-bold text-white">{e.label}</td>
                        <td className="px-4 py-3 text-violet-200/75">{e.beneficiary || '—'}</td>
                        <td className="px-4 py-3">
                          <span className="font-mono text-[10px] bg-white/[0.07] border border-violet-300/15 text-violet-100 px-2 py-0.5 rounded-full font-bold">
                            {formatPaymentModeLabel(e.payment_mode, lang)}
                          </span>
                        </td>
                        <td className={`px-4 py-3 ${lang === 'ar' ? 'text-left' : 'text-right'} font-mono tabular-nums font-black text-rose-300 text-sm`}>
                          -{Number(e.amount_tnd).toFixed(3)}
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

      {/* TAB 4: Personnel Payroll Outflows */}
      {activeTab === 'PAYROLL' && (
        <div className="erp-glass-surface rounded-2xl overflow-hidden">
          <div className="p-4 bg-[#1c1730]/90 border-b border-violet-300/12 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-xs uppercase tracking-wider text-white">
                {lang === 'ar'
                  ? `صرف الأجور والتسبقات للموظفين (${payrollOutflow.toFixed(3)} د.ت)`
                  : `Sorties de Caisse — Personnel & Salaires (${payrollOutflow.toFixed(3)} TND)`}
              </h3>
              <p className="text-[11px] text-violet-200/70">
                {lang === 'ar'
                  ? `التسبقات (${advancesOutflow.toFixed(3)} د.ت) + صافي الأجور المدفوعة (${netSalariesOutflow.toFixed(
                      3
                    )} د.ت)`
                  : `Avances (BON-ADV : ${advancesOutflow.toFixed(3)} TND) + Soldes Nets de Paie (BON-PAY : ${netSalariesOutflow.toFixed(
                      3
                    )} TND)`}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className={`w-full ${lang === 'ar' ? 'text-right' : 'text-left'} text-xs`}>
              <thead className="bg-[#251f3f]/90 text-violet-200/80 font-bold uppercase text-[10px] border-b border-violet-300/12">
                <tr>
                  <th className="p-3">{lang === 'ar' ? 'النوع ورقم الوصل' : 'Type & N° Bon'}</th>
                  <th className="p-3">{lang === 'ar' ? 'التاريخ' : 'Date'}</th>
                  <th className="p-3">{lang === 'ar' ? 'العامل / الموظف' : 'Employé'}</th>
                  <th className="p-3">{lang === 'ar' ? 'الفترة' : 'Période'}</th>
                  <th className="p-3">{lang === 'ar' ? 'طريقة الدفع' : 'Mode'}</th>
                  <th className={`p-3 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                    {lang === 'ar' ? 'المبلغ المصروف (د.ت)' : 'Sortie Caisse (TND)'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-violet-300/8">
                {salaryAdvances.length === 0 && salaryPayments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-violet-300/55 italic">
                      {lang === 'ar'
                        ? 'لا توجد أي دفعات أجور أو تسبقات مسجلة.'
                        : 'Aucun versement salarial ou avance enregistré.'}
                    </td>
                  </tr>
                ) : (
                  [
                    ...salaryAdvances.map((a) => ({
                      id: a.id,
                      kind: lang === 'ar' ? 'تسبقة (سلفة)' : 'Avance (BON-ADV)',
                      doc: a.doc_number,
                      date: a.advance_date,
                      emp: a.employee_name,
                      period: a.period_month,
                      mode: a.payment_mode,
                      amount: Number(a.amount_tnd || 0),
                    })),
                    ...salaryPayments.map((p) => ({
                      id: p.id,
                      kind: lang === 'ar' ? 'خلاص راتب' : 'Solde Paie (BON-PAY)',
                      doc: p.doc_number,
                      date: p.payment_date,
                      emp: p.employee_name,
                      period: p.period_month,
                      mode: p.payment_mode,
                      amount: Number(p.net_paid_tnd || 0),
                    })),
                  ]
                    .sort((a, b) => b.date.localeCompare(a.date))
                    .map((row) => (
                      <tr key={row.id} className="hover:bg-violet-400/[0.06] transition-colors">
                        <td className="p-3">
                          <span className="font-mono font-bold text-white block">
                            {row.doc}
                          </span>
                          <span className="text-[10px] text-violet-300/70">{row.kind}</span>
                        </td>
                        <td className="p-3 font-mono text-violet-200/75">{formatDateSafe(row.date)}</td>
                        <td className="p-3 font-bold text-violet-100">{row.emp}</td>
                        <td className="p-3 font-mono text-violet-200/75">{row.period}</td>
                        <td className="p-3">
                          <span className="font-mono text-[10px] bg-white/[0.07] border border-violet-300/15 text-violet-100 px-2.5 py-0.5 rounded-full font-bold">
                            {formatPaymentModeLabel(row.mode, lang)}
                          </span>
                        </td>
                        <td className={`p-3 ${lang === 'ar' ? 'text-left' : 'text-right'} font-mono tabular-nums font-black text-rose-300`}>
                          -{row.amount.toFixed(3)} {lang === 'ar' ? 'د.ت' : 'TND'}
                        </td>
                      </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Add Expense */}
      {isExpenseModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="erp-glass-surface rounded-3xl max-w-md w-full shadow-2xl overflow-hidden">
            <div className="bg-[#1c1730]/95 border-b border-violet-300/12 px-6 py-4 text-white flex items-center justify-between">
              <h3 className="font-extrabold text-sm">
                {lang === 'ar' ? 'تسجيل مصروف جديد للمعصرة' : 'Nouvelle Dépense d’Exploitation'}
              </h3>
              <button
                type="button"
                disabled={isSubmittingExpense}
                onClick={() => setIsExpenseModalOpen(false)}
                className="text-violet-300/70 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateExpense} className="p-6 space-y-3.5">
              {expenseError && (
                <div className="p-3 bg-rose-500/15 border border-rose-400/30 rounded-xl text-xs text-rose-200 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
                  <span>{expenseError}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-violet-200/80 mb-1">
                    {lang === 'ar' ? 'التاريخ *' : 'Date *'}
                  </label>
                  <input
                    type="date"
                    required
                    value={expDate}
                    onChange={(e) => setExpDate(e.target.value)}
                    className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-mono font-bold text-white focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-violet-200/80 mb-1">
                    {lang === 'ar' ? 'الصنف *' : 'Catégorie *'}
                  </label>
                  <select
                    value={expCategory}
                    onChange={(e) => setExpCategory(e.target.value as any)}
                    className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-semibold text-white focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                  >
                    <option value="ENERGIE_ELECTRICITE">
                      {lang === 'ar' ? 'الكهرباء والطاقة (STEG)' : 'Énergie & Électricité (STEG)'}
                    </option>
                    <option value="MAIN_DOEUVRE">
                      {lang === 'ar' ? 'اليد العاملة الموسمية' : 'Main d’œuvre saisonnière'}
                    </option>
                    <option value="MAINTENANCE_PIECES">
                      {lang === 'ar' ? 'الصيانة وقطع الغيار' : 'Maintenance & Pièces'}
                    </option>
                    <option value="EAU_ASSAINISSEMENT">
                      {lang === 'ar' ? 'الماء والتنظيف' : 'Eau & Lavage'}
                    </option>
                    <option value="TRANSPORT">
                      {lang === 'ar' ? 'الوقود والنقل' : 'Carburant & Transport'}
                    </option>
                    <option value="DIVERS">
                      {lang === 'ar' ? 'مصاريف متنوعة' : 'Frais divers'}
                    </option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-violet-200/80 mb-1">
                  {lang === 'ar' ? 'بيان المصروف *' : 'Libellé de la Dépense *'}
                </label>
                <input
                  type="text"
                  required
                  value={expLabel}
                  onChange={(e) => setExpLabel(e.target.value)}
                  placeholder={lang === 'ar' ? 'مثال: فاتورة الكهرباء' : 'Ex: Facture STEG'}
                  className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-violet-200/80 mb-1">
                    {lang === 'ar' ? 'المبلغ (د.ت) *' : 'Montant (TND) *'}
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    min="0.001"
                    required
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    placeholder="850.000"
                    className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-mono font-bold text-rose-300 placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-violet-200/80 mb-1">
                    {lang === 'ar' ? 'طريقة الدفع' : 'Mode de Paiement'}
                  </label>
                  <select
                    value={expPaymentMode}
                    onChange={(e) => setExpPaymentMode(e.target.value as any)}
                    className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-semibold text-white focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                  >
                    <option value="ESPECES">{lang === 'ar' ? 'نقداً' : 'Espèces'}</option>
                    <option value="CHEQUE">{lang === 'ar' ? 'صك بنكي (شيك)' : 'Chèque'}</option>
                    <option value="VIREMENT">{lang === 'ar' ? 'تحويل بنكي' : 'Virement'}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-violet-200/80 mb-1">
                  {lang === 'ar' ? 'المستفيد / المزود' : 'Bénéficiaire / Fournisseur'}
                </label>
                <input
                  type="text"
                  value={expBeneficiary}
                  onChange={(e) => setExpBeneficiary(e.target.value)}
                  placeholder={lang === 'ar' ? 'مثال: الشركة التونسية للكهرباء' : 'Ex: STEG'}
                  className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-violet-300/12">
                <button
                  type="button"
                  disabled={isSubmittingExpense}
                  onClick={() => setIsExpenseModalOpen(false)}
                  className="px-4 py-2 bg-white/[0.06] hover:bg-white/[0.12] border border-violet-300/18 rounded-full text-xs font-bold text-violet-100 cursor-pointer"
                >
                  {lang === 'ar' ? 'إلغاء' : 'Annuler'}
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingExpense}
                  className="px-5 py-2 bg-rose-600/90 hover:bg-rose-500 disabled:opacity-50 text-white rounded-full text-xs font-bold shadow-md flex items-center gap-1.5 cursor-pointer"
                >
                  {isSubmittingExpense && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>{lang === 'ar' ? 'حفظ المصروف' : 'Enregistrer la Dépense'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
