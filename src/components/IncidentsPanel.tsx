import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle } from "lucide-react";
import { db } from "../lib/client";
import { captureIncident } from "../lib/incidents";
import { incidentSummary } from "../lib/incident-data";
import { ErrorBox, Loading, useLoad } from "./ui";
type Incident = {
  id: string;
  username: string;
  route: string;
  operation: string;
  code: string;
  source_ref: string;
  kind: string;
  status: string;
  note: string;
  occurrences: number;
  first_seen: string;
  last_seen: string;
};
const labels: Record<string, string> = {
  open: "Nueva",
  in_progress: "En revisión",
  resolved: "Resuelta",
};
export function IncidentAlert() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const { data, error } = await db().rpc("count_incidents");
        if (active && !error) setCount(Number(data) || 0);
      } catch {
        /* Diagnostics must not break navigation. */
      }
    };
    void refresh();
    const timer = setInterval(() => void refresh(), 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);
  return count > 0 ? (
    <Link to="/staff" className="incident-alert">
      <AlertCircle size={18} />
      <span role="status">
        {count} incidencia(s) técnica(s) pendientes · Revisar
      </span>
    </Link>
  ) : null;
}
export default function IncidentsPanel() {
  const [filter, setFilter] = useState("open");
  const [search, setSearch] = useState("");
  const [error, setError] = useState<unknown>();
  const [testing, setTesting] = useState(false);
  const [mailBusy, setMailBusy] = useState(false);
  const [mailStatus, setMailStatus] = useState("");
  const rows = useLoad(async () => {
    const { data, error } = await db().rpc("list_incidents", {
      p_status: filter,
      p_search: search.trim(),
    });
    if (error) throw error;
    return data as Incident[];
  }, [filter, search]);
  useEffect(() => {
    const timer = setInterval(rows.reload, 30000);
    return () => clearInterval(timer);
  }, [filter, search]);
  async function test() {
    setTesting(true);
    setError(undefined);
    try {
      const id = await captureIncident({ code: "QA_TEST" }, "qa_test");
      if (!id)
        throw new Error(
          "No se pudo confirmar el registro. Revisa la conexión o el límite de incidencias.",
        );
      setFilter("open");
      rows.reload();
    } catch (e) {
      setError(e);
    } finally {
      setTesting(false);
    }
  }
  async function testMail() {
    setMailBusy(true);
    setMailStatus("");
    setError(undefined);
    try {
      const {
        data: { session },
      } = await db().auth.getSession();
      if (!session) throw new Error("Inicia sesión para probar el correo.");
      const response = await fetch(
        import.meta.env.VITE_SUPABASE_URL + "/functions/v1/incident-mail",
        {
          method: "POST",
          headers: {
            Authorization: "Bearer " + session.access_token,
            apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ action: "test" }),
        },
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.status === "failed") {
        throw new Error(
          data.code
            ? "Error al enviar correo de prueba (" + data.code + ")."
            : data.error || "No se pudo enviar el correo de prueba.",
        );
      }
      if (data.status === "disabled") {
        setMailStatus(
          data.error ||
            "Envío desactivado: revisa INCIDENT_MAIL_ENABLED y RESEND_API_KEY.",
        );
      } else {
        setMailStatus(
          "Correo de prueba aceptado por Resend (ID: " +
            (data.providerId || "ok") +
            "). Revisa tu bandeja.",
        );
      }
    } catch (e) {
      setError(e);
    } finally {
      setMailBusy(false);
    }
  }
  return (
    <section className="incidents-panel" aria-label="Incidencias técnicas">
      <h2>Incidencias técnicas</h2>
      <p>
        Usuario afectado, pantalla, código y seguimiento. Se actualiza cada 30
        segundos.
      </p>
      <p className="hint">
        Resúmenes horarios por correo mediante Resend (máx. 1 por hora). Los
        registros se conservan 30 días. No se recopilan mensajes originales,
        fotos, credenciales ni contenido de confesiones.
      </p>
      <div className="form-row">
        <label>
          Estado de incidencias
          <select
            aria-label="Estado de incidencias"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="open">Nuevas</option>
            <option value="in_progress">En revisión</option>
            <option value="resolved">Resueltas</option>
            <option value="all">Todas</option>
          </select>
        </label>
        <label>
          Buscar usuario o código
          <input
            maxLength={64}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </div>
      <div className="action-row">
        <button className="secondary" onClick={rows.reload}>
          Actualizar incidencias
        </button>
        <button
          className="secondary"
          disabled={testing}
          onClick={() => void test()}
        >
          {testing ? "Comprobando…" : "Comprobar registro"}
        </button>
        <button
          className="secondary"
          disabled={mailBusy}
          onClick={() => void testMail()}
        >
          {mailBusy ? "Enviando prueba…" : "Probar correo Resend"}
        </button>
      </div>
      {mailStatus && (
        <p className="success" role="status">
          {mailStatus}
        </p>
      )}
      <ErrorBox error={error || rows.error} />
      {rows.loading && !rows.data ? (
        <Loading />
      ) : !rows.data?.length ? (
        <p>No hay incidencias con este filtro.</p>
      ) : (
        rows.data.map((row) => (
          <IncidentCard key={row.id} incident={row} refresh={rows.reload} />
        ))
      )}
      <p className="hint">
        Se muestran hasta 100 incidencias por búsqueda. Los registros del
        navegador son información diagnóstica, no prueba de una infracción del
        usuario.
      </p>
    </section>
  );
}
function IncidentCard({
  incident: i,
  refresh,
}: {
  incident: Incident;
  refresh: () => void;
}) {
  const [note, setNote] = useState(i.note);
  const [status, setStatus] = useState(i.status);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      const { error } = await db().rpc("update_incident", {
        p_id: i.id,
        p_status: status,
        p_note: note,
      });
      if (error) throw error;
      refresh();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="incident-card">
      <span className="pill">
        {labels[i.status]}
        {i.kind === "test" ? " · Prueba" : ""}
      </span>
      <p>
        <Link to={"/u/" + i.username}>@{i.username}</Link> · {i.occurrences}{" "}
        vez/veces
      </p>
      <p>{incidentSummary(i.code)}</p>
      <dl>
        <dt>Código de incidencia</dt>
        <dd>
          <code>{i.id}</code>
        </dd>
        <dt>Pantalla / operación</dt>
        <dd>
          {i.route} · {i.operation}
        </dd>
        <dt>Error</dt>
        <dd>
          <code>{i.code}</code>
        </dd>
        {i.source_ref && (
          <>
            <dt>Referencia técnica</dt>
            <dd>
              <code>{i.source_ref}</code>
            </dd>
          </>
        )}
        <dt>Primera / última vez</dt>
        <dd>
          {new Date(i.first_seen).toLocaleString("es")} /{" "}
          {new Date(i.last_seen).toLocaleString("es")}
        </dd>
      </dl>
      <form onSubmit={save}>
        <label>
          Seguimiento
          <select
            aria-label={"Seguimiento " + i.id}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            {Object.entries(labels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Nota de solución
          <textarea
            aria-label={"Nota de solución " + i.id}
            maxLength={1000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <button disabled={busy}>Guardar seguimiento</button>
      </form>
      <ErrorBox error={error} />
    </article>
  );
}
