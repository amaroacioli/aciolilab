import { useEffect, useState } from "react";
import { ClipboardList, LayoutDashboard, LogOut, Moon, Settings, Sun } from "lucide-react";
import { getAdminToken, loginDeliveryAdmin } from "@/lib/client-deliveries";
import { supabase } from "@/integrations/supabase/client";
import { showError, showSuccess } from "@/utils/toast";
import FinancePanel from "@/components/FinancePanel";
import ServiceOrdersPanel from "@/components/ServiceOrdersPanel";
import "./AdminTheme.css";

export default function Admin() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [activeTab, setActiveTab] = useState<"dashboard" | "orders">("dashboard");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [displayNameInput, setDisplayNameInput] = useState("");
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [isDark, setIsDark] = useState(() => localStorage.getItem("acioli_admin_theme") === "dark");

  useEffect(() => {
    setIsAuthenticated(Boolean(localStorage.getItem("acioli_delivery_token") || sessionStorage.getItem("acioli_delivery_token")));
    const nickname = localStorage.getItem("acioli_admin_username") || sessionStorage.getItem("acioli_admin_username") || "";
    const savedDisplayName = localStorage.getItem("acioli_admin_display_name") || nickname;
    setDisplayName(savedDisplayName);
    setDisplayNameInput(savedDisplayName);
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    const loadDisplayName = async () => {
      const { data, error } = await supabase.functions.invoke("service-orders", { body: { action: "display-name" }, headers: { "x-admin-token": getAdminToken() } });
      if (error) return;
      const cloudName = (data as { displayName?: string | null }).displayName;
      if (cloudName) {
        localStorage.setItem("acioli_admin_display_name", cloudName);
        setDisplayName(cloudName);
        setDisplayNameInput(cloudName);
        return;
      }
      const nickname = localStorage.getItem("acioli_admin_username") || sessionStorage.getItem("acioli_admin_username") || "";
      const legacyName = localStorage.getItem("acioli_admin_display_name");
      if (legacyName && legacyName !== nickname) {
        const saved = await supabase.functions.invoke("service-orders", { body: { action: "display-name", name: legacyName }, headers: { "x-admin-token": getAdminToken() } });
        if (!saved.error) return;
      }
      setDisplayName(legacyName || nickname);
      setDisplayNameInput(legacyName || nickname);
    };
    void loadDisplayName();
  }, [isAuthenticated]);

  const toggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    localStorage.setItem("acioli_admin_theme", nextDark ? "dark" : "light");
  };

  const handleLogin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoginError("");
    try {
      await loginDeliveryAdmin(username, password, rememberMe);
      const storage = rememberMe ? localStorage : sessionStorage;
      const otherStorage = rememberMe ? sessionStorage : localStorage;
      storage.setItem("acioli_admin_auth", "true");
      storage.setItem("acioli_admin_username", username.trim());
      otherStorage.removeItem("acioli_admin_auth");
      otherStorage.removeItem("acioli_admin_username");
      const savedDisplayName = localStorage.getItem("acioli_admin_display_name") || username.trim();
      setDisplayName(savedDisplayName);
      setDisplayNameInput(savedDisplayName);
      setIsAuthenticated(true);
      setPassword("");
      showSuccess("Acesso autorizado.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Não foi possível entrar.";
      setLoginError(message);
      showError(message);
    }
  };

  const saveDisplayName = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextName = displayNameInput.trim();
    if (!nextName) {
      showError("Digite um nome para exibição.");
      return;
    }
    const { data, error } = await supabase.functions.invoke("service-orders", { body: { action: "display-name", name: nextName }, headers: { "x-admin-token": getAdminToken() } });
    if (error) {
      showError("Não foi possível salvar o nome na nuvem.");
      return;
    }
    const savedName = (data as { displayName: string }).displayName;
    localStorage.setItem("acioli_admin_display_name", savedName);
    setDisplayName(savedName);
    setDisplayNameInput(savedName);
    setIsSettingsOpen(false);
    showSuccess("Nome de exibição salvo na nuvem.");
  };

  const handleLogout = () => {
    for (const storage of [localStorage, sessionStorage]) {
      storage.removeItem("acioli_admin_auth");
      storage.removeItem("acioli_delivery_token");
      storage.removeItem("acioli_admin_username");
    }
    setIsAuthenticated(false);
    setDisplayName("");
    setUsername("");
    setPassword("");
  };

  if (!isAuthenticated) {
    return <main className={`admin-theme ${isDark ? "dark-theme" : ""} flex min-h-screen items-center justify-center p-6`}>
      <button type="button" onClick={toggleTheme} className="theme-toggle absolute right-6 top-6 inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-xs font-semibold" aria-label={`Ativar tema ${isDark ? "claro" : "escuro"}`}>
        {isDark ? <Sun size={16} /> : <Moon size={16} />}{isDark ? "Tema claro" : "Tema escuro"}
      </button>
      <div className="admin-card w-full max-w-md rounded-3xl border p-8 sm:p-10">
        <a className="admin-brand mb-7 flex justify-center" href="/" aria-label="Acioli Lab — início"><img src="/acioli-logo.png" alt="Acioli Lab" className="admin-logo" /></a>
        <div className="mb-8 text-center"><p className="text-xs font-semibold uppercase tracking-[.22em] opacity-60">DASHBOARD</p><h1 className="mt-3">Acesso ao painel</h1></div>
        <form onSubmit={handleLogin} className="space-y-5">
          {loginError && <p className="rounded-xl border border-red-500/20 bg-red-500/5 p-3 text-center text-sm text-red-500">{loginError}</p>}
          <label className="block text-sm font-semibold">Usuário<input required type="text" autoComplete="username" value={username} onChange={event => setUsername(event.target.value)} placeholder="Digite seu usuário" className="admin-input mt-2 w-full rounded-xl border px-4 py-3 text-sm" /></label>
          <label className="block text-sm font-semibold">Senha<input required type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} placeholder="Digite sua senha" className="admin-input mt-2 w-full rounded-xl border px-4 py-3 text-sm" /></label>
          <label className="remember-option flex cursor-pointer items-center gap-3 text-sm"><input type="checkbox" checked={rememberMe} onChange={event => setRememberMe(event.target.checked)} className="h-4 w-4" />Permanecer conectado neste dispositivo</label>
          <button type="submit" className="admin-primary w-full rounded-xl px-5 py-3.5 text-sm font-bold">Entrar no dashboard</button>
        </form>
      </div>
    </main>;
  }

  return <main className={`admin-theme ${isDark ? "dark-theme" : ""} min-h-screen px-4 py-5 sm:px-8 sm:py-8`}>
    <div className="mx-auto max-w-7xl space-y-8">
      <header className="flex flex-wrap items-center justify-between gap-5 border-b pb-6">
        <div className="flex min-w-0 items-center gap-5">
          <a className="admin-brand shrink-0" href="/" aria-label="Acioli Lab — início"><img src="/acioli-logo.png" alt="Acioli Lab" className="admin-logo" /></a>
          <div className="min-w-0 border-l pl-5"><p className="text-xs font-semibold uppercase tracking-[.22em] opacity-60">FINANCEIRO</p><h1 className="mt-1">Financeiro</h1><p className="mt-1 text-base font-medium opacity-80">Seja bem-vindo, {displayName ? `${displayName.charAt(0).toLocaleUpperCase("pt-BR")}${displayName.slice(1)}` : "Louyse"}</p></div>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={toggleTheme} className="theme-toggle inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-xs font-semibold" aria-label={`Ativar tema ${isDark ? "claro" : "escuro"}`}>
            {isDark ? <Sun size={16} /> : <Moon size={16} />}{isDark ? "Tema claro" : "Tema escuro"}
          </button>
          <div className="relative">
            <button type="button" onClick={() => setIsSettingsOpen(open => !open)} className="theme-toggle rounded-full border p-2 opacity-70 hover:opacity-100" aria-label="Configurações de exibição" title="Configurações"><Settings size={16} /></button>
            {isSettingsOpen && <form onSubmit={saveDisplayName} className="admin-card absolute right-0 top-12 z-50 w-72 rounded-2xl border p-4 shadow-xl"><h2 className="text-base font-bold">Nome de exibição</h2><p className="mt-1 text-xs opacity-70">Personalize como seu nome aparece na boas-vindas.</p><label className="mt-4 block text-xs font-semibold">Nome<input autoFocus maxLength={80} value={displayNameInput} onChange={event => setDisplayNameInput(event.target.value)} placeholder="Como quer ser chamado?" className="admin-input mt-2 w-full rounded-lg border px-3 py-2.5 text-sm" /></label><div className="mt-3 flex justify-end gap-2"><button type="button" onClick={() => { setDisplayNameInput(displayName); setIsSettingsOpen(false); }} className="theme-toggle rounded-lg border px-3 py-2 text-xs font-semibold">Cancelar</button><button type="submit" className="admin-primary rounded-lg px-3 py-2 text-xs font-bold">Salvar</button></div></form>}
          </div>
          <button type="button" onClick={handleLogout} className="theme-toggle inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-xs font-semibold"><LogOut size={16} />Sair</button>
        </div>
      </header>
      <nav className="flex flex-wrap gap-2" aria-label="Seções do dashboard">
        <button type="button" onClick={() => setActiveTab("dashboard")} className="dashboard-tab inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-semibold" style={{ background: activeTab === "dashboard" ? isDark ? "#f7f0d6" : "#012656" : "transparent", color: activeTab === "dashboard" ? isDark ? "#012656" : "#f7f0d6" : isDark ? "#f7f0d6" : "#012656", borderColor: isDark ? "rgba(247,240,214,.2)" : "rgba(1,38,86,.2)" }}><LayoutDashboard size={16} />Financeiro</button>
        <button type="button" onClick={() => setActiveTab("orders")} className="dashboard-tab inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-semibold" style={{ background: activeTab === "orders" ? isDark ? "#f7f0d6" : "#012656" : "transparent", color: activeTab === "orders" ? isDark ? "#012656" : "#f7f0d6" : isDark ? "#f7f0d6" : "#012656", borderColor: isDark ? "rgba(247,240,214,.2)" : "rgba(1,38,86,.2)" }}><ClipboardList size={16} />Ordens de serviço</button>
      </nav>
      {activeTab === "dashboard" ? <FinancePanel /> : <ServiceOrdersPanel displayName={displayName} />}
    </div>
  </main>;
}
