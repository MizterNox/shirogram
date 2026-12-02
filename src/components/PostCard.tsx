import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Heart,
  MessageCircle,
  Flag,
  MapPin,
  Ellipsis,
  Share2,
} from "lucide-react";
import { db, result } from "../lib/supabase";
import {
  categoryLabels,
  normalizeHashtag,
  timeAgo,
  type Post,
  type Profile,
} from "../lib/domain";
function RichText({ text }: { text: string }) {
  return (
    <>
      {text.split(/(#[\p{L}\p{N}_]+|@[a-zA-Z0-9_]{3,24})/gu).map((s, i) => {
        if (s.startsWith("#")) {
          const normalized = normalizeHashtag(s);
          return normalized ? (
            <Link
              className="hashtag"
              key={i}
              to={"/explore?tag=" + encodeURIComponent(normalized)}
            >
              {s}
            </Link>
          ) : (
            s
          );
        }
        if (s.startsWith("@")) {
          return (
            <Link className="mention" key={i} to={"/u/" + s.slice(1).toLowerCase()}>
              {s}
            </Link>
          );
        }
        return s;
      })}
    </>
  );
}
import { Avatar, Name, ErrorBox, ShiroMark, Toast, useLoad } from "./ui";
export default function PostCard({ post, me }: { post: Post; me: Profile }) {
  const [showComments, setShowComments] = useState(false);
  const [report, setReport] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [sent, setSent] = useState(false);
  const [toast, setToast] = useState("");
  const [popLike, setPopLike] = useState(false);
  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 2400);
  }
  const stats = useLoad(async () => {
    const { count, error } = await db()
      .from("post_likes")
      .select("*", { count: "exact", head: true })
      .eq("post_id", post.id);
    if (error) throw error;
    const mine = await result(
      db()
        .from("post_likes")
        .select("profile_id")
        .eq("post_id", post.id)
        .eq("profile_id", me.id),
    );
    return { count: count || 0, liked: mine.length > 0 };
  }, [post.id, me.id]);
  useEffect(() => {
    const channel = db()
      .channel("likes-" + post.id)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "post_likes",
          filter: "post_id=eq." + post.id,
        },
        () => stats.reload(),
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "post_likes" },
        () => stats.reload(),
      )
      .subscribe();
    return () => {
      void db().removeChannel(channel);
    };
  }, [post.id]);
  async function like() {
    if (busy) return;
    setBusy(true);
    setError(undefined);
    try {
      if (stats.data?.liked)
        await result(
          db()
            .from("post_likes")
            .delete()
            .eq("post_id", post.id)
            .eq("profile_id", me.id),
        );
      else {
        setPopLike(true);
        setTimeout(() => setPopLike(false), 380);
        await result(
          db()
            .from("post_likes")
            .insert({ post_id: post.id, profile_id: me.id }),
        );
      }
      stats.reload();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  async function sendReport(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    try {
      await result(
        db()
          .from("reports")
          .insert({
            reporter_id: me.id,
            post_id: post.id,
            reason: f.get("reason"),
          }),
      );
      setSent(true);
      setReport(false);
      showToast("Reporte enviado al staff.");
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <article
      className={"post-card" + (post.is_anonymous ? " post-anonymous" : "")}
    >
      <header className="post-header">
        <div className="person">
          <Avatar profile={post.is_anonymous ? null : post.profiles} />
          <div>
            {post.is_anonymous ? (
              <strong className="inline-mark">
                Confesión Anónima <ShiroMark size={15} />
              </strong>
            ) : post.profiles ? (
              <Link to={"/u/" + post.profiles.username}>
                <Name profile={post.profiles} />
              </Link>
            ) : (
              <strong>Personaje</strong>
            )}
            <small>
              {post.location && (
                <>
                  <MapPin size={11} /> {post.location} ·{" "}
                </>
              )}
              {timeAgo(post.created_at)}
            </small>
          </div>
        </div>
        <button
          className="icon-button"
          aria-label="Reportar publicación"
          onClick={() => setReport(!report)}
        >
          <Ellipsis />
        </button>
      </header>
      <img
        className="post-image"
        src={post.image_url}
        alt={post.caption.slice(0, 160) || "Recuerdo de Shirogane Academy"}
        loading="lazy"
      />
      <div className="post-body">
        <div className="post-actions">
          <button
            className={
              "icon-button " +
              (stats.data?.liked ? "liked " : "") +
              (popLike ? "like-pop" : "")
            }
            disabled={busy || stats.loading}
            onClick={like}
            aria-label={stats.data?.liked ? "Quitar me gusta" : "Me gusta"}
            aria-pressed={!!stats.data?.liked}
          >
            <Heart fill={stats.data?.liked ? "currentColor" : "none"} />
          </button>
          <button
            className="icon-button"
            onClick={() => setShowComments(!showComments)}
            aria-label="Ver comentarios"
            aria-expanded={showComments}
          >
            <MessageCircle />
          </button>
          <button
            className="icon-button"
            type="button"
            aria-label="Copiar enlace de la publicación"
            onClick={() => {
              const url = post.profiles && !post.is_anonymous
                ? `${window.location.origin}/u/${post.profiles.username}`
                : window.location.href;
              void navigator.clipboard?.writeText(url);
              showToast("Enlace copiado al portapapeles.");
            }}
          >
            <Share2 />
          </button>
          <span className="category">{categoryLabels[post.category]}</span>
        </div>
        <strong className="like-count">
          {stats.loading
            ? "Cargando me gusta…"
            : stats.data?.count === 1
              ? "1 me gusta"
              : `${stats.data?.count ?? 0} me gusta`}
        </strong>
        <p className="caption">
          <RichText text={post.caption} />
        </p>
        <button
          className="text-button"
          onClick={() => setShowComments(!showComments)}
        >
          {showComments ? "Ocultar comentarios" : "Ver conversación"}
        </button>
        {sent && (
          <p className="success" role="status">
            Reporte enviado al staff.
          </p>
        )}
        <ErrorBox error={error || stats.error} />
        {report && (
          <form className="report-form" onSubmit={sendReport}>
            <label>
              Motivo del reporte
              <textarea name="reason" required minLength={5} maxLength={1000} />
            </label>
            <button disabled={busy}>
              <Flag size={15} /> Enviar al staff
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => setReport(false)}
            >
              Cancelar
            </button>
          </form>
        )}
        {showComments && <Comments postId={post.id} me={me} />}
      </div>
      <Toast message={toast} />
    </article>
  );
}
function Comments({ postId, me }: { postId: string; me: Profile }) {
  const comments = useLoad(
    async () =>
      await result(
        db()
          .from("post_comments")
          .select("*,profiles!post_comments_profile_id_fkey(*)")
          .eq("post_id", postId)
          .order("created_at", { ascending: true })
          .limit(100),
      ),
    [postId],
  );
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const text = String(new FormData(form).get("content")).trim();
    if (!text) return;
    setBusy(true);
    try {
      await result(
        db()
          .from("post_comments")
          .insert({ post_id: postId, profile_id: me.id, content: text }),
      );
      form.reset();
      comments.reload();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  async function remove(id: string) {
    setBusy(true);
    try {
      await result(db().from("post_comments").delete().eq("id", id));
      comments.reload();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="comments" aria-label="Comentarios">
      {comments.data?.map((c) => (
        <div key={c.id} className="comment">
          <Link to={"/u/" + c.profiles.username}>
            <strong>{c.profiles.full_name}</strong>
          </Link>
          <p>
            <RichText text={c.content} />
          </p>
          {(c.profile_id === me.id || me.role === "staff") && (
            <button
              className="text-button"
              disabled={busy}
              onClick={() => remove(c.id)}
            >
              Eliminar
            </button>
          )}
        </div>
      ))}
      {comments.loading && <small>Cargando comentarios…</small>}
      {comments.data?.length === 100 && (
        <small>Se muestran los primeros 100 comentarios.</small>
      )}
      <form className="comment-form" onSubmit={send}>
        <input
          name="content"
          placeholder="Escribe desde tu personaje…"
          aria-label="Nuevo comentario"
          maxLength={1000}
          required
        />
        <button disabled={busy}>Enviar</button>
      </form>
      <ErrorBox error={error || comments.error} />
    </section>
  );
}
