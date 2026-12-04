import React, { useState, useEffect } from 'react';
import { 
  ArrowDownLeft, 
  AlertTriangle, 
  CheckCircle2, 
  X, 
  Calendar, 
  User, 
  FileText,
  ShieldAlert
} from 'lucide-react';
import { CuveDetails, Client, UserSession, AppSettings, Movement } from '../types';
import confetti from 'canvas-confetti';
import { Language } from '../lib/i18n';

interface MovementEntryModalProps {
  isOpen: boolean;
  onClose: () => void;
  cuvesDetails: CuveDetails[];
  clients: Client[];
  initialCuveId?: string;
  initialClientId?: string;
  currentUser: UserSession;
  onSubmit: (params: {
    clientId: string;
    cuveId: string;
    quantite: number;
    utilisateur: string;
    dateMouvement?: string;
    observations?: string;
  }) => Promise<Movement> | Movement;
  onOpenReceipt: (movement: Movement) => void;
  settings: AppSettings;
  lang?: Language;
}

export const MovementEntryModal: React.FC<MovementEntryModalProps> = ({
  isOpen,
  onClose,
  cuvesDetails,
  clients,
  initialCuveId,
  initialClientId,
  currentUser,
  onSubmit,
  onOpenReceipt,
  settings,
  lang = 'fr'
}) => {
  const isAr = lang === 'ar';
  const activeCuves = cuvesDetails.filter(c => c.active);
  
  const [selectedClientId, setSelectedClientId] = useState<string>(initialClientId || (clients[0]?.id || ''));
  const [selectedCuveId, setSelectedCuveId] = useState<string>(initialCuveId || (activeCuves[0]?.id || ''));
  const [quantite, setQuantite] = useState<string>('1000');
  const [observations, setObservations] = useState<string>(
    lang === 'ar'
      ? 'زيت زيتون بكر ممتاز - عصرة أولى على البارد'
      : 'Huile d’olive vierge extra - Première pression à froid'
  );
  const [dateMouvement, setDateMouvement] = useState<string>(new Date().toISOString().slice(0, 16));
  const [isCustomDate, setIsCustomDate] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');

  useEffect(() => {
    if (!isOpen) return;
    if (initialCuveId && activeCuves.some(c => c.id === initialCuveId)) {
      setSelectedCuveId(initialCuveId);
    } else {
      setSelectedCuveId(prev => {
        if (prev && activeCuves.some(c => c.id === prev)) return prev;
        const firstAvailable = activeCuves.find(c => c.capaciteRestante > 0) || activeCuves[0];
        return firstAvailable?.id || '';
      });
    }
  }, [isOpen, initialCuveId, activeCuves]);

  useEffect(() => {
    if (!isOpen) return;
    if (initialClientId && clients.some(c => c.id === initialClientId)) {
      setSelectedClientId(initialClientId);
    } else {
      setSelectedClientId(prev => {
        if (prev && clients.some(c => c.id === prev)) return prev;
        return clients[0]?.id || '';
      });
    }
  }, [isOpen, initialClientId, clients]);

  useEffect(() => {
    if (isOpen) {
      setErrorMessage('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const currentCuve = activeCuves.find(c => c.id === selectedCuveId);
  const currentClient = clients.find(c => c.id === selectedClientId);

  const numQty = parseFloat(quantite) || 0;
  const capaciteRestante = currentCuve ? currentCuve.capaciteRestante : 0;
  const isOverCapacity = currentCuve ? numQty > capaciteRestante : false;
  const isCuvePleine = capaciteRestante <= 0.001;
  const hasMissingLists = clients.length === 0 || activeCuves.length === 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return; // Protection double clic
    setErrorMessage('');

    if (!selectedClientId || !currentClient) {
      setErrorMessage(
        isAr
          ? 'يرجى اختيار أو إنشاء حريف / مودِع أولاً.'
          : 'Client / Déposant introuvable. Veuillez sélectionner ou créer un client.'
      );
      return;
    }

    if (!selectedCuveId || !currentCuve) {
      setErrorMessage(
        isAr
          ? 'يرجى اختيار صهريج / خزان نشط لاستقبال الزيت.'
          : "L'identifiant de la cuve réceptrice est obligatoire."
      );
      return;
    }

    if (numQty <= 0) {
      setErrorMessage(isAr ? 'يجب أن تكون الكمية أكبر من 0 لتر.' : "La quantité doit être strictement supérieure à 0 Litre.");
      return;
    }

    if (isOverCapacity) {
      setErrorMessage(
        isAr
          ? `السعة غير كافية: الخزان '${currentCuve?.nom}' يتسع فقط لـ ${capaciteRestante.toLocaleString('ar-TN')} لتر. تم رفض إدخال ${numQty.toLocaleString('ar-TN')} لتر!`
          : `Capacité insuffisante : La cuve '${currentCuve?.nom}' ne peut accueillir que ${capaciteRestante.toLocaleString('fr-FR')} L. Entrée de ${numQty.toLocaleString('fr-FR')} L refusée !`
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const createdMovement = await onSubmit({
        clientId: selectedClientId,
        cuveId: selectedCuveId,
        quantite: numQty,
        utilisateur: currentUser.nomAffiche,
        dateMouvement: isCustomDate ? new Date(dateMouvement).toISOString() : new Date().toISOString(),
        observations
      });

      // Confetti feedback
      try {
        confetti({
          particleCount: 40,
          spread: 60,
          origin: { y: 0.7 }
        });
      } catch {
        // ignore
      }

      onClose();
      onOpenReceipt(createdMovement);
    } catch (err: any) {
      setErrorMessage(err.message || (isAr ? 'خطأ أثناء الحفظ' : "Erreur lors de l'enregistrement"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="erp-glass-surface rounded-3xl max-w-lg w-full p-4 sm:p-6 animate-in fade-in zoom-in-95 duration-150 max-h-[92vh] overflow-y-auto">
        
        {/* Header */}
        <div className="flex justify-between items-start pb-3 border-b border-violet-300/12">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-400/25 text-emerald-300 flex items-center justify-center">
              <ArrowDownLeft className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-white">
                {isAr ? 'إيداع زيت جديد (استلام)' : "Nouvelle Entrée d'Huile (Réception)"}
              </h3>
              <p className="text-xs text-violet-300/65">
                {isAr
                  ? 'إصدار تلقائي للوصل الرسمي مع مراقبة سعة الخزانات'
                  : 'Génération automatique du bon officiel et contrôle des capacités'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-violet-300/70 hover:text-white p-1.5 rounded-xl hover:bg-white/[0.08] cursor-pointer transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Message d'erreur */}
        {errorMessage && (
          <div className={`mt-3 p-3 bg-rose-500/15 ${isAr ? 'border-r-4 rounded-l-xl' : 'border-l-4 rounded-r-xl'} border-rose-400 text-xs text-rose-200 flex items-start gap-2`}>
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          
          {/* Sélection du Client */}
          <div>
            <label className="block text-xs font-bold text-violet-200/80 mb-1">
              {isAr ? 'الحريف / المودِع (صاحب الزيت) *' : "Client / Déposant (Propriétaire de l'huile) *"}
            </label>
            <select
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              disabled={clients.length === 0}
              className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-sm text-white focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400 focus:outline-none disabled:opacity-50"
            >
              {clients.length === 0 ? (
                <option value="">
                  {isAr ? 'لا يوجد أي حريف متاح — أضف حريفاً أولاً' : 'Aucun client disponible — créez un client'}
                </option>
              ) : (
                clients.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.codeClient} - {c.nomComplet} {c.telephone ? `(${c.telephone})` : ''}
                  </option>
                ))
              )}
            </select>
          </div>

          {/* Sélection de la Cuve / Pile */}
          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="block text-xs font-bold text-violet-200/80">
                {isAr ? 'الخزان / الصهريج المستقبل *' : 'Pile / Cuve Réceptrice *'}
              </label>
              {currentCuve && (
                <span className={`text-[11px] font-bold font-mono ${
                  isCuvePleine ? 'text-rose-300' : 'text-emerald-300'
                }`} dir="ltr">
                  {isAr ? 'المتاح:' : 'Place libre :'} {capaciteRestante.toLocaleString(isAr ? 'ar-TN' : 'fr-FR')} L / {currentCuve.capaciteMax.toLocaleString(isAr ? 'ar-TN' : 'fr-FR')} L
                </span>
              )}
            </div>

            <select
              value={selectedCuveId}
              onChange={(e) => setSelectedCuveId(e.target.value)}
              disabled={activeCuves.length === 0}
              className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-sm text-white focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400 focus:outline-none disabled:opacity-50"
            >
              {activeCuves.length === 0 ? (
                <option value="">
                  {isAr ? 'لا يوجد أي صهريج نشط متاح' : 'Aucune cuve active disponible'}
                </option>
              ) : (
                activeCuves.map(cu => {
                  const libre = cu.capaciteRestante;
                  return (
                    <option key={cu.id} value={cu.id} disabled={libre <= 0}>
                      {cu.numero} - {cu.nom} ({libre.toLocaleString(isAr ? 'ar-TN' : 'fr-FR')} L {isAr ? 'متاح' : 'disponible'} {libre <= 0 ? (isAr ? '- ممتلئ' : '- CUVE PLEINE') : ''})
                    </option>
                  );
                })
              )}
            </select>
          </div>

          {/* Quantité en Litres */}
          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="block text-xs font-bold text-violet-200/80">
                {isAr ? 'كمية الزيت المستلمة (لتر) *' : "Quantité d'Huile Réceptionnée (Litres) *"}
              </label>
              {isOverCapacity && (
                <span className="text-xs font-bold text-rose-300 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {isAr ? `تجاوز بـ ${(numQty - capaciteRestante).toFixed(1)} لتر!` : `Dépassement de ${(numQty - capaciteRestante).toFixed(1)} L !`}
                </span>
              )}
            </div>
            <div className="relative">
              <input
                type="number"
                step="any"
                min="0.1"
                required
                value={quantite}
                onChange={(e) => setQuantite(e.target.value)}
                className={`w-full px-3 py-3 sm:py-2.5 border rounded-xl text-xl sm:text-lg font-mono font-bold focus:ring-2 focus:outline-none ${
                  isOverCapacity 
                    ? 'border-rose-400 bg-rose-500/15 text-rose-200 focus:ring-rose-400/40' 
                    : 'bg-[#120f1e]/90 border-violet-300/20 focus:ring-violet-500/30 focus:border-violet-400 text-white'
                }`}
                placeholder="0.0"
              />
              <span className={`absolute ${isAr ? 'left-3' : 'right-3'} top-3.5 sm:top-3 text-xs font-bold text-violet-300/60`}>
                {isAr ? 'لتر' : 'Litres'} ({settings.unite})
              </span>
            </div>

            {/* Quick volume chips for mobile touch convenience */}
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[100, 250, 500, 1000, 2000].map(val => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setQuantite(String(val))}
                  className="px-2.5 py-1 text-xs font-mono font-semibold rounded-full bg-white/[0.06] hover:bg-emerald-500/20 hover:text-emerald-200 text-violet-200 border border-violet-300/15 transition cursor-pointer active:scale-95"
                >
                  +{val} L
                </button>
              ))}
              {currentCuve && capaciteRestante > 0 && (
                <button
                  type="button"
                  onClick={() => setQuantite(String(Math.floor(capaciteRestante * 10) / 10))}
                  className="px-2.5 py-1 text-xs font-mono font-semibold rounded-full bg-emerald-500/15 text-emerald-200 border border-emerald-400/30 hover:bg-emerald-500/25 transition cursor-pointer active:scale-95"
                >
                  {isAr ? `الحد الأقصى (${Math.floor(capaciteRestante)} L)` : `Max (${Math.floor(capaciteRestante)} L)`}
                </button>
              )}
            </div>
          </div>

          {/* Observations */}
          <div>
            <label className="block text-xs font-bold text-violet-200/80 mb-1">
              {isAr ? 'الملاحظات / الجودة / صنف الزيتون' : "Observations / Qualité / Type d'olive"}
            </label>
            <input
              type="text"
              value={observations}
              onChange={(e) => setObservations(e.target.value)}
              placeholder={isAr ? 'مثال: عصرة أولى على البارد، حموضة 0.3%، زيتون شملالي' : 'ex: Première pression à froid, acidité 0.3%, olives Chemlali'}
              className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs text-white placeholder-violet-300/40 focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400 focus:outline-none"
            />
          </div>

          {/* Option Date Manuelle (Admin Uniquement avec Audit) */}
          <div className="pt-2 border-t border-violet-300/12">
            <div className="flex items-center justify-between">
              <span className="text-xs text-violet-200/80 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-violet-300/60" />
                {isAr ? 'تاريخ وتوقيت العملية' : 'Date et heure du mouvement'}
              </span>
              {currentUser.role === 'admin' ? (
                <button
                  type="button"
                  onClick={() => setIsCustomDate(!isCustomDate)}
                  className="text-[11px] font-semibold text-emerald-300 hover:text-emerald-200 cursor-pointer"
                >
                  {isCustomDate
                    ? (isAr ? 'استخدام الوقت الحالي' : "Utiliser l'heure actuelle")
                    : (isAr ? 'تعديل يدوي (موثّق)' : "Modifier manuellement (Audité)")}
                </button>
              ) : (
                <span className="text-[11px] text-violet-300/50 font-mono">
                  {isAr ? 'تسجيل تلقائي' : 'Enregistrement automatique'}
                </span>
              )}
            </div>

            {isCustomDate && currentUser.role === 'admin' && (
              <div className="mt-2 bg-amber-500/15 p-2.5 rounded-xl border border-amber-400/25">
                <input
                  type="datetime-local"
                  value={dateMouvement}
                  onChange={(e) => setDateMouvement(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-lg text-xs text-white focus:outline-none"
                />
                <p className="text-[10px] text-amber-200 mt-1">
                  {isAr
                    ? '⚠️ سيتم تسجيل أي تعديل على التاريخ في سجل المراجعة الأمني.'
                    : "⚠️ La modification de la date sera enregistrée dans le journal d'audit de sécurité."}
                </p>
              </div>
            )}
          </div>

          {/* Opérateur responsable */}
          <div className="bg-[#151126]/80 px-3 py-2 rounded-xl text-xs text-violet-200/80 flex items-center justify-between border border-violet-300/12">
            <span className="flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-violet-300/60" />
              {isAr ? 'المشغّل المسؤول:' : 'Opérateur responsable :'}
            </span>
            <span className="font-bold text-white">{currentUser.nomAffiche}</span>
          </div>

          {/* Boutons d'action */}
          <div className="pt-2 flex justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-white/[0.06] hover:bg-white/[0.12] border border-violet-300/18 rounded-full text-xs font-semibold text-violet-100 cursor-pointer transition"
            >
              {isAr ? 'إلغاء' : 'Annuler'}
            </button>
            <button
              type="submit"
              disabled={
                isSubmitting ||
                isOverCapacity ||
                numQty <= 0 ||
                hasMissingLists ||
                !selectedClientId ||
                !selectedCuveId
              }
              className={`px-5 py-2.5 rounded-full text-xs font-bold text-white shadow-md transition flex items-center gap-1.5 ${
                isSubmitting ||
                isOverCapacity ||
                numQty <= 0 ||
                hasMissingLists ||
                !selectedClientId ||
                !selectedCuveId
                  ? 'bg-white/10 text-violet-300/40 cursor-not-allowed'
                  : 'bg-emerald-600/90 hover:bg-emerald-500 active:scale-95 cursor-pointer'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {isSubmitting
                  ? (isAr ? 'جاري الحفظ...' : 'Enregistrement...')
                  : (isAr ? 'تأكيد الإيداع وإصدار وصل A4' : "Valider l'Entrée & Générer Bon A4")}
              </span>
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};
