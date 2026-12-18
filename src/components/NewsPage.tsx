import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Newspaper, PenSquare, Sparkles, Archive, ImagePlus } from "lucide-react";
import { db, result, uploadImage } from "../lib/supabase";
import {
  canEditNews,
  newsSectionLabels,
  newsSections,
  timeAgo,
  validateImage,
  type NewsArticle,
  type Profile,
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

export default function NewsPage({ me }: { me: Profile }) {
  const [section, setSection] = useState("");
  const [selected, setSelected] = useState<NewsArticle | null>(null);
  const [composing, setComposing] = useState(false);
  const [zoom, setZoom] = useState<{ src: string; alt: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();

  const articles = useLoad(async () => {
    let q = db()
      .from("news_articles")
      .select("*,profiles!news_articles_author_id_fkey(*)")
      .eq("is_archived", false)
      .order("is_featured", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(50);
    if (section) q = q.eq("section", section);
    return (await result(q)) as unknown as NewsArticle[];
  }, [section]);

  async function archive(id: string) {
    setBusy(true);
    setError(undefined);
    try {
      await result(db().rpc("archive_news", { p_article: id }));
      if (selected?.id === id) setSelected(null);
      articles.reload();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  const list = articles.data || [];
  const featured = !section ? list.find((a) => a.is_featured) || list[0] : null;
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
          <p>Crónicas estudiantiles, anuncios de clubes y lo que se comenta en los pasillos.</p>
        </div>
        {isEditor && (
          <button type="button" onClick={() => setComposing(!composing)}>
            <PenSquare size={16} />{" "}
            {composing ? "Cerrar redacción" : "Redactar artículo"}
          </button>
        )}
      </div>

      <div className="hashtag-chips" role="tablist" aria-label="Secciones de Shirogane News">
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
            articles.reload();
          }}
        />
      )}

      {selected && (
        <article className="news-reader">
          <div className="staff-person-row">
            <span className="pill">{newsSectionLabels[selected.section]}</span>
            <div className="action-row">
              {(selected.author_id === me.id || me.role === "staff") && (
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
                onClick={() => setSelected(null)}
              >
                Cerrar artículo
              </button>
            </div>
          </div>
          <h2>{selected.title}</h2>
          {selected.summary && <p className="news-summary">{selected.summary}</p>}
          {selected.profiles && (
            <Link to={"/u/" + selected.profiles.username} className="person">
              <Avatar profile={selected.profiles} size={34} />
              <span>
                <Name profile={selected.profiles} />
                <small>{new Date(selected.created_at).toLocaleString("es")}</small>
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
                  className="news-featured-img"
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
                    onClick={() => setSelected(featured)}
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
                      onClick={() => setSelected(a)}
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
          Todavía no hay publicaciones en esta sección de Shirogane News.
        </Empty>
      )}
      {zoom && (
        <ImageLightbox
          src={zoom.src}
          alt={zoom.alt}
          onClose={() => setZoom(null)}
        />
      )}
    </main>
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
          p_media: mediaId,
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
          placeholder="Un adelanto de dos líneas para la portada…"
        />
      </label>
      <label className="upload-zone story-upload">
        {preview ? (
          <img src={preview} alt="Portada del artículo" />
        ) : (
          <>
            <ImagePlus size={28} />
            <strong>Imagen de portada (opcional)</strong>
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
        Cuerpo de la nota IC
        <textarea
          name="body"
          required
          minLength={20}
          maxLength={8000}
          rows={6}
          placeholder="Escribe la crónica, entrevista o rumor escolar dentro del rol…"
        />
      </label>
      <label className="check">
        <input type="checkbox" name="featured" />
        <span>Fijar como portada destacada de Shirogane News</span>
      </label>
      <ErrorBox error={error} />
      <button disabled={busy}>
        {busy ? "Publicando edición…" : "Publicar en Shirogane News"}
      </button>
    </form>
  );
}
