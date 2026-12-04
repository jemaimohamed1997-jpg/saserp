import React, { useEffect, useState } from 'react';
import {
  Printer,
  Database,
  AlertCircle,
  X,
  RefreshCw,
  Clock,
  FileSpreadsheet,
  FileText,
} from 'lucide-react';
import { Party, TankStockDetail } from '../../types/stock';
import { ProductionBatch } from '../../types/production';
import { Language } from '../../lib/i18n';

interface CustomerProductionLedgerProps {
  parties: Party[];
  batches: ProductionBatch[];
  tanks: TankStockDetail[];
  canTransferToTank?: boolean;
  canExport?: boolean;
  lang: Language;
  onPrintStatement: (clientSummary: any) => void;
  onOpenCustomerAccountStatement?: (partyId?: string) => void;
  onDepositInTank: (batch: ProductionBatch, targetTankId: string) => Promise<void>;
  onExportExcel?: () => void;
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

export const CustomerProductionLedger: React.FC<CustomerProductionLedgerProps> = ({
  parties,
  batches,
  tanks,
  canTransferToTank = false,
  canExport = false,
  lang,
  onPrintStatement,
  onOpenCustomerAccountStatement,
  onDepositInTank,
  onExportExcel,
}) => {
  const [selectedPartyId, setSelectedPartyId] = useState<string>('ALL');
  const [depositModalBatch, setDepositModalBatch] = useState<ProductionBatch | null>(null);
  const [chosenTankId, setChosenTankId] = useState<string>('');
  const [isDepositing, setIsDepositing] = useState<boolean>(false);
  const [depositError, setDepositError] = useState<string | null>(null);

  const activeTanks = tanks.filter((item) => item.tank.is_active && !item.tank.is_deleted);

  // Sync chosenTankId whenever the deposit modal opens or available tanks change
  useEffect(() => {
    if (!depositModalBatch) {
      setDepositError(null);
      return;
    }
    const eligible = activeTanks.filter(
      (item) => item.remaining_capacity >= Number(depositModalBatch.oil_quantity_litres)
    );
    const preferred = eligible[0]?.tank.id || activeTanks[0]?.tank.id || '';
    setChosenTankId(preferred);
    setDepositError(null);
  }, [depositModalBatch, tanks]);

  // Filter batches by selected party
  const filteredBatches =
    selectedPartyId === 'ALL'
      ? batches
      : batches.filter((b) => b.party_id === selectedPartyId);

  // Group by client
  const clientsSummaries = parties
    .map((p) => {
      const clientBatches = batches.filter((b) => b.party_id === p.id);
      const totalOlives = clientBatches.reduce((sum, b) => sum + Number(b.olives_net_kg || 0), 0);
      const totalOilLitres = clientBatches.reduce((sum, b) => sum + Number(b.oil_quantity_litres || 0), 0);
      const totalOilKg = clientBatches.reduce((sum, b) => sum + Number(b.oil_quantity_kg || 0), 0);
      const avgYield = totalOlives > 0 ? (totalOilKg / totalOlives) * 100 : 0;

      return {
        party: p,
        batches: clientBatches,
        totalOlives,
        totalOilLitres,
        totalOilKg,
        avgYield,
      };
    })
    .filter((cs) => cs.batches.length > 0 || selectedPartyId === cs.party.id);

  // Overall totals for filtered view
  const overallOlives = filteredBatches.reduce((sum, b) => sum + Number(b.olives_net_kg || 0), 0);
  const overallOilLitres = filteredBatches.reduce((sum, b) => sum + Number(b.oil_quantity_litres || 0), 0);
  const overallOilKg = filteredBatches.reduce((sum, b) => sum + Number(b.oil_quantity_kg || 0), 0);
  const overallAvgYield = overallOlives > 0 ? (overallOilKg / overallOlives) * 100 : 0;
  const inTanksLitres = filteredBatches
    .filter((b) => b.oil_destination === 'STOCKAGE_CUVE')
    .reduce((sum, b) => sum + Number(b.oil_quantity_litres || 0), 0);

  const handleConfirmDeposit = async () => {
    if (!depositModalBatch) return;
    if (!chosenTankId) {
      setDepositError(
        lang === 'ar' ? 'يرجى اختيار الخزان المستهدف.' : 'Veuillez sélectionner une cuve cible.'
      );
      return;
    }
    const targetTank = activeTanks.find((item) => item.tank.id === chosenTankId);
    if (!targetTank) {
      setDepositError(
        lang === 'ar'
          ? 'الخزان المختار غير موجود أو غير مفعّل.'
          : 'Cuve sélectionnée introuvable ou inactive.'
      );
      return;
    }
    if (targetTank.remaining_capacity + 0.001 < Number(depositModalBatch.oil_quantity_litres)) {
      setDepositError(
        lang === 'ar'
          ? `السعة غير كافية في ${targetTank.tank.code} (${targetTank.remaining_capacity.toFixed(2)} ل متاحة مقابل ${depositModalBatch.oil_quantity_litres} ل مطلوبة).`
          : `Capacité insuffisante dans ${targetTank.tank.code} (${targetTank.remaining_capacity.toFixed(2)} L libres pour ${depositModalBatch.oil_quantity_litres} L requis).`
      );
      return;
    }

    setDepositError(null);
    setIsDepositing(true);
    try {
      await onDepositInTank(depositModalBatch, chosenTankId);
      setDepositModalBatch(null);
    } catch (err: any) {
      setDepositError(
        err?.message ||
          (lang === 'ar' ? 'تعذر تحويل الزيت إلى الخزان.' : 'Erreur lors du transfert en cuve.')
      );
    } finally {
      setIsDepositing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Client Selector & Overview Filter */}
      <div className="erp-glass-card p-5 rounded-2xl space-y-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-bold text-white text-sm">
              {lang === 'ar'
                ? 'اختيار الفلاح / الحريف لعرض كشف الإنتاج'
                : 'Sélectionner un Producteur pour voir son Relevé'}
            </h3>
            <p className="text-xs text-violet-200/70">
              {lang === 'ar'
                ? 'السجل الكامل لدفعات العصر، نسب الاستخراج والمردود، والإيداعات بالخزانات'
                : 'Historique complet des récoltes triturées, rendements (1 KG = 1,1 L) et dépôts en cuves'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedPartyId}
              onChange={(e) => setSelectedPartyId(e.target.value)}
              className="p-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-semibold text-white min-w-[220px] focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
            >
              <option value="ALL">
                {lang === 'ar'
                  ? `كل الفلاحين (${batches.length} دفعة)`
                  : `Tous les Producteurs (${batches.length} lots)`}
              </option>
              {parties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.code})
                </option>
              ))}
            </select>

            {onOpenCustomerAccountStatement && (
              <button
                type="button"
                onClick={() =>
                  onOpenCustomerAccountStatement(
                    selectedPartyId !== 'ALL' ? selectedPartyId : undefined
                  )
                }
                className="px-4 py-2 bg-amber-500/90 hover:bg-amber-400 text-slate-950 rounded-full text-xs font-bold flex items-center gap-1.5 transition-colors shadow-md cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                <span>
                  {lang === 'ar' ? 'كشف حساب الحريف' : 'Relevé de Compte Client'}
                </span>
              </button>
            )}

            {canExport && onExportExcel && (
              <button
                type="button"
                onClick={onExportExcel}
                className="px-3.5 py-2 bg-white/[0.06] hover:bg-white/[0.12] border border-violet-300/18 text-violet-100 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-300" />
                <span>{lang === 'ar' ? 'تصدير Excel' : 'Excel'}</span>
              </button>
            )}

            {selectedPartyId !== 'ALL' && (
              <button
                type="button"
                onClick={() => {
                  const curr = clientsSummaries.find((cs) => cs.party.id === selectedPartyId);
                  if (curr) {
                    onPrintStatement({
                      party_name: curr.party.name,
                      party_code: curr.party.code,
                      total_olives_kg: curr.totalOlives,
                      total_oil_litres: curr.totalOilLitres,
                      average_yield_percent: curr.avgYield,
                    });
                  }
                }}
                className="erp-pill-cta px-4 py-2 text-white rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>{lang === 'ar' ? 'طباعة الكشف' : 'Imprimer Relevé'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Aggregate Stats Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center pt-2">
          <div className="p-3.5 bg-[#151126]/80 rounded-2xl border border-violet-300/12">
            <span className="text-[11px] text-violet-300/70 block">
              {lang === 'ar' ? 'مجموع الزيتون المعصور' : 'Total Olives Triturées'}
            </span>
            <span className="font-mono tabular-nums text-base font-black text-white mt-0.5 block">
              {overallOlives.toLocaleString()} {lang === 'ar' ? 'كغ' : 'KG'}
            </span>
          </div>
          <div className="p-3.5 bg-amber-500/[0.08] rounded-2xl border border-amber-400/25">
            <span className="text-[11px] text-amber-300 font-semibold block">
              {lang === 'ar' ? 'إجمالي الزيت المستخرج' : 'Huile Totale Extraite'}
            </span>
            <span className="font-mono tabular-nums text-base font-black text-amber-200 mt-0.5 block">
              {overallOilLitres.toLocaleString('fr-FR', { maximumFractionDigits: 2 })}{' '}
              {lang === 'ar' ? 'ل' : 'L'}
            </span>
          </div>
          <div className="p-3.5 bg-emerald-500/[0.08] rounded-2xl border border-emerald-400/25">
            <span className="text-[11px] text-emerald-300 font-semibold block">
              {lang === 'ar' ? 'متوسط المردود' : 'Rendement Moyen'}
            </span>
            <span className="font-mono tabular-nums text-base font-black text-emerald-200 mt-0.5 block">
              {overallAvgYield.toFixed(2)} %
            </span>
          </div>
          <div className="p-3.5 bg-sky-500/[0.08] rounded-2xl border border-sky-400/25">
            <span className="text-[11px] text-sky-300 font-semibold block">
              {lang === 'ar' ? 'الكمية المحوّلة للخزانات' : 'Volume Transféré en Cuve'}
            </span>
            <span className="font-mono tabular-nums text-base font-black text-sky-200 mt-0.5 block">
              {inTanksLitres.toLocaleString('fr-FR', { maximumFractionDigits: 2 })}{' '}
              {lang === 'ar' ? 'ل' : 'L'}
            </span>
          </div>
        </div>
      </div>

      {/* Batches Table */}
      <div className="erp-glass-surface rounded-2xl overflow-hidden">
        <div className="p-4 bg-[#1c1730]/90 border-b border-violet-300/12 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h4 className="font-bold text-white text-xs uppercase tracking-wider">
            {lang === 'ar'
              ? `تفاصيل دفعات العصر (${filteredBatches.length})`
              : `Détail des Lots de Trituration (${filteredBatches.length})`}
          </h4>
          <span className="text-xs text-violet-200/70">
            {lang === 'ar'
              ? 'فقط الدفعات المؤكدة يمكن تحويلها صراحةً إلى خزانات التخزين'
              : 'Seuls les lots confirmés peuvent être transférés explicitement en cuve de stockage'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className={`w-full text-xs ${lang === 'ar' ? 'text-right' : 'text-left'}`}>
            <thead className="bg-[#251f3f]/90 text-violet-200/80 font-bold border-b border-violet-300/12 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="p-3.5">{lang === 'ar' ? 'رقم الوصل والتاريخ' : 'N° Bon & Date'}</th>
                <th className="p-3.5">{lang === 'ar' ? 'الفلاح / الحريف' : 'Producteur'}</th>
                <th className={`p-3.5 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                  {lang === 'ar' ? 'صافي الزيتون' : 'Olives Net'}
                </th>
                <th className={`p-3.5 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                  {lang === 'ar' ? 'الزيت المستخرج' : 'Huile Obtenue'}
                </th>
                <th className={`p-3.5 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                  {lang === 'ar' ? 'المردود' : 'Rendement'}
                </th>
                <th className="p-3.5">{lang === 'ar' ? 'التأكيد' : 'Confirmation'}</th>
                <th className="p-3.5">{lang === 'ar' ? 'الوجهة' : 'Destination'}</th>
                <th className={`p-3.5 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                  {lang === 'ar' ? 'الإجراءات' : 'Actions'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-violet-300/8">
              {filteredBatches.length > 0 ? (
                filteredBatches.map((b) => (
                  <tr key={b.id} className="hover:bg-violet-400/[0.06] transition-colors">
                    <td className="p-3.5">
                      <span className="font-mono font-bold text-white block">
                        {b.ticket_number}
                      </span>
                      <span className="text-[10px] text-violet-300/65">
                        {formatDateSafe(b.started_at)}
                      </span>
                    </td>

                    <td className="p-3.5">
                      <span className="font-bold text-violet-100 block">{b.party_name}</span>
                      <span className="text-[10px] text-violet-300/65">
                        {lang === 'ar' ? `المرجع: ${b.reception_ticket}` : `Réf: ${b.reception_ticket}`}
                      </span>
                    </td>

                    <td
                      className={`p-3.5 font-mono tabular-nums font-bold text-violet-100 ${
                        lang === 'ar' ? 'text-left' : 'text-right'
                      }`}
                    >
                      {Number(b.olives_net_kg).toLocaleString()} {lang === 'ar' ? 'كغ' : 'KG'}
                    </td>

                    <td className={`p-3.5 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                      <span className="font-mono tabular-nums font-black text-amber-300 text-sm block">
                        {Number(b.oil_quantity_litres).toLocaleString('fr-FR', {
                          maximumFractionDigits: 2,
                        })}{' '}
                        {lang === 'ar' ? 'ل' : 'L'}
                      </span>
                      <span className="text-[10px] text-violet-300/65 font-mono tabular-nums">
                        ({Number(b.oil_quantity_kg).toLocaleString('fr-FR', { maximumFractionDigits: 2 })}{' '}
                        {lang === 'ar' ? 'كغ' : 'KG'})
                      </span>
                    </td>

                    <td className={`p-3.5 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                      <span className="font-mono tabular-nums font-black text-emerald-300 text-sm block">
                        {Number(b.yield_percentage).toFixed(2)} %
                      </span>
                      <span className="text-[10px] text-violet-300/65 font-mono tabular-nums">
                        {Number(b.yield_litres_per_100kg).toFixed(2)}{' '}
                        {lang === 'ar' ? 'ل/100 كغ' : 'L/100kg'}
                      </span>
                    </td>

                    <td className="p-3.5">
                      {b.is_confirmed ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-300 bg-emerald-500/15 px-2.5 py-0.5 rounded-full border border-emerald-400/25">
                          {lang === 'ar' ? 'مؤكد' : 'Confirmé'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-300 bg-amber-500/15 px-2.5 py-0.5 rounded-full border border-amber-400/25">
                          <Clock className="w-3 h-3" />
                          {lang === 'ar' ? 'قيد الانتظار' : 'En attente'}
                        </span>
                      )}
                    </td>

                    <td className="p-3.5">
                      {b.oil_destination === 'STOCKAGE_CUVE' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-300 bg-sky-500/15 px-2.5 py-0.5 rounded-full border border-sky-400/25">
                          <Database className="w-3 h-3 text-sky-300" />
                          {lang === 'ar' ? 'في خزان التخزين' : 'En Cuve Stockage'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-violet-200 bg-white/[0.06] border border-violet-300/15 px-2.5 py-0.5 rounded-full">
                          {lang === 'ar' ? 'سجل الحريف' : 'Historique Client'}
                        </span>
                      )}
                    </td>

                    <td className={`p-3.5 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                      {b.is_confirmed &&
                        b.oil_destination !== 'STOCKAGE_CUVE' &&
                        canTransferToTank && (
                          <button
                            type="button"
                            onClick={() => setDepositModalBatch(b)}
                            className={`px-3 py-1 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-400/30 rounded-full font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer transition ${
                              lang === 'ar' ? 'mr-auto' : 'ml-auto'
                            }`}
                            title={
                              lang === 'ar'
                                ? 'تحويل هذا الزيت إلى أحد خزانات المعصرة'
                                : 'Transférer cette huile vers une cuve de stockage de la huilerie'
                            }
                          >
                            <Database className="w-3 h-3" />
                            <span>{lang === 'ar' ? 'إيداع بخزان' : 'Mettre en Cuve'}</span>
                          </button>
                        )}
                      {!b.is_confirmed && (
                        <span className="text-[10px] text-violet-300/50 italic">
                          {lang === 'ar' ? 'يتطلب التأكيد' : 'Confirmation requise'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-violet-300/55 italic">
                    {lang === 'ar'
                      ? 'لا يوجد سجل عصر لهذا الفلاح حالياً.'
                      : 'Aucun historique de trituration pour ce producteur.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal for transferring confirmed customer oil into storage tanks explicitly */}
      {depositModalBatch && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="erp-glass-surface rounded-3xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-violet-300/12 pb-3">
              <h3 className="font-bold text-white text-sm">
                {lang === 'ar'
                  ? 'تحويل الزيت إلى خزان التخزين'
                  : "Transférer l'huile en Cuve de Stockage"}
              </h3>
              <button
                type="button"
                disabled={isDepositing}
                onClick={() => setDepositModalBatch(null)}
                className="p-1 text-violet-300/70 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {depositError && (
              <div className="p-3 bg-rose-500/15 border border-rose-400/30 rounded-xl text-xs text-rose-200 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
                <span>{depositError}</span>
              </div>
            )}

            <p className="text-xs text-violet-200/85">
              {lang === 'ar' ? (
                <>
                  يرغب الفلاح <strong className="text-white">{depositModalBatch.party_name}</strong> في إيداع{' '}
                  <strong className="text-amber-300">{depositModalBatch.oil_quantity_litres} لتر</strong> ({depositModalBatch.oil_quantity_kg} كغ)
                  من الزيت المستخرج ({depositModalBatch.ticket_number}) في خزانات المعصرة.
                </>
              ) : (
                <>
                  Le producteur <strong className="text-white">{depositModalBatch.party_name}</strong> souhaite déposer{' '}
                  <strong className="text-amber-300">{depositModalBatch.oil_quantity_litres} Litres</strong> ({depositModalBatch.oil_quantity_kg} KG)
                  d&apos;huile extraite ({depositModalBatch.ticket_number}) dans les cuves de l&apos;huilerie.
                </>
              )}
            </p>

            <div>
              <label className="block text-xs font-semibold text-violet-200/80 mb-1">
                {lang === 'ar' ? 'اختر خزان الاستقبال :' : 'Choisir la Cuve de Stockage Réceptrice :'}
              </label>
              <select
                value={chosenTankId}
                onChange={(e) => setChosenTankId(e.target.value)}
                className="w-full p-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-medium text-white focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
              >
                {activeTanks.length === 0 ? (
                  <option value="">
                    {lang === 'ar' ? 'لا يوجد أي خزان مفعّل متاح' : 'Aucune cuve active disponible'}
                  </option>
                ) : (
                  activeTanks.map((item) => {
                    const hasCapacity =
                      item.remaining_capacity + 0.001 >= Number(depositModalBatch.oil_quantity_litres);
                    return (
                      <option
                        key={item.tank.id}
                        value={item.tank.id}
                        disabled={!hasCapacity}
                      >
                        {item.tank.code} - {item.tank.name} (
                        {lang === 'ar' ? 'متاح:' : 'Libre:'} {item.remaining_capacity.toFixed(1)}{' '}
                        {lang === 'ar' ? 'ل' : 'L'}
                        {!hasCapacity
                          ? lang === 'ar'
                            ? ' · السعة غير كافية'
                            : ' · Capacité insuffisante'
                          : ''}
                        )
                      </option>
                    );
                  })
                )}
              </select>
            </div>

            <div className="p-3 bg-amber-500/10 rounded-xl border border-amber-400/25 text-xs text-amber-200">
              {lang === 'ar' ? (
                <>
                  سيتم تنفيذ العملية بأمان وإصدار <strong>وصل إيداع مخزون رسمي (BON-REC)</strong> لهذا الحريف.
                </>
              ) : (
                <>
                  Cela exécutera la transaction sécurisée et générera officiellement un{' '}
                  <strong>Bon de Réception Stock (BON-REC)</strong> pour ce client.
                </>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-violet-300/12">
              <button
                type="button"
                disabled={isDepositing}
                onClick={() => setDepositModalBatch(null)}
                className="px-4 py-2 bg-white/[0.06] hover:bg-white/[0.12] border border-violet-300/18 rounded-full text-xs font-semibold text-violet-100 cursor-pointer"
              >
                {lang === 'ar' ? 'إلغاء' : 'Annuler'}
              </button>
              <button
                type="button"
                disabled={isDepositing || !chosenTankId}
                onClick={handleConfirmDeposit}
                className="px-5 py-2 bg-amber-500/90 hover:bg-amber-400 disabled:opacity-50 text-slate-950 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {isDepositing && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>
                  {isDepositing
                    ? lang === 'ar'
                      ? 'جاري التحويل...'
                      : 'Transfert...'
                    : lang === 'ar'
                      ? 'تأكيد الإيداع بالخزان'
                      : "Confirmer l'Entrée en Cuve"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
