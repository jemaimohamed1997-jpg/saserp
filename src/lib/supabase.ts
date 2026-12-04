/**
 * Unified Supabase client, Auth, Storage, RPC and CRUD engine for Huilerie Jemai ERP.
 * Single source of truth: Supabase PostgreSQL (no localStorage business persistence, no hardcoded keys).
 */
import { supabase, isSupabaseConfigured, requireSupabase } from '../services/supabase';
import { Tank, Party, Operation, TankMovement, UserProfile, AppSettings } from '../types/stock';
import {
  OliveReception,
  ReceptionPayment,
  ReceiptModificationHistory,
  ProductionBatch,
  GrignonSale,
  PurchaseBatch,
  PurchasePayment,
  PaymentStatus,
  ExpenseItem,
  Employee,
  SalaryAdvance,
  SalaryPayment,
  AuditLog,
  SalesVoucher,
  SalesVoucherCreateInput,
  SalesVoucherItem,
  SalesVoucherPayment,
  SalesVoucherPaymentMode,
  MalaxeurAssignment,
  MalaxeurOccupancyHistory,
  AssignMalaxeurResult,
} from '../types/production';
import { DEFAULT_OPERATOR_PERMISSIONS, ADMIN_FULL_PERMISSIONS, PermissionMatrix } from './permissions';
import { calculateGrignonTotalTnd, normalizeOptionalPlate } from './grignonPricing';
import { getLocalTodayIsoDate, getYearFromIsoDate, normalizeIsoDate } from './dateUtils';
import { detectRasterImageMimeFromBytes, sanitizeSafeUrl } from './sanitize';
import { generateEntityUuid } from './uuid';

export { supabase, isSupabaseConfigured, generateEntityUuid };

const SUPABASE_PAGE_SIZE = 1000;

async function fetchAllPages<T = any>(
  buildQuery: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>
): Promise<T[]> {
  const rows: T[] = [];
  let from = 0;

  while (true) {
    const to = from + SUPABASE_PAGE_SIZE - 1;
    const { data, error } = await buildQuery(from, to);
    if (error) {
      throw new Error(error.message);
    }
    const page = Array.isArray(data) ? data : [];
    rows.push(...page);
    if (page.length < SUPABASE_PAGE_SIZE) {
      break;
    }
    from += SUPABASE_PAGE_SIZE;
  }

  return rows;
}

export const OIL_KG_TO_LITRES_FACTOR = 1.1;

export const DEFAULT_APP_SETTINGS: AppSettings = {
  id: 'default',
  company_name: 'HUILERIE JEMAI',
  arabic_subtitle: 'معصرة جماعي لإنتاج وتخزين زيت الزيتون',
  phone: '+216 98 000 000',
  address: 'Route Principale des Oliviers - Tunisie',
  email: '',
  website: '',
  unit: 'L',
  threshold: 85,
  oil_density: OIL_KG_TO_LITRES_FACTOR,
  default_milling_fee_per_kg: 0.200,
  logo_url: null,
  settings_json: {
    unite: 'L',
    precisionDecimales: 1,
    alertSeuilRemplissage: 85,
    email: '',
    website: '',
  },
};

// ----------------------------------------------------------------------------
// AUTHENTICATION & PROFILE RESOLUTION
// ----------------------------------------------------------------------------
export async function getCurrentAccessToken(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

export async function signInWithEmailPassword(email: string, password: string): Promise<UserProfile> {
  const client = requireSupabase();
  const cleanEmail = email.trim().toLowerCase();
  const { data, error } = await client.auth.signInWithPassword({
    email: cleanEmail,
    password,
  });
  if (error || !data.user) {
    throw new Error(error?.message || 'Identifiants invalides.');
  }

  let profile: UserProfile | null = null;
  try {
    profile = await fetchProfileByAuthUserId(data.user.id);
    if (!profile) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      profile = await fetchProfileByAuthUserId(data.user.id);
    }
  } catch (err: any) {
    await client.auth.signOut().catch(() => {});
    throw new Error(err?.message || 'Impossible de charger votre profil utilisateur.');
  }

  if (!profile) {
    await client.auth.signOut().catch(() => {});
    throw new Error(
      'Profil utilisateur inactif ou introuvable. Contactez un administrateur.'
    );
  }
  if (!profile.is_active) {
    await client.auth.signOut().catch(() => {});
    throw new Error('Profil utilisateur inactif ou introuvable. Votre compte est désactivé.');
  }
  return profile;
}

export function clearSensitiveLocalCaches(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem('huilerie_erp_sales_vouchers_fallback_v1');
      window.localStorage.removeItem('huilerie_erp_sales_voucher_payments_fallback_v1');
      window.localStorage.removeItem('huilerie_erp_purchase_payments_fallback_v1');
    }
  } catch {
    // Ignore storage access errors
  }
}

export async function signOutSession(): Promise<void> {
  clearSensitiveLocalCaches();
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function fetchProfileByAuthUserId(authUserId: string): Promise<UserProfile | null> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('profiles')
    .select('*')
    .eq('auth_user_id', authUserId)
    .maybeSingle();

  if (error) {
    throw new Error(`Erreur chargement profil : ${error.message}`);
  }
  if (!data) return null;

  const normalizedRole: 'admin' | 'operateur' =
    String(data.role || '').toLowerCase() === 'admin' ? 'admin' : 'operateur';
  const hasExplicitPermissions =
    data.permissions &&
    typeof data.permissions === 'object' &&
    !Array.isArray(data.permissions) &&
    Object.keys(data.permissions).length > 0;
  const permissions: PermissionMatrix =
    normalizedRole === 'admin'
      ? ADMIN_FULL_PERMISSIONS
      : hasExplicitPermissions
        ? data.permissions
        : DEFAULT_OPERATOR_PERMISSIONS;

  return {
    id: data.id,
    auth_user_id: data.auth_user_id,
    email: data.email || null,
    username: data.username,
    display_name: data.display_name,
    role: normalizedRole,
    phone: data.phone || null,
    huilerie_id: data.huilerie_id || undefined,
    is_active: data.is_active !== false,
    permissions,
    created_at: data.created_at,
    updated_at: data.updated_at,
  };
}

export async function fetchCurrentUserAndProfile(): Promise<UserProfile | null> {
  if (!supabase) return null;
  const { data: sessData } = await supabase.auth.getSession();
  const user = sessData?.session?.user;
  if (!user) return null;
  try {
    const profile = await fetchProfileByAuthUserId(user.id);
    if (!profile || !profile.is_active) return null;
    return profile;
  } catch {
    return null;
  }
}

// ----------------------------------------------------------------------------
// STORAGE: COMPANY LOGO UPLOAD (huilerie-assets)
// ----------------------------------------------------------------------------
export async function uploadCompanyLogo(file: File): Promise<string> {
  const client = requireSupabase();
  const ext = (file.name.split('.').pop() || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const allowedExts = ['png', 'jpg', 'jpeg', 'webp'];
  if (!allowedExts.includes(ext)) {
    throw new Error('Format de logo invalide. Formats acceptés : PNG, JPG, WEBP.');
  }
  const declaredType = (file.type || '').toLowerCase();
  if (declaredType && !['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(declaredType)) {
    throw new Error('Type MIME de logo invalide. Formats acceptés : PNG, JPG, WEBP.');
  }
  if (file.size <= 0 || file.size > 3 * 1024 * 1024) {
    throw new Error('Le fichier logo doit être non vide et ne pas dépasser 3 Mo.');
  }

  const headerBytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const detectedMime = detectRasterImageMimeFromBytes(headerBytes);
  if (!detectedMime) {
    throw new Error('Contenu de fichier invalide : veuillez téléverser une véritable image PNG, JPG ou WEBP.');
  }

  const safeExt =
    detectedMime === 'image/png' ? 'png' : detectedMime === 'image/webp' ? 'webp' : 'jpg';
  const filePath = `company/logo-${Date.now()}.${safeExt}`;
  const { error: upErr } = await client.storage
    .from('huilerie-assets')
    .upload(filePath, file, { upsert: true, contentType: detectedMime });

  if (upErr) {
    throw new Error(`Échec upload logo : ${upErr.message}`);
  }

  const { data: pubData } = client.storage.from('huilerie-assets').getPublicUrl(filePath);
  const publicUrl = sanitizeSafeUrl(pubData.publicUrl);
  if (!publicUrl) {
    throw new Error('URL du logo générée invalide.');
  }

  const { error: setErr } = await client
    .from('app_settings')
    .update({ logo_url: publicUrl, updated_at: new Date().toISOString() })
    .eq('id', 'default');

  if (setErr) {
    throw new Error(`Logo téléversé mais erreur sauvegarde paramètres : ${setErr.message}`);
  }

  return publicUrl;
}

// ----------------------------------------------------------------------------
// ATOMIC DOCUMENT NUMBERING & CORE RPCs
// ----------------------------------------------------------------------------
export type DocumentCodeType =
  | 'OLV'
  | 'PRD'
  | 'VTE'
  | 'GRI'
  | 'ACH'
  | 'REC'
  | 'SOR'
  | 'TRF'
  | 'ADV'
  | 'PAY'
  | 'CLI';

export async function getNextBonNumber(type: DocumentCodeType, year?: number): Promise<string> {
  const client = requireSupabase();
  const targetYear = type === 'CLI' ? 0 : year ?? new Date().getFullYear();
  const { data, error } = await client.rpc('get_next_bon_number', {
    p_type: type,
    p_year: targetYear,
  });
  if (error || !data) {
    throw new Error(error?.message || `Impossible de générer le numéro ${type}.`);
  }
  return String(data);
}

// ----------------------------------------------------------------------------
// STOCK FETCHERS & MUTATIONS (TANKS, PARTIES, OPERATIONS, TANK MOVEMENTS)
// ----------------------------------------------------------------------------
export async function fetchLiveTanks(): Promise<Tank[]> {
  const client = requireSupabase();
  const data = await fetchAllPages((from, to) =>
    client
      .from('tanks')
      .select('*')
      .or('is_deleted.is.null,is_deleted.eq.false')
      .order('code', { ascending: true })
      .range(from, to)
  );
  return data.map((t: any) => ({
    ...t,
    capacity: Number(t.capacity),
    is_active: t.is_active !== false,
    is_deleted: Boolean(t.is_deleted),
  })) as Tank[];
}

export async function fetchLiveParties(): Promise<Party[]> {
  const client = requireSupabase();
  const data = await fetchAllPages((from, to) =>
    client
      .from('parties')
      .select('*')
      .or('is_deleted.is.null,is_deleted.eq.false')
      .order('name', { ascending: true })
      .range(from, to)
  );
  return data.map((p: any) => ({
    ...p,
    is_active: p.is_active !== false,
    is_deleted: Boolean(p.is_deleted),
  })) as Party[];
}

export async function createPartyRecord(input: {
  name: string;
  phone?: string;
  notes?: string;
}): Promise<Party> {
  const client = requireSupabase();
  const code = await getNextBonNumber('CLI');
  const id = generateEntityUuid();
  const row = {
    id,
    code,
    name: input.name.trim(),
    phone: input.phone?.trim() || null,
    notes: input.notes?.trim() || null,
    is_active: true,
    is_deleted: false,
  };
  const { data, error } = await client.from('parties').insert([row]).select().single();
  if (error || !data) {
    throw new Error(error?.message || 'Erreur création client.');
  }
  return {
    ...data,
    is_active: data.is_active !== false,
    is_deleted: Boolean(data.is_deleted),
  } as Party;
}

export async function updatePartyRecord(
  id: string,
  updates: { name: string; phone?: string; notes?: string }
): Promise<Party> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('parties')
    .update({
      name: updates.name.trim(),
      phone: updates.phone?.trim() || null,
      notes: updates.notes?.trim() || null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select()
    .single();
  if (error || !data) {
    throw new Error(error?.message || 'Erreur modification client.');
  }
  return data as Party;
}

export async function togglePartyActiveRecord(id: string, isActive: boolean): Promise<Party> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('parties')
    .update({ is_active: isActive, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();
  if (error || !data) {
    throw new Error(error?.message || 'Erreur changement statut client.');
  }
  return data as Party;
}

export async function fetchLiveOperations(): Promise<Operation[]> {
  const client = requireSupabase();
  const data = await fetchAllPages((from, to) =>
    client
      .from('operations')
      .select('*')
      .order('operation_date', { ascending: false })
      .range(from, to)
  );
  return data.map((op: any) => ({
    ...op,
    total_quantity: Number(op.total_quantity),
  })) as Operation[];
}

export async function fetchLiveTankMovements(): Promise<TankMovement[]> {
  const client = requireSupabase();
  const data = await fetchAllPages((from, to) =>
    client
      .from('tank_movements')
      .select('*')
      .order('created_at', { ascending: true })
      .range(from, to)
  );
  return data.map((tm: any) => ({
    ...tm,
    quantity: Number(tm.quantity),
  })) as TankMovement[];
}

export async function fetchLiveAppSettings(huilerieId?: string): Promise<AppSettings> {
  const client = requireSupabase();
  let query = client.from('app_settings').select('*');
  if (huilerieId) {
    query = query.eq('huilerie_id', huilerieId);
  }
  const { data, error } = await query.limit(1).maybeSingle();
  if (error && huilerieId && /huilerie_id/i.test(error.message)) {
    const fallbackRes = await client.from('app_settings').select('*').limit(1).maybeSingle();
    if (fallbackRes.error) {
      throw new Error(fallbackRes.error.message);
    }
    if (!fallbackRes.data) {
      return DEFAULT_APP_SETTINGS;
    }
    const fbJson =
      fallbackRes.data.settings_json && typeof fallbackRes.data.settings_json === 'object'
        ? fallbackRes.data.settings_json
        : {};
    return {
      ...DEFAULT_APP_SETTINGS,
      ...fallbackRes.data,
      email: String(fallbackRes.data.email ?? fbJson.email ?? ''),
      website: String(fallbackRes.data.website ?? fbJson.website ?? ''),
      threshold: Number(fallbackRes.data.threshold ?? DEFAULT_APP_SETTINGS.threshold),
      oil_density: OIL_KG_TO_LITRES_FACTOR,
      default_milling_fee_per_kg: Number(
        fallbackRes.data.default_milling_fee_per_kg ?? DEFAULT_APP_SETTINGS.default_milling_fee_per_kg
      ),
      logo_url: sanitizeSafeUrl(fallbackRes.data.logo_url),
    };
  }
  if (error) {
    throw new Error(error.message);
  }
  if (!data) {
    return DEFAULT_APP_SETTINGS;
  }
  const settingsJson =
    data.settings_json && typeof data.settings_json === 'object' ? data.settings_json : {};
  return {
    ...DEFAULT_APP_SETTINGS,
    ...data,
    email: String(data.email ?? settingsJson.email ?? ''),
    website: String(data.website ?? settingsJson.website ?? ''),
    threshold: Number(data.threshold ?? DEFAULT_APP_SETTINGS.threshold),
    oil_density: OIL_KG_TO_LITRES_FACTOR,
    default_milling_fee_per_kg: Number(
      data.default_milling_fee_per_kg ?? DEFAULT_APP_SETTINGS.default_milling_fee_per_kg
    ),
    logo_url: sanitizeSafeUrl(data.logo_url),
  };
}

export async function saveLiveAppSettings(updates: Partial<AppSettings>): Promise<AppSettings> {
  const client = requireSupabase();
  const payload: Record<string, any> = {
    updated_at: new Date().toISOString(),
  };
  if (updates.company_name !== undefined) payload.company_name = updates.company_name;
  if (updates.arabic_subtitle !== undefined) payload.arabic_subtitle = updates.arabic_subtitle;
  if (updates.phone !== undefined) payload.phone = updates.phone;
  if (updates.address !== undefined) payload.address = updates.address;
  if (updates.unit !== undefined) payload.unit = updates.unit;
  if (updates.threshold !== undefined) payload.threshold = Number(updates.threshold);
  if (updates.default_milling_fee_per_kg !== undefined) {
    payload.default_milling_fee_per_kg = Number(updates.default_milling_fee_per_kg);
  }
  if (updates.logo_url !== undefined) {
    payload.logo_url = updates.logo_url ? sanitizeSafeUrl(updates.logo_url) : null;
  }
  if (updates.settings_json !== undefined || updates.email !== undefined || updates.website !== undefined) {
    const mergedJson: Record<string, unknown> = {
      ...(updates.settings_json || {}),
    };
    if (updates.email !== undefined) mergedJson.email = updates.email;
    if (updates.website !== undefined) mergedJson.website = updates.website;
    payload.settings_json = mergedJson;
  }

  const targetId = updates.id && updates.id !== 'default' ? updates.id : 'default';
  const { data, error } = await client
    .from('app_settings')
    .update(payload)
    .eq('id', targetId)
    .select()
    .single();
  if (error || !data) {
    throw new Error(error?.message || 'Erreur sauvegarde paramètres.');
  }
  const savedJson =
    data.settings_json && typeof data.settings_json === 'object' ? data.settings_json : {};
  return {
    ...DEFAULT_APP_SETTINGS,
    ...data,
    email: String(data.email ?? savedJson.email ?? updates.email ?? ''),
    website: String(data.website ?? savedJson.website ?? updates.website ?? ''),
    logo_url: sanitizeSafeUrl(data.logo_url),
    oil_density: OIL_KG_TO_LITRES_FACTOR,
  };
}

export async function saveLiveOperation(
  operation: Operation,
  tankMovements: TankMovement[]
): Promise<boolean> {
  const client = requireSupabase();
  const { error: opErr } = await client.from('operations').upsert({
    id: operation.id,
    doc_number: operation.doc_number,
    type: operation.type,
    party_id: operation.party_id,
    operator: operation.operator,
    total_quantity: operation.total_quantity,
    notes: operation.notes ?? null,
    status: operation.status,
    operation_date: operation.operation_date,
    source_tank_id: operation.source_tank_id ?? null,
    target_tank_id: operation.target_tank_id ?? null,
    allocations: operation.allocations ?? null,
  });
  if (opErr) throw new Error(opErr.message);

  if (tankMovements && tankMovements.length > 0) {
    const { error: tmErr } = await client.from('tank_movements').upsert(
      tankMovements.map((tm) => ({
        id: tm.id,
        operation_id: tm.operation_id,
        tank_id: tm.tank_id,
        party_id: tm.party_id,
        direction: tm.direction,
        quantity: tm.quantity,
        notes: tm.notes ?? null,
        created_at: tm.created_at || new Date().toISOString(),
      }))
    );
    if (tmErr) throw new Error(tmErr.message);
  }
  return true;
}

export async function editStockReceptionRpc(params: {
  operationId: string;
  tankId: string;
  partyId: string;
  quantity: number;
  operationDate: string;
  notes?: string;
  reason: string;
}): Promise<any> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('edit_stock_reception', {
    p_operation_id: params.operationId,
    p_tank_id: params.tankId,
    p_party_id: params.partyId,
    p_quantity: params.quantity,
    p_operation_date: params.operationDate,
    p_notes: params.notes || null,
    p_reason: params.reason,
  });
  if (error) throw new Error(error.message);
  return data;
}

// ----------------------------------------------------------------------------
// OLIVE RECEPTIONS, PAYMENTS & MODIFICATION HISTORY
// ----------------------------------------------------------------------------
export async function fetchOliveReceptions(): Promise<OliveReception[]> {
  const client = requireSupabase();
  const data = await fetchAllPages((from, to) =>
    client
      .from('olive_receptions')
      .select('*')
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, to)
  );
  return data.map((r: any) => ({
    ...r,
    date: normalizeIsoDate(r.date || r.created_at),
    gross_weight_kg: Number(r.gross_weight_kg),
    tare_weight_kg: Number(r.tare_weight_kg),
    net_weight_kg: Number(r.net_weight_kg),
    milling_fee_per_kg: Number(r.milling_fee_per_kg),
    total_milling_fee_tnd: Number(r.total_milling_fee_tnd),
    paid_amount_tnd: Number(r.paid_amount_tnd),
    remaining_amount_tnd: Number(r.remaining_amount_tnd),
  })) as OliveReception[];
}

export async function createOliveReceptionRecord(
  input: Omit<OliveReception, 'id' | 'ticket_number' | 'created_at' | 'updated_at'>
): Promise<OliveReception> {
  const client = requireSupabase();
  const normalizedDate = normalizeIsoDate(input.date);
  const ticketNumber = await getNextBonNumber('OLV', getYearFromIsoDate(normalizedDate));
  const id = generateEntityUuid();
  const row = {
    id,
    ticket_number: ticketNumber,
    date: normalizedDate,
    party_id: input.party_id,
    party_name: input.party_name,
    party_code: input.party_code || null,
    phone: input.phone || null,
    vehicle_plate: input.vehicle_plate || null,
    driver_name: input.driver_name || null,
    gross_weight_kg: input.gross_weight_kg,
    tare_weight_kg: input.tare_weight_kg,
    net_weight_kg: input.net_weight_kg,
    milling_fee_per_kg: input.milling_fee_per_kg,
    total_milling_fee_tnd: input.total_milling_fee_tnd,
    paid_amount_tnd: input.paid_amount_tnd,
    remaining_amount_tnd: input.remaining_amount_tnd,
    payment_status: input.payment_status,
    status: input.status,
    notes: input.notes || null,
    operator: input.operator,
  };
  const { data, error } = await client.from('olive_receptions').insert([row]).select().single();
  if (error || !data) throw new Error(error?.message || 'Erreur création réception olives.');
  return {
    ...data,
    date: normalizeIsoDate(data.date, normalizedDate),
    gross_weight_kg: Number(data.gross_weight_kg),
    tare_weight_kg: Number(data.tare_weight_kg),
    net_weight_kg: Number(data.net_weight_kg),
    milling_fee_per_kg: Number(data.milling_fee_per_kg),
    total_milling_fee_tnd: Number(data.total_milling_fee_tnd),
    paid_amount_tnd: Number(data.paid_amount_tnd),
    remaining_amount_tnd: Number(data.remaining_amount_tnd),
  } as OliveReception;
}

export async function editOliveReceptionRpc(params: {
  receptionId: string;
  date: string;
  partyId: string;
  partyName: string;
  partyCode?: string;
  phone?: string;
  vehiclePlate?: string;
  driverName?: string;
  grossWeightKg: number;
  tareWeightKg: number;
  millingFeePerKg: number;
  notes?: string;
  reason: string;
}): Promise<OliveReception> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('edit_olive_reception', {
    p_reception_id: params.receptionId,
    p_date: params.date,
    p_party_id: params.partyId,
    p_party_name: params.partyName,
    p_party_code: params.partyCode || null,
    p_phone: params.phone || null,
    p_vehicle_plate: params.vehiclePlate || null,
    p_driver_name: params.driverName || null,
    p_gross_weight_kg: params.grossWeightKg,
    p_tare_weight_kg: params.tareWeightKg,
    p_milling_fee_per_kg: params.millingFeePerKg,
    p_notes: params.notes || null,
    p_reason: params.reason,
  });
  if (error) throw new Error(error.message);
  return data as OliveReception;
}

export async function fetchReceptionPayments(): Promise<ReceptionPayment[]> {
  const client = requireSupabase();
  const data = await fetchAllPages((from, to) =>
    client
      .from('reception_payments')
      .select('*')
      .order('created_at', { ascending: false })
      .range(from, to)
  );
  return data.map((p: any) => ({
    ...p,
    amount_tnd: Number(p.amount_tnd),
  })) as ReceptionPayment[];
}

export async function recordReceptionPaymentRpc(params: {
  receptionId: string;
  amountTnd: number;
  paymentMode: 'ESPECES' | 'CHEQUE' | 'VIREMENT' | 'NATURE';
  reference?: string;
  paymentDate?: string;
  notes?: string;
}): Promise<{ payment_id: string; reception: OliveReception }> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('record_reception_payment', {
    p_reception_id: params.receptionId,
    p_amount_tnd: params.amountTnd,
    p_payment_mode: params.paymentMode,
    p_reference: params.reference || null,
    p_payment_date: params.paymentDate || getLocalTodayIsoDate(),
    p_notes: params.notes || null,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function fetchModificationHistory(
  docType?: 'BON-OLV' | 'BON-REC',
  recordId?: string
): Promise<ReceiptModificationHistory[]> {
  const client = requireSupabase();
  let query = client
    .from('receipt_modification_history')
    .select('*')
    .order('created_at', { ascending: false });
  if (docType) query = query.eq('doc_type', docType);
  if (recordId) query = query.eq('record_id', recordId);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data || []) as ReceiptModificationHistory[];
}

// ----------------------------------------------------------------------------
// PRODUCTION BATCHES (TRITURATION: KG ONLY, 1 KG = 1.1 L)
// ----------------------------------------------------------------------------
export async function fetchProductionBatches(): Promise<ProductionBatch[]> {
  const client = requireSupabase();
  const data = await fetchAllPages((from, to) =>
    client
      .from('production_batches')
      .select('*')
      .order('created_at', { ascending: false })
      .range(from, to)
  );
  return data.map((b: any) => ({
    ...b,
    malaxeur_number: b.malaxeur_number != null ? Number(b.malaxeur_number) : null,
    malaxeur_assigned_at: b.malaxeur_assigned_at || null,
    malaxeur_released_at: b.malaxeur_released_at || null,
    malaxeur_status: b.malaxeur_status || 'NON_ASSIGNE',
    olives_net_kg: Number(b.olives_net_kg),
    oil_quantity_entered: Number(b.oil_quantity_entered),
    oil_density: Number(b.oil_density || OIL_KG_TO_LITRES_FACTOR),
    oil_quantity_kg: Number(b.oil_quantity_kg),
    oil_quantity_litres: Number(b.oil_quantity_litres),
    yield_percentage: Number(b.yield_percentage),
    yield_litres_per_100kg: Number(b.yield_litres_per_100kg),
    grignons_estimated_kg: Number(b.grignons_estimated_kg || 0),
    milling_fee_rate: Number(b.milling_fee_rate || 0),
    milling_fee_total_tnd: Number(b.milling_fee_total_tnd || 0),
  })) as ProductionBatch[];
}

export async function updateOliveReceptionStatusRecord(
  receptionId: string,
  status: OliveReception['status']
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('olive_receptions')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', receptionId);
  if (error) throw new Error(error.message);
}

export async function createProductionBatchRecord(
  input: Omit<ProductionBatch, 'id' | 'ticket_number' | 'created_at' | 'updated_at'>
): Promise<ProductionBatch> {
  const client = requireSupabase();
  const ticketNumber = await getNextBonNumber('PRD');
  const id = generateEntityUuid();
  const unit: 'KG' | 'L' = input.oil_input_unit === 'L' ? 'L' : 'KG';
  const enteredQty = Number(
    input.oil_quantity_entered ?? (unit === 'L' ? input.oil_quantity_litres : input.oil_quantity_kg)
  );
  const baseRow: Record<string, any> = {
    id,
    ticket_number: ticketNumber,
    reception_id: input.reception_id,
    reception_ticket: input.reception_ticket,
    party_id: input.party_id,
    party_name: input.party_name,
    party_code: input.party_code || null,
    olives_net_kg: input.olives_net_kg,
    press_line: input.press_line || (input.malaxeur_number ? `Malaxeur ${input.malaxeur_number}` : ''),
    oil_input_unit: unit,
    oil_quantity_entered: enteredQty,
    oil_density: OIL_KG_TO_LITRES_FACTOR,
    oil_quantity_kg: input.oil_quantity_kg,
    oil_quantity_litres: input.oil_quantity_litres,
    yield_percentage: input.yield_percentage,
    yield_litres_per_100kg: input.yield_litres_per_100kg,
    grignons_estimated_kg: input.grignons_estimated_kg || 0,
    milling_fee_rate: input.milling_fee_rate || 0,
    milling_fee_mode: input.milling_fee_mode || 'ESPECES',
    milling_fee_total_tnd: input.milling_fee_total_tnd || 0,
    milling_fee_paid: Boolean(input.milling_fee_paid),
    operator: input.operator,
    status: input.status || 'EN_COURS',
    started_at: input.started_at || new Date().toISOString(),
    completed_at: null,
    is_confirmed: false,
    confirmed_by: null,
    confirmed_at: null,
    oil_destination: 'NON_DEFINI',
    destination_tank_id: null,
    notes: input.notes || null,
  };
  if (input.malaxeur_number != null) {
    baseRow.malaxeur_number = input.malaxeur_number;
    baseRow.malaxeur_assigned_at = input.malaxeur_assigned_at || new Date().toISOString();
    baseRow.malaxeur_status = input.malaxeur_status || 'ACTIVE';
  }
  let { data, error } = await client.from('production_batches').insert([baseRow]).select().single();
  if (error && String(error.message || '').toLowerCase().includes('malaxeur_')) {
    const {
      malaxeur_number: _mn,
      malaxeur_assigned_at: _ma,
      malaxeur_status: _ms,
      ...legacyRow
    } = baseRow;
    const retry = await client.from('production_batches').insert([legacyRow]).select().single();
    data = retry.data;
    error = retry.error;
  }
  if (error || !data) throw new Error(error?.message || 'Erreur création lot trituration.');

  // Keep linked reception in EN_COURS until final Historique confirmation
  await client
    .from('olive_receptions')
    .update({ status: 'EN_COURS', updated_at: new Date().toISOString() })
    .eq('id', input.reception_id);

  return {
    ...data,
    malaxeur_number: data.malaxeur_number != null ? Number(data.malaxeur_number) : input.malaxeur_number ?? null,
    malaxeur_assigned_at: data.malaxeur_assigned_at || input.malaxeur_assigned_at || null,
    malaxeur_released_at: data.malaxeur_released_at || null,
    malaxeur_status: data.malaxeur_status || input.malaxeur_status || 'NON_ASSIGNE',
    oil_input_unit: data.oil_input_unit === 'L' ? 'L' : 'KG',
    olives_net_kg: Number(data.olives_net_kg),
    oil_quantity_entered: Number(data.oil_quantity_entered),
    oil_density: Number(data.oil_density),
    oil_quantity_kg: Number(data.oil_quantity_kg),
    oil_quantity_litres: Number(data.oil_quantity_litres),
    yield_percentage: Number(data.yield_percentage),
    yield_litres_per_100kg: Number(data.yield_litres_per_100kg),
  } as ProductionBatch;
}

export function computeOilConversionAndYields(
  olivesNetKg: number,
  quantity: number,
  unit: 'KG' | 'L'
) {
  const safeQty = Math.max(0, Number(quantity) || 0);
  const oilKg =
    unit === 'KG'
      ? Math.round(safeQty * 100) / 100
      : Math.round((safeQty / OIL_KG_TO_LITRES_FACTOR) * 100) / 100;
  const oilLitres =
    unit === 'L'
      ? Math.round(safeQty * 100) / 100
      : Math.round(safeQty * OIL_KG_TO_LITRES_FACTOR * 100) / 100;
  const yieldPercent = olivesNetKg > 0 ? Math.round(((oilKg / olivesNetKg) * 100) * 100) / 100 : 0;
  const yieldLPer100Kg =
    olivesNetKg > 0 ? Math.round(((oilLitres / olivesNetKg) * 100) * 100) / 100 : 0;
  return {
    oil_input_unit: unit,
    oil_quantity_entered: Math.round(safeQty * 1000) / 1000,
    oil_quantity_kg: oilKg,
    oil_quantity_litres: oilLitres,
    yield_percentage: yieldPercent,
    yield_litres_per_100kg: yieldLPer100Kg,
  };
}

export async function updateProductionBatchOilRecord(params: {
  batchId: string;
  olivesNetKg: number;
  oilInputUnit: 'KG' | 'L';
  oilQuantityEntered: number;
  notes?: string | null;
}): Promise<ProductionBatch> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('update_production_batch_oil', {
    p_batch_id: params.batchId,
    p_oil_input_unit: params.oilInputUnit,
    p_oil_quantity_entered: params.oilQuantityEntered,
    p_notes: params.notes || null,
  });

  if (!error && data) {
    return {
      ...data,
      oil_input_unit: data.oil_input_unit === 'L' ? 'L' : 'KG',
      olives_net_kg: Number(data.olives_net_kg),
      oil_quantity_entered: Number(data.oil_quantity_entered),
      oil_density: Number(data.oil_density || OIL_KG_TO_LITRES_FACTOR),
      oil_quantity_kg: Number(data.oil_quantity_kg),
      oil_quantity_litres: Number(data.oil_quantity_litres),
      yield_percentage: Number(data.yield_percentage),
      yield_litres_per_100kg: Number(data.yield_litres_per_100kg),
    } as ProductionBatch;
  }

  // Fallback for direct update on unconfirmed batches if migration 006 RPC hasn't been executed yet
  const errMsg = String(error?.message || '');
  const isMissingRpc =
    error?.code === 'PGRST202' ||
    errMsg.toLowerCase().includes('could not find the function') ||
    errMsg.toLowerCase().includes('update_production_batch_oil');

  if (!isMissingRpc) {
    throw new Error(error?.message || 'Erreur mise à jour saisie huile.');
  }

  const computed = computeOilConversionAndYields(
    params.olivesNetKg,
    params.oilQuantityEntered,
    params.oilInputUnit
  );

  const { data: updated, error: updErr } = await client
    .from('production_batches')
    .update({
      ...computed,
      status: 'EN_COURS',
      oil_density: OIL_KG_TO_LITRES_FACTOR,
      notes: params.notes || null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', params.batchId)
    .select()
    .single();

  if (updErr || !updated) {
    throw new Error(updErr?.message || error?.message || 'Erreur mise à jour saisie huile.');
  }

  return {
    ...updated,
    malaxeur_number: updated.malaxeur_number != null ? Number(updated.malaxeur_number) : null,
    malaxeur_assigned_at: updated.malaxeur_assigned_at || null,
    malaxeur_released_at: updated.malaxeur_released_at || null,
    malaxeur_status: updated.malaxeur_status || 'NON_ASSIGNE',
    oil_input_unit: updated.oil_input_unit === 'L' ? 'L' : 'KG',
    olives_net_kg: Number(updated.olives_net_kg),
    oil_quantity_entered: Number(updated.oil_quantity_entered),
    oil_density: Number(updated.oil_density || OIL_KG_TO_LITRES_FACTOR),
    oil_quantity_kg: Number(updated.oil_quantity_kg),
    oil_quantity_litres: Number(updated.oil_quantity_litres),
    yield_percentage: Number(updated.yield_percentage),
    yield_litres_per_100kg: Number(updated.yield_litres_per_100kg),
  } as ProductionBatch;
}

export async function confirmProductionBatchRpc(batchId: string): Promise<ProductionBatch> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('confirm_production_batch', {
    p_batch_id: batchId,
  });
  if (error) throw new Error(error.message);
  return data as ProductionBatch;
}

export async function fetchActiveMalaxeurAssignments(): Promise<MalaxeurAssignment[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('malaxeur_assignments')
    .select('*')
    .eq('status', 'ACTIVE')
    .order('malaxeur_number', { ascending: true });
  if (error) {
    const code = String(error.code || '');
    const msg = String(error.message || '').toLowerCase();
    if (
      code === '42P01' ||
      code === 'PGRST205' ||
      msg.includes('malaxeur_assignments') ||
      msg.includes('could not find the table')
    ) {
      return [];
    }
    throw new Error(error.message);
  }
  return (data || []).map((row: any) => ({
    ...row,
    malaxeur_number: Number(row.malaxeur_number),
  })) as MalaxeurAssignment[];
}

export async function fetchMalaxeurOccupancyHistory(): Promise<MalaxeurOccupancyHistory[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('malaxeur_occupancy_history')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(500);
  if (error) {
    const code = String(error.code || '');
    const msg = String(error.message || '').toLowerCase();
    if (
      code === '42P01' ||
      code === 'PGRST205' ||
      msg.includes('malaxeur_occupancy_history') ||
      msg.includes('could not find the table')
    ) {
      return [];
    }
    throw new Error(error.message);
  }
  return (data || []).map((row: any) => ({
    ...row,
    malaxeur_number: Number(row.malaxeur_number),
  })) as MalaxeurOccupancyHistory[];
}

export async function assignReceptionToMalaxeurRpc(params: {
  receptionId: string;
  malaxeurNumber: number;
  releaseExisting?: boolean;
  notes?: string;
}): Promise<AssignMalaxeurResult> {
  const client = requireSupabase();
  const cleanMalaxeur = Math.floor(Number(params.malaxeurNumber));
  if (!Number.isFinite(cleanMalaxeur) || cleanMalaxeur < 1) {
    throw new Error('Le numéro du malaxeur doit être un entier supérieur ou égal à 1.');
  }
  const { data, error } = await client.rpc('assign_reception_to_malaxeur', {
    p_reception_id: params.receptionId,
    p_malaxeur_number: cleanMalaxeur,
    p_release_existing: Boolean(params.releaseExisting),
    p_notes: params.notes?.trim() || null,
  });
  if (error) throw new Error(error.message);
  return data as AssignMalaxeurResult;
}

export async function depositProductionToTankRpc(params: {
  batchId: string;
  tankId: string;
  notes?: string;
}): Promise<{ operation_id: string; doc_number: string; tank_id: string; quantity_litres: number }> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('deposit_production_to_tank', {
    p_batch_id: params.batchId,
    p_tank_id: params.tankId,
    p_notes: params.notes || null,
  });
  if (error) throw new Error(error.message);
  return data;
}

// ----------------------------------------------------------------------------
// GRIGNONS SALES, PURCHASES, EXPENSES
// ----------------------------------------------------------------------------
export async function fetchGrignonSales(): Promise<GrignonSale[]> {
  const client = requireSupabase();
  const data = await fetchAllPages((from, to) =>
    client
      .from('grignon_sales')
      .select('*')
      .order('created_at', { ascending: false })
      .range(from, to)
  );
  return data.map((g: any) => ({
    ...g,
    truck_plate: normalizeOptionalPlate(g.truck_plate),
    gross_weight_kg: Number(g.gross_weight_kg),
    tare_weight_kg: Number(g.tare_weight_kg),
    net_weight_kg: Number(g.net_weight_kg),
    net_weight_tonnes: Number(g.net_weight_tonnes),
    price_unit: (g.price_unit === 'KG' ? 'KG' : 'TONNE') as 'TONNE' | 'KG',
    unit_price_per_tonne_tnd: Number(g.unit_price_per_tonne_tnd || 0),
    unit_price_tnd: Number(g.unit_price_tnd || 0),
    total_price_tnd: Number(g.total_price_tnd),
  })) as GrignonSale[];
}

export async function createGrignonSaleRecord(
  input: Omit<GrignonSale, 'id' | 'doc_number' | 'created_at' | 'updated_at'>
): Promise<GrignonSale> {
  const buyerName = (input.buyer_name || '').trim();
  const netKg = Number(input.net_weight_kg || 0);
  const unitPriceKg = Number(input.unit_price_tnd || 0);
  if (!buyerName) {
    throw new Error("Le nom de l'acheteur est obligatoire.");
  }
  if (netKg <= 0) {
    throw new Error('Le poids net de grignons doit être strictement supérieur à zéro.');
  }
  if (unitPriceKg <= 0) {
    throw new Error('Le prix par kg doit être strictement supérieur à zéro.');
  }

  const client = requireSupabase();
  const normalizedDate = normalizeIsoDate(input.date);
  const docNumber = await getNextBonNumber('GRI', getYearFromIsoDate(normalizedDate));
  const id = generateEntityUuid();
  const computedTotal = calculateGrignonTotalTnd(netKg, unitPriceKg);

  const row = {
    id,
    doc_number: docNumber,
    date: normalizedDate,
    buyer_name: buyerName,
    truck_plate: normalizeOptionalPlate(input.truck_plate),
    driver_name: input.driver_name?.trim() || null,
    gross_weight_kg: Number(input.gross_weight_kg),
    tare_weight_kg: Number(input.tare_weight_kg),
    net_weight_kg: netKg,
    net_weight_tonnes: Math.round((netKg / 1000) * 1000) / 1000,
    price_unit: 'KG' as const,
    unit_price_per_tonne_tnd: 0,
    unit_price_tnd: unitPriceKg,
    total_price_tnd: computedTotal,
    payment_mode: input.payment_mode,
    payment_status: input.payment_status,
    operator: input.operator,
    notes: input.notes?.trim() || null,
  };
  const { data, error } = await client.from('grignon_sales').insert([row]).select().single();
  if (error || !data) throw new Error(error?.message || 'Erreur création vente grignons.');
  return {
    ...data,
    truck_plate: normalizeOptionalPlate(data.truck_plate),
    gross_weight_kg: Number(data.gross_weight_kg),
    tare_weight_kg: Number(data.tare_weight_kg),
    net_weight_kg: Number(data.net_weight_kg),
    net_weight_tonnes: Number(data.net_weight_tonnes),
    price_unit: 'KG',
    unit_price_per_tonne_tnd: Number(data.unit_price_per_tonne_tnd || 0),
    unit_price_tnd: Number(data.unit_price_tnd || 0),
    total_price_tnd: Number(data.total_price_tnd),
  } as GrignonSale;
}

export async function updateGrignonSalePayment(id: string, status: 'PAYE' | 'IMPAYE'): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('grignon_sales')
    .update({ payment_status: status, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw new Error(error.message);
}

const LOCAL_PURCHASE_PAYMENTS_KEY = 'huilerie_erp_purchase_payments_fallback_v1';

function isMissingPurchasePaymentInfraError(error: any): boolean {
  const code = String(error?.code || '');
  const msg = String(error?.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === '42703' ||
    code === 'PGRST205' ||
    code === 'PGRST202' ||
    code === 'PGRST204' ||
    msg.includes('purchase_payments') ||
    msg.includes('record_purchase_payment') ||
    msg.includes('paid_amount_tnd') ||
    msg.includes('remaining_amount_tnd') ||
    msg.includes('could not find the table') ||
    msg.includes('could not find the function') ||
    msg.includes('column')
  );
}

function readLocalPurchasePaymentsFallback(): PurchasePayment[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(LOCAL_PURCHASE_PAYMENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalPurchasePaymentsFallback(payments: PurchasePayment[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(LOCAL_PURCHASE_PAYMENTS_KEY, JSON.stringify(payments));
  } catch {
    // Ignore storage quota errors
  }
}

function normalizePurchaseRow(p: any): PurchaseBatch {
  const total = Math.round(Number(p.total_price_tnd || 0) * 1000) / 1000;
  const status: PaymentStatus =
    p.payment_status === 'PAYE' || p.payment_status === 'PARTIEL'
      ? p.payment_status
      : 'IMPAYE';
  const hasPaidCol = p.paid_amount_tnd !== undefined && p.paid_amount_tnd !== null;
  const paid = hasPaidCol
    ? Math.round(Number(p.paid_amount_tnd || 0) * 1000) / 1000
    : status === 'PAYE'
    ? total
    : 0;
  const rem =
    p.remaining_amount_tnd !== undefined && p.remaining_amount_tnd !== null
      ? Math.max(0, Math.round(Number(p.remaining_amount_tnd || 0) * 1000) / 1000)
      : Math.max(0, Math.round((total - paid) * 1000) / 1000);

  return {
    ...p,
    date: normalizeIsoDate(p.date || p.created_at),
    quantity: Number(p.quantity),
    unit_price_tnd: Number(p.unit_price_tnd),
    total_price_tnd: total,
    paid_amount_tnd: paid,
    remaining_amount_tnd: rem,
    payment_status: status,
  } as PurchaseBatch;
}

export async function fetchPurchases(): Promise<PurchaseBatch[]> {
  const client = requireSupabase();
  const data = await fetchAllPages((from, to) =>
    client
      .from('purchases')
      .select('*')
      .order('created_at', { ascending: false })
      .range(from, to)
  );
  return data.map(normalizePurchaseRow);
}

export async function fetchPurchasePayments(): Promise<{
  payments: PurchasePayment[];
  tableMissing: boolean;
}> {
  const client = requireSupabase();
  try {
    const data = await fetchAllPages((from, to) =>
      client
        .from('purchase_payments')
        .select('*')
        .order('created_at', { ascending: false })
        .range(from, to)
    );
    return {
      payments: data.map((p: any) => ({
        ...p,
        payment_date: normalizeIsoDate(p.payment_date || p.created_at),
        amount_tnd: Number(p.amount_tnd),
      })) as PurchasePayment[],
      tableMissing: false,
    };
  } catch (err: any) {
    if (isMissingPurchasePaymentInfraError(err)) {
      return {
        payments: readLocalPurchasePaymentsFallback().map((p) => ({
          ...p,
          amount_tnd: Number(p.amount_tnd),
        })),
        tableMissing: true,
      };
    }
    throw err;
  }
}

export async function createPurchaseRecord(
  input: Omit<PurchaseBatch, 'id' | 'doc_number' | 'created_at' | 'updated_at'> & {
    initial_paid_amount_tnd?: number;
    payment_reference?: string;
  }
): Promise<PurchaseBatch> {
  const client = requireSupabase();
  const normalizedDate = normalizeIsoDate(input.date);
  const docNumber = await getNextBonNumber('ACH', getYearFromIsoDate(normalizedDate));
  const id = generateEntityUuid();
  const totalTnd = Math.max(0, Math.round(Number(input.total_price_tnd || 0) * 1000) / 1000);

  let initialPaid = 0;
  if (input.payment_status === 'PAYE') {
    initialPaid = totalTnd;
  } else if (input.payment_status === 'PARTIEL') {
    initialPaid = Math.min(
      totalTnd,
      Math.max(0, Math.round(Number(input.initial_paid_amount_tnd ?? input.paid_amount_tnd ?? 0) * 1000) / 1000)
    );
  }
  const remainingTnd = Math.max(0, Math.round((totalTnd - initialPaid) * 1000) / 1000);
  const resolvedStatus: PaymentStatus =
    remainingTnd <= 0.001 && totalTnd > 0
      ? 'PAYE'
      : initialPaid > 0.001
      ? 'PARTIEL'
      : 'IMPAYE';

  const baseRow = {
    id,
    doc_number: docNumber,
    date: normalizedDate,
    supplier_name: input.supplier_name,
    supplier_phone: input.supplier_phone || null,
    item_type: input.item_type,
    quantity: input.quantity,
    unit_price_tnd: input.unit_price_tnd,
    total_price_tnd: totalTnd,
    payment_mode: input.payment_mode,
    payment_status: resolvedStatus,
    operator: input.operator,
    destination_tank_id: input.destination_tank_id || null,
    notes: input.notes || null,
  };

  let createdData: any = null;
  const extendedInsert = await client
    .from('purchases')
    .insert([
      {
        ...baseRow,
        paid_amount_tnd: initialPaid,
        remaining_amount_tnd: remainingTnd,
      },
    ])
    .select()
    .single();

  if (extendedInsert.error) {
    if (isMissingPurchasePaymentInfraError(extendedInsert.error)) {
      const legacyStatus = resolvedStatus === 'PAYE' ? 'PAYE' : 'IMPAYE';
      const legacyInsert = await client
        .from('purchases')
        .insert([{ ...baseRow, payment_status: legacyStatus }])
        .select()
        .single();
      if (legacyInsert.error || !legacyInsert.data) {
        throw new Error(legacyInsert.error?.message || 'Erreur enregistrement achat.');
      }
      createdData = legacyInsert.data;
    } else {
      throw new Error(extendedInsert.error.message || 'Erreur enregistrement achat.');
    }
  } else {
    createdData = extendedInsert.data;
  }

  // Record initial payment in purchase_payments if any amount was paid at creation
  if (initialPaid > 0.001) {
    const payId = generateEntityUuid();
    const paymentRow: PurchasePayment = {
      id: payId,
      purchase_id: id,
      doc_number: docNumber,
      supplier_name: input.supplier_name,
      amount_tnd: initialPaid,
      payment_mode: input.payment_mode,
      reference: input.payment_reference?.trim() || undefined,
      payment_date: normalizedDate,
      operator: input.operator,
      notes: resolvedStatus === 'PAYE' ? 'Règlement comptant à l’achat' : 'Avance à l’achat',
      created_at: new Date().toISOString(),
    };

    const { error: payErr } = await client.from('purchase_payments').insert([
      {
        id: paymentRow.id,
        purchase_id: paymentRow.purchase_id,
        doc_number: paymentRow.doc_number,
        supplier_name: paymentRow.supplier_name,
        amount_tnd: paymentRow.amount_tnd,
        payment_mode: paymentRow.payment_mode,
        reference: paymentRow.reference || null,
        payment_date: paymentRow.payment_date,
        operator: paymentRow.operator,
        notes: paymentRow.notes || null,
      },
    ]);
    if (payErr && isMissingPurchasePaymentInfraError(payErr)) {
      const existingFallback = readLocalPurchasePaymentsFallback();
      writeLocalPurchasePaymentsFallback([paymentRow, ...existingFallback]);
    }
  }

  return normalizePurchaseRow({
    ...createdData,
    paid_amount_tnd: initialPaid,
    remaining_amount_tnd: remainingTnd,
    payment_status: resolvedStatus,
  });
}

export async function recordPurchasePaymentRpc(params: {
  purchaseId: string;
  amountTnd: number;
  paymentMode: 'ESPECES' | 'CHEQUE' | 'VIREMENT' | 'A_TERME';
  reference?: string;
  paymentDate?: string;
  notes?: string;
  operator?: string;
  purchase?: PurchaseBatch;
}): Promise<{ payment_id: string; payment: PurchasePayment; purchase: PurchaseBatch }> {
  const client = requireSupabase();
  const cleanAmount = Math.round(Number(params.amountTnd || 0) * 1000) / 1000;
  const cleanDate = normalizeIsoDate(params.paymentDate || getLocalTodayIsoDate());

  const { data, error } = await client.rpc('record_purchase_payment', {
    p_purchase_id: params.purchaseId,
    p_amount_tnd: cleanAmount,
    p_payment_mode: params.paymentMode,
    p_reference: params.reference?.trim() || null,
    p_payment_date: cleanDate,
    p_notes: params.notes?.trim() || null,
  });

  if (!error && data) {
    return {
      payment_id: data.payment_id,
      payment: {
        ...data.payment,
        amount_tnd: Number(data.payment?.amount_tnd || cleanAmount),
      } as PurchasePayment,
      purchase: normalizePurchaseRow(data.purchase),
    };
  }

  if (error && !isMissingPurchasePaymentInfraError(error)) {
    throw new Error(error.message);
  }

  // Safe fallback if migration 007 RPC is not yet deployed on remote DB
  const { data: purchaseRow, error: selErr } = await client
    .from('purchases')
    .select('*')
    .eq('id', params.purchaseId)
    .single();
  if (selErr || !purchaseRow) {
    throw new Error(selErr?.message || error?.message || "Bon d'achat introuvable.");
  }

  const normalizedPurchase = normalizePurchaseRow(purchaseRow);
  const payId = generateEntityUuid();
  const newPayment: PurchasePayment = {
    id: payId,
    purchase_id: normalizedPurchase.id,
    doc_number: normalizedPurchase.doc_number,
    supplier_name: normalizedPurchase.supplier_name,
    amount_tnd: cleanAmount,
    payment_mode: params.paymentMode,
    reference: params.reference?.trim() || undefined,
    payment_date: cleanDate,
    operator: params.operator || normalizedPurchase.operator,
    notes: params.notes?.trim() || undefined,
    created_at: new Date().toISOString(),
  };

  let allPaymentsForPurchase: PurchasePayment[] = [];
  const { data: existingRows, error: listErr } = await client
    .from('purchase_payments')
    .select('*')
    .eq('purchase_id', normalizedPurchase.id);

  if (listErr && isMissingPurchasePaymentInfraError(listErr)) {
    const local = readLocalPurchasePaymentsFallback();
    const prevForPurchase = local.filter((p) => p.purchase_id === normalizedPurchase.id);
    const alreadyPaid = prevForPurchase.reduce((s, p) => s + Number(p.amount_tnd || 0), 0);
    const remaining = Math.max(0, Math.round((normalizedPurchase.total_price_tnd - alreadyPaid) * 1000) / 1000);
    if (cleanAmount > remaining + 0.001) {
      throw new Error(`Surpaiement interdit : reste à payer = ${remaining.toFixed(3)} TND.`);
    }
    const updatedLocal = [newPayment, ...local];
    writeLocalPurchasePaymentsFallback(updatedLocal);
    allPaymentsForPurchase = [newPayment, ...prevForPurchase];
  } else {
    if (listErr) throw new Error(listErr.message);
    const prevRows = (existingRows || []) as PurchasePayment[];
    const alreadyPaid = prevRows.reduce((s, p) => s + Number(p.amount_tnd || 0), 0);
    const remaining = Math.max(0, Math.round((normalizedPurchase.total_price_tnd - alreadyPaid) * 1000) / 1000);
    if (cleanAmount > remaining + 0.001) {
      throw new Error(`Surpaiement interdit : reste à payer = ${remaining.toFixed(3)} TND.`);
    }
    const { error: insErr } = await client.from('purchase_payments').insert([
      {
        id: newPayment.id,
        purchase_id: newPayment.purchase_id,
        doc_number: newPayment.doc_number,
        supplier_name: newPayment.supplier_name,
        amount_tnd: newPayment.amount_tnd,
        payment_mode: newPayment.payment_mode,
        reference: newPayment.reference || null,
        payment_date: newPayment.payment_date,
        operator: newPayment.operator,
        notes: newPayment.notes || null,
      },
    ]);
    if (insErr) throw new Error(insErr.message);
    allPaymentsForPurchase = [newPayment, ...prevRows];
  }

  const newPaid = Math.round(
    allPaymentsForPurchase.reduce((s, p) => s + Number(p.amount_tnd || 0), 0) * 1000
  ) / 1000;
  const newRem = Math.max(0, Math.round((normalizedPurchase.total_price_tnd - newPaid) * 1000) / 1000);
  const newStatus: PaymentStatus =
    newRem <= 0.001 ? 'PAYE' : newPaid > 0.001 ? 'PARTIEL' : 'IMPAYE';

  const { data: updData, error: updErr } = await client
    .from('purchases')
    .update({
      paid_amount_tnd: newPaid,
      remaining_amount_tnd: newRem,
      payment_status: newStatus,
      updated_at: new Date().toISOString(),
    })
    .eq('id', normalizedPurchase.id)
    .select()
    .single();

  if (updErr && isMissingPurchasePaymentInfraError(updErr)) {
    // Update legacy PAYE status if fully settled
    if (newStatus === 'PAYE') {
      await client
        .from('purchases')
        .update({ payment_status: 'PAYE', updated_at: new Date().toISOString() })
        .eq('id', normalizedPurchase.id);
    }
    return {
      payment_id: payId,
      payment: newPayment,
      purchase: normalizePurchaseRow({
        ...normalizedPurchase,
        paid_amount_tnd: newPaid,
        remaining_amount_tnd: newRem,
        payment_status: newStatus,
      }),
    };
  }

  if (updErr) throw new Error(updErr.message);
  return {
    payment_id: payId,
    payment: newPayment,
    purchase: normalizePurchaseRow(updData),
  };
}

export async function updatePurchasePayment(id: string, status: 'PAYE' | 'IMPAYE'): Promise<void> {
  const client = requireSupabase();

  const { data: purchaseRow, error: selErr } = await client
    .from('purchases')
    .select('id, total_price_tnd, payment_status')
    .eq('id', id)
    .single();
  if (selErr || !purchaseRow) {
    throw new Error(selErr?.message || "Bon d'achat introuvable.");
  }

  const { data: existingPayments, error: payCheckErr } = await client
    .from('purchase_payments')
    .select('id')
    .eq('purchase_id', id)
    .limit(1);

  if (!payCheckErr && Array.isArray(existingPayments) && existingPayments.length > 0 && status === 'IMPAYE') {
    throw new Error(
      'Cet achat possède déjà des règlements enregistrés dans le journal : utilisez le module Règlements partiels pour conserver la traçabilité.'
    );
  }

  const totalTnd = Math.max(0, Math.round(Number(purchaseRow.total_price_tnd || 0) * 1000) / 1000);
  const nextPaid = status === 'PAYE' ? totalTnd : 0;
  const nextRem = status === 'PAYE' ? 0 : totalTnd;

  const { error } = await client
    .from('purchases')
    .update({
      payment_status: status,
      paid_amount_tnd: nextPaid,
      remaining_amount_tnd: nextRem,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id);

  if (error && isMissingPurchasePaymentInfraError(error)) {
    const { error: legacyErr } = await client
      .from('purchases')
      .update({ payment_status: status, updated_at: new Date().toISOString() })
      .eq('id', id);
    if (legacyErr) throw new Error(legacyErr.message);
    return;
  }

  if (error) throw new Error(error.message);
}

export async function fetchExpenses(): Promise<ExpenseItem[]> {
  const client = requireSupabase();
  const data = await fetchAllPages((from, to) =>
    client
      .from('expenses')
      .select('*')
      .order('created_at', { ascending: false })
      .range(from, to)
  );
  return data.map((e: any) => ({
    ...e,
    amount_tnd: Number(e.amount_tnd),
  })) as ExpenseItem[];
}

export async function createExpenseRecord(
  input: Omit<ExpenseItem, 'id' | 'created_at'>
): Promise<ExpenseItem> {
  const client = requireSupabase();
  const id = generateEntityUuid();
  const { data, error } = await client
    .from('expenses')
    .insert([{ ...input, id }])
    .select()
    .single();
  if (error || !data) throw new Error(error?.message || 'Erreur création dépense.');
  return { ...data, amount_tnd: Number(data.amount_tnd) } as ExpenseItem;
}

// ----------------------------------------------------------------------------
// PERSONNEL & PAYROLL
// ----------------------------------------------------------------------------
export async function fetchEmployees(): Promise<Employee[]> {
  const client = requireSupabase();
  const data = await fetchAllPages((from, to) =>
    client
      .from('employees')
      .select('*')
      .order('full_name', { ascending: true })
      .range(from, to)
  );
  return data.map((e: any) => ({
    ...e,
    base_salary_tnd: Number(e.base_salary_tnd),
  })) as Employee[];
}

export async function createEmployeeRecord(
  input: Omit<Employee, 'id' | 'code' | 'created_at' | 'updated_at'>
): Promise<Employee> {
  const client = requireSupabase();
  const existing = await fetchEmployees();
  let maxSeq = 0;
  for (const e of existing) {
    const m = (e.code || '').match(/(\d+)$/);
    if (m) maxSeq = Math.max(maxSeq, parseInt(m[1], 10));
  }
  const code = `EMP-${String(maxSeq + 1).padStart(3, '0')}`;
  const id = generateEntityUuid();
  const { data, error } = await client
    .from('employees')
    .insert([{ ...input, id, code }])
    .select()
    .single();
  if (error || !data) throw new Error(error?.message || 'Erreur création employé.');
  return { ...data, base_salary_tnd: Number(data.base_salary_tnd) } as Employee;
}

export async function updateEmployeeRecord(
  id: string,
  updates: Partial<Omit<Employee, 'id' | 'code' | 'created_at'>>
): Promise<Employee> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('employees')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();
  if (error || !data) throw new Error(error?.message || 'Erreur modification employé.');
  return { ...data, base_salary_tnd: Number(data.base_salary_tnd) } as Employee;
}

export async function fetchSalaryAdvances(): Promise<SalaryAdvance[]> {
  const client = requireSupabase();
  const data = await fetchAllPages((from, to) =>
    client
      .from('salary_advances')
      .select('*')
      .order('created_at', { ascending: false })
      .range(from, to)
  );
  return data.map((a: any) => ({
    ...a,
    amount_tnd: Number(a.amount_tnd),
  })) as SalaryAdvance[];
}

export async function recordSalaryAdvanceRpc(params: {
  employeeId: string;
  amountTnd: number;
  advanceDate: string;
  paymentMode: 'ESPECES' | 'CHEQUE' | 'VIREMENT';
  notes?: string;
}): Promise<SalaryAdvance> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('record_salary_advance', {
    p_employee_id: params.employeeId,
    p_amount_tnd: params.amountTnd,
    p_advance_date: params.advanceDate,
    p_payment_mode: params.paymentMode,
    p_notes: params.notes || null,
  });
  if (error) throw new Error(error.message);
  return data as SalaryAdvance;
}

export async function fetchSalaryPayments(): Promise<SalaryPayment[]> {
  const client = requireSupabase();
  const data = await fetchAllPages((from, to) =>
    client
      .from('salary_payments')
      .select('*')
      .order('created_at', { ascending: false })
      .range(from, to)
  );
  return data.map((p: any) => ({
    ...p,
    base_salary_tnd: Number(p.base_salary_tnd),
    total_advances_tnd: Number(p.total_advances_tnd),
    previous_payments_tnd: Number(p.previous_payments_tnd),
    net_paid_tnd: Number(p.net_paid_tnd),
  })) as SalaryPayment[];
}

export async function recordSalaryPaymentRpc(params: {
  employeeId: string;
  periodMonth: string;
  paymentDate: string;
  paymentMode: 'ESPECES' | 'CHEQUE' | 'VIREMENT';
  notes?: string;
}): Promise<SalaryPayment> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('record_salary_payment', {
    p_employee_id: params.employeeId,
    p_period_month: params.periodMonth,
    p_payment_date: params.paymentDate,
    p_payment_mode: params.paymentMode,
    p_notes: params.notes || null,
  });
  if (error) throw new Error(error.message);
  return data as SalaryPayment;
}

// ----------------------------------------------------------------------------
// AUDIT LOGS
// ----------------------------------------------------------------------------
export async function fetchAuditLogs(): Promise<AuditLog[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('audit_logs')
    .select('*')
    .order('timestamp', { ascending: false })
    .limit(500);
  if (error) throw new Error(error.message);
  return (data || []).map((l: any) => ({
    id: l.id,
    timestamp: l.timestamp,
    user: l.user_name || l.user || 'Système',
    user_id: l.user_id,
    action: l.action,
    module: l.module,
    record_id: l.record_id,
    details: l.details,
  }));
}

export async function appendAuditLog(params: {
  action: string;
  module: string;
  record_id?: string;
  details: string;
  userName?: string;
}): Promise<void> {
  if (!supabase) return;
  const id = generateEntityUuid();
  const { error } = await supabase.from('audit_logs').insert([
    {
      id,
      user_name: params.userName || 'Utilisateur',
      action: params.action,
      module: params.module,
      record_id: params.record_id || null,
      details: params.details,
    },
  ]);
  if (error) {
    console.warn('Erreur enregistrement audit_logs:', error.message);
  }
}

// ----------------------------------------------------------------------------
// BONS DE VENTE (TOTALEMENT INDÉPENDANT DU STOCK & DES CUVES)
// ----------------------------------------------------------------------------
const LOCAL_VOUCHERS_KEY = 'huilerie_erp_sales_vouchers_fallback_v1';
const LOCAL_SALES_VOUCHER_PAYMENTS_KEY = 'huilerie_erp_sales_voucher_payments_fallback_v1';

function isMissingTableOrRpcError(error: any): boolean {
  const code = String(error?.code || '');
  const msg = String(error?.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === '42703' ||
    code === 'PGRST205' ||
    code === 'PGRST202' ||
    code === 'PGRST204' ||
    (msg.includes('sales_vouchers') && (msg.includes('does not exist') || msg.includes('schema cache'))) ||
    msg.includes('could not find the table') ||
    msg.includes('could not find the function')
  );
}

function isMissingSalesVoucherPaymentInfraError(error: any): boolean {
  const code = String(error?.code || '');
  const msg = String(error?.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === '42703' ||
    code === 'PGRST205' ||
    code === 'PGRST202' ||
    code === 'PGRST204' ||
    msg.includes('sales_voucher_payments') ||
    msg.includes('record_sales_voucher_payment') ||
    msg.includes('paid_amount_tnd') ||
    msg.includes('remaining_amount_tnd') ||
    msg.includes('sales_vouchers_payment_status_check') ||
    msg.includes('could not find the table') ||
    msg.includes('could not find the function') ||
    msg.includes('column')
  );
}

function readLocalVouchersFallback(): SalesVoucher[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(LOCAL_VOUCHERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalVouchersFallback(vouchers: SalesVoucher[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(LOCAL_VOUCHERS_KEY, JSON.stringify(vouchers));
  } catch {
    // Ignore
  }
}

function readLocalSalesVoucherPaymentsFallback(): SalesVoucherPayment[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(LOCAL_SALES_VOUCHER_PAYMENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalSalesVoucherPaymentsFallback(payments: SalesVoucherPayment[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(LOCAL_SALES_VOUCHER_PAYMENTS_KEY, JSON.stringify(payments));
  } catch {
    // Ignore
  }
}

function normalizeSalesVoucher(row: any): SalesVoucher {
  const rawItems: any[] = Array.isArray(row.items) ? row.items : [];
  const items: SalesVoucherItem[] = rawItems.map((it) => {
    const qty = Number(it.quantity || 0);
    const unitPrice = Number(it.unit_price_tnd || 0);
    const total = Number(
      it.total_price_tnd !== undefined ? it.total_price_tnd : Math.round(qty * unitPrice * 1000) / 1000
    );
    return {
      designation: String(it.designation || '').trim(),
      quantity: qty,
      unit_price_tnd: unitPrice,
      total_price_tnd: total,
    };
  });
  const computedTotal =
    row.total_price_tnd !== undefined
      ? Math.round(Number(row.total_price_tnd) * 1000) / 1000
      : Math.round(items.reduce((s, i) => s + i.total_price_tnd, 0) * 1000) / 1000;

  const status: PaymentStatus =
    row.payment_status === 'PAYE' || row.payment_status === 'PARTIEL'
      ? row.payment_status
      : 'IMPAYE';

  const hasPaidCol = row.paid_amount_tnd !== undefined && row.paid_amount_tnd !== null;
  const paid = hasPaidCol
    ? Math.min(computedTotal, Math.max(0, Math.round(Number(row.paid_amount_tnd || 0) * 1000) / 1000))
    : status === 'PAYE'
    ? computedTotal
    : 0;
  const rem =
    row.remaining_amount_tnd !== undefined && row.remaining_amount_tnd !== null
      ? Math.max(0, Math.round(Number(row.remaining_amount_tnd || 0) * 1000) / 1000)
      : Math.max(0, Math.round((computedTotal - paid) * 1000) / 1000);

  return {
    id: String(row.id),
    doc_number: String(row.doc_number),
    date: normalizeIsoDate(row.date || row.created_at),
    client_name: String(row.client_name || ''),
    client_phone: row.client_phone || null,
    client_id_number: row.client_id_number || null,
    tax_id: row.tax_id || null,
    items,
    total_price_tnd: computedTotal,
    paid_amount_tnd: paid,
    remaining_amount_tnd: rem,
    payment_status: status,
    paid_at: row.paid_at || null,
    paid_by: row.paid_by || null,
    operator: String(row.operator || 'Huilerie'),
    notes: row.notes || null,
    created_at: String(row.created_at || new Date().toISOString()),
    updated_at: row.updated_at || undefined,
  };
}

export async function fetchSalesVouchers(): Promise<SalesVoucher[]> {
  const client = requireSupabase();
  try {
    const data = await fetchAllPages((from, to) =>
      client
        .from('sales_vouchers')
        .select('*')
        .order('created_at', { ascending: false })
        .range(from, to)
    );
    return data.map(normalizeSalesVoucher);
  } catch (err: any) {
    if (isMissingTableOrRpcError(err)) {
      return readLocalVouchersFallback().map(normalizeSalesVoucher);
    }
    throw err;
  }
}

export async function fetchSalesVoucherPayments(): Promise<{
  payments: SalesVoucherPayment[];
  tableMissing: boolean;
}> {
  const client = requireSupabase();
  try {
    const data = await fetchAllPages((from, to) =>
      client
        .from('sales_voucher_payments')
        .select('*')
        .order('created_at', { ascending: false })
        .range(from, to)
    );
    return {
      payments: data.map((p: any) => ({
        ...p,
        payment_date: normalizeIsoDate(p.payment_date || p.created_at),
        amount_tnd: Number(p.amount_tnd),
      })) as SalesVoucherPayment[],
      tableMissing: false,
    };
  } catch (err: any) {
    if (isMissingSalesVoucherPaymentInfraError(err)) {
      return {
        payments: readLocalSalesVoucherPaymentsFallback().map((p) => ({
          ...p,
          payment_date: normalizeIsoDate(p.payment_date || p.created_at),
          amount_tnd: Number(p.amount_tnd),
        })),
        tableMissing: true,
      };
    }
    throw err;
  }
}

export async function createSalesVoucherRecord(
  input: SalesVoucherCreateInput
): Promise<SalesVoucher> {
  const clientName = (input.client_name || '').trim();
  if (!clientName) {
    throw new Error('Le nom du client est obligatoire.');
  }
  const cleanItems = (input.items || [])
    .map((it) => {
      const qty = Number(it.quantity || 0);
      const unitPrice = Number(it.unit_price_tnd || 0);
      return {
        designation: String(it.designation || '').trim(),
        quantity: qty,
        unit_price_tnd: unitPrice,
        total_price_tnd: Math.round(qty * unitPrice * 1000) / 1000,
      };
    })
    .filter((it) => it.designation.length > 0 && it.quantity > 0 && it.unit_price_tnd >= 0);

  if (cleanItems.length === 0) {
    throw new Error('Ajoutez au moins une ligne de vente avec désignation et quantité > 0.');
  }

  const totalTnd =
    Math.round(cleanItems.reduce((sum, item) => sum + item.total_price_tnd, 0) * 1000) / 1000;
  const normalizedDate = normalizeIsoDate(input.date);
  const year = getYearFromIsoDate(normalizedDate);

  let initialPaid = 0;
  if (input.payment_status === 'PAYE') {
    initialPaid = totalTnd;
  } else if (input.payment_status === 'PARTIEL') {
    initialPaid = Math.min(
      totalTnd,
      Math.max(0, Math.round(Number(input.initial_paid_amount_tnd ?? input.paid_amount_tnd ?? 0) * 1000) / 1000)
    );
  }
  const remainingTnd = Math.max(0, Math.round((totalTnd - initialPaid) * 1000) / 1000);
  const resolvedStatus: PaymentStatus =
    remainingTnd <= 0.001 && totalTnd > 0
      ? 'PAYE'
      : initialPaid > 0.001
      ? 'PARTIEL'
      : 'IMPAYE';

  const client = requireSupabase();
  let docNumber = '';
  try {
    docNumber = await getNextBonNumber('VTE', year);
  } catch (err: any) {
    if (isMissingTableOrRpcError(err) || String(err?.message || '').toLowerCase().includes('invalide')) {
      const existing = readLocalVouchersFallback();
      const seq = existing.length + 1;
      docNumber = `BON-VTE-${year}-${String(seq).padStart(4, '0')}`;
    } else {
      throw err;
    }
  }

  const id = generateEntityUuid();
  const baseRow = {
    id,
    doc_number: docNumber,
    date: normalizedDate,
    client_name: clientName,
    client_phone: input.client_phone?.trim() || null,
    client_id_number: input.client_id_number?.trim() || null,
    tax_id: input.tax_id?.trim() || null,
    items: cleanItems,
    total_price_tnd: totalTnd,
    payment_status: resolvedStatus,
    paid_at: resolvedStatus === 'PAYE' ? new Date().toISOString() : null,
    paid_by: resolvedStatus === 'PAYE' ? input.operator : null,
    operator: input.operator,
    notes: input.notes?.trim() || null,
  };

  let createdData: any = null;
  const extendedInsert = await client
    .from('sales_vouchers')
    .insert([
      {
        ...baseRow,
        paid_amount_tnd: initialPaid,
        remaining_amount_tnd: remainingTnd,
      },
    ])
    .select()
    .single();

  if (extendedInsert.error) {
    if (isMissingSalesVoucherPaymentInfraError(extendedInsert.error)) {
      const legacyStatus = resolvedStatus === 'PAYE' ? 'PAYE' : 'IMPAYE';
      const legacyInsert = await client
        .from('sales_vouchers')
        .insert([{ ...baseRow, payment_status: legacyStatus }])
        .select()
        .single();
      if (legacyInsert.error) {
        if (isMissingTableOrRpcError(legacyInsert.error)) {
          const createdFallback = normalizeSalesVoucher({
            ...baseRow,
            paid_amount_tnd: initialPaid,
            remaining_amount_tnd: remainingTnd,
            created_at: new Date().toISOString(),
          });
          const prev = readLocalVouchersFallback();
          writeLocalVouchersFallback([createdFallback, ...prev]);
          return createdFallback;
        }
        throw new Error(legacyInsert.error.message || 'Erreur création bon de vente.');
      }
      createdData = legacyInsert.data;
    } else {
      throw new Error(extendedInsert.error.message || 'Erreur création bon de vente.');
    }
  } else {
    createdData = extendedInsert.data;
  }

  if (initialPaid > 0.001) {
    const payId = generateEntityUuid();
    const paymentRow: SalesVoucherPayment = {
      id: payId,
      voucher_id: id,
      doc_number: docNumber,
      client_name: clientName,
      client_phone: input.client_phone?.trim() || null,
      amount_tnd: initialPaid,
      payment_mode: input.payment_mode || 'ESPECES',
      reference: input.payment_reference?.trim() || null,
      payment_date: normalizedDate,
      operator: input.operator,
      notes: resolvedStatus === 'PAYE' ? 'Règlement comptant à la vente' : 'Avance à la vente',
      created_at: new Date().toISOString(),
    };

    const { error: payErr } = await client.from('sales_voucher_payments').insert([
      {
        id: paymentRow.id,
        voucher_id: paymentRow.voucher_id,
        doc_number: paymentRow.doc_number,
        client_name: paymentRow.client_name,
        client_phone: paymentRow.client_phone || null,
        amount_tnd: paymentRow.amount_tnd,
        payment_mode: paymentRow.payment_mode,
        reference: paymentRow.reference || null,
        payment_date: paymentRow.payment_date,
        operator: paymentRow.operator,
        notes: paymentRow.notes || null,
      },
    ]);
    if (payErr && isMissingSalesVoucherPaymentInfraError(payErr)) {
      const prevPayments = readLocalSalesVoucherPaymentsFallback();
      writeLocalSalesVoucherPaymentsFallback([paymentRow, ...prevPayments]);
    }
  }

  return normalizeSalesVoucher({
    ...createdData,
    paid_amount_tnd: initialPaid,
    remaining_amount_tnd: remainingTnd,
    payment_status: resolvedStatus,
  });
}

export async function recordSalesVoucherPaymentRpc(params: {
  voucherId: string;
  amountTnd: number;
  paymentMode: SalesVoucherPaymentMode;
  reference?: string;
  paymentDate?: string;
  notes?: string;
  operator?: string;
  voucher?: SalesVoucher;
}): Promise<{ payment_id: string; payment: SalesVoucherPayment; voucher: SalesVoucher }> {
  const client = requireSupabase();
  const cleanAmount = Math.round(Number(params.amountTnd || 0) * 1000) / 1000;
  if (cleanAmount <= 0) {
    throw new Error('Le montant du règlement doit être strictement positif.');
  }
  const cleanDate = normalizeIsoDate(params.paymentDate || getLocalTodayIsoDate());

  const { data, error } = await client.rpc('record_sales_voucher_payment', {
    p_voucher_id: params.voucherId,
    p_amount_tnd: cleanAmount,
    p_payment_mode: params.paymentMode,
    p_reference: params.reference?.trim() || null,
    p_payment_date: cleanDate,
    p_notes: params.notes?.trim() || null,
  });

  if (!error && data) {
    return {
      payment_id: data.payment_id,
      payment: {
        ...data.payment,
        payment_date: normalizeIsoDate(data.payment?.payment_date || cleanDate),
        amount_tnd: Number(data.payment?.amount_tnd || cleanAmount),
      } as SalesVoucherPayment,
      voucher: normalizeSalesVoucher(data.voucher),
    };
  }

  if (error && !isMissingSalesVoucherPaymentInfraError(error)) {
    throw new Error(error.message);
  }

  // Safe fallback if migration 009 RPC/table is not yet deployed on remote DB
  let voucherRow: any = null;
  const { data: dbVoucher, error: selErr } = await client
    .from('sales_vouchers')
    .select('*')
    .eq('id', params.voucherId)
    .maybeSingle();

  if (selErr && !isMissingTableOrRpcError(selErr)) {
    throw new Error(selErr.message);
  }

  if (dbVoucher) {
    voucherRow = dbVoucher;
  } else {
    const localVouchers = readLocalVouchersFallback();
    voucherRow = localVouchers.find((v) => v.id === params.voucherId) || params.voucher;
  }

  if (!voucherRow) {
    throw new Error(error?.message || 'Bon de vente introuvable.');
  }

  const normalizedVoucher = normalizeSalesVoucher(voucherRow);
  const payId = generateEntityUuid();
  const newPayment: SalesVoucherPayment = {
    id: payId,
    voucher_id: normalizedVoucher.id,
    doc_number: normalizedVoucher.doc_number,
    client_name: normalizedVoucher.client_name,
    client_phone: normalizedVoucher.client_phone || null,
    amount_tnd: cleanAmount,
    payment_mode: params.paymentMode,
    reference: params.reference?.trim() || null,
    payment_date: cleanDate,
    operator: params.operator || normalizedVoucher.operator,
    notes: params.notes?.trim() || null,
    created_at: new Date().toISOString(),
  };

  let allPaymentsForVoucher: SalesVoucherPayment[] = [];
  const { data: existingRows, error: listErr } = await client
    .from('sales_voucher_payments')
    .select('*')
    .eq('voucher_id', normalizedVoucher.id);

  if (listErr && isMissingSalesVoucherPaymentInfraError(listErr)) {
    const local = readLocalSalesVoucherPaymentsFallback();
    const prevForVoucher = local.filter((p) => p.voucher_id === normalizedVoucher.id);
    const alreadyPaid =
      prevForVoucher.length > 0
        ? prevForVoucher.reduce((s, p) => s + Number(p.amount_tnd || 0), 0)
        : normalizedVoucher.payment_status === 'PAYE'
        ? normalizedVoucher.total_price_tnd
        : 0;
    const remaining = Math.max(
      0,
      Math.round((normalizedVoucher.total_price_tnd - alreadyPaid) * 1000) / 1000
    );
    if (cleanAmount > remaining + 0.001) {
      throw new Error(`Surpaiement interdit : reste à encaisser = ${remaining.toFixed(3)} TND.`);
    }
    writeLocalSalesVoucherPaymentsFallback([newPayment, ...local]);
    allPaymentsForVoucher = [newPayment, ...prevForVoucher];
  } else {
    if (listErr) throw new Error(listErr.message);
    const prevRows = (existingRows || []) as SalesVoucherPayment[];
    const alreadyPaid = prevRows.reduce((s, p) => s + Number(p.amount_tnd || 0), 0);
    const remaining = Math.max(
      0,
      Math.round((normalizedVoucher.total_price_tnd - alreadyPaid) * 1000) / 1000
    );
    if (cleanAmount > remaining + 0.001) {
      throw new Error(`Surpaiement interdit : reste à encaisser = ${remaining.toFixed(3)} TND.`);
    }
    const { error: insErr } = await client.from('sales_voucher_payments').insert([
      {
        id: newPayment.id,
        voucher_id: newPayment.voucher_id,
        doc_number: newPayment.doc_number,
        client_name: newPayment.client_name,
        client_phone: newPayment.client_phone || null,
        amount_tnd: newPayment.amount_tnd,
        payment_mode: newPayment.payment_mode,
        reference: newPayment.reference || null,
        payment_date: newPayment.payment_date,
        operator: newPayment.operator,
        notes: newPayment.notes || null,
      },
    ]);
    if (insErr) throw new Error(insErr.message);
    allPaymentsForVoucher = [newPayment, ...prevRows];
  }

  const newPaid =
    Math.round(
      allPaymentsForVoucher.reduce((s, p) => s + Number(p.amount_tnd || 0), 0) * 1000
    ) / 1000;
  const newRem = Math.max(
    0,
    Math.round((normalizedVoucher.total_price_tnd - newPaid) * 1000) / 1000
  );
  const newStatus: PaymentStatus =
    newRem <= 0.001 ? 'PAYE' : newPaid > 0.001 ? 'PARTIEL' : 'IMPAYE';

  if (dbVoucher) {
    const { data: updData, error: updErr } = await client
      .from('sales_vouchers')
      .update({
        paid_amount_tnd: newPaid,
        remaining_amount_tnd: newRem,
        payment_status: newStatus,
        paid_at: newStatus === 'PAYE' ? new Date().toISOString() : dbVoucher.paid_at || null,
        paid_by: newStatus === 'PAYE' ? params.operator || dbVoucher.paid_by || null : dbVoucher.paid_by || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', normalizedVoucher.id)
      .select()
      .single();

    if (updErr && isMissingSalesVoucherPaymentInfraError(updErr)) {
      if (newStatus === 'PAYE') {
        await client
          .from('sales_vouchers')
          .update({
            payment_status: 'PAYE',
            paid_at: new Date().toISOString(),
            paid_by: params.operator || null,
            updated_at: new Date().toISOString(),
          })
          .eq('id', normalizedVoucher.id);
      }
      return {
        payment_id: payId,
        payment: newPayment,
        voucher: normalizeSalesVoucher({
          ...normalizedVoucher,
          paid_amount_tnd: newPaid,
          remaining_amount_tnd: newRem,
          payment_status: newStatus,
          paid_at: newStatus === 'PAYE' ? new Date().toISOString() : normalizedVoucher.paid_at,
          paid_by: newStatus === 'PAYE' ? params.operator || normalizedVoucher.paid_by : normalizedVoucher.paid_by,
        }),
      };
    }

    if (updErr || !updData) {
      throw new Error(updErr?.message || 'Erreur mise à jour bon de vente.');
    }
    return {
      payment_id: payId,
      payment: newPayment,
      voucher: normalizeSalesVoucher(updData),
    };
  }

  // Local fallback voucher list update
  const updatedLocalVoucher = normalizeSalesVoucher({
    ...normalizedVoucher,
    paid_amount_tnd: newPaid,
    remaining_amount_tnd: newRem,
    payment_status: newStatus,
    paid_at: newStatus === 'PAYE' ? new Date().toISOString() : normalizedVoucher.paid_at,
    paid_by: newStatus === 'PAYE' ? params.operator || normalizedVoucher.paid_by : normalizedVoucher.paid_by,
    updated_at: new Date().toISOString(),
  });
  const localVouchers = readLocalVouchersFallback();
  if (localVouchers.some((v) => v.id === normalizedVoucher.id)) {
    writeLocalVouchersFallback(
      localVouchers.map((v) => (v.id === normalizedVoucher.id ? updatedLocalVoucher : v))
    );
  }
  return {
    payment_id: payId,
    payment: newPayment,
    voucher: updatedLocalVoucher,
  };
}

export async function markSalesVoucherPaidRpc(
  voucherId: string,
  paidByOperator: string
): Promise<SalesVoucher> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('mark_sales_voucher_paid', {
    p_voucher_id: voucherId,
  });

  if (!error && data) {
    return normalizeSalesVoucher(data);
  }

  if (isMissingTableOrRpcError(error) || isMissingSalesVoucherPaymentInfraError(error)) {
    const { data: existingRow, error: selErr } = await client
      .from('sales_vouchers')
      .select('*')
      .eq('id', voucherId)
      .maybeSingle();

    if (selErr && isMissingTableOrRpcError(selErr)) {
      const local = readLocalVouchersFallback();
      const target = local.find((v) => v.id === voucherId);
      if (!target) throw new Error('Bon de vente introuvable.');
      if (target.payment_status === 'PAYE') {
        throw new Error(`Ce bon de vente (${target.doc_number}) est déjà marqué comme payé.`);
      }
      const res = await recordSalesVoucherPaymentRpc({
        voucherId,
        amountTnd: Number(target.remaining_amount_tnd ?? target.total_price_tnd ?? 0),
        paymentMode: 'ESPECES',
        operator: paidByOperator,
        notes: 'Solde intégral du bon',
        voucher: target,
      });
      return res.voucher;
    }

    if (existingRow) {
      if (existingRow.payment_status === 'PAYE') {
        throw new Error(`Ce bon de vente (${existingRow.doc_number}) est déjà marqué comme payé.`);
      }
      const norm = normalizeSalesVoucher(existingRow);
      const rem = Math.max(0, Number(norm.remaining_amount_tnd ?? norm.total_price_tnd ?? 0));
      if (rem > 0.001) {
        const res = await recordSalesVoucherPaymentRpc({
          voucherId,
          amountTnd: rem,
          paymentMode: 'ESPECES',
          operator: paidByOperator,
          notes: 'Solde intégral du bon',
          voucher: norm,
        });
        return res.voucher;
      }
      const { data: updData, error: updErr } = await client
        .from('sales_vouchers')
        .update({
          payment_status: 'PAYE',
          paid_at: new Date().toISOString(),
          paid_by: paidByOperator,
          updated_at: new Date().toISOString(),
        })
        .eq('id', voucherId)
        .neq('payment_status', 'PAYE')
        .select()
        .single();
      if (updErr || !updData) {
        throw new Error(updErr?.message || 'Ce bon de vente est déjà payé.');
      }
      return normalizeSalesVoucher(updData);
    }
  }

  throw new Error(error?.message || 'Erreur lors du marquage du bon de vente comme payé.');
}
