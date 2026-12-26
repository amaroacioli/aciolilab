import { useEffect, useMemo, useState } from "react";
import { ClipboardList, Download, Eye, FilePlus2, Pencil, Plus, Trash2, X } from "lucide-react";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { supabase } from "@/integrations/supabase/client";
import { getAdminToken } from "@/lib/client-deliveries";
import { showError, showSuccess } from "@/utils/toast";

type ServiceLine = { id: string; name: string; description: string; selected: boolean; quantity: number | null; quantityUnit: string; details: string; price: number | null; priceNote: string; priceUnit: string };
type ServiceOrder = { id: string; orderNumber: string; clientName: string; clientDocument: string; clientContact: string; issueDate: string; validUntil: string | null; responsible: string; notes: string; adBudget: number | null; laborFee: number | null; services: ServiceLine[]; createdBy: string; createdAt: string };
type DbOrder = { id: string; order_number: string; client_name: string; client_document: string; client_contact: string; issue_date: string; valid_until: string | null; responsible: string; notes: string; ad_budget: number | string | null; labor_fee: number | string | null; services: ServiceLine[]; created_by: string; created_at: string };
type OrderPayload = Omit<ServiceOrder, "id" | "createdBy" | "createdAt"> & { id?: string };

const serviceTemplates: ServiceLine[] = [
  { id: "video", name: "Vídeo", description: "", selected: false, quantity: 1, quantityUnit: "unidades", details: "", price: null, priceNote: "", priceUnit: "cada" },
  { id: "extra-visit", name: "Visita adicional de gravação", description: "", selected: false, quantity: 1, quantityUnit: "visitas", details: "", price: null, priceNote: "", priceUnit: "cada" },
  { id: "art", name: "Arte avulsa", description: "", selected: false, quantity: 1, quantityUnit: "artes", details: "", price: null, priceNote: "", priceUnit: "cada" },
  { id: "carousel", name: "Carrossel", description: "", selected: false, quantity: 1, quantityUnit: "páginas", details: "", price: null, priceNote: "", priceUnit: "cada" },
  { id: "website", name: "Site institucional", description: "", selected: false, quantity: 1, quantityUnit: "unidades", details: "", price: null, priceNote: "", priceUnit: "cada" },
  { id: "changes", name: "Alterações", description: "", selected: false, quantity: 1, quantityUnit: "alterações", details: "", price: null, priceNote: "", priceUnit: "cada" },
  { id: "event-coverage", name: "Cobertura de evento", description: "", selected: false, quantity: 1, quantityUnit: "eventos", details: "", price: null, priceNote: "", priceUnit: "cada" },
  { id: "landing", name: "Landing page", description: "", selected: false, quantity: 1, quantityUnit: "unidades", details: "", price: null, priceNote: "", priceUnit: "cada" },
  { id: "bio-form", name: "Formulário / Link na bio", description: "", selected: false, quantity: 1, quantityUnit: "unidades", details: "", price: null, priceNote: "", priceUnit: "cada" },
  { id: "ads", name: "Gestão de tráfego pago", description: "", selected: false, quantity: 1, quantityUnit: "unidades", details: "", price: null, priceNote: "", priceUnit: "cada" },
];
const cloneServices = () => serviceTemplates.map(item => ({ ...item }));
const money = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const localToday = () => { const date = new Date(); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`; };
const formatDate = (date: string | null) => date ? date.split("-").reverse().join("/") : "";
const toISODate = (date: string) => {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(date.trim());
  if (!match) return null;
  const [, day, month, year] = match;
  const parsed = new Date(Number(year), Number(month) - 1, Number(day));
  return parsed.getFullYear() === Number(year) && parsed.getMonth() === Number(month) - 1 && parsed.getDate() === Number(day) ? `${year}-${month}-${day}` : null;
};
const fromDb = (order: DbOrder): ServiceOrder => ({ id: order.id, orderNumber: order.order_number, clientName: order.client_name, clientDocument: order.client_document, clientContact: order.client_contact, issueDate: order.issue_date, validUntil: order.valid_until, responsible: order.responsible, notes: order.notes, adBudget: order.ad_budget === null ? null : Number(order.ad_budget), laborFee: order.labor_fee === null ? null : Number(order.labor_fee), services: order.services.map(service => service.id === "reels" ? { ...service, id: "video", name: "Vídeo" } : service), createdBy: order.created_by, createdAt: order.created_at });
const toDateInput = (value: string) => { const digits = value.replace(/[^0-9]/g, "").slice(0, 8); return digits.length > 4 ? `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}` : digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits; };
const newOrder = (responsible: string): OrderPayload => ({ orderNumber: `OS-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`, clientName: "", clientDocument: "", clientContact: "", issueDate: formatDate(localToday()), validUntil: null, responsible, notes: "", adBudget: null, laborFee: null, services: cloneServices() });
const defaultServiceDetails = (service: ServiceLine) => {
  const quantity = service.quantity ?? 1;
  const unit = service.quantityUnit || "unidades";
  const amount = `${quantity} ${unit}`;
  const templates: Record<string, string> = {
    video: `Produção e edição de ${quantity} ${quantity === 1 ? "vídeo" : "vídeos"}, com entrega digital do material final.`,
    "extra-visit": `${quantity} ${quantity === 1 ? "visita" : "visitas"} de gravação para captação de conteúdo em local combinado.`,
    art: `Criação de ${quantity} ${quantity === 1 ? "arte digital" : "artes digitais"} para publicação, incluindo até 2 rodadas de ajustes.`,
    carousel: `Criação de carrossel com ${quantity} ${quantity === 1 ? "página" : "páginas"}, organizado e preparado para publicação.`,
    website: "Desenvolvimento de site institucional responsivo, com estrutura e conteúdo alinhados. Domínio e hospedagem não inclusos.",
    changes: `Realização de ${quantity} ${quantity === 1 ? "alteração solicitada" : "alterações solicitadas"}, conforme ajustes acordados para o serviço.`,
    "event-coverage": `Cobertura audiovisual de ${quantity} ${quantity === 1 ? "evento" : "eventos"} — como casamento, festa infantil ou exposição — com captação no local e entrega digital do material acordado.`,
    landing: `Desenvolvimento de ${quantity} ${quantity === 1 ? "landing page responsiva" : "landing pages responsivas"}, com conteúdo e chamada para ação definidos conforme briefing.`,
    "bio-form": `Criação de ${quantity} ${quantity === 1 ? "formulário ou página" : "formulários ou páginas"} de links na bio para centralizar os canais e informações do cliente.`,
    ads: `Configuração e gestão de ${quantity} ${quantity === 1 ? "campanha" : "campanhas"} nas plataformas acordadas, com acompanhamento. A verba de anúncios não está inclusa.`,
  };
  return templates[service.id] || `Execução de ${amount} de ${service.name}, conforme escopo alinhado com o cliente.`;
};
const imageData = (src: string) => new Promise<{ data: string; width: number; height: number }>((resolve, reject) => {
  const image = new Image();
  image.onload = () => {
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d");
    if (!context) return reject(new Error("Não foi possível carregar o logo para o PDF."));
    context.drawImage(image, 0, 0);
    resolve({ data: canvas.toDataURL("image/png"), width: image.naturalWidth, height: image.naturalHeight });
  };
  image.onerror = () => reject(new Error("Não foi possível carregar o logo para o PDF."));
  image.src = src;
});

async function generateOrderPdf(order: ServiceOrder, download = true, responsibleName = order.createdBy): Promise<string> {
  const doc = new jsPDF({ format: "a4", unit: "mm" });
  const navy: [number, number, number] = [1, 29, 68];
  const cream: [number, number, number] = [247, 240, 214];
  const pale: [number, number, number] = [247, 240, 214];
  doc.setFillColor(...cream);
  doc.rect(0, 0, 210, 297, "F");
  try {
    const logo = await imageData(`${window.location.origin}/acioli-logo.png`);
    const scale = Math.min(18 / logo.width, 18 / logo.height);
    doc.addImage(logo.data, "PNG", 14, 9, logo.width * scale, logo.height * scale);
  } catch { /* Keep the PDF usable when an image cannot load. */ }
  doc.setTextColor(...navy);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text("ORDEM DE SERVIÇO · GUIA DO CLIENTE", 36, 19);
  doc.setFontSize(8.5);
  doc.text("CNPJ: 54.946.855/0001-39", 36, 25);
  doc.setFontSize(10);
  doc.text(order.orderNumber, 196, 17, { align: "right" });
  doc.setDrawColor(...navy);
  doc.setLineWidth(.6);
  doc.line(14, 31, 196, 31);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text("Serviços contratados e valores", 14, 41);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  const infoLines = [`Cliente: ${order.clientName}`, `Responsável: ${responsibleName}`, `Data da OS: ${formatDate(order.issueDate)}`];
  infoLines.forEach((line, index) => doc.text(line, 14, 49 + index * 5));
  const selected = order.services.filter(service => service.selected);
  autoTable(doc, {
    startY: 72,
    head: [["Serviço", "O que inclui / detalhes", "Quantidade", "Valor"]],
    body: selected.map(service => [service.name, defaultServiceDetails(service), `${service.quantity ?? 1} ${service.quantityUnit}`.trim(), money((service.price || 0) * (service.quantity ?? 1))]),
    theme: "grid",
    margin: { left: 14, right: 14 },
    styles: { font: "helvetica", fontSize: 7.5, cellPadding: 2.5, textColor: navy, lineColor: [211, 204, 167], lineWidth: .2, overflow: "linebreak" },
    headStyles: { fillColor: navy, textColor: cream, fontStyle: "bold" },
    alternateRowStyles: { fillColor: pale },
    columnStyles: { 0: { cellWidth: 35, fontStyle: "bold" }, 1: { cellWidth: 55 }, 2: { cellWidth: 40 }, 3: { cellWidth: 25 }, 4: { cellWidth: 27 } },
  });
  let y = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 72;
  y += 10;
  if (y > 260) { doc.addPage(); y = 24; }
  const total = selected.reduce((sum, service) => sum + (service.price || 0) * (service.quantity ?? 1), 0);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(`Valor final: ${money(total)}`, 196, y, { align: "right" });

  y += 12;
  if (y > 240) { doc.addPage(); y = 24; }
  const notesText = order.notes?.trim() || "";
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  const notesLines = notesText ? doc.splitTextToSize(notesText, 170) : [];
  const notesBoxHeight = Math.max(40, 14 + notesLines.length * 4.5 + 6);
  doc.setDrawColor(...navy);
  doc.setLineWidth(.3);
  doc.rect(14, y, 182, notesBoxHeight);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("Observações", 105, y + 7, { align: "center" });
  if (notesLines.length) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.text(notesLines, 105, y + 14, { align: "center" });
  }
  const url = URL.createObjectURL(doc.output("blob"));
  if (download) {
    const link = document.createElement("a");
    link.href = url;
    link.download = `${order.orderNumber}-${order.clientName.trim().replace(/[^\p{L}\p{N}-]+/gu, "-") || "cliente"}.pdf`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return url;
}

export default function ServiceOrdersPanel({ displayName }: { displayName: string }) {
  const [orders, setOrders] = useState<ServiceOrder[]>([]);
  const [draft, setDraft] = useState<OrderPayload>(() => newOrder(localStorage.getItem("acioli_admin_username") || sessionStorage.getItem("acioli_admin_username") || ""));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"orders" | "saved" | "clients">("orders");
  const [monthFilter, setMonthFilter] = useState("all");
  const [monthBasis, setMonthBasis] = useState<"issue" | "created">("issue");
  const [selectedClient, setSelectedClient] = useState("");

  const request = async (body: Record<string, unknown>) => {
    const { data, error } = await supabase.functions.invoke("service-orders", { body, headers: { "x-admin-token": getAdminToken() } });
    if (error) {
      let detail: { error?: string; code?: string } = {};
      if (error.context instanceof Response) { try { detail = await error.context.json(); } catch { /* Empty function responses can happen during network errors. */ } }
      if (detail.code === "ADMIN_SESSION_EXPIRED") {
        for (const storage of [localStorage, sessionStorage]) { storage.removeItem("acioli_delivery_token"); storage.removeItem("acioli_admin_auth"); }
      }
      throw new Error(detail.error || "Não foi possível acessar as ordens de serviço.");
    }
    return data as { orders?: DbOrder[]; order?: DbOrder; success?: boolean };
  };
  const loadOrders = async () => {
    setIsLoading(true);
    try { const result = await request({ action: "list" }); setOrders((result.orders || []).map(fromDb)); }
    catch (error) { showError(error instanceof Error ? error.message : "Não foi possível carregar as OS."); }
    finally { setIsLoading(false); }
  };
  useEffect(() => { void loadOrders(); }, []);

  const clients = useMemo(() => [...new Set(orders.map(order => order.clientName.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR")), [orders]);
  const monthOptions = useMemo(() => [...new Set(orders.flatMap(order => [order.issueDate.slice(0, 7), order.createdAt.slice(0, 7)]).filter(Boolean))].sort().reverse(), [orders]);
  const filteredOrders = useMemo(() => orders.filter(order => (monthFilter === "all" || (monthBasis === "issue" ? order.issueDate.slice(0, 7) : order.createdAt.slice(0, 7)) === monthFilter) && (activeTab !== "clients" || order.clientName === selectedClient)), [orders, monthFilter, monthBasis, activeTab, selectedClient]);
  const selectedCount = useMemo(() => draft.services.filter(service => service.selected).length, [draft.services]);
  const estimatedTotal = useMemo(() => draft.services.filter(service => service.selected && service.price !== null).reduce((sum, service) => sum + service.price! * (service.quantity ?? 1), 0), [draft.services]);
  const updateDraft = (updates: Partial<OrderPayload>) => setDraft(current => ({ ...current, ...updates }));
  const updateService = (id: string, updates: Partial<ServiceLine>) => updateDraft({ services: draft.services.map(service => service.id === id ? { ...service, ...updates } : service) });
  const addManualService = () => updateDraft({ services: [...draft.services, { id: `manual-${crypto.randomUUID()}`, name: "", description: "", selected: true, quantity: 1, quantityUnit: "unidades", details: "", price: null, priceNote: "", priceUnit: "cada" }] });
  const resetDraft = () => { setEditingId(null); setDraft(newOrder(localStorage.getItem("acioli_admin_username") || sessionStorage.getItem("acioli_admin_username") || "")); };
  const previewOrder = async (order: ServiceOrder) => {
    try { setPreviewUrl(await generateOrderPdf(order, false, displayName || order.createdBy)); }
    catch (error) { showError(error instanceof Error ? error.message : "Não foi possível visualizar o PDF."); }
  };
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  const saveOrder = async (downloadAfterSave = false) => {
    if (!draft.clientName.trim()) { showError("Informe o nome do cliente."); return; }
    if (!selectedCount) { showError("Selecione pelo menos um serviço para a OS."); return; }
    const issueDate = toISODate(draft.issueDate);
    const validUntil = draft.validUntil ? toISODate(draft.validUntil) : null;
    if (!issueDate) { showError("Informe uma data válida para a OS no formato dd/mm/aaaa."); return; }
    if (draft.validUntil && !validUntil) { showError("Informe uma validade válida no formato dd/mm/aaaa."); return; }
    if (draft.services.some(service => service.selected && (!service.name.trim() || service.price === null || service.price <= 0))) { showError("Informe o nome e o preço de cada serviço selecionado."); return; }
    const payload = { ...draft, issueDate, validUntil, id: editingId || undefined, clientDocument: "", clientContact: "", responsible: "", adBudget: null, laborFee: null };
    setIsSaving(true);
    try {
      const result = await request({ action: "save", order: payload });
      if (!result.order) throw new Error("Não foi possível salvar a OS.");
      const saved = fromDb(result.order);
      setOrders(current => editingId ? current.map(order => order.id === editingId ? saved : order) : [saved, ...current]);
      setEditingId(saved.id);
      setDraft({ ...payload, id: saved.id, orderNumber: saved.orderNumber, issueDate: formatDate(saved.issueDate), validUntil: formatDate(saved.validUntil), services: saved.services });
      showSuccess("Ordem de serviço salva na nuvem.");
      if (downloadAfterSave) await generateOrderPdf(saved, true, displayName || saved.createdBy);
    } catch (error) { showError(error instanceof Error ? error.message : "Não foi possível salvar a OS."); }
    finally { setIsSaving(false); }
  };

  const editOrder = (order: ServiceOrder) => {
    setEditingId(order.id);
    setDraft({ id: order.id, orderNumber: order.orderNumber, clientName: order.clientName, clientDocument: order.clientDocument, clientContact: order.clientContact, issueDate: formatDate(order.issueDate), validUntil: formatDate(order.validUntil), responsible: order.responsible, notes: order.notes, adBudget: order.adBudget, laborFee: order.laborFee, services: order.services });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const deleteOrder = async (order: ServiceOrder) => {
    if (!window.confirm(`Excluir a OS ${order.orderNumber}?`)) return;
    try { await request({ action: "delete", id: order.id }); setOrders(current => current.filter(item => item.id !== order.id)); if (editingId === order.id) resetDraft(); showSuccess("Ordem de serviço excluída."); }
    catch (error) { showError(error instanceof Error ? error.message : "Não foi possível excluir a OS."); }
  };

  return <section className="service-orders-panel space-y-7">
    <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[.2em] text-[#00c868]">DOCUMENTOS DO CLIENTE</p><h2 className="mt-2 text-3xl font-bold text-white">Ordens de serviço</h2><p className="mt-2 text-sm text-zinc-400">Consulte as OS por mês ou cliente.</p></div>{activeTab === "orders" && <button type="button" onClick={resetDraft} className="admin-primary inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold"><FilePlus2 size={17} />Nova OS</button>}</header>
    <nav className="flex flex-wrap gap-2 border-b border-[#011d44]/15 pb-3"><button type="button" onClick={() => setActiveTab("orders")} className={`rounded-lg px-4 py-2 text-sm font-semibold ${activeTab === "orders" ? "bg-[#011d44] text-[#f7f0d6]" : "text-zinc-500"}`}>Nova OS</button><button type="button" onClick={() => setActiveTab("saved")} className={`rounded-lg px-4 py-2 text-sm font-semibold ${activeTab === "saved" ? "bg-[#011d44] text-[#f7f0d6]" : "text-zinc-500"}`}>OS salvas</button><button type="button" onClick={() => setActiveTab("clients")} className={`rounded-lg px-4 py-2 text-sm font-semibold ${activeTab === "clients" ? "bg-[#011d44] text-[#f7f0d6]" : "text-zinc-500"}`}>Clientes</button></nav>
    <div className="flex flex-wrap items-end gap-3 rounded-xl border border-[#011d44]/15 bg-[#f7f0d6]/50 p-4">
      <label className="text-xs font-semibold text-zinc-500">Mês<select value={monthFilter} onChange={event => setMonthFilter(event.target.value)} className="admin-input mt-1 block min-w-48 rounded-lg border px-3 py-2 text-sm"><option value="all">Todos os meses</option>{monthOptions.map(month => <option key={month} value={month}>{new Date(`${month}-01T12:00:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}</option>)}</select></label>
      <label className="text-xs font-semibold text-zinc-500">Considerar mês<select value={monthBasis} onChange={event => setMonthBasis(event.target.value as "issue" | "created")} className="admin-input mt-1 block min-w-48 rounded-lg border px-3 py-2 text-sm"><option value="issue">Data da OS</option><option value="created">Data de cadastro da OS</option></select></label>
    </div>
    {activeTab === "clients" && <section className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-5"><h3 className="font-bold text-white">Clientes cadastrados</h3><p className="mt-1 text-xs text-zinc-500">Os clientes são cadastrados ao criar uma OS. Selecione um para consultar suas ordens.</p>{clients.length ? <div className="mt-4 flex flex-wrap gap-2">{clients.map(clientName => <button key={clientName} type="button" onClick={() => setSelectedClient(clientName)} className={`rounded-lg border px-3 py-2 text-sm ${selectedClient === clientName ? "border-[#011d44] bg-[#011d44] text-[#f7f0d6]" : "border-zinc-700 text-zinc-300"}`}>{clientName}</button>)}</div> : <p className="mt-4 text-sm text-zinc-500">Ainda não há clientes cadastrados.</p>}</section>}

    <div className={`grid gap-6 ${activeTab === "orders" ? "xl:grid-cols-[minmax(0,1.25fr)_minmax(330px,.75fr)]" : "grid-cols-1"}`}>
      {activeTab === "orders" && <form onSubmit={event => { event.preventDefault(); void saveOrder(); }} className="admin-card space-y-6 rounded-2xl border p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4"><div><h3 className="text-xl font-bold text-white">{editingId ? "Editar ordem de serviço" : "Dados da OS"}</h3><p className="mt-1 text-xs text-zinc-500">Número gerado automaticamente: <strong className="text-[#00c868]">{draft.orderNumber}</strong></p></div><span className="text-xs font-semibold text-zinc-500">{selectedCount} serviços selecionados</span></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-xs font-semibold text-zinc-500 sm:col-span-2">Nome do cliente<input required maxLength={180} value={draft.clientName} onChange={event => updateDraft({ clientName: event.target.value })} className="admin-input mt-2 w-full rounded-xl border px-3 py-3 text-sm" placeholder="Nome ou razão social" /></label>
          <label className="text-xs font-semibold text-zinc-500">Data da OS<input required type="text" inputMode="numeric" maxLength={10} placeholder="dd/mm/aaaa" value={draft.issueDate} onChange={event => updateDraft({ issueDate: toDateInput(event.target.value) })} className="admin-input mt-2 w-full rounded-xl border px-3 py-3 text-sm" /></label>
        </div>

        <div className="space-y-3"><div className="flex items-end justify-between gap-3 border-b pb-3"><div><h3 className="text-xl font-bold text-white">Serviços</h3><p className="mt-1 text-xs text-zinc-500">Selecione os serviços e informe o preço.</p></div><button type="button" onClick={addManualService} className="os-pdf-button inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-xs font-semibold"><Plus size={14} />Adicionar serviço</button></div>
          <div className="space-y-3">{draft.services.map(service => <article key={service.id} className={`service-choice rounded-xl border p-4 ${service.selected ? "is-selected" : ""}`}><div className="flex items-start gap-3"><input type="checkbox" checked={service.selected} onChange={event => updateService(service.id, { selected: event.target.checked })} className="mt-1 h-4 w-4 accent-[#012656]" />{service.id.startsWith("manual-") ? <input required value={service.name} onChange={event => updateService(service.id, { name: event.target.value })} placeholder="Nome do serviço" className="admin-input w-full rounded-lg border px-3 py-2 text-sm" /> : <strong className="block text-sm text-white">{service.name}</strong>}</div>
            {service.selected && <div className="mt-4 grid items-start gap-3 border-t pt-4 sm:grid-cols-2">
              {service.quantityUnit && <label className="text-xs font-semibold text-zinc-500">Quantidade de {service.quantityUnit}<input type="number" min="0" step="1" value={service.quantity ?? ""} onChange={event => updateService(service.id, { quantity: event.target.value === "" ? null : Number(event.target.value) })} className="admin-input mt-2 w-full rounded-lg border px-3 py-2.5 text-sm" placeholder="Quantidade" /></label>}
              <label className="text-xs font-semibold text-zinc-500">Preço (R$)<input required type="number" min="0.01" step="0.01" value={service.price ?? ""} onChange={event => updateService(service.id, { price: event.target.value === "" ? null : Number(event.target.value) })} className="admin-input mt-2 w-full rounded-lg border px-3 py-2.5 text-sm" placeholder="0,00" /></label>
              <div className="sm:col-span-2"><p className="text-xs font-semibold text-zinc-500">O que inclui / detalhes</p><p className="admin-input mt-2 rounded-lg border px-3 py-2.5 text-sm leading-relaxed">{defaultServiceDetails(service)}</p></div>
              <label className="text-xs font-semibold text-zinc-500 sm:col-span-2">Observações (opcional)<textarea rows={2} value={service.details} onChange={event => updateService(service.id, { details: event.target.value })} className="admin-input mt-2 w-full resize-y rounded-lg border px-3 py-2.5 text-sm" placeholder="Anotações adicionais sobre este serviço" /></label>
            </div>}
          </article>)}</div>
        </div>

        <div className="space-y-3"><div className="flex items-end justify-between gap-3 border-b pb-3"><div><h3 className="text-xl font-bold text-white">Observações da OS</h3><p className="mt-1 text-xs text-zinc-500">Informações adicionais que aparecerão no PDF.</p></div></div><textarea rows={3} value={draft.notes} onChange={event => updateDraft({ notes: event.target.value })} className="admin-input w-full resize-y rounded-lg border px-3 py-2.5 text-sm" placeholder="Observações gerais da ordem de serviço..." /></div>

        <div className="os-total rounded-xl border p-4"><p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Valor final</p><p className="mt-1 text-2xl font-bold text-white">{money(estimatedTotal)}</p></div>
        <div className="flex flex-col gap-3 sm:flex-row"><button type="submit" disabled={isSaving} className="admin-primary inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold disabled:opacity-60"><Plus size={17} />{isSaving ? "Salvando..." : editingId ? "Salvar alterações" : "Salvar OS"}</button><button type="button" disabled={isSaving} onClick={() => void saveOrder(true)} className="os-pdf-button inline-flex flex-1 items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-bold disabled:opacity-60"><Download size={17} />Salvar e gerar PDF</button></div>
      </form>}

      <aside className="admin-card h-fit rounded-2xl border p-5 sm:p-6"><div className="flex items-center gap-3 border-b pb-4"><ClipboardList className="text-[#00c868]" size={20} /><div><h3 className="text-xl font-bold text-white">OS salvas</h3><p className="text-xs text-zinc-500">{filteredOrders.length} ordens de serviço</p></div></div>
        {isLoading ? <p className="py-8 text-center text-sm text-zinc-500">Carregando ordens...</p> : filteredOrders.length ? <div className="mt-2 divide-y">{filteredOrders.map(order => <article key={order.id} className="py-4"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="text-xs font-bold text-[#00c868]">{order.orderNumber}</p><h4 className="mt-1 truncate text-sm font-semibold text-white">{order.clientName}</h4><p className="mt-1 text-xs text-zinc-500">{formatDate(order.issueDate)} · {order.services.filter(service => service.selected).length} serviços</p></div><button type="button" onClick={() => editOrder(order)} className="theme-toggle rounded-lg border p-2" aria-label={`Editar ${order.orderNumber}`}><Pencil size={15} /></button></div><div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={() => void previewOrder(order)} className="os-pdf-button inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold"><Eye size={14} />Visualizar PDF</button><button type="button" onClick={() => void generateOrderPdf(order, true, displayName || order.createdBy).catch(error => showError(error instanceof Error ? error.message : "Não foi possível gerar o PDF."))} className="os-pdf-button inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold"><Download size={14} />Baixar PDF</button><button type="button" onClick={() => void deleteOrder(order)} className="os-delete-button inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold"><Trash2 size={14} />Excluir</button></div></article>)}</div> : <p className="py-10 text-center text-sm text-zinc-500">Nenhuma OS salva neste filtro.</p>}
      </aside>
    </div>
    {previewUrl && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-3 sm:p-6" role="dialog" aria-modal="true" aria-label="Visualização da ordem de serviço"><div className="flex h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#011d44]/20 bg-[#f7f0d6] shadow-2xl"><div className="flex items-center justify-between border-b border-[#011d44]/15 px-4 py-3 text-[#011d44]"><strong>Visualizar ordem de serviço</strong><button type="button" onClick={() => setPreviewUrl(null)} className="rounded-lg p-2 hover:bg-[#011d44]/10" aria-label="Fechar visualização"><X size={18} /></button></div><iframe title="Pré-visualização do PDF da ordem de serviço" src={previewUrl} className="min-h-0 flex-1" /></div></div>}
    <style>{`.service-orders-panel .service-choice{background:#f7f0d6;border-color:rgba(1,29,68,.17)}.service-orders-panel .service-choice.is-selected{background:rgba(1,29,68,.05);border-color:rgba(1,29,68,.45)}.service-orders-panel .os-total{background:rgba(1,29,68,.035);border-color:rgba(1,29,68,.18)}.service-orders-panel .os-pdf-button{background:transparent;border-color:rgba(1,29,68,.25);color:#011d44}.service-orders-panel .os-delete-button{border-color:rgba(162,64,53,.25);color:#a24035}.admin-theme.dark-theme .service-orders-panel .service-choice{background:#172333;border-color:rgba(247,240,214,.14)}.admin-theme.dark-theme .service-orders-panel .service-choice.is-selected{background:rgba(247,240,214,.08);border-color:rgba(247,240,214,.4)}.admin-theme.dark-theme .service-orders-panel .os-total{background:rgba(247,240,214,.05);border-color:rgba(247,240,214,.15)}.admin-theme.dark-theme .service-orders-panel .os-pdf-button{border-color:rgba(247,240,214,.2);color:#f7f0d6}.admin-theme.dark-theme .service-orders-panel .os-delete-button{border-color:rgba(239,138,125,.25);color:#ef8a7d}`}</style>
  </section>;
}
