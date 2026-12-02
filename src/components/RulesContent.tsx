import { Link } from "react-router-dom";
import officialRules from "../content/normas.txt?raw";
import { RULES_VERSION, rules } from "../lib/domain";
import { ServiceLinks } from "./ServiceInformation";
import { ShiroMark } from "./ui";

const [discord, roleplay] = officialRules.split(
  /-{3,}\r?\nNORMATIVA DE ROLEPLAY\r?\n-{3,}\r?\n/,
);

export function RulesContent() {
  return (
    <section className="rules" aria-label="Normas oficiales">
      <strong>Normas oficiales de Shirogane Academy</strong>
      <p className="hint">
        Versión {RULES_VERSION}. Abre ambas secciones para consultar la
        normativa completa.
      </p>
      {[
        { title: "Normativa de Discord", text: discord },
        { title: "Normativa de roleplay · IC/OOC", text: roleplay },
      ].map(({ title, text }) => (
        <details key={title} className="official-rules-section">
          <summary>{title}</summary>
          <div
            className="official-rules-text"
            tabIndex={0}
            role="region"
            aria-label={title}
          >
            {text?.trim()}
          </div>
        </details>
      ))}
      <details className="official-rules-section">
        <summary>Funcionamiento de SHIROGRAM</summary>
        <ul>
          {rules.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </details>
    </section>
  );
}

export function RulesPage() {
  return (
    <main className="auth-card rules-page">
      <Link className="brand brand-inline" to="/">
        shirogram <ShiroMark size={22} />
      </Link>
      <h1>Convivamos en Shirogane.</h1>
      <p>Consulta las normas oficiales de la comunidad y del roleplay.</p>
      <RulesContent />
      <ServiceLinks />
      <Link className="button secondary" to="/">
        Volver a SHIROGRAM
      </Link>
    </main>
  );
}
