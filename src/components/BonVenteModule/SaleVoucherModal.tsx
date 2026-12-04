import React, { useMemo, useState } from 'react';
import { X, Plus, Trash2, CheckCircle, AlertTriangle, Receipt } from 'lucide-react';
import { SalesVoucherCreateInput, SalesVoucherItem } from '../../types/production';
import { Language } from '../../lib/i18n';

interface SaleVoucherModalProps {
  operator: string;
  lang?: Language;
  onSave: (input: SalesVoucherCreateInput) => Promise<void>;
  onClose: () => void;
}

const getLocalTodayIsoDate = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const createEmptyLine = (): { id: string; designation: string; quantity: string; unit_price_tnd: string } => ({
  id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  designation: '',
  quantity: '1',
  unit_price_tnd: '',
});

export const SaleVoucherModal: React.FC<SaleVoucherModalProps> = ({
  operator,
  lang = 'fr',
  onSave,
  onClose,
}) => {
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [voucherDate, setVoucherDate] = useState<string>(getLocalTodayIsoDate());
  const [clientIdNumber, setClientIdNumber] = useState('');
  const [taxId, setTaxId] = useState('');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState([createEmptyLine()]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const computedLines = useMemo(() => {
    return lines.map((line) => {
      const qty = Number.parseFloat(line.quantity);
      const unitPrice = Number.parseFloat(line.unit_price_tnd);
      const validQty = Number.isFinite(qty) && qty > 0 ? qty : 0;
      const validUnitPrice = Number.isFinite(unitPrice) && unitPrice >= 0 ? unitPrice : 0;
      const lineTotal = Math.round(validQty * validUnitPrice * 1000) / 1000;
      return {
        ...line,
        qty: validQty,
        unitPrice: validUnitPrice,
        lineTotal,
      };
    });
  }, [lines]);

  const grandTotal = useMemo(() => {
    const sum = computedLines.reduce((acc, item) => acc + item.lineTotal, 0);
    return Math.round(sum * 1000) / 1000;
  }, [computedLines]);

  const handleAddLine = () => {
    setLines((prev) => [...prev, createEmptyLine()]);
  };

  const handleRemoveLine = (id: string) => {
    setLines((prev) => (prev.length > 1 ? prev.filter((l) => l.id !== id) : prev));
  };

  const handleUpdateLine = (
    id: string,
    field: 'designation' | 'quantity' | 'unit_price_tnd',
    value: string
  ) => {
    setLines((prev) =>
      prev.map((line) => (line.id === id ? { ...line, [field]: value } : line))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!clientName.trim()) {
      setErrorMsg(lang === 'ar' ? 'يرجى إدخال اسم الحريف.' : 'Veuillez saisir le nom du client.');
      return;
    }

    if (!voucherDate) {
      setErrorMsg(lang === 'ar' ? 'يرجى اختيار تاريخ صالح للوصل.' : 'Veuillez sélectionner une date valide pour le bon.');
      return;
    }

    const validItems: SalesVoucherItem[] = [];
    for (let i = 0; i < computedLines.length; i += 1) {
      const l = computedLines[i];
      if (!l.designation.trim()) {
        setErrorMsg(
          lang === 'ar'
            ? `يرجى إدخال البيان أو اسم المادة للسطر رقم ${i + 1}.`
            : `Veuillez saisir la désignation de la ligne ${i + 1}.`
        );
        return;
      }
      if (!Number.isFinite(Number.parseFloat(l.quantity)) || l.qty <= 0) {
        setErrorMsg(
          lang === 'ar'
            ? `يرجى إدخال كمية صالحة (> 0) للسطر رقم ${i + 1}.`
            : `Veuillez saisir une quantité valide (> 0) pour la ligne ${i + 1}.`
        );
        return;
      }
      if (
        l.unit_price_tnd.trim() === '' ||
        !Number.isFinite(Number.parseFloat(l.unit_price_tnd)) ||
        l.unitPrice < 0
      ) {
        setErrorMsg(
          lang === 'ar'
            ? `يرجى إدخال سعر وحدة صالح للسطر رقم ${i + 1}.`
            : `Veuillez saisir un prix unitaire valide pour la ligne ${i + 1}.`
        );
        return;
      }
      validItems.push({
        designation: l.designation.trim(),
        quantity: l.qty,
        unit_price_tnd: l.unitPrice,
        total_price_tnd: l.lineTotal,
      });
    }

    setIsSubmitting(true);
    try {
      await onSave({
        client_name: clientName.trim(),
        client_phone: clientPhone.trim() || undefined,
        client_id_number: clientIdNumber.trim() || undefined,
        tax_id: taxId.trim() || undefined,
        date: voucherDate,
        items: validItems,
        total_price_tnd: grandTotal,
        payment_status: 'IMPAYE',
        notes: notes.trim() || undefined,
        operator,
      });
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          (lang === 'ar' ? 'حدث خطأ أثناء إنشاء وصل البيع.' : 'Erreur lors de la création du bon de vente.')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="erp-glass-surface rounded-3xl w-full max-w-3xl overflow-hidden my-4">
        <div className="bg-[#1c1730]/95 text-white px-6 py-5 border-b border-violet-300/12 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-violet-500/20 border border-violet-400/30 flex items-center justify-center text-violet-300">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-black tracking-tight text-white">
                {lang === 'ar' ? 'وصل بيع جديد' : 'Nouveau Bon de Vente'}
              </h3>
              <p className="text-xs text-violet-300/70">
                {lang === 'ar'
                  ? 'فوترة حرة مستقلة عن المخزون — يتم تحصيلها عبر الصندوق'
                  : 'Facturation libre indépendante du stock — règlement géré via la Caisse'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-violet-300/70 hover:text-white hover:bg-white/[0.08] rounded-xl transition-colors cursor-pointer"
            aria-label={lang === 'ar' ? 'إغلاق' : 'Fermer'}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {errorMsg && (
            <div className="p-3 bg-rose-500/15 border border-rose-400/30 rounded-xl flex items-center gap-2 text-rose-200 text-sm font-medium">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-300" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Client & Date Info */}
          <div className="bg-[#151126]/80 p-4 rounded-2xl border border-violet-300/12 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-black uppercase tracking-wider text-violet-200/80">
                {lang === 'ar' ? 'معلومات الحريف والتاريخ' : 'Informations Client & Date'}
              </h4>
              <span className="text-[11px] font-bold text-violet-300/60">
                {lang === 'ar'
                  ? '* اسم الحريف والتاريخ فقط إجباريان'
                  : '* Seul le nom du client et la date sont obligatoires'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-1">
                <label className="block text-xs font-bold uppercase text-violet-200/75 mb-1">
                  {lang === 'ar' ? 'اسم الحريف *' : 'Nom du client *'}
                </label>
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder={lang === 'ar' ? 'مثال: شركة زيتون تونس' : 'Ex: Société Olives Tunis'}
                  className="w-full px-3.5 py-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-sm font-semibold text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-violet-200/75 mb-1">
                  {lang === 'ar' ? 'رقم الهاتف' : 'Numéro de téléphone'}
                </label>
                <input
                  type="tel"
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                  placeholder={lang === 'ar' ? 'مثال: 55 123 456' : 'Ex: 55 123 456'}
                  className="w-full px-3.5 py-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-sm font-semibold text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-violet-200/75 mb-1">
                  {lang === 'ar' ? 'تاريخ الوصل *' : 'Date du bon *'}
                </label>
                <input
                  type="date"
                  required
                  value={voucherDate}
                  onChange={(e) => setVoucherDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-sm font-semibold text-white focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                />
              </div>
            </div>

            {/* Optional Administrative & Fiscal Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-violet-300/12">
              <div>
                <label className="block text-xs font-bold uppercase text-violet-300/65 mb-1">
                  {lang === 'ar' ? 'رقم بطاقة التعريف (اختياري)' : 'Numéro ID (Optionnel)'}
                </label>
                <input
                  type="text"
                  value={clientIdNumber}
                  onChange={(e) => setClientIdNumber(e.target.value)}
                  placeholder={lang === 'ar' ? 'ب.ت.و / جواز سفر (اختياري)' : 'CIN / N° Passeport / ID (facultatif)'}
                  className="w-full px-3.5 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-sm text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-violet-300/65 mb-1">
                  {lang === 'ar' ? 'المعرّف الجبائي (اختياري)' : 'Matricule fiscal (Optionnel)'}
                </label>
                <input
                  type="text"
                  value={taxId}
                  onChange={(e) => setTaxId(e.target.value)}
                  placeholder={lang === 'ar' ? 'مثال: 1234567/A/M/000 (اختياري)' : 'Ex: 1234567/A/M/000 (facultatif)'}
                  className="w-full px-3.5 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-sm text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                />
              </div>
            </div>
          </div>

          {/* Line Items */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-black uppercase tracking-wider text-violet-200/80">
                {lang === 'ar' ? 'تفاصيل البيع (المواد / الخدمات)' : 'Détails de la vente (Articles / Produits)'}
              </h4>
              <button
                type="button"
                onClick={handleAddLine}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-violet-500/15 hover:bg-violet-500/25 text-violet-200 border border-violet-400/25 rounded-full text-xs font-bold transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'إضافة سطر' : 'Ajouter une ligne'}</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {computedLines.map((line, index) => (
                <div
                  key={line.id}
                  className="p-3.5 bg-[#151126]/80 border border-violet-300/12 rounded-2xl grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end"
                >
                  <div className="md:col-span-5">
                    <label className="block text-[11px] font-bold uppercase text-violet-300/70 mb-1">
                      {lang === 'ar' ? `البيان #${index + 1} *` : `Désignation #${index + 1} *`}
                    </label>
                    <input
                      type="text"
                      required
                      value={line.designation}
                      onChange={(e) => handleUpdateLine(line.id, 'designation', e.target.value)}
                      placeholder={
                        lang === 'ar'
                          ? 'مثال: وعاء زيت زيتون بكر 5 لتر / خدمة...'
                          : 'Ex: Bidon Huile Vierge 5L / Prestation...'
                      }
                      className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-sm font-semibold text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-bold uppercase text-violet-300/70 mb-1">
                      {lang === 'ar' ? 'الكمية *' : 'Quantité *'}
                    </label>
                    <input
                      type="number"
                      step="0.001"
                      min="0.001"
                      required
                      value={line.quantity}
                      onChange={(e) => handleUpdateLine(line.id, 'quantity', e.target.value)}
                      className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-sm font-bold text-white font-mono focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-bold uppercase text-violet-300/70 mb-1">
                      {lang === 'ar' ? 'سعر الوحدة (د.ت) *' : 'Prix Unit. (TND) *'}
                    </label>
                    <input
                      type="number"
                      step="0.001"
                      min="0"
                      required
                      value={line.unit_price_tnd}
                      onChange={(e) => handleUpdateLine(line.id, 'unit_price_tnd', e.target.value)}
                      placeholder="0.000"
                      className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-sm font-bold text-white font-mono placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-bold uppercase text-violet-300/70 mb-1">
                      {lang === 'ar' ? 'المبلغ الجملي' : 'Prix Total'}
                    </label>
                    <div className={`w-full px-3 py-2 bg-emerald-500/15 border border-emerald-400/25 rounded-xl text-sm font-black text-emerald-300 font-mono ${lang === 'ar' ? 'text-left' : 'text-right'} tabular-nums`}>
                      {line.lineTotal.toFixed(3)}
                    </div>
                  </div>
                  <div className="md:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleRemoveLine(line.id)}
                      disabled={lines.length === 1}
                      title={lang === 'ar' ? 'حذف هذا السطر' : 'Supprimer cette ligne'}
                      className="p-2 text-violet-300/50 hover:text-rose-300 hover:bg-rose-500/15 rounded-xl disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Notes + Total */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center pt-1">
            <div>
              <label className="block text-xs font-bold uppercase text-violet-300/70 mb-1">
                {lang === 'ar' ? 'ملاحظات (اختياري)' : 'Observations (Optionnel)'}
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={lang === 'ar' ? 'ملاحظة أو توضيح على الوصل...' : 'Remarque ou précision sur le bon...'}
                className="w-full px-3.5 py-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-sm text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
              />
            </div>

            <div className="p-4 rounded-2xl bg-[#1c1730] border border-violet-400/25 text-white flex items-center justify-between">
              <div>
                <div className="text-[11px] uppercase font-bold text-violet-300/75 tracking-wider">
                  {lang === 'ar' ? 'المبلغ الجملي للوصل' : 'Montant Total du Bon'}
                </div>
                <div className="text-[11px] text-amber-300 font-semibold mt-0.5">
                  {lang === 'ar'
                    ? 'الحالة الأولية: غير خالص (بدون أثر على المخزون)'
                    : 'Statut initial : Non payé (sans impact stock)'}
                </div>
              </div>
              <div className={lang === 'ar' ? 'text-left' : 'text-right'}>
                <span className="text-2xl font-black text-emerald-300 font-mono tabular-nums">
                  {grandTotal.toFixed(3)}
                </span>
                <span className={`text-xs font-bold text-violet-200/80 ${lang === 'ar' ? 'mr-1' : 'ml-1'}`}>
                  {lang === 'ar' ? 'د.ت' : 'TND'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-violet-300/12">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 bg-white/[0.05] hover:bg-white/[0.1] border border-violet-300/18 text-violet-100 font-bold text-sm rounded-full transition-colors cursor-pointer"
            >
              {lang === 'ar' ? 'إلغاء' : 'Annuler'}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="erp-pill-cta px-6 py-2.5 text-white font-black text-sm rounded-full transition-all flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle className="w-4 h-4" />
              <span>
                {isSubmitting
                  ? lang === 'ar'
                    ? 'جاري التسجيل...'
                    : 'Enregistrement...'
                  : lang === 'ar'
                  ? 'حفظ وصل البيع'
                  : 'Enregistrer le Bon de Vente'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
