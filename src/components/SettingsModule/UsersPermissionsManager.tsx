import React, { useState, useEffect, useCallback } from 'react';
import {
  Users,
  UserPlus,
  Shield,
  CheckCircle2,
  XCircle,
  Edit3,
  KeyRound,
  RefreshCw,
  X,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import { UserProfile } from '../../types/stock';
import { getCurrentAccessToken } from '../../lib/supabase';
import { Language } from '../../lib/i18n';
import {
  MODULE_PERMISSION_DESCRIPTORS,
  DEFAULT_OPERATOR_PERMISSIONS,
  ADMIN_FULL_PERMISSIONS,
  PermissionMatrix,
  ModuleKey,
  ActionKey,
} from '../../lib/permissions';

interface UsersPermissionsManagerProps {
  currentProfile: UserProfile;
  lang?: Language;
}

function normalizePermissionMatrix(raw: unknown): PermissionMatrix {
  if (!raw) return {};
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as PermissionMatrix)
        : {};
    } catch {
      return {};
    }
  }
  if (typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as PermissionMatrix;
  }
  return {};
}

function getActionLabel(act: { key: ActionKey; labelFr: string }, lang: Language): string {
  if (lang !== 'ar') return act.labelFr;
  switch (act.key) {
    case 'view':
      return 'عرض';
    case 'create':
      return 'إنشاء';
    case 'edit':
      return 'تعديل';
    case 'confirm':
      return 'تأكيد';
    case 'cancel':
      return 'إلغاء';
    case 'pay':
      return 'خلاص';
    case 'export':
      return 'تصدير';
    case 'admin':
      return 'إدارة';
    default:
      return act.labelFr;
  }
}

async function readApiJson(res: Response): Promise<{ data: any; errorMessage: string | null }> {
  const rawText = await res.text();
  let data: any = null;
  try {
    data = rawText ? JSON.parse(rawText) : null;
  } catch {
    data = null;
  }

  if (res.ok && data?.success) {
    return { data, errorMessage: null };
  }

  if (data?.error) {
    return { data, errorMessage: `[HTTP ${res.status}] ${data.error}` };
  }

  const trimmed = rawText.trim();
  const looksLikeHtml =
    trimmed.startsWith('<!doctype') ||
    trimmed.startsWith('<!DOCTYPE') ||
    trimmed.startsWith('<html');

  if (looksLikeHtml) {
    return {
      data: null,
      errorMessage: `[HTTP ${res.status}] L'endpoint /api/admin/users a renvoyé une page HTML au lieu de JSON (fonction serverless non exécutée ou interceptée par le routage).`,
    };
  }

  return {
    data,
    errorMessage: `[HTTP ${res.status}] ${trimmed.slice(0, 220) || res.statusText || 'Réponse serveur invalide.'}`,
  };
}

export const UsersPermissionsManager: React.FC<UsersPermissionsManagerProps> = ({
  currentProfile,
  lang = 'fr',
}) => {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Create Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newRole, setNewRole] = useState<'admin' | 'operateur'>('operateur');
  const [newPermissions, setNewPermissions] = useState<PermissionMatrix>(() =>
    JSON.parse(JSON.stringify(DEFAULT_OPERATOR_PERMISSIONS))
  );
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  // Edit Modal
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRole, setEditRole] = useState<'admin' | 'operateur'>('operateur');
  const [editIsActive, setEditIsActive] = useState(true);
  const [editPassword, setEditPassword] = useState('');
  const [editPermissions, setEditPermissions] = useState<PermissionMatrix>({});
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState('');

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const token = await getCurrentAccessToken();
      if (!token)
        throw new Error(
          lang === 'ar' ? 'انتهت الجلسة. يرجى إعادة تسجيل الدخول.' : 'Session expirée. Reconnectez-vous.'
        );
      const res = await fetch('/api/admin/users', {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      });
      const { data, errorMessage } = await readApiJson(res);
      if (errorMessage) {
        throw new Error(errorMessage);
      }
      const normalizedUsers = Array.isArray(data?.users)
        ? data.users.map((u: any) => ({
            ...u,
            permissions: normalizePermissionMatrix(u?.permissions),
          }))
        : [];
      setUsers(normalizedUsers);
    } catch (err: any) {
      setError(
        err?.message ||
          (lang === 'ar'
            ? 'تعذر تحميل حسابات المستخدمين.'
            : 'Erreur réseau lors du chargement des comptes.')
      );
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const toggleMatrixPermission = (
    matrix: PermissionMatrix,
    setter: React.Dispatch<React.SetStateAction<PermissionMatrix>>,
    modKey: ModuleKey,
    actKey: ActionKey
  ) => {
    const currentMod = matrix[modKey] || {};
    const nextVal = !currentMod[actKey];
    const updatedMod = { ...currentMod, [actKey]: nextVal };
    if (actKey !== 'view' && nextVal) {
      updatedMod.view = true;
    }
    if (actKey === 'view' && !nextVal) {
      Object.keys(updatedMod).forEach((k) => {
        updatedMod[k as ActionKey] = false;
      });
    }
    setter({ ...matrix, [modKey]: updatedMod });
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');
    if (newPassword.length < 8) {
      setCreateError(
        lang === 'ar'
          ? 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.'
          : 'Le mot de passe doit contenir au moins 8 caractères.'
      );
      return;
    }

    setCreating(true);
    try {
      const token = await getCurrentAccessToken();
      if (!token) throw new Error(lang === 'ar' ? 'انتهت الجلسة.' : 'Session expirée.');
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          email: newEmail.trim().toLowerCase(),
          password: newPassword,
          display_name: newDisplayName.trim(),
          username: (newUsername || newEmail.split('@')[0]).trim().toLowerCase(),
          phone: newPhone.trim() || undefined,
          role: newRole,
          is_active: true,
          permissions: newRole === 'admin' ? ADMIN_FULL_PERMISSIONS : newPermissions,
        }),
      });
      const { data, errorMessage } = await readApiJson(res);
      if (errorMessage) {
        throw new Error(errorMessage);
      }
      setShowCreateModal(false);
      setNewEmail('');
      setNewPassword('');
      setNewDisplayName('');
      setNewUsername('');
      setNewPhone('');
      setNewRole('operateur');
      setNewPermissions(JSON.parse(JSON.stringify(DEFAULT_OPERATOR_PERMISSIONS)));
      setSuccessMsg(
        lang === 'ar'
          ? `تم إنشاء الحساب وتفعيله بنجاح لـ ${data.user?.display_name || newDisplayName} (${data.user?.email || newEmail}).`
          : `Compte créé et lié avec succès pour ${data.user?.display_name || newDisplayName} (${data.user?.email || newEmail}).`
      );
      setTimeout(() => setSuccessMsg(''), 5000);
      await loadUsers();
    } catch (err: any) {
      setCreateError(
        err?.message || (lang === 'ar' ? 'تعذر إنشاء الحساب.' : 'Erreur lors de la création.')
      );
    } finally {
      setCreating(false);
    }
  };

  const openEditModal = (u: UserProfile) => {
    const normalizedPerms = normalizePermissionMatrix(u.permissions);
    setEditingUser(u);
    setEditDisplayName(u.display_name || '');
    setEditPhone(u.phone || '');
    setEditRole(u.role === 'admin' ? 'admin' : 'operateur');
    setEditIsActive(u.is_active !== false);
    setEditPassword('');
    setEditPermissions(
      Object.keys(normalizedPerms).length > 0
        ? JSON.parse(JSON.stringify(normalizedPerms))
        : JSON.parse(JSON.stringify(DEFAULT_OPERATOR_PERMISSIONS))
    );
    setEditError('');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setEditError('');
    if (editPassword && editPassword.length < 8) {
      setEditError(
        lang === 'ar'
          ? 'كلمة المرور الجديدة يجب أن تتكون من 8 أحرف على الأقل.'
          : 'Le nouveau mot de passe doit contenir au moins 8 caractères.'
      );
      return;
    }

    setSavingEdit(true);
    try {
      const token = await getCurrentAccessToken();
      if (!token) throw new Error(lang === 'ar' ? 'انتهت الجلسة.' : 'Session expirée.');
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          id: editingUser.id,
          display_name: editDisplayName.trim(),
          phone: editPhone.trim() || null,
          role: editRole,
          is_active: editIsActive,
          permissions: editRole === 'admin' ? ADMIN_FULL_PERMISSIONS : editPermissions,
          ...(editPassword ? { password: editPassword } : {}),
        }),
      });
      const { errorMessage } = await readApiJson(res);
      if (errorMessage) {
        throw new Error(errorMessage);
      }
      setEditingUser(null);
      setSuccessMsg(
        lang === 'ar'
          ? `تم تحديث الصلاحيات لـ ${editDisplayName}.`
          : `Droits mis à jour pour ${editDisplayName}.`
      );
      setTimeout(() => setSuccessMsg(''), 4000);
      await loadUsers();
    } catch (err: any) {
      setEditError(
        err?.message || (lang === 'ar' ? 'تعذر حفظ التعديلات.' : 'Erreur lors de la modification.')
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const renderPermissionMatrixEditor = (
    matrix: PermissionMatrix,
    setter: React.Dispatch<React.SetStateAction<PermissionMatrix>>
  ) => (
    <div className="border border-violet-300/15 rounded-2xl overflow-hidden divide-y divide-violet-300/10 bg-[#151126]/80">
      {MODULE_PERMISSION_DESCRIPTORS.map((mod) => {
        const modPerms = matrix[mod.key] || {};
        return (
          <div key={mod.key} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="font-bold text-white text-xs block">
                {lang === 'ar' ? mod.labelAr : mod.labelFr}
              </span>
              <span className="text-[10px] text-violet-300/65 font-arabic">
                {lang === 'ar' ? mod.labelFr : mod.labelAr}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {mod.actions.map((act) => {
                const checked = Boolean(modPerms[act.key]);
                return (
                  <label
                    key={act.key}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold cursor-pointer select-none transition ${
                      checked
                        ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-200'
                        : 'bg-white/[0.04] border-violet-300/15 text-violet-300/70 hover:border-violet-300/30'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleMatrixPermission(matrix, setter, mod.key, act.key)}
                      className="rounded accent-emerald-500"
                    />
                    <span>{getActionLabel(act, lang)}</span>
                  </label>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="erp-glass-card p-5 rounded-2xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-amber-500/15 border border-amber-400/25 text-amber-300 rounded-xl">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-white">
              {lang === 'ar'
                ? 'إدارة حسابات المستخدمين والصلاحيات'
                : 'Gestion des Comptes Utilisateurs & Permissions'}
            </h3>
            <p className="text-xs text-violet-200/70">
              {lang === 'ar'
                ? 'أنشئ حسابات المشغلين والمديرين واضبط صلاحيات كل وحدة بدقة.'
                : 'Créez des comptes opérateurs/administrateurs et configurez leurs droits par module.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadUsers}
            disabled={loading}
            className="p-2 bg-white/[0.06] hover:bg-white/[0.14] border border-violet-300/18 rounded-xl text-violet-200 hover:text-white cursor-pointer transition"
            title={lang === 'ar' ? 'تحديث القائمة' : 'Actualiser la liste'}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => {
              setCreateError('');
              setShowCreateModal(true);
            }}
            className="erp-pill-cta px-4 py-2 text-white rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <UserPlus className="w-4 h-4 text-amber-300" />
            <span>{lang === 'ar' ? 'مستخدم جديد' : 'Nouvel Utilisateur'}</span>
          </button>
        </div>
      </div>

      {successMsg && (
        <div className="p-3 bg-emerald-500/15 border border-emerald-400/25 text-emerald-200 rounded-xl text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {error && (
        <div className="p-4 bg-rose-500/15 border border-rose-400/30 text-rose-200 rounded-xl text-xs flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold block">
              {lang === 'ar' ? 'خطأ إداري :' : "Erreur d'administration :"}
            </span>
            <span>{error}</span>
          </div>
        </div>
      )}

      {/* Liste des utilisateurs */}
      <div className="erp-glass-surface rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs text-violet-200/75 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-amber-300" />
            <span>
              {lang === 'ar' ? 'جاري تحميل حسابات المنظومة...' : 'Chargement des comptes ERP...'}
            </span>
          </div>
        ) : users.length === 0 ? (
          <div className="p-8 text-center text-xs text-violet-300/55 italic">
            {lang === 'ar' ? 'لا يوجد أي حساب مستخدم.' : 'Aucun compte utilisateur trouvé.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className={`w-full text-xs ${lang === 'ar' ? 'text-right' : 'text-left'}`}>
              <thead className="bg-[#251f3f]/90 text-violet-200/80 font-bold border-b border-violet-300/12">
                <tr>
                  <th className="p-3.5">{lang === 'ar' ? 'الاسم والمعرف' : 'Nom & Identifiant'}</th>
                  <th className="p-3.5">{lang === 'ar' ? 'البريد الإلكتروني' : 'Email de connexion'}</th>
                  <th className="p-3.5">{lang === 'ar' ? 'الدور' : 'Rôle'}</th>
                  <th className="p-3.5">{lang === 'ar' ? 'الحالة' : 'Statut'}</th>
                  <th className="p-3.5">{lang === 'ar' ? 'الوحدات المسموح بها' : 'Modules Autorisés'}</th>
                  <th className={`p-3.5 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                    {lang === 'ar' ? 'الإجراءات' : 'Actions'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-violet-300/8">
                {users.map((u) => {
                  const isSelf = u.id === currentProfile.id;
                  const safePerms = normalizePermissionMatrix(u.permissions);
                  const enabledModulesCount =
                    u.role === 'admin'
                      ? MODULE_PERMISSION_DESCRIPTORS.length
                      : MODULE_PERMISSION_DESCRIPTORS.filter((m) => Boolean(safePerms[m.key]?.view))
                          .length;

                  return (
                    <tr key={u.id} className="hover:bg-violet-400/[0.06] transition-colors">
                      <td className="p-3.5">
                        <div className="font-bold text-white flex items-center gap-1.5">
                          <span>{u.display_name || u.username || 'Utilisateur'}</span>
                          {isSelf && (
                            <span className="text-[10px] px-2 py-0.5 bg-amber-500/15 border border-amber-400/25 text-amber-300 rounded-full font-bold">
                              {lang === 'ar' ? 'أنت' : 'Vous'}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] font-mono text-violet-300/65">
                          @{u.username || 'user'}
                        </span>
                      </td>
                      <td className="p-3.5 font-mono text-violet-200/80">{u.email || '—'}</td>
                      <td className="p-3.5">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold uppercase text-[10px] border ${
                            u.role === 'admin'
                              ? 'bg-violet-500/20 text-violet-200 border-violet-400/30'
                              : 'bg-sky-500/15 text-sky-300 border-sky-400/25'
                          }`}
                        >
                          <Shield className="w-3 h-3" />
                          {u.role === 'admin'
                            ? lang === 'ar'
                              ? 'مدير عام'
                              : 'Administrateur'
                            : lang === 'ar'
                              ? 'مشغّل'
                              : 'Opérateur'}
                        </span>
                      </td>
                      <td className="p-3.5">
                        {u.is_active ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/25 text-emerald-300 font-bold text-[10px]">
                            <CheckCircle2 className="w-3 h-3" />
                            {lang === 'ar' ? 'مفعّل' : 'Actif'}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-500/15 border border-rose-400/25 text-rose-300 font-bold text-[10px]">
                            <XCircle className="w-3 h-3" />
                            {lang === 'ar' ? 'معطّل' : 'Désactivé'}
                          </span>
                        )}
                      </td>
                      <td className="p-3.5 text-violet-200/80 font-medium">
                        {u.role === 'admin'
                          ? lang === 'ar'
                            ? `صلاحيات كاملة (${MODULE_PERMISSION_DESCRIPTORS.length}/${MODULE_PERMISSION_DESCRIPTORS.length})`
                            : `Accès intégral (${MODULE_PERMISSION_DESCRIPTORS.length}/${MODULE_PERMISSION_DESCRIPTORS.length} modules)`
                          : `${enabledModulesCount} / ${MODULE_PERMISSION_DESCRIPTORS.length} ${lang === 'ar' ? 'وحدة' : 'modules'}`}
                      </td>
                      <td className={`p-3.5 ${lang === 'ar' ? 'text-left' : 'text-right'}`}>
                        <button
                          type="button"
                          onClick={() => openEditModal(u)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-white/[0.06] hover:bg-white/[0.14] border border-violet-300/18 text-violet-100 rounded-full font-bold transition cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>{lang === 'ar' ? 'الصلاحيات والملف' : 'Droits & Profil'}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Création Utilisateur */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="erp-glass-surface rounded-3xl max-w-2xl w-full p-6 shadow-2xl my-auto max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-violet-300/12 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-amber-300" />
                <h3 className="text-base font-bold text-white">
                  {lang === 'ar' ? 'إنشاء حساب مستخدم جديد' : 'Créer un Compte Utilisateur'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 hover:bg-white/[0.1] rounded-xl text-violet-300/70 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {createError && (
              <div className="mb-4 p-3 bg-rose-500/15 border border-rose-400/30 rounded-xl text-xs text-rose-200 font-medium">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateUser} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-violet-200/80 mb-1">
                    {lang === 'ar' ? 'الاسم الكامل الظاهر *' : 'Nom complet affiché *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={newDisplayName}
                    onChange={(e) => setNewDisplayName(e.target.value)}
                    placeholder={lang === 'ar' ? 'مثال: أشرف بن صالح' : 'Ex: Achref Ben Salah'}
                    className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                  />
                </div>
                <div>
                  <label className="block font-bold text-violet-200/80 mb-1">
                    {lang === 'ar' ? 'اسم المستخدم (Username) *' : 'Identifiant court (Username) *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="achref"
                    className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl font-mono text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                  />
                </div>
                <div>
                  <label className="block font-bold text-violet-200/80 mb-1">
                    {lang === 'ar' ? 'البريد الإلكتروني (للدخول) *' : 'Adresse Email (Connexion) *'}
                  </label>
                  <input
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="employe@huileriejemai.tn"
                    className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                  />
                </div>
                <div>
                  <label className="block font-bold text-violet-200/80 mb-1">
                    {lang === 'ar'
                      ? 'كلمة المرور الأولية * (8 أحرف على الأقل)'
                      : 'Mot de passe initial * (min 8 car.)'}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl font-mono text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                  />
                </div>
                <div>
                  <label className="block font-bold text-violet-200/80 mb-1">
                    {lang === 'ar' ? 'الهاتف' : 'Téléphone'}
                  </label>
                  <input
                    type="text"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="+216 ..."
                    className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl font-mono text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                  />
                </div>
                <div>
                  <label className="block font-bold text-violet-200/80 mb-1">
                    {lang === 'ar' ? 'الدور العام *' : 'Rôle Global *'}
                  </label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as 'admin' | 'operateur')}
                    className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl font-bold text-white focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                  >
                    <option value="operateur">
                      {lang === 'ar'
                        ? 'مشغّل (صلاحيات مخصصة)'
                        : 'Opérateur (Permissions granulaires)'}
                    </option>
                    <option value="admin">
                      {lang === 'ar'
                        ? 'مدير عام (صلاحيات كاملة)'
                        : 'Administrateur (Accès complet)'}
                    </option>
                  </select>
                </div>
              </div>

              {newRole === 'operateur' && (
                <div>
                  <label className="block font-bold text-violet-100 mb-2">
                    {lang === 'ar'
                      ? 'جدول الصلاحيات حسب الوحدة والعملية'
                      : 'Matrice des Permissions par Module & Action'}
                  </label>
                  {renderPermissionMatrixEditor(newPermissions, setNewPermissions)}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-violet-300/12">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 bg-white/[0.06] hover:bg-white/[0.12] border border-violet-300/18 rounded-full font-semibold text-violet-100 cursor-pointer"
                >
                  {lang === 'ar' ? 'إلغاء' : 'Annuler'}
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="erp-pill-cta px-5 py-2 disabled:opacity-50 text-white rounded-full font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  {creating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{lang === 'ar' ? 'إنشاء الحساب' : 'Créer le Compte'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Modification Utilisateur & Permissions */}
      {editingUser && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="erp-glass-surface rounded-3xl max-w-2xl w-full p-6 shadow-2xl my-auto max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-violet-300/12 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-amber-300" />
                <div>
                  <h3 className="text-base font-bold text-white">
                    {lang === 'ar'
                      ? `تعديل حساب ${editingUser.display_name}`
                      : `Modifier ${editingUser.display_name}`}
                  </h3>
                  <span className="text-[11px] font-mono text-violet-300/70">{editingUser.email}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="p-1.5 hover:bg-white/[0.1] rounded-xl text-violet-300/70 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {editError && (
              <div className="mb-4 p-3 bg-rose-500/15 border border-rose-400/30 rounded-xl text-xs text-rose-200 font-medium">
                {editError}
              </div>
            )}

            <form onSubmit={handleSaveEdit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-violet-200/80 mb-1">
                    {lang === 'ar' ? 'الاسم الظاهر *' : 'Nom affiché *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={editDisplayName}
                    onChange={(e) => setEditDisplayName(e.target.value)}
                    className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                  />
                </div>
                <div>
                  <label className="block font-bold text-violet-200/80 mb-1">
                    {lang === 'ar' ? 'الهاتف' : 'Téléphone'}
                  </label>
                  <input
                    type="text"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl font-mono text-white focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                  />
                </div>
                <div>
                  <label className="block font-bold text-violet-200/80 mb-1">
                    {lang === 'ar' ? 'الدور' : 'Rôle'}
                  </label>
                  <select
                    value={editRole}
                    disabled={editingUser.id === currentProfile.id}
                    onChange={(e) => setEditRole(e.target.value as 'admin' | 'operateur')}
                    className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl font-bold text-white disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                  >
                    <option value="operateur">{lang === 'ar' ? 'مشغّل' : 'Opérateur'}</option>
                    <option value="admin">{lang === 'ar' ? 'مدير عام' : 'Administrateur'}</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-violet-200/80 mb-1">
                    {lang === 'ar'
                      ? 'تغيير كلمة المرور (اختياري)'
                      : 'Réinitialiser mot de passe (optionnel)'}
                  </label>
                  <input
                    type="password"
                    value={editPassword}
                    onChange={(e) => setEditPassword(e.target.value)}
                    placeholder={
                      lang === 'ar' ? 'اتركه فارغاً للإبقاء عليها' : 'Laisser vide pour ne pas changer'
                    }
                    className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl font-mono text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 font-bold text-violet-100 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editIsActive}
                  disabled={editingUser.id === currentProfile.id}
                  onChange={(e) => setEditIsActive(e.target.checked)}
                  className="rounded accent-emerald-500"
                />
                <span>
                  {lang === 'ar'
                    ? 'حساب مفعّل (مسموح له بتسجيل الدخول)'
                    : 'Compte actif (autorisé à se connecter)'}
                </span>
              </label>

              {editRole === 'operateur' && (
                <div>
                  <label className="block font-bold text-violet-100 mb-2">
                    {lang === 'ar'
                      ? 'الصلاحيات التفصيلية حسب الوحدة'
                      : 'Permissions Granulaires par Module'}
                  </label>
                  {renderPermissionMatrixEditor(editPermissions, setEditPermissions)}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-violet-300/12">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 bg-white/[0.06] hover:bg-white/[0.12] border border-violet-300/18 rounded-full font-semibold text-violet-100 cursor-pointer"
                >
                  {lang === 'ar' ? 'إلغاء' : 'Annuler'}
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-5 py-2 bg-emerald-600/90 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-full font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  {savingEdit && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{lang === 'ar' ? 'حفظ الصلاحيات' : 'Enregistrer les Droits'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
