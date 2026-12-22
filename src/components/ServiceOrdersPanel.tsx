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
  { id: "reels", name: "Pacote Reels completo", description: "2 visitas/mês, até 4 vídeos por visita, 8 vídeos por mês", selected: false, quantity: null, quantityUnit: "", details: "", price: null, priceNote: "", priceUnit: "por mês" },
  { id: "extra-visit", name: "Visita adicional de gravação", description: "Até 4 vídeos por visita", selected: false, quantity: null, quantityUnit: "visitas", details: "", price: 350, priceNote: "", priceUnit: "por visita" },
  { id: "art", name: "Arte avulsa (Photoshop)", description: "1 arte, até 2 rodadas de ajustes", selected: false, quantity: 1, quantityUnit: "artes", details: "", price: 50, priceNote: "", priceUnit: "cada" },
  { id: "carousel", name: "Carrossel", description: "", selected: false, quantity: null, quantityUnit: "lâminas", details: "", price: 135, priceNote: "A partir de", priceUnit: "" },
  { id: "website", name: "Site institucional", description: "", selected: false, quantity: null, quantityUnit: "páginas", details: "", price: null, priceNote: "De R$ 1.500,00 a R$ 2.800,00", priceUnit: "" },
  { id: "landing", name: "Landing page", description: "", selected: false, quantity: null, quantityUnit: "integrações", details: "", price: 850, priceNote: "A partir de", priceUnit: "" },
  { id: "bio-form", name: "Formulário / Link na bio", description: "Conforme orçamento", selected: false, quantity: null, quantityUnit: "", details: "", price: null, priceNote: "Conforme orçamento", priceUnit: "" },
  { id: "ads", name: "Gestão de tráfego pago", description: "Relatório mensal", selected: false, quantity: null, quantityUnit: "campanhas", details: "", price: 850, priceNote: "A partir de", priceUnit: "por mês" },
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
const fromDb = (order: DbOrder): ServiceOrder => ({ id: order.id, orderNumber: order.order_number, clientName: order.client_name, clientDocument: order.client_document, clientContact: order.client_contact, issueDate: order.issue_date, validUntil: order.valid_until, responsible: order.responsible, notes: order.notes, adBudget: order.ad_budget === null ? null : Number(order.ad_budget), laborFee: order.labor_fee === null ? null : Number(order.labor_fee), services: order.services, createdBy: order.created_by, createdAt: order.created_at });
const toDateInput = (value: string) => { const digits = value.replace(/\\D/g, "").slice(0, 8); return digits.length > 4 ? `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}` : digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits; };
const newOrder = (responsible: string): OrderPayload => ({ orderNumber: `OS-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`, clientName: "", clientDocument: "", clientContact: "", issueDate: formatDate(localToday()), validUntil: null, responsible, notes: "", adBudget: null, laborFee: null, services: cloneServices() });
const priceText = (service: ServiceLine) => {
  if (service.price === null) return service.priceNote || "Valor a definir";
  if (service.priceNote.startsWith("De R$")) return `${service.priceNote} · Proposta fechada: ${money(service.price)}`;
  return `${service.priceNote ? `${service.priceNote} ` : ""}${money(service.price)}${service.priceUnit ? ` ${service.priceUnit}` : ""}`;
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

async function generateOrderPdf(order: ServiceOrder, download = true): Promise<string> {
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
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("ACIOLI COMPANY", 36, 17);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text("ORDEM DE SERVIÇO · GUIA DO CLIENTE", 36, 23);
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
  const infoLines = [
    `Cliente: ${order.clientName}`,
    ...(order.clientDocument || order.clientContact ? [`${order.clientDocument ? `CPF/CNPJ: ${order.clientDocument}` : ""}${order.clientDocument && order.clientContact ? "    " : ""}${order.clientContact ? `Contato: ${order.clientContact}` : ""}`] : []),
    `Data da OS: ${formatDate(order.issueDate)}${order.validUntil ? `    Validade: ${formatDate(order.validUntil)}` : ""}`,
    ...(order.responsible ? [`Responsável: ${order.responsible}`] : []),
  ];
  infoLines.forEach((line, index) => doc.text(line, 14, 49 + index * 5));
  const selected = order.services.filter(service => service.selected);
  autoTable(doc, {
    startY: 72,
    head: [["Serviço", "O que inclui / detalhes", "Quantidade", "Valor"]],
    body: selected.map(service => [service.name, [service.description, service.details].filter(Boolean).join("\n"), service.quantity !== null ? `${service.quantity} ${service.quantityUnit}`.trim() : "—", priceText(service)]),
    theme: "grid",
    margin: { left: 14, right: 14 },
    styles: { font: "helvetica", fontSize: 8, cellPadding: 3, textColor: navy, lineColor: [211, 204, 167], lineWidth: .2, overflow: "linebreak" },
    headStyles: { fillColor: navy, textColor: cream, fontStyle: "bold" },
    alternateRowStyles: { fillColor: pale },
    columnStyles: { 0: { cellWidth: 43, fontStyle: "bold" }, 1: { cellWidth: 70 }, 2: { cellWidth: 25 }, 3: { cellWidth: 44 } },
  });
  let y = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 72;
  y += 8;
  const total = selected.filter(service => service.price !== null).reduce((sum, service) => sum + service.price! * (["por visita", "cada"].includes(service.priceUnit) && service.quantity !== null ? service.quantity : 1), 0);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(`Total dos serviços: ${money(total)}`, 14, y);
  y += 6;
  doc.text(`Mão de obra / gestão: ${order.laborFee === null ? "—" : money(order.laborFee)}`, 14, y);
  y += 10;
  if (order.adBudget !== null) {
    doc.setFillColor(...pale);
    doc.roundedRect(14, y, 182, 12, 1, 1, "F");
    doc.setFont("helvetica", "bold");
    doc.text(`Verba de anúncios: ${money(order.adBudget)} por mês, paga diretamente à plataforma e não inclusa nos valores acima.`, 18, y + 7.5, { maxWidth: 174 });
    y += 18;
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("Fora do escopo", 14, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  const outside = "Locução profissional, atores e modelos, locação de espaço, impressão de materiais, produção de fotos, manutenção de site após a garantia e qualquer item não marcado acima.";
  const outsideLines = doc.splitTextToSize(outside, 182);
  doc.text(outsideLines, 14, y + 5);
  y += 13 + outsideLines.length * 4;
  if (order.notes) {
    doc.setFont("helvetica", "bold");
    doc.text("Observações", 14, y);
    doc.setFont("helvetica", "normal");
    const noteLines = doc.splitTextToSize(order.notes, 182);
    doc.text(noteLines, 14, y + 5);
    y += 12 + noteLines.length * 4;
  }
  if (y > 255) { doc.addPage(); y = 24; }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("Assinaturas", 14, y + 5);
  doc.setDrawColor(...navy);
  doc.line(14, y + 29, 91, y + 29);
  doc.line(119, y + 29, 196, y + 29);
  doc.setFontSize(8);
  doc.text("ACIOLI COMPANY · CONTRATADA", 14, y + 34);
  doc.text(order.clientName, 119, y + 34);
  doc.text("CPF/CNPJ: __________________________", 14, y + 39);
  doc.text(`CPF/CNPJ: ${order.clientDocument || "__________________________"}`, 119, y + 39);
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

export default function ServiceOrdersPanel() {
  const [orders, setOrders] = useState<ServiceOrder[]>([]);
  const [draft, setDraft] = useState<OrderPayload>(() => newOrder(localStorage.getItem("acioli_admin_username") || sessionStorage.getItem("acioli_admin_username") || ""));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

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

  const selectedCount = useMemo(() => draft.services.filter(service => service.selected).length, [draft.services]);
  const estimatedTotal = useMemo(() => draft.services.filter(service => service.selected && service.price !== null).reduce((sum, service) => sum + service.price! * (["por visita", "cada"].includes(service.priceUnit) && service.quantity !== null ? service.quantity : 1), 0), [draft.services]);
  const updateDraft = (updates: Partial<OrderPayload>) => setDraft(current => ({ ...current, ...updates }));
  const updateService = (id: string, updates: Partial<ServiceLine>) => updateDraft({ services: draft.services.map(service => service.id === id ? { ...service, ...updates } : service) });
  const resetDraft = () => { setEditingId(null); setDraft(newOrder(localStorage.getItem("acioli_admin_username") || sessionStorage.getItem("acioli_admin_username") || "")); };
  const previewOrder = async (order: ServiceOrder) => {
    try { setPreviewUrl(await generateOrderPdf(order, false)); }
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
    if (draft.laborFee === null || !Number.isFinite(draft.laborFee) || draft.laborFee <= 0) { showError("Informe o valor da sua mão de obra/gestão."); return; }
    const payload = { ...draft, issueDate, validUntil, id: editingId || undefined };
    setIsSaving(true);
    try {
      const result = await request({ action: "save", order: payload });
      if (!result.order) throw new Error("Não foi possível salvar a OS.");
      const saved = fromDb(result.order);
      setOrders(current => editingId ? current.map(order => order.id === editingId ? saved : order) : [saved, ...current]);
      setEditingId(saved.id);
      setDraft({ ...payload, id: saved.id, orderNumber: saved.orderNumber, issueDate: formatDate(saved.issueDate), validUntil: formatDate(saved.validUntil), services: saved.services });
      showSuccess("Ordem de serviço salva na nuvem.");
      if (downloadAfterSave) await generateOrderPdf(saved);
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
    <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[.2em] text-[#00c868]">DOCUMENTOS DE CLIENTE</p><h2 className="mt-2 text-3xl font-bold text-white">Ordens de serviço</h2><p className="mt-2 text-sm text-zinc-400">Preencha a contratação, salve no painel e gere o PDF para o cliente.</p></div><button type="button" onClick={resetDraft} className="admin-primary inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold"><FilePlus2 size={17} />Nova OS</button></header>

    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(330px,.75fr)]">
      <form onSubmit={event => { event.preventDefault(); void saveOrder(); }} className="admin-card space-y-6 rounded-2xl border p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4"><div><h3 className="text-xl font-bold text-white">{editingId ? "Editar ordem de serviço" : "Dados da OS"}</h3><p className="mt-1 text-xs text-zinc-500">Número gerado automaticamente: <strong className="text-[#00c868]">{draft.orderNumber}</strong></p></div><span className="text-xs font-semibold text-zinc-500">{selectedCount} serviços selecionados</span></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-xs font-semibold text-zinc-500 sm:col-span-2">Nome do cliente<input required maxLength={180} value={draft.clientName} onChange={event => updateDraft({ clientName: event.target.value })} className="admin-input mt-2 w-full rounded-xl border px-3 py-3 text-sm" placeholder="Nome ou razão social" /></label>
          <label className="text-xs font-semibold text-zinc-500">CPF/CNPJ<input value={draft.clientDocument} onChange={event => updateDraft({ clientDocument: event.target.value })} className="admin-input mt-2 w-full rounded-xl border px-3 py-3 text-sm" placeholder="Documento do cliente" /></label>
          <label className="text-xs font-semibold text-zinc-500">Contato<input value={draft.clientContact} onChange={event => updateDraft({ clientContact: event.target.value })} className="admin-input mt-2 w-full rounded-xl border px-3 py-3 text-sm" placeholder="Telefone ou e-mail" /></label>
          <label className="text-xs font-semibold text-zinc-500">Data da OS<input required type="text" inputMode="numeric" maxLength={10} placeholder="dd/mm/aaaa" value={draft.issueDate} onChange={event => updateDraft({ issueDate: toDateInput(event.target.value) })} className="admin-input mt-2 w-full rounded-xl border px-3 py-3 text-sm" /></label>
          <label className="text-xs font-semibold text-zinc-500">Validade da proposta<input type="text" inputMode="numeric" maxLength={10} placeholder="dd/mm/aaaa" value={draft.validUntil || ""} onChange={event => updateDraft({ validUntil: toDateInput(event.target.value) || null })} className="admin-input mt-2 w-full rounded-xl border px-3 py-3 text-sm" /></label>
          <label className="text-xs font-semibold text-zinc-500 sm:col-span-2">Responsável<input value={draft.responsible} onChange={event => updateDraft({ responsible: event.target.value })} className="admin-input mt-2 w-full rounded-xl border px-3 py-3 text-sm" placeholder="Pessoa responsável pelo atendimento" /></label>
        </div>

        <div className="space-y-3"><div className="flex items-end justify-between gap-3 border-b pb-3"><div><h3 className="text-xl font-bold text-white">Serviços e valores</h3><p className="mt-1 text-xs text-zinc-500">Marque os serviços contratados e ajuste quantidades e valores.</p></div></div>
          <div className="space-y-3">{draft.services.map(service => <article key={service.id} className={`service-choice rounded-xl border p-4 ${service.selected ? "is-selected" : ""}`}><label className="flex cursor-pointer items-start gap-3"><input type="checkbox" checked={service.selected} onChange={event => updateService(service.id, { selected: event.target.checked })} className="mt-1 h-4 w-4 accent-[#012656]" /><span><strong className="block text-sm text-white">{service.name}</strong>{service.description && <span className="mt-1 block text-xs text-zinc-500">{service.description}</span>}</span></label>
            {service.selected && <div className="mt-4 grid gap-3 border-t pt-4 sm:grid-cols-2">
              {service.quantityUnit && <label className="text-xs font-semibold text-zinc-500">Quantidade de {service.quantityUnit}<input type="number" min="0" step="1" value={service.quantity ?? ""} onChange={event => updateService(service.id, { quantity: event.target.value === "" ? null : Number(event.target.value) })} className="admin-input mt-2 w-full rounded-lg border px-3 py-2.5 text-sm" placeholder="Quantidade" /></label>}
              {service.quantityUnit === "integrações" && <label className="text-xs font-semibold text-zinc-500">Quais integrações?<input value={service.details} onChange={event => updateService(service.id, { details: event.target.value })} className="admin-input mt-2 w-full rounded-lg border px-3 py-2.5 text-sm" placeholder="Ex.: agenda e CRM" /></label>}
              {service.id === "ads" && <label className="text-xs font-semibold text-zinc-500">Plataformas e campanhas<input value={service.details} onChange={event => updateService(service.id, { details: event.target.value })} className="admin-input mt-2 w-full rounded-lg border px-3 py-2.5 text-sm" placeholder="Meta Ads, Google Ads..." /></label>}
              <label className="text-xs font-semibold text-zinc-500">Valor (R$)<input type="number" min="0" step="0.01" value={service.price ?? ""} onChange={event => updateService(service.id, { price: event.target.value === "" ? null : Number(event.target.value) })} className="admin-input mt-2 w-full rounded-lg border px-3 py-2.5 text-sm" placeholder="A definir" /></label>
              <label className="text-xs font-semibold text-zinc-500">Observação de valor<input value={service.priceNote} onChange={event => updateService(service.id, { priceNote: event.target.value })} className="admin-input mt-2 w-full rounded-lg border px-3 py-2.5 text-sm" placeholder="Ex.: a partir de / valor a definir" /></label>
              {service.id === "website" && <label className="text-xs font-semibold text-zinc-500 sm:col-span-2">Integrações<input value={service.details} onChange={event => updateService(service.id, { details: event.target.value })} className="admin-input mt-2 w-full rounded-lg border px-3 py-2.5 text-sm" placeholder="Ex.: agenda, CRM, WhatsApp" /></label>}
            </div>}
          </article>)}</div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-xs font-semibold text-zinc-500">Saldo para anúncios (opcional)<input type="number" min="0" step="0.01" value={draft.adBudget ?? ""} onChange={event => updateDraft({ adBudget: event.target.value === "" ? null : Number(event.target.value) })} className="admin-input mt-2 w-full rounded-xl border px-3 py-3 text-sm" placeholder="0,00" /></label>
          <label className="text-xs font-semibold text-zinc-500">Minha mão de obra / gestão (obrigatório)<input required type="number" min="0.01" step="0.01" value={draft.laborFee ?? ""} onChange={event => updateDraft({ laborFee: event.target.value === "" ? null : Number(event.target.value) })} className="admin-input mt-2 w-full rounded-xl border px-3 py-3 text-sm" placeholder="Valor da sua gestão" /></label>
          <div className="os-total rounded-xl border p-3"><p className="text-xs font-semibold text-zinc-500">Total estimado dos valores definidos</p><p className="mt-1 text-xl font-bold text-white">{money(estimatedTotal)}</p><p className="mt-1 text-[11px] text-zinc-500">Valores “a partir de” ou em proposta podem mudar o total final.</p></div>
          <label className="text-xs font-semibold text-zinc-500 sm:col-span-2">Observações<textarea maxLength={8000} rows={4} value={draft.notes} onChange={event => updateDraft({ notes: event.target.value })} className="admin-input mt-2 w-full resize-y rounded-xl border px-3 py-3 text-sm" placeholder="Prazos, condições ou alinhamentos importantes" /></label>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row"><button type="submit" disabled={isSaving} className="admin-primary inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold disabled:opacity-60"><Plus size={17} />{isSaving ? "Salvando..." : editingId ? "Salvar alterações" : "Salvar OS"}</button><button type="button" disabled={isSaving} onClick={() => void saveOrder(true)} className="os-pdf-button inline-flex flex-1 items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-bold disabled:opacity-60"><Download size={17} />Salvar e gerar PDF</button></div>
      </form>

      <aside className="admin-card h-fit rounded-2xl border p-5 sm:p-6"><div className="flex items-center gap-3 border-b pb-4"><ClipboardList className="text-[#00c868]" size={20} /><div><h3 className="text-xl font-bold text-white">OS salvas</h3><p className="text-xs text-zinc-500">{orders.length} ordens de serviço</p></div></div>
        {isLoading ? <p className="py-8 text-center text-sm text-zinc-500">Carregando ordens...</p> : orders.length ? <div className="mt-2 divide-y">{orders.map(order => <article key={order.id} className="py-4"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="text-xs font-bold text-[#00c868]">{order.orderNumber}</p><h4 className="mt-1 truncate text-sm font-semibold text-white">{order.clientName}</h4><p className="mt-1 text-xs text-zinc-500">{formatDate(order.issueDate)} · {order.services.filter(service => service.selected).length} serviços</p></div><button type="button" onClick={() => editOrder(order)} className="theme-toggle rounded-lg border p-2" aria-label={`Editar ${order.orderNumber}`}><Pencil size={15} /></button></div><div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={() => void previewOrder(order)} className="os-pdf-button inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold"><Eye size={14} />Visualizar PDF</button><button type="button" onClick={() => void generateOrderPdf(order).catch(error => showError(error instanceof Error ? error.message : "Não foi possível gerar o PDF."))} className="os-pdf-button inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold"><Download size={14} />Baixar PDF</button><button type="button" onClick={() => void deleteOrder(order)} className="os-delete-button inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold"><Trash2 size={14} />Excluir</button></div></article>)}</div> : <p className="py-10 text-center text-sm text-zinc-500">Nenhuma OS salva ainda.</p>}
      </aside>
    </div>
    {previewUrl && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-3 sm:p-6" role="dialog" aria-modal="true" aria-label="Visualização da ordem de serviço"><div className="flex h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#011d44]/20 bg-[#f7f0d6] shadow-2xl"><div className="flex items-center justify-between border-b border-[#011d44]/15 px-4 py-3 text-[#011d44]"><strong>Visualizar ordem de serviço</strong><button type="button" onClick={() => setPreviewUrl(null)} className="rounded-lg p-2 hover:bg-[#011d44]/10" aria-label="Fechar visualização"><X size={18} /></button></div><iframe title="Pré-visualização do PDF da ordem de serviço" src={previewUrl} className="min-h-0 flex-1" /></div></div>}
    <style>{`.service-orders-panel .service-choice{background:#f7f0d6;border-color:rgba(1,29,68,.17)}.service-orders-panel .service-choice.is-selected{background:rgba(1,29,68,.05);border-color:rgba(1,29,68,.45)}.service-orders-panel .os-total{background:rgba(1,29,68,.035);border-color:rgba(1,29,68,.18)}.service-orders-panel .os-pdf-button{background:transparent;border-color:rgba(1,29,68,.25);color:#011d44}.service-orders-panel .os-delete-button{border-color:rgba(162,64,53,.25);color:#a24035}.admin-theme.dark-theme .service-orders-panel .service-choice{background:#172333;border-color:rgba(247,240,214,.14)}.admin-theme.dark-theme .service-orders-panel .service-choice.is-selected{background:rgba(247,240,214,.08);border-color:rgba(247,240,214,.4)}.admin-theme.dark-theme .service-orders-panel .os-total{background:rgba(247,240,214,.05);border-color:rgba(247,240,214,.15)}.admin-theme.dark-theme .service-orders-panel .os-pdf-button{border-color:rgba(247,240,214,.2);color:#f7f0d6}.admin-theme.dark-theme .service-orders-panel .os-delete-button{border-color:rgba(239,138,125,.25);color:#ef8a7d}`}</style>
  </section>;
}
