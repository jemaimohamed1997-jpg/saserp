import React, { useState, useEffect, useRef } from 'react';
import { X, Cog, AlertTriangle, CheckCircle2, RefreshCw, AlertCircle } from 'lucide-react';
import {
  AssignMalaxeurResult,
  MalaxeurAssignment,
  OliveReception,
} from '../../types/production';
import { Language } from '../../lib/i18n';
import {
  findActiveMalaxeurConflict,
  getMalaxeurConflictMessage,
  validateMalaxeurNumber,
} from '../../lib/triturationWorkflow';

interface MalaxageModalProps {
  reception: OliveReception;
  activeAssignments: MalaxeurAssignment[];
  lang: Language;
  onClose: () => void;
  onAssignMalaxeur: (params: {
    receptionId: string;
    malaxeurNumber: number;
    releaseExisting: boolean;
    notes?: string;
  }) => Promise<AssignMalaxeurResult>;
  onAssignedSuccess?: () => void;
}

export const MalaxageModal: React.FC<MalaxageModalProps> = ({
  reception,
  activeAssignments,
  lang,
  onClose,
  onAssignMalaxeur,
  onAssignedSuccess,
}) => {
  const isAr = lang === 'ar';
  const [malaxeurInput, setMalaxeurInput] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [conflictPrompt, setConflictPrompt] = useState<{
    malaxeurNumber: number;
    existingClientName: string;
    existingTicket: string;
  } | null>(null);
  const submitLockRef = useRef<boolean>(false);

  useEffect(() => {
    setMalaxeurInput('');
    setNotes('');
    setErrorMsg(null);
    setConflictPrompt(null);
    submitLockRef.current = false;
  }, [reception.id]);

  const occupiedSorted = [...(activeAssignments || [])]
    .filter((a) => a.status === 'ACTIVE')
    .sort((a, b) => a.malaxeur_number - b.malaxeur_number);

  const executeAssignment = async (malaxeurNumber: number, releaseExisting: boolean) => {
    if (submitLockRef.current) return;
    submitLockRef.current = true;
    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      const result = await onAssignMalaxeur({
        receptionId: reception.id,
        malaxeurNumber,
        releaseExisting,
        notes: notes.trim() || undefined,
      });

      if (result.conflict) {
        setConflictPrompt({
          malaxeurNumber,
          existingClientName:
            result.existing_party_name ||
            result.existing_assignment?.party_name ||
            'Client',
          existingTicket:
            result.existing_reception_ticket ||
            result.existing_assignment?.reception_ticket ||
            '',
        });
        return;
      }

      onAssignedSuccess?.();
      onClose();
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          (isAr
            ? 'تعذّر تعيين المعلف، يرجى التحقق من الرقم والمحاولة مجدداً.'
            : "Erreur lors de l'affectation du malaxeur.")
      );
      setConflictPrompt(null);
    } finally {
      setIsSubmitting(false);
      submitLockRef.current = false;
    }
  };

  const handleConfirmSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current) return;
    setErrorMsg(null);

    const parsedNum = validateMalaxeurNumber(malaxeurInput);
    if (parsedNum === null) {
      setErrorMsg(
        isAr
          ? 'يرجى إدخال رقم معلف صحيح (عدد صحيح 1، 2، 3، 4، 5...).'
          : 'Veuillez saisir un numéro de malaxeur valide (entier >= 1, ex: 1, 2, 3, 4, 5...).'
      );
      return;
    }

    const localConflict = findActiveMalaxeurConflict(
      activeAssignments,
      parsedNum,
      reception.id
    );
    if (localConflict) {
      setConflictPrompt({
        malaxeurNumber: parsedNum,
        existingClientName: localConflict.party_name,
        existingTicket: localConflict.reception_ticket,
      });
      return;
    }

    await executeAssignment(parsedNum, false);
  };

  const handleDeclineConflict = () => {
    setConflictPrompt(null);
    setErrorMsg(
      isAr
        ? 'المعلف لا يزال مستعملاً. يرجى اختيار رقم معلف آخر متاح أو الانتظار حتى تخرج العجينة.'
        : 'Le malaxeur reste occupé par le client précédent. Veuillez choisir un autre malaxeur disponible ou patienter.'
    );
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="erp-glass-surface rounded-3xl max-w-lg w-full overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 bg-[#1c1730]/95 text-white border-b border-violet-300/12 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/30 text-amber-300 flex items-center justify-center">
              <Cog className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-extrabold text-base">
                {isAr ? 'توجيه العجينة إلى المعلف (Malaxage)' : 'Malaxage — Affectation Malaxeur'}
              </h2>
              <p className="text-[11px] text-violet-300/75 font-mono">
                {reception.ticket_number} · {Number(reception.net_weight_kg).toLocaleString()}{' '}
                {isAr ? 'كغ' : 'KG'}
              </p>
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
        <div className="p-6 space-y-4">
          {/* Client + Reception Card */}
          <div className="grid grid-cols-2 gap-3 p-3.5 rounded-2xl bg-[#141022]/80 border border-violet-300/15 text-xs">
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-violet-300/65 font-bold">
                {isAr ? 'العميل / الفلاح' : 'Client / Producteur'}
              </span>
              <span className="font-extrabold text-white text-sm block mt-0.5">
                {reception.party_name}
              </span>
            </div>
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-violet-300/65 font-bold">
                {isAr ? 'رقم الوصل / البون' : 'N° Réception / Bon'}
              </span>
              <span className="font-mono font-bold text-amber-200 text-sm block mt-0.5">
                {reception.ticket_number}
              </span>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 bg-rose-500/15 border border-rose-400/30 rounded-xl text-xs text-rose-100 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Conflict Confirmation View */}
          {conflictPrompt ? (
            <div className="p-4 rounded-2xl bg-amber-500/15 border border-amber-400/35 space-y-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                <div className="space-y-1.5">
                  <div className="text-xs font-extrabold text-amber-200 uppercase tracking-wider">
                    {isAr
                      ? `المعلف رقم ${conflictPrompt.malaxeurNumber} مشغول حالياً`
                      : `Malaxeur N° ${conflictPrompt.malaxeurNumber} actuellement occupé`}
                  </div>
                  <p className="text-sm font-bold text-white leading-relaxed">
                    {getMalaxeurConflictMessage(conflictPrompt.existingClientName, lang)}
                  </p>
                  {conflictPrompt.existingTicket && (
                    <p className="text-[11px] font-mono text-amber-200/80">
                      {isAr ? 'وصل العميل الحالي:' : 'Bon actuel :'} {conflictPrompt.existingTicket}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-amber-400/20">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleDeclineConflict}
                  className="px-4 py-2 rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-violet-300/25 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
                >
                  {isAr ? 'لا (المعلف لا يزال مستعملاً)' : 'Non (Encore occupé)'}
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => executeAssignment(conflictPrompt.malaxeurNumber, true)}
                  className="px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  <span>{isAr ? 'نعم (خرجت العجينة)' : 'Oui (La pâte est sortie)'}</span>
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleConfirmSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-violet-100 mb-1.5">
                  {isAr ? 'رقم المعلف (Malaxeur N°) *' : 'Numéro du Malaxeur *'}
                </label>
                <input
                  type="number"
                  min={1}
                  step={1}
                  required
                  autoFocus
                  value={malaxeurInput}
                  onChange={(e) => {
                    setMalaxeurInput(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder={isAr ? 'مثال: 1، 2، 3، 4، 5...' : 'Ex: 1, 2, 3, 4, 5...'}
                  className="w-full p-3 bg-[#120f1e]/90 border border-amber-400/35 rounded-xl text-base font-mono font-black text-amber-200 focus:outline-none focus:ring-2 focus:ring-violet-500/40"
                />
                <p className="text-[11px] text-violet-300/65 mt-1">
                  {isAr
                    ? 'أدخل أي رقم معلف صالح بدءاً من 1 دون حد أقصى.'
                    : 'Saisissez n’importe quel numéro de malaxeur valide (1, 2, 3, 4, 5...).'}
                </p>
              </div>

              {occupiedSorted.length > 0 && (
                <div className="p-3 rounded-xl bg-white/[0.04] border border-violet-300/12 space-y-1.5">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-violet-300/70">
                    {isAr ? 'المعالف المستعملة حالياً:' : 'Malaxeurs actuellement occupés :'}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {occupiedSorted.map((a) => (
                      <span
                        key={a.id}
                        className="text-[11px] px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/25 text-amber-200 font-semibold"
                      >
                        N° {a.malaxeur_number} · {a.party_name}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-violet-200/80 mb-1">
                  {isAr ? 'ملاحظات (اختياري)' : 'Observations (optionnel)'}
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={isAr ? 'مثال: بداية العجن...' : 'Ex: Début du malaxage...'}
                  className="w-full p-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs text-white placeholder-violet-300/40"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-violet-300/12">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={onClose}
                  className="px-4 py-2 border border-violet-300/20 hover:bg-white/[0.08] text-violet-100 rounded-full text-xs font-semibold cursor-pointer"
                >
                  {isAr ? 'إلغاء' : 'Annuler'}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2.5 erp-pill-cta text-white rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>{isAr ? 'تأكيد المعجن' : 'Confirmer Malaxage'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
