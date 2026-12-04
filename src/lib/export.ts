/**
 * Export and Print Utilities for Huilerie Jemai
 * Generates XLSX workbooks and handles PDF / Print rendering
 */
import * as XLSX from 'xlsx';
import { TankStockDetail, ClientStockSummary } from '../types/stock';
import {
  OliveReception,
  ProductionBatch,
  GrignonSale,
  PurchaseBatch,
  ExpenseItem,
  Employee,
  SalaryAdvance,
  SalaryPayment,
  SalesVoucher,
  SalesVoucherPayment,
} from '../types/production';
import { resolveGrignonPricePerKg } from './grignonPricing';
import {
  buildSalesCustomerStatementLine,
  type CustomerAccountStatementData,
  type SupplierAccountStatementData,
  type SalesCustomerAccountStatementData,
} from './statements';
import { Language, formatPaymentModeLabel, formatPaymentStatusLabel } from './i18n';
import { sanitizeExcelRows } from './sanitize';

function fmtDate(val?: string | null): string {
  if (!val) return '-';
  if (/^\d{4}-\d{2}-\d{2}$/.test(val)) return val;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? val : d.toLocaleDateString('fr-TN');
}

export function exportTanksToExcel(
  tanks: TankStockDetail[],
  companyName: string = 'HUILERIE JEMAI'
) {
  const rows = tanks.map((t) => ({
    'Code Cuve': t.tank.code,
    Désignation: t.tank.name,
    'Capacité (L)': t.tank.capacity,
    'Stock Actuel (L)': t.current_quantity,
    'Remplissage (%)': `${t.fill_percentage}%`,
    'Disponible (L)': t.remaining_capacity,
    Statut: t.is_alert ? 'ALERTE SEUIL DÉPASSÉ' : 'NORMAL',
    'Nombre de Producteurs': t.clients_breakdown.length,
    'Détail Producteurs': t.clients_breakdown
      .map((c) => `${c.party_name} (${c.quantity}L)`)
      .join('; '),
  }));

  const ws = XLSX.utils.json_to_sheet(sanitizeExcelRows(rows));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Stock_Cuves');

  const dateStr = new Date().toISOString().split('T')[0];
  XLSX.writeFile(wb, `${companyName.replace(/\s+/g, '_')}_Stock_Cuves_${dateStr}.xlsx`);
}

export function exportClientsToExcel(
  clients: ClientStockSummary[],
  companyName: string = 'HUILERIE JEMAI'
) {
  const rows = clients.map((c) => ({
    'Code Client': c.party.code,
    'Nom Client': c.party.name,
    Téléphone: c.party.phone || '-',
    'Huile en Stock (L)': c.total_quantity,
    'Répartition par Cuve': c.tanks_distribution
      .map((td) => `${td.tank_code}: ${td.quantity}L`)
      .join('; '),
    'Total Opérations': c.total_operations,
    'Dernier Mouvement': fmtDate(c.last_operation_date),
  }));

  const ws = XLSX.utils.json_to_sheet(sanitizeExcelRows(rows));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Stock_Clients');

  const dateStr = new Date().toISOString().split('T')[0];
  XLSX.writeFile(wb, `${companyName.replace(/\s+/g, '_')}_Stock_Clients_${dateStr}.xlsx`);
}

export function exportOliveReceptionsToExcel(
  receptions: OliveReception[],
  companyName: string = 'HUILERIE JEMAI'
) {
  const rows = receptions.map((r) => ({
    'N° Ticket': r.ticket_number,
    Date: fmtDate(r.date),
    'Code Client': r.party_code || '-',
    'Client / Producteur': r.party_name,
    Téléphone: r.phone || '-',
    'Matricule Véhicule': r.vehicle_plate || '-',
    Chauffeur: r.driver_name || '-',
    'Poids Brut (KG)': r.gross_weight_kg,
    'Tare (KG)': r.tare_weight_kg,
    'Poids Net (KG)': r.net_weight_kg,
    'Tarif (TND/KG)': Number(r.milling_fee_per_kg || 0).toFixed(3),
    'Montant Total (TND)': Number(r.total_milling_fee_tnd || 0).toFixed(3),
    'Payé (TND)': Number(r.paid_amount_tnd || 0).toFixed(3),
    'Reste (TND)': Number(r.remaining_amount_tnd || 0).toFixed(3),
    'Statut Paiement': r.payment_status,
    Statut: r.status,
    Opérateur: r.operator,
    Notes: r.notes || '',
  }));

  const ws = XLSX.utils.json_to_sheet(sanitizeExcelRows(rows));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Receptions_Olives');

  const dateStr = new Date().toISOString().split('T')[0];
  XLSX.writeFile(wb, `${companyName.replace(/\s+/g, '_')}_Receptions_Olives_${dateStr}.xlsx`);
}

export function exportProductionToExcel(
  batches: ProductionBatch[],
  companyName: string = 'HUILERIE JEMAI'
) {
  const rows = batches.map((b) => ({
    'N° Bon Trituration': b.ticket_number,
    'N° Réception': b.reception_ticket,
    Producteur: b.party_name,
    'Olives Net (KG)': b.olives_net_kg,
    'Huile Produite (KG)': b.oil_quantity_kg,
    'Volume Huile (L · 1kg=1.1L)': b.oil_quantity_litres,
    'Rendement (%)': `${Number(b.yield_percentage).toFixed(2)}%`,
    'Rendement (L / 100 KG)': Number(b.yield_litres_per_100kg).toFixed(2),
    'Grignons Estimés (KG)': b.grignons_estimated_kg,
    'Destination Huile': b.oil_destination,
    Statut: b.is_confirmed ? 'CONFIRMÉ (VERROUILLÉ)' : 'EN ATTENTE',
    'Confirmé par': b.confirmed_by || '-',
    Opérateur: b.operator,
    Date: fmtDate(b.started_at),
  }));

  const ws = XLSX.utils.json_to_sheet(sanitizeExcelRows(rows));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Trituration_Production');

  const dateStr = new Date().toISOString().split('T')[0];
  XLSX.writeFile(wb, `${companyName.replace(/\s+/g, '_')}_Trituration_${dateStr}.xlsx`);
}

export function exportGrignonsToExcel(
  sales: GrignonSale[],
  companyName: string = 'HUILERIE JEMAI'
) {
  const rows = sales.map((s) => ({
    'N° Bon Vente': s.doc_number,
    Date: fmtDate(s.date),
    Acheteur: s.buyer_name,
    'Matricule Camion': s.truck_plate || '-',
    Chauffeur: s.driver_name || '-',
    'Poids Brut (KG)': s.gross_weight_kg,
    'Tare (KG)': s.tare_weight_kg,
    'Poids Net (KG)': s.net_weight_kg,
    'Prix par kg (TND / KG)': resolveGrignonPricePerKg(s).toFixed(3),
    'Total (TND)': Number(s.total_price_tnd).toFixed(3),
    'Mode Paiement': s.payment_mode,
    Statut: s.payment_status,
    Opérateur: s.operator,
  }));

  const ws = XLSX.utils.json_to_sheet(sanitizeExcelRows(rows));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Ventes_Grignons');

  const dateStr = new Date().toISOString().split('T')[0];
  XLSX.writeFile(wb, `${companyName.replace(/\s+/g, '_')}_Ventes_Grignons_${dateStr}.xlsx`);
}

export function exportPurchasesToExcel(
  purchases: PurchaseBatch[],
  companyName: string = 'HUILERIE JEMAI'
) {
  const rows = purchases.map((p) => ({
    'N° Bon Achat': p.doc_number,
    Date: fmtDate(p.date),
    Fournisseur: p.supplier_name,
    Téléphone: p.supplier_phone || '-',
    'Type Produit': p.item_type === 'OLIVES' ? 'Olives' : 'Huile en vrac',
    Quantité: p.quantity,
    Unité: p.item_type === 'OLIVES' ? 'KG' : 'L',
    'Prix Unitaire (TND)': Number(p.unit_price_tnd).toFixed(3),
    'Total (TND)': Number(p.total_price_tnd).toFixed(3),
    'Mode Paiement': p.payment_mode,
    Statut: p.payment_status,
    Opérateur: p.operator,
    Notes: p.notes || '',
  }));

  const ws = XLSX.utils.json_to_sheet(sanitizeExcelRows(rows));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Achats_Huilerie');

  const dateStr = new Date().toISOString().split('T')[0];
  XLSX.writeFile(wb, `${companyName.replace(/\s+/g, '_')}_Achats_Huilerie_${dateStr}.xlsx`);
}

export function exportPersonnelToExcel(
  employees: Employee[],
  advances: SalaryAdvance[],
  payments: SalaryPayment[],
  companyName: string = 'HUILERIE JEMAI'
) {
  const empRows = employees.map((e) => ({
    Code: e.code,
    'Nom Complet': e.full_name,
    Poste: e.role_title,
    Téléphone: e.phone || '-',
    'Salaire Base (TND)': Number(e.base_salary_tnd).toFixed(3),
    'Date Embauche': fmtDate(e.hire_date),
    Statut: e.is_active ? 'ACTIF' : 'INACTIF',
  }));

  const advRows = advances.map((a) => ({
    'N° Bon Avance': a.doc_number,
    Date: fmtDate(a.advance_date),
    Mois: a.period_month,
    Employé: a.employee_name,
    'Montant (TND)': Number(a.amount_tnd).toFixed(3),
    Mode: a.payment_mode,
    Statut: a.is_settled ? 'Déduit / Soldé' : 'En cours',
    Opérateur: a.operator,
  }));

  const payRows = payments.map((p) => ({
    'N° Bon Paie': p.doc_number,
    Mois: p.period_month,
    Date: fmtDate(p.payment_date),
    Employé: p.employee_name,
    'Salaire Base (TND)': Number(p.base_salary_tnd).toFixed(3),
    'Avances Déduites (TND)': Number(p.total_advances_tnd).toFixed(3),
    'Net Payé (TND)': Number(p.net_paid_tnd).toFixed(3),
    Mode: p.payment_mode,
    Opérateur: p.operator,
  }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sanitizeExcelRows(empRows)), 'Employes');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sanitizeExcelRows(advRows)), 'Avances_Salaires');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sanitizeExcelRows(payRows)), 'Reglements_Paie');

  const dateStr = new Date().toISOString().split('T')[0];
  XLSX.writeFile(wb, `${companyName.replace(/\s+/g, '_')}_Personnel_Paie_${dateStr}.xlsx`);
}

export function exportSalesVouchersToExcel(
  vouchers: SalesVoucher[],
  companyName: string = 'HUILERIE JEMAI',
  voucherPayments: SalesVoucherPayment[] = [],
  legacyPayeFallback: boolean = false
) {
  const rows = vouchers.map((v) => {
    const line = buildSalesCustomerStatementLine(v, voucherPayments, { legacyPayeFallback });
    return {
      'N° Bon de Vente': v.doc_number,
      Date: fmtDate(v.date),
      Client: v.client_name,
      Téléphone: v.client_phone || '-',
      'Numéro ID': v.client_id_number || '-',
      'Matricule Fiscal': v.tax_id || '-',
      Articles: (v.items || [])
        .map((it) => `${it.designation} (${it.quantity} × ${Number(it.unit_price_tnd).toFixed(3)})`)
        .join('; '),
      'Total (TND)': line.totalAmountTnd.toFixed(3),
      'Payé (TND)': line.paidAmountTnd.toFixed(3),
      'Reste (TND)': line.remainingAmountTnd.toFixed(3),
      Statut: formatPaymentStatusLabel(line.paymentStatus, 'fr'),
      Opérateur: v.operator,
    };
  });

  const ws = XLSX.utils.json_to_sheet(sanitizeExcelRows(rows));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Bons_De_Vente');

  const dateStr = new Date().toISOString().split('T')[0];
  XLSX.writeFile(wb, `${companyName.replace(/\s+/g, '_')}_Bons_De_Vente_${dateStr}.xlsx`);
}

export function exportFinancesToExcel(
  millingTotalTnd: number,
  grignonTotalTnd: number,
  purchasesTotalTnd: number,
  expenses: ExpenseItem[],
  companyName: string = 'HUILERIE JEMAI',
  salaryAdvances: SalaryAdvance[] = [],
  salaryPayments: SalaryPayment[] = [],
  bonVenteTotalTnd: number = 0
) {
  const expensesTotal = expenses.reduce((a, b) => a + Number(b.amount_tnd || 0), 0);
  const advancesTotal = salaryAdvances.reduce((a, b) => a + Number(b.amount_tnd || 0), 0);
  const netSalariesTotal = salaryPayments.reduce((a, b) => a + Number(b.net_paid_tnd || 0), 0);
  const payrollTotal = advancesTotal + netSalariesTotal;
  const netBalance =
    millingTotalTnd +
    grignonTotalTnd +
    bonVenteTotalTnd -
    purchasesTotalTnd -
    expensesTotal -
    payrollTotal;

  const r3 = (n: number) => Math.round(n * 1000) / 1000;
  const summaryRows = [
    { Poste: 'Recettes Mouture Encaissées (BON-OLV)', 'Montant (TND)': r3(millingTotalTnd) },
    { Poste: 'Recettes Ventes Grignons (BON-GRI)', 'Montant (TND)': r3(grignonTotalTnd) },
    { Poste: 'Recettes Bons de Vente Encaissés (BON-VTE)', 'Montant (TND)': r3(bonVenteTotalTnd) },
    { Poste: 'Achats Olives & Huile (BON-ACH)', 'Montant (TND)': r3(-purchasesTotalTnd) },
    { Poste: 'Charges d’Exploitation Totales', 'Montant (TND)': r3(-expensesTotal) },
    { Poste: 'Avances sur Salaires (BON-ADV)', 'Montant (TND)': r3(-advancesTotal) },
    { Poste: 'Soldes Salaires Versés (BON-PAY)', 'Montant (TND)': r3(-netSalariesTotal) },
    { Poste: 'SOLDE NET DE CAISSE', 'Montant (TND)': r3(netBalance) },
  ];

  const expenseRows = expenses.map((e) => ({
    Date: fmtDate(e.date),
    Catégorie: e.category,
    Libellé: e.label,
    Bénéficiaire: e.beneficiary || '-',
    'Mode Règlement': e.payment_mode,
    'Montant (TND)': Number(e.amount_tnd).toFixed(3),
  }));

  const payrollRows = [
    ...salaryAdvances.map((a) => ({
      Type: 'Avance (BON-ADV)',
      'N° Bon': a.doc_number,
      Date: fmtDate(a.advance_date),
      Mois: a.period_month,
      Employé: a.employee_name,
      Mode: a.payment_mode,
      'Sortie Caisse (TND)': Number(a.amount_tnd).toFixed(3),
    })),
    ...salaryPayments.map((p) => ({
      Type: 'Solde Paie (BON-PAY)',
      'N° Bon': p.doc_number,
      Date: fmtDate(p.payment_date),
      Mois: p.period_month,
      Employé: p.employee_name,
      Mode: p.payment_mode,
      'Sortie Caisse (TND)': Number(p.net_paid_tnd).toFixed(3),
    })),
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sanitizeExcelRows(summaryRows)), 'Bilan_Financier');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sanitizeExcelRows(expenseRows)), 'Detail_Depenses');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sanitizeExcelRows(payrollRows)), 'Masse_Salariale');

  const dateStr = new Date().toISOString().split('T')[0];
  XLSX.writeFile(wb, `${companyName.replace(/\s+/g, '_')}_Finances_Caisse_${dateStr}.xlsx`);
}

export function exportCustomerStatementToExcel(
  statement: CustomerAccountStatementData,
  companyName: string = 'HUILERIE JEMAI',
  lang: Language = 'fr'
) {
  const isAr = lang === 'ar';
  const periodLabel =
    statement.startDate || statement.endDate
      ? `${statement.startDate || '...'} → ${statement.endDate || '...'}`
      : isAr
      ? 'جميع الفترات'
      : 'Toutes les dates';

  const summaryRows = [
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr ? 'المعصرة' : 'Entreprise',
      [isAr ? 'القيمة' : 'Valeur']: companyName,
    },
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr ? 'الحريف' : 'Client / Producteur',
      [isAr ? 'القيمة' : 'Valeur']: `${statement.party.name} (${statement.party.code})`,
    },
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr ? 'الهاتف' : 'Téléphone',
      [isAr ? 'القيمة' : 'Valeur']: statement.party.phone || '-',
    },
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr ? 'الفترة المختارة' : 'Période sélectionnée',
      [isAr ? 'القيمة' : 'Valeur']: periodLabel,
    },
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr ? 'تاريخ الإصدار' : 'Date de génération',
      [isAr ? 'القيمة' : 'Valeur']: new Date(statement.generatedAt).toLocaleString('fr-TN'),
    },
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr
        ? 'عدد الوصولات (الفترة)'
        : 'Nombre de bons (Période)',
      [isAr ? 'القيمة' : 'Valeur']: statement.periodSummary.receiptsCount,
    },
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr
        ? 'الكمية المستلمة (كغ - الفترة)'
        : 'Quantité reçue (KG - Période)',
      [isAr ? 'القيمة' : 'Valeur']: statement.periodSummary.totalQuantityKg,
    },
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr
        ? 'المبلغ الإجمالي (الفترة - د.ت)'
        : 'Montant Total (Période - TND)',
      [isAr ? 'القيمة' : 'Valeur']: statement.periodSummary.totalAmountTnd.toFixed(3),
    },
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr
        ? 'المبلغ المدفوع (الفترة - د.ت)'
        : 'Montant Payé (Période - TND)',
      [isAr ? 'القيمة' : 'Valeur']: statement.periodSummary.totalPaidTnd.toFixed(3),
    },
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr
        ? 'الرصيد المتبقي (الفترة - د.ت)'
        : 'Solde Restant (Période - TND)',
      [isAr ? 'القيمة' : 'Valeur']: statement.periodSummary.totalOutstandingTnd.toFixed(3),
    },
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr
        ? 'الرصيد الإجمالي العام للحساب (كل الفترات - د.ت)'
        : 'Solde Global du Compte (Toutes périodes - TND)',
      [isAr ? 'القيمة' : 'Valeur']: statement.overallSummary.totalOutstandingTnd.toFixed(3),
    },
  ];

  const receiptRows = statement.receipts.map((line) => ({
    [isAr ? 'رقم الوصل' : 'N° Bon']: line.reception.ticket_number,
    [isAr ? 'التاريخ والتوقيت' : 'Date & Heure']: line.dateTimeDisplay,
    [isAr ? 'الكمية الصافية (كغ)' : 'Quantité Net (KG)']: line.netWeightKg,
    [isAr ? 'المبلغ الجملي (د.ت)' : 'Montant Total (TND)']: line.totalAmountTnd.toFixed(3),
    [isAr ? 'المبلغ المدفوع (د.ت)' : 'Montant Payé (TND)']: line.paidAmountTnd.toFixed(3),
    [isAr ? 'المتبقي غير المدفوع (د.ت)' : 'Reste Impayé (TND)']: line.remainingAmountTnd.toFixed(3),
    [isAr ? 'حالة الدفع' : 'Statut Paiement']: formatPaymentStatusLabel(line.paymentStatus, lang),
    [isAr ? 'تفاصيل الدفعات' : 'Détails Paiements']:
      line.payments.length > 0
        ? line.payments
            .map(
              (p) =>
                `${fmtDate(p.payment_date)}: ${Number(p.amount_tnd).toFixed(3)} TND (${formatPaymentModeLabel(
                  p.payment_mode,
                  lang
                )}${p.reference ? ` · ${p.reference}` : ''})`
            )
            .join(' | ')
        : '-',
  }));

  const paymentRows = statement.receipts.flatMap((line) =>
    line.payments.map((p) => ({
      [isAr ? 'رقم الوصل' : 'N° Bon']: line.reception.ticket_number,
      [isAr ? 'تاريخ الدفع' : 'Date Paiement']: fmtDate(p.payment_date),
      [isAr ? 'المبلغ (د.ت)' : 'Montant (TND)']: Number(p.amount_tnd).toFixed(3),
      [isAr ? 'الطريقة' : 'Mode']: formatPaymentModeLabel(p.payment_mode, lang),
      [isAr ? 'المرجع' : 'Référence']: p.reference || '-',
      [isAr ? 'المسؤول' : 'Opérateur']: p.operator || '-',
    }))
  );

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sanitizeExcelRows(summaryRows)), 'Resume_Compte');
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      sanitizeExcelRows(
        receiptRows.length > 0
          ? receiptRows
          : [{ Info: isAr ? 'لا توجد وصولات في هذه الفترة' : 'Aucun bon sur la période' }]
      )
    ),
    'Bons_Reception'
  );
  if (paymentRows.length > 0) {
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(sanitizeExcelRows(paymentRows)),
      'Detail_Paiements'
    );
  }

  const dateStr = new Date().toISOString().split('T')[0];
  const safeName = statement.party.name.replace(/[^\w\u0600-\u06FF]+/g, '_');
  XLSX.writeFile(
    wb,
    `${companyName.replace(/\s+/g, '_')}_Releve_Client_${safeName}_${dateStr}.xlsx`
  );
}

export function exportSupplierStatementToExcel(
  statement: SupplierAccountStatementData,
  companyName: string = 'HUILERIE JEMAI',
  lang: Language = 'fr'
) {
  const isAr = lang === 'ar';
  const periodLabel =
    statement.startDate || statement.endDate
      ? `${statement.startDate || '...'} → ${statement.endDate || '...'}`
      : isAr
      ? 'جميع الفترات'
      : 'Toutes les dates';

  const summaryRows = [
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr ? 'المعصرة' : 'Entreprise',
      [isAr ? 'القيمة' : 'Valeur']: companyName,
    },
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr ? 'المزود' : 'Fournisseur',
      [isAr ? 'القيمة' : 'Valeur']: statement.supplier.name,
    },
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr ? 'الهاتف' : 'Téléphone',
      [isAr ? 'القيمة' : 'Valeur']: statement.supplier.phone || '-',
    },
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr ? 'الفترة المختارة' : 'Période sélectionnée',
      [isAr ? 'القيمة' : 'Valeur']: periodLabel,
    },
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr ? 'تاريخ الإصدار' : 'Date de génération',
      [isAr ? 'القيمة' : 'Valeur']: new Date(statement.generatedAt).toLocaleString('fr-TN'),
    },
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr
        ? 'عدد المشتريات (الفترة)'
        : 'Nombre d’achats (Période)',
      [isAr ? 'القيمة' : 'Valeur']: statement.periodSummary.purchasesCount,
    },
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr
        ? 'الزيتون المشترى (كغ - الفترة)'
        : 'Olives achetées (KG - Période)',
      [isAr ? 'القيمة' : 'Valeur']: statement.periodSummary.totalOlivesKg,
    },
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr
        ? 'الزيت المشترى (لتر - الفترة)'
        : 'Huile achetée (L - Période)',
      [isAr ? 'القيمة' : 'Valeur']: statement.periodSummary.totalOilLitres,
    },
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr
        ? 'إجمالي المشتريات (الفترة - د.ت)'
        : 'Total Achats (Période - TND)',
      [isAr ? 'القيمة' : 'Valeur']: statement.periodSummary.totalAmountTnd.toFixed(3),
    },
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr
        ? 'إجمالي المدفوع (الفترة - د.ت)'
        : 'Total Payé (Période - TND)',
      [isAr ? 'القيمة' : 'Valeur']: statement.periodSummary.totalPaidTnd.toFixed(3),
    },
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr
        ? 'المستحق للمزود (الفترة - د.ت)'
        : 'Reste Dû (Période - TND)',
      [isAr ? 'القيمة' : 'Valeur']: statement.periodSummary.totalOutstandingTnd.toFixed(3),
    },
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr
        ? 'الرصيد الإجمالي العام المستحق للمزود (كل الفترات - د.ت)'
        : 'Solde Global Dû au Fournisseur (Toutes périodes - TND)',
      [isAr ? 'القيمة' : 'Valeur']: statement.overallSummary.totalOutstandingTnd.toFixed(3),
    },
  ];

  const purchaseRows = statement.purchases.map((line) => ({
    [isAr ? 'رقم الوصل' : 'N° Document']: line.purchase.doc_number,
    [isAr ? 'تاريخ الشراء' : 'Date Achat']: fmtDate(line.isoDate),
    [isAr ? 'المنتج / الوصف' : 'Description Produit']: isAr
      ? line.productDescriptionAr + (line.purchase.notes ? ` (${line.purchase.notes})` : '')
      : line.productDescriptionFr + (line.purchase.notes ? ` (${line.purchase.notes})` : ''),
    [isAr ? 'الكمية' : 'Quantité']: line.quantity,
    [isAr ? 'الوحدة' : 'Unité']: isAr ? line.unitLabelAr : line.unitLabelFr,
    [isAr ? 'سعر الوحدة (د.ت)' : 'Prix Unitaire (TND)']: line.unitPriceTnd.toFixed(3),
    [isAr ? 'المبلغ الجملي (د.ت)' : 'Montant Total (TND)']: line.totalAmountTnd.toFixed(3),
    [isAr ? 'المبلغ المدفوع (د.ت)' : 'Déjà Payé (TND)']: line.paidAmountTnd.toFixed(3),
    [isAr ? 'المتبقي للدفع (د.ت)' : 'Reste à Payer (TND)']: line.remainingAmountTnd.toFixed(3),
    [isAr ? 'حالة الدفع' : 'Statut Paiement']: formatPaymentStatusLabel(line.paymentStatus, lang),
  }));

  const paymentRows = statement.purchases.flatMap((line) =>
    line.payments.map((p) => ({
      [isAr ? 'رقم الوصل' : 'N° Document']: line.purchase.doc_number,
      [isAr ? 'تاريخ الدفع' : 'Date Paiement']: fmtDate(p.payment_date),
      [isAr ? 'المبلغ (د.ت)' : 'Montant (TND)']: Number(p.amount_tnd).toFixed(3),
      [isAr ? 'الطريقة' : 'Mode']: formatPaymentModeLabel(p.payment_mode, lang),
      [isAr ? 'المرجع' : 'Référence']: p.reference || '-',
      [isAr ? 'المسؤول' : 'Opérateur']: p.operator || '-',
    }))
  );

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(sanitizeExcelRows(summaryRows)),
    'Resume_Fournisseur'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      sanitizeExcelRows(
        purchaseRows.length > 0
          ? purchaseRows
          : [{ Info: isAr ? 'لا توجد مشتريات في هذه الفترة' : 'Aucun achat sur la période' }]
      )
    ),
    'Achats_Fournisseur'
  );
  if (paymentRows.length > 0) {
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(sanitizeExcelRows(paymentRows)),
      'Detail_Reglements'
    );
  }

  const dateStr = new Date().toISOString().split('T')[0];
  const safeName = statement.supplier.name.replace(/[^\w\u0600-\u06FF]+/g, '_');
  XLSX.writeFile(
    wb,
    `${companyName.replace(/\s+/g, '_')}_Releve_Fournisseur_${safeName}_${dateStr}.xlsx`
  );
}

export function exportSalesCustomerStatementToExcel(
  statement: SalesCustomerAccountStatementData,
  companyName: string = 'HUILERIE JEMAI',
  lang: Language = 'fr'
) {
  const isAr = lang === 'ar';
  const periodLabel =
    statement.startDate || statement.endDate
      ? `${statement.startDate || '...'} → ${statement.endDate || '...'}`
      : isAr
      ? 'جميع الفترات'
      : 'Toutes les dates';

  const summaryRows = [
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr ? 'المعصرة' : 'Entreprise',
      [isAr ? 'القيمة' : 'Valeur']: companyName,
    },
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr ? 'الحريف' : 'Client',
      [isAr ? 'القيمة' : 'Valeur']: statement.customer.name,
    },
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr ? 'الهاتف' : 'Téléphone',
      [isAr ? 'القيمة' : 'Valeur']: statement.customer.phone || '-',
    },
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr ? 'المعرف الجبائي / الهوية' : 'ID / Matricule Fiscal',
      [isAr ? 'القيمة' : 'Valeur']:
        [statement.customer.clientIdNumber, statement.customer.taxId].filter(Boolean).join(' · ') ||
        '-',
    },
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr ? 'الفترة المختارة' : 'Période sélectionnée',
      [isAr ? 'القيمة' : 'Valeur']: periodLabel,
    },
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr ? 'تاريخ الإصدار' : 'Date de génération',
      [isAr ? 'القيمة' : 'Valeur']: new Date(statement.generatedAt).toLocaleString('fr-TN'),
    },
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr
        ? 'عدد فواتير البيع (الفترة)'
        : 'Nombre de factures / bons (Période)',
      [isAr ? 'القيمة' : 'Valeur']: statement.periodSummary.vouchersCount,
    },
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr
        ? 'فواتير غير خالصة (الفترة)'
        : 'Factures impayées (Période)',
      [isAr ? 'القيمة' : 'Valeur']: statement.periodSummary.unpaidCount,
    },
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr
        ? 'فواتير مدفوعة جزئياً (الفترة)'
        : 'Factures partiellement payées (Période)',
      [isAr ? 'القيمة' : 'Valeur']: statement.periodSummary.partialCount,
    },
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr
        ? 'إجمالي المبيعات (الفترة - د.ت)'
        : 'Total des Ventes (Période - TND)',
      [isAr ? 'القيمة' : 'Valeur']: statement.periodSummary.totalAmountTnd.toFixed(3),
    },
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr
        ? 'إجمالي المدفوعات المستخلصة (الفترة - د.ت)'
        : 'Total Paiements Reçus (Période - TND)',
      [isAr ? 'القيمة' : 'Valeur']: statement.periodSummary.totalPaidTnd.toFixed(3),
    },
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr
        ? 'الرصيد المتبقي (الفترة - د.ت)'
        : 'Solde Restant Dû (Période - TND)',
      [isAr ? 'القيمة' : 'Valeur']: statement.periodSummary.totalOutstandingTnd.toFixed(3),
    },
    {
      [isAr ? 'البيان' : 'Rubrique']: isAr
        ? 'الرصيد الإجمالي العام على الحريف (كل الفترات - د.ت)'
        : 'Solde Global Client (Toutes périodes - TND)',
      [isAr ? 'القيمة' : 'Valeur']: statement.overallSummary.totalOutstandingTnd.toFixed(3),
    },
  ];

  const invoiceRows = statement.vouchers.map((line) => ({
    [isAr ? 'رقم الفاتورة / الوصل' : 'N° Bon / Facture']: line.voucher.doc_number,
    [isAr ? 'التاريخ والتوقيت' : 'Date & Heure']: line.dateTimeDisplay,
    [isAr ? 'المنتجات والكميات والأسعار' : 'Produits, Quantités & Prix Unitaires']: (
      line.voucher.items || []
    )
      .map(
        (it) =>
          `${it.designation}: ${Number(it.quantity).toFixed(3)} × ${Number(
            it.unit_price_tnd
          ).toFixed(3)} = ${Number(it.total_price_tnd).toFixed(3)}`
      )
      .join(' | '),
    [isAr ? 'المبلغ الجملي (د.ت)' : 'Montant Total (TND)']: line.totalAmountTnd.toFixed(3),
    [isAr ? 'المبلغ المدفوع (د.ت)' : 'Montant Payé (TND)']: line.paidAmountTnd.toFixed(3),
    [isAr ? 'المبلغ المتبقي (د.ت)' : 'Reste à Payer (TND)']: line.remainingAmountTnd.toFixed(3),
    [isAr ? 'الحالة' : 'Statut']: formatPaymentStatusLabel(line.paymentStatus, lang),
    [isAr ? 'سجل الدفعات' : 'Historique Paiements']:
      line.payments.length > 0
        ? line.payments
            .map(
              (p) =>
                `${fmtDate(p.payment_date)}: ${Number(p.amount_tnd).toFixed(3)} TND (${formatPaymentModeLabel(
                  p.payment_mode,
                  lang
                )}${p.reference ? ` · ${p.reference}` : ''})`
            )
            .join(' | ')
        : '-',
  }));

  const paymentRows = statement.vouchers.flatMap((line) =>
    line.payments.map((p) => ({
      [isAr ? 'رقم الفاتورة / الوصل' : 'N° Bon / Facture']: line.voucher.doc_number,
      [isAr ? 'تاريخ الدفع' : 'Date Paiement']: fmtDate(p.payment_date),
      [isAr ? 'المبلغ (د.ت)' : 'Montant (TND)']: Number(p.amount_tnd).toFixed(3),
      [isAr ? 'الطريقة' : 'Mode']: formatPaymentModeLabel(p.payment_mode, lang),
      [isAr ? 'المرجع' : 'Référence']: p.reference || '-',
      [isAr ? 'المسؤول' : 'Opérateur']: p.operator || '-',
      [isAr ? 'ملاحظات' : 'Notes']: p.notes || '-',
    }))
  );

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(sanitizeExcelRows(summaryRows)),
    'Resume_Client_Ventes'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      sanitizeExcelRows(
        invoiceRows.length > 0
          ? invoiceRows
          : [{ Info: isAr ? 'لا توجد مبيعات في هذه الفترة' : 'Aucune vente sur la période' }]
      )
    ),
    'Bons_de_Vente'
  );
  if (paymentRows.length > 0) {
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(sanitizeExcelRows(paymentRows)),
      'Detail_Encaissements'
    );
  }

  const dateStr = new Date().toISOString().split('T')[0];
  const safeName = statement.customer.name.replace(/[^\w\u0600-\u06FF]+/g, '_');
  XLSX.writeFile(
    wb,
    `${companyName.replace(/\s+/g, '_')}_Releve_Ventes_Client_${safeName}_${dateStr}.xlsx`
  );
}

