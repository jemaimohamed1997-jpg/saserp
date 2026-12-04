import React, { useState } from 'react';
import {
  X,
  CheckCircle,
  Scale,
  Calendar,
  DollarSign,
  Truck,
  User,
  UserPlus,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { Party } from '../../types/stock';
import { translations, Language } from '../../lib/i18n';
import { getLocalTodayIsoDate } from '../../lib/dateUtils';

export interface OliveReceptionCreateInput {
  date: string;
  party_id: string;
  new_party?: { name: string; phone?: string };
  vehicle_plate?: string;
  driver_name?: string;
  gross_weight_kg: number;
  tare_weight_kg: number;
  net_weight_kg: number;
  milling_fee_per_kg: number;
  total_milling_fee_tnd: number;
  notes?: string | null;
  status: 'RECU' | 'EN_FILE';
}

interface OliveReceptionModalProps {
  parties: Party[];
  defaultMillingFeePerKg?: number;
  lang: Language;
  onClose: () => void;
  onCreateParty?: (input: { name: string; phone?: string }) => Promise<Party>;
  onSubmit: (input: OliveReceptionCreateInput) => Promise<void>;
}

export const OliveReceptionModal: React.FC<OliveReceptionModalProps> = ({
  parties,
  defaultMillingFeePerKg = 0.2,
  lang,
  onClose,
  onCreateParty,
  onSubmit,
}) => {
  const t = translations[lang];
  const activeParties = parties.filter((p) => p.is_active !== false && !p.is_deleted);
  const todayStr = getLocalTodayIsoDate();

  const [dateReception, setDateReception] = useState<string>(todayStr);
  const [selectedPartyId, setSelectedPartyId] = useState<string>(activeParties[0]?.id || '');
  const [showAddProducerForm, setShowAddProducerForm] = useState<boolean>(false);
  const [newPartyName, setNewPartyName] = useState<string>('');
  const [newPartyPhone, setNewPartyPhone] = useState<string>('');
  const [isCreatingParty, setIsCreatingParty] = useState<boolean>(false);
  const [vehiclePlate, setVehiclePlate] = useState<string>('');
  const [driverName, setDriverName] = useState<string>('');

  const [grossWeight, setGrossWeight] = useState<number>(1200);
  const [tareWeight, setTareWeight] = useState<number>(300);
  const [millingFeePerKg, setMillingFeePerKg] = useState<number>(defaultMillingFeePerKg || 0.2);

  const [notes, setNotes] = useState<string>('');
  const [sendDirectlyToQueue, setSendDirectlyToQueue] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const netWeight = Math.max(0, Number(grossWeight) - Number(tareWeight));
  const totalMillingFeeTnd = Math.round(netWeight * Number(millingFeePerKg) * 1000) / 1000;

  const isAr = lang === 'ar';

  const handleCreateProducerNow = async () => {
    setErrorMsg(null);
    const trimmedName = newPartyName.trim();
    if (!trimmedName) {
      setErrorMsg(isAr ? 'يرجى إدخال الاسم الكامل للفلاح الجديد.' : 'Veuillez saisir le nom complet du nouveau producteur.');
      return;
    }
    if (!onCreateParty) {
      setErrorMsg(isAr ? 'إضافة الفلاح غير متاحة حالياً.' : "Action d'ajout producteur indisponible.");
      return;
    }
    setIsCreatingParty(true);
    try {
      const created = await onCreateParty({
        name: trimmedName,
        phone: newPartyPhone.trim() || undefined,
      });
      setSelectedPartyId(created.id);
      setNewPartyName('');
      setNewPartyPhone('');
      setShowAddProducerForm(false);
    } catch (err: any) {
      setErrorMsg(err?.message || (isAr ? 'حدث خطأ أثناء إضافة الفلاح.' : "Erreur lors de l'ajout du producteur."));
    } finally {
      setIsCreatingParty(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!selectedPartyId) {
      setErrorMsg(isAr ? 'يرجى اختيار الفلاح أو إضافة فلاح جديد.' : 'Veuillez sélectionner un producteur ou en ajouter un nouveau.');
      return;
    }
    if (netWeight <= 0) {
      setErrorMsg(
        isAr
          ? 'يجب أن يكون الوزن الصافي أكبر من الصفر (الوزن الجملي > وزن الفارغ).'
          : 'Le poids net doit être strictement supérieur à zéro (Poids Brut > Tare).'
      );
      return;
    }
    if (millingFeePerKg <= 0) {
      setErrorMsg(isAr ? 'يجب أن يكون معلوم العصر للكغ أكبر من الصفر.' : 'Le prix de trituration par kg doit être supérieur à zéro.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        date: dateReception || todayStr,
        party_id: selectedPartyId,
        vehicle_plate: vehiclePlate.trim() || undefined,
        driver_name: driverName.trim() || undefined,
        gross_weight_kg: Number(grossWeight),
        tare_weight_kg: Number(tareWeight),
        net_weight_kg: Number(netWeight),
        milling_fee_per_kg: Number(millingFeePerKg),
        total_milling_fee_tnd: totalMillingFeeTnd,
        notes: notes.trim() || null,
        status: sendDirectlyToQueue ? 'EN_FILE' : 'RECU',
      });
    } catch (err: any) {
      setErrorMsg(err?.message || (isAr ? 'خطأ أثناء الحفظ في قاعدة البيانات.' : 'Erreur lors de l’enregistrement dans Supabase.'));
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="erp-glass-surface rounded-3xl max-w-xl w-full overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-[#1c1730]/95 text-white border-b border-violet-300/12 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-violet-500/20 border border-violet-400/30 text-violet-300 flex items-center justify-center font-bold">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-extrabold text-base">
                {isAr ? 'وصل وزن واستلام الزيتون (BON-OLV)' : 'Nouveau Bon de Réception Olives'}
              </h2>
              <span className="text-[11px] text-violet-300/70">
                {isAr
                  ? 'الوزن بالميزان الأرضي واحتساب أتعاب العصر'
                  : 'Pesée au pont-bascule & Tarification de la trituration'}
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5">
          {errorMsg && (
            <div className="p-3 bg-rose-500/15 border border-rose-400/30 rounded-xl text-xs text-rose-100 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Date de réception */}
          <div className="p-3.5 bg-violet-500/10 rounded-2xl border border-violet-400/20">
            <label className="block text-xs font-bold text-violet-200 mb-1 flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-violet-300" />
              <span>{isAr ? 'تاريخ الاستلام *' : 'Date de Réception *'}</span>
            </label>
            <input
              type="date"
              required
              value={dateReception}
              onChange={(e) => setDateReception(e.target.value)}
              className="w-full p-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-mono font-bold text-white focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
            />
          </div>

          {/* Client Selection + External "Ajouter un producteur" Button */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold text-violet-100 flex items-center gap-1.5">
                <User className="w-4 h-4 text-violet-300" />
                <span>{isAr ? 'الفلاح / الحريف *' : 'Producteur / Déposant *'}</span>
              </label>

              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setShowAddProducerForm((prev) => !prev);
                }}
                className="px-3.5 py-1.5 bg-emerald-600/85 hover:bg-emerald-500 text-white border border-emerald-400/25 rounded-full text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{isAr ? 'إضافة فلاح جديد' : 'Ajouter un producteur'}</span>
              </button>
            </div>

            <select
              value={selectedPartyId}
              onChange={(e) => setSelectedPartyId(e.target.value)}
              required
              className="w-full p-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-semibold text-white focus:outline-none focus:border-violet-400"
            >
              {activeParties.length === 0 ? (
                <option value="">{isAr ? '-- لا يوجد فلاحون مسجلون --' : '-- Aucun producteur enregistré --'}</option>
              ) : (
                activeParties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.code}){p.phone ? ` · ${p.phone}` : ''}
                  </option>
                ))
              )}
            </select>

            {showAddProducerForm && (
              <div className="p-3.5 bg-emerald-500/10 rounded-2xl border border-emerald-400/25 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-emerald-200 flex items-center gap-1.5">
                    <UserPlus className="w-3.5 h-3.5 text-emerald-300" />
                    <span>{isAr ? 'فلاح جديد' : 'Nouveau Producteur'}</span>
                  </span>
                  <button
                    type="button"
                    disabled={isCreatingParty}
                    onClick={() => setShowAddProducerForm(false)}
                    className="text-[11px] font-semibold text-violet-300/70 hover:text-white cursor-pointer"
                  >
                    {t.close}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-violet-200/80 mb-1">
                      {isAr ? 'الاسم الكامل للفلاح *' : 'Nom Complet du Producteur *'}
                    </label>
                    <input
                      type="text"
                      value={newPartyName}
                      onChange={(e) => setNewPartyName(e.target.value)}
                      placeholder={isAr ? 'مثال: علي الطرابلسي' : 'Ex: Ali Trabelsi'}
                      className="w-full p-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-medium text-white placeholder-violet-300/40"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-violet-200/80 mb-1">
                      {isAr ? 'رقم الهاتف (اختياري)' : 'Téléphone (optionnel)'}
                    </label>
                    <input
                      type="tel"
                      value={newPartyPhone}
                      onChange={(e) => setNewPartyPhone(e.target.value)}
                      placeholder="Ex: 98 123 456"
                      className="w-full p-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-medium text-white placeholder-violet-300/40"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={isCreatingParty}
                    onClick={() => setShowAddProducerForm(false)}
                    className="px-3 py-1.5 border border-violet-300/20 bg-white/[0.05] hover:bg-white/[0.1] text-violet-100 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="button"
                    disabled={isCreatingParty}
                    onClick={handleCreateProducerNow}
                    className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {isCreatingParty ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CheckCircle className="w-3.5 h-3.5" />
                    )}
                    <span>{isAr ? 'حفظ الفلاح' : 'Enregistrer le producteur'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Transport Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-violet-200/80 mb-1 flex items-center gap-1">
                <Truck className="w-3.5 h-3.5 text-violet-300" />
                <span>{isAr ? 'ترقيم الشاحنة / المقطورة' : 'Matricule Véhicule / Remorque'}</span>
              </label>
              <input
                type="text"
                value={vehiclePlate}
                onChange={(e) => setVehiclePlate(e.target.value)}
                placeholder="Ex: 154 TN 8900"
                className="w-full p-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-mono font-medium text-white placeholder-violet-300/40"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-violet-200/80 mb-1">
                {isAr ? 'السائق / الناقل' : 'Chauffeur / Livreur'}
              </label>
              <input
                type="text"
                value={driverName}
                onChange={(e) => setDriverName(e.target.value)}
                placeholder={isAr ? 'مثال: اسم السائق' : 'Ex: Chauffeur agricole'}
                className="w-full p-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-medium text-white placeholder-violet-300/40"
              />
            </div>
          </div>

          {/* Weighing Section */}
          <div className="p-4 bg-white/[0.04] rounded-2xl border border-violet-300/12 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-violet-100 flex items-center gap-1.5">
                <Scale className="w-4 h-4 text-emerald-300" />
                <span>{isAr ? 'الوزن بالميزان (كيلوغرام)' : 'Pesée à la Bascule (Kilogrammes)'}</span>
              </span>
              <span className="text-[11px] text-violet-300/65 font-mono">
                {isAr ? 'الوحدة: كغ' : 'Unité: KG'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-violet-200/75 mb-1">
                  {t.grossWeight} *
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.5"
                  value={grossWeight}
                  onChange={(e) => setGrossWeight(Number(e.target.value))}
                  required
                  className="w-full p-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-mono font-bold text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-violet-200/75 mb-1">
                  {isAr ? 'وزن الفارغ / الصناديق (كغ) *' : 'Tare Camion / Caisses (KG) *'}
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={tareWeight}
                  onChange={(e) => setTareWeight(Number(e.target.value))}
                  required
                  className="w-full p-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-mono font-bold text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-amber-200 mb-1">
                  {isAr ? 'الوزن الصافي للزيتون' : 'Poids Net des Olives'}
                </label>
                <div className="p-2.5 bg-amber-500/15 border border-amber-400/30 rounded-xl text-sm font-mono tabular-nums font-black text-amber-200 text-center">
                  {netWeight.toLocaleString()} {isAr ? 'كغ' : 'KG'}
                </div>
              </div>
            </div>
          </div>

          {/* Pricing Section */}
          <div className="p-4 bg-emerald-500/10 rounded-2xl border border-emerald-400/25 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-200 flex items-center gap-1.5">
                <DollarSign className="w-4 h-4 text-emerald-300" />
                <span>{isAr ? 'تسعيرة العصر والمبلغ المطلوب' : 'Tarif de Trituration & Total à Payer'}</span>
              </span>
              <span className="text-[11px] font-mono text-emerald-300 font-bold">
                {isAr ? 'العملة: د.ت' : 'Devise: TND'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div>
                <label className="block text-xs font-bold text-violet-100 mb-1">
                  {isAr ? 'سعر العصر (د.ت / كغ) *' : 'Prix de Trituration (TND / KG) *'}
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.001"
                    min="0.001"
                    required
                    value={millingFeePerKg}
                    onChange={(e) => setMillingFeePerKg(Number(e.target.value))}
                    className="w-full p-2.5 bg-[#120f1e]/90 border border-emerald-400/35 rounded-xl text-sm font-mono font-black text-emerald-200"
                  />
                  <span className={`absolute ${isAr ? 'left-3' : 'right-3'} top-1/2 -translate-y-1/2 font-mono text-xs font-bold text-violet-300/60`}>
                    {isAr ? 'د.ت/كغ' : 'TND/kg'}
                  </span>
                </div>
              </div>

              <div className="p-3 bg-[#141022]/90 rounded-xl border border-emerald-400/25 text-center shadow-xs">
                <span className="text-[11px] font-extrabold text-violet-200/80 block uppercase">
                  {isAr ? 'المبلغ الجملي (احتساب تلقائي)' : 'Total à Payer (Calcul Automatique)'}
                </span>
                <span className="font-mono tabular-nums text-xl sm:text-2xl font-black text-emerald-300 block my-0.5">
                  {totalMillingFeeTnd.toFixed(3)} {t.currency}
                </span>
                <span className="text-[10px] text-violet-300/60 font-mono">
                  {netWeight} {isAr ? 'كغ' : 'kg'} × {Number(millingFeePerKg).toFixed(3)} {isAr ? 'د.ت/كغ' : 'TND/kg'}
                </span>
              </div>
            </div>
          </div>

          {/* Observations */}
          <div>
            <label className="block text-xs font-semibold text-violet-200/85 mb-1">
              {isAr ? 'ملاحظات / الصنف أو المنطقة (اختياري)' : 'Remarques / Parcelle (optionnel)'}
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={isAr ? 'مثال: صابة الصباح، شملالي...' : 'Ex: Récolte du matin, verger...'}
              className="w-full p-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs font-medium text-white placeholder-violet-300/40"
            />
          </div>

          {/* Direct Queue Assignment */}
          <div className="p-3.5 bg-white/[0.04] rounded-xl border border-violet-300/12 flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-white block">
                {isAr
                  ? 'إحالة الدفعة مباشرة إلى طابور العصر؟'
                  : "Mettre directement en file d'attente de trituration ?"}
              </span>
              <span className="text-[11px] text-violet-300/65">
                {isAr
                  ? 'يجعل الدفعة جاهزة فوراً في وحدة العصر والطحن'
                  : 'Rend le lot immédiatement disponible dans le module Trituration'}
              </span>
            </div>
            <input
              type="checkbox"
              checked={sendDirectlyToQueue}
              onChange={(e) => setSendDirectlyToQueue(e.target.checked)}
              className="w-4 h-4 accent-violet-500 rounded cursor-pointer"
            />
          </div>

          {/* Buttons */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-violet-300/12">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 border border-violet-300/20 hover:bg-white/[0.08] text-violet-100 rounded-full text-xs font-semibold transition cursor-pointer"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 erp-pill-cta disabled:opacity-50 text-white rounded-full text-xs font-bold flex items-center gap-2 transition active:scale-95 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>{isAr ? 'جاري الحفظ...' : 'Enregistrement...'}</span>
                </>
              ) : (
                <>
                  <CheckCircle className="w-4 h-4" />
                  <span>{isAr ? 'حفظ وإصدار وصل الاستلام' : 'Enregistrer & Émettre le Bon'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
