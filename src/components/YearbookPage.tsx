import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  BookOpen,
  Trophy,
  Award,
  Camera,
  Sparkles,
  Heart,
  Crown,
  Newspaper,
  ImagePlus,
  Archive,
  CheckCircle2,
} from "lucide-react";
import { db, result, uploadImage } from "../lib/supabase";
import {
  timeAgo,
  validateImage,
  yearbookCycles,
  type ContestEntry,
  type PhotoContest,
  type Profile,
  type ProfileBadge,
  type YearbookEntry,
} from "../lib/domain";
import {
  Avatar,
  Empty,
  ErrorBox,
  ImageLightbox,
  Loading,
  Name,
  useLoad,
} from "./ui";

export function BadgeIcon({ icon }: { icon: ProfileBadge["icon"] }) {
  switch (icon) {
    case "camera":
      return <Camera size={13} />;
    case "newspaper":
      return <Newspaper size={13} />;
    case "sparkles":
      return <Sparkles size={13} />;
    case "heart":
      return <Heart size={13} />;
    case "crown":
      return <Crown size={13} />;
    default:
      return <Award size={13} />;
  }
}

export default function YearbookPage({ me }: { me: Profile }) {
  const [tab, setTab] = useState<"gallery" | "contests" | "badges">("gallery");
  return (
    <main className="yearbook-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">
            <BookOpen size={15} /> ANUARIO DIGITAL Y REPUTACIÓN SOCIAL
          </span>
          <h1>Memoria de Shirogane Academy</h1>
          <p>Galerías por ciclo escolar, concursos fotográficos e insignias de reconocimiento IC.</p>
        </div>
      </div>

      <div className="explore-mode" role="tablist" aria-label="Secciones del anuario">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "gallery"}
          className={tab === "gallery" ? "" : "secondary"}
          onClick={() => setTab("gallery")}
        >
          <BookOpen size={15} /> Galerías por ciclo
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "contests"}
          className={tab === "contests" ? "" : "secondary"}
          onClick={() => setTab("contests")}
        >
          <Trophy size={15} /> Concursos fotográficos
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "badges"}
          className={tab === "badges" ? "" : "secondary"}
          onClick={() => setTab("badges")}
        >
          <Award size={15} /> Cuadro de insignias
        </button>
      </div>

      {tab === "gallery" && <YearbookGallery me={me} />}
      {tab === "contests" && <PhotoContestsSection me={me} />}
      {tab === "badges" && <BadgesHonorRoll />}
    </main>
  );
}

function YearbookGallery({ me }: { me: Profile }) {
  const [cycle, setCycle] = useState<string>(yearbookCycles[0]);
  const [adding, setAdding] = useState(false);
  const [zoom, setZoom] = useState<{ src: string; alt: string } | null>(null);
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const entries = useLoad(async () => {
    return (await result(
      db()
        .from("yearbook_entries")
        .select("*,profiles!yearbook_entries_profile_id_fkey(*)")
        .eq("cycle", cycle)
        .eq("is_archived", false)
        .order("created_at", { ascending: false })
        .limit(60),
    )) as unknown as YearbookEntry[];
  }, [cycle]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!file) {
      setError("Selecciona una fotografía para el anuario.");
      return;
    }
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(undefined);
    try {
      const mediaId = await uploadImage(file);
      await result(
        db().rpc("add_yearbook_entry", {
          p_cycle: cycle,
          p_media: mediaId,
          p_title: String(f.get("title") || "").trim(),
          p_quote: String(f.get("quote") || "").trim(),
        }),
      );
      setFile(undefined);
      setPreview("");
      setAdding(false);
      entries.reload();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  async function archive(id: string) {
    setBusy(true);
    setError(undefined);
    try {
      await result(db().rpc("archive_yearbook_entry", { p_entry: id }));
      entries.reload();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="yearbook-section">
      <div className="staff-person-row">
        <div className="hashtag-chips">
          {yearbookCycles.map((c) => (
            <button
              key={c}
              type="button"
              className={"chip " + (cycle === c ? "active" : "")}
              onClick={() => setCycle(c)}
            >
              {c}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setAdding(!adding)}>
          <ImagePlus size={15} />{" "}
          {adding ? "Cancelar" : "Subir recuerdo al ciclo"}
        </button>
      </div>

      <ErrorBox error={error || entries.error} />

      {adding && (
        <form className="profile-edit" onSubmit={submit}>
          <h3>Nuevo recuerdo para {cycle}</h3>
          <label className="upload-zone story-upload">
            {preview ? (
              <img src={preview} alt="Vista previa del anuario" />
            ) : (
              <>
                <ImagePlus size={28} />
                <strong>Fotografía del recuerdo</strong>
                <span>JPEG, PNG o WebP · hasta 8 MB</span>
              </>
            )}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={busy}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  const issue = validateImage(f);
                  if (issue) {
                    setError(issue);
                    return;
                  }
                  setError(undefined);
                  setFile(f);
                }
              }}
            />
          </label>
          <label>
            Título del recuerdo
            <input
              name="title"
              required
              minLength={2}
              maxLength={80}
              placeholder="Último día de exámenes en el patio"
            />
          </label>
          <label>
            Cita IC (opcional)
            <textarea
              name="quote"
              maxLength={220}
              rows={2}
              placeholder="Una frase para recordar este ciclo escolar…"
            />
          </label>
          <button disabled={busy}>
            {busy ? "Guardando en anuario…" : "Guardar en el anuario"}
          </button>
        </form>
      )}

      {entries.loading ? (
        <Loading />
      ) : entries.data?.length ? (
        <div className="news-grid">
          {entries.data.map((item) => (
            <article key={item.id} className="news-card">
              <img
                src={item.image_url}
                alt={item.title}
                loading="lazy"
                className="news-card-img zoomable-img"
                onClick={() => setZoom({ src: item.image_url, alt: item.title })}
              />
              <div className="news-card-body">
                <span className="pill blue">{item.cycle}</span>
                <h3>{item.title}</h3>
                {item.quote && <p className="yearbook-quote">“{item.quote}”</p>}
                <div className="staff-person-row">
                  {item.profiles && (
                    <Link to={"/u/" + item.profiles.username} className="person">
                      <Avatar profile={item.profiles} size={26} />
                      <small>@{item.profiles.username}</small>
                    </Link>
                  )}
                  {(item.profile_id === me.id || me.role === "staff") && (
                    <button
                      type="button"
                      className="text-button"
                      disabled={busy}
                      onClick={() => archive(item.id)}
                    >
                      <Archive size={13} /> Retirar
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <Empty>
          Aún no hay recuerdos en {cycle}. Sube la primera fotografía del ciclo.
        </Empty>
      )}
      {zoom && (
        <ImageLightbox
          src={zoom.src}
          alt={zoom.alt}
          onClose={() => setZoom(null)}
        />
      )}
    </section>
  );
}

function PhotoContestsSection({ me }: { me: Profile }) {
  const [creating, setCreating] = useState(false);
  const [statusFilter, setStatusFilter] = useState<"all" | "open" | "closed">(
    "all",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();

  const contests = useLoad(async () => {
    return (await result(
      db()
        .from("photo_contests")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(30),
    )) as PhotoContest[];
  }, []);

  const visibleContests = (contests.data || []).filter(
    (c) => statusFilter === "all" || c.status === statusFilter,
  );
  const closedCount = (contests.data || []).filter(
    (c) => c.status === "closed",
  ).length;

  async function createContest(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(undefined);
    try {
      await result(
        db().rpc("create_photo_contest", {
          p_title: String(f.get("title") || "").trim(),
          p_theme: String(f.get("theme") || "").trim(),
          p_cycle: String(f.get("cycle") || yearbookCycles[0]),
        }),
      );
      setCreating(false);
      contests.reload();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="yearbook-section">
      <div className="staff-person-row">
        <div
          className="hashtag-chips"
          role="tablist"
          aria-label="Filtrar concursos por estado"
        >
          <button
            type="button"
            className={"chip " + (statusFilter === "all" ? "active" : "")}
            onClick={() => setStatusFilter("all")}
          >
            Todos ({contests.data?.length ?? 0})
          </button>
          <button
            type="button"
            className={"chip " + (statusFilter === "open" ? "active" : "")}
            onClick={() => setStatusFilter("open")}
          >
            Abiertos
          </button>
          <button
            type="button"
            className={"chip " + (statusFilter === "closed" ? "active" : "")}
            onClick={() => setStatusFilter("closed")}
          >
            <Trophy size={13} /> Históricos y ganadores ({closedCount})
          </button>
        </div>
        {me.role === "staff" && (
          <button type="button" onClick={() => setCreating(!creating)}>
            <Trophy size={15} />{" "}
            {creating ? "Cancelar" : "Abrir concurso fotográfico"}
          </button>
        )}
      </div>
      <ErrorBox error={error || contests.error} />
      {creating && me.role === "staff" && (
        <form className="profile-edit" onSubmit={createContest}>
          <h3>Nuevo concurso fotográfico</h3>
          <div className="form-row">
            <label>
              Título del concurso
              <input
                name="title"
                required
                minLength={4}
                maxLength={100}
                placeholder="Atardeceres en Shirogane"
              />
            </label>
            <label>
              Ciclo escolar
              <select name="cycle" defaultValue={yearbookCycles[0]}>
                {yearbookCycles.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Consigna / temática
            <textarea
              name="theme"
              required
              minLength={4}
              maxLength={240}
              rows={2}
              placeholder="Sube tu mejor foto IC capturando la luz del campus al caer la tarde."
            />
          </label>
          <button disabled={busy}>
            {busy ? "Abriendo concurso…" : "Publicar concurso"}
          </button>
        </form>
      )}
      {contests.loading ? (
        <Loading />
      ) : visibleContests.length ? (
        visibleContests.map((contest) => (
          <ContestCard
            key={contest.id}
            contest={contest}
            me={me}
            onChanged={() => contests.reload()}
          />
        ))
      ) : (
        <Empty>
          No hay concursos fotográficos en esta categoría por ahora.
        </Empty>
      )}
    </section>
  );
}

function ContestCard({
  contest,
  me,
  onChanged,
}: {
  contest: PhotoContest;
  me: Profile;
  onChanged: () => void;
}) {
  const [joining, setJoining] = useState(false);
  const [zoom, setZoom] = useState<{ src: string; alt: string } | null>(null);
  const [file, setFile] = useState<File>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();

  const data = useLoad(async () => {
    const entries = (await result(
      db()
        .from("contest_entries")
        .select("*,profiles!contest_entries_profile_id_fkey(*)")
        .eq("contest_id", contest.id)
        .order("created_at", { ascending: true })
        .limit(60),
    )) as unknown as ContestEntry[];
    const votes = (await result(
      db()
        .from("contest_votes")
        .select("entry_id,profile_id")
        .eq("contest_id", contest.id),
    )) as Array<{ entry_id: string; profile_id: string }>;
    const countMap = new Map<string, number>();
    let myVote: string | null = null;
    for (const v of votes) {
      countMap.set(v.entry_id, (countMap.get(v.entry_id) || 0) + 1);
      if (v.profile_id === me.id) myVote = v.entry_id;
    }
    return { entries, countMap, myVote };
  }, [contest.id, me.id]);

  const alreadyJoined = data.data?.entries.some((e) => e.profile_id === me.id);

  async function submitEntry(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!file) {
      setError("Selecciona una foto para participar.");
      return;
    }
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(undefined);
    try {
      const mediaId = await uploadImage(file);
      await result(
        db().rpc("submit_contest_entry", {
          p_contest: contest.id,
          p_media: mediaId,
          p_caption: String(f.get("caption") || "").trim(),
        }),
      );
      setFile(undefined);
      setJoining(false);
      data.reload();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  async function vote(entryId: string) {
    setBusy(true);
    setError(undefined);
    try {
      await result(db().rpc("vote_contest_entry", { p_entry: entryId }));
      data.reload();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  async function closeContest() {
    setBusy(true);
    setError(undefined);
    try {
      await result(db().rpc("close_photo_contest", { p_contest: contest.id }));
      onChanged();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="report-card">
      <div className="staff-person-row">
        <div>
          <span className={"pill " + (contest.status === "open" ? "blue" : "")}>
            {contest.status === "open" ? "Abierto" : "Finalizado"}
          </span>{" "}
          <span className="pill">{contest.cycle}</span>
          <h3>{contest.title}</h3>
          <p>{contest.theme}</p>
        </div>
        <div className="action-row">
          {contest.status === "open" && !alreadyJoined && (
            <button type="button" onClick={() => setJoining(!joining)}>
              <Camera size={15} /> {joining ? "Cancelar" : "Participar"}
            </button>
          )}
          {contest.status === "open" && me.role === "staff" && (
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={closeContest}
            >
              <CheckCircle2 size={15} /> Cerrar y proclamar ganador
            </button>
          )}
        </div>
      </div>

      <ErrorBox error={error || data.error} />

      {joining && contest.status === "open" && (
        <form className="report-form" onSubmit={submitEntry}>
          <label>
            Tu fotografía del concurso
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              required
              disabled={busy}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  const issue = validateImage(f);
                  if (issue) {
                    setError(issue);
                    return;
                  }
                  setError(undefined);
                  setFile(f);
                }
              }}
            />
          </label>
          <label>
            Descripción breve (opcional)
            <input name="caption" maxLength={200} placeholder="Título o historia de tu foto" />
          </label>
          <button disabled={busy}>
            {busy ? "Enviando foto…" : "Enviar participación"}
          </button>
        </form>
      )}

      {data.loading ? (
        <Loading />
      ) : data.data?.entries.length ? (
        <div className="news-grid">
          {data.data.entries.map((entry) => {
            const votes = data.data?.countMap.get(entry.id) || 0;
            const isWinner = contest.winner_entry_id === entry.id;
            const isVoted = data.data?.myVote === entry.id;
            return (
              <article key={entry.id} className="news-card">
                <img
                  src={entry.image_url}
                  alt={entry.caption || contest.title}
                  loading="lazy"
                  className="news-card-img zoomable-img"
                  onClick={() =>
                    setZoom({
                      src: entry.image_url,
                      alt: entry.caption || contest.title,
                    })
                  }
                />
                <div className="news-card-body">
                  {isWinner && (
                    <span className="pill">
                      <Trophy size={13} /> Fotografía ganadora
                    </span>
                  )}
                  {entry.caption && <p>{entry.caption}</p>}
                  <div className="staff-person-row">
                    {entry.profiles && (
                      <Link to={"/u/" + entry.profiles.username}>
                        <strong>@{entry.profiles.username}</strong>
                      </Link>
                    )}
                    <small>{votes} votos</small>
                  </div>
                  {contest.status === "open" && entry.profile_id !== me.id && (
                    <button
                      type="button"
                      className={isVoted ? "" : "secondary"}
                      disabled={busy}
                      onClick={() => vote(entry.id)}
                    >
                      {isVoted ? "Votado ✓" : "Votar fotografía"}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <Empty>Aún no hay participaciones en este concurso.</Empty>
      )}
      {zoom && (
        <ImageLightbox
          src={zoom.src}
          alt={zoom.alt}
          onClose={() => setZoom(null)}
        />
      )}
    </section>
  );
}

function BadgesHonorRoll() {
  const badges = useLoad(async () => {
    return (await result(
      db()
        .from("profile_badges")
        .select("*,profiles!profile_badges_profile_id_fkey(*)")
        .is("revoked_at", null)
        .order("created_at", { ascending: false })
        .limit(60),
    )) as unknown as Array<ProfileBadge & { profiles: Profile | null }>;
  }, []);

  if (badges.loading) return <Loading />;
  if (badges.error) return <ErrorBox error={badges.error} />;
  if (!badges.data?.length)
    return (
      <Empty>
        Todavía no se han otorgado insignias de reconocimiento IC. Participa en concursos y actividades de la academia.
      </Empty>
    );

  return (
    <div className="activity-list">
      {badges.data.map((b) => (
        <div key={b.id} className="activity-item">
          <Avatar profile={b.profiles} />
          <div>
            {b.profiles && (
              <Link to={"/u/" + b.profiles.username}>
                <Name profile={b.profiles} />
              </Link>
            )}
            <p>
              <span className="pill">
                <BadgeIcon icon={b.icon} /> {b.label}
              </span>
              {b.note ? " · " + b.note : ""}
            </p>
            <small>{timeAgo(b.created_at)}</small>
          </div>
        </div>
      ))}
    </div>
  );
}
