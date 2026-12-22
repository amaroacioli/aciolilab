import { serve } from 'https://deno.land/std@0.190.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.8';
import { jwtVerify } from 'https://esm.sh/jose@5.9.6';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-admin-token',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const signingKey = new TextEncoder().encode(Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } });
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const monthPattern = /^20(?:2[6-9]|3[0-5])-(?:0[1-9]|1[0-2])$/;
const datePattern = /^20(?:2[6-9]|3[0-5])-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/;

serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return response({ error: 'Método não permitido.' }, 405);
  let adminUsername = '';
  try {
    const { payload } = await jwtVerify(req.headers.get('x-admin-token') || '', signingKey, { issuer: 'acioli-deliveries', audience: 'delivery-admin', algorithms: ['HS256'] });
    if (payload.role !== 'delivery-admin') return response({ error: 'Acesso negado.' }, 403);
    adminUsername = typeof payload.sub === 'string' ? payload.sub : 'Admin';
  } catch {
    return response({ error: 'Sua sessão expirou. Entre novamente no painel.', code: 'ADMIN_SESSION_EXPIRED' }, 401);
  }

  try {
    const body = await req.json();
    if (body.action === 'list') {
      const { data, error } = await db.from('finance_entries').select('*').order('reference_month').order('due_date');
      if (error) throw error;
      return response({ entries: data });
    }
    if (body.action === 'save') {
      const entry = body.entry;
      if (!entry || (entry.id !== undefined && !uuidPattern.test(entry.id)) || typeof entry.title !== 'string' || !entry.title.trim() || entry.title.length > 180 || typeof entry.client !== 'string' || !entry.client.trim() || entry.client.length > 180 || !Number.isFinite(entry.amount) || entry.amount <= 0 || entry.amount > 9999999999.99 || !monthPattern.test(entry.month) || typeof entry.received !== 'boolean' || (entry.received ? entry.dueDate !== null : entry.dueDate !== null && (typeof entry.dueDate !== 'string' || !datePattern.test(entry.dueDate)))) {
        return response({ error: 'Confira os dados do lançamento e a data de recebimento.' }, 400);
      }
      let createdBy = adminUsername;
      if (entry.id) {
        const { data: existing, error: existingError } = await db.from('finance_entries').select('created_by').eq('id', entry.id).maybeSingle();
        if (existingError) throw existingError;
        createdBy = existing?.created_by || adminUsername;
      }
      const row = { ...(entry.id ? { id: entry.id } : {}), title: entry.title.trim(), client: entry.client.trim(), amount: Math.round(entry.amount * 100) / 100, reference_month: entry.month, due_date: entry.dueDate, received: entry.received, created_by: createdBy };
      const { data, error } = await db.from('finance_entries').upsert(row).select().single();
      if (error) throw error;
      return response({ entry: data });
    }
    if (body.action === 'delete') {
      if (!uuidPattern.test(body.id || '')) return response({ error: 'Lançamento inválido.' }, 400);
      const { error } = await db.from('finance_entries').delete().eq('id', body.id);
      if (error) throw error;
      return response({ success: true });
    }
    return response({ error: 'Operação inválida.' }, 400);
  } catch (error) {
    console.error('[finance] Falha na operação', { message: error instanceof Error ? error.message : String(error) });
    return response({ error: 'Não foi possível salvar os dados financeiros. Tente novamente.' }, 500);
  }
});
