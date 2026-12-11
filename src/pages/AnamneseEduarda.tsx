import { type FormEvent } from "react";
import { ArrowUpRight, MoveUpRight } from "lucide-react";
import "./Contact.css";

const whatsappNumber = "5581996345523";
const questions = [
  { name: "experience", label: "Tu já atua como psicóloga ou está começando a construir tua presença profissional agora?", placeholder: "Conta um pouco sobre o teu momento profissional" },
  { name: "specialty", label: "Qual é a tua área de atuação dentro da psicologia? Clínica, infantil, adolescentes, adultos, casais ou alguma abordagem específica?", placeholder: "Ex.: clínica, adultos e abordagem..." },
  { name: "brand", label: "Como tu gostaria que as pessoas enxergassem tua marca? Algo mais acolhedor e humanizado, sofisticado e elegante, moderno e minimalista ou uma mistura dessas características?", placeholder: "Descreve a sensação que tu quer transmitir" },
  { name: "colors", label: "Tu tem alguma preferência de cores? Ou alguma cor que não gostaria de utilizar de jeito nenhum?", placeholder: "Cores que gosta ou prefere evitar" },
  { name: "references", label: "Existe alguma identidade visual de psicóloga ou outra marca que tu admira e gostaria de usar como referência?", placeholder: "Links, nomes ou referências" },
  { name: "applications", label: "Onde tu pretende utilizar essa identidade? Instagram, consultório, cartões, receituários, materiais profissionais, site etc.", placeholder: "Conta onde a identidade vai aparecer" },
  { name: "memory", label: "Algum objeto ou momento que te marcou durante a formação como psi?", placeholder: "Pode ser uma lembrança, objeto ou história" },
];

export default function AnamneseEduarda() {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const answers = questions.map((question, index) => `${index + 1}. ${question.label}\n${String(data.get(question.name) || "").trim()}`).join("\n\n");
    const message = `Oi! Aqui estão minhas respostas para o formulário de identidade visual.\n\n${answers}\n\nObrigada!`;
    window.open(`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
  }

  return (
    <main className="contact-page">
      <svg aria-hidden="true" className="filter-definitions"><defs><filter id="acioli-logo-navy" colorInterpolationFilters="sRGB"><feColorMatrix values="0 0 0 0 0.0039 0 0 0 0 0.1137 0 0 0 0 0.2667 -0.3333 -0.3333 -0.3333 1 0" /></filter></defs></svg>
      <header className="site-header">
        <a className="brand" href="/" aria-label="Acioli CO — início"><img src="/acioli-logo.png" alt="Acioli CO" /></a>
        <a className="header-link" href={`https://wa.me/${whatsappNumber}`} target="_blank" rel="noreferrer">Fale com a gente <ArrowUpRight aria-hidden="true" size={16} /></a>
      </header>
      <section className="contact-hero anamnese-hero" aria-labelledby="contact-title">
        <div className="hero-copy">
          <h1 id="contact-title">Vamos dar<br />forma à tua<br /><em>presença.</em></h1>
          <p className="intro">Esse espaço é pra gente conhecer tua história, teu trabalho e o que tu imagina para a tua marca.</p>
          <div className="contact-note"><span className="note-line" aria-hidden="true" /><p>Responde com calma.<br />No final, tu envia tudo pelo WhatsApp.</p></div>
        </div>
        <div className="form-panel anamnese-panel">
          <div className="panel-heading"><span className="step-label">ANAMNESE · EDUARDA</span><span className="step-number">01 <span>/ 01</span></span></div>
          <h2>Um pouco sobre ti</h2>
          <p className="form-subtitle">Não existe resposta certa — queremos conhecer o teu olhar.</p>
          <form onSubmit={handleSubmit}>
            {questions.map((question, index) => (
              <div className="anamnese-field" key={question.name}>
                <label htmlFor={`eduarda-${question.name}`}><span className="question-number">0{index + 1}</span>{question.label}</label>
                <textarea id={`eduarda-${question.name}`} name={question.name} placeholder={question.placeholder} rows={3} required />
              </div>
            ))}
            <button type="submit">Enviar respostas pelo WhatsApp <MoveUpRight aria-hidden="true" size={18} /></button>
          </form>
          <p className="privacy-note">Tu será direcionada para o WhatsApp com as respostas organizadas em uma mensagem.</p>
        </div>
      </section>
      <footer className="site-footer"><span>ACIOLI CO. <span className="footer-separator">—</span> IDEIAS QUE MOVEM MARCAS.</span><a href={`https://wa.me/${whatsappNumber}`} target="_blank" rel="noreferrer">+55 81 99634-5523</a></footer>
      <span className="side-index" aria-hidden="true">RECIFE · BRASIL</span>
      <style>{`.anamnese-hero{align-items:start}.anamnese-hero .hero-copy{position:sticky;top:40px;padding-top:28px}.anamnese-panel{padding-top:32px}.anamnese-panel .form-subtitle{margin-bottom:24px}.anamnese-field{margin-bottom:19px}.anamnese-field label{display:flex;gap:9px;align-items:flex-start;line-height:1.55}.question-number{flex:none;color:#9a9b91;font-size:9px;letter-spacing:.08em}.anamnese-field textarea{display:block;width:100%;min-height:72px;margin-top:8px;padding:11px 12px;border:1px solid var(--contact-line);border-radius:0;outline:none;resize:vertical;background:transparent;color:var(--contact-navy);font:12px/1.6 Arial,sans-serif;transition:border-color .2s ease,box-shadow .2s ease}.anamnese-field textarea::placeholder{color:#9a9b91}.anamnese-field textarea:focus{border-color:var(--contact-navy);box-shadow:0 0 0 2px rgba(1,29,68,.1)}@media(max-width:650px){.anamnese-hero .hero-copy{position:static;padding-top:0}}`}</style>
    </main>
  );
}
