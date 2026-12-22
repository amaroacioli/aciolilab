import { useMemo, useState } from "react";
import { Check, Pencil, Plus, Trash2, X } from "lucide-react";

type Entry = { id: string; title: string; client: string; amount: number; month: string; dueDate: string; received: boolean };
const storageKey = "acioli_admin_finance_entries";
const monthNames = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const monthOptions = Array.from({ length: 120 }, (_, index) => {
  const year = 2026 + Math.floor(index / 12);
  const month = index % 12 + 1;
  return { value: `${year}-${String(month).padStart(2, "0")}`, label: `${monthNames[month - 1]} ${year}` };
});
const currentMonth = new Date().toISOString().slice(0, 7);
const money = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const readEntries = (): Entry[] => {
  try { return JSON.parse(localStorage.getItem(storageKey) || "[]") as Entry[]; } catch { return []; }
};

export default function FinancePanel() {
  const [entries, setEntries] = useState<Entry[]>(readEntries);
  const [selectedMonth, setSelectedMonth] = useState(monthOptions.find(option => option.value === currentMonth)?.value || "2026-01");
  const [editing, setEditing] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [client, setClient] = useState("");
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [received, setReceived] = useState(false);

  const saveEntries = (next: Entry[]) => { setEntries(next); localStorage.setItem(storageKey, JSON.stringify(next)); };
  const monthEntries = useMemo(() => entries.filter(entry => entry.month === selectedMonth), [entries, selectedMonth]);
  const paid = monthEntries.filter(entry => entry.received).reduce((sum, entry) => sum + entry.amount, 0);
  const pending = monthEntries.filter(entry => !entry.received).reduce((sum, entry) => sum + entry.amount, 0);
  const total = paid + pending;
  const monthlyChart = useMemo(() => monthOptions.slice(0, 12).map(option => ({
    label: option.label.slice(0, 3),
    paid: entries.filter(item => item.month === option.value && item.received).reduce((sum, item) => sum + item.amount, 0),
    pending: entries.filter(item => item.month === option.value && !item.received).reduce((sum, item) => sum + item.amount, 0),
  })), [entries]);
  const chartMax = Math.max(1, ...monthlyChart.flatMap(item => [item.paid, item.pending]));

  const resetForm = () => { setEditing(null); setTitle(""); setClient(""); setAmount(""); setDueDate(""); setReceived(false); };
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const nextEntry: Entry = { id: editing || crypto.randomUUID(), title: title.trim(), client: client.trim(), amount: Number(amount), month: selectedMonth, dueDate: received ? "" : dueDate, received };
    saveEntries(editing ? entries.map(item => item.id === editing ? nextEntry : item) : [...entries, nextEntry]);
    resetForm();
  };
  const editEntry = (entry: Entry) => { setEditing(entry.id); setTitle(entry.title); setClient(entry.client); setAmount(String(entry.amount)); setDueDate(entry.dueDate); setReceived(entry.received); window.scrollTo({ top: 0, behavior: "smooth" }); };

  return <section className="space-y-7">
    <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div><p className="text-xs font-mono uppercase tracking-[.2em] text-[#00c868]">GESTÃO FINANCEIRA</p><h2 className="mt-2 text-3xl font-black text-white">Financeiro</h2><p className="mt-2 text-sm text-zinc-400">Acompanhe seus lançamentos e recebimentos por mês.</p></div>
      <label className="text-xs font-bold uppercase tracking-wider text-zinc-500">Mês de referência<select value={selectedMonth} onChange={event => { setSelectedMonth(event.target.value); resetForm(); }} className="mt-2 block min-w-52 rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-3 text-sm font-semibold normal-case text-white outline-none focus:border-[#00c868]">{monthOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
    </header>

    <div className="grid gap-4 sm:grid-cols-3">
      <div className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-5"><p className="text-xs uppercase tracking-wider text-zinc-500">Total previsto no mês</p><p className="mt-3 text-2xl font-black text-white">{money(total)}</p></div>
      <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-5"><p className="text-xs uppercase tracking-wider text-emerald-400">Já recebido</p><p className="mt-3 text-2xl font-black text-emerald-400">{money(paid)}</p></div>
      <div className="rounded-2xl border border-amber-400/20 bg-amber-400/5 p-5"><p className="text-xs uppercase tracking-wider text-amber-300">A receber</p><p className="mt-3 text-2xl font-black text-amber-300">{money(pending)}</p></div>
    </div>

    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(320px,.65fr)]">
      <div className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-5 sm:p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-bold text-white">Fluxo financeiro · 2026</h3><p className="mt-1 text-xs text-zinc-500">Recebido e a receber por mês</p></div><div className="flex gap-4 text-xs"><span className="flex items-center gap-2 text-emerald-400"><i className="h-2 w-2 rounded-full bg-emerald-400" />Recebido</span><span className="flex items-center gap-2 text-amber-300"><i className="h-2 w-2 rounded-full bg-amber-300" />A receber</span></div></div>
        <div className="relative mt-6 h-52 border-b border-zinc-800 px-1"><svg viewBox="0 0 1200 190" preserveAspectRatio="none" className="h-[calc(100%-22px)] w-full overflow-visible" aria-label="Gráfico de linhas de valores recebidos e a receber em 2026"><polyline fill="none" stroke="#34d399" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" points={monthlyChart.map((item, index) => `${index * (1200 / 11)},${180 - item.paid / chartMax * 160}`).join(" ")} /><polyline fill="none" stroke="#fcd34d" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" points={monthlyChart.map((item, index) => `${index * (1200 / 11)},${180 - item.pending / chartMax * 160}`).join(" ")} />{monthlyChart.map((item, index) => <g key={item.label}><circle cx={index * (1200 / 11)} cy={180 - item.paid / chartMax * 160} r="5" fill="#34d399"><title>{item.label}: {money(item.paid)} recebido</title></circle><circle cx={index * (1200 / 11)} cy={180 - item.pending / chartMax * 160} r="5" fill="#fcd34d"><title>{item.label}: {money(item.pending)} a receber</title></circle></g>)}</svg><div className="absolute inset-x-1 bottom-0 grid grid-cols-12">{monthlyChart.map((item, index) => <span key={item.label} className="text-center text-[10px] text-zinc-500">{monthNames[index].slice(0, 3)}</span>)}</div></div>
        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm"><span className="text-emerald-400">Recebido: <b>{money(entries.filter(item => item.month.startsWith("2026") && item.received).reduce((sum, item) => sum + item.amount, 0))}</b></span><span className="text-amber-300">A receber: <b>{money(entries.filter(item => item.month.startsWith("2026") && !item.received).reduce((sum, item) => sum + item.amount, 0))}</b></span></div>
      </div>

      <form onSubmit={submit} className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-950/70 p-5 sm:p-6"><div className="flex items-center justify-between"><div><h3 className="font-bold text-white">{editing ? "Editar lançamento" : "Novo lançamento"}</h3><p className="mt-1 text-xs text-zinc-500">Referência: {monthOptions.find(option => option.value === selectedMonth)?.label}</p></div>{editing && <button type="button" onClick={resetForm} className="text-zinc-400 hover:text-white" aria-label="Cancelar edição"><X size={18} /></button>}</div>
        <label className="block text-xs font-semibold text-zinc-400">Nome do lançamento<input required value={title} onChange={event => setTitle(event.target.value)} placeholder="Ex.: Identidade visual" className="mt-2 w-full rounded-xl border border-zinc-800 bg-zinc-900/60 px-3 py-3 text-sm text-white outline-none focus:border-[#00c868]" /></label>
        <label className="block text-xs font-semibold text-zinc-400">Nome do cliente<input required value={client} onChange={event => setClient(event.target.value)} placeholder="Nome do cliente" className="mt-2 w-full rounded-xl border border-zinc-800 bg-zinc-900/60 px-3 py-3 text-sm text-white outline-none focus:border-[#00c868]" /></label>
        <div className="grid grid-cols-2 gap-3"><label className="block text-xs font-semibold text-zinc-400">Valor (R$)<input required min="0.01" step="0.01" type="number" value={amount} onChange={event => setAmount(event.target.value)} placeholder="0,00" className="mt-2 w-full rounded-xl border border-zinc-800 bg-zinc-900/60 px-3 py-3 text-sm text-white outline-none focus:border-[#00c868]" /></label><label className="block text-xs font-semibold text-zinc-400">Data de recebimento<input type="date" value={dueDate} onChange={event => setDueDate(event.target.value)} disabled={received} required={!received} className="mt-2 w-full rounded-xl border border-zinc-800 bg-zinc-900/60 px-3 py-3 text-sm text-white outline-none focus:border-[#00c868] disabled:opacity-40" /></label></div>
        <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/40 p-3 text-sm text-zinc-300"><input type="checkbox" checked={received} onChange={event => setReceived(event.target.checked)} className="h-4 w-4 accent-emerald-400" />Já recebido</label>
        <button className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00c868] px-4 py-3 text-sm font-bold text-black transition hover:bg-[#12db78]"><Plus size={17} />{editing ? "Salvar alterações" : "Adicionar lançamento"}</button>
      </form>
    </div>

    <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950/70"><div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4"><div><h3 className="font-bold text-white">Lançamentos</h3><p className="mt-1 text-xs text-zinc-500">{monthEntries.length} {monthEntries.length === 1 ? "lançamento" : "lançamentos"} em {monthOptions.find(option => option.value === selectedMonth)?.label}</p></div></div>
      {monthEntries.length ? <div className="divide-y divide-zinc-800">{monthEntries.map(entry => <article key={entry.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><h4 className="font-semibold text-white">{entry.title}</h4><p className="mt-1 text-sm text-zinc-400">{entry.client} <span className="mx-1 text-zinc-700">·</span> {entry.received ? <span className="text-emerald-400">Já recebido</span> : <span className="text-amber-300">Recebimento em {new Date(`${entry.dueDate}T12:00:00`).toLocaleDateString("pt-BR")}</span>}</p></div><div className="flex items-center justify-between gap-4 sm:justify-end"><span className={`font-bold ${entry.received ? "text-emerald-400" : "text-amber-300"}`}>{money(entry.amount)}</span><button onClick={() => editEntry(entry)} className="rounded-lg border border-zinc-800 p-2 text-zinc-400 hover:text-white" aria-label={`Editar ${entry.title}`}><Pencil size={15} /></button><button onClick={() => saveEntries(entries.filter(item => item.id !== entry.id))} className="rounded-lg border border-red-500/20 p-2 text-red-400 hover:bg-red-500/10" aria-label={`Excluir ${entry.title}`}><Trash2 size={15} /></button><button onClick={() => saveEntries(entries.map(item => item.id === entry.id ? { ...item, received: !item.received, dueDate: entry.received ? `${entry.month}-01` : "" } : item))} className={`rounded-lg border px-3 py-2 text-xs font-semibold ${entry.received ? "border-zinc-700 text-zinc-400 hover:text-white" : "border-emerald-500/25 text-emerald-400 hover:bg-emerald-500/10"}`} title={entry.received ? "Marcar como a receber" : "Marcar como recebido"}>{entry.received ? <X size={15} /> : <Check size={15} />}</button></div></article>)}</div> : <div className="px-5 py-12 text-center text-sm text-zinc-500">Nenhum lançamento neste mês. Adicione o primeiro ao lado.</div>}
    </div>
  </section>;
}
