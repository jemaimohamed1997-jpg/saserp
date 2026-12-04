import React, { useState } from 'react';
import { 
  Layers, 
  Plus, 
  Edit3, 
  PowerOff, 
  Power, 
  ArrowLeftRight, 
  Search, 
  Download, 
  AlertCircle,
  CheckCircle,
  Users,
  Trash2,
  ShieldAlert,
  AlertTriangle,
  X,
  History,
  Clock,
  ArrowDownRight,
  ArrowUpRight,
  FileText,
  Droplets
} from 'lucide-react';
import { CuveDetails, Cuve, AppSettings, Movement, Client } from '../types';
import { exporterSituationStockExcel } from '../services/excelExport';
import { Language, formatMovementTypeLabel } from '../lib/i18n';

interface CuvesManagerProps {
  cuvesDetails: CuveDetails[];
  mouvements?: Movement[];
  clients?: Client[];
  onAddCuve: (numero: string, nom: string, capaciteMax: number, notes?: string) => void;
  onEditCuve: (cuveId: string, nom: string, capaciteMax: number, notes?: string) => void;
  onToggleActive: (cuveId: string) => void;
  onDeleteCuve?: (cuveId: string) => void;
  onOpenTransfertForCuve: (cuveId: string) => void;
  onOpenEntreeForCuve: (cuveId: string) => void;
  settings: AppSettings;
  lang?: Language;
}

export const CuvesManager: React.FC<CuvesManagerProps> = ({
  cuvesDetails,
  mouvements = [],
  clients = [],
  onAddCuve,
  onEditCuve,
  onToggleActive,
  onDeleteCuve,
  onOpenTransfertForCuve,
  onOpenEntreeForCuve,
  settings,
  lang = 'fr'
}) => {
  const isAr = lang === 'ar';
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingCuve, setEditingCuve] = useState<CuveDetails | null>(null);
  const [cuveToDelete, setCuveToDelete] = useState<CuveDetails | null>(null);
  const [selectedCuveForHistory, setSelectedCuveForHistory] = useState<CuveDetails | null>(null);
  const [deleteError, setDeleteError] = useState<string>('');
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  // Formulaire d'ajout
  const [newNumero, setNewNumero] = useState('');
  const [newNom, setNewNom] = useState('');
  const [newCapacite, setNewCapacite] = useState<number>(5000);
  const [newNotes, setNewNotes] = useState('');
  const [formError, setFormError] = useState('');

  // Formulaire d'édition
  const [editNom, setEditNom] = useState('');
  const [editCapacite, setEditCapacite] = useState<number>(5000);
  const [editNotes, setEditNotes] = useState('');

  const filteredCuves = cuvesDetails.filter(c => 
    c.numero.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.nom.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (c.notes && c.notes.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const handleSubmitAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    try {
      onAddCuve(newNumero, newNom, Number(newCapacite), newNotes);
      setShowAddModal(false);
      setNewNumero('');
      setNewNom('');
      setNewCapacite(5000);
      setNewNotes('');
    } catch (err: any) {
      setFormError(err.message);
    }
  };

  const handleStartEdit = (cuve: CuveDetails) => {
    setEditingCuve(cuve);
    setEditNom(cuve.nom);
    setEditCapacite(cuve.capaciteMax);
    setEditNotes(cuve.notes || '');
    setFormError('');
  };

  const handleSubmitEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCuve) return;
    setFormError('');
    try {
      onEditCuve(editingCuve.id, editNom, Number(editCapacite), editNotes);
      setEditingCuve(null);
    } catch (err: any) {
      setFormError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Barre d'action supérieure */}
      <div className="erp-glass-card p-4 rounded-2xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex-1 min-w-[260px] relative">
          <Search className={`w-4 h-4 text-violet-300/60 absolute ${isAr ? 'right-3' : 'left-3'} top-3`} />
          <input
            type="text"
            placeholder={isAr ? 'ابحث برقم الخزان أو التسمية أو الملاحظة...' : 'Rechercher par numéro de pile, nom ou note...'}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={`w-full ${isAr ? 'pr-9 pl-4' : 'pl-9 pr-4'} py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-sm text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400`}
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => exporterSituationStockExcel(cuvesDetails, id => {
              const c = cuvesDetails.find(x => x.id === id);
              return c ? c.stockActuel : 0;
            }, settings.nomEntreprise)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-violet-300/18 rounded-full text-xs font-semibold text-violet-100 bg-white/[0.06] hover:bg-white/[0.12] cursor-pointer transition"
          >
            <Download className="w-4 h-4 text-violet-300" />
            <span>{isAr ? 'تصدير إكسل (.xlsx)' : 'Exporter en Excel (.xlsx)'}</span>
          </button>

          <button
            onClick={() => { setShowAddModal(true); setFormError(''); }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold text-white erp-pill-cta transition active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{isAr ? 'خزان / صهريج جديد' : 'Nouvelle Pile / Cuve'}</span>
          </button>
        </div>
      </div>

      {/* Tableau détaillé des Cuves */}
      <div className="erp-glass-surface rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className={`w-full ${isAr ? 'text-right' : 'text-left'} text-xs`}>
            <thead className="bg-[#251f3f]/90 text-violet-200/80 font-bold uppercase tracking-wider border-b border-violet-300/12">
              <tr>
                <th className="py-3 px-4">{isAr ? 'رقم الخزان' : 'N° Pile'}</th>
                <th className="py-3 px-4">{isAr ? 'التسمية' : 'Désignation'}</th>
                <th className={`py-3 px-4 ${isAr ? 'text-left' : 'text-right'}`}>{isAr ? 'السعة القصوى' : 'Capacité Max'}</th>
                <th className={`py-3 px-4 ${isAr ? 'text-left' : 'text-right'}`}>{isAr ? 'المخزون الحالي' : 'Stock Actuel'}</th>
                <th className={`py-3 px-4 ${isAr ? 'text-left' : 'text-right'}`}>{isAr ? 'السعة المتاحة' : 'Capacité Libre'}</th>
                <th className="py-3 px-4">{isAr ? 'نسبة الامتلاء' : 'Remplissage'}</th>
                <th className="py-3 px-4">{isAr ? 'المودِعون / التوزيع' : 'Déposants / Répartition'}</th>
                <th className="py-3 px-4 text-center">{isAr ? 'الحالة' : 'Statut'}</th>
                <th className={`py-3 px-4 ${isAr ? 'text-left' : 'text-right'}`}>{isAr ? 'إجراءات' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-violet-300/8">
              {filteredCuves.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-violet-300/65">
                    <div className="max-w-md mx-auto space-y-3">
                      <div className="w-12 h-12 mx-auto rounded-full bg-violet-500/15 border border-violet-400/25 flex items-center justify-center text-violet-300">
                        <Layers className="w-6 h-6" />
                      </div>
                      <div className="font-bold text-white text-sm">
                        {searchTerm
                          ? (isAr ? 'لا يوجد أي خزان مطابق لبحثك.' : 'Aucune pile ne correspond à votre recherche.')
                          : (isAr ? 'لا توجد أي خزانات أو صهاريج مسجلة.' : 'Aucune pile / cuve de stockage enregistrée.')}
                      </div>
                      <p className="text-xs text-violet-300/60">
                        {searchTerm 
                          ? (isAr ? 'تحقق من رقم أو تسمية الخزان.' : "Vérifiez l'orthographe du numéro ou du nom de la cuve.")
                          : (isAr ? 'انقر أدناه لإضافة وتهيئة خزانات التخزين الخاصة بالمعصرة.' : "L'application est vierge de toute fausse pile. Cliquez ci-dessous pour configurer vos propres piles de stockage.")}
                      </p>
                      {!searchTerm && (
                        <button
                          type="button"
                          onClick={() => { setShowAddModal(true); setFormError(''); }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold text-white erp-pill-cta transition active:scale-95 cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          <span>{isAr ? 'إضافة أول خزان' : 'Créer ma Première Pile'}</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                filteredCuves.map(cuve => {
                  const isFull = cuve.capaciteRestante <= 0.001;
                  const isNearFull = cuve.tauxRemplissage >= settings.alertSeuilRemplissage;

                  return (
                    <tr key={cuve.id} className="hover:bg-violet-400/[0.06] transition">
                      <td className="py-3 px-4 font-mono font-extrabold text-white">
                        <button
                          type="button"
                          onClick={() => setSelectedCuveForHistory(cuve)}
                          className="px-2.5 py-1 rounded-full bg-violet-500/15 hover:bg-emerald-500/20 border border-violet-400/25 hover:border-emerald-400/35 text-violet-200 hover:text-emerald-200 transition cursor-pointer"
                          title={isAr ? 'انقر لعرض السجل الكامل لهذا الخزان' : "Cliquer pour voir l'historique complet de cette pile"}
                        >
                          {cuve.numero}
                        </button>
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => setSelectedCuveForHistory(cuve)}
                          className={`font-bold text-white hover:text-violet-300 ${isAr ? 'text-right' : 'text-left'} transition cursor-pointer group`}
                          title={isAr ? 'انقر لفتح السجل الكامل لهذا الخزان' : "Cliquer pour ouvrir l'historique complet de cette pile"}
                        >
                          <span>{cuve.nom}</span>
                          <span className="hidden group-hover:inline mx-1.5 text-[10px] text-emerald-300 font-normal">
                            &bull; {isAr ? 'عرض السجل' : 'Voir l\'historique'}
                          </span>
                        </button>
                        {cuve.notes && <div className="text-[11px] text-violet-300/60 mt-0.5">{cuve.notes}</div>}
                      </td>
                      <td className={`py-3 px-4 ${isAr ? 'text-left' : 'text-right'} font-mono tabular-nums font-semibold text-violet-200/80`} dir="ltr">
                        {cuve.capaciteMax.toLocaleString(isAr ? 'ar-TN' : 'fr-FR')} L
                      </td>
                      <td className={`py-3 px-4 ${isAr ? 'text-left' : 'text-right'} font-mono tabular-nums font-extrabold text-emerald-300`} dir="ltr">
                        {cuve.stockActuel.toLocaleString(isAr ? 'ar-TN' : 'fr-FR', { minimumFractionDigits: 1 })} L
                      </td>
                      <td className={`py-3 px-4 ${isAr ? 'text-left' : 'text-right'} font-mono tabular-nums font-bold`} dir="ltr">
                        <span className={isFull ? 'text-rose-300' : 'text-violet-200/80'}>
                          {cuve.capaciteRestante.toLocaleString(isAr ? 'ar-TN' : 'fr-FR', { minimumFractionDigits: 1 })} L
                        </span>
                      </td>
                      <td className="py-3 px-4 min-w-[120px]">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 bg-white/[0.08] rounded-full h-2 overflow-hidden">
                            <div 
                              className={`h-2 rounded-full ${
                                isFull ? 'bg-rose-500' : isNearFull ? 'bg-amber-400' : 'bg-emerald-400'
                              }`}
                              style={{ width: `${Math.min(100, cuve.tauxRemplissage)}%` }}
                            />
                          </div>
                          <span className="font-mono tabular-nums text-[11px] font-bold text-violet-200 w-10 text-right">
                            {cuve.tauxRemplissage}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        {cuve.clients.length === 0 ? (
                          <span className="text-violet-300/45 italic">{isAr ? 'فارغ (لا يوجد حرفاء)' : 'Vide (aucun client)'}</span>
                        ) : (
                          <div className="space-y-1 max-w-[260px]">
                            {cuve.clients.map((c, i) => (
                              <div key={i} className="flex justify-between items-center text-[11px] bg-[#151126]/80 px-2.5 py-0.5 rounded-lg border border-violet-300/12 gap-2">
                                <span className="truncate max-w-[160px] font-medium text-violet-100" title={c.client.nomComplet}>
                                  {c.client.nomComplet}
                                </span>
                                <span className="font-mono tabular-nums font-bold text-emerald-300 shrink-0" dir="ltr">
                                  {c.quantite.toLocaleString(isAr ? 'ar-TN' : 'fr-FR')} L
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                          cuve.active ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25' : 'bg-white/[0.06] text-violet-300/60 border-violet-300/15'
                        }`}>
                          {cuve.active ? <CheckCircle className="w-3 h-3" /> : <PowerOff className="w-3 h-3" />}
                          {cuve.active ? (isAr ? 'نشط' : 'Active') : (isAr ? 'معطّل' : 'Désactivée')}
                        </span>
                      </td>
                      <td className={`py-3 px-4 ${isAr ? 'text-left' : 'text-right'}`}>
                        <div className={`flex items-center ${isAr ? 'justify-start' : 'justify-end'} gap-1`}>
                          <button
                            type="button"
                            onClick={() => setSelectedCuveForHistory(cuve)}
                            className="p-1.5 rounded-full hover:bg-emerald-500/15 text-emerald-300 transition cursor-pointer"
                            title={isAr ? 'عرض السجل الكامل لهذا الخزان' : "Ouvrir l'historique complet de cette pile (Entrées, Sorties, Dates)"}
                          >
                            <History className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenEntreeForCuve(cuve.id)}
                            disabled={!cuve.active || isFull}
                            className="p-1.5 rounded-full hover:bg-emerald-500/15 text-emerald-300 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                            title={isAr ? 'إدخال زيت في هذا الخزان' : "Entrée d'huile dans cette cuve"}
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenTransfertForCuve(cuve.id)}
                            disabled={!cuve.active || cuve.stockActuel <= 0}
                            className="p-1.5 rounded-full hover:bg-sky-500/15 text-sky-300 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                            title={isAr ? 'تحويل زيت من هذا الخزان' : "Transférer de l'huile depuis cette cuve"}
                          >
                            <ArrowLeftRight className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStartEdit(cuve)}
                            className="p-1.5 rounded-full hover:bg-white/[0.08] text-violet-200 cursor-pointer"
                            title={isAr ? 'تعديل التسمية أو السعة' : "Modifier nom ou capacité"}
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleActive(cuve.id)}
                            className={`p-1.5 rounded-full cursor-pointer ${
                              cuve.active ? 'hover:bg-amber-500/15 text-amber-300' : 'hover:bg-emerald-500/15 text-emerald-300'
                            }`}
                            title={cuve.active ? (isAr ? 'تعطيل الخزان' : 'Désactiver la cuve') : (isAr ? 'إعادة تفعيل الخزان' : 'Réactiver la cuve')}
                          >
                            {cuve.active ? <PowerOff className="w-4 h-4" /> : <Power className="w-4 h-4" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => { setCuveToDelete(cuve); setDeleteError(''); }}
                            className="p-1.5 rounded-full hover:bg-rose-500/15 text-violet-300/60 hover:text-rose-300 transition cursor-pointer"
                            title={isAr ? 'حذف الخزان (مع التحقق من المخزون والسجل)' : "Supprimer la cuve (Contrôle strict des stocks et historiques)"}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Ajout Nouvelle Cuve */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="erp-glass-surface rounded-3xl max-w-md w-full p-6">
            <h3 className="text-lg font-bold text-white mb-1 flex items-center gap-2">
              <Layers className="w-5 h-5 text-violet-300" />
              {isAr ? 'إنشاء خزان / صهريج جديد' : 'Créer une Nouvelle Pile / Cuve'}
            </h3>
            <p className="text-xs text-violet-300/65 mb-4">
              {isAr
                ? 'يمتلك كل خزان رقماً فريداً وسعة قصوى مضبوطة للمراقبة.'
                : 'Chaque cuve possède un numéro unique et une capacité maximale de contrôle.'}
            </p>

            {formError && (
              <div className={`mb-4 p-3 bg-rose-500/15 border border-rose-400/25 ${isAr ? 'border-r-4' : 'border-l-4'} border-rose-400 rounded-xl text-xs text-rose-200`}>
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmitAdd} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-violet-200/80 mb-1">
                  {isAr ? 'الرقم الفريد للخزان (مثال: P-05 أو CUVE-10) *' : 'Numéro Unique de Pile (ex: P-05, CUVE-10) *'}
                </label>
                <input
                  type="text"
                  required
                  dir="ltr"
                  placeholder="ex: P-05"
                  value={newNumero}
                  onChange={(e) => setNewNumero(e.target.value)}
                  className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-sm font-mono uppercase text-white placeholder-violet-300/40 focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-violet-200/80 mb-1">
                  {isAr ? 'تسمية / اسم الخزان *' : 'Désignation / Nom de la Cuve *'}
                </label>
                <input
                  type="text"
                  required
                  placeholder={isAr ? 'مثال: صهريج إينوكس 316L شمال' : 'ex: Cuve Inox 316L Nord'}
                  value={newNom}
                  onChange={(e) => setNewNom(e.target.value)}
                  className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-sm text-white placeholder-violet-300/40 focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-violet-200/80 mb-1">
                  {isAr ? 'السعة القصوى الإجمالية (لتر) *' : 'Capacité Maximale Totale (Litres) *'}
                </label>
                <input
                  type="number"
                  required
                  min="50"
                  step="10"
                  value={newCapacite}
                  onChange={(e) => setNewCapacite(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-sm font-mono text-white placeholder-violet-300/40 focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-violet-200/80 mb-1">
                  {isAr ? 'الموقع / ملاحظات فنية' : 'Emplacement / Observations techniques'}
                </label>
                <textarea
                  rows={2}
                  placeholder={isAr ? 'مثال: الجناح الشمالي، مخصّص للزيت البكر الممتاز...' : 'ex: Rangée Nord, réservée huile vierge extra, robinet de purge bas'}
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs text-white placeholder-violet-300/40 focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 bg-white/[0.06] hover:bg-white/[0.12] border border-violet-300/18 rounded-full text-xs font-semibold text-violet-100 cursor-pointer"
                >
                  {isAr ? 'إلغاء' : 'Annuler'}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 erp-pill-cta text-white rounded-full text-xs font-bold transition cursor-pointer"
                >
                  {isAr ? 'حفظ الخزان' : 'Enregistrer la Cuve'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Édition Cuve */}
      {editingCuve && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="erp-glass-surface rounded-3xl max-w-md w-full p-6">
            <h3 className="text-lg font-bold text-white mb-1">
              {isAr ? `تعديل الخزان ${editingCuve.numero}` : `Modifier la Pile ${editingCuve.numero}`}
            </h3>
            <p className="text-xs text-violet-300/65 mb-4">
              {isAr
                ? `المخزون الحالي: ${editingCuve.stockActuel} لتر. لا يمكن أن تقل السعة عن المخزون الموجود حالياً.`
                : `Stock actuel : ${editingCuve.stockActuel} L. La capacité ne peut pas être inférieure au stock déjà présent.`}
            </p>

            {formError && (
              <div className={`mb-4 p-3 bg-rose-500/15 border border-rose-400/25 ${isAr ? 'border-r-4' : 'border-l-4'} border-rose-400 rounded-xl text-xs text-rose-200`}>
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmitEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-violet-200/80 mb-1">
                  {isAr ? 'التسمية' : 'Désignation'}
                </label>
                <input
                  type="text"
                  required
                  value={editNom}
                  onChange={(e) => setEditNom(e.target.value)}
                  className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-sm text-white focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-violet-200/80 mb-1">
                  {isAr ? 'السعة القصوى (لتر)' : 'Capacité Maximale (Litres)'}
                </label>
                <input
                  type="number"
                  required
                  min={editingCuve.stockActuel}
                  step="10"
                  value={editCapacite}
                  onChange={(e) => setEditCapacite(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-sm font-mono text-white focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-violet-200/80 mb-1">
                  {isAr ? 'ملاحظات' : 'Notes'}
                </label>
                <textarea
                  rows={2}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs text-white focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingCuve(null)}
                  className="px-4 py-2 bg-white/[0.06] hover:bg-white/[0.12] border border-violet-300/18 rounded-full text-xs font-semibold text-violet-100 cursor-pointer"
                >
                  {isAr ? 'إلغاء' : 'Annuler'}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 erp-pill-cta text-white rounded-full text-xs font-bold transition cursor-pointer"
                >
                  {isAr ? 'حفظ التعديلات' : 'Sauvegarder'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Confirmation de Suppression de Cuve avec règles de sécurité strictes */}
      {cuveToDelete && (() => {
        const stock = cuveToDelete.stockActuel;
        const hasStock = stock > 0.001;
        const cuveMouvements = (mouvements || []).filter(m => m.cuveId === cuveToDelete.id);
        const hasHistory = cuveMouvements.length > 0;
        const canPermanentlyDelete = !hasStock && !hasHistory;

        const handleConfirmDelete = () => {
          if (!canPermanentlyDelete || !onDeleteCuve) return;
          setIsDeleting(true);
          setDeleteError('');
          try {
            onDeleteCuve(cuveToDelete.id);
            setCuveToDelete(null);
          } catch (err: any) {
            setDeleteError(err.message || (isAr ? 'حدث خطأ أثناء حذف الخزان.' : "Erreur lors de la suppression de la cuve."));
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
                      {isAr ? 'حذف خزان / صهريج' : 'Suppression de Pile / Cuve'}
                    </h3>
                    <p className="text-xs text-violet-300/65 font-mono">
                      {cuveToDelete.numero} &bull; {cuveToDelete.nom}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setCuveToDelete(null)}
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

              {/* Cas 1 : La cuve contient du stock */}
              {hasStock && (
                <div className="mt-4 space-y-3">
                  <div className="p-3.5 bg-rose-500/[0.09] border border-rose-400/25 rounded-2xl text-xs text-rose-100 space-y-1.5">
                    <div className="font-bold flex items-center gap-1.5 text-rose-300">
                      <AlertTriangle className="w-4 h-4 text-rose-400" />
                      {isAr ? 'لا يمكن الحذف: الخزان غير فارغ' : 'Suppression impossible : Cuve non vide'}
                    </div>
                    <p>
                      {isAr ? (
                        <>
                          يحتوي الخزان <strong className="text-white">{cuveToDelete.numero}</strong> حالياً على{' '}
                          <strong className="font-mono text-rose-200 font-extrabold" dir="ltr">{stock.toLocaleString('ar-TN')} L</strong> من زيت الزيتون.
                        </>
                      ) : (
                        <>
                          La cuve <strong className="text-white">{cuveToDelete.numero}</strong> contient actuellement{' '}
                          <strong className="font-mono text-rose-200 font-extrabold">{stock.toLocaleString('fr-FR')} L</strong> d'huile d'olive.
                        </>
                      )}
                    </p>
                    <p className="text-rose-200/80 text-[11px]">
                      {isAr
                        ? 'لحماية الأمانات ومخزون المعصرة، يجب تحويل أو إخراج الزيت أولاً قبل حذف هذا الخزان.'
                        : 'Pour protéger le capital et les stocks de l\'huilerie, vous devez d\'abord transférer ou sortir l\'huile avant de pouvoir supprimer cette cuve.'}
                    </p>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setCuveToDelete(null)}
                      className="px-4 py-2 bg-white/[0.06] hover:bg-white/[0.12] border border-violet-300/18 rounded-full text-xs font-semibold text-violet-100 cursor-pointer"
                    >
                      {isAr ? 'إغلاق' : 'Fermer'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const cid = cuveToDelete.id;
                        setCuveToDelete(null);
                        onOpenTransfertForCuve(cid);
                      }}
                      className="px-4 py-2 bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/25 text-sky-200 rounded-full text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      <span>{isAr ? 'تحويل الزيت' : 'Transférer l\'huile'}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Cas 2 : La cuve est vide mais possède un historique comptable */}
              {!hasStock && hasHistory && (
                <div className="mt-4 space-y-3">
                  <div className="p-3.5 bg-amber-500/[0.09] border border-amber-400/25 rounded-2xl text-xs text-amber-100 space-y-2">
                    <div className="font-bold flex items-center gap-1.5 text-amber-300">
                      <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0" />
                      {isAr ? 'الحذف النهائي ممنوع: التتبع التاريخي' : 'Suppression permanente interdite : Traçabilité historique'}
                    </div>
                    <p>
                      {isAr ? (
                        <>
                          الخزان <strong className="text-white">{cuveToDelete.numero}</strong> فارغ حالياً، لكنه مسجّل في{' '}
                          <strong className="text-white">{cuveMouvements.length} وصل رسمي</strong> في السجل المحاسبي.
                        </>
                      ) : (
                        <>
                          La cuve <strong className="text-white">{cuveToDelete.numero}</strong> est actuellement vide de stock, mais elle est référencée dans{' '}
                          <strong className="text-white">{cuveMouvements.length} bon(s) officiel(s)</strong> de l'historique comptable.
                        </>
                      )}
                    </p>
                    <p className="text-[11px] text-amber-200/85 bg-amber-500/10 p-2.5 rounded-xl border border-amber-400/20">
                      {isAr ? (
                        <><strong>قاعدة أمان:</strong> للحفاظ على المطابقة القانونية للسجلات، لا يمكن حذف الخزانات المرتبطة بعمليات سابقة. يمكنك تعطيله لمنع إيداعات جديدة.</>
                      ) : (
                        <><strong>Règle de sécurité :</strong> Pour préserver la conformité légale des registres, les cuves ayant des transactions historiques ne peuvent pas être détruites. Vous pouvez la désactiver à la place pour empêcher de nouveaux dépôts.</>
                      )}
                    </p>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setCuveToDelete(null)}
                      className="px-4 py-2 bg-white/[0.06] hover:bg-white/[0.12] border border-violet-300/18 rounded-full text-xs font-semibold text-violet-100 cursor-pointer"
                    >
                      {isAr ? 'إلغاء' : 'Annuler'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const cid = cuveToDelete.id;
                        onToggleActive(cid);
                        setCuveToDelete(null);
                      }}
                      className={`px-4 py-2 rounded-full text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                        cuveToDelete.active ? 'bg-amber-500/90 hover:bg-amber-400 text-slate-950' : 'bg-emerald-600/90 hover:bg-emerald-500 text-white'
                      }`}
                    >
                      {cuveToDelete.active ? <PowerOff className="w-3.5 h-3.5" /> : <Power className="w-3.5 h-3.5" />}
                      <span>
                        {cuveToDelete.active
                          ? (isAr ? 'تعطيل الخزان بدلاً من الحذف' : 'Désactiver la cuve à la place')
                          : (isAr ? 'إعادة تفعيل الخزان' : 'Réactiver la cuve')}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {/* Cas 3 : Cuve vide et sans aucun historique (Suppression autorisée) */}
              {canPermanentlyDelete && (
                <div className="mt-4 space-y-3">
                  <div className="p-3.5 bg-[#151126]/80 border border-violet-300/12 rounded-2xl text-xs text-violet-200/80 space-y-1.5">
                    <p className="font-semibold text-white">
                      {isAr ? 'تأكيد الحذف النهائي:' : 'Confirmation de suppression définitive :'}
                    </p>
                    <p>
                      {isAr ? (
                        <>
                          هل أنت متأكد من رغبتك في حذف الخزان{' '}
                          <strong className="text-white">{cuveToDelete.numero} - {cuveToDelete.nom}</strong> نهائياً؟
                        </>
                      ) : (
                        <>
                          Êtes-vous certain de vouloir supprimer définitivement la cuve{' '}
                          <strong className="text-white">{cuveToDelete.numero} - {cuveToDelete.nom}</strong> ?
                        </>
                      )}
                    </p>
                    <p className="text-violet-300/65 text-[11px]">
                      {isAr
                        ? `السعة: ${cuveToDelete.capaciteMax.toLocaleString('ar-TN')} لتر • المخزون الحالي: 0 لتر. لا يحتوي هذا الخزان على أي سجل وسيتم حذفه نهائياً.`
                        : `Capacité : ${cuveToDelete.capaciteMax.toLocaleString('fr-FR')} L • Stock actuel : 0 L. Cette cuve ne contient aucun historique et sera définitivement retirée de l'application et de la base de données.`}
                    </p>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setCuveToDelete(null)}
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

      {/* Modal Historique Individuel Officiel de la Pile Inox */}
      {selectedCuveForHistory && (() => {
        const cuve = selectedCuveForHistory;
        const pileMouvements = mouvements
          .filter(m => m.cuveId === cuve.id)
          .sort((a, b) => new Date(b.dateMouvement).getTime() - new Date(a.dateMouvement).getTime());

        // Calculs stricts des totaux de cette pile
        let totalEntrees = 0;
        let totalSorties = 0;

        pileMouvements.forEach(m => {
          if (!m.estAnnule) {
            if (m.typeMouvement === 'ENTREE' || m.typeMouvement === 'TRANSFERT_ENTREE') {
              totalEntrees += m.quantite;
            } else if (m.typeMouvement === 'SORTIE' || m.typeMouvement === 'TRANSFERT_SORTIE') {
              totalSorties += m.quantite;
            }
          }
        });

        const soldeActuel = Math.max(0, Math.round((totalEntrees - totalSorties) * 100) / 100);

        return (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="erp-glass-surface rounded-3xl max-w-4xl w-full p-6 max-h-[90vh] flex flex-col animate-in fade-in zoom-in-95 duration-200">
              
              {/* Entête Modal */}
              <div className="flex justify-between items-start pb-4 border-b border-violet-300/12">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-400/25 flex items-center justify-center text-emerald-300 shrink-0">
                    <History className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-violet-500/20 border border-violet-400/25 text-amber-300 font-mono font-extrabold text-xs">
                        {cuve.numero}
                      </span>
                      <h3 className="text-lg font-extrabold text-white">
                        {cuve.nom}
                      </h3>
                      <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                        cuve.active ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25' : 'bg-white/[0.06] text-violet-300/60 border-violet-300/15'
                      }`}>
                        {cuve.active ? (isAr ? 'نشط' : 'Active') : (isAr ? 'معطّل' : 'Désactivée')}
                      </span>
                    </div>
                    <p className="text-xs text-violet-300/65 mt-0.5">
                      {isAr
                        ? 'السجل الزمني وتتبّع جميع العمليات الخاصة بهذا الخزان'
                        : 'Historique chronologique et traçabilité des opérations de cette pile'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedCuveForHistory(null)}
                  className="p-1.5 rounded-full text-violet-300/70 hover:text-white hover:bg-white/[0.08] transition cursor-pointer"
                  title={isAr ? 'إغلاق' : 'Fermer'}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Statistiques clés de la pile */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-4">
                <div className="bg-[#151126]/80 p-3 rounded-2xl border border-violet-300/12">
                  <span className="text-[10px] font-bold text-violet-300/65 uppercase tracking-wider block">
                    {isAr ? 'السعة القصوى' : 'Capacité Max'}
                  </span>
                  <div className="font-mono tabular-nums font-extrabold text-white text-lg mt-0.5" dir="ltr">
                    {cuve.capaciteMax.toLocaleString(isAr ? 'ar-TN' : 'fr-FR')} L
                  </div>
                </div>

                <div className="bg-emerald-500/[0.08] p-3 rounded-2xl border border-emerald-400/25">
                  <span className="text-[10px] font-bold text-emerald-300/80 uppercase tracking-wider block">
                    {isAr ? 'إجمالي الإيداعات' : 'Total Entrées'}
                  </span>
                  <div className="font-mono tabular-nums font-extrabold text-emerald-300 text-lg mt-0.5" dir="ltr">
                    +{totalEntrees.toLocaleString(isAr ? 'ar-TN' : 'fr-FR', { minimumFractionDigits: 1 })} L
                  </div>
                </div>

                <div className="bg-amber-500/[0.08] p-3 rounded-2xl border border-amber-400/25">
                  <span className="text-[10px] font-bold text-amber-300/80 uppercase tracking-wider block">
                    {isAr ? 'إجمالي السحوبات' : 'Total Sorties'}
                  </span>
                  <div className="font-mono tabular-nums font-extrabold text-amber-300 text-lg mt-0.5" dir="ltr">
                    -{totalSorties.toLocaleString(isAr ? 'ar-TN' : 'fr-FR', { minimumFractionDigits: 1 })} L
                  </div>
                </div>

                <div className="bg-violet-500/[0.12] p-3 rounded-2xl border border-violet-400/25">
                  <span className="text-[10px] font-bold text-amber-300 uppercase tracking-wider block">
                    {isAr ? 'المخزون الصافي الحالي' : 'Stock Net Actuel'}
                  </span>
                  <div className="font-mono tabular-nums font-extrabold text-white text-lg mt-0.5" dir="ltr">
                    {soldeActuel.toLocaleString(isAr ? 'ar-TN' : 'fr-FR', { minimumFractionDigits: 1 })} L
                  </div>
                  <div className="text-[10px] text-violet-300/65 mt-0.5">
                    {isAr ? 'الامتلاء:' : 'Remplissage :'} {cuve.capaciteMax > 0 ? Math.round((soldeActuel / cuve.capaciteMax) * 1000) / 10 : 0}%
                  </div>
                </div>
              </div>

              {/* Tableau chronologique des mouvements */}
              <div className="flex-1 overflow-y-auto border border-violet-300/12 rounded-2xl bg-[#151126]/60">
                {pileMouvements.length === 0 ? (
                  <div className="py-12 text-center text-violet-300/60 italic">
                    <History className="w-8 h-8 mx-auto text-violet-300/40 mb-2" />
                    <p className="font-semibold text-white">
                      {isAr ? 'لا توجد حركات مسجلة لهذا الخزان.' : 'Aucun mouvement pour cette cuve.'}
                    </p>
                    <p className="text-xs text-violet-300/55 mt-1">
                      {isAr
                        ? `ستظهر عمليات الإيداع والسحب المسجلة للخزان ${cuve.numero} هنا تلقائياً.`
                        : `Les réceptions et sorties d'huile enregistrées pour la pile ${cuve.numero} apparaîtront automatiquement ici.`}
                    </p>
                  </div>
                ) : (
                  <table className={`w-full ${isAr ? 'text-right' : 'text-left'} text-xs`}>
                    <thead className="bg-[#251f3f]/95 text-violet-200/80 font-bold uppercase tracking-wider sticky top-0 border-b border-violet-300/12">
                      <tr>
                        <th className="py-2.5 px-3">{isAr ? 'التاريخ والوقت' : 'Date & Heure'}</th>
                        <th className="py-2.5 px-3">{isAr ? 'رقم الوصل' : 'N° Bon'}</th>
                        <th className="py-2.5 px-3">{isAr ? 'النوع' : 'Type'}</th>
                        <th className="py-2.5 px-3">{isAr ? 'الحريف / المودِع' : 'Client / Déposant'}</th>
                        <th className={`py-2.5 px-3 ${isAr ? 'text-left' : 'text-right'}`}>{isAr ? 'الكمية (لتر)' : 'Quantité (L)'}</th>
                        <th className="py-2.5 px-3">{isAr ? 'الملاحظات / السبب' : 'Observations / Motif'}</th>
                        <th className="py-2.5 px-3">{isAr ? 'الحموضة' : 'Acidité'}</th>
                        <th className="py-2.5 px-3">{isAr ? 'المشغّل' : 'Opérateur'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-violet-300/8">
                      {pileMouvements.map(m => {
                        const isEntree = m.typeMouvement === 'ENTREE' || m.typeMouvement === 'TRANSFERT_ENTREE';
                        const isTransfert = m.typeMouvement.startsWith('TRANSFERT');
                        const client = clients.find(c => c.id === m.clientId);
                        
                        // Détection éventuelle de l'acidité
                        const textSearch = `${m.observations || ''} ${m.motif || ''}`;
                        const aciditeMatch = textSearch.match(/(\d+[.,]?\d*)\s*(?:°|%|deg|acid)/i);
                        const aciditeValue = aciditeMatch ? `${aciditeMatch[1]}°` : '-';

                        return (
                          <tr key={m.id} className={`hover:bg-violet-400/[0.06] transition ${m.estAnnule ? 'bg-rose-500/[0.06] text-violet-300/45 line-through' : 'text-violet-100/90'}`}>
                            <td className="py-2.5 px-3 whitespace-nowrap font-medium text-violet-200/80">
                              <div>{new Date(m.dateMouvement).toLocaleDateString(isAr ? 'ar-TN' : 'fr-FR')}</div>
                              <div className="text-[10px] text-violet-300/55">
                                {new Date(m.dateMouvement).toLocaleTimeString(isAr ? 'ar-TN' : 'fr-FR', { hour: '2-digit', minute: '2-digit' })}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 font-mono font-bold text-white">
                              {m.numeroBon}
                            </td>
                            <td className="py-2.5 px-3">
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${
                                isEntree 
                                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25' 
                                  : isTransfert 
                                  ? 'bg-sky-500/15 text-sky-300 border-sky-400/25' 
                                  : 'bg-amber-500/15 text-amber-300 border-amber-400/25'
                              }`}>
                                {isEntree ? <ArrowDownRight className="w-3 h-3 text-emerald-300" /> : <ArrowUpRight className="w-3 h-3 text-amber-300" />}
                                {formatMovementTypeLabel(m.typeMouvement, lang)}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-white">
                              {client ? client.nomComplet : (m.clientId || (isAr ? 'حريف غير محدّد' : 'Client non spécifié'))}
                            </td>
                            <td className={`py-2.5 px-3 ${isAr ? 'text-left' : 'text-right'} font-mono tabular-nums font-extrabold text-sm`} dir="ltr">
                              <span className={isEntree ? 'text-emerald-300' : 'text-amber-300'}>
                                {isEntree ? '+' : '-'}{m.quantite.toLocaleString(isAr ? 'ar-TN' : 'fr-FR', { minimumFractionDigits: 1 })} L
                              </span>
                            </td>
                            <td className="py-2.5 px-3 font-mono font-bold text-violet-200/80">
                              {aciditeValue}
                            </td>
                            <td className="py-2.5 px-3 text-violet-200/70 max-w-[200px] truncate" title={m.observations || m.motif}>
                              {m.observations || m.motif || '-'}
                            </td>
                            <td className="py-2.5 px-3 text-violet-300/60 text-[11px]">
                              {m.utilisateur}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>

              {/* Pied du modal */}
              <div className="pt-4 border-t border-violet-300/12 flex justify-between items-center text-xs">
                <span className="text-violet-300/65 font-medium">
                  {isAr
                    ? `${pileMouvements.length} حركة معروضة حسب التسلسل الزمني`
                    : `${pileMouvements.length} mouvement(s) affiché(s) chronologiquement`}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedCuveForHistory(null)}
                  className="px-4 py-2 bg-white/[0.08] hover:bg-white/[0.15] border border-violet-300/20 text-white rounded-full font-bold transition cursor-pointer"
                >
                  {isAr ? 'إغلاق السجل' : 'Fermer l\'Historique'}
                </button>
              </div>

            </div>
          </div>
        );
      })()}

    </div>
  );
};
