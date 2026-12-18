import { useState } from "react";
import { Link } from "react-router-dom";
import {
  CalendarDays,
  MapPin,
  Plus,
  CheckCircle2,
  Users,
  XCircle,
  UsersRound,
  Clock,
} from "lucide-react";
import { db, result } from "../lib/supabase";
import {
  canEditNews,
  eventCategories,
  eventCategoryLabels,
  formatEventCountdown,
  type AcademyEvent,
  type AcademyGroup,
  type Profile,
} from "../lib/domain";
import { Avatar, Empty, ErrorBox, Loading, Toast, useLoad } from "./ui";

type EventWithRsvps = AcademyEvent & {
  attendees: Profile[];
  attending: boolean;
};

export default function EventsPage({ me }: { me: Profile }) {
  const [scope, setScope] = useState<"upcoming" | "past">("upcoming");
  const [category, setCategory] = useState("");
  const [creating, setCreating] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [toast, setToast] = useState("");

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 2400);
  }

  const data = useLoad(async () => {
    const [events, rsvps, groups] = await Promise.all([
      result(
        db()
          .from("academy_events")
          .select("*,group:academy_groups(id,name,kind)")
          .eq("is_cancelled", false)
          .order("starts_at", { ascending: true })
          .limit(80),
      ) as Promise<AcademyEvent[]>,
      result(
        db()
          .from("event_rsvps")
          .select("event_id,profile_id,profiles!event_rsvps_profile_id_fkey(*)")
          .order("created_at", { ascending: false })
          .limit(400),
      ) as unknown as Promise<
        Array<{ event_id: string; profile_id: string; profiles: Profile | null }>
      >,
      result(
        db()
          .from("academy_groups")
          .select("id,name,kind")
          .order("name", { ascending: true })
          .limit(60),
      ) as Promise<Array<Pick<AcademyGroup, "id" | "name" | "kind">>>,
    ]);

    const rsvpMap = new Map<string, Profile[]>();
    for (const r of rsvps) {
      if (!r.profiles) continue;
      const list = rsvpMap.get(r.event_id) || [];
      list.push(r.profiles);
      rsvpMap.set(r.event_id, list);
    }

    const enriched: EventWithRsvps[] = events.map((ev) => {
      const attendees = rsvpMap.get(ev.id) || [];
      return {
        ...ev,
        attendees,
        attending: attendees.some((p) => p.id === me.id),
      };
    });

    return { events: enriched, groups };
  }, [me.id]);

  const now = Date.now();
  const visible = (data.data?.events || [])
    .filter((ev) => {
      const isFuture = new Date(ev.starts_at).getTime() >= now;
      if (scope === "upcoming" && !isFuture) return false;
      if (scope === "past" && isFuture) return false;
      if (category && ev.category !== category) return false;
      return true;
    })
    .sort((a, b) =>
      scope === "upcoming"
        ? a.starts_at.localeCompare(b.starts_at)
        : b.starts_at.localeCompare(a.starts_at),
    );

  const canCreate = canEditNews(me);

  async function createEvent(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const localDate = String(f.get("starts_at") || "");
    if (!localDate) return;
    setBusy(true);
    setError(undefined);
    try {
      const iso = new Date(localDate).toISOString();
      const groupId = String(f.get("group_id") || "").trim() || null;
      await result(
        db().rpc("create_academy_event", {
          p_title: String(f.get("title") || "").trim(),
          p_description: String(f.get("description") || "").trim(),
          p_location: String(f.get("location") || "").trim(),
          p_starts_at: iso,
          p_category: String(f.get("category") || "academia"),
          p_group_id: groupId ?? undefined,
        }),
      );
      setCreating(false);
      data.reload();
      showToast("Evento publicado en el calendario IC.");
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  async function toggleRsvp(ev: EventWithRsvps) {
    const snapshot = data.data;
    if (snapshot) {
      data.setData({
        ...snapshot,
        events: snapshot.events.map((item) => {
          if (item.id !== ev.id) return item;
          const nextAttending = !item.attending;
          return {
            ...item,
            attending: nextAttending,
            attendees: nextAttending
              ? [me, ...item.attendees.filter((a) => a.id !== me.id)]
              : item.attendees.filter((a) => a.id !== me.id),
          };
        }),
      });
    }
    setBusy(true);
    setError(undefined);
    try {
      if (ev.attending) {
        await result(
          db()
            .from("event_rsvps")
            .delete()
            .eq("event_id", ev.id)
            .eq("profile_id", me.id),
        );
        showToast("Cancelaste tu asistencia IC.");
      } else {
        await result(
          db()
            .from("event_rsvps")
            .insert({ event_id: ev.id, profile_id: me.id }),
        );
        showToast("Asistencia IC confirmada.");
      }
    } catch (err) {
      if (snapshot) data.setData(snapshot);
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  async function cancelEvent(eventId: string) {
    setBusy(true);
    setError(undefined);
    try {
      await result(db().rpc("cancel_academy_event", { p_event: eventId }));
      data.reload();
      showToast("Evento cancelado.");
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="campus-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">
            <CalendarDays size={15} /> CALENDARIO Y TABLÓN IC · SHIROGANE
          </span>
          <h1>Eventos de la academia</h1>
          <p>
            Festivales, torneos, reuniones de clubes y actividades especiales
            del campus.
          </p>
        </div>
        <div className="action-row">
          <Link to="/clubs" className="button secondary">
            <UsersRound size={16} /> Clubes y pandillas
          </Link>
          {canCreate && (
            <button type="button" onClick={() => setCreating(!creating)}>
              <Plus size={16} /> {creating ? "Cancelar" : "Publicar evento"}
            </button>
          )}
        </div>
      </div>

      <div
        className="explore-mode"
        role="tablist"
        aria-label="Periodo de eventos"
      >
        <button
          type="button"
          role="tab"
          aria-selected={scope === "upcoming"}
          className={scope === "upcoming" ? "" : "secondary"}
          onClick={() => setScope("upcoming")}
        >
          Próximos eventos
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={scope === "past"}
          className={scope === "past" ? "" : "secondary"}
          onClick={() => setScope("past")}
        >
          Eventos pasados
        </button>
      </div>

      <div className="hashtag-chips" aria-label="Categorías de eventos">
        <button
          type="button"
          className={"chip " + (category === "" ? "active" : "")}
          onClick={() => setCategory("")}
        >
          Todas
        </button>
        {eventCategories.map((c) => (
          <button
            key={c}
            type="button"
            className={"chip " + (category === c ? "active" : "")}
            onClick={() => setCategory(c)}
          >
            {eventCategoryLabels[c]}
          </button>
        ))}
      </div>

      <ErrorBox error={error || data.error} />

      {creating && canCreate && (
        <form className="profile-edit" onSubmit={createEvent}>
          <h2>Convocar nuevo evento IC</h2>
          <div className="form-row">
            <label>
              Título del evento
              <input
                name="title"
                required
                minLength={3}
                maxLength={100}
                placeholder="Festival Cultural de Invierno"
              />
            </label>
            <label>
              Categoría
              <select name="category" defaultValue="academia">
                {eventCategories.map((c) => (
                  <option key={c} value={c}>
                    {eventCategoryLabels[c]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="form-row">
            <label>
              Fecha y hora
              <input name="starts_at" type="datetime-local" required />
            </label>
            <label>
              Lugar en el campus
              <input
                name="location"
                maxLength={100}
                placeholder="Patio central, auditorio, azotea…"
              />
            </label>
          </div>
          {!!data.data?.groups.length && (
            <label>
              Organizado por club/pandilla (opcional)
              <select name="group_id" defaultValue="">
                <option value="">Academia Shirogane (general)</option>
                {data.data.groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            Descripción IC
            <textarea
              name="description"
              maxLength={1000}
              rows={3}
              placeholder="Detalles, actividades y cómo participar con tu personaje…"
            />
          </label>
          <button disabled={busy}>
            {busy ? "Publicando evento…" : "Publicar en calendario"}
          </button>
        </form>
      )}

      {data.loading ? (
        <Loading />
      ) : visible.length ? (
        <div className="events-list">
          {visible.map((ev) => {
            const isUpcoming = new Date(ev.starts_at).getTime() >= now;
            const expanded = expandedId === ev.id;
            return (
              <article key={ev.id} className="report-card event-card">
                <div className="staff-person-row">
                  <div className="tags">
                    <span className="pill blue">
                      {eventCategoryLabels[ev.category]}
                    </span>
                    <span className="pill">
                      <Clock size={12} /> {formatEventCountdown(ev.starts_at)}
                    </span>
                    {ev.group && (
                      <span className="pill">{ev.group.name}</span>
                    )}
                  </div>
                  {(ev.created_by === me.id || me.role === "staff") && (
                    <button
                      type="button"
                      className="text-button"
                      disabled={busy}
                      onClick={() => void cancelEvent(ev.id)}
                    >
                      <XCircle size={14} /> Cancelar
                    </button>
                  )}
                </div>

                <h3>{ev.title}</h3>
                {ev.description && <p>{ev.description}</p>}

                <div className="event-meta">
                  <span>
                    <CalendarDays size={14} />{" "}
                    {new Date(ev.starts_at).toLocaleString("es", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </span>
                  {ev.location && (
                    <span>
                      <MapPin size={14} /> {ev.location}
                    </span>
                  )}
                </div>

                <div className="staff-person-row">
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => setExpandedId(expanded ? null : ev.id)}
                  >
                    <Users size={15} /> {ev.attendees.length}{" "}
                    {ev.attendees.length === 1
                      ? "asistente confirmado"
                      : "asistentes confirmados"}
                  </button>
                  {isUpcoming && (
                    <button
                      type="button"
                      className={ev.attending ? "secondary" : ""}
                      disabled={busy}
                      onClick={() => void toggleRsvp(ev)}
                    >
                      <CheckCircle2 size={15} />{" "}
                      {ev.attending ? "Asistencia confirmada" : "Asistiré (IC)"}
                    </button>
                  )}
                </div>

                {expanded && (
                  <div className="event-attendees">
                    {ev.attendees.length ? (
                      ev.attendees.map((p) => (
                        <Link
                          key={p.id}
                          to={"/u/" + p.username}
                          className="attendee-chip"
                        >
                          <Avatar profile={p} size={24} />
                          <span>@{p.username}</span>
                        </Link>
                      ))
                    ) : (
                      <small>
                        Aún nadie ha confirmado asistencia. ¡Sé el primero!
                      </small>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <Empty>
          {scope === "upcoming"
            ? "No hay eventos próximos programados en esta categoría."
            : "Aún no hay eventos pasados registrados."}
        </Empty>
      )}

      <Toast message={toast} />
    </main>
  );
}
