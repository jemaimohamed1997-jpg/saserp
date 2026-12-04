import React, { useState } from 'react';
import { X, CheckCircle, Truck, Calendar, AlertCircle, RefreshCw } from 'lucide-react';
import { GrignonSale, GrignonPaymentMode } from '../../types/production';
import { translations, Language } from '../../lib/i18n';
import { calculateGrignonTotalTnd, normalizeOptionalPlate } from '../../lib/grignonPricing';
import { getLocalTodayIsoDate } from '../../lib/dateUtils';

export type GrignonSaleCreateInput = Omit<
  GrignonSale,
  'id' | 'doc_number' | 'created_at' | 'updated_at'
>;

interface GrignonSaleModalProps {
  currentOperator: string;
  lang: Language;
  onClose: () => void;
  onSubmit: (sale: GrignonSaleCreateInput) => Promise<void>;
}

export const GrignonSaleModal: React.FC<GrignonSaleModalProps> = ({
  currentOperator,
  lang,
  onClose,
  onSubmit,
}) => {
  const t = translations[lang];
  const todayStr = getLocalTodayIsoDate();

  const [saleDate, setSaleDate] = useState<string>(todayStr);
  const [buyerName, setBuyerName] = useState<string>('');
  const [truckPlate, setTruckPlate] = useState<string>('');
  const [driverName, setDriverName] = useState<string>('');

  const [grossWeight, setGrossWeight] = useState<number>(24500);
  const [tareWeight, setTareWeight] = useState<number>(9500);
  const [unitPriceKg, setUnitPriceKg] = useState<number | ''>(0.18);
  const [paymentMode, setPaymentMode] = useState<GrignonPaymentMode>('ESPECES');
  const [paymentStatus, setPaymentStatus] = useState<'PAYE' | 'IMPAYE'>('PAYE');
  const [notes, setNotes] = useState<string>('');

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Calculations strictly in KG & TND/KG
  const netWeightKg = Math.max(0, Number(grossWeight) - Number(tareWeight));
  const netWeightTonnes = Math.round((netWeightKg / 1000) * 1000) / 1000;
  const numericUnitPriceKg = unitPriceKg === '' ? 0 : Number(unitPriceKg);
  const totalPriceTnd = calculateGrignonTotalTnd(netWeightKg, numericUnitPriceKg);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!buyerName.trim()) {
      setErrorMsg(
        lang === 'ar'
          ? 'يرجى إدخال اسم الشاري أو مصنع الفيتورة.'
          : "Veuillez saisir le nom de l'acheteur ou de l'usine d'extraction."
      );
      return;
    }
    if (netWeightKg <= 0) {
      setErrorMsg(
        lang === 'ar'
          ? 'يجب أن يكون الوزن الصافي للفيتورة أكبر من الصفر.'
          : 'Le poids net de grignons doit être strictement supérieur à zéro.'
      );
      return;
    }
    if (numericUnitPriceKg <= 0) {
      setErrorMsg(
        lang === 'ar'
          ? 'يجب أن يكون سعر الكيلوغرام أكبر من الصفر.'
          : 'Le prix par kg doit être strictement supérieur à zéro.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        date: saleDate || todayStr,
        buyer_name: buyerName.trim(),
        truck_plate: normalizeOptionalPlate(truckPlate),
        driver_name: driverName.trim() || null,
        gross_weight_kg: Number(grossWeight),
        tare_weight_kg: Number(tareWeight),
        net_weight_kg: Number(netWeightKg),
        net_weight_tonnes: netWeightTonnes,
        price_unit: 'KG',
        unit_price_per_tonne_tnd: 0,
        unit_price_tnd: numericUnitPriceKg,
        total_price_tnd: Number(totalPriceTnd),
        payment_mode: paymentMode,
        payment_status: paymentStatus,
        operator: currentOperator,
        notes: notes.trim() || null,
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erreur lors de la création de la vente de grignons.');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="erp-glass-surface rounded-3xl max-w-xl w-full overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-[#1c1730]/95 text-white border-b border-violet-300/12 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Truck className="w-5 h-5 text-amber-300" />
            <div>
              <h2 className="font-bold text-base text-white">
                {lang === 'ar' ? 'وصل بيع فيتورة جديد' : 'Nouveau Bon de Vente des Grignons (فيتورة)'}
              </h2>
              <span className="text-[11px] text-violet-300/70">
                {lang === 'ar'
                  ? 'بيع مباشر · التسعيرة بالكيلوغرام (د.ت / كغ)'
                  : 'Vente directe · Tarification par kilogramme (TND / KG)'}
              </span>
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="p-1.5 hover:bg-white/[0.08] rounded-lg text-violet-300/70 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5">
          {errorMsg && (
            <div className="p-3 bg-rose-500/15 border border-rose-400/30 rounded-xl text-xs text-rose-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Date de vente */}
          <div className="p-3.5 bg-amber-500/10 rounded-xl border border-amber-400/25">
            <label className="block text-xs font-bold text-amber-200 mb-1 flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-amber-300" />
              <span>{lang === 'ar' ? 'تاريخ البيع *' : 'Date de la Vente *'}</span>
            </label>
            <input
              type="date"
              required
              value={saleDate}
              onChange={(e) => setSaleDate(e.target.value)}
              className="w-full p-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-mono font-bold text-white focus:outline-none focus:ring-2 focus:ring-violet-500/30"
            />
          </div>

          {/* Buyer & Optional Truck Plate */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-violet-200/80 mb-1">
                {lang === 'ar' ? 'الشاري / مصنع الفيتورة *' : "Acheteur / Usine d'extraction *"}
              </label>
              <input
                type="text"
                required
                value={buyerName}
                onChange={(e) => setBuyerName(e.target.value)}
                placeholder={lang === 'ar' ? 'مثال: معمل زيت الفيتورة...' : "Ex: Usine d'Huile & Grignons..."}
                className="w-full p-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-medium text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-violet-200/80 mb-1">
                {lang === 'ar' ? 'رقم الشاحنة (اختياري)' : 'Matricule Camion (optionnel)'}
              </label>
              <input
                type="text"
                value={truckPlate}
                onChange={(e) => setTruckPlate(e.target.value)}
                placeholder={lang === 'ar' ? 'مثال: 145 تونس 8900 (اختياري)' : 'Ex: 145 TU 8900 (facultatif)'}
                className="w-full p-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-mono font-bold uppercase text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-violet-200/80 mb-1">
              {lang === 'ar' ? 'اسم السائق (اختياري)' : 'Nom du Chauffeur (optionnel)'}
            </label>
            <input
              type="text"
              value={driverName}
              onChange={(e) => setDriverName(e.target.value)}
              placeholder={lang === 'ar' ? 'مثال: الحبيب منصور' : 'Ex: Habib Mansour'}
              className="w-full p-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30"
            />
          </div>

          {/* Weighing Section */}
          <div className="p-4 bg-[#151126]/80 rounded-2xl border border-violet-300/12 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-violet-200">
              {lang === 'ar' ? 'وزن الشاحنة (القبان)' : 'Pesée du Camion (Bascule Pont)'}
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-violet-300/75 mb-1">
                  {lang === 'ar' ? 'الوزن الجملي (كغ) *' : 'Poids Brut (KG) *'}
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={grossWeight}
                  onChange={(e) => setGrossWeight(Number(e.target.value))}
                  required
                  className="w-full p-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-mono font-bold text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-violet-300/75 mb-1">
                  {lang === 'ar' ? 'وزن الفارغ (كغ) *' : 'Tare (KG) *'}
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={tareWeight}
                  onChange={(e) => setTareWeight(Number(e.target.value))}
                  required
                  className="w-full p-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-mono font-bold text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-amber-300 mb-1">
                  {lang === 'ar' ? 'الوزن الصافي للفيتورة' : 'Poids Net de Grignons'}
                </label>
                <div className="p-2 bg-amber-500/15 border border-amber-400/30 rounded-xl text-xs font-mono font-black text-amber-200 text-center">
                  {netWeightKg.toLocaleString()} {lang === 'ar' ? 'كغ' : 'KG'}
                </div>
              </div>
            </div>
          </div>

          {/* Pricing per KG & Payment */}
          <div className="p-4 bg-[#151126]/80 rounded-2xl border border-violet-300/12 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold text-violet-200">
                {lang === 'ar' ? 'التسعيرة والخلاص' : 'Tarification & Règlement'}
              </label>
              <span className="text-[11px] font-mono font-semibold text-amber-300 bg-amber-500/15 border border-amber-400/25 px-2 py-0.5 rounded-full">
                {lang === 'ar' ? 'الوحدة: دينار / كغ' : 'Unité : TND / KG'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-violet-200/80 mb-1">
                  {lang === 'ar' ? 'سعر الكلغ (د.ت) *' : 'Prix par kg (TND / KG) *'}
                </label>
                <input
                  type="number"
                  min="0.001"
                  step="0.001"
                  value={unitPriceKg}
                  onChange={(e) =>
                    setUnitPriceKg(e.target.value === '' ? '' : Number(e.target.value))
                  }
                  placeholder="0.180"
                  required
                  className="w-full p-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-mono font-bold text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-violet-200/80 mb-1">
                  {lang === 'ar' ? 'طريقة الدفع' : 'Mode de Paiement'}
                </label>
                <select
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value as GrignonPaymentMode)}
                  className="w-full p-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-medium text-white"
                >
                  <option value="ESPECES">{lang === 'ar' ? 'نقداً' : 'Espèces (نقدا)'}</option>
                  <option value="CHEQUE">{lang === 'ar' ? 'صك بنكي (شيك)' : 'Chèque (شيك)'}</option>
                  <option value="VIREMENT">{lang === 'ar' ? 'تحويل بنكي' : 'Virement bancaire (تحويل)'}</option>
                  <option value="A_TERME">{lang === 'ar' ? 'مؤجل / بالدين' : 'À terme / Crédit (مؤجل)'}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-violet-200/80 mb-1">
                  {lang === 'ar' ? 'حالة الخلاص' : 'Statut Règlement'}
                </label>
                <select
                  value={paymentStatus}
                  onChange={(e) => setPaymentStatus(e.target.value as 'PAYE' | 'IMPAYE')}
                  className="w-full p-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-medium text-white"
                >
                  <option value="PAYE">{lang === 'ar' ? 'خالص' : 'Payé (خالص)'}</option>
                  <option value="IMPAYE">{lang === 'ar' ? 'غير خالص / مؤجل' : 'Non Payé / Crédit (غير خالص)'}</option>
                </select>
              </div>
            </div>
          </div>

          {/* Total Banner */}
          <div className="p-4 bg-amber-500/12 rounded-2xl border border-amber-400/25 flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-amber-200 uppercase tracking-wide block">
                {lang === 'ar' ? 'المبلغ الجملي للبيع :' : 'Montant Total de la Vente :'}
              </span>
              <span className="text-[11px] font-mono text-amber-300/80">
                {netWeightKg.toLocaleString()} {lang === 'ar' ? 'كغ' : 'KG'} × {numericUnitPriceKg.toFixed(3)}{' '}
                {lang === 'ar' ? 'د.ت/كغ' : 'TND/kg'}
              </span>
            </div>
            <span className="font-mono text-xl font-black text-amber-200">
              {totalPriceTnd.toFixed(3)} {lang === 'ar' ? 'د.ت' : 'TND'}
            </span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-violet-200/80 mb-1">
              {lang === 'ar' ? 'ملاحظات' : 'Remarques'}
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={lang === 'ar' ? 'مثال: شحنة الصباح...' : 'Ex: Chargement du matin...'}
              className="w-full p-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs text-white placeholder-violet-300/40"
            />
          </div>

          {/* Submit */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-violet-300/12">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 bg-white/[0.05] hover:bg-white/[0.1] border border-violet-300/18 text-violet-100 rounded-full text-xs font-semibold cursor-pointer"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="erp-pill-cta px-5 py-2.5 disabled:opacity-50 text-white rounded-full text-xs font-bold flex items-center gap-2 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>{lang === 'ar' ? 'جاري التسجيل...' : 'Enregistrement...'}</span>
                </>
              ) : (
                <>
                  <CheckCircle className="w-4 h-4" />
                  <span>
                    {lang === 'ar' ? 'تأكيد وإصدار وصل البيع' : 'Valider & Émettre le Bon de Vente'}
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
