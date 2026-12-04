import React, { useState, useRef, useEffect } from 'react';
import {
  Settings as SettingsIcon,
  Save,
  Shield,
  CheckCircle2,
  Upload,
  Image as ImageIcon,
  Users,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import { AppSettings, UserProfile } from '../../types/stock';
import { AuditLog } from '../../types/production';
import { Language } from '../../lib/i18n';
import {
  DEFAULT_APP_SETTINGS,
  OIL_KG_TO_LITRES_FACTOR,
  saveLiveAppSettings,
  uploadCompanyLogo,
} from '../../lib/supabase';
import { canPerformAction } from '../../lib/permissions';
import { sanitizeSafeUrl } from '../../lib/sanitize';
import { UsersPermissionsManager } from './UsersPermissionsManager';

function safeText(val: unknown, fallback: string = '-'): string {
  if (val === null || val === undefined || val === '') return fallback;
  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
    return String(val);
  }
  try {
    return JSON.stringify(val);
  } catch {
    return fallback;
  }
}

function formatTimestampSafe(ts: unknown): string {
  if (!ts) return '-';
  const dt = new Date(String(ts));
  if (Number.isNaN(dt.getTime())) return safeText(ts);
  return dt.toLocaleString('fr-TN');
}

interface SettingsViewProps {
  settings: AppSettings;
  currentProfile: UserProfile;
  isOnline: boolean;
  auditLogs: AuditLog[];
  lang: Language;
  onSaveSettings: (updated: AppSettings) => void;
  onSyncSupabase: () => void;
}

type SettingsTab = 'COMPANY' | 'USERS';

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  currentProfile,
  auditLogs,
  lang,
  onSaveSettings,
}) => {
  const safeSettings: AppSettings = settings || DEFAULT_APP_SETTINGS;
  const safeSettingsJson =
    safeSettings.settings_json && typeof safeSettings.settings_json === 'object'
      ? safeSettings.settings_json
      : {};
  const safeAuditLogs: AuditLog[] = Array.isArray(auditLogs) ? auditLogs : [];

  const canEditSettings = canPerformAction(currentProfile, 'SETTINGS', 'edit');
  const canAdminSettings = canPerformAction(currentProfile, 'SETTINGS', 'admin');

  const [activeTab, setActiveTab] = useState<SettingsTab>('COMPANY');

  const [companyName, setCompanyName] = useState(safeSettings.company_name || '');
  const [arabicSubtitle, setArabicSubtitle] = useState(safeSettings.arabic_subtitle || '');
  const [phone, setPhone] = useState(safeSettings.phone || '');
  const [address, setAddress] = useState(safeSettings.address || '');
  const [email, setEmail] = useState(
    safeSettings.email || safeText(safeSettingsJson.email, '')
  );
  const [website, setWebsite] = useState(
    safeSettings.website || safeText(safeSettingsJson.website, '')
  );
  const [threshold, setThreshold] = useState(Number(safeSettings.threshold) || 85);
  const [defaultFeeRate, setDefaultFeeRate] = useState(
    Number(safeSettings.default_milling_fee_per_kg) || 0.2
  );
  const [logoUrl, setLogoUrl] = useState<string | null>(safeSettings.logo_url || null);

  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!settings) return;
    const jsonObj =
      settings.settings_json && typeof settings.settings_json === 'object'
        ? settings.settings_json
        : {};
    setCompanyName(settings.company_name || '');
    setArabicSubtitle(settings.arabic_subtitle || '');
    setPhone(settings.phone || '');
    setAddress(settings.address || '');
    setEmail(settings.email || safeText(jsonObj.email, ''));
    setWebsite(settings.website || safeText(jsonObj.website, ''));
    setThreshold(Number(settings.threshold) || 85);
    setDefaultFeeRate(Number(settings.default_milling_fee_per_kg) || 0.2);
    setLogoUrl(settings.logo_url || null);
  }, [settings]);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setUploadingLogo(true);
    try {
      const publicUrl = await uploadCompanyLogo(file);
      setLogoUrl(publicUrl);
      onSaveSettings({ ...settings, logo_url: publicUrl });
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          (lang === 'ar' ? 'تعذر تحميل الشعار.' : "Erreur lors de l'upload du logo.")
      );
    } finally {
      setUploadingLogo(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditSettings) return;
    setErrorMsg('');
    setSaving(true);
    try {
      const saved = await saveLiveAppSettings({
        id: safeSettings.id,
        company_name: companyName.trim(),
        arabic_subtitle: arabicSubtitle.trim(),
        phone: phone.trim(),
        address: address.trim(),
        email: email.trim(),
        website: website.trim(),
        threshold: Number(threshold),
        default_milling_fee_per_kg: Number(defaultFeeRate),
        logo_url: logoUrl,
        settings_json: {
          ...safeSettingsJson,
          email: email.trim(),
          website: website.trim(),
          threshold: Number(threshold),
          alertSeuilRemplissage: Number(threshold),
          default_milling_fee_per_kg: Number(defaultFeeRate),
        },
      });
      onSaveSettings(saved);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          (lang === 'ar'
            ? 'تعذر حفظ الإعدادات.'
            : 'Erreur lors de la sauvegarde des paramètres.')
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Navigation Onglets Paramètres */}
      <div className="flex flex-wrap gap-2 border-b border-violet-300/12 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('COMPANY')}
          className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
            activeTab === 'COMPANY'
              ? 'erp-pill-cta text-white'
              : 'bg-white/[0.06] border border-violet-300/15 text-violet-200/80 hover:text-white hover:bg-white/[0.12]'
          }`}
        >
          <SettingsIcon className="w-4 h-4" />
          <span>{lang === 'ar' ? 'المعصرة والشعار' : 'Entreprise, Logo & Audit'}</span>
        </button>

        {canAdminSettings && (
          <button
            type="button"
            onClick={() => setActiveTab('USERS')}
            className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
              activeTab === 'USERS'
                ? 'erp-pill-cta text-white'
                : 'bg-white/[0.06] border border-violet-300/15 text-violet-200/80 hover:text-white hover:bg-white/[0.12]'
            }`}
          >
            <Users className="w-4 h-4 text-amber-300" />
            <span>{lang === 'ar' ? 'المستخدمون والصلاحيات' : 'Utilisateurs & Permissions'}</span>
          </button>
        )}
      </div>

      {activeTab === 'COMPANY' && (
        <div className="space-y-6">

          {errorMsg && (
            <div className="p-3 bg-rose-500/15 border border-rose-400/30 text-rose-200 rounded-xl text-xs font-bold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Logo Officiel de l'Huilerie */}
          <div className="erp-glass-card p-6 rounded-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-violet-300/12 pb-3">
              <div className="flex items-center gap-2.5">
                <ImageIcon className="w-5 h-5 text-amber-300" />
                <div>
                  <h3 className="font-bold text-sm text-white">
                    {lang === 'ar' ? 'الشعار الرسمي للمعصرة' : "Logo Officiel de l'Entreprise"}
                  </h3>
                  <p className="text-xs text-violet-200/70">
                    {lang === 'ar'
                      ? 'يظهر في الشريط العلوي وعلى جميع الوصولات والمطبوعات (A4 والتذاكر).'
                      : 'Affiché dans la barre supérieure et sur tous les bons imprimables (A4 & Cuverie).'}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-5">
              <div className="w-24 h-24 rounded-2xl border-2 border-dashed border-violet-300/30 bg-white/95 flex items-center justify-center overflow-hidden shrink-0">
                {sanitizeSafeUrl(logoUrl) ? (
                  <img src={sanitizeSafeUrl(logoUrl) as string} alt="Logo Huilerie" className="w-full h-full object-contain p-1.5" />
                ) : (
                  <ImageIcon className="w-8 h-8 text-violet-400" />
                )}
              </div>

              <div className="space-y-2 text-xs">
                <p className="text-violet-200/80">
                  {lang === 'ar' ? (
                    <>
                      الصيغ المقبولة: <strong className="text-white">PNG, JPG, WEBP</strong> (الحد الأقصى 3 ميغابايت) محفوظة بأمان على السحابة.
                    </>
                  ) : (
                    <>
                      Formats acceptés : <strong className="text-white">PNG, JPG, WEBP</strong> (max 3 Mo). Stockage cloud sécurisé.
                    </>
                  )}
                </p>
                {canEditSettings && (
                  <div className="flex items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleLogoUpload}
                      className="hidden"
                      id="company-logo-upload"
                    />
                    <label
                      htmlFor="company-logo-upload"
                      className="inline-flex items-center gap-2 px-4 py-2 bg-amber-500/90 hover:bg-amber-400 text-slate-950 font-bold rounded-full cursor-pointer shadow-md transition"
                    >
                      {uploadingLogo ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Upload className="w-4 h-4" />
                      )}
                      <span>
                        {uploadingLogo
                          ? lang === 'ar'
                            ? 'جاري الرفع...'
                            : 'Téléversement...'
                          : lang === 'ar'
                            ? 'اختيار ورفع الشعار'
                            : 'Choisir & Téléverser un Logo'}
                      </span>
                    </label>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Formulaire Paramètres Entreprise */}
          <div className="erp-glass-card p-6 rounded-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-violet-300/12 pb-3">
              <div className="flex items-center gap-2.5">
                <SettingsIcon className="w-5 h-5 text-violet-300" />
                <h3 className="font-bold text-sm text-white">
                  {lang === 'ar'
                    ? 'هوية المؤسسة وضوابط التشغيل'
                    : "Identité de l'Établissement & Règles Métier"}
                </h3>
              </div>
              {savedSuccess && (
                <span className="text-xs font-bold text-emerald-300 flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" />
                  {lang === 'ar' ? 'تم الحفظ بنجاح!' : 'Enregistré avec succès !'}
                </span>
              )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-violet-200/80 mb-1">
                    {lang === 'ar' ? 'الاسم الرسمي للمعصرة *' : 'Nom Officiel de la Huilerie *'}
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!canEditSettings}
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="w-full p-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl font-bold text-white disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-violet-200/80 mb-1">
                    {lang === 'ar' ? 'العنوان الفرعي بالعربية *' : 'Sous-titre en Arabe *'}
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    required
                    disabled={!canEditSettings}
                    value={arabicSubtitle}
                    onChange={(e) => setArabicSubtitle(e.target.value)}
                    className="w-full p-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl font-arabic font-bold text-amber-200 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-violet-200/80 mb-1">
                    {lang === 'ar' ? 'هاتف التواصل' : 'Téléphone de Contact'}
                  </label>
                  <input
                    type="text"
                    disabled={!canEditSettings}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full p-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl font-mono text-white disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-violet-200/80 mb-1">
                    {lang === 'ar' ? 'العنوان والجهة' : 'Adresse & Localité'}
                  </label>
                  <input
                    type="text"
                    disabled={!canEditSettings}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full p-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-white disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-violet-200/80 mb-1">
                    {lang === 'ar' ? 'البريد الإلكتروني المهني' : 'Adresse E-mail'}
                  </label>
                  <input
                    type="email"
                    disabled={!canEditSettings}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="contact@exemple.tn"
                    className="w-full p-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl font-mono text-white placeholder-violet-300/40 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-violet-200/80 mb-1">
                    {lang === 'ar' ? 'الموقع الإلكتروني' : 'Site Web'}
                  </label>
                  <input
                    type="text"
                    disabled={!canEditSettings}
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="www.exemple.tn"
                    className="w-full p-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl font-mono text-white placeholder-violet-300/40 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                  />
                </div>
              </div>

              <div className="p-4 bg-[#151126]/80 rounded-2xl border border-violet-300/12 space-y-3">
                <h4 className="font-bold text-violet-200 uppercase tracking-wider text-[11px]">
                  {lang === 'ar' ? 'الإعدادات الفنية والتسعيرات' : 'Paramètres Techniques & Tarifs'}
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block font-semibold text-violet-300/75 mb-1">
                      {lang === 'ar' ? 'عتبة تنبيه الخزان (%)' : "Seuil d'Alerte Cuve (%)"}
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min="50"
                        max="98"
                        disabled={!canEditSettings}
                        value={threshold}
                        onChange={(e) => setThreshold(Number(e.target.value))}
                        className="w-full p-2.5 pr-7 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl font-mono font-bold text-white disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-violet-300/60 font-bold">
                        %
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-violet-300/75 mb-1">
                      {lang === 'ar' ? 'معامل التحويل القياسي للزيت' : 'Conversion Fixe Trituration'}
                    </label>
                    <div className="w-full p-2.5 bg-amber-500/10 border border-amber-400/25 rounded-xl font-mono font-bold text-amber-200">
                      {lang === 'ar'
                        ? `1 كغ = ${OIL_KG_TO_LITRES_FACTOR} ل`
                        : `1 KG = ${OIL_KG_TO_LITRES_FACTOR} L (Fixe)`}
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-violet-300/75 mb-1">
                      {lang === 'ar'
                        ? 'تعريفة العصر الافتراضية / كغ (د.ت)'
                        : 'Tarif Trituration Défaut / KG (TND)'}
                    </label>
                    <input
                      type="number"
                      step="0.005"
                      min="0.01"
                      disabled={!canEditSettings}
                      value={defaultFeeRate}
                      onChange={(e) => setDefaultFeeRate(Number(e.target.value))}
                      className="w-full p-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl font-mono font-bold text-white disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
                    />
                  </div>
                </div>
              </div>

              {canEditSettings && (
                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="erp-pill-cta px-6 py-2.5 disabled:opacity-50 text-white rounded-full font-bold flex items-center gap-2 cursor-pointer"
                  >
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    <span>
                      {lang === 'ar' ? 'حفظ الإعدادات' : 'Enregistrer les Paramètres'}
                    </span>
                  </button>
                </div>
              )}
            </form>
          </div>

          {/* Journal d'Audit */}
          <div className="erp-glass-surface p-6 rounded-2xl space-y-4">
            <div className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-amber-300" />
              <h3 className="font-bold text-sm text-white">
                {lang === 'ar' ? 'سجل التدقيق والمتابعة' : "Journal d'Audit & Traçabilité"}
              </h3>
            </div>

            <div className="border border-violet-300/12 rounded-2xl overflow-hidden max-h-60 overflow-y-auto">
              <table className={`w-full text-xs ${lang === 'ar' ? 'text-right' : 'text-left'}`}>
                <thead className="bg-[#251f3f]/95 text-violet-200/80 border-b border-violet-300/12 sticky top-0">
                  <tr>
                    <th className="p-2.5">{lang === 'ar' ? 'التاريخ والساعة' : 'Date & Heure'}</th>
                    <th className="p-2.5">{lang === 'ar' ? 'المستخدم' : 'Utilisateur'}</th>
                    <th className="p-2.5">{lang === 'ar' ? 'الوحدة' : 'Module'}</th>
                    <th className="p-2.5">{lang === 'ar' ? 'العملية والتفاصيل' : 'Action & Détails'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-violet-300/8">
                  {safeAuditLogs.length > 0 ? (
                    safeAuditLogs.map((log, idx) => (
                      <tr key={log?.id || `audit-${idx}`} className="hover:bg-violet-400/[0.06] transition-colors">
                        <td className="p-2.5 font-mono text-violet-300/70 text-[11px]">
                          {formatTimestampSafe(log?.timestamp)}
                        </td>
                        <td className="p-2.5 font-semibold text-white">{safeText(log?.user, 'Système')}</td>
                        <td className="p-2.5 text-violet-200/75">{safeText(log?.module)}</td>
                        <td className="p-2.5 text-violet-100">
                          <strong className="text-amber-300">{safeText(log?.action)}</strong>:{' '}
                          {safeText(log?.details, '')}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={4} className="p-4 text-center text-violet-300/55 italic">
                        {lang === 'ar'
                          ? 'لم تُسجّل أي عملية تدقيق حتى الآن.'
                          : "Aucune action d'audit consignée pour le moment."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'USERS' && canAdminSettings && (
        <UsersPermissionsManager currentProfile={currentProfile} lang={lang} />
      )}
    </div>
  );
};
