import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Camera,
  ImagePlus,
  Search,
  Sparkles,
  Wind,
  ShieldCheck,
  X,
  Heart,
  MessageCircle,
  UserPlus,
} from "lucide-react";
import { db, result, uploadImage } from "./lib/supabase";
import {
  categories,
  categoryLabels,
  validateImage,
  timeAgo,
  type Post,
  type Profile,
} from "./lib/domain";
import {
  Avatar,
  Person,
  Name,
  Loading,
  Empty,
  ErrorBox,
  useLoad,
} from "./components/ui";
import PostCard from "./components/PostCard";
import IncidentsPanel from "./components/IncidentsPanel";
const postSelect = "*,profiles!posts_profile_id_fkey(*)";
export function Feed({
  me,
  category = "",
  profileId,
}: {
  me: Profile;
  category?: string;
  profileId?: string;
}) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(true);
  const [error, setError] = useState<unknown>();
  const lock = useRef(false);
  const generation = useRef(0);
  async function load(reset = false) {
    if (lock.current && !reset) return;
    lock.current = true;
    setLoading(true);
    setError(undefined);
    const gen = reset ? ++generation.current : generation.current;
    try {
      let q = db()
        .from("posts")
        .select(postSelect)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(12);
      if (category) q = q.eq("category", category);
      if (profileId) q = q.eq("profile_id", profileId);
      const last = posts.at(-1);
      if (!reset && last)
        q = q.or(
          "created_at.lt." +
            last.created_at +
            ",and(created_at.eq." +
            last.created_at +
            ",id.lt." +
            last.id +
            ")",
        );
      const rows = (await result(q)) as unknown as Post[];
      if (gen === generation.current) {
        setPosts((p) => (reset ? rows : [...p, ...rows]));
        setMore(rows.length === 12);
      }
    } catch (e) {
      if (gen === generation.current) setError(e);
    } finally {
      if (gen === generation.current) {
        setLoading(false);
        lock.current = false;
      }
    }
  }
  useEffect(() => {
    void load(true);
    return () => {
      generation.current++;
      lock.current = false;
    };
  }, [category, profileId]);
  return (
    <div className="feed-layout">
      <main>
        <div className="page-heading">
          <div>
            <span className="eyebrow">TU DÍA EN LA ACADEMIA</span>
            <h1>
              Entre clases y recuerdos<span>🎐</span>
            </h1>
            <p>Las historias que nos hacen Shirogane.</p>
          </div>
          <Link to="/publish" className="new-post">
            <ImagePlus size={18} /> Crear publicación
          </Link>
        </div>
        <div className="feed-tabs">
          <span className="active">Lo más reciente</span>
          <Link to="/explore">Descubre la academia</Link>
        </div>
        <ErrorBox error={error} />
        {posts.map((p) => (
          <PostCard key={p.id} post={p} me={me} />
        ))}
        {loading && <Loading />}
        {!loading && !posts.length && !error && (
          <Empty>
            Aún no hay recuerdos. Sé la primera persona en publicar.
          </Empty>
        )}
        {!loading && more && (
          <button className="load-more secondary" onClick={() => load()}>
            Ver más recuerdos
          </button>
        )}
        {!!error && (
          <button onClick={() => load(!posts.length)}>Reintentar</button>
        )}
      </main>
      <CampusAside me={me} />
    </div>
  );
}
function CampusAside({ me }: { me: Profile }) {
  const featured = useLoad(
    async () =>
      (await result(
        db().from("profiles").select("*").eq("is_featured", true).maybeSingle(),
      )) as Profile | null,
    [],
  );
  return (
    <aside className="campus-aside">
      <div className="aside-profile">
        <Person profile={me} />
        <Link className="text-button" to={"/u/" + me.username}>
          Mi perfil
        </Link>
      </div>
      <section className="featured">
        <span className="eyebrow">
          <Sparkles size={15} /> ESTUDIANTE DE LA SEMANA
        </span>
        {featured.data ? (
          <>
            <Avatar profile={featured.data} size={76} />
            <h2>{featured.data.full_name}</h2>
            <span className="pill">
              {featured.data.club || "Comunidad Shirogane"}
            </span>
            <p>
              {featured.data.bio ||
                "Cada pequeño gesto deja huella en la academia."}
            </p>
            <Link
              className="button secondary"
              to={"/u/" + featured.data.username}
            >
              Conocer su historia
            </Link>
          </>
        ) : (
          <>
            <div className="feature-wind">🎐</div>
            <h2>Una historia por destacar</h2>
            <p>Pronto conocerás al próximo estudiante de la semana.</p>
          </>
        )}
        <ErrorBox error={featured.error} />
      </section>
      <section className="academy-note">
        <Wind />
        <h3>Un espacio para tu personaje.</h3>
        <p>
          Comparte dentro del rol, cuida a tu comunidad y deja que los recuerdos
          hablen.
        </p>
        <span>SHIROGANE ACADEMY</span>
      </section>
      <footer className="aside-footer">
        Comunidad · <Link to="/rules">Normas IC/OOC</Link>
        <br />© {new Date().getFullYear()} SHIROGRAM
      </footer>
    </aside>
  );
}
export function Explore({ me }: { me: Profile }) {
  const [term, setTerm] = useState("");
  const [category, setCategory] = useState("");
  const people = useLoad(async () => {
    const safe = term.trim().replace(/[^\p{L}\p{N}_ ]/gu, "");
    if (!safe) return [];
    return (await result(
      db()
        .from("profiles")
        .select("*")
        .or("username.ilike.%" + safe + "%,full_name.ilike.%" + safe + "%")
        .limit(20),
    )) as Profile[];
  }, [term]);
  return (
    <>
      <section className="explore-tools">
        <h1>Encuentra tu rincón.</h1>
        <p>Personajes, clubes y momentos de la academia.</p>
        <label className="search">
          <Search size={20} />
          <input
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Buscar personajes"
            aria-label="Buscar personajes"
            maxLength={60}
          />
        </label>
        <label>
          Categoría
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="">Todos los momentos</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {categoryLabels[c]}
              </option>
            ))}
          </select>
        </label>
        {term && (
          <div className="people-results">
            {people.loading ? (
              <Loading />
            ) : people.data?.length ? (
              people.data.map((p) => <Person key={p.id} profile={p} />)
            ) : (
              <Empty>No encontramos personajes con ese nombre.</Empty>
            )}
            <ErrorBox error={people.error} />
          </div>
        )}
      </section>
      <Feed me={me} category={category} />
    </>
  );
}
export function Publish({ me }: { me: Profile }) {
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState("");
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!file) {
      setError("Selecciona una imagen.");
      return;
    }
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError(undefined);
    try {
      const id = await uploadImage(file);
      await result(
        db().rpc("create_post", {
          p_media: id,
          p_caption: form.get("caption"),
          p_location: form.get("location"),
          p_category: form.get("category"),
          p_anonymous: form.get("anonymous") === "on",
        }),
      );
      navigate("/");
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="editor-page">
      <span className="eyebrow">GUARDA ESTE MOMENTO</span>
      <h1>Una foto. Mil historias.</h1>
      <p>¿Qué está pasando hoy en tu mundo?</p>
      <form onSubmit={submit}>
        <label className="upload-zone">
          {preview ? (
            <img src={preview} alt="Vista previa de la imagen seleccionada" />
          ) : (
            <>
              <ImagePlus size={42} />
              <strong>Elige un recuerdo de la academia</strong>
              <span>JPEG, PNG o WebP · hasta 8 MB</span>
            </>
          )}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-label="Seleccionar foto"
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
        <label>
          Tu historia
          <textarea
            name="caption"
            maxLength={2200}
            placeholder="Cuéntalo desde tu personaje… #Shirogane"
            rows={4}
          />
        </label>
        <div className="form-row">
          <label>
            Ubicación
            <input
              name="location"
              maxLength={80}
              placeholder="Azotea, biblioteca, patio…"
            />
          </label>
          <label>
            Categoría
            <select name="category">
              {categories
                .filter((c) => c !== "Official Event" || me.role !== "student")
                .map((c) => (
                  <option key={c} value={c}>
                    {categoryLabels[c]}
                  </option>
                ))}
            </select>
          </label>
        </div>
        <label className="check">
          <input type="checkbox" name="anonymous" /> Publicar como Confesión
          Anónima 🎐
        </label>
        <p className="hint">
          La comunidad no verá tu identidad. El staff puede consultar la autoría
          para moderar.
        </p>
        <ErrorBox error={error} />
        <button disabled={busy || !file}>
          <Camera size={18} />
          {busy ? "Subiendo y verificando…" : "Compartir recuerdo"}
        </button>
      </form>
    </main>
  );
}
export function ProfilePage({
  me,
  refresh,
}: {
  me: Profile;
  refresh: () => Promise<void>;
}) {
  const { username } = useParams();
  const [edit, setEdit] = useState(false);
  const [selected, setSelected] = useState<Post>();
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const [avatarFile, setAvatarFile] = useState<File>();
  const info = useLoad(async () => {
    const p = (await result(
      db().from("profiles").select("*").eq("username", username).maybeSingle(),
    )) as Profile | null;
    if (!p) return null;
    const count = async (table: string, column: string) => {
      const { count, error } = await db()
        .from(table)
        .select("*", { count: "exact", head: true })
        .eq(column, p.id);
      if (error) throw error;
      return count || 0;
    };
    const [posts, followers, following, mine] = await Promise.all([
      count("posts", "profile_id"),
      count("follows", "following_id"),
      count("follows", "follower_id"),
      result(
        db()
          .from("follows")
          .select("*")
          .eq("follower_id", me.id)
          .eq("following_id", p.id),
      ),
    ]);
    return { p, posts, followers, following, followed: mine.length > 0 };
  }, [username, me.id]);
  const [limit, setLimit] = useState(24);
  useEffect(() => {
    setLimit(24);
    setSelected(undefined);
    setEdit(false);
  }, [username]);
  const grid = useLoad(
    async () =>
      (await result(
        db()
          .from("posts")
          .select("*,profiles!posts_profile_id_fkey!inner(*)")
          .eq("profiles.username", username)
          .not("profile_id", "is", null)
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .limit(limit),
      )) as unknown as Post[],
    [username, limit],
  );
  async function follow() {
    if (!info.data) return;
    setBusy(true);
    try {
      if (info.data.followed)
        await result(
          db()
            .from("follows")
            .delete()
            .eq("follower_id", me.id)
            .eq("following_id", info.data.p.id),
        );
      else
        await result(
          db()
            .from("follows")
            .insert({ follower_id: me.id, following_id: info.data.p.id }),
        );
      info.reload();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const f = new FormData(e.currentTarget);
    try {
      if (avatarFile) {
        const media = await uploadImage(avatarFile);
        await result(db().rpc("set_avatar", { p_media: media }));
        setAvatarFile(undefined);
      }
      await result(
        db()
          .from("profiles")
          .update({
            full_name: f.get("name"),
            bio: f.get("bio"),
            character_age: Number(f.get("age")),
            grade_course: f.get("course"),
            club: f.get("club"),
            gang: f.get("gang") || null,
          })
          .eq("id", me.id),
      );
      await refresh();
      info.reload();
      setEdit(false);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  if (info.loading) return <Loading />;
  if (info.error) return <ErrorBox error={info.error} />;
  if (!info.data)
    return <Empty>Este personaje aún no está en la academia.</Empty>;
  const { p, posts, followers, following, followed } = info.data;
  const own = p.id === me.id;
  return (
    <main className="profile-page">
      <header className="profile-header">
        <Avatar profile={p} size={112} />
        <div>
          <span className="eyebrow">@{p.username}</span>
          <h1>
            <Name profile={p} />
          </h1>
          <div className="profile-stats">
            <span>
              <strong>{posts}</strong> publicaciones
            </span>
            <span>
              <strong>{followers}</strong> seguidores
            </span>
            <span>
              <strong>{following}</strong> seguidos
            </span>
          </div>
          <p>
            {p.character_age} años · {p.grade_course}
          </p>
          <div className="tags">
            {p.club && <span className="pill">{p.club}</span>}
            {p.gang && <span className="pill blue">{p.gang}</span>}
            {p.is_featured && (
              <span className="pill">✧ Estudiante destacado</span>
            )}
          </div>
          <p className="bio">{p.bio}</p>
          {own ? (
            <div className="action-row">
              <button className="secondary" onClick={() => setEdit(!edit)}>
                {edit ? "Cancelar edición" : "Editar perfil"}
              </button>
              <Link className="button secondary" to="/rules">
                Consultar normas
              </Link>
            </div>
          ) : (
            <button
              className={followed ? "secondary" : ""}
              disabled={busy}
              onClick={follow}
            >
              {followed ? "Dejar de seguir" : "Seguir personaje"}
            </button>
          )}
        </div>
      </header>
      <ErrorBox error={error} />
      {edit && (
        <form className="profile-edit" onSubmit={save}>
          <label>
            Foto del personaje
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  const issue = validateImage(file);
                  if (issue) {
                    setError(issue);
                    return;
                  }
                  setAvatarFile(file);
                }
              }}
            />
          </label>
          <label>
            Nombre
            <input
              name="name"
              defaultValue={p.full_name}
              maxLength={60}
              required
            />
          </label>
          <label>
            Biografía
            <textarea name="bio" defaultValue={p.bio} maxLength={300} />
          </label>
          <div className="form-row">
            <label>
              Edad
              <input
                name="age"
                type="number"
                min={12}
                max={99}
                defaultValue={p.character_age || 17}
                required
              />
            </label>
            <label>
              Curso
              <input
                name="course"
                defaultValue={p.grade_course}
                maxLength={60}
                required
              />
            </label>
          </div>
          <div className="form-row">
            <label>
              Club
              <input name="club" defaultValue={p.club} maxLength={60} />
            </label>
            <label>
              Pandilla
              <input name="gang" defaultValue={p.gang || ""} maxLength={60} />
            </label>
          </div>
          <button disabled={busy}>Guardar perfil</button>
        </form>
      )}
      <div className="feed-tabs">
        <span className="active">
          <Camera size={16} /> Sus recuerdos
        </span>
      </div>
      <ErrorBox error={grid.error} />
      {grid.loading ? (
        <Loading />
      ) : grid.data?.filter((post) => post.profile_id === p.id).length ? (
        <div className="photo-grid">
          {grid.data
            .filter((post) => post.profile_id === p.id)
            .map((post) => (
              <button
                key={post.id}
                onClick={() => setSelected(post)}
                aria-label={"Abrir publicación: " + post.caption.slice(0, 60)}
              >
                <img
                  src={post.image_url}
                  alt={post.caption || "Recuerdo de la academia"}
                  loading="lazy"
                />
              </button>
            ))}
        </div>
      ) : (
        <Empty>Los recuerdos de este personaje aparecerán aquí.</Empty>
      )}
      {posts > limit && (
        <button
          className="secondary load-more"
          onClick={() => setLimit((n) => n + 24)}
        >
          Cargar más fotografías
        </button>
      )}
      {selected && (
        <PostDialog
          post={selected}
          me={me}
          close={() => setSelected(undefined)}
        />
      )}
    </main>
  );
}
function PostDialog({
  post,
  me,
  close,
}: {
  post: Post;
  me: Profile;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} onCancel={close} className="post-dialog">
      <button
        className="dialog-close icon-button"
        onClick={close}
        aria-label="Cerrar publicación"
      >
        <X />
      </button>
      <PostCard post={post} me={me} />
    </dialog>
  );
}
export function Activity({ me }: { me: Profile }) {
  const [limit, setLimit] = useState(30);
  const activity = useLoad(async () => {
    const posts = await result(
      db().from("posts").select("id").eq("profile_id", me.id),
    );
    const ids = posts.map((p) => p.id);
    const likes = ids.length
      ? await result(
          db()
            .from("post_likes")
            .select("*,profiles!post_likes_profile_id_fkey(*)")
            .in("post_id", ids)
            .neq("profile_id", me.id)
            .order("created_at", { ascending: false })
            .limit(limit),
        )
      : [];
    const comments = ids.length
      ? await result(
          db()
            .from("post_comments")
            .select("*,profiles!post_comments_profile_id_fkey(*)")
            .in("post_id", ids)
            .neq("profile_id", me.id)
            .order("created_at", { ascending: false })
            .limit(limit),
        )
      : [];
    const follows = await result(
      db()
        .from("follows")
        .select("*,profiles!follows_follower_id_fkey(*)")
        .eq("following_id", me.id)
        .order("created_at", { ascending: false })
        .limit(limit),
    );
    return [
      ...likes.map((x) => ({ ...x, kind: "like" })),
      ...comments.map((x) => ({ ...x, kind: "comment" })),
      ...follows.map((x) => ({ ...x, kind: "follow" })),
    ]
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, limit);
  }, [me.id, limit]);
  return (
    <main className="activity-page">
      <span className="eyebrow">CONEXIONES QUE CUENTAN</span>
      <h1>Lo que pasa a tu alrededor.</h1>
      <p>Likes, conversaciones y nuevos compañeros.</p>
      {activity.loading ? (
        <Loading />
      ) : activity.data?.length ? (
        <div className="activity-list">
          {activity.data.map((a, i) => (
            <div className="activity-item" key={a.kind + i}>
              <Avatar profile={a.profiles} />
              <div>
                <Link to={"/u/" + a.profiles.username}>
                  <strong>{a.profiles.full_name}</strong>
                </Link>
                <p>
                  {a.kind === "like"
                    ? "le dio me gusta a tu recuerdo."
                    : a.kind === "comment"
                      ? "comentó en tu publicación."
                      : "empezó a seguirte."}
                </p>
                <small>{timeAgo(a.created_at)}</small>
              </div>
              {a.kind === "like" ? (
                <Heart size={20} />
              ) : a.kind === "comment" ? (
                <MessageCircle size={20} />
              ) : (
                <UserPlus size={20} />
              )}
            </div>
          ))}
        </div>
      ) : (
        <Empty>
          Todavía no hay actividad. Las buenas historias empiezan con un saludo.
        </Empty>
      )}
      <ErrorBox error={activity.error} />
      {activity.data?.length === limit && (
        <button className="secondary" onClick={() => setLimit((n) => n + 30)}>
          Ver más actividad
        </button>
      )}
      <p className="hint">
        Para preservar el anonimato, esta lista incluye actividad en
        publicaciones con autor visible.
      </p>
    </main>
  );
}
export function Staff() {
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const [author, setAuthor] = useState("");
  const [term, setTerm] = useState("");
  const reports = useLoad(
    async () =>
      await result(
        db()
          .from("reports")
          .select("*,posts(*)")
          .eq("status", "pending")
          .order("created_at", { ascending: true })
          .limit(100),
      ),
    [],
  );
  const people = useLoad(async () => {
    const t = term.replace(/[^a-zA-Z0-9_]/g, "");
    return t
      ? ((await result(
          db()
            .from("profiles")
            .select("*")
            .ilike("username", "%" + t + "%")
            .limit(20),
        )) as Profile[])
      : [];
  }, [term]);
  const logs = useLoad(
    async () =>
      await result(
        db()
          .from("moderation_log")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(20),
      ),
    [],
  );
  async function action(type: string, id: string, value = false) {
    setBusy(true);
    setError(undefined);
    try {
      await result(
        db().rpc("moderate", { p_action: type, p_target: id, p_value: value }),
      );
      reports.reload();
      people.reload();
      logs.reload();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  async function identify(id: string) {
    try {
      const profileId = await result(db().rpc("staff_author", { p_post: id }));
      const p = await result(
        db().from("profiles").select("username").eq("id", profileId).single(),
      );
      setAuthor("Autor privado: @" + p.username);
    } catch (e) {
      setError(e);
    }
  }
  return (
    <main className="staff-page">
      <span className="eyebrow">
        <ShieldCheck size={16} /> MODERACIÓN
      </span>
      <h1>Cuidemos la academia.</h1>
      <p>Acciones reservadas al staff y registradas para auditoría.</p>
      <IncidentsPanel />
      <ErrorBox error={error} />
      {author && (
        <p className="private-notice" role="status">
          {author}
        </p>
      )}
      <h2>Reportes pendientes</h2>
      {reports.loading ? (
        <Loading />
      ) : reports.data?.length ? (
        reports.data.map((r) => (
          <section className="report-card" key={r.id}>
            <span className="pill">Pendiente</span>
            <p>{r.reason}</p>
            <small>{new Date(r.created_at).toLocaleString("es")}</small>
            {r.posts && (
              <>
                <p>{r.posts.caption}</p>
                <img src={r.posts.image_url} alt="Publicación reportada" />
                <div className="action-row">
                  <button
                    className="secondary"
                    disabled={busy}
                    onClick={() => identify(r.post_id)}
                  >
                    Consultar autor
                  </button>
                  <button
                    className="secondary"
                    disabled={busy}
                    onClick={() => action("resolve_report", r.id)}
                  >
                    Resolver
                  </button>
                  <DeletePostButton
                    busy={busy}
                    remove={() => action("delete_post", r.post_id)}
                  />
                </div>
              </>
            )}
          </section>
        ))
      ) : (
        <Empty>No hay reportes pendientes.</Empty>
      )}
      <ErrorBox error={reports.error} />
      <h2>Cuentas y estudiante destacado</h2>
      <label>
        Buscar por username
        <input
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="nombre_del_personaje"
        />
      </label>
      {people.data?.map((p) => (
        <section key={p.id} className="staff-person">
          <Person profile={p} />
          <div className="action-row">
            <button
              className="secondary"
              disabled={busy}
              onClick={() => action("verify", p.id, !p.is_verified)}
            >
              {p.is_verified ? "Quitar verificación" : "Verificar"}
            </button>
            {p.role === "student" && (
              <button
                className="secondary"
                disabled={busy}
                onClick={() => action("feature", p.id, !p.is_featured)}
              >
                {p.is_featured ? "Quitar destacado" : "Destacar"}
              </button>
            )}
          </div>
        </section>
      ))}
      <ErrorBox error={people.error} />
      <h2>Últimas acciones</h2>
      {logs.data?.map((l) => (
        <p className="log-row" key={l.id}>
          {l.action} · {l.target_id}
          <small>{new Date(l.created_at).toLocaleString("es")}</small>
        </p>
      ))}
      <ErrorBox error={logs.error} />
    </main>
  );
}
function DeletePostButton({
  busy,
  remove,
}: {
  busy: boolean;
  remove: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  return confirm ? (
    <>
      <span>¿Eliminar esta publicación?</span>
      <button className="danger" disabled={busy} onClick={remove}>
        Sí, eliminar
      </button>
      <button className="secondary" onClick={() => setConfirm(false)}>
        Cancelar
      </button>
    </>
  ) : (
    <button className="danger" disabled={busy} onClick={() => setConfirm(true)}>
      Eliminar publicación
    </button>
  );
}
