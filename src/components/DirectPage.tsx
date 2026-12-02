import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, MessageSquare, Search, Send } from "lucide-react";
import { db, result } from "../lib/supabase";
import {
  timeAgo,
  type Conversation,
  type DirectMessage,
  type Profile,
} from "../lib/domain";
import { Avatar, Empty, ErrorBox, Loading, Name, useLoad } from "./ui";

export default function DirectPage({ me }: { me: Profile }) {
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
          <p>Conversaciones 1 a 1 en tiempo real entre personajes de la academia.</p>
        </div>
      </div>
      <ErrorBox error={error || conversations.error} />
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
                return (
                  <Link
                    key={c.id}
                    to={"/direct/" + c.id}
                    className={"direct-item " + (isSelected ? "active" : "")}
                  >
                    <Avatar profile={other} size={40} />
                    <span>
                      <strong>{other.full_name}</strong>
                      <small>
                        @{other.username} · {timeAgo(c.last_message_at)}
                      </small>
                    </span>
                  </Link>
                );
              })}
            </div>
          ) : (
            <Empty>
              Aún no tienes mensajes. Busca a un compañero arriba para iniciar una conversación IC.
            </Empty>
          )}
        </aside>

        <section className="direct-thread" aria-label="Conversación activa">
          {active ? (
            <MessageThread
              conversation={active}
              me={me}
              onActivity={() => conversations.reload()}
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const endRef = useRef<HTMLDivElement>(null);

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
    const channel = db()
      .channel("dm-" + conversation.id)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "direct_messages",
          filter: "conversation_id=eq." + conversation.id,
        },
        () => {
          messages.reload();
          onActivity();
        },
      )
      .subscribe((status) => setLive(status === "SUBSCRIBED"));
    return () => {
      void db().removeChannel(channel);
    };
  }, [conversation.id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.data?.length]);

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const text = String(new FormData(form).get("content") || "").trim();
    if (!text) return;
    setBusy(true);
    setError(undefined);
    try {
      await result(
        db().from("direct_messages").insert({
          conversation_id: conversation.id,
          sender_id: me.id,
          content: text,
        }),
      );
      form.reset();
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
          messages.data.map((m) => (
            <div
              key={m.id}
              className={"dm-bubble " + (m.sender_id === me.id ? "mine" : "")}
            >
              <p>{m.content}</p>
              <small>{timeAgo(m.created_at)}</small>
            </div>
          ))
        ) : (
          <Empty>Rompe el hielo con un mensaje IC.</Empty>
        )}
        <div ref={endRef} />
      </div>
      <ErrorBox error={error || messages.error} />
      <form className="direct-form" onSubmit={send}>
        <input
          name="content"
          placeholder="Escribe un mensaje desde tu personaje…"
          aria-label="Mensaje privado"
          maxLength={1000}
          required
          disabled={busy}
        />
        <button disabled={busy} aria-label="Enviar mensaje">
          <Send size={16} /> Enviar
        </button>
      </form>
    </>
  );
}
