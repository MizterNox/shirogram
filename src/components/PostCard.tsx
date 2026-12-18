import { memo, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Heart,
  MessageCircle,
  Flag,
  MapPin,
  Ellipsis,
  Share2,
  Bookmark,
  Pencil,
  Trash2,
  Maximize2,
  ChevronLeft,
  ChevronRight,
  Pin,
  CornerDownRight,
  X,
} from "lucide-react";
import { db, result } from "../lib/supabase";
import {
  canManagePost,
  categoryLabels,
  getPostImages,
  normalizeHashtag,
  postSharePath,
  timeAgo,
  type Post,
  type Profile,
} from "../lib/domain";
import {
  fetchPostStatsSingle,
  type PostStats,
} from "../services/postsService";
import {
  Avatar,
  Name,
  ErrorBox,
  ImageLightbox,
  ShiroMark,
  Toast,
  useLoad,
} from "./ui";
import AutocompleteField from "./AutocompleteField";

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
            <Link
              className="mention"
              key={i}
              to={"/u/" + s.slice(1).toLowerCase()}
            >
              {s}
            </Link>
          );
        }
        return s;
      })}
    </>
  );
}

const emptyStats: PostStats = {
  count: 0,
  liked: false,
  comments: 0,
  saved: false,
};

function PostCardImpl({
  post,
  me,
  initialStats,
  defaultShowComments = false,
  onUpdated,
  onDeleted,
  onBookmarkChange,
}: {
  post: Post;
  me: Profile;
  initialStats?: PostStats;
  defaultShowComments?: boolean;
  onUpdated?: (post: Post) => void;
  onDeleted?: (postId: string) => void;
  onBookmarkChange?: (postId: string, saved: boolean) => void;
}) {
  const [localPost, setLocalPost] = useState<Post>(post);
  const [stats, setStats] = useState<PostStats>(initialStats ?? emptyStats);
  const [statsLoading, setStatsLoading] = useState(!initialStats);
  const [slideIdx, setSlideIdx] = useState(0);
  const [showComments, setShowComments] = useState(defaultShowComments);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editCaption, setEditCaption] = useState(post.caption);
  const [editLocation, setEditLocation] = useState(post.location);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [sent, setSent] = useState(false);
  const [toast, setToast] = useState("");
  const [popLike, setPopLike] = useState(false);
  const [burstHeart, setBurstHeart] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);

  useEffect(() => {
    setLocalPost(post);
    setEditCaption(post.caption);
    setEditLocation(post.location);
    setSlideIdx(0);
  }, [post]);

  useEffect(() => {
    if (initialStats) {
      setStats(initialStats);
      setStatsLoading(false);
      return;
    }
    let active = true;
    setStatsLoading(true);
    fetchPostStatsSingle(post.id, me.id)
      .then((next) => {
        if (active) setStats(next);
      })
      .catch((e) => {
        if (active) setError(e);
      })
      .finally(() => {
        if (active) setStatsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [post.id, me.id, initialStats]);

  const images = getPostImages(localPost);
  const safeSlide = Math.min(slideIdx, Math.max(0, images.length - 1));
  const currentImage = images[safeSlide] || localPost.image_url;
  const isOwner = canManagePost(localPost, me);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 2400);
  }

  async function like(onlyAdd = false) {
    if (busy || statsLoading) return;
    if (onlyAdd && stats.liked) return;
    const prev = stats;
    const nextLiked = !prev.liked;
    setStats({
      ...prev,
      liked: nextLiked,
      count: Math.max(0, prev.count + (nextLiked ? 1 : -1)),
    });
    if (nextLiked) {
      setPopLike(true);
      setTimeout(() => setPopLike(false), 380);
    }
    setBusy(true);
    setError(undefined);
    try {
      if (!nextLiked) {
        await result(
          db()
            .from("post_likes")
            .delete()
            .eq("post_id", post.id)
            .eq("profile_id", me.id),
        );
      } else {
        await result(
          db()
            .from("post_likes")
            .insert({ post_id: post.id, profile_id: me.id }),
        );
      }
    } catch (e) {
      setStats(prev);
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  function handleDoubleTapLike() {
    setBurstHeart(true);
    setTimeout(() => setBurstHeart(false), 620);
    if (!stats.liked) void like(true);
  }

  async function toggleBookmark() {
    if (busy || statsLoading) return;
    const prev = stats;
    const nextSaved = !prev.saved;
    setStats({ ...prev, saved: nextSaved });
    setBusy(true);
    setError(undefined);
    try {
      if (!nextSaved) {
        await result(
          db()
            .from("post_bookmarks")
            .delete()
            .eq("post_id", post.id)
            .eq("profile_id", me.id),
        );
        showToast("Eliminado de tus guardados.");
        onBookmarkChange?.(post.id, false);
      } else {
        await result(
          db()
            .from("post_bookmarks")
            .insert({ post_id: post.id, profile_id: me.id }),
        );
        showToast("Recuerdo guardado en tu perfil.");
        onBookmarkChange?.(post.id, true);
      }
    } catch (e) {
      setStats(prev);
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  async function togglePin() {
    setBusy(true);
    setError(undefined);
    try {
      const pinned = (await result(
        db().rpc("toggle_pin_post", { p_post: post.id }),
      )) as boolean;
      const updated: Post = {
        ...localPost,
        pinned_at: pinned ? new Date().toISOString() : null,
      };
      setLocalPost(updated);
      setMenuOpen(false);
      onUpdated?.(updated);
      showToast(
        pinned
          ? "Publicación fijada en tu perfil."
          : "Publicación desfijada de tu perfil.",
      );
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  async function sendReport(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const reason = String(f.get("reason") || "").trim();
    if (!reason) return;
    setBusy(true);
    setError(undefined);
    try {
      await result(
        db()
          .from("reports")
          .insert({
            reporter_id: me.id,
            post_id: post.id,
            reason,
          }),
      );
      setSent(true);
      setMenuOpen(false);
      showToast("Reporte enviado al staff.");
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  async function saveEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      const nextCaption = editCaption.trim();
      const nextLocation = editLocation.trim();
      await result(
        db().rpc("edit_own_post", {
          p_post: post.id,
          p_caption: nextCaption,
          p_location: nextLocation,
        }),
      );
      const updated: Post = {
        ...localPost,
        caption: nextCaption,
        location: nextLocation,
        updated_at: new Date().toISOString(),
      };
      setLocalPost(updated);
      setEditing(false);
      setMenuOpen(false);
      onUpdated?.(updated);
      showToast("Publicación actualizada.");
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  async function deleteOwn() {
    setBusy(true);
    setError(undefined);
    try {
      await result(db().rpc("delete_own_post", { p_post: post.id }));
      onDeleted?.(post.id);
    } catch (e) {
      setError(e);
      setBusy(false);
    }
  }

  const sharePath = postSharePath(localPost.id);

  return (
    <article
      className={
        "post-card" + (localPost.is_anonymous ? " post-anonymous" : "")
      }
    >
      <header className="post-header">
        <div className="person">
          <Avatar profile={localPost.is_anonymous ? null : localPost.profiles} />
          <div>
            {localPost.is_anonymous ? (
              <strong className="inline-mark">
                Confesión Anónima <ShiroMark size={15} />
              </strong>
            ) : localPost.profiles ? (
              <Link to={"/u/" + localPost.profiles.username}>
                <Name profile={localPost.profiles} />
              </Link>
            ) : (
              <strong>Personaje</strong>
            )}
            <small>
              {localPost.pinned_at && (
                <>
                  <Pin size={11} /> Fijada ·{" "}
                </>
              )}
              {localPost.location && (
                <>
                  <MapPin size={11} /> {localPost.location} ·{" "}
                </>
              )}
              <Link to={sharePath} className="post-time-link">
                {timeAgo(localPost.created_at)}
              </Link>
              {localPost.updated_at && <span> · Editado</span>}
            </small>
          </div>
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label={
            isOwner ? "Opciones de publicación" : "Reportar publicación"
          }
          aria-expanded={menuOpen}
          onClick={() => {
            setMenuOpen(!menuOpen);
            if (menuOpen) {
              setEditing(false);
              setConfirmDelete(false);
            }
          }}
        >
          <Ellipsis />
        </button>
      </header>

      <div className="post-image-wrap" onDoubleClick={handleDoubleTapLike}>
        <img
          className="post-image"
          src={currentImage}
          alt={localPost.caption.slice(0, 160) || "Recuerdo de Shirogane Academy"}
          loading="lazy"
        />
        {images.length > 1 && (
          <>
            <span className="carousel-badge">
              {safeSlide + 1} / {images.length}
            </span>
            {safeSlide > 0 && (
              <button
                type="button"
                className="carousel-nav prev"
                aria-label="Foto anterior"
                onClick={(e) => {
                  e.stopPropagation();
                  setSlideIdx((i) => Math.max(0, i - 1));
                }}
              >
                <ChevronLeft size={18} />
              </button>
            )}
            {safeSlide < images.length - 1 && (
              <button
                type="button"
                className="carousel-nav next"
                aria-label="Foto siguiente"
                onClick={(e) => {
                  e.stopPropagation();
                  setSlideIdx((i) => Math.min(images.length - 1, i + 1));
                }}
              >
                <ChevronRight size={18} />
              </button>
            )}
          </>
        )}
        {burstHeart && (
          <span className="double-tap-heart" aria-hidden="true">
            <Heart size={64} fill="currentColor" />
          </span>
        )}
        <button
          type="button"
          className="image-zoom-btn"
          aria-label="Ampliar fotografía"
          title="Ampliar fotografía"
          onClick={(e) => {
            e.stopPropagation();
            setZoomOpen(true);
          }}
        >
          <Maximize2 size={15} />
        </button>
      </div>

      {images.length > 1 && (
        <div className="carousel-dots" role="tablist" aria-label="Fotos del álbum">
          {images.map((url, idx) => (
            <button
              key={url + idx}
              type="button"
              role="tab"
              aria-selected={idx === safeSlide}
              aria-label={`Ver foto ${idx + 1} de ${images.length}`}
              className={"carousel-dot " + (idx === safeSlide ? "active" : "")}
              onClick={() => setSlideIdx(idx)}
            />
          ))}
        </div>
      )}

      <div className="post-body">
        <div className="post-actions">
          <button
            type="button"
            className={
              "icon-button " +
              (stats.liked ? "liked " : "") +
              (popLike ? "like-pop" : "")
            }
            disabled={busy || statsLoading}
            onClick={() => void like(false)}
            aria-label={stats.liked ? "Quitar me gusta" : "Me gusta"}
            aria-pressed={stats.liked}
          >
            <Heart fill={stats.liked ? "currentColor" : "none"} />
          </button>
          <button
            type="button"
            className="icon-button action-with-count"
            onClick={() => setShowComments(!showComments)}
            aria-label="Ver comentarios"
            aria-expanded={showComments}
          >
            <MessageCircle />
            {stats.comments > 0 && (
              <span className="action-count">{stats.comments}</span>
            )}
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label="Copiar enlace directo de la publicación"
            onClick={() => {
              const url = window.location.origin + sharePath;
              void navigator.clipboard?.writeText(url);
              showToast("Enlace directo copiado al portapapeles.");
            }}
          >
            <Share2 />
          </button>
          <button
            type="button"
            className={"icon-button " + (stats.saved ? "saved" : "")}
            disabled={busy || statsLoading}
            onClick={() => void toggleBookmark()}
            aria-label={
              stats.saved ? "Quitar de guardados" : "Guardar recuerdo"
            }
            aria-pressed={stats.saved}
          >
            <Bookmark fill={stats.saved ? "currentColor" : "none"} />
          </button>
          <span className="category">{categoryLabels[localPost.category]}</span>
        </div>

        <strong className="like-count">
          {statsLoading
            ? "Cargando me gusta…"
            : stats.count === 1
              ? "1 me gusta"
              : `${stats.count} me gusta`}
        </strong>

        <p className="caption">
          <RichText text={localPost.caption} />
        </p>

        <button
          type="button"
          className="text-button"
          onClick={() => setShowComments(!showComments)}
        >
          {showComments
            ? "Ocultar comentarios"
            : stats.comments > 0
              ? `Ver conversación (${stats.comments})`
              : "Ver conversación"}
        </button>

        {sent && (
          <p className="success" role="status">
            Reporte enviado al staff.
          </p>
        )}
        <ErrorBox error={error} />

        {menuOpen && isOwner && (
          <div className="post-owner-menu">
            {!editing && !confirmDelete && (
              <div className="action-row">
                <button
                  type="button"
                  className="secondary"
                  disabled={busy}
                  onClick={() => void togglePin()}
                >
                  <Pin size={15} />{" "}
                  {localPost.pinned_at ? "Desfijar" : "Fijar en perfil"}
                </button>
                <button
                  type="button"
                  className="secondary"
                  disabled={busy}
                  onClick={() => setEditing(true)}
                >
                  <Pencil size={15} /> Editar
                </button>
                <button
                  type="button"
                  className="danger"
                  disabled={busy}
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 size={15} /> Eliminar
                </button>
              </div>
            )}
            {editing && (
              <form className="post-edit-form" onSubmit={saveEdit}>
                <label>
                  Descripción
                  <AutocompleteField
                    as="textarea"
                    value={editCaption}
                    onChange={setEditCaption}
                    maxLength={2200}
                    rows={3}
                    disabled={busy}
                  />
                </label>
                <label>
                  Ubicación
                  <input
                    value={editLocation}
                    onChange={(e) => setEditLocation(e.target.value)}
                    maxLength={80}
                    placeholder="Azotea, biblioteca, patio…"
                  />
                </label>
                <div className="action-row">
                  <button disabled={busy}>
                    {busy ? "Guardando…" : "Guardar cambios"}
                  </button>
                  <button
                    type="button"
                    className="secondary"
                    disabled={busy}
                    onClick={() => {
                      setEditing(false);
                      setEditCaption(localPost.caption);
                      setEditLocation(localPost.location);
                    }}
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            )}
            {confirmDelete && (
              <div className="action-row">
                <span>¿Eliminar esta publicación permanentemente?</span>
                <button
                  type="button"
                  className="danger"
                  disabled={busy}
                  onClick={() => void deleteOwn()}
                >
                  {busy ? "Eliminando…" : "Sí, eliminar"}
                </button>
                <button
                  type="button"
                  className="secondary"
                  disabled={busy}
                  onClick={() => setConfirmDelete(false)}
                >
                  Cancelar
                </button>
              </div>
            )}
          </div>
        )}

        {menuOpen && !isOwner && (
          <form className="report-form" onSubmit={sendReport}>
            <label>
              Motivo del reporte
              <textarea
                name="reason"
                required
                minLength={5}
                maxLength={1000}
              />
            </label>
            <button disabled={busy}>
              <Flag size={15} /> Enviar al staff
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => setMenuOpen(false)}
            >
              Cancelar
            </button>
          </form>
        )}

        {showComments && (
          <Comments
            postId={post.id}
            me={me}
            onCountDelta={(delta) =>
              setStats((prev) => ({
                ...prev,
                comments: Math.max(0, prev.comments + delta),
              }))
            }
          />
        )}
      </div>

      {zoomOpen && (
        <ImageLightbox
          src={currentImage}
          alt={localPost.caption.slice(0, 160) || "Recuerdo de Shirogane Academy"}
          onClose={() => setZoomOpen(false)}
        />
      )}
      <Toast message={toast} />
    </article>
  );
}

const PostCard = memo(PostCardImpl);
export default PostCard;

type CommentRow = {
  id: string;
  post_id: string;
  profile_id: string;
  parent_id: string | null;
  content: string;
  created_at: string;
  profiles: Profile;
};

function Comments({
  postId,
  me,
  onCountDelta,
}: {
  postId: string;
  me: Profile;
  onCountDelta: (delta: number) => void;
}) {
  const comments = useLoad(async () => {
    const rows = (await result(
      db()
        .from("post_comments")
        .select("*,profiles!post_comments_profile_id_fkey(*)")
        .eq("post_id", postId)
        .order("created_at", { ascending: true })
        .limit(120),
    )) as unknown as CommentRow[];
    const ids = rows.map((r) => r.id);
    const likes = ids.length
      ? await result(
          db()
            .from("comment_likes")
            .select("comment_id,profile_id")
            .in("comment_id", ids),
        )
      : [];
    const likeCounts = new Map<string, number>();
    const likedSet = new Set<string>();
    for (const l of likes) {
      likeCounts.set(l.comment_id, (likeCounts.get(l.comment_id) || 0) + 1);
      if (l.profile_id === me.id) likedSet.add(l.comment_id);
    }
    return { rows, likeCounts, likedSet };
  }, [postId, me.id]);

  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<{
    id: string;
    username: string;
  } | null>(null);
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setBusy(true);
    setError(undefined);
    try {
      await result(
        db()
          .from("post_comments")
          .insert({
            post_id: postId,
            profile_id: me.id,
            parent_id: replyTo?.id || null,
            content: text,
          }),
      );
      setDraft("");
      setReplyTo(null);
      onCountDelta(1);
      comments.reload();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setBusy(true);
    setError(undefined);
    try {
      await result(db().from("post_comments").delete().eq("id", id));
      onCountDelta(-1);
      comments.reload();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  async function toggleCommentLike(commentId: string, currentlyLiked: boolean) {
    const snapshot = comments.data;
    if (snapshot) {
      const nextCounts = new Map(snapshot.likeCounts);
      const nextLiked = new Set(snapshot.likedSet);
      const prevCount = nextCounts.get(commentId) || 0;
      if (currentlyLiked) {
        nextLiked.delete(commentId);
        nextCounts.set(commentId, Math.max(0, prevCount - 1));
      } else {
        nextLiked.add(commentId);
        nextCounts.set(commentId, prevCount + 1);
      }
      comments.setData({
        ...snapshot,
        likeCounts: nextCounts,
        likedSet: nextLiked,
      });
    }
    setError(undefined);
    try {
      if (currentlyLiked) {
        await result(
          db()
            .from("comment_likes")
            .delete()
            .eq("comment_id", commentId)
            .eq("profile_id", me.id),
        );
      } else {
        await result(
          db()
            .from("comment_likes")
            .insert({ comment_id: commentId, profile_id: me.id }),
        );
      }
    } catch (e) {
      if (snapshot) comments.setData(snapshot);
      setError(e);
    }
  }

  const allRows = comments.data?.rows || [];
  const rootComments = allRows.filter((c) => !c.parent_id);
  const repliesByParent = new Map<string, CommentRow[]>();
  for (const c of allRows) {
    if (c.parent_id) {
      const arr = repliesByParent.get(c.parent_id) || [];
      arr.push(c);
      repliesByParent.set(c.parent_id, arr);
    }
  }

  function renderComment(c: CommentRow, isReply = false) {
    const liked = comments.data?.likedSet.has(c.id) || false;
    const likeCount = comments.data?.likeCounts.get(c.id) || 0;
    const replyTargetId = isReply && c.parent_id ? c.parent_id : c.id;
    return (
      <div key={c.id} className="comment">
        <div className="comment-row">
          <div>
            <Link to={"/u/" + c.profiles.username}>
              <strong>{c.profiles.full_name}</strong>
            </Link>
            <p>
              <RichText text={c.content} />
            </p>
            <div className="comment-actions-row">
              <small>{timeAgo(c.created_at)}</small>
              <button
                type="button"
                className={"comment-like-btn " + (liked ? "liked" : "")}
                aria-pressed={liked}
                aria-label={liked ? "Quitar me gusta" : "Me gusta"}
                onClick={() => void toggleCommentLike(c.id, liked)}
              >
                <Heart size={13} fill={liked ? "currentColor" : "none"} />
                {likeCount > 0 && <span>{likeCount}</span>}
              </button>
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setReplyTo({
                    id: replyTargetId,
                    username: c.profiles.username,
                  });
                  if (!draft.startsWith("@" + c.profiles.username)) {
                    setDraft("@" + c.profiles.username + " ");
                  }
                }}
              >
                <CornerDownRight size={12} /> Responder
              </button>
            </div>
          </div>
          {(c.profile_id === me.id || me.role === "staff") && (
            <button
              type="button"
              className="icon-button comment-delete"
              disabled={busy}
              aria-label="Eliminar comentario"
              title="Eliminar comentario"
              onClick={() => void remove(c.id)}
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
        {!isReply && !!repliesByParent.get(c.id)?.length && (
          <div className="comment-replies">
            {repliesByParent.get(c.id)!.map((rep) => renderComment(rep, true))}
          </div>
        )}
      </div>
    );
  }

  return (
    <section className="comments" aria-label="Comentarios">
      {rootComments.map((c) => renderComment(c, false))}
      {comments.loading && <small>Cargando comentarios…</small>}
      {allRows.length === 120 && (
        <small>Se muestran los primeros 120 comentarios.</small>
      )}
      {replyTo && (
        <div className="replying-banner">
          <span>
            Respondiendo a <strong>@{replyTo.username}</strong>
          </span>
          <button
            type="button"
            className="icon-button"
            aria-label="Cancelar respuesta"
            onClick={() => setReplyTo(null)}
          >
            <X size={14} />
          </button>
        </div>
      )}
      <form className="comment-form" onSubmit={send}>
        <AutocompleteField
          as="input"
          name="content"
          value={draft}
          onChange={setDraft}
          placeholder="Escribe desde tu personaje… (@usuario, #hashtag)"
          ariaLabel="Nuevo comentario"
          maxLength={1000}
          required
          disabled={busy}
        />
        <button disabled={busy}>{busy ? "Enviando…" : "Enviar"}</button>
      </form>
      <ErrorBox error={error || comments.error} />
    </section>
  );
}
