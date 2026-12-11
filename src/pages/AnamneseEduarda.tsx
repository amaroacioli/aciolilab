import { type FormEvent } from "react";
import { ArrowUpRight, MoveUpRight } from "lucide-react";
import "./Contact.css";

const whatsappNumber = "5581996345523";
const questions = [
  { name: "experience", label: "Tu já atende como psicóloga ou ainda tá começando a construir tua presença profissional?", placeholder: "Me conta um pouco" },
  { name: "specialty", label: "Em que área da psicologia tu atua? Clínica, infantil, adolescentes, adultos, casais… Tem alguma abordagem específica?", placeholder: "Pode listar tuas áreas e abordagens" },
  { name: "brand", label: "Como tu quer que as pessoas enxerguem tua marca? Mais acolhedora e próxima, sofisticada, moderna e minimalista… ou um pouco de cada?", placeholder: "Que impressão tu quer passar?" },
  { name: "colors", label: "Tem alguma cor que tu gosta ou gostaria de usar? E alguma que prefere evitar?", placeholder: "Cores que tu curte ou não quer usar" },
  { name: "references", label: "Tem alguma psicóloga ou marca cuja identidade visual tu admira? Se tiver, manda o nome ou um link.", placeholder: "Nome, link ou perfil do Instagram" },
  { name: "applications", label: "Onde tu pretende usar tua identidade visual? Instagram, consultório, cartões, receituários, site…", placeholder: "Pode marcar tudo que vier à cabeça" },
  { name: "memory", label: "Tem algum objeto ou lembrança da tua formação como psi que ficou contigo?", placeholder: "Vale uma história, um objeto ou um momento" },
];

export default function AnamneseEduarda() {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const answers = questions.map((question, index) => `${index + 1}. ${question.label}\n${String(data.get(question.name) || "").trim()}`).join("\n\n");
    const message = `Oi! Preenchi o formulário da minha identidade visual 😊\n\n${answers}\n\nObrigada!`;
    window.open(`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
  }

  return (
    <main className="contact-page">
      <svg aria-hidden="true" className="filter-definitions"><defs><filter id="acioli-logo-navy" colorInterpolationFilters="sRGB"><feColorMatrix values="0 0 0 0 0.0039 0 0 0 0 0.1137 0 0 0 0 0.2667 -0.3333 -0.3333 -0.3333 1 0" /></filter></defs></svg>
      <header className="site-header">
        <a className="brand" href="/" aria-label="Acioli CO — início"><img src="/acioli-logo.png" alt="Acioli CO" /></a>
        <a className="header-link" href={`https://wa.me/${whatsappNumber}`} target="_blank" rel="noreferrer">Chama a gente <ArrowUpRight aria-hidden="true" size={16} /></a>
      </header>
      <section className="contact-hero anamnese-hero" aria-labelledby="contact-title">
        <div className="hero-copy">
          <h1 id="contact-title">Tua marca,<br />com a tua<br /><em>cara.</em></h1>
          <p className="intro">Eduarda, queremos conhecer um pouco da tua história e do jeito que tu imagina a tua marca. Responde no teu tempo — pode escrever como se estivesse conversando com a gente.</p>
          <div className="contact-note"><span className="note-line" aria-hidden="true" /><p>No final, tu manda tudo<br />pra gente pelo WhatsApp.</p></div>
        </div>
        <div className="form-panel anamnese-panel">
          <div className="panel-heading"><span className="step-label">PRAZER, EDUARDA</span><span className="step-number">01 <span>/ 01</span></span></div>
          <h2>Vamos conversar?</h2>
          <p className="form-subtitle">Não precisa pensar demais. Queremos ouvir de ti.</p>
          <form onSubmit={handleSubmit}>
            {questions.map((question, index) => (
              <div className="anamnese-field" key={question.name}>
                <label htmlFor={`eduarda-${question.name}`}><span className="question-number">0{index + 1}</span>{question.label}</label>
                <textarea id={`eduarda-${question.name}`} name={question.name} placeholder={question.placeholder} rows={3} required />
              </div>
            ))}
            <button type="submit">Mandar respostas no WhatsApp <MoveUpRight aria-hidden="true" size={18} /></button>
          </form>
          <p className="privacy-note">As respostas vão aparecer organizadinhas numa mensagem pra gente no WhatsApp.</p>
        </div>
      </section>
      <footer className="site-footer"><span>ACIOLI CO. <span className="footer-separator">—</span> IDEIAS QUE MOVEM MARCAS.</span><a href={`https://wa.me/${whatsappNumber}`} target="_blank" rel="noreferrer">+55 81 99634-5523</a></footer>
      <span className="side-index" aria-hidden="true">RECIFE · BRASIL</span>
      <style>{`.anamnese-hero{align-items:start}.anamnese-hero .hero-copy{position:sticky;top:40px;padding-top:28px}.anamnese-panel{padding-top:32px}.anamnese-panel .form-subtitle{margin-bottom:24px}.anamnese-field{margin-bottom:19px}.anamnese-field label{display:flex;gap:9px;align-items:flex-start;line-height:1.55}.question-number{flex:none;color:#9a9b91;font-size:9px;letter-spacing:.08em}.anamnese-field textarea{display:block;width:100%;min-height:72px;margin-top:8px;padding:11px 12px;border:1px solid var(--contact-line);border-radius:0;outline:none;resize:vertical;background:transparent;color:var(--contact-navy);font:12px/1.6 Arial,sans-serif;transition:border-color .2s ease,box-shadow .2s ease}.anamnese-field textarea::placeholder{color:#9a9b91}.anamnese-field textarea:focus{border-color:var(--contact-navy);box-shadow:0 0 0 2px rgba(1,29,68,.1)}@media(max-width:650px){.anamnese-hero .hero-copy{position:static;padding-top:0}}`}</style>
    </main>
  );
}
