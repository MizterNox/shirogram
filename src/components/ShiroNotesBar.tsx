import { useState } from "react";
import {
  Music,
  BookOpen,
  Sparkles,
  Moon,
  Wind,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { db, result } from "../lib/supabase";
import {
  noteMoodLabels,
  noteMoods,
  type NoteMood,
  type Profile,
  type ShiroNote,
} from "../lib/domain";
import { Avatar, ErrorBox, useLoad } from "./ui";

function MoodIcon({ mood }: { mood: NoteMood }) {
  if (mood === "music") return <Music size={12} />;
  if (mood === "study") return <BookOpen size={12} />;
  if (mood === "club") return <Sparkles size={12} />;
  if (mood === "night") return <Moon size={12} />;
  return <Wind size={12} />;
}

export default function ShiroNotesBar({
  me,
  onSelectPerson,
}: {
  me: Profile;
  onSelectPerson: (profileId: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [mood, setMood] = useState<NoteMood>("campus");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();

  const notes = useLoad(async () => {
    return (await result(
      db()
        .from("shiro_notes")
        .select("*,profiles!shiro_notes_profile_id_fkey(*)")
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false })
        .limit(40),
    )) as unknown as ShiroNote[];
  }, [me.id]);

  const list = notes.data || [];
  const myNote = list.find((n) => n.profile_id === me.id) || null;
  const others = list.filter((n) => n.profile_id !== me.id && n.profiles);

  function openComposer() {
    setText(myNote?.content || "");
    setMood(myNote?.mood || "campus");
    setError(undefined);
    setEditing(true);
  }

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    setBusy(true);
    setError(undefined);
    try {
      await result(
        db().rpc("set_shiro_note", { p_content: clean, p_mood: mood }),
      );
      setEditing(false);
      notes.reload();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  async function removeMyNote() {
    setBusy(true);
    setError(undefined);
    try {
      await result(db().from("shiro_notes").delete().eq("profile_id", me.id));
      setEditing(false);
      notes.reload();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="notes-bar" aria-label="ShiroNotes de 24 horas">
      <div className="notes-strip">
        <button
          type="button"
          className="note-item mine"
          onClick={openComposer}
          aria-label="Editar tu ShiroNote de 24 horas"
        >
          <span className="note-bubble">
            {myNote ? (
              <>
                <MoodIcon mood={myNote.mood} /> {myNote.content}
              </>
            ) : (
              <>
                <Plus size={12} /> Deja una nota…
              </>
            )}
          </span>
          <Avatar profile={me} size={50} />
          <small>Tu nota</small>
        </button>

        {others.map((note) => (
          <button
            key={note.profile_id}
            type="button"
            className="note-item"
            onClick={() => onSelectPerson(note.profile_id)}
            aria-label={`Escribir a ${note.profiles?.full_name}: ${note.content}`}
          >
            <span className="note-bubble">
              <MoodIcon mood={note.mood} /> {note.content}
            </span>
            <Avatar profile={note.profiles} size={50} />
            <small>@{note.profiles?.username}</small>
          </button>
        ))}
      </div>

      <ErrorBox error={error || notes.error} />

      {editing && (
        <form className="note-composer" onSubmit={save}>
          <div className="staff-person-row">
            <strong>Tu ShiroNote (dura 24 h)</strong>
            <button
              type="button"
              className="icon-button"
              aria-label="Cerrar nota"
              onClick={() => setEditing(false)}
            >
              <X size={16} />
            </button>
          </div>
          <div className="hashtag-chips" role="radiogroup" aria-label="Ambiente">
            {noteMoods.map((m) => (
              <button
                key={m}
                type="button"
                className={"chip " + (mood === m ? "active" : "")}
                onClick={() => setMood(m)}
              >
                <MoodIcon mood={m} /> {noteMoodLabels[m]}
              </button>
            ))}
          </div>
          <div className="comment-form">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="¿Qué está haciendo tu personaje ahora? (máx. 60)"
              maxLength={60}
              required
              disabled={busy}
            />
            <button disabled={busy || !text.trim()}>
              {busy ? "Guardando…" : "Publicar"}
            </button>
            {myNote && (
              <button
                type="button"
                className="danger"
                disabled={busy}
                aria-label="Borrar mi nota"
                onClick={() => void removeMyNote()}
              >
                <Trash2 size={15} />
              </button>
            )}
          </div>
        </form>
      )}
    </section>
  );
}
