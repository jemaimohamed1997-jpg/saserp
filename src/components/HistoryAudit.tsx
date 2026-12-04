import React, { useState, useEffect } from 'react';
import {
  History,
  Search,
  Filter,
  Download,
  Printer,
  RotateCcw,
  ShieldAlert,
  CheckCircle,
  XCircle,
  Eye,
  AlertTriangle,
  Clock,
  Share2,
  X,
  Edit3,
  Loader2,
} from 'lucide-react';
import { Movement, Client, Cuve, AuditLog, UserSession, AppSettings } from '../types';
import { exporterHistoriqueMouvementsExcel } from '../services/excelExport';
import { fetchModificationHistory } from '../lib/supabase';
import { ReceiptModificationHistory } from '../types/production';
import { Language, formatMovementTypeLabel } from '../lib/i18n';
import { getLocalTodayIsoDate } from '../lib/dateUtils';

export interface ModifyStockReceptionPayload {
  operationId: string;
  tankId: string;
  partyId: string;
  quantity: number;
  operationDate: string;
  notes?: string;
  reason: string;
}

interface HistoryAuditProps {
  mouvements: Movement[];
  clients: Client[];
  cuves: Cuve[];
  auditLogs: AuditLog[];
  currentUser: UserSession;
  canEditEntree?: boolean;
  canDeleteMouvement?: boolean;
  onAnnulerMouvement: (mouvementId: string, motif: string, utilisateur: string) => Promise<any> | void;
  onModifierEntree?: (payload: ModifyStockReceptionPayload) => Promise<void>;
  onPrintBon: (mouv: Movement) => void;
  settings: AppSettings;
  lang?: Language;
}

export const HistoryAudit: React.FC<HistoryAuditProps> = ({
  mouvements,
  clients,
  cuves,
  auditLogs,
  currentUser,
  canEditEntree = false,
  canDeleteMouvement = true,
  onAnnulerMouvement,
  onModifierEntree,
  onPrintBon,
  settings,
  lang = 'fr',
}) => {
  const isAr = lang === 'ar';
  const [activeSubTab, setActiveSubTab] = useState<'mouvements' | 'audit'>('mouvements');

  // Filtres
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<string>('ALL');
  const [filterCuveId, setFilterCuveId] = useState<string>('ALL');
  const [filterClientId, setFilterClientId] = useState<string>('ALL');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [dateDebut, setDateDebut] = useState('');
  const [dateFin, setDateFin] = useState('');

  // Annulation Modal
  const [mouvementToCancel, setMouvementToCancel] = useState<Movement | null>(null);
  const [cancelMotif, setCancelMotif] = useState('');
  const [cancelError, setCancelError] = useState('');
  const [isCancelling, setIsCancelling] = useState(false);

  // Modification BON-REC Modal
  const [mouvementToEdit, setMouvementToEdit] = useState<Movement | null>(null);
  const [editTankId, setEditTankId] = useState('');
  const [editPartyId, setEditPartyId] = useState('');
  const [editQuantity, setEditQuantity] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editReason, setEditReason] = useState('');
  const [editError, setEditError] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editHistory, setEditHistory] = useState<ReceiptModificationHistory[]>([]);
  const [loadingEditHistory, setLoadingEditHistory] = useState(false);

  // Détail Modal
  const [mouvementDetail, setMouvementDetail] = useState<Movement | null>(null);
  const [detailHistory, setDetailHistory] = useState<ReceiptModificationHistory[]>([]);

  useEffect(() => {
    if (!mouvementDetail || mouvementDetail.typeMouvement !== 'ENTREE') {
      setDetailHistory([]);
      return;
    }
    const opId = mouvementDetail.mouvementOrigineId || mouvementDetail.id;
    fetchModificationHistory('BON-REC', opId)
      .then(setDetailHistory)
      .catch(() => setDetailHistory([]));
  }, [mouvementDetail]);

  const openEditEntreeModal = (m: Movement) => {
    setMouvementToEdit(m);
    setEditTankId(m.cuveId);
    setEditPartyId(m.clientId);
    setEditQuantity(String(m.quantite));
    setEditDate(m.dateMouvement ? m.dateMouvement.slice(0, 10) : getLocalTodayIsoDate());
    setEditNotes(m.observations || m.motif || '');
    setEditReason('');
    setEditError('');
    setEditHistory([]);
    setLoadingEditHistory(true);
    const opId = m.mouvementOrigineId || m.id;
    fetchModificationHistory('BON-REC', opId)
      .then(setEditHistory)
      .catch(() => setEditHistory([]))
      .finally(() => setLoadingEditHistory(false));
  };

  const handleSaveEditEntree = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mouvementToEdit || !onModifierEntree) return;
    setEditError('');

    const qty = Number(editQuantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      setEditError(isAr ? 'يجب أن تكون الكمية أكبر من 0.' : 'La quantité doit être strictement supérieure à 0.');
      return;
    }
    if (editReason.trim().length < 4) {
      setEditError(isAr ? 'سبب التعديل إجباري (4 أحرف على الأقل).' : 'Le motif de modification est obligatoire (minimum 4 caractères).');
      return;
    }

    const opId = mouvementToEdit.mouvementOrigineId;
    if (!opId) {
      setEditError(isAr ? 'معرّف العملية الأصلية غير موجود لهذا الوصل.' : "Identifiant d'opération parente introuvable pour ce bon BON-REC.");
      return;
    }

    setIsSavingEdit(true);
    try {
      const isoDate = editDate.includes('T') ? editDate : `${editDate}T12:00:00.000Z`;
      await onModifierEntree({
        operationId: opId,
        tankId: editTankId,
        partyId: editPartyId,
        quantity: qty,
        operationDate: isoDate,
        notes: editNotes.trim() || undefined,
        reason: editReason.trim(),
      });
      setMouvementToEdit(null);
    } catch (err: any) {
      setEditError(err?.message || (isAr ? 'خطأ أثناء تعديل الوصل.' : 'Erreur lors de la modification du bon BON-REC.'));
    } finally {
      setIsSavingEdit(false);
    }
  };

  const normalize = (str: string) => {
    return (str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  };

  const getMovementAcidite = (m: Movement) => {
    if ((m as any).acidite) return `${(m as any).acidite}°`;
    const combined = `${m.observations || ''} ${m.motif || ''}`;
    const match = combined.match(
      /(?:acidit[eé]|acidity|acid|degre|degré)\s*[:=]?\s*([0-9]+[.,]?[0-9]*)\s*°?/i
    );
    if (match) return `${match[1]}°`;
    return '—';
  };

  const cleanSearch = normalize(searchTerm);
  const searchWords = cleanSearch.split(/\s+/).filter(Boolean);

  const filteredMouvements = mouvements.filter((m) => {
    const client = clients.find((c) => c.id === m.clientId);
    const cuve = cuves.find((c) => c.id === m.cuveId);

    if (searchWords.length > 0) {
      const clientNom = client ? normalize(client.nomComplet) : '';
      const clientCode = client ? normalize(client.codeClient) : '';
      const clientTel = client?.telephone ? normalize(client.telephone) : '';
      const cuveNom = cuve ? normalize(cuve.nom) : '';
      const cuveNum = cuve ? normalize(cuve.numero) : '';
      const bon = normalize(m.numeroBon);
      const motif = normalize(m.motif || '');
      const obs = normalize(m.observations || '');
      const user = normalize(m.utilisateur || '');

      const matchesClient = searchWords.every(
        (word) => clientNom.includes(word) || clientCode.includes(word) || clientTel.includes(word)
      );

      const matchesGeneral = searchWords.every(
        (word) =>
          bon.includes(word) ||
          cuveNom.includes(word) ||
          cuveNum.includes(word) ||
          motif.includes(word) ||
          obs.includes(word) ||
          user.includes(word)
      );

      if (!matchesClient && !matchesGeneral) return false;
    }

    if (filterType !== 'ALL' && m.typeMouvement !== filterType) return false;
    if (filterCuveId !== 'ALL' && m.cuveId !== filterCuveId) return false;
    if (filterClientId !== 'ALL' && m.clientId !== filterClientId) return false;
    if (filterStatus === 'VALIDE' && m.estAnnule) return false;
    if (filterStatus === 'ANNULE' && !m.estAnnule) return false;
    if (dateDebut && m.dateMouvement.slice(0, 10) < dateDebut) return false;
    if (dateFin && m.dateMouvement.slice(0, 10) > dateFin) return false;

    return true;
  });

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mouvementToCancel) return;
    setCancelError('');
    setIsCancelling(true);

    try {
      await onAnnulerMouvement(mouvementToCancel.id, cancelMotif, currentUser.nomAffiche);
      setMouvementToCancel(null);
      setCancelMotif('');
    } catch (err: any) {
      setCancelError(err?.message || (isAr ? 'خطأ أثناء الإلغاء' : "Erreur lors de l'annulation"));
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Sélecteur de sous-onglets */}
      <div className="flex border-b border-violet-300/12 gap-4">
        <button
          onClick={() => setActiveSubTab('mouvements')}
          className={`pb-3 text-sm font-bold flex items-center gap-2 border-b-2 transition cursor-pointer ${
            activeSubTab === 'mouvements'
              ? 'border-violet-400 text-white'
              : 'border-transparent text-violet-300/60 hover:text-violet-100'
          }`}
        >
          <History className="w-4 h-4 text-violet-300" />
          <span>{isAr ? `سجل الحركات (${filteredMouvements.length})` : `Registre des Mouvements (${filteredMouvements.length})`}</span>
        </button>

        <button
          onClick={() => setActiveSubTab('audit')}
          className={`pb-3 text-sm font-bold flex items-center gap-2 border-b-2 transition cursor-pointer ${
            activeSubTab === 'audit'
              ? 'border-violet-400 text-white'
              : 'border-transparent text-violet-300/60 hover:text-violet-100'
          }`}
        >
          <Clock className="w-4 h-4 text-violet-300" />
          <span>{isAr ? `سجل المراجعة للنظام (${auditLogs.length})` : `Journal d'Audit Système (${auditLogs.length})`}</span>
        </button>
      </div>

      {activeSubTab === 'mouvements' && (
        <>
          {/* Panneau de filtres avancés */}
          <div className="erp-glass-card p-4 rounded-2xl space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex-1 min-w-[260px] relative">
                <Search className={`w-4 h-4 text-violet-300/50 absolute ${isAr ? 'right-3.5' : 'left-3.5'} top-3 pointer-events-none`} />
                <input
                  type="text"
                  placeholder={isAr ? 'ابحث باسم الحريف أو رقم الوصل أو الخزان أو السبب...' : 'Rechercher par client (nom complet ou partiel), bon, cuve, motif...'}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-10 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-sm text-white placeholder-violet-300/40 focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400 focus:outline-none"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    className={`absolute ${isAr ? 'left-2.5' : 'right-2.5'} top-2.5 p-1 rounded-full text-violet-300/50 hover:text-white hover:bg-white/[0.08] transition cursor-pointer`}
                    title={isAr ? 'مسح البحث' : 'Effacer la recherche (X)'}
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <button
                onClick={() => exporterHistoriqueMouvementsExcel(filteredMouvements, clients, cuves)}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-white/[0.06] hover:bg-white/[0.12] border border-violet-300/18 rounded-full text-xs font-semibold text-violet-100 cursor-pointer transition"
              >
                <Download className="w-4 h-4 text-violet-300" />
                <span>{isAr ? 'تصدير السجل (.xlsx)' : 'Exporter le Registre (.xlsx)'}</span>
              </button>
            </div>

            {searchTerm && (
              <div className="flex items-center justify-between bg-emerald-500/15 border border-emerald-400/25 px-3 py-1.5 rounded-xl text-xs text-emerald-200">
                <div className="flex items-center gap-1.5">
                  <Filter className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  <span>
                    {isAr ? (
                      <>
                        السجل مصفّى حسب <strong className="font-bold underline">&quot;{searchTerm}&quot;</strong> :{' '}
                        <strong>{filteredMouvements.length}</strong> حركة مطابقة.
                      </>
                    ) : (
                      <>
                        Historique filtré pour <strong className="font-bold underline">&quot;{searchTerm}&quot;</strong> :{' '}
                        <strong>{filteredMouvements.length}</strong> mouvement(s) trouvés.
                      </>
                    )}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="inline-flex items-center gap-1 text-xs font-bold text-emerald-200 hover:text-white underline mx-2 cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{isAr ? 'مسح' : 'Effacer'}</span>
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 pt-3 border-t border-violet-300/10 text-xs">
              <div>
                <label className="block text-violet-200/70 font-bold mb-1">
                  {isAr ? 'نوع العملية' : "Type d'opération"}
                </label>
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-violet-500/30"
                >
                  <option value="ALL">{isAr ? 'جميع الأنواع' : 'Tous les types'}</option>
                  <option value="ENTREE">{isAr ? 'إيداع (استلام زيت)' : 'Entrées (Réceptions)'}</option>
                  <option value="SORTIE">{isAr ? 'خروج (تسليم زيت)' : 'Sorties (Livraisons)'}</option>
                  <option value="TRANSFERT_SORTIE">{isAr ? 'تحويل (خروج)' : 'Transfert (Sortie)'}</option>
                  <option value="TRANSFERT_ENTREE">{isAr ? 'تحويل (دخول)' : 'Transfert (Entrée)'}</option>
                </select>
              </div>

              <div>
                <label className="block text-violet-200/70 font-bold mb-1">
                  {isAr ? 'تصفية حسب الحريف' : 'Filtrer par Client'}
                </label>
                <select
                  value={filterClientId}
                  onChange={(e) => setFilterClientId(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-violet-500/30"
                >
                  <option value="ALL">{isAr ? 'جميع الحرفاء' : 'Tous les clients'}</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nomComplet} ({c.codeClient})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-violet-200/70 font-bold mb-1">
                  {isAr ? 'تصفية حسب الخزان' : 'Filtrer par Cuve'}
                </label>
                <select
                  value={filterCuveId}
                  onChange={(e) => setFilterCuveId(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-violet-500/30"
                >
                  <option value="ALL">{isAr ? 'جميع الخزانات' : 'Toutes les cuves'}</option>
                  {cuves.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.numero} - {c.nom}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-violet-200/70 font-bold mb-1">
                  {isAr ? 'حالة الاعتماد' : "Statut d'Audit"}
                </label>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-violet-500/30"
                >
                  <option value="ALL">{isAr ? 'جميع الحالات' : 'Tous les statuts'}</option>
                  <option value="VALIDE">{isAr ? 'المؤكّدة فقط' : 'Validés uniquement'}</option>
                  <option value="ANNULE">{isAr ? 'الملغاة / المعكوسة' : 'Annulés / Contre-passés'}</option>
                </select>
              </div>

              <div>
                <label className="block text-violet-200/70 font-bold mb-1">
                  {isAr ? 'الفترة (منذ)' : 'Période (Depuis)'}
                </label>
                <input
                  type="date"
                  value={dateDebut}
                  onChange={(e) => setDateDebut(e.target.value)}
                  className="w-full px-2 py-1.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-violet-500/30"
                />
              </div>
            </div>
          </div>

          {/* Tableau d'Historique Permanent */}
          <div className="erp-glass-surface rounded-2xl overflow-hidden">
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className={`w-full ${isAr ? 'text-right' : 'text-left'} text-xs`}>
                <thead className="bg-[#251f3f]/90 text-violet-200/80 font-bold uppercase tracking-wider border-b border-violet-300/12">
                  <tr>
                    <th className="py-3 px-4">{isAr ? 'رقم الوصل' : 'N° Bon'}</th>
                    <th className="py-3 px-4">{isAr ? 'التاريخ والوقت' : 'Date & Heure'}</th>
                    <th className="py-3 px-4">{isAr ? 'النوع' : 'Type'}</th>
                    <th className="py-3 px-4">{isAr ? 'الحريف / المودِع' : 'Client / Déposant'}</th>
                    <th className="py-3 px-4">{isAr ? 'الخزان / الصهريج' : 'Pile / Cuve'}</th>
                    <th className={`py-3 px-4 ${isAr ? 'text-left' : 'text-right'}`}>{isAr ? 'الكمية (لتر)' : 'Quantité (L)'}</th>
                    <th className="py-3 px-4 text-center">{isAr ? 'الحموضة' : 'Acidité'}</th>
                    <th className="py-3 px-4">{isAr ? 'المشغّل' : 'Opérateur'}</th>
                    <th className="py-3 px-4 text-center">{isAr ? 'الحالة' : 'Statut'}</th>
                    <th className={`py-3 px-4 ${isAr ? 'text-left' : 'text-right'}`}>{isAr ? 'إجراءات' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-violet-300/8">
                  {filteredMouvements.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-8 text-center text-violet-300/50 italic">
                        {isAr ? 'لا توجد حركات مطابقة للمعايير المحددة.' : 'Aucun mouvement correspondant aux critères sélectionnés.'}
                      </td>
                    </tr>
                  ) : (
                    filteredMouvements.map((m) => {
                      const isEntree = m.typeMouvement === 'ENTREE' || m.typeMouvement === 'TRANSFERT_ENTREE';
                      const isTransfert = m.typeMouvement.startsWith('TRANSFERT');
                      const client = clients.find((c) => c.id === m.clientId);
                      const cuve = cuves.find((c) => c.id === m.cuveId);
                      const aciditeVal = getMovementAcidite(m);
                      const canEditThisBon =
                        canEditEntree &&
                        Boolean(onModifierEntree) &&
                        !m.estAnnule &&
                        m.typeMouvement === 'ENTREE' &&
                        Boolean(m.mouvementOrigineId);

                      return (
                        <tr
                          key={m.id}
                          className={`hover:bg-violet-400/[0.06] transition ${m.estAnnule ? 'bg-rose-500/[0.06] text-violet-300/45' : ''}`}
                        >
                          <td className="py-3 px-4 font-mono font-bold text-white">{m.numeroBon}</td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="font-medium text-white">
                              {new Date(m.dateMouvement).toLocaleDateString(isAr ? 'ar-TN' : 'fr-FR')}
                            </div>
                            <div className="text-[10px] text-violet-300/60 font-mono">
                              {new Date(m.dateMouvement).toLocaleTimeString(isAr ? 'ar-TN' : 'fr-FR', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                m.estAnnule
                                  ? 'bg-rose-500/20 text-rose-200 border border-rose-400/25 line-through'
                                  : isEntree
                                  ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/25'
                                  : isTransfert
                                  ? 'bg-sky-500/20 text-sky-200 border border-sky-400/25'
                                  : 'bg-amber-500/20 text-amber-200 border border-amber-400/25'
                              }`}
                            >
                              {formatMovementTypeLabel(m.typeMouvement, lang)}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-medium text-white">
                            {client?.nomComplet || (isAr ? 'غير معروف' : 'Inconnu')}
                          </td>
                          <td className="py-3 px-4 text-violet-200/80">
                            {cuve ? `${cuve.numero} - ${cuve.nom}` : (isAr ? 'غير محدد' : 'Inconnue')}
                          </td>
                          <td className={`py-3 px-4 ${isAr ? 'text-left' : 'text-right'} font-mono font-extrabold text-sm tabular-nums`} dir="ltr">
                            <span
                              className={
                                m.estAnnule
                                  ? 'line-through text-violet-300/40'
                                  : isEntree
                                  ? 'text-emerald-300'
                                  : 'text-amber-300'
                              }
                            >
                              {isEntree ? '+' : '-'}
                              {m.quantite.toLocaleString(isAr ? 'ar-TN' : 'fr-FR', { minimumFractionDigits: 1 })} L
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center font-mono font-medium text-violet-100">
                            {aciditeVal !== '—' ? (
                              <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-200 border border-emerald-400/25 text-[11px] font-bold">
                                {aciditeVal}
                              </span>
                            ) : (
                              <span className="text-violet-300/30">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-violet-200/75">{m.utilisateur}</td>
                          <td className="py-3 px-4 text-center">
                            {m.estAnnule ? (
                              <span
                                className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-200 border border-rose-400/25"
                                title={m.motifAnnulation}
                              >
                                <XCircle className="w-3 h-3" />
                                {isAr ? 'ملغى' : 'Annulé'}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-400/25">
                                <CheckCircle className="w-3 h-3" />
                                {isAr ? 'مؤكّد' : 'Validé'}
                              </span>
                            )}
                          </td>
                          <td className={`py-3 px-4 ${isAr ? 'text-left' : 'text-right'}`}>
                            <div className={`flex items-center ${isAr ? 'justify-start' : 'justify-end'} gap-1`}>
                              <button
                                onClick={() => setMouvementDetail(m)}
                                className="p-1.5 rounded-lg hover:bg-white/[0.08] text-violet-200/80 hover:text-white cursor-pointer transition"
                                title={isAr ? 'عرض التفاصيل الكاملة' : 'Voir les détails complets'}
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              {canEditThisBon && (
                                <button
                                  onClick={() => openEditEntreeModal(m)}
                                  className="p-1.5 rounded-lg hover:bg-amber-500/15 text-amber-300 cursor-pointer transition"
                                  title={isAr ? 'تعديل وصل الإيداع (مع سجل مراجعة)' : "Modifier ce bon BON-REC (avec historique d'audit)"}
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                              )}
                              <button
                                onClick={() => onPrintBon(m)}
                                className="p-1.5 rounded-lg hover:bg-sky-500/15 text-sky-300 cursor-pointer transition"
                                title={isAr ? 'مشاركة الوصل' : 'Partager le bon'}
                              >
                                <Share2 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => onPrintBon(m)}
                                className="p-1.5 rounded-lg hover:bg-emerald-500/15 text-emerald-300 cursor-pointer transition"
                                title={isAr ? 'إعادة طباعة الوصل الرسمي' : 'Réimprimer le bon officiel (Duplicata)'}
                              >
                                <Printer className="w-4 h-4" />
                              </button>
                              {!m.estAnnule && canDeleteMouvement && (
                                <button
                                  onClick={() => {
                                    setMouvementToCancel(m);
                                    setCancelError('');
                                    setCancelMotif('');
                                  }}
                                  className="p-1.5 rounded-lg hover:bg-rose-500/15 text-rose-300 cursor-pointer transition"
                                  title={isAr ? 'إلغاء الوصل مع ذكر السبب الإجباري' : 'Annuler avec motif obligatoire (Contre-passation)'}
                                >
                                  <RotateCcw className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-violet-300/10">
              {filteredMouvements.length === 0 ? (
                <div className="py-8 text-center text-violet-300/50 italic text-xs">
                  {isAr ? 'لا توجد حركات مطابقة للمعايير.' : 'Aucun mouvement correspondant aux critères.'}
                </div>
              ) : (
                filteredMouvements.map((m) => {
                  const isEntree = m.typeMouvement === 'ENTREE' || m.typeMouvement === 'TRANSFERT_ENTREE';
                  const isTransfert = m.typeMouvement.startsWith('TRANSFERT');
                  const client = clients.find((c) => c.id === m.clientId);
                  const cuve = cuves.find((c) => c.id === m.cuveId);
                  const aciditeVal = getMovementAcidite(m);
                  const canEditThisBon =
                    canEditEntree &&
                    Boolean(onModifierEntree) &&
                    !m.estAnnule &&
                    m.typeMouvement === 'ENTREE' &&
                    Boolean(m.mouvementOrigineId);

                  return (
                    <div key={m.id} className={`p-4 transition ${m.estAnnule ? 'bg-rose-500/[0.06]' : 'hover:bg-violet-400/[0.05]'}`}>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-extrabold text-xs text-white bg-white/[0.08] px-2 py-0.5 rounded-lg border border-violet-300/15">
                              {m.numeroBon}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                m.estAnnule
                                  ? 'bg-rose-500/20 text-rose-200 border border-rose-400/25 line-through'
                                  : isEntree
                                  ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/25'
                                  : isTransfert
                                  ? 'bg-sky-500/20 text-sky-200 border border-sky-400/25'
                                  : 'bg-amber-500/20 text-amber-200 border border-amber-400/25'
                              }`}
                            >
                              {formatMovementTypeLabel(m.typeMouvement, lang)}
                            </span>
                          </div>
                          <h4 className="font-bold text-sm text-white mt-1.5">
                            {client?.nomComplet || (isAr ? 'حريف غير معروف' : 'Client Inconnu')}
                          </h4>
                          <p className="text-xs text-violet-300/65">
                            {cuve ? `${cuve.numero} - ${cuve.nom}` : (isAr ? 'خزان' : 'Cuve')} &bull;{' '}
                            {isAr ? 'المشغّل:' : 'Opérateur:'} {m.utilisateur}
                            {aciditeVal !== '—' && (
                              <span className="mx-1 text-emerald-300 font-bold">
                                &bull; {isAr ? 'الحموضة:' : 'Acidité:'} {aciditeVal}
                              </span>
                            )}
                          </p>
                        </div>

                        <div className={`${isAr ? 'text-left' : 'text-right'} shrink-0`}>
                          <div
                            className={`font-mono font-extrabold text-base tabular-nums ${
                              m.estAnnule ? 'line-through text-violet-300/40' : isEntree ? 'text-emerald-300' : 'text-amber-300'
                            }`}
                            dir="ltr"
                          >
                            {isEntree ? '+' : '-'}
                            {m.quantite.toLocaleString(isAr ? 'ar-TN' : 'fr-FR', { minimumFractionDigits: 1 })} L
                          </div>
                          <span className="text-[10px] text-violet-300/50 block mt-0.5 font-mono">
                            {new Date(m.dateMouvement).toLocaleDateString(isAr ? 'ar-TN' : 'fr-FR')}{' '}
                            {new Date(m.dateMouvement).toLocaleTimeString(isAr ? 'ar-TN' : 'fr-FR', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-violet-300/10 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => onPrintBon(m)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-600/90 hover:bg-emerald-500 text-white text-xs font-bold shadow-xs active:scale-95 transition cursor-pointer"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                            <span>{isAr ? 'الوصل' : 'Bon'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setMouvementDetail(m)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-violet-300/18 text-violet-100 text-xs font-medium active:scale-95 transition cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{isAr ? 'التفاصيل' : 'Détails'}</span>
                          </button>

                          {canEditThisBon && (
                            <button
                              type="button"
                              onClick={() => openEditEntreeModal(m)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/25 text-amber-200 text-xs font-bold active:scale-95 transition cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>{isAr ? 'تعديل' : 'Modifier'}</span>
                            </button>
                          )}
                        </div>

                        {!m.estAnnule && canDeleteMouvement && (
                          <button
                            type="button"
                            onClick={() => {
                              setMouvementToCancel(m);
                              setCancelError('');
                              setCancelMotif('');
                            }}
                            className="p-1.5 rounded-lg text-rose-300 hover:bg-rose-500/15 text-xs font-bold active:scale-95 transition cursor-pointer"
                            title={isAr ? 'إلغاء هذا الوصل' : 'Annuler ce bon'}
                          >
                            <RotateCcw className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}

      {/* Sous-onglet Journal d'Audit Système */}
      {activeSubTab === 'audit' && (
        <div className="erp-glass-surface rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-violet-300/12">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-violet-300" />
                {isAr ? 'سجل المراجعة والتتبع الدائم' : "Journal d'Audit et de Traçabilité Permanente"}
              </h3>
              <p className="text-xs text-violet-300/65 mt-0.5">
                {isAr
                  ? 'كل عملية إنشاء أو تعديل أو إلغاء تُسجَّل بشكل دائم وغير قابل للتلاعب.'
                  : 'Toute opération, création, modification ou annulation est enregistrée de façon inaltérable.'}
              </p>
            </div>
          </div>

          <div className="divide-y divide-violet-300/10 text-xs">
            {auditLogs.map((log) => (
              <div key={log.id} className="py-3 flex items-start justify-between gap-4 hover:bg-violet-400/[0.06] px-2.5 rounded-xl transition">
                <div className="flex items-start gap-3">
                  <div className="w-2 h-2 rounded-full bg-violet-400 mt-1.5 shrink-0" />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-white px-2 py-0.5 rounded-lg bg-white/[0.08] border border-violet-300/15">
                        {log.action}
                      </span>
                      <span className="text-[11px] text-violet-300/65">
                        {isAr ? 'الجدول:' : 'Table :'} <strong className="text-violet-100">{log.tableCible}</strong>
                      </span>
                    </div>
                    <div className="text-xs text-violet-100 mt-1 font-medium">{log.details}</div>
                  </div>
                </div>

                <div className={`${isAr ? 'text-left' : 'text-right'} shrink-0`}>
                  <div className="font-semibold text-violet-200">{log.utilisateur}</div>
                  <div className="text-[10px] text-violet-300/50 font-mono" dir="ltr">
                    {new Date(log.dateAction).toLocaleDateString(isAr ? 'ar-TN' : 'fr-FR')}{' '}
                    {new Date(log.dateAction).toLocaleTimeString(isAr ? 'ar-TN' : 'fr-FR')}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modal de Modification BON-REC + Historique des Modifications */}
      {mouvementToEdit && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="erp-glass-surface rounded-3xl max-w-lg w-full p-6 my-auto max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-violet-300/12 pb-3 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-amber-500/15 border border-amber-400/25 text-amber-300 rounded-xl">
                  <Edit3 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    {isAr ? `تعديل الوصل ${mouvementToEdit.numeroBon}` : `Modifier le Bon ${mouvementToEdit.numeroBon}`}
                  </h3>
                  <p className="text-xs text-violet-300/65">
                    {isAr
                      ? 'تعديل موثّق مع التحقق التلقائي من سعة الخزان ورصيد الحريف.'
                      : 'Modification auditée avec contrôle automatique de capacité et solde client.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMouvementToEdit(null)}
                className="p-1.5 rounded-xl hover:bg-white/[0.08] text-violet-300/70 hover:text-white cursor-pointer transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {editError && (
              <div className={`mb-3 p-3 bg-rose-500/15 ${isAr ? 'border-r-4' : 'border-l-4'} border-rose-400 rounded-xl text-xs text-rose-200 font-medium`}>
                {editError}
              </div>
            )}

            <form onSubmit={handleSaveEditEntree} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-violet-200/80 mb-1">
                    {isAr ? 'الحريف / المودِع *' : 'Client / Déposant *'}
                  </label>
                  <select
                    required
                    value={editPartyId}
                    onChange={(e) => setEditPartyId(e.target.value)}
                    className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-violet-500/30"
                  >
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nomComplet} ({c.codeClient})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-violet-200/80 mb-1">
                    {isAr ? 'الخزان / الصهريج *' : 'Cuve / Pile *'}
                  </label>
                  <select
                    required
                    value={editTankId}
                    onChange={(e) => setEditTankId(e.target.value)}
                    className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-violet-500/30"
                  >
                    {cuves
                      .filter((c) => c.active || c.id === editTankId)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.numero} - {c.nom} ({c.capaciteMax} L)
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-violet-200/80 mb-1">
                    {isAr ? 'الكمية (لتر) *' : 'Quantité (Litres) *'}
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    required
                    value={editQuantity}
                    onChange={(e) => setEditQuantity(e.target.value)}
                    className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl font-mono font-bold text-white focus:outline-none focus:ring-2 focus:ring-violet-500/30"
                  />
                </div>

                <div>
                  <label className="block font-bold text-violet-200/80 mb-1">
                    {isAr ? 'تاريخ العملية *' : "Date d'opération *"}
                  </label>
                  <input
                    type="date"
                    required
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl font-mono text-white focus:outline-none focus:ring-2 focus:ring-violet-500/30"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-violet-200/80 mb-1">
                  {isAr ? 'ملاحظات' : 'Observations'}
                </label>
                <input
                  type="text"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder={isAr ? 'ملاحظات حول الاستلام...' : 'Observations sur la réception...'}
                  className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30"
                />
              </div>

              <div>
                <label className="block font-bold text-violet-200/80 mb-1">
                  {isAr ? 'سبب التعديل الإجباري * (4 أحرف على الأقل)' : 'Motif obligatoire de modification * (min. 4 caractères)'}
                </label>
                <textarea
                  required
                  rows={2}
                  value={editReason}
                  onChange={(e) => setEditReason(e.target.value)}
                  placeholder={isAr ? 'مثال: خطأ في اختيار الخزان أو تصحيح الكمية المقاسة...' : "Ex: Erreur d'affectation de pile ou correction volume mesuré..."}
                  className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-white placeholder-violet-300/40 focus:ring-2 focus:ring-amber-400/40 focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMouvementToEdit(null)}
                  className="px-4 py-2 bg-white/[0.06] hover:bg-white/[0.12] border border-violet-300/18 rounded-full font-semibold text-violet-100 cursor-pointer transition"
                >
                  {isAr ? 'إلغاء' : 'Annuler'}
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit || editReason.trim().length < 4}
                  className="px-5 py-2 bg-amber-500/90 hover:bg-amber-400 disabled:opacity-50 text-slate-950 rounded-full font-bold shadow cursor-pointer flex items-center gap-1.5 transition"
                >
                  {isSavingEdit && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isAr ? 'حفظ التعديل' : 'Enregistrer la Modification'}</span>
                </button>
              </div>
            </form>

            {/* Historique des modifications du bon BON-REC */}
            <div className="mt-5 pt-4 border-t border-violet-300/12">
              <h4 className="text-xs font-bold text-violet-100 mb-2 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-amber-300" />
                {isAr ? `سجل التعديلات (${editHistory.length})` : `Historique des Modifications (${editHistory.length})`}
              </h4>
              {loadingEditHistory ? (
                <div className="text-xs text-violet-300/60 flex items-center gap-1.5 py-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{isAr ? 'جاري تحميل السجل...' : "Chargement de l'historique..."}</span>
                </div>
              ) : editHistory.length === 0 ? (
                <p className="text-xs text-violet-300/50 italic">
                  {isAr ? 'لا توجد تعديلات سابقة مسجلة.' : 'Aucune modification antérieure enregistrée.'}
                </p>
              ) : (
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {editHistory.map((h) => (
                    <div key={h.id} className="p-2.5 bg-[#151126]/80 border border-violet-300/12 rounded-xl text-[11px]">
                      <div className="flex justify-between font-bold text-white">
                        <span>{h.modified_by_name}</span>
                        <span className="font-mono text-violet-300/60" dir="ltr">
                          {new Date(h.created_at).toLocaleString(isAr ? 'ar-TN' : 'fr-FR')}
                        </span>
                      </div>
                      <p className="text-violet-200/80 mt-0.5">
                        {isAr ? 'السبب:' : 'Motif :'} <strong className="text-white">{h.reason}</strong>
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal d'Annulation avec Contre-passation Auditée */}
      {mouvementToCancel && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="erp-glass-surface rounded-3xl max-w-md w-full p-6">
            <div className="flex items-start gap-3 text-rose-300 mb-3">
              <div className="p-2 rounded-xl bg-rose-500/15 border border-rose-400/25">
                <AlertTriangle className="w-5 h-5 shrink-0" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">
                  {isAr ? `إلغاء الوصل ${mouvementToCancel.numeroBon}` : `Annuler le Bon ${mouvementToCancel.numeroBon}`}
                </h3>
                <p className="text-xs text-violet-300/65 mt-0.5">
                  {isAr
                    ? 'قاعدة التسيير: لا تُحذف العملية، بل تُوسَم كملغاة مع تسجيل السبب في المراجعة.'
                    : "Règle de gestion : L'opération ne sera pas supprimée mais marquée annulée avec motif audit."}
                </p>
              </div>
            </div>

            {cancelError && (
              <div className={`mb-3 p-3 bg-rose-500/15 ${isAr ? 'border-r-4' : 'border-l-4'} border-rose-400 rounded-xl text-xs text-rose-200`}>
                {cancelError}
              </div>
            )}

            <form onSubmit={handleConfirmCancel} className="space-y-4">
              <div className="bg-[#151126]/80 p-3.5 rounded-2xl border border-violet-300/12 text-xs space-y-1 text-violet-200/80">
                <div>
                  {isAr ? 'النوع:' : 'Type :'} <strong className="text-white">{formatMovementTypeLabel(mouvementToCancel.typeMouvement, lang)}</strong>
                </div>
                <div>
                  {isAr ? 'الكمية:' : 'Quantité :'} <strong className="text-white font-mono" dir="ltr">{mouvementToCancel.quantite} {isAr ? 'لتر' : 'Litres'}</strong>
                </div>
                <div>
                  {isAr ? 'المشغّل الأصلي:' : "Opérateur d'origine :"} <strong className="text-white">{mouvementToCancel.utilisateur}</strong>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-violet-200/80 mb-1">
                  {isAr ? 'سبب الإلغاء الإجباري * (4 أحرف على الأقل)' : "Motif d'annulation obligatoire * (minimum 4 caractères)"}
                </label>
                <textarea
                  required
                  rows={3}
                  value={cancelMotif}
                  onChange={(e) => setCancelMotif(e.target.value)}
                  placeholder={isAr ? 'مثال: خطأ في إدخال تذكرة الوزن رقم 12، إلغاء بطلب من الحريف...' : 'ex: Erreur de saisie ticket de pesée n°12, annulation demandée par le client...'}
                  className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs text-white placeholder-violet-300/40 focus:ring-2 focus:ring-rose-500/40 focus:border-rose-400 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMouvementToCancel(null)}
                  className="px-4 py-2 bg-white/[0.06] hover:bg-white/[0.12] border border-violet-300/18 rounded-full text-xs font-semibold text-violet-100 cursor-pointer transition"
                >
                  {isAr ? 'إغلاق دون إلغاء' : 'Fermer sans annuler'}
                </button>
                <button
                  type="submit"
                  disabled={isCancelling || cancelMotif.trim().length < 4}
                  className="px-4 py-2 bg-rose-600/90 hover:bg-rose-500 disabled:opacity-50 text-white rounded-full text-xs font-bold shadow cursor-pointer flex items-center gap-1.5 transition"
                >
                  {isCancelling && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isAr ? 'تأكيد الإلغاء العكسي' : 'Confirmer la Contre-passation'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Détail du Mouvement */}
      {mouvementDetail && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="erp-glass-surface rounded-3xl max-w-lg w-full p-6 my-auto">
            <h3 className="text-base font-bold text-white mb-4 flex items-center justify-between border-b border-violet-300/12 pb-3">
              <span>{isAr ? `تفاصيل الوصل ${mouvementDetail.numeroBon}` : `Détails du Bon ${mouvementDetail.numeroBon}`}</span>
              <span
                className={`text-xs px-2.5 py-0.5 rounded-full uppercase font-bold ${
                  mouvementDetail.estAnnule
                    ? 'bg-rose-500/20 text-rose-200 border border-rose-400/25'
                    : 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/25'
                }`}
              >
                {mouvementDetail.estAnnule ? (isAr ? 'ملغى' : 'Annulé') : (isAr ? 'مؤكّد' : 'Validé')}
              </span>
            </h3>

            <div className="space-y-2 text-xs divide-y divide-violet-300/10">
              <div className="pt-2 flex justify-between">
                <span className="text-violet-300/65">{isAr ? 'التاريخ المسجّل:' : 'Date enregistrée :'}</span>
                <span className="font-medium text-white font-mono" dir="ltr">
                  {new Date(mouvementDetail.dateMouvement).toLocaleString(isAr ? 'ar-TN' : 'fr-FR')}
                </span>
              </div>
              <div className="pt-2 flex justify-between">
                <span className="text-violet-300/65">{isAr ? 'الحريف / المودِع:' : 'Client / Déposant :'}</span>
                <span className="font-bold text-white">
                  {clients.find((c) => c.id === mouvementDetail.clientId)?.nomComplet}
                </span>
              </div>
              <div className="pt-2 flex justify-between">
                <span className="text-violet-300/65">{isAr ? 'الخزان المعني:' : 'Cuve assignée :'}</span>
                <span className="font-bold text-white">
                  {cuves.find((c) => c.id === mouvementDetail.cuveId)?.nom}
                </span>
              </div>
              <div className="pt-2 flex justify-between">
                <span className="text-violet-300/65">{isAr ? 'الكمية الصافية:' : 'Quantité nette :'}</span>
                <span className="font-mono font-bold text-emerald-300 text-sm tabular-nums" dir="ltr">
                  {mouvementDetail.quantite} {isAr ? 'لتر' : 'Litres'}
                </span>
              </div>
              <div className="pt-2 flex justify-between">
                <span className="text-violet-300/65">{isAr ? 'المشغّل:' : 'Opérateur :'}</span>
                <span className="font-medium text-violet-100">{mouvementDetail.utilisateur}</span>
              </div>
              {mouvementDetail.motif && (
                <div className="pt-2">
                  <span className="text-violet-300/65 block mb-1">{isAr ? 'السبب:' : 'Motif :'}</span>
                  <p className="bg-[#151126]/80 border border-violet-300/12 p-2.5 rounded-xl text-violet-100">{mouvementDetail.motif}</p>
                </div>
              )}
              {mouvementDetail.observations && (
                <div className="pt-2">
                  <span className="text-violet-300/65 block mb-1">{isAr ? 'ملاحظات:' : 'Observations :'}</span>
                  <p className="bg-[#151126]/80 border border-violet-300/12 p-2.5 rounded-xl text-violet-100">{mouvementDetail.observations}</p>
                </div>
              )}
              {mouvementDetail.estAnnule && (
                <div className="pt-2 bg-rose-500/15 border border-rose-400/25 p-3 rounded-xl text-rose-200">
                  <span className="font-bold block mb-1">{isAr ? 'تفاصيل الإلغاء:' : "Détails d'annulation :"}</span>
                  <div>{isAr ? 'السبب:' : 'Motif :'} {mouvementDetail.motifAnnulation}</div>
                  <div className="text-[10px] text-rose-300/80 mt-1">
                    {isAr
                      ? `أُلغي بتاريخ ${new Date(mouvementDetail.dateAnnulation || '').toLocaleString('ar-TN')} بواسطة ${mouvementDetail.utilisateurAnnulation}`
                      : `Annulé le ${new Date(mouvementDetail.dateAnnulation || '').toLocaleString('fr-FR')} par ${mouvementDetail.utilisateurAnnulation}`}
                  </div>
                </div>
              )}
              {detailHistory.length > 0 && (
                <div className="pt-2">
                  <span className="font-bold text-amber-300 block mb-1">
                    {isAr ? `سجل التعديلات (${detailHistory.length}):` : `Historique des modifications (${detailHistory.length}) :`}
                  </span>
                  <div className="space-y-1.5 max-h-32 overflow-y-auto">
                    {detailHistory.map((h) => (
                      <div key={h.id} className="p-2.5 bg-amber-500/15 border border-amber-400/25 rounded-xl text-[11px] text-amber-100">
                        <strong>{h.modified_by_name}</strong> ({new Date(h.created_at).toLocaleString(isAr ? 'ar-TN' : 'fr-FR')}) :{' '}
                        {h.reason}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-5 pt-3 border-t border-violet-300/12 flex justify-between">
              <button
                onClick={() => {
                  onPrintBon(mouvementDetail);
                  setMouvementDetail(null);
                }}
                className="px-4 py-2 erp-pill-cta text-white rounded-full text-xs font-bold cursor-pointer flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{isAr ? 'طباعة الوصل' : 'Imprimer le Bon'}</span>
              </button>

              <button
                onClick={() => setMouvementDetail(null)}
                className="px-4 py-2 bg-white/[0.06] hover:bg-white/[0.12] border border-violet-300/18 text-violet-100 rounded-full text-xs font-semibold cursor-pointer transition"
              >
                {isAr ? 'إغلاق' : 'Fermer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
