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
} from "lucide-react";
import { db, result, uploadImage } from "../lib/supabase";
import {
  storyTimeLeft,
  timeAgo,
  validateImage,
  type Profile,
  type Story,
} from "../lib/domain";
import { Avatar, ErrorBox, Name, useLoad } from "./ui";

const bgOptions: Array<{ id: Story["bg_style"]; label: string }> = [
  { id: "sky", label: "Celeste" },
  { id: "lavender", label: "Lavanda" },
  { id: "academy", label: "Azul Academia" },
  { id: "midnight", label: "Noche" },
];

export default function StoriesBar({ me }: { me: Profile }) {
  const [composerOpen, setComposerOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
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
  // Group stories by author for the top carousel, keeping newest first
  const grouped: Array<{ profile: Profile; firstIndex: number; count: number }> =
    [];
  const seen = new Map<string, number>();
  list.forEach((s, idx) => {
    if (!s.profiles) return;
    const pos = seen.get(s.profile_id);
    if (pos === undefined) {
      seen.set(s.profile_id, grouped.length);
      grouped.push({ profile: s.profiles, firstIndex: idx, count: 1 });
    } else {
      grouped[pos].count++;
    }
  });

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
            aria-label={"Ver historias de " + g.profile.full_name}
          >
            <span className="story-ring">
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
          created={() => {
            setComposerOpen(false);
            stories.reload();
          }}
        />
      )}
      {viewerIndex !== null && list[viewerIndex] && (
        <StoryViewer
          stories={list}
          index={viewerIndex}
          me={me}
          onIndex={setViewerIndex}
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

function StoryComposer({
  close,
  created,
}: {
  close: () => void;
  created: () => void;
}) {
  const [kind, setKind] = useState<Story["kind"]>("photo");
  const [bg, setBg] = useState<Story["bg_style"]>("sky");
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState("");
  const [options, setOptions] = useState(["", ""]);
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
          p_media: mediaId,
          p_caption: caption,
          p_bg: bg,
          p_question: kind === "poll" ? question : null,
          p_options: cleanOpts,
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
    <div className="story-modal-backdrop" role="dialog" aria-modal="true" aria-label="Crear historia 24h">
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
        <div className="explore-mode" role="tablist" aria-label="Tipo de historia">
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
  close,
  onDeleted,
}: {
  stories: Story[];
  index: number;
  me: Profile;
  onIndex: (i: number) => void;
  close: () => void;
  onDeleted: () => void;
}) {
  const story = stories[index];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();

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
    void db()
      .from("story_views")
      .upsert(
        { story_id: story.id, profile_id: me.id },
        { onConflict: "story_id,profile_id", ignoreDuplicates: true },
      );
  }, [story.id, me.id]);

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
    >
      <div className={"story-viewer bg-" + story.bg_style}>
        <header className="story-viewer-header">
          {story.profiles && (
            <Link to={"/u/" + story.profiles.username} className="person" onClick={close}>
              <Avatar profile={story.profiles} size={36} />
              <span>
                <Name profile={story.profiles} />
                <small>
                  {timeAgo(story.created_at)} · {storyTimeLeft(story.expires_at)}
                </small>
              </span>
            </Link>
          )}
          <div className="action-row">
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

        <div className="story-viewer-body">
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
            <div className="story-poll-box">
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
    </div>
  );
}
