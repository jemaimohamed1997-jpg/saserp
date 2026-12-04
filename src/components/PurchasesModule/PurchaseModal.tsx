import React, { useState } from 'react';
import { X, ShoppingCart, Check, AlertCircle, Calendar, RefreshCw } from 'lucide-react';
import { PaymentStatus, PurchaseBatch } from '../../types/production';
import { TankStockDetail } from '../../types/stock';
import { Language } from '../../lib/i18n';
import { getLocalTodayIsoDate } from '../../lib/dateUtils';

export type PurchaseCreateInput = Omit<
  PurchaseBatch,
  'id' | 'doc_number' | 'created_at' | 'updated_at'
> & {
  initial_paid_amount_tnd?: number;
  payment_reference?: string;
};

interface PurchaseModalProps {
  tanks: TankStockDetail[];
  currentOperator: string;
  lang: Language;
  onClose: () => void;
  onSubmit: (purchase: PurchaseCreateInput) => Promise<void>;
}

export const PurchaseModal: React.FC<PurchaseModalProps> = ({
  tanks,
  currentOperator,
  lang,
  onClose,
  onSubmit,
}) => {
  const todayStr = getLocalTodayIsoDate();

  const [purchaseDate, setPurchaseDate] = useState<string>(todayStr);
  const [supplierName, setSupplierName] = useState('');
  const [supplierPhone, setSupplierPhone] = useState('');
  const [itemType, setItemType] = useState<'OLIVES' | 'HUILE_VRAC'>('OLIVES');
  const [quantity, setQuantity] = useState<number | ''>('');
  const [unitPrice, setUnitPrice] = useState<number | ''>('');
  const [paymentMode, setPaymentMode] = useState<'ESPECES' | 'CHEQUE' | 'VIREMENT' | 'A_TERME'>(
    'ESPECES'
  );
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('PAYE');
  const [initialPaidAmount, setInitialPaidAmount] = useState<number | ''>('');
  const [paymentReference, setPaymentReference] = useState('');
  const [destinationTankId, setDestinationTankId] = useState('');
  const [notes, setNotes] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const numQty = typeof quantity === 'number' ? quantity : 0;
  const numPrice = typeof unitPrice === 'number' ? unitPrice : 0;
  const totalPriceTnd = Math.round(numQty * numPrice * 1000) / 1000;

  const activeTanks = tanks.filter((t) => t.tank.is_active && !t.tank.is_deleted);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!supplierName.trim()) {
      setErrorMsg(
        lang === 'ar'
          ? 'يرجى إدخال اسم المزود أو الفلاح.'
          : 'Veuillez saisir le nom du fournisseur / agriculteur.'
      );
      return;
    }
    if (numQty <= 0) {
      setErrorMsg(
        lang === 'ar' ? 'يرجى إدخال كمية صالحة (> 0).' : 'Veuillez saisir une quantité valide (> 0).'
      );
      return;
    }
    if (numPrice <= 0) {
      setErrorMsg(
        lang === 'ar'
          ? 'يرجى إدخال سعر وحدة صالح (> 0).'
          : 'Veuillez saisir un prix unitaire valide (> 0).'
      );
      return;
    }

    const numPartialPaid =
      paymentStatus === 'PARTIEL'
        ? typeof initialPaidAmount === 'number'
          ? initialPaidAmount
          : 0
        : paymentStatus === 'PAYE'
        ? totalPriceTnd
        : 0;

    if (paymentStatus === 'PARTIEL') {
      if (numPartialPaid <= 0 || numPartialPaid >= totalPriceTnd) {
        setErrorMsg(
          lang === 'ar'
            ? 'للدفع الجزئي، يجب أن يكون المبلغ المدفوع أكبر من الصفر وأقل من المبلغ الإجمالي.'
            : 'Pour un règlement partiel, l’avance payée doit être > 0 et < total.'
        );
        return;
      }
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        date: purchaseDate || todayStr,
        supplier_name: supplierName.trim(),
        supplier_phone: supplierPhone.trim() || null,
        item_type: itemType,
        quantity: numQty,
        unit_price_tnd: numPrice,
        total_price_tnd: totalPriceTnd,
        payment_mode: paymentMode,
        payment_status: paymentStatus,
        initial_paid_amount_tnd: numPartialPaid,
        payment_reference: paymentReference.trim() || undefined,
        operator: currentOperator,
        destination_tank_id:
          itemType === 'HUILE_VRAC' && destinationTankId ? destinationTankId : undefined,
        notes: notes.trim() || null,
      });
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          (lang === 'ar'
            ? 'حدث خطأ أثناء تسجيل عملية الشراء.'
            : "Erreur lors de l'enregistrement de l'achat.")
      );
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="erp-glass-surface rounded-3xl max-w-xl w-full overflow-hidden my-auto">
        {/* Header */}
        <div className="bg-[#1c1730]/95 px-6 py-4 border-b border-violet-300/12 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/30 text-amber-300 flex items-center justify-center font-bold">
              <ShoppingCart className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-base tracking-tight text-white">
                {lang === 'ar'
                  ? 'تسجيل شراء جديد (زيتون / زيت)'
                  : 'Nouvel Achat Huilerie (BON-ACH)'}
              </h3>
              <p className="text-xs text-amber-300 font-medium">
                {lang === 'ar'
                  ? 'شراء لحساب المعصرة من الفلاحة والمزودين'
                  : 'Achat direct pour compte propre de l’huilerie'}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-violet-300/70 hover:text-white flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMsg && (
            <div className="p-3 bg-rose-500/15 border border-rose-400/30 rounded-xl text-xs text-rose-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Date d'achat */}
          <div className="p-3 bg-[#151126]/80 rounded-xl border border-violet-300/12">
            <label className="block text-xs font-bold text-violet-200/80 mb-1 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-violet-300/70" />
              <span>{lang === 'ar' ? 'تاريخ الشراء *' : "Date d'Achat *"}</span>
            </label>
            <input
              type="date"
              required
              value={purchaseDate}
              onChange={(e) => setPurchaseDate(e.target.value)}
              className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-mono font-bold text-white"
            />
          </div>

          {/* Supplier Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-violet-200/80 mb-1">
                {lang === 'ar' ? 'اسم المزود / الفلاح *' : 'Fournisseur / Agriculteur *'}
              </label>
              <input
                type="text"
                required
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                placeholder={lang === 'ar' ? 'مثال: الهادي جماعي' : 'Ex: Hedi Jemai'}
                className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-semibold text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-violet-200/80 mb-1">
                {lang === 'ar' ? 'الهاتف' : 'Téléphone'}
              </label>
              <input
                type="tel"
                value={supplierPhone}
                onChange={(e) => setSupplierPhone(e.target.value)}
                placeholder="+216 ..."
                className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-semibold text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30"
              />
            </div>
          </div>

          {/* Type of Item */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className={itemType === 'OLIVES' ? 'sm:col-span-2' : ''}>
              <label className="block text-xs font-bold text-violet-200/80 mb-1">
                {lang === 'ar' ? 'نوع المشتريات *' : 'Type de Produit Acheté *'}
              </label>
              <select
                value={itemType}
                onChange={(e) => setItemType(e.target.value as 'OLIVES' | 'HUILE_VRAC')}
                className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-semibold text-white focus:outline-none focus:ring-2 focus:ring-violet-500/30"
              >
                <option value="OLIVES">
                  {lang === 'ar' ? 'زيتون (بالكيلوغرام)' : 'Olives en Vrac (KG)'}
                </option>
                <option value="HUILE_VRAC">
                  {lang === 'ar' ? 'زيت زيتون سائب (باللتر)' : 'Huile d’Olive en Vrac (Litres)'}
                </option>
              </select>
            </div>

            {itemType === 'HUILE_VRAC' && (
              <div>
                <label className="block text-xs font-bold text-violet-200/80 mb-1">
                  {lang === 'ar' ? 'خزان التخزين (اختياري)' : 'Cuve de dépôt (optionnel)'}
                </label>
                <select
                  value={destinationTankId}
                  onChange={(e) => setDestinationTankId(e.target.value)}
                  className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-semibold text-white focus:outline-none focus:ring-2 focus:ring-violet-500/30"
                >
                  <option value="">
                    {lang === 'ar' ? 'اختر خزاناً متاحاً...' : 'Sélectionner une cuve disponible...'}
                  </option>
                  {activeTanks.map((t) => (
                    <option key={t.tank.id} value={t.tank.id}>
                      {t.tank.name} ({t.tank.code}) - {lang === 'ar' ? 'الشاغر:' : 'Libre:'} {t.remaining_capacity}{' '}
                      {lang === 'ar' ? 'ل' : 'L'}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Quantity & Unit Price */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-amber-500/10 p-3.5 rounded-2xl border border-amber-400/25">
            <div>
              <label className="block text-xs font-bold text-amber-200 mb-1">
                {lang === 'ar'
                  ? `الكمية (${itemType === 'OLIVES' ? 'كلغ' : 'لتر'}) *`
                  : `Quantité (${itemType === 'OLIVES' ? 'KG' : 'Litres'}) *`}
              </label>
              <input
                type="number"
                step="any"
                min="0.1"
                required
                value={quantity}
                onChange={(e) =>
                  setQuantity(e.target.value === '' ? '' : parseFloat(e.target.value))
                }
                placeholder={itemType === 'OLIVES' ? 'Ex: 1500' : 'Ex: 300'}
                className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-bold font-mono text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-amber-200 mb-1">
                {lang === 'ar' ? 'سعر الوحدة (دينار) *' : 'Prix Unitaire (TND) *'}
              </label>
              <input
                type="number"
                step="0.001"
                min="0.001"
                required
                value={unitPrice}
                onChange={(e) =>
                  setUnitPrice(e.target.value === '' ? '' : parseFloat(e.target.value))
                }
                placeholder={itemType === 'OLIVES' ? 'Ex: 2.200' : 'Ex: 14.500'}
                className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-bold font-mono text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30"
              />
            </div>

            {/* Total Display */}
            <div className="sm:col-span-2 pt-2 border-t border-amber-400/20 flex items-center justify-between">
              <span className="text-xs font-bold text-amber-200">
                {lang === 'ar' ? 'المبلغ الإجمالي المستحق :' : 'Montant Total d’Achat :'}
              </span>
              <span className="text-base font-black text-amber-200 font-mono">
                {totalPriceTnd.toFixed(3)} TND
              </span>
            </div>
          </div>

          {/* Payment & Settlement */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-violet-200/80 mb-1">
                {lang === 'ar' ? 'طريقة الدفع' : 'Mode de Paiement'}
              </label>
              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value as any)}
                className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-semibold text-white focus:outline-none focus:ring-2 focus:ring-violet-500/30"
              >
                <option value="ESPECES">{lang === 'ar' ? 'نقداً' : 'Espèces (نقدا)'}</option>
                <option value="CHEQUE">{lang === 'ar' ? 'صك بنكي (شيك)' : 'Chèque (شيك)'}</option>
                <option value="VIREMENT">{lang === 'ar' ? 'تحويل بنكي' : 'Virement bancaire'}</option>
                <option value="A_TERME">{lang === 'ar' ? 'مؤجل / بالدين' : 'À terme / Crédit (مؤجل)'}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-violet-200/80 mb-1">
                {lang === 'ar' ? 'حالة الخلاص' : 'Statut du Règlement'}
              </label>
              <select
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-semibold text-white focus:outline-none focus:ring-2 focus:ring-violet-500/30"
              >
                <option value="PAYE">{lang === 'ar' ? 'خالص فوراً' : 'Payé immédiatement (خالص)'}</option>
                <option value="PARTIEL">{lang === 'ar' ? 'خلاص جزئي / تسبقة' : 'Paiement Partiel / Avance'}</option>
                <option value="IMPAYE">{lang === 'ar' ? 'غير خالص / مؤجل' : 'Impayé / En attente (غير خالص)'}</option>
              </select>
            </div>
          </div>

          {paymentStatus === 'PARTIEL' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-emerald-500/10 rounded-xl border border-emerald-400/25">
              <div>
                <label className="block text-xs font-bold text-emerald-200 mb-1">
                  {lang === 'ar' ? 'المبلغ المدفوع الآن (د.ت) *' : 'Montant Payé Maintenant (TND) *'}
                </label>
                <input
                  type="number"
                  step="0.001"
                  min="0.001"
                  max={totalPriceTnd > 0 ? totalPriceTnd : undefined}
                  required
                  value={initialPaidAmount}
                  onChange={(e) =>
                    setInitialPaidAmount(e.target.value === '' ? '' : parseFloat(e.target.value))
                  }
                  placeholder="0.000"
                  className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-mono font-bold text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-emerald-200 mb-1">
                  {lang === 'ar' ? 'مرجع الدفع (اختياري)' : 'Référence Paiement (optionnel)'}
                </label>
                <input
                  type="text"
                  value={paymentReference}
                  onChange={(e) => setPaymentReference(e.target.value)}
                  placeholder={lang === 'ar' ? 'رقم الصك أو التحويل...' : 'N° Chèque / Virement...'}
                  className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs text-white placeholder-violet-300/40"
                />
              </div>
            </div>
          )}

          {/* Notes */}
          <div>
            <label className="block text-xs font-bold text-violet-200/80 mb-1">
              {lang === 'ar' ? 'ملاحظات' : 'Observations & Références'}
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={lang === 'ar' ? 'مثال: شراء صابة...' : 'Ex: Achat récolte...'}
              className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30"
            />
          </div>

          {/* Operator Signature Tag */}
          <div className="text-[11px] text-violet-300/65 flex items-center justify-between pt-2 border-t border-violet-300/12">
            <span>
              {lang === 'ar' ? 'المشغّل المسؤول:' : 'Opérateur responsable :'}{' '}
              <strong className="text-white">{currentOperator}</strong>
            </span>
            <span>{lang === 'ar' ? 'إصدار فوري للوصل الرسمي' : 'Émission instantanée du bon officiel'}</span>
          </div>

          {/* Buttons */}
          <div className="flex items-center justify-end gap-3 pt-3">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 bg-white/[0.05] hover:bg-white/[0.1] border border-violet-300/18 rounded-full text-xs font-bold text-violet-100 transition cursor-pointer"
            >
              {lang === 'ar' ? 'إلغاء' : 'Annuler'}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="erp-pill-cta px-5 py-2.5 disabled:opacity-50 text-white rounded-full text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>{lang === 'ar' ? 'جاري التسجيل...' : 'Enregistrement...'}</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>
                    {lang === 'ar' ? 'تأكيد الشراء وإصدار الوصل' : "Valider l'Achat & Émettre le Bon"}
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
