import React, { useState } from 'react';
import { 
  Save, 
  RotateCcw, 
  Download, 
  Upload, 
  ShieldCheck, 
  AlertTriangle, 
  CheckCircle2, 
  Database, 
  Clock, 
  HardDrive,
  FileCode,
  FileCheck
} from 'lucide-react';
import { BackupSnapshot, AppSettings } from '../types';
import { Language } from '../lib/i18n';
import { getLocalTodayIsoDate } from '../lib/dateUtils';

interface BackupManagerProps {
  backups: BackupSnapshot[];
  onCreateBackup: (desc?: string) => BackupSnapshot;
  onRestoreSnapshot: (snapshotId: string) => void;
  onRestoreJSON: (jsonString: string) => void;
  onExportSQLiteScript: () => string;
  onExportFullErpJSON?: () => string;
  onResetData: () => void;
  settings: AppSettings;
  lang?: Language;
}

export const BackupManager: React.FC<BackupManagerProps> = ({
  backups,
  onCreateBackup,
  onRestoreSnapshot,
  onRestoreJSON,
  onExportSQLiteScript,
  onExportFullErpJSON,
  onResetData,
  settings,
  lang = 'fr'
}) => {
  const isAr = lang === 'ar';
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [customDesc, setCustomDesc] = useState('');
  const [confirmRestoreId, setConfirmRestoreId] = useState<string | null>(null);

  const handleManualBackup = () => {
    setErrorMsg('');
    try {
      const snap = onCreateBackup(customDesc.trim() || (isAr ? 'نسخة احتياطية يدوية' : 'Sauvegarde manuelle utilisateur'));
      setSuccessMsg(
        isAr
          ? `تم إنشاء النسخة الاحتياطية بنجاح: ${snap.nomFichier} (${snap.tailleKo} ك.ب)`
          : `Sauvegarde effectuée avec succès : ${snap.nomFichier} (${snap.tailleKo} Ko)`
      );
      setCustomDesc('');
    } catch (err: any) {
      setErrorMsg(err.message || (isAr ? 'خطأ أثناء النسخ الاحتياطي' : 'Erreur de sauvegarde'));
    }
  };

  const handleDownloadJSON = (snapshot: BackupSnapshot) => {
    const blob = new Blob([snapshot.donneesJSON], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = snapshot.nomFichier;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadSQLite = () => {
    const sql = onExportSQLiteScript();
    const blob = new Blob([sql], { type: 'application/sql' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `huilerie_jemai_dump_${getLocalTodayIsoDate()}.sql`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadFullErpJSON = () => {
    if (!onExportFullErpJSON) return;
    setErrorMsg('');
    try {
      const jsonStr = onExportFullErpJSON();
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const filename = `oliverpa_erp_full_backup_${getLocalTodayIsoDate()}.json`;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      setSuccessMsg(
        isAr
          ? `تم تصدير النسخة الشاملة لكل جداول المنظومة: ${filename}`
          : `Sauvegarde complète ERP exportée : ${filename}`
      );
    } catch (err: any) {
      setErrorMsg(err?.message || (isAr ? 'تعذر تصدير النسخة الشاملة.' : "Erreur d'export complet ERP."));
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg('');
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        onRestoreJSON(content);
        setSuccessMsg(
          isAr
            ? `تمت استعادة الملف '${file.name}' بنجاح بعد فحص سلامة البيانات.`
            : `Fichier '${file.name}' restauré avec succès après contrôle d'intégrité.`
        );
      } catch (err: any) {
        setErrorMsg(err.message || (isAr ? 'ملف غير صالح أو تالف.' : "Fichier invalide ou corrompu."));
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmRestore = (id: string) => {
    setErrorMsg('');
    try {
      onRestoreSnapshot(id);
      setSuccessMsg(
        isAr
          ? 'تمت استعادة النسخة الاحتياطية بنجاح مع إنشاء نسخة أمان مسبقة.'
          : "La sauvegarde a été restaurée avec succès ! Une copie de sécurité a été créée préalablement."
      );
      setConfirmRestoreId(null);
    } catch (err: any) {
      setErrorMsg(err.message || (isAr ? 'حدث خطأ أثناء الاستعادة' : "Erreur lors de la restauration"));
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Messages */}
      {successMsg && (
        <div className={`p-4 bg-emerald-500/15 ${isAr ? 'border-r-4 rounded-l-2xl' : 'border-l-4 rounded-r-2xl'} border-emerald-400 text-xs text-emerald-200 flex items-center justify-between border border-emerald-400/25`}>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg('')} className="text-emerald-200 hover:text-white font-bold cursor-pointer">×</button>
        </div>
      )}

      {errorMsg && (
        <div className={`p-4 bg-rose-500/15 ${isAr ? 'border-r-4 rounded-l-2xl' : 'border-l-4 rounded-r-2xl'} border-rose-400 text-xs text-rose-200 flex items-center justify-between border border-rose-400/25`}>
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button onClick={() => setErrorMsg('')} className="text-rose-200 hover:text-white font-bold cursor-pointer">×</button>
        </div>
      )}

      {/* Cartes d'action Sauvegarde & Sécurité */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        
        {/* Création de sauvegarde immédiate */}
        <div className="erp-glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-400/25 text-emerald-300 flex items-center justify-center">
              <Save className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">
                {isAr ? 'إنشاء نسخة احتياطية مؤرّخة' : 'Créer une Sauvegarde Horodatée'}
              </h3>
              <p className="text-xs text-violet-300/65">
                {isAr
                  ? 'لقطة كاملة لجميع الخزانات والحرفاء والحركات وسجل المراجعة'
                  : 'Instantané complet de toutes les cuves, clients, mouvements et audits'}
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-violet-200/80 mb-1">
              {isAr ? 'وصف أو عنوان النسخة الاحتياطية (اختياري)' : 'Description / Libellé de la sauvegarde (Facultatif)'}
            </label>
            <input
              type="text"
              placeholder={isAr ? 'مثال: نهاية اليوم، قبل الجرد الشهري...' : 'ex: Fin de journée, avant inventaire mensuel...'}
              value={customDesc}
              onChange={(e) => setCustomDesc(e.target.value)}
              className="w-full px-3 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs text-white placeholder-violet-300/40 focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              onClick={handleManualBackup}
              className="px-4 py-2 bg-emerald-600/90 hover:bg-emerald-500 text-white rounded-full text-xs font-bold shadow-xs transition active:scale-95 cursor-pointer flex items-center gap-1.5"
            >
              <Save className="w-4 h-4" />
              <span>{isAr ? 'حفظ نسخة الآن' : 'Sauvegarder Maintenant'}</span>
            </button>

            <button
              onClick={handleDownloadSQLite}
              className="px-4 py-2 border border-violet-300/18 bg-white/[0.06] hover:bg-white/[0.12] text-violet-100 rounded-full text-xs font-semibold cursor-pointer flex items-center gap-1.5 transition"
              title={isAr ? 'توليد ملف تصدير SQL متوافق مع SQLite 3.x' : "Génère un script d'export SQL compatible avec SQLite 3.x"}
            >
              <FileCode className="w-4 h-4 text-emerald-300" />
              <span>{isAr ? 'تصدير سكريبت SQL (.sql)' : 'Exporter Script SQLite (.sql)'}</span>
            </button>

            {onExportFullErpJSON && (
              <button
                onClick={handleDownloadFullErpJSON}
                className="px-4 py-2 border border-amber-400/30 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 rounded-full text-xs font-bold cursor-pointer flex items-center gap-1.5 transition"
                title={
                  isAr
                    ? 'تصدير شامل للاستقبال، العصر، المعاجن، المبيعات، المشتريات، المالية والموظفين'
                    : 'Export JSON complet : stock, réceptions, trituration, malaxeurs, ventes, achats, finances & RH'
                }
              >
                <Download className="w-4 h-4 text-amber-300" />
                <span>
                  {isAr ? 'تصدير نسخة شاملة لكل المنظومة (.json)' : 'Exporter Backup Complet ERP (.json)'}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Restauration depuis un fichier externe */}
        <div className="erp-glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/25 text-amber-300 flex items-center justify-center">
              <Upload className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">
                {isAr ? 'استعادة نسخة احتياطية خارجية' : 'Restaurer une Sauvegarde Externe'}
              </h3>
              <p className="text-xs text-violet-300/65">
                {isAr
                  ? 'فحص دقيق لسلامة البيانات قبل التطبيق مع نسخة أمان تلقائية'
                  : 'Contrôle d\'intégrité strict avant application avec copie de secours automatique'}
              </p>
            </div>
          </div>

          <p className="text-xs text-violet-200/75">
            {isAr
              ? 'اختر ملف JSON احتياطي تم تصديره مسبقاً. يتحقق النظام من مطابقة كل جدول لضمان عدم فقدان أي بيانات.'
              : 'Sélectionnez un fichier JSON de sauvegarde précédemment exporté. Le système vérifie la conformité de chaque table et garantit qu\'aucune donnée n\'est perdue.'}
          </p>

          <label className="inline-flex items-center gap-2 px-4 py-2 border border-amber-400/30 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 rounded-full text-xs font-bold cursor-pointer transition">
            <Upload className="w-4 h-4 text-amber-300" />
            <span>{isAr ? 'تحميل ملف نسخة احتياطية (.json)' : 'Charger un fichier de sauvegarde (.json)'}</span>
            <input
              type="file"
              accept=".json"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        </div>

      </div>

      {/* Emplacements & Chemins de Données */}
      <div className="erp-glass-card rounded-2xl p-4 text-xs space-y-2.5">
        <h4 className="font-bold text-white flex items-center gap-2">
          <HardDrive className="w-4 h-4 text-violet-300" />
          {isAr ? 'أماكن ومسارات حفظ البيانات' : 'Emplacements et Chemins des Données'}
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-violet-200/80">
          <div>
            <span className="font-bold text-violet-100">
              {isAr ? 'التخزين المحلي الفوري:' : 'Stockage de Travail Actuel :'}
            </span>
            <div className="font-mono text-[11px] bg-[#151126]/80 p-2.5 rounded-xl border border-violet-300/12 mt-1 text-violet-200">
              {isAr
                ? 'المتصفح المحلي (IndexedDB / LocalStorage) • مزامنة فورية'
                : 'Navigateur local (IndexedDB / LocalStorage) • Synchronisé en temps réel'}
            </div>
          </div>
          <div>
            <span className="font-bold text-violet-100">
              {isAr ? 'تطبيق سطح المكتب Windows 11:' : 'Application Desktop Windows 11 :'}
            </span>
            <div className="font-mono text-[11px] bg-[#151126]/80 p-2.5 rounded-xl border border-violet-300/12 mt-1 text-violet-200" dir="ltr">
              %USERPROFILE%\Documents\HuilerieJemai\huilerie_jemai.db
            </div>
          </div>
        </div>
      </div>

      {/* Historique Tournant des Sauvegardes Disponibles */}
      <div className="erp-glass-surface rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-violet-300/12">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-violet-300" />
              {isAr
                ? `سجل النسخ الاحتياطية التلقائية واليدوية (${backups.length})`
                : `Historique des Sauvegardes Automatiques et Manuelles (${backups.length})`}
            </h3>
            <p className="text-xs text-violet-300/65 mt-0.5">
              {isAr
                ? 'كل نسخة تم التحقق من سلامتها وجاهزة للاستعادة الفورية'
                : 'Chaque sauvegarde est vérifiée et prête pour une restauration instantanée'}
            </p>
          </div>
        </div>

        <div className="divide-y divide-violet-300/10">
          {backups.map(snap => {
            const isConfirming = confirmRestoreId === snap.id;

            return (
              <div key={snap.id} className="py-3.5 flex flex-wrap items-center justify-between gap-4 hover:bg-violet-400/[0.06] px-2.5 rounded-xl transition">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-xl bg-white/[0.08] border border-violet-300/15 flex items-center justify-center text-violet-200 shrink-0">
                    <Database className="w-4 h-4 text-violet-300" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-xs text-white">{snap.nomFichier}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/[0.08] text-violet-200 border border-violet-300/15">
                        {snap.tailleKo} {isAr ? 'ك.ب' : 'Ko'}
                      </span>
                    </div>
                    <div className="text-xs text-violet-100 mt-0.5 font-medium">
                      {snap.description}
                    </div>
                    <div className="text-[11px] text-violet-300/55 mt-0.5 font-mono">
                      {new Date(snap.date).toLocaleString(isAr ? 'ar-TN' : 'fr-FR')} &bull;{' '}
                      {isAr
                        ? `${snap.nbCuves} خزانات، ${snap.nbClients} حرفاء، ${snap.nbMouvements} حركة`
                        : `${snap.nbCuves} cuves, ${snap.nbClients} clients, ${snap.nbMouvements} mouvements`}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleDownloadJSON(snap)}
                    className="px-3 py-1.5 bg-white/[0.06] hover:bg-white/[0.12] border border-violet-300/18 rounded-full text-violet-100 text-xs font-semibold flex items-center gap-1 cursor-pointer transition"
                    title={isAr ? 'تحميل ملف JSON على جهازك' : "Télécharger le fichier JSON sur votre ordinateur"}
                  >
                    <Download className="w-3.5 h-3.5 text-violet-300" />
                    <span>{isAr ? 'تحميل' : 'Télécharger'}</span>
                  </button>

                  {isConfirming ? (
                    <div className="flex items-center gap-1.5 bg-rose-500/15 p-1.5 rounded-full border border-rose-400/25">
                      <span className="text-xs text-rose-200 font-bold px-1.5">
                        {isAr ? 'تأكيد؟' : 'Confirmer ?'}
                      </span>
                      <button
                        onClick={() => handleConfirmRestore(snap.id)}
                        className="px-2.5 py-1 bg-rose-600/90 text-white rounded-full text-[11px] font-bold hover:bg-rose-500 cursor-pointer"
                      >
                        {isAr ? 'نعم، استعادة' : 'Oui, Restaurer'}
                      </button>
                      <button
                        onClick={() => setConfirmRestoreId(null)}
                        className="px-2.5 py-1 bg-white/[0.08] text-violet-100 rounded-full text-[11px] cursor-pointer"
                      >
                        {isAr ? 'إلغاء' : 'Annuler'}
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setConfirmRestoreId(snap.id)}
                      className="px-3.5 py-1.5 border border-amber-400/30 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 rounded-full text-xs font-bold flex items-center gap-1 cursor-pointer transition"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-amber-300" />
                      <span>{isAr ? 'استعادة' : 'Restaurer'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

    </div>
  );
};
