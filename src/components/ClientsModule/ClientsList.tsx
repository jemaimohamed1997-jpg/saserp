import React, { useState } from 'react';
import {
  User,
  Search,
  Plus,
  Printer,
  FileSpreadsheet,
  Phone,
  Database,
  Edit3,
  Archive,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  X,
  FileText,
} from 'lucide-react';
import { Party, ClientStockSummary } from '../../types/stock';
import { Language } from '../../lib/i18n';

interface ClientsListProps {
  clients: ClientStockSummary[];
  canCreate?: boolean;
  canEdit?: boolean;
  canExport?: boolean;
  lang: Language;
  onNewClient: (client: { name: string; phone?: string; notes?: string }) => Promise<void>;
  onUpdateClient?: (
    partyId: string,
    updates: { name: string; phone?: string; notes?: string }
  ) => Promise<void>;
  onToggleActive?: (partyId: string, nextActive: boolean) => Promise<void>;
  onPrintClientStatement: (clientSummary: ClientStockSummary) => void;
  onOpenAccountStatement?: (partyId?: string) => void;
  onExportExcel: () => void;
}

export const ClientsList: React.FC<ClientsListProps> = ({
  clients,
  canCreate = false,
  canEdit = false,
  canExport = false,
  lang = 'fr',
  onNewClient,
  onUpdateClient,
  onToggleActive,
  onPrintClientStatement,
  onOpenAccountStatement,
  onExportExcel,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingParty, setEditingParty] = useState<Party | null>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const filtered = clients.filter(
    (c) =>
      c.party.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.party.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.party.phone || '').includes(searchTerm)
  );

  const totalStockAllClients = clients.reduce((sum, c) => sum + Number(c.total_quantity || 0), 0);

  const openCreateModal = () => {
    setEditingParty(null);
    setName('');
    setPhone('');
    setNotes('');
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (party: Party) => {
    setEditingParty(party);
    setName(party.name);
    setPhone(party.phone || '');
    setNotes(party.notes || '');
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!name.trim()) {
      setFormError(
        lang === 'ar'
          ? 'الاسم الكامل للفلاح إجباري.'
          : 'Le nom complet du producteur est obligatoire.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingParty && onUpdateClient) {
        await onUpdateClient(editingParty.id, {
          name: name.trim(),
          phone: phone.trim() || undefined,
          notes: notes.trim() || undefined,
        });
      } else {
        await onNewClient({
          name: name.trim(),
          phone: phone.trim() || undefined,
          notes: notes.trim() || undefined,
        });
      }
      setIsModalOpen(false);
    } catch (err: any) {
      setFormError(
        err?.message ||
          (lang === 'ar'
            ? 'تعذر حفظ بيانات الحريف.'
            : 'Erreur lors de la sauvegarde du client.')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="erp-glass-card p-5 rounded-2xl flex items-center justify-between">
          <div>
            <span className="text-xs text-violet-200/75 font-medium block">
              {lang === 'ar' ? 'إجمالي الفلاحين المسجلين' : 'Total Producteurs Enregistrés'}
            </span>
            <span className="font-mono tabular-nums text-2xl font-black text-white mt-0.5 block">
              {clients.length} {lang === 'ar' ? 'بطاقة' : 'fiches'}
            </span>
          </div>
          <div className="p-2.5 bg-violet-500/15 border border-violet-400/25 text-violet-300 rounded-xl">
            <User className="w-5 h-5" />
          </div>
        </div>

        <div className="erp-glass-card p-5 rounded-2xl border-amber-400/20 flex items-center justify-between">
          <div>
            <span className="text-xs text-violet-200/75 font-medium block">
              {lang === 'ar' ? 'حرفاء لديهم زيت بالخزانات' : 'Clients avec Huile en Cuve'}
            </span>
            <span className="font-mono tabular-nums text-2xl font-black text-amber-300 mt-0.5 block">
              {clients.filter((c) => c.total_quantity > 0).length}{' '}
              {lang === 'ar' ? 'نشط' : 'actifs'}
            </span>
          </div>
          <div className="p-2.5 bg-amber-500/15 border border-amber-400/25 text-amber-300 rounded-xl">
            <Database className="w-5 h-5" />
          </div>
        </div>

        <div className="erp-glass-card p-5 rounded-2xl border-emerald-400/20 flex items-center justify-between">
          <div>
            <span className="text-xs text-violet-200/75 font-medium block">
              {lang === 'ar'
                ? 'مجموع رصيد الزيت للحرفاء'
                : 'Total Huile Détenue par les Clients'}
            </span>
            <span className="font-mono tabular-nums text-2xl font-black text-emerald-300 mt-0.5 block">
              {totalStockAllClients.toLocaleString()} {lang === 'ar' ? 'ل' : 'L'}
            </span>
          </div>
          <div className="p-2.5 bg-emerald-500/15 border border-emerald-400/25 text-emerald-300 rounded-xl">
            <Database className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 erp-glass-card p-4 rounded-2xl">
        <div className="relative flex-1">
          <Search
            className={`w-4 h-4 absolute top-1/2 -translate-y-1/2 text-violet-300/60 ${
              lang === 'ar' ? 'right-3.5' : 'left-3.5'
            }`}
          />
          <input
            type="text"
            placeholder={
              lang === 'ar'
                ? 'ابحث بالاسم، المعرف CLI-xxx أو رقم الهاتف...'
                : 'Rechercher par nom, code CLI-xxx ou téléphone...'
            }
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={`w-full py-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-sm text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400 ${
              lang === 'ar' ? 'pr-10 pl-4' : 'pl-10 pr-4'
            }`}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenAccountStatement && (
            <button
              type="button"
              onClick={() => onOpenAccountStatement()}
              className="px-4 py-2 bg-amber-500/90 hover:bg-amber-400 text-slate-950 rounded-full text-xs font-bold flex items-center gap-1.5 transition-colors shadow-md cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              <span>
                {lang === 'ar' ? 'كشف حساب الحريف' : 'Relevé de Compte Client'}
              </span>
            </button>
          )}

          {canExport && (
            <button
              type="button"
              onClick={onExportExcel}
              className="px-3.5 py-2 bg-white/[0.06] hover:bg-white/[0.12] border border-violet-300/18 text-violet-100 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-300" />
              <span>{lang === 'ar' ? 'تصدير Excel' : 'Excel'}</span>
            </button>
          )}

          {canCreate && (
            <button
              type="button"
              onClick={openCreateModal}
              className="erp-pill-cta px-4 py-2 text-white rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{lang === 'ar' ? 'فلاح / حريف جديد' : 'Nouveau Producteur'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="erp-glass-surface rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className={`w-full text-xs ${lang === 'ar' ? 'text-right' : 'text-left'}`}>
            <thead className="bg-[#251f3f]/90 text-violet-200/80 font-bold border-b border-violet-300/12 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="p-3.5">{lang === 'ar' ? 'المعرف' : 'Code Unique'}</th>
                <th className="p-3.5">{lang === 'ar' ? 'اسم الفلاح / الحريف' : 'Nom du Producteur'}</th>
                <th className="p-3.5">{lang === 'ar' ? 'الهاتف' : 'Téléphone'}</th>
                <th className={`p-3.5 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                  {lang === 'ar' ? 'الزيت بالخزانات' : 'Huile en Cuves'}
                </th>
                <th className="p-3.5">
                  {lang === 'ar' ? 'التوزيع على الخزانات' : 'Répartition dans les Cuves'}
                </th>
                <th className={`p-3.5 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                  {lang === 'ar' ? 'العمليات' : 'Opérations'}
                </th>
                <th className={`p-3.5 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                  {lang === 'ar' ? 'الإجراءات' : 'Actions'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-violet-300/8">
              {filtered.length > 0 ? (
                filtered.map((c) => {
                  const isActive = c.party.is_active !== false;
                  return (
                    <tr
                      key={c.party.id}
                      className={`hover:bg-violet-400/[0.06] transition-colors ${
                        !isActive ? 'opacity-60 bg-white/[0.02]' : ''
                      }`}
                    >
                      <td className="p-3.5">
                        <span className="font-mono font-bold text-violet-200 block">
                          {c.party.code}
                        </span>
                        {!isActive && (
                          <span className="text-[10px] font-bold text-amber-300 bg-amber-500/15 border border-amber-400/25 px-2 py-0.5 rounded-full inline-block mt-0.5">
                            {lang === 'ar' ? 'مؤرشف' : 'Archivé'}
                          </span>
                        )}
                      </td>

                      <td className="p-3.5">
                        <span className="font-bold text-white block">{c.party.name}</span>
                        {c.party.notes && (
                          <span className="text-[10px] text-violet-300/65">{c.party.notes}</span>
                        )}
                      </td>

                      <td className="p-3.5">
                        {c.party.phone ? (
                          <span className="flex items-center gap-1 text-violet-200 font-mono">
                            <Phone className="w-3 h-3 text-violet-300/60" />
                            {c.party.phone}
                          </span>
                        ) : (
                          <span className="text-violet-300/40">-</span>
                        )}
                      </td>

                      <td className={`p-3.5 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                        <span
                          className={`font-mono tabular-nums text-sm font-black ${
                            c.total_quantity > 0 ? 'text-amber-300' : 'text-violet-300/45'
                          }`}
                        >
                          {c.total_quantity.toLocaleString()} {lang === 'ar' ? 'ل' : 'L'}
                        </span>
                      </td>

                      <td className="p-3.5">
                        <div className="flex flex-wrap gap-1">
                          {c.tanks_distribution.length > 0 ? (
                            c.tanks_distribution.map((td, idx) => (
                              <span
                                key={idx}
                                className="font-mono tabular-nums text-[10px] bg-white/[0.06] border border-violet-300/15 px-2 py-0.5 rounded-full text-violet-100 font-semibold"
                              >
                                {td.tank_code}: {td.quantity}
                                {lang === 'ar' ? 'ل' : 'L'}
                              </span>
                            ))
                          ) : (
                            <span className="text-[11px] text-violet-300/50 italic">
                              {lang === 'ar' ? 'لا يوجد مخزون حالياً' : 'Aucun stockage actuel'}
                            </span>
                          )}
                        </div>
                      </td>

                      <td
                        className={`p-3.5 font-mono tabular-nums text-violet-200/80 ${
                          lang === 'ar' ? 'text-left' : 'text-right'
                        }`}
                      >
                        {c.total_operations} {lang === 'ar' ? 'وصل' : 'bon(s)'}
                      </td>

                      <td className={`p-3.5 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {canEdit && onUpdateClient && (
                            <button
                              type="button"
                              onClick={() => openEditModal(c.party)}
                              className="p-1.5 bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 border border-sky-400/25 rounded-lg cursor-pointer transition"
                              title={lang === 'ar' ? 'تعديل بطاقة الحريف' : 'Modifier la fiche client'}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {canEdit && onToggleActive && (
                            <button
                              type="button"
                              onClick={() => onToggleActive(c.party.id, !isActive)}
                              className="p-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-400/25 rounded-lg cursor-pointer transition"
                              title={
                                isActive
                                  ? lang === 'ar'
                                    ? 'أرشفة هذا الحريف'
                                    : 'Archiver ce client'
                                  : lang === 'ar'
                                    ? 'إعادة تفعيل الحريف'
                                    : 'Réactiver ce client'
                              }
                            >
                              {isActive ? (
                                <Archive className="w-3.5 h-3.5" />
                              ) : (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                              )}
                            </button>
                          )}

                          {onOpenAccountStatement && (
                            <button
                              type="button"
                              onClick={() => onOpenAccountStatement(c.party.id)}
                              className="p-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-400/25 rounded-lg cursor-pointer transition"
                              title={
                                lang === 'ar'
                                  ? 'كشف الحساب المالي (الوصولات والدفعات)'
                                  : 'Relevé de compte financier (réceptions & paiements)'
                              }
                            >
                              <FileText className="w-3.5 h-3.5" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => onPrintClientStatement(c)}
                            className="p-1.5 bg-white/[0.06] hover:bg-white/[0.14] text-violet-200 hover:text-white border border-violet-300/18 rounded-lg cursor-pointer transition"
                            title={lang === 'ar' ? 'طباعة كشف الحساب' : 'Imprimer le relevé de compte'}
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-violet-300/55 italic">
                    {lang === 'ar' ? 'لم يتم العثور على أي فلاح.' : 'Aucun producteur trouvé.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Client Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="erp-glass-surface rounded-3xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-violet-300/12 pb-3">
              <div>
                <h3 className="font-bold text-white text-base">
                  {editingParty
                    ? lang === 'ar'
                      ? `تعديل بطاقة (${editingParty.code})`
                      : `Modifier Fiche (${editingParty.code})`
                    : lang === 'ar'
                      ? 'حريف / فلاح جديد'
                      : 'Nouveau Client / Producteur'}
                </h3>
                <p className="text-[11px] text-violet-200/70">
                  {editingParty
                    ? lang === 'ar'
                      ? 'تحديث البطاقة دون دمجها مع أسماء متشابهة أخرى.'
                      : 'Mise à jour de la fiche sans fusionner avec d’autres homonymes.'
                    : lang === 'ar'
                      ? 'يحصل كل حريف على معرف وحيد CLI-xxx.'
                      : 'Chaque client reçoit un identifiant unique CLI-xxx.'}
                </p>
              </div>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-violet-300/70 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-3 bg-rose-500/15 border border-rose-400/30 rounded-xl text-xs text-rose-200 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-violet-200/80 mb-1">
                  {lang === 'ar' ? 'الاسم واللقب *' : 'Nom et Prénom *'}
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={lang === 'ar' ? 'مثال: الهادي الجماعي' : 'Ex: Hedi Jemai'}
                  className="w-full p-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                />
              </div>

              <div>
                <label className="block font-semibold text-violet-200/80 mb-1">
                  {lang === 'ar' ? 'رقم الهاتف' : 'Téléphone'}
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={lang === 'ar' ? 'مثال: 123 456 98 216+' : 'Ex: +216 98 123 456'}
                  className="w-full p-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                />
              </div>

              <div>
                <label className="block font-semibold text-violet-200/80 mb-1">
                  {lang === 'ar' ? 'ملاحظات / الجهة / الضيعة' : 'Notes / Région / Parcelles'}
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={lang === 'ar' ? 'مثال: أولاد الشامخ...' : 'Ex: Oulad Chamekh...'}
                  className="w-full p-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-violet-300/12">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-white/[0.06] hover:bg-white/[0.12] border border-violet-300/18 rounded-full text-violet-100 cursor-pointer"
                >
                  {lang === 'ar' ? 'إلغاء' : 'Annuler'}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="erp-pill-cta px-5 py-2 disabled:opacity-50 text-white rounded-full font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  {isSubmitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>
                    {editingParty
                      ? lang === 'ar'
                        ? 'حفظ التعديلات'
                        : 'Enregistrer les modifications'
                      : lang === 'ar'
                        ? 'تسجيل'
                        : 'Enregistrer'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
