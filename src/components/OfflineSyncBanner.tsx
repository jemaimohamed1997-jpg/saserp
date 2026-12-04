import React, { useState } from 'react';
import {
  WifiOff,
  RefreshCw,
  Clock,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Trash2,
  RotateCcw,
} from 'lucide-react';
import { OfflineQueueItem } from '../lib/offlineQueue';
import { Language } from '../lib/i18n';

interface OfflineSyncBannerProps {
  browserOnline: boolean;
  queue: OfflineQueueItem[];
  isSyncing: boolean;
  cachedAt?: string | null;
  lang?: Language;
  onSyncAll: () => void;
  onRetryItem: (itemId: string) => void;
  onRemoveItem: (itemId: string) => void;
}

const ACTION_LABELS_FR: Record<string, string> = {
  CREATE_PARTY: 'Nouveau Client',
  CREATE_OLIVE_RECEPTION: 'Réception Olives',
  CREATE_GRIGNON_SALE: 'Vente Grignons',
  CREATE_SALES_VOUCHER: 'Bon de Vente',
  CREATE_PURCHASE: 'Achat Huilerie',
  CREATE_EXPENSE: 'Dépense Caisse',
};

const ACTION_LABELS_AR: Record<string, string> = {
  CREATE_PARTY: 'حريف جديد',
  CREATE_OLIVE_RECEPTION: 'استلام زيتون',
  CREATE_GRIGNON_SALE: 'بيع فيتورة',
  CREATE_SALES_VOUCHER: 'وصل بيع',
  CREATE_PURCHASE: 'عملية شراء',
  CREATE_EXPENSE: 'مصروف صندوق',
};

export const OfflineSyncBanner: React.FC<OfflineSyncBannerProps> = ({
  browserOnline,
  queue,
  isSyncing,
  cachedAt,
  lang = 'fr',
  onSyncAll,
  onRetryItem,
  onRemoveItem,
}) => {
  const [expanded, setExpanded] = useState(false);

  const failedCount = queue.filter((q) => q.status === 'FAILED').length;
  const pendingCount = queue.length;
  const actionLabels = lang === 'ar' ? ACTION_LABELS_AR : ACTION_LABELS_FR;

  // Hide completely when online and nothing in queue
  if (browserOnline && pendingCount === 0) {
    return null;
  }

  return (
    <div className="no-print mb-4 rounded-2xl border overflow-hidden erp-glass-card border-violet-300/15">
      <div
        className={`px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs ${
          !browserOnline
            ? 'bg-violet-950/50 text-violet-100'
            : failedCount > 0
            ? 'bg-rose-500/15 text-rose-100'
            : 'bg-amber-500/15 text-amber-100'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {!browserOnline ? (
            <WifiOff className="w-4 h-4 text-violet-300 shrink-0" />
          ) : failedCount > 0 ? (
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <Clock className="w-4 h-4 text-amber-300 shrink-0" />
          )}

          <div className="min-w-0">
            <span className="font-bold block">
              {!browserOnline
                ? lang === 'ar'
                  ? 'وضع العمل دون إنترنت مُفعّل — يمكنك المتابعة والتسجيل محلياً'
                  : 'Mode Hors-Ligne actif — Consultation & saisie locale activées'
                : failedCount > 0
                ? lang === 'ar'
                  ? `تعذّر مزامنة ${failedCount} عملية مسجلة محلياً`
                  : `${failedCount} opération(s) hors-ligne en échec de synchronisation`
                : lang === 'ar'
                ? `${pendingCount} عملية مسجلة محلياً في انتظار المزامنة`
                : `${pendingCount} opération(s) hors-ligne en attente de synchronisation`}
            </span>
            <span className="text-[11px] opacity-80 block">
              {!browserOnline
                ? lang === 'ar'
                  ? `يتم حفظ العمليات الجديدة محلياً (${pendingCount} في الانتظار)${
                      cachedAt ? ` · آخر نسخة بتاريخ ${new Date(cachedAt).toLocaleString('fr-TN')}` : ''
                    }.`
                  : `Les nouveaux clients, réceptions, ventes grignons, achats et dépenses sont mis en file (${pendingCount} en attente)${
                      cachedAt
                        ? ` · Cache du ${new Date(cachedAt).toLocaleString('fr-TN')}`
                        : ''
                    }.`
                : lang === 'ar'
                ? 'تم استرجاع الاتصال: يمكنك الآن مزامنة العمليات المحفوظة.'
                : 'Connexion rétablie : vous pouvez synchroniser la file vers le serveur.'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {browserOnline && pendingCount > 0 && (
            <button
              type="button"
              disabled={isSyncing}
              onClick={onSyncAll}
              className="px-3 py-1.5 bg-emerald-600/90 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>
                {isSyncing
                  ? lang === 'ar'
                    ? 'جاري المزامنة...'
                    : 'Synchronisation...'
                  : lang === 'ar'
                  ? 'مزامنة الآن'
                  : 'Synchroniser'}
              </span>
            </button>
          )}

          {pendingCount > 0 && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold border border-violet-300/20 bg-white/[0.06] text-violet-100 hover:bg-white/[0.12] flex items-center gap-1 cursor-pointer transition"
            >
              <span>{lang === 'ar' ? `قائمة الانتظار (${pendingCount})` : `File (${pendingCount})`}</span>
              {expanded ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      {expanded && pendingCount > 0 && (
        <div className="divide-y divide-violet-300/10 bg-[#181429]/80 text-xs max-h-64 overflow-y-auto">
          {queue.map((item) => (
            <div
              key={item.id}
              className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 hover:bg-violet-400/[0.06]"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-1.5 py-0.5 rounded bg-violet-500/15 border border-violet-400/25 font-mono text-[10px] font-bold text-violet-200">
                    {actionLabels[item.type] || item.type}
                  </span>
                  <span className="font-bold text-violet-50">{item.summary}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                      item.status === 'FAILED'
                        ? 'bg-rose-500/20 text-rose-200 border border-rose-400/30'
                        : item.status === 'SYNCING'
                        ? 'bg-sky-500/20 text-sky-200 border border-sky-400/30'
                        : 'bg-amber-500/20 text-amber-200 border border-amber-400/30'
                    }`}
                  >
                    {item.status === 'FAILED'
                      ? lang === 'ar'
                        ? 'فشل'
                        : 'Échec'
                      : item.status === 'SYNCING'
                      ? lang === 'ar'
                        ? 'جاري الإرسال...'
                        : 'Envoi...'
                      : lang === 'ar'
                      ? 'في الانتظار'
                      : 'En attente'}
                  </span>
                </div>
                <span className="text-[10px] text-violet-300/65 font-mono block mt-0.5">
                  {lang === 'ar'
                    ? `سُجّل في ${new Date(item.createdAt).toLocaleString('fr-TN')} بواسطة ${item.operator}`
                    : `Saisi le ${new Date(item.createdAt).toLocaleString('fr-TN')} par ${item.operator}`}
                  {item.lastError
                    ? lang === 'ar'
                      ? ` · خطأ: ${item.lastError}`
                      : ` · Erreur: ${item.lastError}`
                    : ''}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {browserOnline && item.status !== 'SYNCING' && (
                  <button
                    type="button"
                    disabled={isSyncing}
                    onClick={() => onRetryItem(item.id)}
                    className="px-2 py-1 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 border border-emerald-400/30 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                    title={lang === 'ar' ? 'مزامنة هذه العملية' : 'Synchroniser cet élément'}
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{lang === 'ar' ? 'إعادة المحاولة' : 'Réessayer'}</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={item.status === 'SYNCING'}
                  onClick={() => onRemoveItem(item.id)}
                  className="p-1 hover:bg-rose-500/20 text-violet-300/60 hover:text-rose-300 border border-violet-300/15 rounded-lg cursor-pointer"
                  title={lang === 'ar' ? 'حذف من القائمة المحلية' : 'Supprimer de la file locale'}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

