import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ImagePlus,
  MessageSquare,
  Search,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { db, result, uploadImage } from "../lib/supabase";
import {
  isConversationUnread,
  timeAgo,
  validateImage,
  type Conversation,
  type DirectMessage,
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
import ShiroNotesBar from "./ShiroNotesBar";

export default function DirectPage({
  me,
  onRead,
}: {
  me: Profile;
  onRead?: () => void;
}) {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();

  const conversations = useLoad(async () => {
    const rows = (await result(
      db()
        .from("conversations")
        .select(
          "*,a:profiles!conversations_participant_a_fkey(*),b:profiles!conversations_participant_b_fkey(*)",
        )
        .order("last_message_at", { ascending: false })
        .limit(50),
    )) as unknown as Conversation[];
    return rows;
  }, [me.id]);

  const people = useLoad(async () => {
    const safe = search.trim().replace(/[^\p{L}\p{N}_ ]/gu, "");
    if (!safe) return [];
    return (await result(
      db()
        .from("profiles")
        .select("*")
        .neq("id", me.id)
        .or("username.ilike.%" + safe + "%,full_name.ilike.%" + safe + "%")
        .limit(10),
    )) as Profile[];
  }, [search, me.id]);

  async function startChat(otherId: string) {
    setBusy(true);
    setError(undefined);
    try {
      const cid = (await result(
        db().rpc("open_conversation", { p_other: otherId }),
      )) as string;
      setSearch("");
      conversations.reload();
      navigate("/direct/" + cid);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  const list = conversations.data || [];
  const active =
    list.find((c) => c.id === conversationId) ||
    (!conversationId ? list[0] : undefined);

  return (
    <main className="direct-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">SHIROGRAM DIRECT · MENSAJERÍA IC</span>
          <h1>Mensajes privados</h1>
          <p>
            Conversaciones 1 a 1 en tiempo real con texto y fotografías seguras.
          </p>
        </div>
      </div>
      <ErrorBox error={error || conversations.error} />
      <ShiroNotesBar me={me} onSelectPerson={(pid) => void startChat(pid)} />
      <div className={"direct-layout" + (conversationId ? " has-active" : "")}>
        <aside className="direct-sidebar" aria-label="Conversaciones">
          <label className="search">
            <Search size={18} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Nuevo mensaje a @personaje…"
              aria-label="Buscar personaje para chatear"
              maxLength={60}
            />
          </label>
          {search && (
            <div className="direct-search-results">
              {people.loading ? (
                <Loading />
              ) : people.data?.length ? (
                people.data.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="direct-item"
                    disabled={busy}
                    onClick={() => startChat(p.id)}
                  >
                    <Avatar profile={p} size={36} />
                    <span>
                      <strong>{p.full_name}</strong>
                      <small>@{p.username}</small>
                    </span>
                  </button>
                ))
              ) : (
                <small className="hint">Sin resultados.</small>
              )}
            </div>
          )}
          {conversations.loading ? (
            <Loading />
          ) : list.length ? (
            <div className="direct-list">
              {list.map((c) => {
                const other = c.participant_a === me.id ? c.b : c.a;
                if (!other) return null;
                const isSelected = active?.id === c.id;
                const unread = !isSelected && isConversationUnread(c, me.id);
                const previewText = c.last_message_preview
                  ? (c.last_sender_id === me.id ? "Tú: " : "") +
                    c.last_message_preview
                  : "@" + other.username;
                return (
                  <Link
                    key={c.id}
                    to={"/direct/" + c.id}
                    className={
                      "direct-item " +
                      (isSelected ? "active " : "") +
                      (unread ? "unread" : "")
                    }
                  >
                    <Avatar profile={other} size={40} />
                    <span>
                      <strong>{other.full_name}</strong>
                      <small className="direct-preview">
                        {previewText} · {timeAgo(c.last_message_at)}
                      </small>
                    </span>
                    {unread && (
                      <span
                        className="direct-unread-dot"
                        aria-label="Mensajes sin leer"
                      />
                    )}
                  </Link>
                );
              })}
            </div>
          ) : (
            <Empty>
              Aún no tienes mensajes. Busca a un compañero arriba para iniciar
              una conversación IC.
            </Empty>
          )}
        </aside>

        <section className="direct-thread" aria-label="Conversación activa">
          {active ? (
            <MessageThread
              conversation={active}
              me={me}
              onActivity={() => {
                conversations.reload();
                onRead?.();
              }}
            />
          ) : (
            <Empty>
              <MessageSquare size={28} />
              Selecciona una conversación o busca un personaje para escribirle.
            </Empty>
          )}
        </section>
      </div>
    </main>
  );
}

function MessageThread({
  conversation,
  me,
  onActivity,
}: {
  conversation: Conversation;
  me: Profile;
  onActivity: () => void;
}) {
  const other =
    conversation.participant_a === me.id ? conversation.b : conversation.a;
  const [live, setLive] = useState(false);
  const [otherTyping, setOtherTyping] = useState(false);
  const [draft, setDraft] = useState("");
  const [photo, setPhoto] = useState<File>();
  const [photoPreview, setPhotoPreview] = useState("");
  const [zoom, setZoom] = useState<{ src: string; alt: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const endRef = useRef<HTMLDivElement>(null);
  const channelRef = useRef<ReturnType<ReturnType<typeof db>["channel"]> | null>(
    null,
  );
  const lastTypingPing = useRef(0);
  const typingTimer = useRef<number | null>(null);

  const messages = useLoad(async () => {
    return (await result(
      db()
        .from("direct_messages")
        .select("*")
        .eq("conversation_id", conversation.id)
        .order("created_at", { ascending: true })
        .limit(200),
    )) as DirectMessage[];
  }, [conversation.id]);

  useEffect(() => {
    if (!photo) {
      setPhotoPreview("");
      return;
    }
    const url = URL.createObjectURL(photo);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  useEffect(() => {
    void db()
      .rpc("mark_conversation_read", { p_conversation: conversation.id })
      .then(() => onActivity());
  }, [conversation.id]);

  useEffect(() => {
    setOtherTyping(false);
    const channel = db()
      .channel("dm-" + conversation.id)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "direct_messages",
          filter: "conversation_id=eq." + conversation.id,
        },
        () => {
          messages.reload();
          void db()
            .rpc("mark_conversation_read", { p_conversation: conversation.id })
            .then(() => onActivity());
        },
      )
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        if (payload?.profileId && payload.profileId !== me.id) {
          setOtherTyping(true);
          if (typingTimer.current) window.clearTimeout(typingTimer.current);
          typingTimer.current = window.setTimeout(
            () => setOtherTyping(false),
            2600,
          );
        }
      })
      .subscribe((status) => setLive(status === "SUBSCRIBED"));
    channelRef.current = channel;
    return () => {
      channelRef.current = null;
      if (typingTimer.current) window.clearTimeout(typingTimer.current);
      void db().removeChannel(channel);
    };
  }, [conversation.id, me.id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.data?.length, otherTyping]);

  function notifyTyping() {
    const now = Date.now();
    if (now - lastTypingPing.current < 1500) return;
    lastTypingPing.current = now;
    void channelRef.current?.send({
      type: "broadcast",
      event: "typing",
      payload: { profileId: me.id },
    });
  }

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const text = draft.trim();
    if (!text && !photo) return;
    setBusy(true);
    setError(undefined);
    try {
      let mediaId: string | null = null;
      if (photo) {
        mediaId = await uploadImage(photo);
      }
      await result(
        db().rpc("send_direct_message", {
          p_conversation: conversation.id,
          p_content: text,
          p_media: mediaId ?? undefined,
        }),
      );
      setDraft("");
      setPhoto(undefined);
      messages.reload();
      onActivity();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  async function removeMessage(messageId: string) {
    setBusy(true);
    setError(undefined);
    try {
      await result(
        db().rpc("delete_own_direct_message", { p_message: messageId }),
      );
      messages.reload();
      onActivity();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <header className="direct-thread-header">
        <Link
          to="/direct"
          className="icon-button direct-back"
          aria-label="Volver a conversaciones"
        >
          <ArrowLeft size={20} />
        </Link>
        {other && (
          <Link to={"/u/" + other.username} className="person">
            <Avatar profile={other} size={38} />
            <span>
              <Name profile={other} />
              <small>@{other.username}</small>
            </span>
          </Link>
        )}
        {live && (
          <span className="pill blue" role="status">
            <span className="live-dot" aria-hidden="true" /> En vivo
          </span>
        )}
      </header>

      <div className="direct-messages">
        {messages.loading ? (
          <Loading />
        ) : messages.data?.length ? (
          messages.data.map((m) => {
            const mine = m.sender_id === me.id;
            return (
              <div
                key={m.id}
                className={"dm-bubble " + (mine ? "mine" : "")}
              >
                {m.image_url && (
                  <img
                    className="dm-photo zoomable-img"
                    src={m.image_url}
                    alt={m.content || "Fotografía compartida por Direct"}
                    loading="lazy"
                    onClick={() =>
                      setZoom({
                        src: m.image_url!,
                        alt: m.content || "Fotografía compartida por Direct",
                      })
                    }
                  />
                )}
                {m.content && <p>{m.content}</p>}
                <div className="dm-meta">
                  <small>{timeAgo(m.created_at)}</small>
                  {mine && (
                    <button
                      type="button"
                      className="dm-delete-btn"
                      aria-label="Eliminar mensaje"
                      title="Eliminar mensaje"
                      disabled={busy}
                      onClick={() => void removeMessage(m.id)}
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        ) : (
          <Empty>Rompe el hielo con un mensaje IC.</Empty>
        )}
        {otherTyping && (
          <div className="typing-indicator" role="status">
            @{other?.username || "personaje"} está escribiendo…
          </div>
        )}
        <div ref={endRef} />
      </div>

      <ErrorBox error={error || messages.error} />

      {photoPreview && (
        <div className="dm-photo-preview">
          <img src={photoPreview} alt="Vista previa de imagen adjunta" />
          <span>Imagen lista para enviar</span>
          <button
            type="button"
            className="icon-button"
            aria-label="Quitar imagen adjunta"
            onClick={() => setPhoto(undefined)}
          >
            <X size={16} />
          </button>
        </div>
      )}

      <form className="direct-form" onSubmit={send}>
        <label
          className="icon-button dm-attach-btn"
          aria-label="Adjuntar fotografía"
          title="Adjuntar fotografía"
        >
          <ImagePlus size={20} />
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            disabled={busy}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              const issue = validateImage(f);
              if (issue) {
                setError(issue);
                return;
              }
              setError(undefined);
              setPhoto(f);
            }}
          />
        </label>
        <input
          name="content"
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            if (e.target.value.trim()) notifyTyping();
          }}
          placeholder="Escribe un mensaje desde tu personaje…"
          aria-label="Mensaje privado"
          maxLength={1000}
          disabled={busy}
        />
        <button
          disabled={busy || (!draft.trim() && !photo)}
          aria-label="Enviar mensaje"
        >
          <Send size={16} /> {busy ? "Enviando…" : "Enviar"}
        </button>
      </form>

      {zoom && (
        <ImageLightbox
          src={zoom.src}
          alt={zoom.alt}
          onClose={() => setZoom(null)}
        />
      )}
    </>
  );
}
