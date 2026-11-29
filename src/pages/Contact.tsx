import { type FormEvent } from "react";
import { ArrowUpRight, MoveUpRight } from "lucide-react";
import "./Contact.css";

const whatsappNumber = "5581996345523";

export default function Contact() {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") || "").trim();
    const company = String(formData.get("company") || "").trim();
    const segment = String(formData.get("segment") || "").trim();
    const message = `Oi, Acioli CO! Meu nome é ${name}, sou da ${company} e atuo no segmento de ${segment}. Vamos conversar?`;
    window.open(`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
  }

  return (
    <main className="contact-page">
      <svg aria-hidden="true" className="filter-definitions"><defs><filter id="acioli-logo-navy" colorInterpolationFilters="sRGB"><feColorMatrix values="0 0 0 0 0.0039 0 0 0 0 0.1137 0 0 0 0 0.2667 -0.3333 -0.3333 -0.3333 1 0" /></filter></defs></svg>
      <header className="site-header">
        <a className="brand" href="/" aria-label="Acioli CO — início"><img src="/acioli-logo.png" alt="Acioli CO" /></a>
        <a className="header-link" href={`https://wa.me/${whatsappNumber}`} target="_blank" rel="noreferrer">Fale com a gente <ArrowUpRight aria-hidden="true" size={16} /></a>
      </header>
      <section className="contact-hero" aria-labelledby="contact-title">
        <div className="hero-copy">
          <h1 id="contact-title">Boas ideias<br />começam com<br /><em>uma conversa.</em></h1>
          <p className="intro">Sua marca tem um próximo passo. A gente ajuda você a chegar lá — com estratégia, criatividade e intenção.</p>
          <div className="contact-note"><span className="note-line" aria-hidden="true" /><p>Conta um pouco sobre o seu negócio.<br />A gente continua pelo WhatsApp.</p></div>
        </div>
        <div className="form-panel">
          <div className="panel-heading"><span className="step-label">VAMOS COMEÇAR</span><span className="step-number">01 <span>/ 01</span></span></div>
          <h2>Quem é você?</h2>
          <p className="form-subtitle">Preencha rapidinho e fale direto com a nossa equipe.</p>
          <form onSubmit={handleSubmit}>
            <label htmlFor="contact-name">Seu nome</label><input id="contact-name" name="name" type="text" placeholder="Como podemos te chamar?" autoComplete="name" required />
            <label htmlFor="contact-company">Nome da sua empresa</label><input id="contact-company" name="company" type="text" placeholder="O nome da sua marca" autoComplete="organization" required />
            <label htmlFor="contact-segment">Qual é o seu segmento?</label><input id="contact-segment" name="segment" type="text" placeholder="Ex.: moda, saúde, tecnologia..." required />
            <button type="submit">Continuar pelo WhatsApp <MoveUpRight aria-hidden="true" size={18} /></button>
          </form>
          <p className="privacy-note">Ao continuar, você será direcionado para uma conversa no WhatsApp.</p>
        </div>
      </section>
      <footer className="site-footer"><span>ACIOLI CO. <span className="footer-separator">—</span> IDEIAS QUE MOVEM MARCAS.</span><a href={`https://wa.me/${whatsappNumber}`} target="_blank" rel="noreferrer">+55 81 99634-5523</a></footer>
      <span className="side-index" aria-hidden="true">RECIFE · BRASIL</span>
    </main>
  );
}
