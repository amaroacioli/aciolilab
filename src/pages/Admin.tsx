import { useEffect, useState } from "react";
import { LogOut, Moon, Sun } from "lucide-react";
import { loginDeliveryAdmin } from "@/lib/client-deliveries";
import { showError, showSuccess } from "@/utils/toast";
import FinancePanel from "@/components/FinancePanel";
import "./AdminTheme.css";

export default function Admin() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [isDark, setIsDark] = useState(() => localStorage.getItem("acioli_admin_theme") === "dark");

  useEffect(() => setIsAuthenticated(sessionStorage.getItem("acioli_admin_auth") === "true"), []);

  const toggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    localStorage.setItem("acioli_admin_theme", nextDark ? "dark" : "light");
  };

  const handleLogin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoginError("");
    try {
      await loginDeliveryAdmin(username, password);
      sessionStorage.setItem("acioli_admin_auth", "true");
      setIsAuthenticated(true);
      setPassword("");
      showSuccess("Acesso autorizado.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Não foi possível entrar.";
      setLoginError(message);
      showError(message);
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem("acioli_admin_auth");
    sessionStorage.removeItem("acioli_delivery_token");
    setIsAuthenticated(false);
    setUsername("");
    setPassword("");
  };

  if (!isAuthenticated) {
    return <main className={`admin-theme ${isDark ? "dark-theme" : ""} flex min-h-screen items-center justify-center p-6`}>
      <button type="button" onClick={toggleTheme} className="theme-toggle absolute right-6 top-6 inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-xs font-semibold" aria-label={`Ativar tema ${isDark ? "claro" : "escuro"}`}>
        {isDark ? <Sun size={16} /> : <Moon size={16} />}{isDark ? "Tema claro" : "Tema escuro"}
      </button>
      <div className="admin-card w-full max-w-md rounded-3xl border p-8 sm:p-10">
        <div className="mb-8 text-center"><p className="text-xs font-semibold uppercase tracking-[.22em] opacity-60">DASHBOARD</p><h1 className="mt-3">Acesso ao painel</h1></div>
        <form onSubmit={handleLogin} className="space-y-5">
          {loginError && <p className="rounded-xl border border-red-500/20 bg-red-500/5 p-3 text-center text-sm text-red-500">{loginError}</p>}
          <label className="block text-sm font-semibold">Usuário<input required type="text" autoComplete="username" value={username} onChange={event => setUsername(event.target.value)} placeholder="Digite seu usuário" className="admin-input mt-2 w-full rounded-xl border px-4 py-3 text-sm" /></label>
          <label className="block text-sm font-semibold">Senha<input required type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} placeholder="Digite sua senha" className="admin-input mt-2 w-full rounded-xl border px-4 py-3 text-sm" /></label>
          <button type="submit" className="admin-primary w-full rounded-xl px-5 py-3.5 text-sm font-bold">Entrar no dashboard</button>
        </form>
      </div>
    </main>;
  }

  return <main className={`admin-theme ${isDark ? "dark-theme" : ""} min-h-screen px-4 py-7 sm:px-8 sm:py-10`}>
    <div className="mx-auto max-w-7xl space-y-8">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b pb-6">
        <div><p className="text-xs font-semibold uppercase tracking-[.22em] opacity-60">DASHBOARD</p><h1 className="mt-2">Dashboard</h1></div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={toggleTheme} className="theme-toggle inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-xs font-semibold" aria-label={`Ativar tema ${isDark ? "claro" : "escuro"}`}>
            {isDark ? <Sun size={16} /> : <Moon size={16} />}{isDark ? "Tema claro" : "Tema escuro"}
          </button>
          <button type="button" onClick={handleLogout} className="theme-toggle inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-xs font-semibold"><LogOut size={16} />Sair</button>
        </div>
      </header>
      <FinancePanel />
    </div>
  </main>;
}
