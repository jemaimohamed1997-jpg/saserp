import { MalaxeurAssignment, OliveReception, ProductionBatch } from '../types/production';
import { Language } from './i18n';

export const UNPAID_CONFIRM_ERROR_AR =
  'لا يمكن تأكيد تسليم الزيت. يجب تسديد معلوم استقبال الزيت أولاً.';

export function validateMalaxeurNumber(raw: string | number): number | null {
  const str = String(raw ?? '').trim();
  if (!/^\d+$/.test(str)) return null;
  const num = Number(str);
  if (!Number.isSafeInteger(num) || num < 1) return null;
  return num;
}

export function findActiveMalaxeurConflict(
  assignments: MalaxeurAssignment[],
  malaxeurNumber: number,
  excludeReceptionId?: string
): MalaxeurAssignment | null {
  const active = (assignments || []).find(
    (a) =>
      a.status === 'ACTIVE' &&
      Number(a.malaxeur_number) === Number(malaxeurNumber) &&
      (!excludeReceptionId || a.reception_id !== excludeReceptionId)
  );
  return active || null;
}

export function getMalaxeurConflictMessage(clientName: string, lang: Language): string {
  const safeClient = (clientName || '').trim() || 'Client';
  if (lang === 'ar') {
    return `هذا المعلف مستعمل حالياً من طرف العميل ${safeClient}. هل خرجت العجينة الخاصة بهذا العميل من هذا المعلف؟`;
  }
  return `Ce malaxeur est actuellement utilisé par le client ${safeClient}. La pâte de ce client est-elle sortie de ce malaxeur ?`;
}

export function checkBatchPaymentEligibility(
  batch: Pick<ProductionBatch, 'reception_id' | 'milling_fee_paid' | 'is_confirmed' | 'oil_quantity_kg' | 'oil_quantity_litres'>,
  receptions: OliveReception[]
): { eligible: boolean; errorMessage?: string } {
  if (batch.is_confirmed) {
    return {
      eligible: false,
      errorMessage: 'Ce lot est déjà confirmé et verrouillé.',
    };
  }

  const linkedReception = (receptions || []).find((r) => r.id === batch.reception_id);
  if (linkedReception) {
    const isPaid =
      linkedReception.payment_status === 'PAYE' &&
      Number(linkedReception.remaining_amount_tnd ?? 0) <= 0.001;
    if (!isPaid) {
      return {
        eligible: false,
        errorMessage: UNPAID_CONFIRM_ERROR_AR,
      };
    }
  } else if (!batch.milling_fee_paid) {
    return {
      eligible: false,
      errorMessage: UNPAID_CONFIRM_ERROR_AR,
    };
  }

  if (Number(batch.oil_quantity_kg || 0) <= 0 && Number(batch.oil_quantity_litres || 0) <= 0) {
    return {
      eligible: false,
      errorMessage:
        "Veuillez d'abord saisir la quantité d'huile produite avant de confirmer la livraison.",
    };
  }

  return { eligible: true };
}

function normalizeSearchText(val: string): string {
  return String(val || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function extractLocalIsoDateFromTimestamp(ts?: string | null): string {
  if (!ts) return '';
  const raw = String(ts).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw.slice(0, 10);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getClientAutocompleteSuggestions(
  batches: ProductionBatch[],
  query: string,
  limit: number = 8
): string[] {
  const normQ = normalizeSearchText(query);
  const seen = new Map<string, string>();
  for (const b of batches || []) {
    const name = String(b.party_name || '').trim();
    if (!name) continue;
    const key = normalizeSearchText(name);
    if (!normQ || key.startsWith(normQ)) {
      if (!seen.has(key)) {
        seen.set(key, name);
      }
    }
  }
  return Array.from(seen.values())
    .sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' }))
    .slice(0, Math.max(1, limit));
}

export function filterProductionBatchesHistory(
  batches: ProductionBatch[],
  params: { clientQuery?: string; dateFilter?: string }
): ProductionBatch[] {
  const normClient = normalizeSearchText(params.clientQuery || '');
  const cleanDate = String(params.dateFilter || '').trim();

  return (batches || []).filter((b) => {
    if (normClient) {
      const partyNorm = normalizeSearchText(b.party_name || '');
      if (!partyNorm.startsWith(normClient)) {
        return false;
      }
    }
    if (cleanDate) {
      const batchDate = extractLocalIsoDateFromTimestamp(
        b.started_at || b.created_at || b.confirmed_at
      );
      if (batchDate !== cleanDate) {
        return false;
      }
    }
    return true;
  });
}
