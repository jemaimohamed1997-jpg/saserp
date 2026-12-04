import React, { useState, useEffect } from 'react';
import { 
  ArrowLeftRight, 
  AlertTriangle, 
  CheckCircle2, 
  X, 
  User, 
  ShieldAlert
} from 'lucide-react';
import { CuveDetails, Client, UserSession, AppSettings, Movement, ClientBalance } from '../types';
import { Language } from '../lib/i18n';

interface MovementTransferModalProps {
  isOpen: boolean;
  onClose: () => void;
  cuvesDetails: CuveDetails[];
  clients: Client[];
  clientBalances: ClientBalance[];
  initialCuveSourceId?: string;
  currentUser: UserSession;
  onSubmit: (params: {
    clientId: string;
    cuveSourceId: string;
    cuveDestId: string;
    quantite: number;
    utilisateur: string;
    motif?: string;
  }) => Promise<{ sortie: Movement; entree: Movement }> | { sortie: Movement; entree: Movement };
  onOpenReceipt: (movement: Movement) => void;
  settings: AppSettings;
  lang?: Language;
}

export const MovementTransferModal: React.FC<MovementTransferModalProps> = ({
  isOpen,
  onClose,
  cuvesDetails,
  clients,
  clientBalances,
  initialCuveSourceId,
  currentUser,
  onSubmit,
  onOpenReceipt,
  settings,
  lang = 'fr'
}) => {
  const isAr = lang === 'ar';
  const defaultMotifFr = 'Transvasement pour décantation / filtration';
  const defaultMotifAr = 'تحويل للترسيب / التصفية';
  const activeCuves = cuvesDetails.filter(c => c.active);

  const [selectedClientId, setSelectedClientId] = useState<string>(clients[0]?.id || '');
  const [selectedCuveSourceId, setSelectedCuveSourceId] = useState<string>(initialCuveSourceId || (activeCuves[0]?.id || ''));
  const [selectedCuveDestId, setSelectedCuveDestId] = useState<string>('');
  const [quantite, setQuantite] = useState<string>('500');
  const [motif, setMotif] = useState<string>(isAr ? defaultMotifAr : defaultMotifFr);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');

  const currentClientBalance = clientBalances.find(cb => cb.client.id === selectedClientId);

  // Cuves où ce client a du stock
  const cuvesWithClientStock = currentClientBalance?.parCuve || [];

  useEffect(() => {
    if (!isOpen) return;
    setErrorMessage('');
    setSelectedClientId(prev => {
      if (prev && clients.some(c => c.id === prev)) return prev;
      return clients[0]?.id || '';
    });
  }, [isOpen, clients]);

  useEffect(() => {
    setMotif(prev => {
      if (isAr && prev === defaultMotifFr) return defaultMotifAr;
      if (!isAr && prev === defaultMotifAr) return defaultMotifFr;
      return prev;
    });
  }, [isAr]);

  useEffect(() => {
    if (!isOpen) return;
    if (initialCuveSourceId && activeCuves.some(c => c.id === initialCuveSourceId)) {
      setSelectedCuveSourceId(initialCuveSourceId);
    } else if (cuvesWithClientStock.length > 0) {
      setSelectedCuveSourceId(prev =>
        prev && cuvesWithClientStock.some(p => p.cuve.id === prev)
          ? prev
          : cuvesWithClientStock[0].cuve.id
      );
    } else {
      setSelectedCuveSourceId(prev =>
        prev && activeCuves.some(c => c.id === prev) ? prev : activeCuves[0]?.id || ''
      );
    }
  }, [isOpen, initialCuveSourceId, selectedClientId, cuvesWithClientStock, activeCuves]);

  // Choisir une cuve de destination par défaut différente de la source
  useEffect(() => {
    if (!isOpen) return;
    const defaultDest = activeCuves.find(c => c.id !== selectedCuveSourceId);
    if (defaultDest) {
      setSelectedCuveDestId(prev =>
        prev && prev !== selectedCuveSourceId && activeCuves.some(c => c.id === prev)
          ? prev
          : defaultDest.id
      );
    } else {
      setSelectedCuveDestId('');
    }
  }, [isOpen, selectedCuveSourceId, activeCuves]);

  if (!isOpen) return null;

  const currentSourceItem = cuvesWithClientStock.find(item => item.cuve.id === selectedCuveSourceId);
  const soldeClientSource = currentSourceItem ? currentSourceItem.quantite : 0;
  
  const destCuve = activeCuves.find(c => c.id === selectedCuveDestId);
  const capDestLibre = destCuve ? destCuve.capaciteRestante : 0;

  const numQty = parseFloat(quantite) || 0;
  const isOverSource = numQty > soldeClientSource;
  const isOverDest = numQty > capDestLibre;
  const isSameCuve = selectedCuveSourceId === selectedCuveDestId;
  const locale = isAr ? 'ar-TN' : 'fr-FR';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMessage('');

    if (!selectedClientId) {
      setErrorMessage(isAr ? 'يرجى اختيار الحريف أولاً.' : 'Client / Déposant introuvable.');
      return;
    }

    if (!selectedCuveSourceId || !selectedCuveDestId) {
      setErrorMessage(
        isAr
          ? 'يرجى تحديد الصهريج المصدر والصهريج الوجهة.'
          : "L'identifiant de la cuve source et destination est obligatoire."
      );
      return;
    }

    if (isSameCuve) {
      setErrorMessage(
        isAr
          ? 'يجب أن يكون الصهريج المصدر والصهريج الوجهة مختلفين.'
          : 'La cuve source et la cuve destination doivent être différentes.'
      );
      return;
    }

    if (numQty <= 0) {
      setErrorMessage(
        isAr
          ? 'يجب أن تكون الكمية المحوّلة أكبر من الصفر.'
          : 'La quantité à transférer doit être strictement positive.'
      );
      return;
    }

    if (isOverSource) {
      setErrorMessage(
        isAr
          ? `رصيد الصهريج المصدر غير كافٍ: لا يملك الحريف سوى ${soldeClientSource.toLocaleString('ar-TN')} ل في الصهريج المصدر. تم رفض تحويل ${numQty.toLocaleString('ar-TN')} ل!`
          : `Solde source insuffisant : Le client ne dispose que de ${soldeClientSource.toLocaleString('fr-FR')} L dans la cuve source. Transfert de ${numQty.toLocaleString('fr-FR')} L refusé !`
      );
      return;
    }

    if (isOverDest) {
      setErrorMessage(
        isAr
          ? `سعة الصهريج الوجهة غير كافية: لا يستوعب سوى ${capDestLibre.toLocaleString('ar-TN')} ل إضافية. تم رفض تحويل ${numQty.toLocaleString('ar-TN')} ل!`
          : `Capacité destination insuffisante : La cuve destination ne peut accueillir que ${capDestLibre.toLocaleString('fr-FR')} L. Transfert de ${numQty.toLocaleString('fr-FR')} L refusé !`
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await onSubmit({
        clientId: selectedClientId,
        cuveSourceId: selectedCuveSourceId,
        cuveDestId: selectedCuveDestId,
        quantite: numQty,
        utilisateur: currentUser.nomAffiche,
        motif
      });

      onClose();
      onOpenReceipt(res.sortie);
    } catch (err: any) {
      setErrorMessage(err.message || (isAr ? 'حدث خطأ أثناء التحويل' : 'Erreur de transfert'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="erp-glass-surface rounded-3xl max-w-lg w-full p-4 sm:p-6 animate-in fade-in zoom-in-95 duration-150 max-h-[92vh] overflow-y-auto">
        
        {/* Header */}
        <div className="flex justify-between items-start pb-3 border-b border-violet-300/12">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-400/25 text-sky-300 flex items-center justify-center">
              <ArrowLeftRight className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-white">
                {isAr ? 'تحويل زيت بين الصهاريج' : "Transfert d'Huile Inter-Cuves"}
              </h3>
              <p className="text-xs text-violet-300/65">
                {isAr ? 'نقل متتبّع من صهريج إلى آخر لنفس الحريف' : "Déplacement traçable d'une pile à une autre pour un même client"}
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

        {errorMessage && (
          <div className={`mt-3 p-3 bg-rose-500/15 border-rose-400 text-xs text-rose-200 flex items-start gap-2 ${isAr ? 'border-r-4 rounded-l-xl' : 'border-l-4 rounded-r-xl'}`}>
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          
          {/* Sélection Client */}
          <div>
            <label className="block text-xs font-bold text-violet-200/80 mb-1">
              {isAr ? 'الحريف / المودع المالك للكمية *' : 'Client / Déposant Propriétaire *'}
            </label>
            <select
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-sm text-white focus:ring-2 focus:ring-sky-400/40 focus:border-sky-400 focus:outline-none"
            >
              {clients.map(c => {
                const bal = clientBalances.find(b => b.client.id === c.id);
                const tot = bal ? bal.totalStock : 0;
                return (
                  <option key={c.id} value={c.id}>
                    {c.codeClient} - {c.nomComplet} ({isAr ? `المخزون الإجمالي: ${tot.toLocaleString(locale)} ل` : `Stock total: ${tot.toLocaleString(locale)} L`})
                  </option>
                );
              })}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Cuve Source */}
            <div>
              <label className="block text-xs font-bold text-violet-200/80 mb-1">
                {isAr ? 'الصهريج الأصلي (المصدر) *' : 'Cuve Origine (Source) *'}
              </label>
              <select
                value={selectedCuveSourceId}
                onChange={(e) => setSelectedCuveSourceId(e.target.value)}
                className="w-full px-2.5 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs text-white focus:ring-2 focus:ring-sky-400/40 focus:border-sky-400 focus:outline-none"
              >
                {activeCuves.map(cu => {
                  const solde = currentClientBalance?.parCuve.find(p => p.cuve.id === cu.id)?.quantite || 0;
                  return (
                    <option key={cu.id} value={cu.id}>
                      {cu.numero} ({isAr ? `الرصيد: ${solde.toLocaleString(locale)} ل` : `Solde: ${solde.toLocaleString(locale)} L`})
                    </option>
                  );
                })}
              </select>
              <div className="text-[11px] text-violet-300/65 mt-1 font-mono">
                {isAr ? 'المتاح:' : 'Disponible :'}{' '}
                <strong className="text-amber-300">{soldeClientSource.toLocaleString(locale)} {isAr ? 'ل' : 'L'}</strong>
              </div>
            </div>

            {/* Cuve Destination */}
            <div>
              <label className="block text-xs font-bold text-violet-200/80 mb-1">
                {isAr ? 'الصهريج الوجهة *' : 'Cuve Destination *'}
              </label>
              <select
                value={selectedCuveDestId}
                onChange={(e) => setSelectedCuveDestId(e.target.value)}
                className="w-full px-2.5 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs text-white focus:ring-2 focus:ring-sky-400/40 focus:border-sky-400 focus:outline-none"
              >
                {activeCuves.map(cu => (
                  <option key={cu.id} value={cu.id} disabled={cu.id === selectedCuveSourceId}>
                    {cu.numero} - {cu.nom} ({cu.capaciteRestante.toLocaleString(locale)} {isAr ? 'ل متاح' : 'L libre'})
                  </option>
                ))}
              </select>
              <div className="text-[11px] text-violet-300/65 mt-1 font-mono">
                {isAr ? 'السعة المتاحة:' : 'Place libre :'}{' '}
                <strong className="text-emerald-300">{capDestLibre.toLocaleString(locale)} {isAr ? 'ل' : 'L'}</strong>
              </div>
            </div>
          </div>

          {/* Quantité */}
          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="block text-xs font-bold text-violet-200/80">
                {isAr ? 'الكمية المحوّلة (باللتر) *' : 'Quantité Transférée (Litres) *'}
              </label>
              {(isOverSource || isOverDest) && (
                <span className="text-xs font-bold text-rose-300 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {isOverSource
                    ? (isAr ? 'رصيد المصدر غير كافٍ' : 'Solde source insuffisant')
                    : (isAr ? 'تجاوز سعة الوجهة' : 'Capacité destination dépassée')}
                </span>
              )}
            </div>
            <div className="relative">
              <input
                type="number"
                step="any"
                min="0.1"
                required
                dir="ltr"
                value={quantite}
                onChange={(e) => setQuantite(e.target.value)}
                className={`w-full px-3 py-3 sm:py-2.5 border rounded-xl text-xl sm:text-lg font-mono font-bold focus:ring-2 focus:outline-none ${
                  isOverSource || isOverDest 
                    ? 'border-rose-400 bg-rose-500/15 text-rose-200 focus:ring-rose-400/40' 
                    : 'bg-[#120f1e]/90 border-violet-300/20 focus:ring-sky-400/40 focus:border-sky-400 text-white'
                }`}
                placeholder="0.0"
              />
              <span className={`absolute ${isAr ? 'left-3' : 'right-3'} top-3.5 sm:top-3 text-xs font-bold text-violet-300/60`}>
                {isAr ? `لتر (${settings.unite})` : `Litres (${settings.unite})`}
              </span>
            </div>

            {/* Quick volume chips */}
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[100, 250, 500, 1000].map(val => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setQuantite(String(val))}
                  className="px-2.5 py-1 text-xs font-mono font-semibold rounded-full bg-white/[0.06] hover:bg-sky-500/20 hover:text-sky-200 text-violet-200 border border-violet-300/15 transition cursor-pointer active:scale-95"
                >
                  {val} {isAr ? 'ل' : 'L'}
                </button>
              ))}
              {soldeClientSource > 0 && (
                <button
                  type="button"
                  onClick={() => setQuantite(String(Math.min(soldeClientSource, capDestLibre)))}
                  className="px-2.5 py-1 text-xs font-mono font-semibold rounded-full bg-sky-500/15 text-sky-200 border border-sky-400/30 hover:bg-sky-500/25 transition cursor-pointer active:scale-95"
                >
                  {isAr
                    ? `الحد الأقصى المتاح (${Math.min(soldeClientSource, capDestLibre)} ل)`
                    : `Max possible (${Math.min(soldeClientSource, capDestLibre)} L)`}
                </button>
              )}
            </div>
          </div>

          {/* Motif */}
          <div>
            <label className="block text-xs font-bold text-violet-200/80 mb-1">
              {isAr ? 'سبب التحويل' : 'Motif du Transfert'}
            </label>
            <input
              type="text"
              value={motif}
              onChange={(e) => setMotif(e.target.value)}
              placeholder={
                isAr
                  ? 'مثال: تصفية وترسيب، تجميع دفعات، صيانة صهريج...'
                  : 'ex: Décantation, regroupement de lots, maintenance de cuve...'
              }
              className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs text-white placeholder-violet-300/40 focus:ring-2 focus:ring-sky-400/40 focus:border-sky-400 focus:outline-none"
            />
          </div>

          {/* Opérateur */}
          <div className="bg-[#151126]/80 px-3 py-2 rounded-xl text-xs text-violet-200/80 flex items-center justify-between border border-violet-300/12">
            <span className="flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-violet-300/60" />
              {isAr ? 'المشغّل المسؤول:' : 'Opérateur responsable :'}
            </span>
            <span className="font-bold text-white">{currentUser.nomAffiche}</span>
          </div>

          {/* Boutons */}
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
              disabled={isSubmitting || isOverSource || isOverDest || numQty <= 0 || isSameCuve}
              className={`px-5 py-2.5 rounded-full text-xs font-bold shadow-md transition flex items-center gap-1.5 ${
                isSubmitting || isOverSource || isOverDest || numQty <= 0 || isSameCuve
                  ? 'bg-white/10 text-violet-300/40 cursor-not-allowed'
                  : 'bg-sky-500/25 hover:bg-sky-500/35 border border-sky-400/30 text-sky-100 active:scale-95 cursor-pointer'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {isSubmitting
                  ? (isAr ? 'جاري التحويل...' : 'Transfert en cours...')
                  : (isAr ? 'تنفيذ التحويل بين الصهاريج' : 'Exécuter le Transfert Inter-Cuves')}
              </span>
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};
