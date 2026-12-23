import { serve } from 'https://deno.land/std@0.190.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.8';
import { jwtVerify } from 'https://esm.sh/jose@5.9.6';

const corsHeaders = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-admin-token', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const signingKey = new TextEncoder().encode(Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } });
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const validDate = (value: unknown, optional = false) => optional && value === null || typeof value === 'string' && datePattern.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;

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
    if (body.action === 'display-name') {
      if (body.name === undefined) {
        const { data, error } = await db.from('delivery_admin_settings').select('display_name').eq('admin_username', adminUsername).maybeSingle();
        if (error) throw error;
        return response({ displayName: data?.display_name || null });
      }
      if (typeof body.name !== 'string' || !body.name.trim() || body.name.trim().length > 80) return response({ error: 'Informe um nome de exibição válido.' }, 400);
      const { data, error } = await db.from('delivery_admin_settings').upsert({ admin_username: adminUsername, display_name: body.name.trim(), updated_at: new Date().toISOString() }).select('display_name').single();
      if (error) throw error;
      return response({ displayName: data.display_name });
    }
    if (body.action === 'list') {
      const { data, error } = await db.from('service_orders').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return response({ orders: data });
    }
    if (body.action === 'save') {
      const order = body.order;
      const servicesValid = Array.isArray(order?.services) && order.services.length > 0 && order.services.length <= 30 && order.services.every((service: any) => service && typeof service.id === 'string' && typeof service.name === 'string' && service.name.length <= 150 && (!service.selected || Boolean(service.name.trim())) && typeof service.description === 'string' && service.description.length <= 500 && typeof service.details === 'string' && service.details.length <= 500 && typeof service.selected === 'boolean' && (service.quantity === null || Number.isFinite(service.quantity) && service.quantity >= 0) && typeof service.quantityUnit === 'string' && service.quantityUnit.length <= 40 && (service.price === null || Number.isFinite(service.price) && service.price >= 0) && typeof service.priceNote === 'string' && service.priceNote.length <= 100 && typeof service.priceUnit === 'string' && service.priceUnit.length <= 40);
      if (!order || (order.id !== undefined && !uuidPattern.test(order.id)) || typeof order.orderNumber !== 'string' || !/^OS-20\d{2}-[A-F0-9]{8}$/.test(order.orderNumber) || typeof order.clientName !== 'string' || !order.clientName.trim() || order.clientName.length > 180 || typeof order.clientDocument !== 'string' || order.clientDocument.length > 40 || typeof order.clientContact !== 'string' || order.clientContact.length > 180 || !validDate(order.issueDate) || !validDate(order.validUntil, true) || typeof order.responsible !== 'string' || order.responsible.length > 180 || typeof order.notes !== 'string' || order.notes.length > 8000 || (order.adBudget !== null && (!Number.isFinite(order.adBudget) || order.adBudget < 0)) || !servicesValid || !order.services.some((service: any) => service.selected && service.price !== null && Number.isFinite(service.price) && service.price > 0)) return response({ error: 'Confira os dados da OS e selecione ao menos um serviço com preço válido.' }, 400);
      let createdBy = adminUsername;
      if (order.id) {
        const { data: existing, error: existingError } = await db.from('service_orders').select('created_by').eq('id', order.id).maybeSingle();
        if (existingError) throw existingError;
        createdBy = existing?.created_by || adminUsername;
      }
      const row = { ...(order.id ? { id: order.id } : {}), order_number: order.orderNumber, client_name: order.clientName.trim(), client_document: order.clientDocument.trim(), client_contact: order.clientContact.trim(), issue_date: order.issueDate, valid_until: order.validUntil, responsible: order.responsible.trim(), notes: order.notes.trim(), ad_budget: order.adBudget, labor_fee: order.laborFee, services: order.services, created_by: createdBy };
      const { data, error } = await db.from('service_orders').upsert(row).select().single();
      if (error?.code === '23505') return response({ error: 'Esse número de OS já está sendo usado.' }, 409);
      if (error) throw error;
      return response({ order: data });
    }
    if (body.action === 'delete') {
      if (!uuidPattern.test(body.id || '')) return response({ error: 'Ordem de serviço inválida.' }, 400);
      const { error } = await db.from('service_orders').delete().eq('id', body.id);
      if (error) throw error;
      return response({ success: true });
    }
    return response({ error: 'Operação inválida.' }, 400);
  } catch (error) {
    console.error('[service-orders] Falha na operação', { message: error instanceof Error ? error.message : String(error) });
    return response({ error: 'Não foi possível concluir a operação da OS.' }, 500);
  }
});
