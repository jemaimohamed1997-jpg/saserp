import React, { useState } from 'react';
import { X, CheckCircle, Cog, AlertCircle, RefreshCw } from 'lucide-react';
import { OliveReception, ProductionBatch } from '../../types/production';
import { OIL_KG_TO_LITRES_FACTOR, computeOilConversionAndYields } from '../../lib/supabase';
import { translations, Language } from '../../lib/i18n';

export type ProductionBatchCreateInput = Omit<
  ProductionBatch,
  'id' | 'ticket_number' | 'created_at' | 'updated_at'
>;

interface ProductionEntryModalProps {
  reception?: OliveReception;
  existingBatch?: ProductionBatch;
  malaxeurNumber?: number | null;
  currentOperator: string;
  lang: Language;
  onClose: () => void;
  onSubmit?: (batchInput: ProductionBatchCreateInput) => Promise<void>;
  onUpdateBatchOil?: (params: {
    batchId: string;
    olivesNetKg: number;
    oilInputUnit: 'KG' | 'L';
    oilQuantityEntered: number;
    notes?: string | null;
  }) => Promise<void>;
}

export const ProductionEntryModal: React.FC<ProductionEntryModalProps> = ({
  reception,
  existingBatch,
  malaxeurNumber,
  currentOperator,
  lang,
  onClose,
  onSubmit,
  onUpdateBatchOil,
}) => {
  const t = translations[lang];
  const isAr = lang === 'ar';
  const isEditMode = Boolean(existingBatch);

  const resolvedMalaxeurNumber = existingBatch?.malaxeur_number ?? malaxeurNumber ?? null;
  const initialUnit: 'KG' | 'L' = existingBatch?.oil_input_unit === 'L' ? 'L' : 'KG';
  const initialQty = existingBatch
    ? String(
        existingBatch.oil_quantity_entered && existingBatch.oil_quantity_entered > 0
          ? existingBatch.oil_quantity_entered
          : (initialUnit === 'L'
              ? existingBatch.oil_quantity_litres
              : existingBatch.oil_quantity_kg) > 0
            ? initialUnit === 'L'
              ? existingBatch.oil_quantity_litres
              : existingBatch.oil_quantity_kg
            : ''
      )
    : '';

  const [oilUnit, setOilUnit] = useState<'KG' | 'L'>(initialUnit);
  const [oilQtyInput, setOilQtyInput] = useState<string>(initialQty);
  const [notes, setNotes] = useState<string>(existingBatch?.notes || '');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const olivesNetKg = Number(existingBatch?.olives_net_kg ?? reception?.net_weight_kg ?? 0);
  const partyName = existingBatch?.party_name ?? reception?.party_name ?? '';
  const refTicket = existingBatch?.reception_ticket ?? existingBatch?.ticket_number ?? reception?.ticket_number ?? '';

  const qtyEntered = Math.max(0, Number(oilQtyInput) || 0);
  const computed = computeOilConversionAndYields(olivesNetKg, qtyEntered, oilUnit);

  const yieldPercent = olivesNetKg > 0 ? (computed.oil_quantity_kg / olivesNetKg) * 100 : 0;
  const yieldLPer100Kg = olivesNetKg > 0 ? (computed.oil_quantity_litres / olivesNetKg) * 100 : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg(null);

    if (qtyEntered <= 0) {
      setErrorMsg(
        isAr
          ? `يرجى إدخال كمية زيت صحيحة (> 0 ${oilUnit === 'KG' ? 'كغ' : 'لتر'}).`
          : `Veuillez saisir une quantité d'huile obtenue valide (> 0 ${oilUnit}).`
      );
      return;
    }

    if (olivesNetKg <= 0) {
      setErrorMsg(
        isAr ? 'الوزن الصافي للزيتون غير صالح.' : "Le poids net d'olives de la réception est invalide."
      );
      return;
    }

    setIsSubmitting(true);
    try {
      if (isEditMode && existingBatch && onUpdateBatchOil) {
        await onUpdateBatchOil({
          batchId: existingBatch.id,
          olivesNetKg,
          oilInputUnit: oilUnit,
          oilQuantityEntered: qtyEntered,
          notes: notes.trim() || null,
        });
        onClose();
        return;
      }

      if (!reception || !onSubmit) {
        throw new Error('Réception introuvable pour la saisie.');
      }

      const estimatedGrignonsKg = Math.round(olivesNetKg * 0.45);
      const payload: ProductionBatchCreateInput = {
        reception_id: reception.id,
        reception_ticket: reception.ticket_number,
        party_id: reception.party_id,
        party_name: reception.party_name,
        party_code: reception.party_code,
        olives_net_kg: olivesNetKg,
        press_line: resolvedMalaxeurNumber ? `Malaxeur ${resolvedMalaxeurNumber}` : '',
        malaxeur_number: resolvedMalaxeurNumber,
        malaxeur_status: resolvedMalaxeurNumber ? 'ACTIVE' : 'NON_ASSIGNE',
        oil_input_unit: oilUnit,
        oil_quantity_entered: computed.oil_quantity_entered,
        oil_density: OIL_KG_TO_LITRES_FACTOR,
        oil_quantity_kg: computed.oil_quantity_kg,
        oil_quantity_litres: computed.oil_quantity_litres,
        yield_percentage: Math.round(yieldPercent * 100) / 100,
        yield_litres_per_100kg: Math.round(yieldLPer100Kg * 100) / 100,
        grignons_estimated_kg: estimatedGrignonsKg,
        milling_fee_rate: Number(reception.milling_fee_per_kg || 0),
        milling_fee_mode: 'ESPECES',
        milling_fee_total_tnd: Number(reception.total_milling_fee_tnd || 0),
        milling_fee_paid: reception.payment_status === 'PAYE',
        operator: currentOperator,
        status: 'EN_COURS',
        started_at: new Date().toISOString(),
        is_confirmed: false,
        oil_destination: 'NON_DEFINI',
        notes: notes.trim() || null,
      };
      await onSubmit(payload);
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || "Erreur lors de l'enregistrement de la trituration.");
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="erp-glass-surface rounded-3xl max-w-xl w-full overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-[#1c1730]/95 text-white border-b border-violet-300/12 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/30 text-amber-300 flex items-center justify-center">
              <Cog className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-extrabold text-base">
                  {isAr ? 'إدخال كمية الزيت والمردود' : 'Saisie Huile & Rendement'}
                </h2>
                {resolvedMalaxeurNumber != null && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500/20 text-amber-200 border border-amber-400/30 font-mono">
                    {isAr ? `المعلف رقم ${resolvedMalaxeurNumber}` : `Malaxeur N° ${resolvedMalaxeurNumber}`}
                  </span>
                )}
              </div>
              <span className="text-[11px] text-violet-300/70">
                {refTicket} · {partyName} ({olivesNetKg.toLocaleString()} {isAr ? 'كغ زيتون' : "KG d'olives"})
              </span>
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="p-1.5 hover:bg-white/10 rounded-xl text-violet-300/70 hover:text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5">
          {errorMsg && (
            <div className="p-3 bg-rose-500/15 border border-rose-400/30 rounded-xl text-xs text-rose-100 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Saisie Quantité d'Huile avec Choix Libre KG / L */}
          <div className="p-4 bg-amber-500/10 rounded-2xl border border-amber-400/25 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-extrabold uppercase tracking-wider text-amber-200">
                {isAr
                  ? `كمية الزيت المستخرجة (${oilUnit === 'KG' ? 'كغ' : 'لتر'}) *`
                  : `Quantité d'Huile Obtenue (${oilUnit}) *`}
              </label>

              {/* Sélecteur Unité Libre KG ou L */}
              <div className="inline-flex bg-[#120f1e]/90 p-1 rounded-full border border-violet-300/20">
                <button
                  type="button"
                  onClick={() => setOilUnit('KG')}
                  className={`px-3 py-1 rounded-full text-xs font-extrabold transition cursor-pointer ${
                    oilUnit === 'KG'
                      ? 'bg-violet-600 text-white shadow-sm'
                      : 'text-violet-200/75 hover:text-white'
                  }`}
                >
                  {isAr ? 'كيلوغرام (KG)' : 'Kilogrammes (KG)'}
                </button>
                <button
                  type="button"
                  onClick={() => setOilUnit('L')}
                  className={`px-3 py-1 rounded-full text-xs font-extrabold transition cursor-pointer ${
                    oilUnit === 'L'
                      ? 'bg-violet-600 text-white shadow-sm'
                      : 'text-violet-200/75 hover:text-white'
                  }`}
                >
                  {isAr ? 'لتر (L)' : 'Litres (L)'}
                </button>
              </div>
            </div>

            <div className="relative">
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                autoFocus
                value={oilQtyInput}
                onChange={(e) => setOilQtyInput(e.target.value)}
                placeholder={oilUnit === 'KG' ? 'Ex: 200' : 'Ex: 220'}
                className={`w-full p-3 ${isAr ? 'pl-14' : 'pr-14'} bg-[#120f1e]/90 border border-amber-400/35 rounded-xl text-lg font-mono font-black text-amber-200 focus:outline-none focus:ring-2 focus:ring-violet-500/35`}
              />
              <span className={`absolute ${isAr ? 'left-4' : 'right-4'} top-1/2 -translate-y-1/2 text-sm font-black text-amber-300`}>
                {oilUnit === 'KG' ? (isAr ? 'كغ' : 'KG') : isAr ? 'ل' : 'L'}
              </span>
            </div>

            {/* Real-time Yield Display (Preserved strictly) */}
            <div className="grid grid-cols-2 gap-3 pt-1 text-center">
              <div className="p-3 bg-[#141022]/85 rounded-xl border border-violet-300/15">
                <span className="text-[11px] text-violet-300/75 block font-bold">
                  {isAr ? 'نسبة الاستخراج (%)' : 'Rendement (%)'}
                </span>
                <span className="font-mono tabular-nums text-lg font-black text-emerald-300">
                  {yieldPercent.toFixed(2)} %
                </span>
              </div>
              <div className="p-3 bg-[#141022]/85 rounded-xl border border-violet-300/15">
                <span className="text-[11px] text-violet-300/75 block font-bold">
                  {isAr ? 'المردود (لتر / 100 كغ)' : 'Rendement (L / 100 KG)'}
                </span>
                <span className="font-mono tabular-nums text-lg font-black text-amber-200">
                  {yieldLPer100Kg.toFixed(2)} {isAr ? 'ل/100كغ' : 'L/100 KG'}
                </span>
              </div>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold text-violet-200/80 mb-1">
              {isAr ? 'ملاحظات حول العصر (اختياري)' : 'Observations de trituration (optionnel)'}
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={isAr ? 'مثال: جودة الزيت، دفعة متجانسة...' : 'Ex: Température pâte normale, lot homogène...'}
              className="w-full p-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-medium text-white placeholder-violet-300/40"
            />
          </div>

          {/* Submit */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-violet-300/12">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 border border-violet-300/20 hover:bg-white/[0.08] text-violet-100 rounded-full text-xs font-semibold cursor-pointer"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 erp-pill-cta disabled:opacity-50 text-white rounded-full text-xs font-bold flex items-center gap-2 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>{isAr ? 'جاري الحفظ...' : 'Enregistrement...'}</span>
                </>
              ) : (
                <>
                  <CheckCircle className="w-4 h-4" />
                  <span>
                    {isEditMode
                      ? isAr
                        ? 'حفظ كمية الزيت'
                        : "Enregistrer l'huile"
                      : isAr
                      ? 'حفظ عملية العصر'
                      : 'Enregistrer la Trituration'}
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
