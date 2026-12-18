import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Newspaper,
  PenSquare,
  Sparkles,
  Archive,
  ImagePlus,
  Search,
  Share2,
  Heart,
  Flame,
  Trash2,
  MessageCircle,
} from "lucide-react";
import { db, result, uploadImage } from "../lib/supabase";
import {
  canEditNews,
  newsArticlePath,
  newsReactionKinds,
  newsReactionLabels,
  newsSectionLabels,
  newsSections,
  timeAgo,
  validateImage,
  type NewsArticle,
  type NewsComment,
  type NewsReactionKind,
  type Profile,
} from "../lib/domain";
import {
  Avatar,
  Empty,
  ErrorBox,
  ImageLightbox,
  Loading,
  Name,
  Toast,
  useLoad,
} from "./ui";
import AutocompleteField from "./AutocompleteField";

function ReactionIcon({ kind }: { kind: NewsReactionKind }) {
  if (kind === "heart") return <Heart size={15} />;
  if (kind === "sparkles") return <Sparkles size={15} />;
  return <Flame size={15} />;
}

export default function NewsPage({ me }: { me: Profile }) {
  const { articleId } = useParams();
  const navigate = useNavigate();
  const [section, setSection] = useState("");
  const [search, setSearch] = useState("");
  const [showArchive, setShowArchive] = useState(false);
  const [selected, setSelected] = useState<NewsArticle | null>(null);
  const [composing, setComposing] = useState(false);
  const [zoom, setZoom] = useState<{ src: string; alt: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [toast, setToast] = useState("");

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 2400);
  }

  const articles = useLoad(async () => {
    let q = db()
      .from("news_articles")
      .select("*,profiles!news_articles_author_id_fkey(*)")
      .eq("is_archived", showArchive)
      .order("is_featured", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(60);
    if (section) q = q.eq("section", section);
    return (await result(q)) as unknown as NewsArticle[];
  }, [section, showArchive]);

  useEffect(() => {
    if (!articleId) return;
    const found = (articles.data || []).find((a) => a.id === articleId);
    if (found) {
      setSelected(found);
      return;
    }
    let active = true;
    db()
      .from("news_articles")
      .select("*,profiles!news_articles_author_id_fkey(*)")
      .eq("id", articleId)
      .maybeSingle()
      .then(({ data }) => {
        if (active && data) setSelected(data as unknown as NewsArticle);
      });
    return () => {
      active = false;
    };
  }, [articleId, articles.data]);

  function openArticle(article: NewsArticle) {
    setSelected(article);
    navigate(newsArticlePath(article.id));
  }

  function closeArticle() {
    setSelected(null);
    if (articleId) navigate("/news", { replace: true });
  }

  async function archive(id: string) {
    setBusy(true);
    setError(undefined);
    try {
      await result(db().rpc("archive_news", { p_article: id }));
      if (selected?.id === id) closeArticle();
      articles.reload();
      showToast("Artículo movido al archivo.");
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  const query = search.trim().toLowerCase();
  const list = (articles.data || []).filter((a) => {
    if (!query) return true;
    return (
      a.title.toLowerCase().includes(query) ||
      a.summary.toLowerCase().includes(query) ||
      a.body.toLowerCase().includes(query)
    );
  });
  const featured =
    !section && !query && !showArchive
      ? list.find((a) => a.is_featured) || list[0]
      : null;
  const rest = featured ? list.filter((a) => a.id !== featured.id) : list;
  const isEditor = canEditNews(me);

  return (
    <main className="news-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">
            <Newspaper size={15} /> SHIROGANE NEWS · PERIÓDICO ESCOLAR IC
          </span>
          <h1>Noticias y rumores de la academia</h1>
          <p>
            Crónicas estudiantiles, anuncios de clubes, reacciones y debate IC
            en los pasillos.
          </p>
        </div>
        {isEditor && (
          <button type="button" onClick={() => setComposing(!composing)}>
            <PenSquare size={16} />{" "}
            {composing ? "Cerrar redacción" : "Redactar artículo"}
          </button>
        )}
      </div>

      <div className="campus-toolbar">
        <label className="search">
          <Search size={18} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar titulares o crónicas…"
            aria-label="Buscar en Shirogane News"
            maxLength={80}
          />
        </label>
        <div
          className="explore-mode"
          role="tablist"
          aria-label="Ediciones de Shirogane News"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!showArchive}
            className={!showArchive ? "" : "secondary"}
            onClick={() => setShowArchive(false)}
          >
            Ediciones actuales
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={showArchive}
            className={showArchive ? "" : "secondary"}
            onClick={() => setShowArchive(true)}
          >
            <Archive size={15} /> Archivo
          </button>
        </div>
      </div>

      <div
        className="hashtag-chips"
        role="tablist"
        aria-label="Secciones de Shirogane News"
      >
        <button
          type="button"
          className={"chip " + (section === "" ? "active" : "")}
          onClick={() => setSection("")}
        >
          Todas las secciones
        </button>
        {newsSections.map((s) => (
          <button
            key={s}
            type="button"
            className={"chip " + (section === s ? "active" : "")}
            onClick={() => setSection(s)}
          >
            {newsSectionLabels[s]}
          </button>
        ))}
      </div>

      <ErrorBox error={error || articles.error} />

      {composing && isEditor && (
        <NewsComposer
          onPublished={() => {
            setComposing(false);
            setShowArchive(false);
            articles.reload();
            showToast("Artículo publicado en Shirogane News.");
          }}
        />
      )}

      {selected && (
        <article className="news-reader">
          <div className="staff-person-row">
            <div className="tags">
              <span className="pill">
                {newsSectionLabels[selected.section]}
              </span>
              {selected.is_archived && (
                <span className="pill blue">En archivo</span>
              )}
            </div>
            <div className="action-row">
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  const url =
                    window.location.origin + newsArticlePath(selected.id);
                  void navigator.clipboard?.writeText(url);
                  showToast("Enlace del artículo copiado.");
                }}
              >
                <Share2 size={15} /> Compartir
              </button>
              {!selected.is_archived &&
                (selected.author_id === me.id || me.role === "staff") && (
                  <button
                    type="button"
                    className="danger"
                    disabled={busy}
                    onClick={() => archive(selected.id)}
                  >
                    <Archive size={15} /> Archivar
                  </button>
                )}
              <button
                type="button"
                className="secondary"
                onClick={closeArticle}
              >
                Cerrar artículo
              </button>
            </div>
          </div>
          <h2>{selected.title}</h2>
          {selected.summary && (
            <p className="news-summary">{selected.summary}</p>
          )}
          {selected.profiles && (
            <Link to={"/u/" + selected.profiles.username} className="person">
              <Avatar profile={selected.profiles} size={34} />
              <span>
                <Name profile={selected.profiles} />
                <small>
                  {new Date(selected.created_at).toLocaleString("es")}
                </small>
              </span>
            </Link>
          )}
          {selected.cover_image_url && (
            <img
              className="news-cover zoomable-img"
              src={selected.cover_image_url}
              alt={selected.title}
              onClick={() =>
                setZoom({
                  src: selected.cover_image_url!,
                  alt: selected.title,
                })
              }
            />
          )}
          <div className="news-body">{selected.body}</div>
          <NewsEngagement articleId={selected.id} me={me} />
        </article>
      )}

      {articles.loading ? (
        <Loading />
      ) : list.length ? (
        <>
          {featured && (
            <section className="news-featured">
              {featured.cover_image_url && (
                <img
                  src={featured.cover_image_url}
                  alt={featured.title}
                  className="news-featured-img zoomable-img"
                  onClick={() =>
                    setZoom({
                      src: featured.cover_image_url!,
                      alt: featured.title,
                    })
                  }
                />
              )}
              <div className="news-featured-content">
                <div className="tags">
                  {featured.is_featured && (
                    <span className="pill">
                      <Sparkles size={13} /> Portada destacada
                    </span>
                  )}
                  <span className="pill blue">
                    {newsSectionLabels[featured.section]}
                  </span>
                </div>
                <h2>{featured.title}</h2>
                <p>{featured.summary || featured.body.slice(0, 180) + "…"}</p>
                <div className="staff-person-row">
                  <small>
                    Por @{featured.profiles?.username || "redaccion"} ·{" "}
                    {timeAgo(featured.created_at)}
                  </small>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => openArticle(featured)}
                  >
                    Leer nota completa
                  </button>
                </div>
              </div>
            </section>
          )}
          <div className="news-grid">
            {rest.map((a) => (
              <article key={a.id} className="news-card">
                {a.cover_image_url && (
                  <img
                    src={a.cover_image_url}
                    alt={a.title}
                    loading="lazy"
                    className="news-card-img"
                  />
                )}
                <div className="news-card-body">
                  <span className="pill">{newsSectionLabels[a.section]}</span>
                  <h3>{a.title}</h3>
                  <p>{a.summary || a.body.slice(0, 120) + "…"}</p>
                  <div className="staff-person-row">
                    <small>
                      @{a.profiles?.username || "redaccion"} ·{" "}
                      {timeAgo(a.created_at)}
                    </small>
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => openArticle(a)}
                    >
                      Leer más →
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </>
      ) : (
        <Empty>
          {showArchive
            ? "Todavía no hay artículos archivados en esta sección."
            : "Todavía no hay publicaciones en esta sección de Shirogane News."}
        </Empty>
      )}
      {zoom && (
        <ImageLightbox
          src={zoom.src}
          alt={zoom.alt}
          onClose={() => setZoom(null)}
        />
      )}
      <Toast message={toast} />
    </main>
  );
}

function NewsEngagement({
  articleId,
  me,
}: {
  articleId: string;
  me: Profile;
}) {
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();

  const reactions = useLoad(async () => {
    const rows = (await result(
      db()
        .from("news_reactions")
        .select("profile_id,kind")
        .eq("article_id", articleId),
    )) as Array<{ profile_id: string; kind: NewsReactionKind }>;
    const counts: Record<NewsReactionKind, number> = {
      heart: 0,
      sparkles: 0,
      flame: 0,
    };
    let mine: NewsReactionKind | null = null;
    for (const r of rows) {
      counts[r.kind] = (counts[r.kind] || 0) + 1;
      if (r.profile_id === me.id) mine = r.kind;
    }
    return { counts, mine };
  }, [articleId, me.id]);

  const comments = useLoad(async () => {
    return (await result(
      db()
        .from("news_comments")
        .select("*,profiles!news_comments_profile_id_fkey(*)")
        .eq("article_id", articleId)
        .order("created_at", { ascending: true })
        .limit(100),
    )) as unknown as NewsComment[];
  }, [articleId]);

  async function react(kind: NewsReactionKind) {
    const snapshot = reactions.data;
    if (snapshot) {
      const nextCounts = { ...snapshot.counts };
      let nextMine: NewsReactionKind | null = kind;
      if (snapshot.mine === kind) {
        nextCounts[kind] = Math.max(0, nextCounts[kind] - 1);
        nextMine = null;
      } else {
        if (snapshot.mine) {
          nextCounts[snapshot.mine] = Math.max(
            0,
            nextCounts[snapshot.mine] - 1,
          );
        }
        nextCounts[kind] = (nextCounts[kind] || 0) + 1;
      }
      reactions.setData({ counts: nextCounts, mine: nextMine });
    }
    setError(undefined);
    try {
      if (snapshot?.mine === kind) {
        await result(
          db()
            .from("news_reactions")
            .delete()
            .eq("article_id", articleId)
            .eq("profile_id", me.id),
        );
      } else if (snapshot?.mine) {
        await result(
          db()
            .from("news_reactions")
            .update({ kind })
            .eq("article_id", articleId)
            .eq("profile_id", me.id),
        );
      } else {
        await result(
          db()
            .from("news_reactions")
            .insert({ article_id: articleId, profile_id: me.id, kind }),
        );
      }
    } catch (e) {
      if (snapshot) reactions.setData(snapshot);
      setError(e);
    }
  }

  async function addComment(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const content = draft.trim();
    if (!content) return;
    setBusy(true);
    setError(undefined);
    try {
      await result(
        db()
          .from("news_comments")
          .insert({ article_id: articleId, profile_id: me.id, content }),
      );
      setDraft("");
      comments.reload();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  async function removeComment(id: string) {
    setBusy(true);
    setError(undefined);
    try {
      await result(db().from("news_comments").delete().eq("id", id));
      comments.reload();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="news-engagement" aria-label="Reacciones y comentarios IC">
      <div className="news-reactions-row">
        {newsReactionKinds.map((kind) => {
          const active = reactions.data?.mine === kind;
          const count = reactions.data?.counts[kind] || 0;
          return (
            <button
              key={kind}
              type="button"
              disabled={busy}
              aria-pressed={active}
              className={"chip " + (active ? "active" : "")}
              onClick={() => void react(kind)}
            >
              <ReactionIcon kind={kind} /> {newsReactionLabels[kind]}
              {count > 0 ? ` (${count})` : ""}
            </button>
          );
        })}
      </div>

      <div className="comments">
        <strong className="news-comments-title">
          <MessageCircle size={15} /> Comentarios IC (
          {comments.data?.length ?? 0})
        </strong>
        {comments.loading ? (
          <small>Cargando comentarios…</small>
        ) : comments.data?.length ? (
          comments.data.map((c) => (
            <div key={c.id} className="comment">
              <div className="comment-row">
                <div>
                  {c.profiles && (
                    <Link to={"/u/" + c.profiles.username}>
                      <strong>{c.profiles.full_name}</strong>
                    </Link>
                  )}
                  <p>{c.content}</p>
                  <small>{timeAgo(c.created_at)}</small>
                </div>
                {(c.profile_id === me.id || me.role === "staff") && (
                  <button
                    type="button"
                    className="icon-button comment-delete"
                    disabled={busy}
                    aria-label="Eliminar comentario"
                    onClick={() => void removeComment(c.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </div>
          ))
        ) : (
          <small className="hint">
            Sé la primera persona en comentar esta edición.
          </small>
        )}
        <form className="comment-form" onSubmit={addComment}>
          <AutocompleteField
            as="input"
            name="content"
            value={draft}
            onChange={setDraft}
            placeholder="Opina desde tu personaje sobre esta noticia…"
            ariaLabel="Comentar artículo"
            maxLength={800}
            required
            disabled={busy}
          />
          <button disabled={busy}>{busy ? "Enviando…" : "Comentar"}</button>
        </form>
        <ErrorBox error={error || reactions.error || comments.error} />
      </div>
    </section>
  );
}

function NewsComposer({ onPublished }: { onPublished: () => void }) {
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

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(undefined);
    try {
      let mediaId: string | null = null;
      if (file) mediaId = await uploadImage(file);
      await result(
        db().rpc("publish_news", {
          p_title: String(f.get("title") || "").trim(),
          p_summary: String(f.get("summary") || "").trim(),
          p_body: String(f.get("body") || "").trim(),
          p_section: String(f.get("section") || "academia"),
          p_media: mediaId ?? undefined,
          p_featured: f.get("featured") === "on",
        }),
      );
      onPublished();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="profile-edit" onSubmit={submit}>
      <h2>Nueva edición de Shirogane News</h2>
      <div className="form-row">
        <label>
          Titular
          <input
            name="title"
            required
            minLength={4}
            maxLength={120}
            placeholder="El Festival de Otoño abre inscripciones…"
          />
        </label>
        <label>
          Sección
          <select name="section" defaultValue="academia">
            {newsSections.map((s) => (
              <option key={s} value={s}>
                {newsSectionLabels[s]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label>
        Bajada / resumen breve (opcional)
        <input
          name="summary"
          maxLength={280}
          placeholder="Un resumen en una línea para la portada del periódico."
        />
      </label>
      <label className="upload-zone story-upload">
        {preview ? (
          <img src={preview} alt="Vista previa de portada" />
        ) : (
          <>
            <ImagePlus size={28} />
            <strong>Portada opcional (JPEG, PNG o WebP)</strong>
            <span>Hasta 8 MB · saneada en R2</span>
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
        Cuerpo del artículo
        <textarea
          name="body"
          required
          minLength={20}
          maxLength={8000}
          rows={6}
          placeholder="Escribe la crónica completa dentro del rol de Shirogane Academy…"
        />
      </label>
      <label className="check">
        <input type="checkbox" name="featured" /> Destacar en portada principal
      </label>
      <ErrorBox error={error} />
      <button disabled={busy}>
        {busy ? "Publicando edición…" : "Publicar en Shirogane News"}
      </button>
    </form>
  );
}
