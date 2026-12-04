import React, { useState } from 'react';
import { 
  Users, 
  Plus, 
  Search, 
  Phone, 
  FileText, 
  ArrowDownLeft, 
  ArrowUpRight, 
  Download, 
  Layers, 
  Eye, 
  Printer,
  Share2,
  Trash2,
  ShieldAlert,
  AlertTriangle,
  X,
  Archive,
  UserX,
  UserCheck,
  RefreshCw,
  Edit3
} from 'lucide-react';
import { Client, ClientBalance, Cuve, Movement, AppSettings } from '../types';
import { exporterReleveClientExcel } from '../services/excelExport';
import { Language, formatMovementTypeLabel } from '../lib/i18n';

interface ClientsManagerProps {
  clients: Client[];
  clientBalances: ClientBalance[];
  cuves: Cuve[];
  mouvements: Movement[];
  onAddClient: (nomComplet: string, telephone?: string, notes?: string) => Promise<Client | void> | void;
  onUpdateClient?: (clientId: string, nomComplet: string, telephone?: string, notes?: string) => Promise<Client | void> | void;
  onDeleteClient?: (clientId: string) => Promise<void> | void;
  onToggleClientActive?: (clientId: string) => Promise<void> | void;
  onOpenEntreeForClient: (clientId: string) => void;
  onOpenSortieForClient: (clientId: string) => void;
  onPrintBon: (mouv: Movement) => void;
  settings: AppSettings;
  lang?: Language;
}

export const ClientsManager: React.FC<ClientsManagerProps> = ({
  clients,
  clientBalances,
  cuves,
  mouvements,
  onAddClient,
  onUpdateClient,
  onDeleteClient,
  onToggleClientActive,
  onOpenEntreeForClient,
  onOpenSortieForClient,
  onPrintBon,
  settings,
  lang = 'fr'
}) => {
  const isAr = lang === 'ar';
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [clientToEdit, setClientToEdit] = useState<Client | null>(null);
  const [selectedClientForStatement, setSelectedClientForStatement] = useState<ClientBalance | null>(null);
  const [clientToDelete, setClientToDelete] = useState<ClientBalance | null>(null);
  const [deleteError, setDeleteError] = useState<string>('');
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Formulaire client
  const [nomComplet, setNomComplet] = useState('');
  const [telephone, setTelephone] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  const filteredBalances = clientBalances.filter(cb => 
    cb.client.nomComplet.toLowerCase().includes(searchTerm.toLowerCase()) ||
    cb.client.codeClient.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (cb.client.telephone && cb.client.telephone.includes(searchTerm))
  );

  const handleSubmitAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setIsSaving(true);
    try {
      if (clientToEdit && onUpdateClient) {
        await onUpdateClient(clientToEdit.id, nomComplet, telephone, notes);
      } else {
        await onAddClient(nomComplet, telephone, notes);
      }
      setShowAddModal(false);
      setClientToEdit(null);
      setNomComplet('');
      setTelephone('');
      setNotes('');
    } catch (err: any) {
      setFormError(err.message || "Erreur lors de l'enregistrement du client dans la base de données.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Barre d'action */}
      <div className="erp-glass-card p-4 rounded-2xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex-1 min-w-[260px] relative">
          <Search className={`w-4 h-4 text-violet-300/60 absolute ${isAr ? 'right-3' : 'left-3'} top-3`} />
          <input
            type="text"
            placeholder={isAr ? 'البحث بالاسم، رمز الحريف أو الهاتف...' : 'Rechercher par nom, code client ou téléphone...'}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={`w-full ${isAr ? 'pr-9 pl-4' : 'pl-9 pr-4'} py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-sm text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400`}
          />
        </div>

        <button
          onClick={() => {
            setClientToEdit(null);
            setNomComplet('');
            setTelephone('');
            setNotes('');
            setShowAddModal(true);
            setFormError('');
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold text-white erp-pill-cta transition active:scale-95 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{isAr ? 'تسجيل حريف / مودع جديد' : 'Enregistrer un Déposant / Client'}</span>
        </button>
      </div>

      {/* Liste des Clients */}
      {filteredBalances.length === 0 ? (
        <div className="erp-glass-card rounded-2xl border border-dashed border-violet-300/25 p-12 text-center">
          <div className="w-12 h-12 rounded-full bg-violet-500/15 border border-violet-400/25 text-violet-300 flex items-center justify-center mx-auto mb-3">
            <Users className="w-6 h-6" />
          </div>
          <h4 className="font-bold text-base text-white">
            {isAr ? 'لا يوجد أي حريف أو مودع مسجل' : 'Aucun client ou déposant enregistré'}
          </h4>
          <p className="text-xs text-violet-300/65 max-w-md mx-auto mt-1 mb-5">
            {isAr
              ? 'انقر أدناه لتسجيل الحرفاء والفلاحين المودعين للزيت.'
              : 'Votre base de données démarre propre. Cliquez ci-dessous pour enregistrer manuellement vos clients et producteurs.'}
          </p>
          <button
            onClick={() => { setShowAddModal(true); setFormError(''); }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold text-white erp-pill-cta transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{isAr ? 'تسجيل حريف / مودع' : 'Enregistrer un Déposant / Client'}</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredBalances.map(cb => {
          return (
            <div key={cb.client.id} className="erp-glass-card rounded-2xl p-5 hover:border-violet-300/25 transition flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-start">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-full bg-violet-500/15 text-violet-200 border border-violet-400/25">
                      {cb.client.codeClient}
                    </span>
                    {cb.client.actif === false && (
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-400/25">
                        {isAr ? 'مؤرشف' : 'Archivé'}
                      </span>
                    )}
                  </div>
                  <div className={isAr ? 'text-left' : 'text-right'}>
                    <span className="text-[10px] uppercase font-bold text-violet-300/65">
                      {isAr ? 'إجمالي الزيت المودع' : 'Stock Total Confié'}
                    </span>
                    <div className="font-mono tabular-nums font-extrabold text-base text-emerald-300">
                      {cb.totalStock.toLocaleString('fr-FR', { minimumFractionDigits: settings.precisionDecimales, maximumFractionDigits: settings.precisionDecimales })} {isAr ? 'ل' : 'L'}
                    </div>
                  </div>
                </div>

                <h3 className="text-base font-bold text-white mt-2 truncate" title={cb.client.nomComplet}>
                  {cb.client.nomComplet}
                </h3>

                {cb.client.telephone && (
                  <div className="flex items-center gap-1.5 text-xs text-violet-200/75 mt-1">
                    <Phone className="w-3.5 h-3.5 text-violet-300/60" />
                    <span dir="ltr">{cb.client.telephone}</span>
                  </div>
                )}

                {cb.client.notes && (
                  <p className="text-xs text-violet-200/70 mt-2 italic bg-[#151126]/80 p-2.5 rounded-xl border border-violet-300/12 line-clamp-2">
                    "{cb.client.notes}"
                  </p>
                )}

                {/* Répartition par cuve */}
                <div className="mt-4 pt-3 border-t border-violet-300/12">
                  <div className="text-[10px] font-bold text-violet-300/65 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                    <span>{isAr ? 'التوزيع داخل الخزانات' : 'Répartition dans les Cuves'}</span>
                    <span>{cb.parCuve.length} {isAr ? 'خزان' : 'cuve(s)'}</span>
                  </div>

                  {cb.parCuve.length === 0 ? (
                    <div className="text-xs text-violet-300/50 italic py-1">
                      {isAr ? 'لا يوجد رصيد مخزن حالياً' : 'Aucun stock actuellement déposé'}
                    </div>
                  ) : (
                    <div className="space-y-1">
                      {cb.parCuve.map((item, idx) => (
                        <div key={idx} className="flex justify-between items-center text-xs bg-emerald-500/[0.08] text-emerald-200 px-2.5 py-1.5 rounded-xl border border-emerald-400/20">
                          <span className="font-medium truncate max-w-[170px]">
                            {item.cuve.numero} - {item.cuve.nom}
                          </span>
                          <span className="font-mono tabular-nums font-bold text-emerald-300">
                            {item.quantite.toLocaleString('fr-FR')} {isAr ? 'ل' : 'L'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Boutons d'action rapides */}
              <div className="mt-5 pt-3 border-t border-violet-300/12 flex items-center gap-2">
                <button
                  onClick={() => setSelectedClientForStatement(cb)}
                  className="flex-1 py-1.5 px-2.5 bg-white/[0.06] hover:bg-white/[0.12] border border-violet-300/18 text-violet-100 rounded-full text-xs font-semibold flex items-center justify-center gap-1 transition cursor-pointer"
                  title={isAr ? 'عرض كشف الحركات وتصديره' : 'Voir le relevé des mouvements et exporter'}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{isAr ? 'الكشف' : 'Relevé'}</span>
                </button>

                <button
                  onClick={() => onOpenEntreeForClient(cb.client.id)}
                  disabled={cb.client.actif === false}
                  className="py-1.5 px-3 bg-emerald-600/90 hover:bg-emerald-500 disabled:bg-white/[0.05] disabled:text-violet-300/35 disabled:cursor-not-allowed text-white rounded-full text-xs font-bold flex items-center justify-center gap-1 transition cursor-pointer"
                  title={cb.client.actif === false ? (isAr ? 'حريف مؤرشف' : 'Client archivé') : (isAr ? 'تسجيل إيداع زيت جديد' : 'Enregistrer un nouveau dépôt')}
                >
                  <ArrowDownLeft className="w-3.5 h-3.5" />
                  <span>{isAr ? 'إيداع' : 'Entrée'}</span>
                </button>

                <button
                  onClick={() => onOpenSortieForClient(cb.client.id)}
                  disabled={cb.totalStock <= 0}
                  className="py-1.5 px-3 bg-amber-500/90 hover:bg-amber-400 disabled:bg-white/[0.05] disabled:text-violet-300/35 disabled:cursor-not-allowed text-slate-950 rounded-full text-xs font-bold flex items-center justify-center gap-1 transition cursor-pointer"
                  title={isAr ? 'سحب زيت' : "Retirer de l'huile"}
                >
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>{isAr ? 'سحب' : 'Sortie'}</span>
                </button>

                {onUpdateClient && (
                  <button
                    onClick={() => {
                      setClientToEdit(cb.client);
                      setNomComplet(cb.client.nomComplet);
                      setTelephone(cb.client.telephone || '');
                      setNotes(cb.client.notes || '');
                      setFormError('');
                      setShowAddModal(true);
                    }}
                    className="p-2 bg-white/[0.06] hover:bg-sky-500/20 border border-violet-300/15 hover:border-sky-400/25 text-violet-200 hover:text-sky-300 rounded-full text-xs font-semibold flex items-center justify-center transition cursor-pointer"
                    title={isAr ? 'تعديل بطاقة الحريف' : 'Modifier ce compte client'}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                )}

                <button
                  onClick={() => { setClientToDelete(cb); setDeleteError(''); }}
                  className="p-2 bg-white/[0.06] hover:bg-rose-500/20 border border-violet-300/15 hover:border-rose-400/25 text-violet-300/70 hover:text-rose-300 rounded-full text-xs font-semibold flex items-center justify-center transition cursor-pointer"
                  title={isAr ? 'حذف أو أرشفة الحريف' : 'Supprimer ou archiver ce compte client'}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

            </div>
          );
        })}
        </div>
      )}

      {/* Modal Ajout Client */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="erp-glass-surface rounded-3xl max-w-md w-full p-6">
            <h3 className="text-lg font-bold text-white mb-1 flex items-center gap-2">
              <Users className="w-5 h-5 text-violet-300" />
              {clientToEdit
                ? (isAr ? `تعديل بيانات الحريف (${clientToEdit.codeClient})` : `Modifier Client (${clientToEdit.codeClient})`)
                : (isAr ? 'حريف / مودِع جديد' : 'Nouveau Client / Déposant')}
            </h3>
            <p className="text-xs text-violet-300/65 mb-4">
              {isAr
                ? 'كل كمية زيت مخزّنة في المعصرة تُنسب بدقة إلى حساب حريف محدد.'
                : 'Chaque lot d\'huile stocké dans l\'huilerie est strictement attribué à un compte client.'}
            </p>

            {formError && (
              <div className={`mb-4 p-3 bg-rose-500/15 border border-rose-400/25 ${isAr ? 'border-r-4' : 'border-l-4'} border-rose-400 rounded-xl text-xs text-rose-200`}>
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmitAdd} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-violet-200/80 mb-1">
                  {isAr ? 'الاسم الكامل أو اسم المؤسسة *' : 'Nom Complet ou Raison Sociale *'}
                </label>
                <input
                  type="text"
                  required
                  placeholder={isAr ? 'مثال: محمد الجماعي، ضيعة بن صالح...' : 'ex: Mohamed Jemai, Domaine Ben Salah...'}
                  value={nomComplet}
                  onChange={(e) => setNomComplet(e.target.value)}
                  className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-sm text-white placeholder-violet-300/40 focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-violet-200/80 mb-1">
                  {isAr ? 'رقم الهاتف (اختياري)' : 'Téléphone (Facultatif)'}
                </label>
                <input
                  type="tel"
                  dir="ltr"
                  placeholder="ex: +216 98 000 000"
                  value={telephone}
                  onChange={(e) => setTelephone(e.target.value)}
                  className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-sm text-white placeholder-violet-300/40 focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-violet-200/80 mb-1">
                  {isAr ? 'ملاحظات وتفاصيل' : 'Notes & Historique'}
                </label>
                <textarea
                  rows={2}
                  placeholder={isAr ? 'مثال: منتج زيتون شملالي، جهة صفاقس / القيروان...' : 'ex: Producteur de Chemlali, région Sfax / Kairouan...'}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs text-white placeholder-violet-300/40 focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 bg-white/[0.06] hover:bg-white/[0.12] border border-violet-300/18 rounded-full text-xs font-semibold text-violet-100 disabled:opacity-50 cursor-pointer"
                >
                  {isAr ? 'إلغاء' : 'Annuler'}
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 erp-pill-cta disabled:opacity-50 text-white rounded-full text-xs font-bold transition cursor-pointer flex items-center gap-1.5"
                >
                  {isSaving && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>
                    {isSaving
                      ? (isAr ? 'جاري الحفظ في القاعدة...' : 'Enregistrement dans la base...')
                      : clientToEdit
                        ? (isAr ? 'حفظ التعديلات' : 'Enregistrer les modifications')
                        : (isAr ? 'إنشاء حساب الحريف' : 'Créer le Compte Client')}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Relevé de Compte Client */}
      {selectedClientForStatement && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="erp-glass-surface rounded-3xl max-w-3xl w-full p-6 max-h-[90vh] flex flex-col">
            
            <div className="flex justify-between items-start pb-4 border-b border-violet-300/12">
              <div>
                <span className="font-mono text-xs font-bold text-violet-300/70 uppercase">
                  {isAr ? 'كشف حساب رسمي للمودِع' : 'Relevé Officiel Déposant'} &bull; {selectedClientForStatement.client.codeClient}
                </span>
                <h3 className="text-xl font-extrabold text-white mt-0.5">
                  {selectedClientForStatement.client.nomComplet}
                </h3>
                {selectedClientForStatement.client.telephone && (
                  <p className="text-xs text-violet-300/65 mt-0.5">
                    {isAr ? 'الهاتف:' : 'Tél :'} <span dir="ltr">{selectedClientForStatement.client.telephone}</span>
                  </p>
                )}
              </div>

              <div className={isAr ? 'text-left' : 'text-right'}>
                <div className="text-xs font-bold text-violet-300/65 uppercase">
                  {isAr ? 'الرصيد الصافي المتاح' : 'Solde Net Disponible'}
                </div>
                <div className="font-mono tabular-nums font-extrabold text-2xl text-emerald-300" dir="ltr">
                  {selectedClientForStatement.totalStock.toLocaleString(isAr ? 'ar-TN' : 'fr-FR', { minimumFractionDigits: 1 })} L
                </div>
              </div>
            </div>

            {/* Répartition par cuve */}
            <div className="py-3 bg-[#151126]/80 rounded-2xl px-4 my-3 border border-violet-300/12">
              <div className="text-xs font-bold text-violet-200/80 uppercase mb-2">
                {isAr ? 'التوزيع الحالي داخل الخزانات:' : 'Localisation Actuelle en Cuves :'}
              </div>
              <div className="flex flex-wrap gap-2">
                {selectedClientForStatement.parCuve.length === 0 ? (
                  <span className="text-xs text-violet-300/50 italic">
                    {isAr ? 'لا توجد كمية مخزّنة' : 'Aucun litre stocké'}
                  </span>
                ) : (
                  selectedClientForStatement.parCuve.map((item, idx) => (
                    <span key={idx} className="inline-flex items-center gap-1.5 bg-[#1c1730] px-3 py-1.5 rounded-full border border-violet-300/18 text-xs text-violet-100 font-medium">
                      <strong className="text-white">{item.cuve.numero}</strong> ({item.cuve.nom}) : 
                      <span className="font-mono tabular-nums font-bold text-emerald-300" dir="ltr">{item.quantite.toLocaleString(isAr ? 'ar-TN' : 'fr-FR')} L</span>
                    </span>
                  ))
                )}
              </div>
            </div>

            {/* Historique des mouvements de ce client */}
            <div className="flex-1 overflow-y-auto my-2">
              <div className="text-xs font-bold text-violet-200/80 uppercase mb-2">
                {isAr ? 'سجل الإيداعات والسحوبات والتحويلات:' : 'Historique des Entrées, Sorties et Transferts :'}
              </div>
              
              {(() => {
                const clientMouvements = mouvements.filter(m => m.clientId === selectedClientForStatement.client.id);
                if (clientMouvements.length === 0) {
                  return (
                    <div className="text-xs text-violet-300/50 italic py-4">
                      {isAr ? 'لا توجد أي عملية مسجلة.' : 'Aucune opération enregistrée.'}
                    </div>
                  );
                }

                return (
                  <div className="border border-violet-300/12 rounded-2xl overflow-hidden bg-[#151126]/60">
                    <table className={`w-full ${isAr ? 'text-right' : 'text-left'} text-xs`}>
                      <thead className="bg-[#251f3f]/90 text-violet-200/80 font-bold uppercase border-b border-violet-300/12">
                        <tr>
                          <th className="py-2.5 px-3">{isAr ? 'رقم الوصل' : 'N° Bon'}</th>
                          <th className="py-2.5 px-3">{isAr ? 'التاريخ' : 'Date'}</th>
                          <th className="py-2.5 px-3">{isAr ? 'العملية' : 'Opération'}</th>
                          <th className="py-2.5 px-3">{isAr ? 'الخزان' : 'Cuve'}</th>
                          <th className={`py-2.5 px-3 ${isAr ? 'text-left' : 'text-right'}`}>{isAr ? 'الكمية' : 'Quantité'}</th>
                          <th className="py-2.5 px-3 text-center">{isAr ? 'الوصل' : 'Bon'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-violet-300/8">
                        {clientMouvements.map(m => {
                          const isEntree = m.typeMouvement === 'ENTREE' || m.typeMouvement === 'TRANSFERT_ENTREE';
                          const cuve = cuves.find(c => c.id === m.cuveId);

                          return (
                            <tr key={m.id} className={m.estAnnule ? 'bg-rose-500/[0.06] text-violet-300/45' : 'hover:bg-violet-400/[0.06] text-violet-100/90'}>
                              <td className="py-2.5 px-3 font-mono font-bold text-white">{m.numeroBon}</td>
                              <td className="py-2.5 px-3 text-violet-200/75">{new Date(m.dateMouvement).toLocaleDateString(isAr ? 'ar-TN' : 'fr-FR')}</td>
                              <td className="py-2.5 px-3">
                                <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${
                                  m.estAnnule ? 'bg-rose-500/15 border-rose-400/25 line-through text-rose-300' : isEntree ? 'bg-emerald-500/15 border-emerald-400/25 text-emerald-300' : 'bg-amber-500/15 border-amber-400/25 text-amber-300'
                                }`}>
                                  {formatMovementTypeLabel(m.typeMouvement, lang)}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-violet-200/80">{cuve ? `${cuve.numero} - ${cuve.nom}` : '-'}</td>
                              <td className={`py-2.5 px-3 ${isAr ? 'text-left' : 'text-right'} font-mono tabular-nums font-bold ${
                                m.estAnnule ? 'line-through text-violet-300/45' : isEntree ? 'text-emerald-300' : 'text-amber-300'
                              }`} dir="ltr">
                                {isEntree ? '+' : '-'}{m.quantite.toLocaleString(isAr ? 'ar-TN' : 'fr-FR')} L
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                <div className="flex items-center justify-center gap-1">
                                  <button
                                    onClick={() => onPrintBon(m)}
                                    className="p-1.5 text-sky-300 hover:text-sky-200 hover:bg-sky-500/15 rounded-full cursor-pointer transition"
                                    title={isAr ? 'مشاركة الوصل (واتساب، PDF...)' : 'Partager le bon (WhatsApp, Messenger, PDF)'}
                                  >
                                    <Share2 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => onPrintBon(m)}
                                    className="p-1.5 text-violet-200 hover:text-white hover:bg-white/[0.08] rounded-full cursor-pointer transition"
                                    title={isAr ? 'إعادة طباعة الوصل' : 'Réimprimer le bon'}
                                  >
                                    <Printer className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                );
              })()}
            </div>

            <div className="pt-4 border-t border-violet-300/12 flex justify-between items-center">
              <button
                onClick={() => {
                  const clientMouvements = mouvements.filter(m => m.clientId === selectedClientForStatement.client.id);
                  exporterReleveClientExcel(selectedClientForStatement.client, clientMouvements, cuves, selectedClientForStatement.totalStock);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-white/[0.06] hover:bg-white/[0.12] border border-violet-300/18 rounded-full text-xs font-semibold text-violet-100 cursor-pointer transition"
              >
                <Download className="w-4 h-4 text-violet-300" />
                <span>{isAr ? 'تحميل كشف الحساب (.xlsx)' : 'Télécharger Relevé (.xlsx)'}</span>
              </button>

              <button
                onClick={() => setSelectedClientForStatement(null)}
                className="px-4 py-2 bg-white/[0.08] hover:bg-white/[0.15] border border-violet-300/20 text-white rounded-full text-xs font-bold cursor-pointer transition"
              >
                {isAr ? 'إغلاق' : 'Fermer'}
              </button>
            </div>

          </div>
        </div>
      )}

      {/* Modal Confirmation de Suppression de Client avec règles de sécurité strictes */}
      {clientToDelete && (() => {
        const stock = clientToDelete.totalStock;
        const hasStock = stock > 0.001;
        const clientMouvements = mouvements.filter(m => m.clientId === clientToDelete.client.id);
        const hasHistory = clientMouvements.length > 0;
        const canPermanentlyDelete = !hasStock && !hasHistory;

        const handleConfirmDelete = async () => {
          if (!canPermanentlyDelete || !onDeleteClient) return;
          setIsDeleting(true);
          setDeleteError('');
          try {
            await onDeleteClient(clientToDelete.client.id);
            setClientToDelete(null);
          } catch (err: any) {
            setDeleteError(err.message || (isAr ? 'حدث خطأ أثناء حذف الحريف.' : "Erreur lors de la suppression du client."));
          } finally {
            setIsDeleting(false);
          }
        };

        return (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="erp-glass-surface rounded-3xl max-w-md w-full p-6 animate-in fade-in zoom-in-95 duration-150">
              <div className="flex justify-between items-start pb-3 border-b border-violet-300/12">
                <div className="flex items-center gap-2.5">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center border ${canPermanentlyDelete ? 'bg-rose-500/15 border-rose-400/25 text-rose-300' : 'bg-amber-500/15 border-amber-400/25 text-amber-300'}`}>
                    <Trash2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-white">
                      {isAr ? 'حذف حساب حريف / مودِع' : 'Suppression de Client / Déposant'}
                    </h3>
                    <p className="text-xs text-violet-300/65 font-mono">
                      {clientToDelete.client.codeClient} &bull; {clientToDelete.client.nomComplet}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setClientToDelete(null)}
                  className="text-violet-300/70 hover:text-white p-1 rounded-full hover:bg-white/[0.08] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {deleteError && (
                <div className={`mt-3 p-3 bg-rose-500/15 border border-rose-400/25 ${isAr ? 'border-r-4' : 'border-l-4'} border-rose-400 rounded-xl text-xs text-rose-200 flex items-start gap-2`}>
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{deleteError}</span>
                </div>
              )}

              {/* Cas 1 : Le client a encore du stock d'huile en cuve */}
              {hasStock && (
                <div className="mt-4 space-y-3">
                  <div className="p-3.5 bg-rose-500/[0.09] border border-rose-400/25 rounded-2xl text-xs text-rose-100 space-y-1.5">
                    <div className="font-bold flex items-center gap-1.5 text-rose-300">
                      <AlertTriangle className="w-4 h-4 text-rose-400" />
                      {isAr ? 'لا يمكن الحذف: رصيد زيت نشط' : 'Suppression impossible : Stock d\'huile actif'}
                    </div>
                    <p>
                      {isAr ? (
                        <>
                          يمتلك الحريف <strong className="text-white">{clientToDelete.client.nomComplet} ({clientToDelete.client.codeClient})</strong> حالياً{' '}
                          <strong className="font-mono text-rose-200 font-extrabold" dir="ltr">{stock.toLocaleString('ar-TN')} L</strong> من زيت الزيتون داخل الخزانات.
                        </>
                      ) : (
                        <>
                          Le client <strong className="text-white">{clientToDelete.client.nomComplet} ({clientToDelete.client.codeClient})</strong> possède actuellement{' '}
                          <strong className="font-mono text-rose-200 font-extrabold">{stock.toLocaleString('fr-FR')} L</strong> d'huile d'olive en cuve.
                        </>
                      )}
                    </p>
                    <p className="text-rose-200/80 text-[11px]">
                      {isAr
                        ? 'لحماية الأمانات ومسؤولية المعصرة، يجب تسليم أو إخراج كل كمية الزيت أولاً قبل حذف هذا الحساب.'
                        : 'Pour protéger les dépôts et la responsabilité de l\'huilerie, vous devez d\'abord effectuer les sorties ou livraisons d\'huile avant de pouvoir supprimer ce compte.'}
                    </p>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setClientToDelete(null)}
                      className="px-4 py-2 bg-white/[0.06] hover:bg-white/[0.12] border border-violet-300/18 rounded-full text-xs font-semibold text-violet-100 cursor-pointer"
                    >
                      {isAr ? 'إغلاق' : 'Fermer'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const clid = clientToDelete.client.id;
                        setClientToDelete(null);
                        onOpenSortieForClient(clid);
                      }}
                      className="px-4 py-2 bg-amber-500/90 hover:bg-amber-400 text-slate-950 rounded-full text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <ArrowUpRight className="w-3.5 h-3.5" />
                      <span>{isAr ? 'سحب زيت الحريف' : 'Retirer l\'huile du client'}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Cas 2 : Le client a 0 stock mais possède un historique comptable */}
              {!hasStock && hasHistory && (
                <div className="mt-4 space-y-3">
                  <div className="p-3.5 bg-amber-500/[0.09] border border-amber-400/25 rounded-2xl text-xs text-amber-100 space-y-2">
                    <div className="font-bold flex items-center gap-1.5 text-amber-300">
                      <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0" />
                      {isAr ? 'الحذف النهائي ممنوع: التتبع المحاسبي' : 'Suppression permanente interdite : Traçabilité comptable'}
                    </div>
                    <p>
                      {isAr ? (
                        <>
                          لم يعد لدى الحريف <strong className="text-white">{clientToDelete.client.nomComplet}</strong> زيت في الخزانات، لكنه مرتبط بـ{' '}
                          <strong className="text-white">{clientMouvements.length} وصل رسمي</strong> في السجل الدائم.
                        </>
                      ) : (
                        <>
                          Le client <strong className="text-white">{clientToDelete.client.nomComplet}</strong> n'a plus d'huile en cuve, mais il est référencé dans{' '}
                          <strong className="text-white">{clientMouvements.length} bon(s) officiel(s)</strong> de l'historique permanent.
                        </>
                      )}
                    </p>
                    <p className="text-[11px] text-amber-200/85 bg-amber-500/10 p-2.5 rounded-xl border border-amber-400/20">
                      {isAr ? (
                        <><strong>قاعدة أمان:</strong> للحفاظ على تتبع الإيداعات والمطابقة القانونية للسجلات، يُمنع حذف أي حريف لديه سجل عمليات نهائياً.</>
                      ) : (
                        <><strong>Règle de sécurité :</strong> Pour préserver la traçabilité des dépôts et la conformité légale des registres comptables, la suppression définitive d'un client ayant un historique est interdite.</>
                      )}
                    </p>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setClientToDelete(null)}
                      className="px-4 py-2 bg-white/[0.06] hover:bg-white/[0.12] border border-violet-300/18 rounded-full text-xs font-semibold text-violet-100 cursor-pointer"
                    >
                      {isAr ? 'إلغاء' : 'Annuler'}
                    </button>
                    {onToggleClientActive && (
                      <button
                        type="button"
                        onClick={() => {
                          const clid = clientToDelete.client.id;
                          onToggleClientActive(clid);
                          setClientToDelete(null);
                        }}
                        className={`px-4 py-2 rounded-full text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                          clientToDelete.client.actif !== false ? 'bg-amber-500/90 hover:bg-amber-400 text-slate-950' : 'bg-emerald-600/90 hover:bg-emerald-500 text-white'
                        }`}
                      >
                        {clientToDelete.client.actif !== false ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                        <span>
                          {clientToDelete.client.actif !== false
                            ? (isAr ? 'أرشفة الحريف بدلاً من ذلك' : 'Archiver ce client à la place')
                            : (isAr ? 'إعادة تفعيل الحريف' : 'Réactiver le client')}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Cas 3 : Client sans stock et sans aucun historique (Suppression autorisée) */}
              {canPermanentlyDelete && (
                <div className="mt-4 space-y-3">
                  <div className="p-3.5 bg-[#151126]/80 border border-violet-300/12 rounded-2xl text-xs text-violet-200/80 space-y-1.5">
                    <p className="font-semibold text-white">
                      {isAr ? 'تأكيد الحذف النهائي:' : 'Confirmation de suppression définitive :'}
                    </p>
                    <p>
                      {isAr ? (
                        <>
                          هل أنت متأكد من رغبتك في حذف الحريف{' '}
                          <strong className="text-white">{clientToDelete.client.nomComplet} ({clientToDelete.client.codeClient})</strong> نهائياً؟
                        </>
                      ) : (
                        <>
                          Êtes-vous certain de vouloir supprimer définitivement le client{' '}
                          <strong className="text-white">{clientToDelete.client.nomComplet} ({clientToDelete.client.codeClient})</strong> ?
                        </>
                      )}
                    </p>
                    <p className="text-violet-300/65 text-[11px]">
                      {isAr
                        ? 'هذا الحساب لا يحتوي على أي رصيد أو سجل عمليات، وسيتم حذفه نهائياً من النظام.'
                        : 'Ce compte client ne possède aucun solde et aucun historique d\'opération. Il sera définitivement retiré de l\'application et de la base de données.'}
                    </p>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setClientToDelete(null)}
                      className="px-4 py-2 bg-white/[0.06] hover:bg-white/[0.12] border border-violet-300/18 rounded-full text-xs font-semibold text-violet-100 cursor-pointer"
                    >
                      {isAr ? 'إلغاء' : 'Annuler'}
                    </button>
                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={handleConfirmDelete}
                      className="px-4 py-2 bg-rose-600/90 hover:bg-rose-500 text-white rounded-full text-xs font-bold transition flex items-center gap-1.5 cursor-pointer active:scale-95"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>
                        {isDeleting
                          ? (isAr ? 'جاري الحذف...' : 'Suppression...')
                          : (isAr ? 'تأكيد الحذف' : 'Confirmer la suppression')}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}

    </div>
  );
};
