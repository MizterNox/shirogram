import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Plus,
  X,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Eye,
  BarChart3,
  ImagePlus,
  Type,
  Pause,
  Play,
  Send,
  Star,
  Sparkles,
  Search,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { db, result, uploadImage } from "../lib/supabase";
import {
  highlightIcons,
  storyTimeLeft,
  timeAgo,
  validateImage,
  type HighlightIcon,
  type Profile,
  type Story,
} from "../lib/domain";
import { Avatar, Empty, ErrorBox, Loading, Name, Toast, useLoad } from "./ui";

const STORY_DURATION_MS = 6000;

const bgOptions: Array<{ id: Story["bg_style"]; label: string }> = [
  { id: "sky", label: "Celeste" },
  { id: "lavender", label: "Lavanda" },
  { id: "academy", label: "Azul Academia" },
  { id: "midnight", label: "Noche" },
];

export default function StoriesBar({ me }: { me: Profile }) {
  const [composerOpen, setComposerOpen] = useState(false);
  const [closeFriendsOpen, setCloseFriendsOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [seenIds, setSeenIds] = useState<Set<string>>(() => new Set());

  const stories = useLoad(async () => {
    const rows = (await result(
      db()
        .from("stories")
        .select("*,profiles!stories_profile_id_fkey(*)")
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false })
        .limit(60),
    )) as unknown as Story[];
    return rows;
  }, []);

  useEffect(() => {
    const ids = (stories.data || []).map((s) => s.id);
    if (!ids.length) return;
    let active = true;
    db()
      .from("story_views")
      .select("story_id")
      .eq("profile_id", me.id)
      .in("story_id", ids)
      .then(({ data }) => {
        if (!active || !data) return;
        setSeenIds((prev) => {
          const next = new Set(prev);
          for (const row of data) next.add(row.story_id);
          return next;
        });
      });
    return () => {
      active = false;
    };
  }, [stories.data, me.id]);

  useEffect(() => {
    const channel = db()
      .channel("stories-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "stories" },
        () => stories.reload(),
      )
      .subscribe();
    return () => {
      void db().removeChannel(channel);
    };
  }, []);

  const list = stories.data || [];
  const grouped: Array<{
    profile: Profile;
    firstIndex: number;
    count: number;
    hasUnseen: boolean;
    hasCloseFriends: boolean;
  }> = [];
  const seen = new Map<string, number>();
  list.forEach((s, idx) => {
    if (!s.profiles) return;
    const isUnseen = s.profile_id !== me.id && !seenIds.has(s.id);
    const isCf = s.audience === "close_friends";
    const pos = seen.get(s.profile_id);
    if (pos === undefined) {
      seen.set(s.profile_id, grouped.length);
      grouped.push({
        profile: s.profiles,
        firstIndex: idx,
        count: 1,
        hasUnseen: isUnseen,
        hasCloseFriends: isCf,
      });
    } else {
      grouped[pos].count++;
      if (isUnseen) grouped[pos].hasUnseen = true;
      if (isCf) grouped[pos].hasCloseFriends = true;
    }
  });

  function markSeenLocal(storyId: string) {
    setSeenIds((prev) => {
      if (prev.has(storyId)) return prev;
      const next = new Set(prev);
      next.add(storyId);
      return next;
    });
  }

  return (
    <section className="stories-bar" aria-label="Shirogram Stories (24 horas)">
      <div className="stories-strip">
        <button
          type="button"
          className="story-pill add"
          onClick={() => setComposerOpen(true)}
        >
          <span className="story-ring add">
            <Avatar profile={me} size={54} />
            <span className="story-plus" aria-hidden="true">
              <Plus size={14} />
            </span>
          </span>
          <span>Tu historia</span>
        </button>
        {grouped.map((g) => (
          <button
            type="button"
            key={g.profile.id}
            className="story-pill"
            onClick={() => setViewerIndex(g.firstIndex)}
            aria-label={
              "Ver historias de " +
              g.profile.full_name +
              (g.hasCloseFriends
                ? " (Amigos Cercanos)"
                : g.hasUnseen
                  ? " (sin ver)"
                  : " (vistas)")
            }
          >
            <span
              className={
                "story-ring " +
                (g.hasCloseFriends
                  ? "close-friends"
                  : g.hasUnseen
                    ? ""
                    : "seen")
              }
            >
              <Avatar profile={g.profile} size={54} />
            </span>
            <span>@{g.profile.username}</span>
          </button>
        ))}
        {!stories.loading && !grouped.length && (
          <p className="stories-empty">
            Historias de 24 h · Comparte una foto, frase o encuesta rápida.
          </p>
        )}
      </div>
      <ErrorBox error={stories.error} />
      {composerOpen && (
        <StoryComposer
          close={() => setComposerOpen(false)}
          openCloseFriends={() => setCloseFriendsOpen(true)}
          created={() => {
            setComposerOpen(false);
            stories.reload();
          }}
        />
      )}
      {closeFriendsOpen && (
        <CloseFriendsModal
          me={me}
          close={() => setCloseFriendsOpen(false)}
        />
      )}
      {viewerIndex !== null && list[viewerIndex] && (
        <StoryViewer
          stories={list}
          index={viewerIndex}
          me={me}
          onIndex={setViewerIndex}
          onViewed={markSeenLocal}
          close={() => setViewerIndex(null)}
          onDeleted={() => {
            setViewerIndex(null);
            stories.reload();
          }}
        />
      )}
    </section>
  );
}

function CloseFriendsModal({
  me,
  close,
}: {
  me: Profile;
  close: () => void;
}) {
  const [term, setTerm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  const friends = useLoad(async () => {
    const rows = (await result(
      db()
        .from("close_friends")
        .select("friend_id,profiles!close_friends_friend_id_fkey(*)")
        .eq("owner_id", me.id)
        .limit(100),
    )) as unknown as Array<{ friend_id: string; profiles: Profile | null }>;
    return rows
      .map((r) => r.profiles)
      .filter((p): p is Profile => Boolean(p));
  }, [me.id]);

  const searchResults = useLoad(async () => {
    const safe = term.trim().replace(/[^\p{L}\p{N}_ ]/gu, "");
    if (!safe) return [];
    return (await result(
      db()
        .from("profiles")
        .select("*")
        .neq("id", me.id)
        .or("username.ilike.%" + safe + "%,full_name.ilike.%" + safe + "%")
        .limit(12),
    )) as Profile[];
  }, [term, me.id]);

  const friendIds = new Set((friends.data || []).map((f) => f.id));

  async function toggleFriend(targetId: string) {
    setBusy(true);
    setError(undefined);
    try {
      if (friendIds.has(targetId)) {
        await result(
          db()
            .from("close_friends")
            .delete()
            .eq("owner_id", me.id)
            .eq("friend_id", targetId),
        );
      } else {
        await result(
          db()
            .from("close_friends")
            .insert({ owner_id: me.id, friend_id: targetId }),
        );
      }
      friends.reload();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="story-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Gestionar Amigos Cercanos"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="follow-modal">
        <div className="staff-person-row">
          <h2 className="inline-mark">
            <Star size={18} /> Amigos Cercanos
          </h2>
          <button
            type="button"
            className="icon-button"
            aria-label="Cerrar"
            onClick={close}
          >
            <X size={20} />
          </button>
        </div>
        <small className="hint">
          Solo tú ves esta lista. Las historias marcadas como «Amigos Cercanos»
          únicamente serán visibles para estos personajes.
        </small>
        <label className="search" style={{ marginBottom: 0 }}>
          <Search size={17} />
          <input
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Buscar @personaje para añadir…"
            maxLength={60}
          />
        </label>
        <ErrorBox error={error || friends.error || searchResults.error} />
        {term.trim() && (
          <div className="follow-modal-list">
            {searchResults.loading ? (
              <Loading />
            ) : searchResults.data?.length ? (
              searchResults.data.map((p) => {
                const added = friendIds.has(p.id);
                return (
                  <div key={p.id} className="staff-person-row">
                    <div className="person">
                      <Avatar profile={p} size={34} />
                      <span>
                        <strong>{p.full_name}</strong>
                        <small>@{p.username}</small>
                      </span>
                    </div>
                    <button
                      type="button"
                      className={added ? "secondary" : ""}
                      disabled={busy}
                      onClick={() => void toggleFriend(p.id)}
                    >
                      {added ? (
                        <>
                          <UserCheck size={14} /> Quitar
                        </>
                      ) : (
                        <>
                          <UserPlus size={14} /> Añadir
                        </>
                      )}
                    </button>
                  </div>
                );
              })
            ) : (
              <small className="hint">Sin resultados.</small>
            )}
          </div>
        )}
        <div className="follow-modal-list">
          <strong>Tu círculo ({friends.data?.length ?? 0})</strong>
          {friends.loading ? (
            <Loading />
          ) : friends.data?.length ? (
            friends.data.map((p) => (
              <div key={p.id} className="staff-person-row">
                <div className="person">
                  <Avatar profile={p} size={34} />
                  <span>
                    <strong>{p.full_name}</strong>
                    <small>@{p.username}</small>
                  </span>
                </div>
                <button
                  type="button"
                  className="secondary"
                  disabled={busy}
                  onClick={() => void toggleFriend(p.id)}
                >
                  Quitar
                </button>
              </div>
            ))
          ) : (
            <Empty>Aún no añadiste personajes a Amigos Cercanos.</Empty>
          )}
        </div>
      </div>
    </div>
  );
}

function StoryComposer({
  close,
  openCloseFriends,
  created,
}: {
  close: () => void;
  openCloseFriends: () => void;
  created: () => void;
}) {
  const [kind, setKind] = useState<Story["kind"]>("photo");
  const [bg, setBg] = useState<Story["bg_style"]>("sky");
  const [audience, setAudience] = useState<"all" | "close_friends">("all");
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const caption = String(form.get("caption") || "").trim();
    const question = String(form.get("question") || "").trim();
    setBusy(true);
    setError(undefined);
    try {
      let mediaId: string | null = null;
      if (kind === "photo") {
        if (!file) throw new Error("Selecciona una imagen para tu historia.");
        mediaId = await uploadImage(file);
      }
      const cleanOpts =
        kind === "poll"
          ? options.map((o) => o.trim()).filter(Boolean)
          : null;
      if (kind === "poll" && (!cleanOpts || cleanOpts.length < 2))
        throw new Error("Escribe al menos 2 opciones para la encuesta.");
      await result(
        db().rpc("create_story", {
          p_kind: kind,
          p_media: mediaId ?? undefined,
          p_caption: caption,
          p_bg: bg,
          p_question: kind === "poll" ? question : undefined,
          p_options: cleanOpts ?? undefined,
          p_audience: audience,
        }),
      );
      created();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="story-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Crear historia 24h"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="story-composer">
        <div className="staff-person-row">
          <h2>Nueva historia (24 h)</h2>
          <button
            type="button"
            className="icon-button"
            aria-label="Cerrar"
            onClick={close}
          >
            <X />
          </button>
        </div>
        <div
          className="explore-mode"
          role="tablist"
          aria-label="Tipo de historia"
        >
          <button
            type="button"
            className={kind === "photo" ? "" : "secondary"}
            onClick={() => setKind("photo")}
          >
            <ImagePlus size={15} /> Foto
          </button>
          <button
            type="button"
            className={kind === "text" ? "" : "secondary"}
            onClick={() => setKind("text")}
          >
            <Type size={15} /> Frase
          </button>
          <button
            type="button"
            className={kind === "poll" ? "" : "secondary"}
            onClick={() => setKind("poll")}
          >
            <BarChart3 size={15} /> Encuesta
          </button>
        </div>

        <div className="staff-person-row" style={{ marginTop: 12 }}>
          <div className="hashtag-chips" role="radiogroup" aria-label="Audiencia">
            <button
              type="button"
              className={"chip " + (audience === "all" ? "active" : "")}
              onClick={() => setAudience("all")}
            >
              Toda la academia
            </button>
            <button
              type="button"
              className={
                "chip " + (audience === "close_friends" ? "active" : "")
              }
              onClick={() => setAudience("close_friends")}
            >
              <Star size={12} /> Amigos Cercanos
            </button>
          </div>
          <button
            type="button"
            className="text-button"
            onClick={openCloseFriends}
          >
            Editar lista
          </button>
        </div>

        <form onSubmit={submit}>
          {kind === "photo" && (
            <label className="upload-zone story-upload">
              {preview ? (
                <img src={preview} alt="Vista previa de historia" />
              ) : (
                <>
                  <ImagePlus size={34} />
                  <strong>Elige una foto (se borra tras 24 h)</strong>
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
                    const err = validateImage(f);
                    if (err) {
                      setError(err);
                      return;
                    }
                    setError(undefined);
                    setFile(f);
                  }
                }}
              />
            </label>
          )}
          {kind !== "photo" && (
            <div className="hashtag-chips" role="radiogroup" aria-label="Fondo">
              {bgOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={"chip " + (bg === opt.id ? "active" : "")}
                  onClick={() => setBg(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
          {kind === "poll" && (
            <>
              <label>
                Pregunta de la encuesta
                <input
                  name="question"
                  required
                  minLength={3}
                  maxLength={140}
                  placeholder="¿A qué club vamos después de clases?"
                />
              </label>
              {options.map((val, i) => (
                <label key={i}>
                  Opción {i + 1}
                  <input
                    value={val}
                    maxLength={60}
                    required={i < 2}
                    placeholder={"Opción " + (i + 1)}
                    onChange={(e) => {
                      const next = [...options];
                      next[i] = e.target.value;
                      setOptions(next);
                    }}
                  />
                </label>
              ))}
              {options.length < 4 && (
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setOptions([...options, ""])}
                >
                  + Añadir opción
                </button>
              )}
            </>
          )}
          <label>
            {kind === "text" ? "Tu frase IC" : "Texto breve (opcional)"}
            <textarea
              name="caption"
              maxLength={300}
              required={kind === "text"}
              rows={3}
              placeholder="Comparte un instante de hoy en Shirogane…"
            />
          </label>
          <ErrorBox error={error} />
          <div className="action-row">
            <button disabled={busy}>
              {busy ? "Publicando…" : "Publicar historia"}
            </button>
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={close}
            >
              Cancelar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function StoryViewer({
  stories,
  index,
  me,
  onIndex,
  onViewed,
  close,
  onDeleted,
}: {
  stories: Story[];
  index: number;
  me: Profile;
  onIndex: (i: number) => void;
  onViewed: (storyId: string) => void;
  close: () => void;
  onDeleted: () => void;
}) {
  const story = stories[index];
  const [busy, setBusy] = useState(false);
  const [paused, setPaused] = useState(false);
  const [holding, setHolding] = useState(false);
  const [typingReply, setTypingReply] = useState(false);
  const [hlOpen, setHlOpen] = useState(false);
  const [hlTitle, setHlTitle] = useState("");
  const [hlIcon, setHlIcon] = useState<HighlightIcon>("sparkles");
  const [replyText, setReplyText] = useState("");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<unknown>();
  const [toast, setToast] = useState("");

  const isPaused = paused || holding || typingReply || hlOpen || busy;

  const poll = useLoad(async () => {
    if (story.kind !== "poll") return null;
    const rows = (await result(
      db()
        .from("story_poll_votes")
        .select("option_index,profile_id")
        .eq("story_id", story.id),
    )) as Array<{ option_index: number; profile_id: string }>;
    const counts = (story.poll_options || []).map(() => 0);
    let mine: number | null = null;
    for (const r of rows) {
      if (r.option_index >= 0 && r.option_index < counts.length)
        counts[r.option_index]++;
      if (r.profile_id === me.id) mine = r.option_index;
    }
    return { counts, total: rows.length, mine };
  }, [story.id, me.id]);

  const views = useLoad(async () => {
    if (story.profile_id !== me.id) return null;
    const { count } = await db()
      .from("story_views")
      .select("*", { count: "exact", head: true })
      .eq("story_id", story.id);
    return count || 0;
  }, [story.id, me.id]);

  useEffect(() => {
    setProgress(0);
    setReplyText("");
    setHlOpen(false);
    onViewed(story.id);
    void db()
      .from("story_views")
      .upsert(
        { story_id: story.id, profile_id: me.id },
        { onConflict: "story_id,profile_id", ignoreDuplicates: true },
      );
  }, [story.id, me.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT";
      if (e.key === "Escape") {
        close();
      } else if (!inField && e.key === "ArrowLeft" && index > 0) {
        onIndex(index - 1);
      } else if (!inField && e.key === "ArrowRight") {
        if (index < stories.length - 1) onIndex(index + 1);
        else close();
      } else if (!inField && e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, stories.length, onIndex, close]);

  useEffect(() => {
    if (isPaused) return;
    const stepMs = 60;
    const timer = window.setInterval(() => {
      setProgress((prev) => {
        const next = prev + (stepMs / STORY_DURATION_MS) * 100;
        if (next >= 100) {
          if (index < stories.length - 1) {
            onIndex(index + 1);
          } else {
            close();
          }
          return 100;
        }
        return next;
      });
    }, stepMs);
    return () => window.clearInterval(timer);
  }, [isPaused, index, stories.length, onIndex, close]);

  async function vote(optionIndex: number) {
    setBusy(true);
    setError(undefined);
    try {
      await result(
        db().rpc("vote_story_poll", {
          p_story: story.id,
          p_option: optionIndex,
        }),
      );
      poll.reload();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  async function saveHighlight(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const title = hlTitle.trim();
    if (!title) return;
    setBusy(true);
    setError(undefined);
    try {
      await result(
        db().rpc("save_story_to_highlight", {
          p_story: story.id,
          p_title: title,
          p_icon: hlIcon,
        }),
      );
      setHlOpen(false);
      setHlTitle("");
      setToast(`Guardada en destacada "${title}" de tu perfil.`);
      setTimeout(() => setToast(""), 2600);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  async function sendReply(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const text = replyText.trim();
    if (!text) return;
    setBusy(true);
    setError(undefined);
    try {
      const cid = (await result(
        db().rpc("open_conversation", { p_other: story.profile_id }),
      )) as string;
      const snippet = story.poll_question || story.caption;
      const prefix = snippet
        ? `[Historia: "${snippet.slice(0, 48)}"] `
        : "[Respuesta a tu historia] ";
      await result(
        db().rpc("send_direct_message", {
          p_conversation: cid,
          p_content: (prefix + text).slice(0, 1000),
          p_media: undefined,
        }),
      );
      setReplyText("");
      setTypingReply(false);
      setToast("Respuesta enviada por Direct.");
      setTimeout(() => setToast(""), 2400);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setError(undefined);
    try {
      await result(db().rpc("delete_story", { p_story: story.id }));
      onDeleted();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="story-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Visor de historia"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className={"story-viewer bg-" + story.bg_style}>
        <div className="story-progress-track" aria-hidden="true">
          {stories.map((s, i) => (
            <span key={s.id} className="story-progress-seg">
              <span
                className="story-progress-fill"
                style={{
                  width:
                    i < index ? "100%" : i === index ? `${progress}%` : "0%",
                }}
              />
            </span>
          ))}
        </div>

        <header className="story-viewer-header">
          {story.profiles && (
            <Link
              to={"/u/" + story.profiles.username}
              className="person"
              onClick={close}
            >
              <Avatar profile={story.profiles} size={36} />
              <span>
                <Name profile={story.profiles} />
                <small>
                  {timeAgo(story.created_at)} · {storyTimeLeft(story.expires_at)}
                  {story.audience === "close_friends" && " · Amigos Cercanos"}
                  {isPaused && " · Pausado"}
                </small>
              </span>
            </Link>
          )}
          <div className="action-row">
            <button
              type="button"
              className="icon-button story-ctrl"
              aria-label={paused ? "Reanudar historia" : "Pausar historia"}
              onClick={() => setPaused((p) => !p)}
            >
              {paused ? <Play size={17} /> : <Pause size={17} />}
            </button>
            {story.profile_id === me.id &&
              story.audience !== "close_friends" && (
                <button
                  type="button"
                  className="icon-button story-ctrl"
                  aria-label="Guardar en Destacadas"
                  title="Guardar en Destacadas del perfil"
                  onClick={() => setHlOpen((v) => !v)}
                >
                  <Sparkles size={17} />
                </button>
              )}
            {(story.profile_id === me.id || me.role === "staff") && (
              <button
                type="button"
                className="icon-button story-ctrl"
                aria-label="Eliminar historia"
                disabled={busy}
                onClick={remove}
              >
                <Trash2 size={18} />
              </button>
            )}
            <button
              type="button"
              className="icon-button story-ctrl"
              aria-label="Cerrar visor"
              onClick={close}
            >
              <X size={20} />
            </button>
          </div>
        </header>

        {hlOpen && (
          <form className="story-reply-form" onSubmit={saveHighlight}>
            <input
              value={hlTitle}
              onChange={(e) => setHlTitle(e.target.value)}
              placeholder="Nombre destacada (ej. Festival)"
              maxLength={24}
              required
              disabled={busy}
            />
            <select
              value={hlIcon}
              onChange={(e) => setHlIcon(e.target.value as HighlightIcon)}
              aria-label="Icono"
              style={{ width: "auto", padding: "7px 26px 7px 10px" }}
            >
              {highlightIcons.map((ic) => (
                <option key={ic} value={ic}>
                  {ic}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="icon-button story-ctrl"
              disabled={busy || !hlTitle.trim()}
              aria-label="Guardar destacada"
            >
              <Sparkles size={16} />
            </button>
          </form>
        )}

        <div
          className="story-viewer-body"
          onPointerDown={() => setHolding(true)}
          onPointerUp={() => setHolding(false)}
          onPointerLeave={() => setHolding(false)}
          onPointerCancel={() => setHolding(false)}
        >
          {story.audience === "close_friends" && (
            <span className="cf-badge">
              <Star size={12} fill="currentColor" /> Amigos Cercanos
            </span>
          )}
          {story.kind === "photo" && story.image_url && (
            <img
              className="story-photo"
              src={story.image_url}
              alt={story.caption || "Historia de Shirogane Academy"}
            />
          )}
          {story.kind === "text" && (
            <p className="story-quote">{story.caption}</p>
          )}
          {story.kind === "poll" && (
            <div
              className="story-poll-box"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <h3>{story.poll_question}</h3>
              {(story.poll_options || []).map((opt, i) => {
                const count = poll.data?.counts[i] || 0;
                const pct =
                  poll.data && poll.data.total > 0
                    ? Math.round((count / poll.data.total) * 100)
                    : 0;
                const picked = poll.data?.mine === i;
                return (
                  <button
                    key={i}
                    type="button"
                    disabled={busy}
                    className={"story-poll-opt " + (picked ? "picked" : "")}
                    onClick={() => vote(i)}
                  >
                    <span>{opt}</span>
                    {poll.data && poll.data.mine !== null && (
                      <strong>
                        {pct}% ({count})
                      </strong>
                    )}
                  </button>
                );
              })}
              {poll.data && (
                <small>{poll.data.total} votos en esta encuesta</small>
              )}
            </div>
          )}
          {story.kind !== "text" && story.caption && (
            <p className="story-caption">{story.caption}</p>
          )}
          <ErrorBox error={error || poll.error} />
        </div>

        {story.profile_id !== me.id && (
          <form className="story-reply-form" onSubmit={sendReply}>
            <input
              value={replyText}
              onFocus={() => setTypingReply(true)}
              onBlur={() => setTypingReply(false)}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder={
                "Responder a @" +
                (story.profiles?.username || "personaje") +
                " por Direct…"
              }
              aria-label="Responder historia por Direct"
              maxLength={400}
              disabled={busy}
            />
            <button
              type="submit"
              className="icon-button story-ctrl"
              disabled={busy || !replyText.trim()}
              aria-label="Enviar respuesta"
            >
              <Send size={17} />
            </button>
          </form>
        )}

        <footer className="story-viewer-footer">
          <button
            type="button"
            className="icon-button story-ctrl"
            aria-label="Historia anterior"
            disabled={index <= 0}
            onClick={() => onIndex(index - 1)}
          >
            <ChevronLeft />
          </button>
          <span className="story-meta">
            {index + 1} / {stories.length}
            {views.data !== null && views.data !== undefined && (
              <>
                {" "}
                · <Eye size={14} /> {views.data}
              </>
            )}
          </span>
          <button
            type="button"
            className="icon-button story-ctrl"
            aria-label="Siguiente historia"
            disabled={index >= stories.length - 1}
            onClick={() => onIndex(index + 1)}
          >
            <ChevronRight />
          </button>
        </footer>
      </div>
      <Toast message={toast} />
    </div>
  );
}
