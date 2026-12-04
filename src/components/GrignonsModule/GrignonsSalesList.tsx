import React, { useState } from 'react';
import {
  Truck,
  Plus,
  Search,
  Printer,
  Receipt,
  FileSpreadsheet,
  DollarSign,
  CheckCircle2,
  Clock,
  RefreshCw,
} from 'lucide-react';
import { GrignonSale } from '../../types/production';
import { Language, formatPaymentModeLabel } from '../../lib/i18n';
import { resolveGrignonPricePerKg } from '../../lib/grignonPricing';

interface GrignonsSalesListProps {
  sales: GrignonSale[];
  canCreate?: boolean;
  canPay?: boolean;
  canExport?: boolean;
  lang: Language;
  onNewSale: () => void;
  onTogglePaymentStatus?: (saleId: string, nextStatus: 'PAYE' | 'IMPAYE') => Promise<void>;
  onPrintSale: (sale: GrignonSale) => void;
  onPrintSaleRP80?: (sale: GrignonSale) => void;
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

export const GrignonsSalesList: React.FC<GrignonsSalesListProps> = ({
  sales,
  canCreate = false,
  canPay = false,
  canExport = false,
  lang = 'fr',
  onNewSale,
  onTogglePaymentStatus,
  onPrintSale,
  onPrintSaleRP80,
  onExportExcel,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const filtered = sales.filter(
    (s) =>
      s.buyer_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (s.truck_plate || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.doc_number.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalNetKg = sales.reduce((sum, s) => sum + Number(s.net_weight_kg || 0), 0);
  const totalRevenueTnd = sales.reduce((sum, s) => sum + Number(s.total_price_tnd || 0), 0);
  const paidRevenueTnd = sales
    .filter((s) => s.payment_status === 'PAYE')
    .reduce((sum, s) => sum + Number(s.total_price_tnd || 0), 0);
  const unpaidRevenueTnd = Math.max(0, totalRevenueTnd - paidRevenueTnd);

  const handleTogglePay = async (s: GrignonSale) => {
    if (!onTogglePaymentStatus || !canPay) return;
    const nextStatus = s.payment_status === 'PAYE' ? 'IMPAYE' : 'PAYE';
    setUpdatingId(s.id);
    try {
      await onTogglePaymentStatus(s.id, nextStatus);
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="erp-glass-card p-4 rounded-2xl flex items-center justify-between">
          <div>
            <span className="text-xs text-violet-300/75 font-medium block">
              {lang === 'ar' ? 'إجمالي مبيعات الفيتورة' : 'Total Ventes Grignons'}
            </span>
            <span className="font-mono text-2xl font-black text-white tabular-nums">
              {sales.length} {lang === 'ar' ? 'وصل' : 'bons'}
            </span>
          </div>
          <div className="p-2.5 bg-violet-500/15 border border-violet-400/25 text-violet-300 rounded-xl">
            <Truck className="w-5 h-5" />
          </div>
        </div>

        <div className="erp-glass-card p-4 rounded-2xl border-amber-400/20 flex items-center justify-between">
          <div>
            <span className="text-xs text-violet-300/75 font-medium block">
              {lang === 'ar' ? 'الوزن الإجمالي المشحون' : 'Poids Total Évacué'}
            </span>
            <span className="font-mono text-2xl font-black text-amber-300 tabular-nums">
              {totalNetKg.toLocaleString()} {lang === 'ar' ? 'كغ' : 'KG'}
            </span>
          </div>
          <div className="p-2.5 bg-amber-500/15 border border-amber-400/25 text-amber-300 rounded-xl">
            <Truck className="w-5 h-5" />
          </div>
        </div>

        <div className="erp-glass-card p-4 rounded-2xl border-emerald-400/20 flex items-center justify-between">
          <div>
            <span className="text-xs text-violet-300/75 font-medium block">
              {lang === 'ar' ? 'رقم معاملات الفيتورة' : "Chiffre d'Affaires Grignons"}
            </span>
            <span className="font-mono text-2xl font-black text-emerald-300 tabular-nums">
              {totalRevenueTnd.toFixed(3)} {lang === 'ar' ? 'د.ت' : 'TND'}
            </span>
          </div>
          <div className="p-2.5 bg-emerald-500/15 border border-emerald-400/25 text-emerald-300 rounded-xl">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>

        <div className="erp-glass-card p-4 rounded-2xl border-rose-400/20 flex items-center justify-between">
          <div>
            <span className="text-xs text-violet-300/75 font-medium block">
              {lang === 'ar' ? 'المتبقي للاستخلاص' : 'Reste à Recouvrer'}
            </span>
            <span className="font-mono text-2xl font-black text-rose-300 tabular-nums">
              {unpaidRevenueTnd.toFixed(3)} {lang === 'ar' ? 'د.ت' : 'TND'}
            </span>
          </div>
          <div className="p-2.5 bg-rose-500/15 border border-rose-400/25 text-rose-300 rounded-xl">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="erp-glass-card flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 p-4 rounded-2xl">
        <div className="relative flex-1">
          <Search className={`w-4 h-4 absolute ${lang === 'ar' ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2 text-violet-300/60`} />
          <input
            type="text"
            placeholder={
              lang === 'ar'
                ? 'بحث بالشاري، رقم الشاحنة أو رقم الوصل...'
                : 'Rechercher par acheteur, matricule camion, n° bon...'
            }
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={`w-full ${lang === 'ar' ? 'pr-9 pl-4' : 'pl-9 pr-4'} py-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-sm text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400`}
          />
        </div>

        <div className="flex items-center gap-2">
          {canExport && (
            <button
              type="button"
              onClick={onExportExcel}
              className="px-4 py-2 bg-white/[0.06] hover:bg-white/[0.12] border border-violet-300/20 text-violet-100 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
              <span>{lang === 'ar' ? 'تصدير إكسل' : 'Excel'}</span>
            </button>
          )}

          {canCreate && (
            <button
              type="button"
              onClick={onNewSale}
              className="erp-pill-cta px-5 py-2 text-white rounded-full text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{lang === 'ar' ? 'وصل بيع فيتورة جديد' : 'Nouveau Bon de Vente'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="erp-glass-surface rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className={`w-full ${lang === 'ar' ? 'text-right' : 'text-left'} text-xs`}>
            <thead className="bg-[#251f3f]/90 text-violet-200/80 font-bold border-b border-violet-300/12 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="p-3.5">{lang === 'ar' ? 'رقم الوصل والتاريخ' : 'N° Bon & Date'}</th>
                <th className="p-3.5">{lang === 'ar' ? 'الشاري / المصنع' : 'Acheteur / Usine'}</th>
                <th className="p-3.5">{lang === 'ar' ? 'رقم الشاحنة' : 'Matricule Camion'}</th>
                <th className={`p-3.5 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                  {lang === 'ar' ? 'الوزن الصافي' : 'Poids Net'}
                </th>
                <th className={`p-3.5 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                  {lang === 'ar' ? 'سعر الكلغ' : 'Prix Unitaire'}
                </th>
                <th className={`p-3.5 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                  {lang === 'ar' ? 'المبلغ الجملي' : 'Montant Total'}
                </th>
                <th className="p-3.5">{lang === 'ar' ? 'الخلاص' : 'Règlement'}</th>
                <th className={`p-3.5 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                  {lang === 'ar' ? 'الإجراءات' : 'Actions'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-violet-300/8">
              {filtered.length > 0 ? (
                filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-violet-400/[0.06] transition-colors">
                    <td className="p-3.5">
                      <span className="font-mono font-bold text-white block">
                        {s.doc_number}
                      </span>
                      <span className="text-[10px] text-violet-300/55">
                        {formatDateSafe(s.date)}
                      </span>
                    </td>

                    <td className="p-3.5">
                      <span className="font-bold text-white block">{s.buyer_name}</span>
                      {s.driver_name && (
                        <span className="text-[10px] text-violet-300/65">
                          {lang === 'ar' ? 'السائق:' : 'Chauffeur:'} {s.driver_name}
                        </span>
                      )}
                    </td>

                    <td className="p-3.5 font-mono font-bold text-violet-100">
                      {s.truck_plate ? (
                        s.truck_plate
                      ) : (
                        <span className="text-violet-300/45 italic font-sans font-normal">
                          {lang === 'ar' ? 'غير محدد' : 'Non renseigné'}
                        </span>
                      )}
                    </td>

                    <td className={`p-3.5 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                      <span className="font-mono font-black text-amber-300 text-sm tabular-nums block">
                        {Number(s.net_weight_kg).toLocaleString()} {lang === 'ar' ? 'كغ' : 'KG'}
                      </span>
                    </td>

                    <td className={`p-3.5 ${lang === 'ar' ? 'text-left' : 'text-right'} font-mono text-violet-200/80 tabular-nums`}>
                      {resolveGrignonPricePerKg(s).toFixed(3)} {lang === 'ar' ? 'د.ت/كغ' : 'TND/kg'}
                    </td>

                    <td className={`p-3.5 ${lang === 'ar' ? 'text-left' : 'text-right'} font-mono font-black text-emerald-300 text-sm tabular-nums`}>
                      {Number(s.total_price_tnd).toFixed(3)} {lang === 'ar' ? 'د.ت' : 'TND'}
                    </td>

                    <td className="p-3.5">
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                          s.payment_status === 'PAYE'
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25'
                            : 'bg-rose-500/15 text-rose-300 border-rose-400/25'
                        }`}
                      >
                        {s.payment_status === 'PAYE' ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <Clock className="w-3 h-3" />
                        )}
                        {lang === 'ar'
                          ? `${s.payment_status === 'PAYE' ? 'خالص' : 'غير خالص'} (${formatPaymentModeLabel(s.payment_mode, 'ar')})`
                          : `${s.payment_status === 'PAYE' ? 'Payé' : 'Non Payé'} (${s.payment_mode})`}
                      </span>
                    </td>

                    <td className={`p-3.5 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {canPay && onTogglePaymentStatus && (
                          <button
                            type="button"
                            disabled={updatingId === s.id}
                            onClick={() => handleTogglePay(s)}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer transition-colors ${
                              s.payment_status === 'PAYE'
                                ? 'bg-white/[0.06] text-violet-200 border-violet-300/18 hover:bg-white/[0.12]'
                                : 'bg-emerald-600/90 text-white border-emerald-500/50 hover:bg-emerald-500'
                            }`}
                            title={
                              s.payment_status === 'PAYE'
                                ? lang === 'ar'
                                  ? 'إرجاع كغير خالص'
                                  : 'Marquer comme impayé'
                                : lang === 'ar'
                                ? 'تأكيد الخلاص'
                                : 'Marquer comme payé'
                            }
                          >
                            {updatingId === s.id ? (
                              <RefreshCw className="w-3 h-3 animate-spin" />
                            ) : s.payment_status === 'PAYE' ? (
                              lang === 'ar' ? 'غير خالص' : 'Impayé'
                            ) : lang === 'ar' ? (
                              'استخلاص'
                            ) : (
                              'Encaisser'
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onPrintSale(s)}
                          className="px-2.5 py-1 bg-white/[0.06] hover:bg-white/[0.12] text-violet-100 border border-violet-300/18 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          title={lang === 'ar' ? 'طباعة وصل الفيتورة (A4)' : 'Imprimer le bon de vente grignons (Format A4)'}
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>A4</span>
                        </button>
                        {onPrintSaleRP80 && (
                          <button
                            type="button"
                            onClick={() => onPrintSaleRP80(s)}
                            className="px-2.5 py-1 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border border-amber-400/25 rounded-full text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            title={lang === 'ar' ? 'طباعة تذكرة' : 'Imprimer Ticket'}
                          >
                            <Receipt className="w-3.5 h-3.5 text-amber-300" />
                            <span>{lang === 'ar' ? 'تذكرة' : 'Ticket'}</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-violet-300/50 italic">
                    {lang === 'ar'
                      ? 'لا توجد أي عملية بيع فيتورة مسجلة.'
                      : 'Aucune vente de grignons enregistrée.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
