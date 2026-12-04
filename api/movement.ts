import { createClient } from '@supabase/supabase-js';
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';

const MAX_BODY_BYTES = 256 * 1024;
const MAX_QUANTITY_LITRES = 1_000_000;

function sendJson(res: any, statusCode: number, payload: Record<string, any>) {
  if (typeof res?.setHeader === 'function') {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
  }
  if (typeof res?.status === 'function' && typeof res?.json === 'function') {
    return res.status(statusCode).json(payload);
  }
  res.statusCode = statusCode;
  res.end(JSON.stringify(payload));
}

function timingSafeEqualStrings(a: string, b: string): boolean {
  if (!a || !b) return false;
  const hashA = createHash('sha256').update(a, 'utf8').digest();
  const hashB = createHash('sha256').update(b, 'utf8').digest();
  return timingSafeEqual(hashA, hashB);
}

async function readJsonBody(req: any): Promise<Record<string, any>> {
  const rawBody = req?.body;
  if (rawBody !== undefined && rawBody !== null) {
    if (typeof rawBody === 'string') {
      if (Buffer.byteLength(rawBody, 'utf8') > MAX_BODY_BYTES) {
        const err = new Error('PAYLOAD_TOO_LARGE');
        (err as any).statusCode = 413;
        throw err;
      }
      return rawBody.trim() ? JSON.parse(rawBody) : {};
    }
    if (rawBody instanceof Uint8Array) {
      if (rawBody.byteLength > MAX_BODY_BYTES) {
        const err = new Error('PAYLOAD_TOO_LARGE');
        (err as any).statusCode = 413;
        throw err;
      }
      const decoded = new TextDecoder().decode(rawBody);
      return decoded.trim() ? JSON.parse(decoded) : {};
    }
    if (typeof rawBody === 'object') {
      return rawBody;
    }
    return {};
  }

  if (req && typeof req[Symbol.asyncIterator] === 'function') {
    const chunks: Uint8Array[] = [];
    let totalLen = 0;
    for await (const chunk of req) {
      const buf =
        typeof chunk === 'string'
          ? new TextEncoder().encode(chunk)
          : chunk instanceof Uint8Array
            ? chunk
            : null;
      if (!buf) continue;
      totalLen += buf.byteLength;
      if (totalLen > MAX_BODY_BYTES) {
        const err = new Error('PAYLOAD_TOO_LARGE');
        (err as any).statusCode = 413;
        throw err;
      }
      chunks.push(buf);
    }
    if (totalLen === 0) return {};
    const merged = new Uint8Array(totalLen);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.byteLength;
    }
    const text = new TextDecoder().decode(merged).trim();
    return text ? JSON.parse(text) : {};
  }

  return {};
}

function getMovementSupabaseClient() {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '')
    .trim()
    .replace(/\/rest\/v1\/?$/, '');
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SERVICE_KEY ||
    ''
  ).trim();
  if (!url || !key) {
    return null;
  }
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

function extractBearerToken(req: any): string {
  const rawAuth = String(req?.headers?.authorization || req?.headers?.Authorization || '').trim();
  return rawAuth.startsWith('Bearer ') ? rawAuth.slice(7).trim() : '';
}

function isValidApiKeyRequest(req: any): boolean {
  const configuredApiKey = (process.env.MOVEMENT_API_KEY || '').trim();
  if (!configuredApiKey) {
    return false;
  }
  const headerApiKey = String(req?.headers?.['x-api-key'] || '').trim();
  if (headerApiKey && timingSafeEqualStrings(headerApiKey, configuredApiKey)) {
    return true;
  }
  const bearerToken = extractBearerToken(req);
  if (bearerToken && timingSafeEqualStrings(bearerToken, configuredApiKey)) {
    return true;
  }
  return false;
}

async function authorizeMovementCaller(
  req: any,
  supabase: any | null
): Promise<{ ok: boolean; status: number; error?: string; operatorName?: string }> {
  if (isValidApiKeyRequest(req)) {
    return { ok: true, status: 200 };
  }

  const bearerToken = extractBearerToken(req);
  if (!bearerToken) {
    return {
      ok: false,
      status: 401,
      error: 'Authentification requise (clé API ou jeton session valide).',
    };
  }

  if (!supabase) {
    return {
      ok: false,
      status: 503,
      error: 'Service de stockage temporairement indisponible.',
    };
  }

  const { data: userData, error: userErr } = await supabase.auth.getUser(bearerToken);
  if (userErr || !userData?.user) {
    return {
      ok: false,
      status: 401,
      error: 'Clé API ou session utilisateur invalide.',
    };
  }

  const { data: rows, error: profErr } = await supabase
    .from('profiles')
    .select('id, display_name, role, is_active, permissions')
    .eq('auth_user_id', userData.user.id)
    .limit(1);

  if (profErr) {
    console.error('Movement caller profile lookup failed:', profErr.message);
    return {
      ok: false,
      status: 500,
      error: 'Erreur vérification des autorisations.',
    };
  }

  const profile = Array.isArray(rows) ? rows[0] : null;
  if (!profile || profile.is_active === false) {
    return { ok: false, status: 403, error: 'Profil utilisateur inactif ou introuvable.' };
  }

  const isAdmin = String(profile.role || '').toLowerCase() === 'admin';
  const canCreateCuves = Boolean(profile.permissions?.CUVES?.create);
  if (!isAdmin && !canCreateCuves) {
    return {
      ok: false,
      status: 403,
      error: 'Permission refusée : droit CUVES (création) requis.',
    };
  }

  return { ok: true, status: 200, operatorName: profile.display_name };
}

export default async function handler(req: any, res: any) {
  if (req?.method !== 'POST') {
    return sendJson(res, 405, { success: false, error: 'Méthode POST requise.' });
  }

  const supabase = getMovementSupabaseClient();
  const authResult = await authorizeMovementCaller(req, supabase);
  if (!authResult.ok) {
    return sendJson(res, authResult.status, { success: false, error: authResult.error });
  }

  if (!supabase) {
    return sendJson(res, 503, {
      success: false,
      error: 'Service de stockage temporairement indisponible.',
    });
  }

  try {
    let body: Record<string, any>;
    try {
      body = await readJsonBody(req);
    } catch (parseErr: any) {
      if (parseErr?.statusCode === 413) {
        return sendJson(res, 413, { success: false, error: 'Requête trop volumineuse.' });
      }
      return sendJson(res, 400, { success: false, error: 'Corps JSON invalide.' });
    }

    const rawMouv = body.mouvement || body;

    const rawLot = String(rawMouv.cuve_id || rawMouv.cuveId || rawMouv.lot || '').trim();
    if (!rawLot || rawLot.length > 64) {
      return sendJson(res, 400, {
        success: false,
        error: "Le paramètre 'cuve_id' ou 'lot' est obligatoire.",
      });
    }

    const rawQty = rawMouv.quantite !== undefined ? rawMouv.quantite : rawMouv.quantity;
    const numQty = Number(rawQty);
    if (!Number.isFinite(numQty) || numQty <= 0 || numQty > MAX_QUANTITY_LITRES) {
      return sendJson(res, 400, {
        success: false,
        error: "La quantité ('quantite') doit être comprise entre 0.01 et 1 000 000.",
      });
    }

    const rawClientId = String(rawMouv.client_id || rawMouv.clientId || '').trim();
    if (!rawClientId || rawClientId.length > 64) {
      return sendJson(res, 400, {
        success: false,
        error: "Le paramètre 'client_id' est obligatoire.",
      });
    }

    const { data: tanks, error: tErr } = await supabase
      .from('tanks')
      .select('*')
      .eq('is_deleted', false);
    if (tErr) {
      console.error('Movement tanks fetch error:', tErr.message);
      return sendJson(res, 500, { success: false, error: 'Erreur lecture des cuves.' });
    }

    const targetCuve = (tanks || []).find(
      (c: any) =>
        c.id === rawLot ||
        (c.code && String(c.code).trim().toUpperCase() === rawLot.toUpperCase())
    );
    if (!targetCuve) {
      return sendJson(res, 400, {
        success: false,
        error: 'Cuve introuvable : identifiant ou code de cuve invalide.',
      });
    }
    if (!targetCuve.is_active) {
      return sendJson(res, 400, {
        success: false,
        error: `La cuve '${targetCuve.name}' est désactivée. Aucun mouvement n'est autorisé.`,
      });
    }

    const rawType = String(
      rawMouv.type_mouvement || rawMouv.typeMouvement || rawMouv.type || 'ENTREE'
    ).toUpperCase();
    const isOut = rawType.includes('SORT') || rawType === 'OUT' || rawType.includes('LIVR');
    const opType = isOut ? 'SORTIE' : 'ENTREE';
    const direction = isOut ? 'OUT' : 'IN';

    const { data: tankMoves, error: tmFetchErr } = await supabase
      .from('tank_movements')
      .select('direction, quantity, party_id, operations!inner(status)')
      .eq('tank_id', targetCuve.id)
      .eq('operations.status', 'VALIDE');

    if (tmFetchErr) {
      console.error('Movement stock check error:', tmFetchErr.message);
      return sendJson(res, 500, { success: false, error: 'Erreur lecture du stock de cuve.' });
    }

    let currentStock = 0;
    for (const tm of tankMoves || []) {
      currentStock += tm.direction === 'IN' ? Number(tm.quantity) : -Number(tm.quantity);
    }

    if (direction === 'IN') {
      const remainingCap = Math.max(0, Number(targetCuve.capacity) - currentStock);
      if (numQty > remainingCap + 0.001) {
        return sendJson(res, 400, {
          success: false,
          error: `Capacité dépassée : la cuve '${targetCuve.name}' n'a que ${remainingCap.toFixed(1)} L de libre.`,
        });
      }
    } else if (numQty > currentStock + 0.001) {
      return sendJson(res, 400, {
        success: false,
        error: `Stock insuffisant dans '${targetCuve.name}' (${currentStock.toFixed(1)} L disponibles).`,
      });
    }

    const { data: parties, error: pErr } = await supabase
      .from('parties')
      .select('id, code, name, is_active')
      .eq('is_deleted', false);
    if (pErr) {
      console.error('Movement parties fetch error:', pErr.message);
      return sendJson(res, 500, { success: false, error: 'Erreur vérification du client.' });
    }

    const matchedParty = (parties || []).find(
      (p: any) =>
        p.is_active !== false &&
        (p.id === rawClientId ||
          (p.code && String(p.code).trim().toUpperCase() === rawClientId.toUpperCase()))
    );
    const partyId = matchedParty?.id;
    if (!partyId) {
      return sendJson(res, 400, {
        success: false,
        error: 'Client introuvable ou inactif pour cet identifiant.',
      });
    }

    if (direction === 'OUT') {
      let partyStock = 0;
      for (const tm of tankMoves || []) {
        if (tm.party_id === partyId) {
          partyStock += tm.direction === 'IN' ? Number(tm.quantity) : -Number(tm.quantity);
        }
      }
      if (numQty > partyStock + 0.001) {
        return sendJson(res, 400, {
          success: false,
          error: `Solde client insuffisant dans '${targetCuve.name}' (${partyStock.toFixed(1)} L).`,
        });
      }
    }

    const docType = direction === 'IN' ? 'REC' : 'SOR';
    const rawDate =
      rawMouv.date_mouvement || rawMouv.dateMouvement || rawMouv.created_at || new Date().toISOString();
    const parsedDate = new Date(rawDate);
    if (Number.isNaN(parsedDate.getTime())) {
      return sendJson(res, 400, {
        success: false,
        error: 'Format de date mouvement invalide.',
      });
    }
    const dateMouvement = parsedDate.toISOString();
    const year = parsedDate.getFullYear();

    let numeroBon = String(rawMouv.numero_bon || rawMouv.numeroBon || '').trim();
    if (numeroBon) {
      if (!/^[A-Z0-9-]{4,32}$/i.test(numeroBon)) {
        return sendJson(res, 400, {
          success: false,
          error: 'Format de numéro de bon invalide.',
        });
      }
    } else {
      const { data: seqBon, error: rpcErr } = await supabase.rpc('get_next_bon_number', {
        p_type: docType,
        p_year: year,
      });
      if (rpcErr || !seqBon) {
        console.error('Movement bon sequence error:', rpcErr?.message);
        return sendJson(res, 500, {
          success: false,
          error: 'Erreur lors de la génération du numéro de bon.',
        });
      }
      numeroBon = String(seqBon);
    }

    const roundedQty = Math.round(numQty * 100) / 100;
    const opId = randomUUID();
    const tmId = randomUUID();
    const utilisateur = String(
      authResult.operatorName || rawMouv.utilisateur || rawMouv.user || 'API Externe'
    )
      .trim()
      .slice(0, 100);
    const motif = String(
      rawMouv.motif ||
        rawMouv.reason ||
        (direction === 'IN' ? "Bon de Réception d'huile" : "Sortie d'huile")
    )
      .trim()
      .slice(0, 200);
    const observations =
      rawMouv.observations || rawMouv.note
        ? String(rawMouv.observations || rawMouv.note)
            .trim()
            .slice(0, 500)
        : null;

    const { error: opErr } = await supabase.from('operations').insert([
      {
        id: opId,
        doc_number: numeroBon,
        type: opType,
        party_id: partyId,
        operator: utilisateur,
        total_quantity: roundedQty,
        notes: observations || motif,
        status: 'VALIDE',
        operation_date: dateMouvement,
        allocations: [{ tank_id: targetCuve.id, quantity: roundedQty }],
      },
    ]);
    if (opErr) {
      console.error('Movement operation insert error:', opErr.message);
      return sendJson(res, 500, { success: false, error: 'Erreur enregistrement opération.' });
    }

    const { error: tmErr } = await supabase.from('tank_movements').insert([
      {
        id: tmId,
        operation_id: opId,
        tank_id: targetCuve.id,
        party_id: partyId,
        direction,
        quantity: roundedQty,
        notes: observations,
        created_at: dateMouvement,
      },
    ]);
    if (tmErr) {
      console.error('Movement tank_movement insert error:', tmErr.message);
      await supabase.from('operations').delete().eq('id', opId);
      return sendJson(res, 500, { success: false, error: 'Erreur enregistrement mouvement cuve.' });
    }

    await supabase
      .from('movements')
      .insert([
        {
          id: opId,
          numero_bon: numeroBon,
          type_mouvement: opType,
          cuve_id: targetCuve.id,
          client_id: partyId,
          quantite: roundedQty,
          date_mouvement: dateMouvement,
          motif,
          observations,
          utilisateur,
          est_annule: false,
        },
      ])
      .then(({ error: legErr }: any) => {
        if (legErr) console.warn('Legacy movements insert warning:', legErr.message);
      });

    await supabase
      .from('audit_logs')
      .insert([
        {
          id: randomUUID(),
          user_name: utilisateur,
          action: direction === 'IN' ? 'ENTREE_HUILE_API' : 'SORTIE_HUILE_API',
          module: 'CUVES',
          record_id: opId,
          details: `${opType} API de ${roundedQty} L dans ${targetCuve.name} (${numeroBon})`,
        },
      ])
      .then(({ error: logErr }: any) => {
        if (logErr) console.warn('Movement audit log warning:', logErr.message);
      });

    const nouveauStock =
      direction === 'IN' ? currentStock + roundedQty : Math.max(0, currentStock - roundedQty);
    return sendJson(res, 200, {
      success: true,
      mouvement: {
        id: opId,
        numeroBon,
        typeMouvement: opType,
        cuveId: targetCuve.id,
        clientId: partyId,
        quantite: roundedQty,
        dateMouvement,
        motif,
        observations,
        utilisateur,
        estAnnule: false,
      },
      stockActuel: nouveauStock,
      cuve: {
        id: targetCuve.id,
        numero: targetCuve.code,
        nom: targetCuve.name,
        stockActuel: nouveauStock,
      },
    });
  } catch (err: any) {
    console.error('Unhandled /api/movement error:', err);
    return sendJson(res, 500, {
      success: false,
      error: 'Erreur serveur lors du traitement du mouvement.',
    });
  }
}
