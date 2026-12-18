import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Sparkles,
  Camera,
  Heart,
  Music,
  Crown,
  Flame,
  X,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Link2,
  Check,
  BarChart3,
  MessageCircle,
  Bookmark,
  Eye,
} from "lucide-react";
import { db, result } from "../lib/supabase";
import {
  postSharePath,
  relationLabels,
  relationTypes,
  type CharacterInsights,
  type CharacterLink,
  type HighlightIcon,
  type HighlightItem,
  type Profile,
  type RelationType,
  type StoryHighlight,
} from "../lib/domain";
import { Avatar, Empty, ErrorBox, Loading, useLoad } from "./ui";

function HlIcon({ icon, size = 20 }: { icon: HighlightIcon; size?: number }) {
  if (icon === "camera") return <Camera size={size} />;
  if (icon === "heart") return <Heart size={size} />;
  if (icon === "music") return <Music size={size} />;
  if (icon === "crown") return <Crown size={size} />;
  if (icon === "flame") return <Flame size={size} />;
  return <Sparkles size={size} />;
}

export function HighlightsStrip({
  profileId,
  me,
}: {
  profileId: string;
  me: Profile;
}) {
  const [activeHl, setActiveHl] = useState<StoryHighlight | null>(null);
  const [itemIdx, setItemIdx] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();

  const highlights = useLoad(async () => {
    return (await result(
      db()
        .from("story_highlights")
        .select("*")
        .eq("profile_id", profileId)
        .order("created_at", { ascending: false })
        .limit(8),
    )) as StoryHighlight[];
  }, [profileId]);

  const items = useLoad(async () => {
    if (!activeHl) return [];
    return (await result(
      db()
        .from("highlight_items")
        .select("*")
        .eq("highlight_id", activeHl.id)
        .order("created_at", { ascending: true })
        .limit(30),
    )) as HighlightItem[];
  }, [activeHl?.id]);

  useEffect(() => {
    if (!activeHl) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveHl(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeHl]);

  async function removeHighlight(hlId: string) {
    setBusy(true);
    setError(undefined);
    try {
      await result(db().rpc("delete_highlight", { p_highlight: hlId }));
      setActiveHl(null);
      highlights.reload();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  const list = highlights.data || [];
  if (!list.length) return null;

  const activeItems = items.data || [];
  const currentItem = activeItems[itemIdx];

  return (
    <section className="highlights-bar" aria-label="Historias Destacadas">
      <div className="stories-strip">
        {list.map((hl) => (
          <button
            key={hl.id}
            type="button"
            className="story-pill"
            onClick={() => {
              setActiveHl(hl);
              setItemIdx(0);
            }}
          >
            <span className="highlight-circle">
              <HlIcon icon={hl.icon} size={22} />
            </span>
            <span>{hl.title}</span>
          </button>
        ))}
      </div>

      {activeHl && (
        <div
          className="story-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={"Destacada " + activeHl.title}
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveHl(null);
          }}
        >
          <div
            className={
              "story-viewer bg-" + (currentItem?.bg_style || "academy")
            }
          >
            <header className="story-viewer-header">
              <span className="inline-mark">
                <HlIcon icon={activeHl.icon} size={18} />
                <strong>{activeHl.title}</strong>
              </span>
              <div className="action-row">
                {(activeHl.profile_id === me.id || me.role === "staff") && (
                  <button
                    type="button"
                    className="icon-button story-ctrl"
                    aria-label="Eliminar destacada"
                    disabled={busy}
                    onClick={() => void removeHighlight(activeHl.id)}
                  >
                    <Trash2 size={17} />
                  </button>
                )}
                <button
                  type="button"
                  className="icon-button story-ctrl"
                  aria-label="Cerrar"
                  onClick={() => setActiveHl(null)}
                >
                  <X size={20} />
                </button>
              </div>
            </header>
            <div className="story-viewer-body">
              {items.loading ? (
                <Loading />
              ) : currentItem ? (
                <>
                  {currentItem.kind === "photo" && currentItem.image_url && (
                    <img
                      className="story-photo"
                      src={currentItem.image_url}
                      alt={currentItem.caption || activeHl.title}
                    />
                  )}
                  {currentItem.kind === "text" && (
                    <p className="story-quote">{currentItem.caption}</p>
                  )}
                  {currentItem.kind === "photo" && currentItem.caption && (
                    <p className="story-caption">{currentItem.caption}</p>
                  )}
                </>
              ) : (
                <p className="story-caption">Sin elementos en esta destacada.</p>
              )}
              <ErrorBox error={error || items.error} />
            </div>
            <footer className="story-viewer-footer">
              <button
                type="button"
                className="icon-button story-ctrl"
                aria-label="Anterior"
                disabled={itemIdx <= 0}
                onClick={() => setItemIdx((i) => Math.max(0, i - 1))}
              >
                <ChevronLeft />
              </button>
              <span className="story-meta">
                {activeItems.length ? `${itemIdx + 1} / ${activeItems.length}` : "0 / 0"}
              </span>
              <button
                type="button"
                className="icon-button story-ctrl"
                aria-label="Siguiente"
                disabled={itemIdx >= activeItems.length - 1}
                onClick={() =>
                  setItemIdx((i) => Math.min(activeItems.length - 1, i + 1))
                }
              >
                <ChevronRight />
              </button>
            </footer>
          </div>
        </div>
      )}
    </section>
  );
}

export function CharacterLinksSection({
  profile,
  me,
}: {
  profile: Profile;
  me: Profile;
}) {
  const [proposing, setProposing] = useState(false);
  const [relType, setRelType] = useState<RelationType>("best_friend");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();

  const links = useLoad(async () => {
    return (await result(
      db()
        .from("character_links")
        .select(
          "*,requester:profiles!character_links_requester_id_fkey(*),addressee:profiles!character_links_addressee_id_fkey(*)",
        )
        .or(`requester_id.eq.${profile.id},addressee_id.eq.${profile.id}`)
        .order("created_at", { ascending: false })
        .limit(30),
    )) as unknown as CharacterLink[];
  }, [profile.id]);

  const own = profile.id === me.id;
  const all = links.data || [];
  const accepted = all.filter((l) => l.status === "accepted");
  const incomingPending = own
    ? all.filter((l) => l.status === "pending" && l.addressee_id === me.id)
    : [];
  const existingBetweenUs = !own
    ? all.find(
        (l) =>
          (l.requester_id === me.id && l.addressee_id === profile.id) ||
          (l.addressee_id === me.id && l.requester_id === profile.id),
      )
    : null;

  async function sendRequest(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      await result(
        db().rpc("request_character_link", {
          p_target: profile.id,
          p_relation: relType,
        }),
      );
      setProposing(false);
      links.reload();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  async function respond(id: string, accept: boolean) {
    setBusy(true);
    setError(undefined);
    try {
      await result(
        db().rpc("respond_character_link", { p_link: id, p_accept: accept }),
      );
      links.reload();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setBusy(true);
    setError(undefined);
    try {
      await result(db().rpc("remove_character_link", { p_link: id }));
      links.reload();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  if (!accepted.length && !incomingPending.length && own) return null;

  return (
    <section className="links-section" aria-label="Vínculos IC del personaje">
      <div className="staff-person-row">
        <span className="eyebrow" style={{ marginBottom: 0 }}>
          <Link2 size={14} /> VÍNCULOS IC
        </span>
        {!own && !existingBetweenUs && (
          <button
            type="button"
            className="text-button"
            onClick={() => setProposing(!proposing)}
          >
            {proposing ? "Cancelar" : "+ Proponer vínculo IC"}
          </button>
        )}
        {!own && existingBetweenUs && existingBetweenUs.status === "pending" && (
          <span className="pill">Solicitud de vínculo pendiente</span>
        )}
      </div>

      <ErrorBox error={error || links.error} />

      {proposing && !own && (
        <form className="comment-form" onSubmit={sendRequest}>
          <select
            value={relType}
            onChange={(e) => setRelType(e.target.value as RelationType)}
            aria-label="Tipo de vínculo IC"
          >
            {relationTypes.map((r) => (
              <option key={r} value={r}>
                {relationLabels[r]}
              </option>
            ))}
          </select>
          <button disabled={busy}>
            {busy ? "Enviando…" : "Enviar solicitud"}
          </button>
        </form>
      )}

      {incomingPending.length > 0 && (
        <div className="pending-links-box">
          <small>
            <strong>Solicitudes de vínculo IC por confirmar:</strong>
          </small>
          {incomingPending.map((l) => (
            <div key={l.id} className="staff-person-row">
              {l.requester && (
                <Link to={"/u/" + l.requester.username} className="person">
                  <Avatar profile={l.requester} size={30} />
                  <span>
                    <strong>{l.requester.full_name}</strong>
                    <small>
                      @{l.requester.username} · {relationLabels[l.relation_type]}
                    </small>
                  </span>
                </Link>
              )}
              <div className="action-row">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void respond(l.id, true)}
                >
                  <Check size={14} /> Aceptar
                </button>
                <button
                  type="button"
                  className="secondary"
                  disabled={busy}
                  onClick={() => void respond(l.id, false)}
                >
                  Rechazar
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {accepted.length > 0 && (
        <div className="links-chips">
          {accepted.map((l) => {
            const other =
              l.requester_id === profile.id ? l.addressee : l.requester;
            if (!other) return null;
            const canRemove =
              l.requester_id === me.id ||
              l.addressee_id === me.id ||
              me.role === "staff";
            return (
              <span key={l.id} className="ic-link-chip">
                <Link to={"/u/" + other.username} className="ic-link-inner">
                  <Avatar profile={other} size={24} />
                  <span>
                    <strong>{other.full_name}</strong>
                    <small>{relationLabels[l.relation_type]}</small>
                  </span>
                </Link>
                {canRemove && (
                  <button
                    type="button"
                    className="icon-button"
                    aria-label="Eliminar vínculo"
                    disabled={busy}
                    onClick={() => void remove(l.id)}
                  >
                    <X size={13} />
                  </button>
                )}
              </span>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function InsightsPanel() {
  const insights = useLoad(async () => {
    return (await result(db().rpc("get_my_insights"))) as CharacterInsights;
  }, []);

  if (insights.loading) return <Loading />;
  if (insights.error) return <ErrorBox error={insights.error} />;
  const data = insights.data;
  if (!data) return <Empty>Sin datos de estadísticas todavía.</Empty>;

  return (
    <section className="insights-panel" aria-label="Estadísticas privadas">
      <div className="staff-metrics" style={{ marginTop: 0 }}>
        <div className="metric-card">
          <small className="inline-mark">
            <Camera size={13} /> Publicaciones
          </small>
          <strong>{data.total_posts}</strong>
        </div>
        <div className="metric-card">
          <small className="inline-mark">
            <Heart size={13} /> Me gusta recibidos
          </small>
          <strong>{data.total_likes}</strong>
        </div>
        <div className="metric-card">
          <small className="inline-mark">
            <MessageCircle size={13} /> Comentarios
          </small>
          <strong>{data.total_comments}</strong>
        </div>
        <div className="metric-card">
          <small className="inline-mark">
            <Bookmark size={13} /> Veces guardado
          </small>
          <strong>{data.total_saves}</strong>
        </div>
        <div className="metric-card">
          <small className="inline-mark">
            <Eye size={13} /> Vistas en Stories
          </small>
          <strong>{data.story_views}</strong>
        </div>
      </div>

      {data.top_post ? (
        <div className="report-card top-post-card">
          <span className="eyebrow">
            <BarChart3 size={14} /> TU RECUERDO MÁS DESTACADO
          </span>
          <div className="top-post-row">
            <img
              src={data.top_post.image_url}
              alt={data.top_post.caption || "Publicación más popular"}
            />
            <div>
              <p>{data.top_post.caption || "Recuerdo sin descripción."}</p>
              <div className="tags">
                <span className="pill">
                  <Heart size={12} /> {data.top_post.likes_count} me gusta
                </span>
                <span className="pill blue">
                  <MessageCircle size={12} /> {data.top_post.comments_count}{" "}
                  comentarios
                </span>
              </div>
              <Link
                to={postSharePath(data.top_post.id)}
                className="button secondary"
                style={{ marginTop: 10 }}
              >
                Abrir publicación
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <Empty>
          Publica tu primer recuerdo para ver tus estadísticas de impacto en la
          academia.
        </Empty>
      )}
      <p className="hint">
        Solo tú puedes ver este panel de estadísticas. No se incluyen ni
        identifican confesiones anónimas.
      </p>
    </section>
  );
}
