import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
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
  AtSign,
  Flame,
  Hash,
  Gavel,
  Award,
  Newspaper,
  LogOut,
  Bookmark,
  ArrowLeft,
  Users,
  CalendarDays,
  MapPin,
  Flag,
  AlertTriangle,
  ClipboardList,
  Pin,
  Layers,
  Wand2,
  BarChart3,
} from "lucide-react";
import { db, result, uploadImage } from "./lib/supabase";
import {
  categories,
  categoryLabels,
  officialHashtags,
  normalizeHashtag,
  sanctionLabels,
  isSanctionActive,
  badgePresets,
  campusStatusPresets,
  formatEventCountdown,
  getPostImages,
  photoFilters,
  validateImage,
  timeAgo,
  type AcademyEvent,
  type PhotoFilterId,
  type Post,
  type Profile,
  type ProfileBadge,
  type Sanction,
} from "./lib/domain";
import {
  Avatar,
  Person,
  Name,
  Loading,
  FeedSkeleton,
  ProfileSkeleton,
  ActivitySkeleton,
  Empty,
  ErrorBox,
  ShiroMark,
  useLoad,
} from "./components/ui";
import PostCard from "./components/PostCard";
import IncidentsPanel from "./components/IncidentsPanel";
import StoriesBar from "./components/StoriesBar";
import AutocompleteField from "./components/AutocompleteField";
import {
  CharacterLinksSection,
  HighlightsStrip,
  InsightsPanel,
} from "./components/ProfileExtras";
import { BadgeIcon } from "./components/common/BadgeIcon";
import { useInfiniteScroll } from "./hooks/useInfiniteScroll";
import { useDebounce } from "./hooks/useDebounce";
import {
  fetchPostsByIds,
  fetchPostStatsBatch,
  postSelect,
  type PostStats,
} from "./services/postsService";
export function Feed({
  me,
  category = "",
  hashtag = "",
  sort = "recent",
  profileId,
  embedded = false,
}: {
  me: Profile;
  category?: string;
  hashtag?: string;
  sort?: "recent" | "popular";
  profileId?: string;
  embedded?: boolean;
}) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [statsMap, setStatsMap] = useState<Map<string, PostStats>>(
    () => new Map(),
  );
  const [feedScope, setFeedScope] = useState<"recent" | "following">("recent");
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(true);
  const [error, setError] = useState<unknown>();
  const lock = useRef(false);
  const generation = useRef(0);
  const cleanTag = normalizeHashtag(hashtag);
  const handlePostUpdated = useCallback((updated: Post) => {
    setPosts((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item)),
    );
  }, []);
  const handlePostDeleted = useCallback((deletedId: string) => {
    setPosts((prev) => prev.filter((item) => item.id !== deletedId));
  }, []);
  async function load(reset = false) {
    if (lock.current && !reset) return;
    lock.current = true;
    setLoading(true);
    setError(undefined);
    const gen = reset ? ++generation.current : generation.current;
    try {
      let rows: Post[] = [];
      if (!embedded && feedScope === "following" && !profileId) {
        const offset = reset ? 0 : posts.length;
        const ranked = await result(
          db().rpc("get_following_post_ids", {
            p_limit: 12,
            p_offset: offset,
          }),
        );
        rows = await fetchPostsByIds(ranked.map((r) => r.post_id));
      } else if (sort === "popular" && !profileId) {
        const offset = reset ? 0 : posts.length;
        const ranked = await result(
          db().rpc("get_popular_post_ids", {
            p_category: category || undefined,
            p_hashtag: cleanTag || undefined,
            p_limit: 12,
            p_offset: offset,
          }),
        );
        rows = await fetchPostsByIds(ranked.map((r) => r.post_id));
      } else {
        let q = db()
          .from("posts")
          .select(postSelect)
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .limit(12);
        if (category) q = q.eq("category", category);
        if (cleanTag) q = q.contains("hashtags", [cleanTag]);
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
        rows = (await result(q)) as unknown as Post[];
      }
      const batchStats = await fetchPostStatsBatch(
        rows.map((r) => r.id),
        me.id,
      );
      if (gen === generation.current) {
        setPosts((p) => (reset ? rows : [...p, ...rows]));
        setStatsMap((prev) => {
          const next = reset ? new Map<string, PostStats>() : new Map(prev);
          batchStats.forEach((v, k) => next.set(k, v));
          return next;
        });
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
  const sentinelRef = useInfiniteScroll({
    hasMore: more && !error,
    loading,
    onLoadMore: () => void load(false),
  });
  useEffect(() => {
    void load(true);
    return () => {
      generation.current++;
      lock.current = false;
    };
  }, [category, cleanTag, sort, profileId, feedScope, embedded]);
  return (
    <div className={"feed-layout" + (embedded ? " feed-embedded" : "")}>
      <main>
        {!embedded && (
          <>
            <div className="page-heading">
              <div>
                <span className="eyebrow">TU DÍA EN LA ACADEMIA</span>
                <h1 className="heading-with-mark">
                  Entre clases y recuerdos <ShiroMark size={24} />
                </h1>
                <p>Las historias que nos hacen Shirogane.</p>
              </div>
              <Link to="/publish" className="new-post">
                <ImagePlus size={18} /> Crear publicación
              </Link>
            </div>
            <div className="feed-tabs" role="tablist" aria-label="Vista del muro">
              <button
                type="button"
                role="tab"
                aria-selected={feedScope === "recent"}
                className={"tab-link " + (feedScope === "recent" ? "active" : "")}
                onClick={() => setFeedScope("recent")}
              >
                Lo más reciente
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={feedScope === "following"}
                className={"tab-link " + (feedScope === "following" ? "active" : "")}
                onClick={() => setFeedScope("following")}
              >
                <Users size={15} /> Siguiendo
              </button>
              <Link to="/explore">Descubre la academia</Link>
            </div>
          </>
        )}
        {!category && !cleanTag && !profileId && <StoriesBar me={me} />}
        <ErrorBox error={error} />
        {posts.map((p) => (
          <PostCard
            key={p.id}
            post={p}
            me={me}
            initialStats={statsMap.get(p.id)}
            onUpdated={handlePostUpdated}
            onDeleted={handlePostDeleted}
          />
        ))}
        {loading && <FeedSkeleton count={posts.length ? 1 : 2} />}
        {!loading && !posts.length && !error && (
          <Empty>
            {!embedded && feedScope === "following" ? (
              <>
                Aún no sigues personajes con recuerdos publicados.{" "}
                <Link to="/explore" className="hashtag">
                  Explorar la academia
                </Link>
              </>
            ) : (
              "Aún no hay recuerdos. Sé la primera persona en publicar."
            )}
          </Empty>
        )}
        <div ref={sentinelRef} aria-hidden="true" style={{ height: 1 }} />
        {!loading && more && (
          <button className="load-more secondary" onClick={() => load()}>
            Ver más recuerdos
          </button>
        )}
        {!!error && (
          <button onClick={() => load(!posts.length)}>Reintentar</button>
        )}
      </main>
      {!embedded && <CampusAside me={me} />}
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
  const nextEvent = useLoad(
    async () =>
      (await result(
        db()
          .from("academy_events")
          .select("*")
          .eq("is_cancelled", false)
          .gte("starts_at", new Date().toISOString())
          .order("starts_at", { ascending: true })
          .limit(1)
          .maybeSingle(),
      )) as AcademyEvent | null,
    [],
  );
  return (
    <aside className="campus-aside">
      <div className="aside-profile">
        <div>
          <Person profile={me} />
          {me.campus_status && (
            <small className="aside-status">
              <MapPin size={11} /> {me.campus_status}
            </small>
          )}
        </div>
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
            <div className="feature-wind">
              <ShiroMark size={48} />
            </div>
            <h2>Una historia por destacar</h2>
            <p>Pronto conocerás al próximo estudiante de la semana.</p>
          </>
        )}
        <ErrorBox error={featured.error} />
      </section>
      {nextEvent.data && (
        <section className="aside-event-card">
          <span className="eyebrow">
            <CalendarDays size={14} /> PRÓXIMO EVENTO IC
          </span>
          <h3>{nextEvent.data.title}</h3>
          <small className="aside-event-meta">
            {formatEventCountdown(nextEvent.data.starts_at)} ·{" "}
            {new Date(nextEvent.data.starts_at).toLocaleDateString("es", {
              day: "numeric",
              month: "short",
            })}
            {nextEvent.data.location && (
              <>
                {" "}
                · <MapPin size={12} /> {nextEvent.data.location}
              </>
            )}
          </small>
          <Link className="button secondary" to="/events">
            Ver calendario y confirmar
          </Link>
        </section>
      )}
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
  const [searchParams, setSearchParams] = useSearchParams();
  const [term, setTerm] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState<"recent" | "popular">("recent");
  const hashtag = normalizeHashtag(searchParams.get("tag") || "");
  function setHashtag(value: string) {
    const clean = normalizeHashtag(value);
    const next = new URLSearchParams(searchParams);
    if (clean) next.set("tag", clean);
    else next.delete("tag");
    setSearchParams(next, { replace: true });
  }
  const debouncedTerm = useDebounce(term, 250);
  const people = useLoad(async () => {
    const safe = debouncedTerm.trim().replace(/[^\p{L}\p{N}_ ]/gu, "");
    if (!safe) return [];
    return (await result(
      db()
        .from("profiles")
        .select("*")
        .or("username.ilike.%" + safe + "%,full_name.ilike.%" + safe + "%")
        .limit(20),
    )) as Profile[];
  }, [debouncedTerm]);
  return (
    <>
      <section className="explore-tools">
        <span className="eyebrow">EXPLORA EL CAMPUS</span>
        <h1>Encuentra tu rincón.</h1>
        <p>Personajes, clubes, hashtags oficiales y momentos populares de la academia.</p>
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
        <label className="search">
          <Hash size={18} />
          <input
            value={hashtag ? "#" + hashtag : ""}
            onChange={(e) => setHashtag(e.target.value)}
            placeholder="Filtrar por #hashtag"
            aria-label="Filtrar por hashtag"
            maxLength={41}
          />
        </label>
        <div className="explore-mode" role="tablist" aria-label="Orden de publicaciones">
          <button
            type="button"
            role="tab"
            aria-selected={sort === "recent"}
            className={sort === "recent" ? "" : "secondary"}
            onClick={() => setSort("recent")}
          >
            Recientes
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={sort === "popular"}
            className={sort === "popular" ? "" : "secondary"}
            onClick={() => setSort("popular")}
          >
            <Flame size={16} /> Populares
          </button>
        </div>
        <div className="hashtag-chips" aria-label="Hashtags oficiales de la academia">
          {officialHashtags.map((tag) => {
            const norm = normalizeHashtag(tag);
            const active = hashtag === norm;
            return (
              <button
                key={tag}
                type="button"
                className={"chip " + (active ? "active" : "")}
                aria-pressed={active}
                onClick={() => setHashtag(active ? "" : norm)}
              >
                #{tag}
              </button>
            );
          })}
          {hashtag && (
            <button
              type="button"
              className="chip clear"
              onClick={() => setHashtag("")}
            >
              Limpiar #{hashtag} ×
            </button>
          )}
        </div>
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
      <Feed me={me} category={category} hashtag={hashtag} sort={sort} embedded />
    </>
  );
}
async function applyPhotoFilter(file: File, filterCss: string): Promise<File> {
  if (!filterCss || filterCss === "none") return file;
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.filter = filterCss;
    ctx.drawImage(bitmap, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.92),
    );
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", {
      type: "image/jpeg",
    });
  } finally {
    bitmap.close();
  }
}
export function Publish({ me }: { me: Profile }) {
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [filterId, setFilterId] = useState<PhotoFilterId>("original");
  const [caption, setCaption] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const urls = files.map((f) => URL.createObjectURL(f));
    setPreviews(urls);
    return () => {
      for (const u of urls) URL.revokeObjectURL(u);
    };
  }, [files]);

  const activeFilter =
    photoFilters.find((f) => f.id === filterId) || photoFilters[0];
  const safeActive = Math.min(activeIdx, Math.max(0, previews.length - 1));

  function addFiles(selectedList: FileList | null) {
    if (!selectedList?.length) return;
    const next: File[] = [...files];
    for (const f of Array.from(selectedList)) {
      if (next.length >= 6) {
        setError("Puedes subir hasta 6 fotografías por publicación.");
        break;
      }
      const err = validateImage(f);
      if (err) {
        setError(err);
        return;
      }
      next.push(f);
    }
    setError(undefined);
    setFiles(next);
    setActiveIdx(next.length - 1);
  }

  function removeFile(idx: number) {
    const next = files.filter((_, i) => i !== idx);
    setFiles(next);
    setActiveIdx(Math.max(0, Math.min(activeIdx, next.length - 1)));
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!files.length) {
      setError("Selecciona al menos una imagen.");
      return;
    }
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError(undefined);
    try {
      const mediaIds: string[] = [];
      for (const f of files) {
        const processed = await applyPhotoFilter(f, activeFilter.css);
        const id = await uploadImage(processed);
        mediaIds.push(id);
      }
      await result(
        db().rpc("create_carousel_post", {
          p_media_ids: mediaIds,
          p_caption: String(form.get("caption") || ""),
          p_location: String(form.get("location") || ""),
          p_category: String(form.get("category") || "My daily life"),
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
      <h1>Una foto o un álbum entero.</h1>
      <p>
        Sube hasta 6 recuerdos en carrusel y aplica un filtro sutil antes de
        compartir.
      </p>
      <form onSubmit={submit} className={anonymous ? "form-anonymous" : ""}>
        <label className="upload-zone">
          {previews[safeActive] ? (
            <img
              src={previews[safeActive]}
              alt="Vista previa de la imagen seleccionada"
              style={{ filter: activeFilter.css }}
            />
          ) : (
            <>
              <ImagePlus size={42} />
              <strong>Elige de 1 a 6 recuerdos de la academia</strong>
              <span>JPEG, PNG o WebP · hasta 8 MB por foto</span>
            </>
          )}
          <input
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            aria-label="Seleccionar fotos"
            disabled={busy || files.length >= 6}
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </label>

        {previews.length > 0 && (
          <>
            <div className="publish-thumbs" aria-label="Fotos seleccionadas">
              {previews.map((url, idx) => (
                <div
                  key={url}
                  className={
                    "publish-thumb " + (idx === safeActive ? "active" : "")
                  }
                  onClick={() => setActiveIdx(idx)}
                >
                  <img
                    src={url}
                    alt={`Foto ${idx + 1}`}
                    style={{ filter: activeFilter.css }}
                  />
                  <button
                    type="button"
                    className="publish-thumb-remove"
                    aria-label={`Quitar foto ${idx + 1}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      removeFile(idx);
                    }}
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
            <div
              className="filter-strip"
              role="radiogroup"
              aria-label="Filtro visual"
            >
              {photoFilters.map((flt) => (
                <button
                  key={flt.id}
                  type="button"
                  className={"chip " + (filterId === flt.id ? "active" : "")}
                  onClick={() => setFilterId(flt.id)}
                >
                  <Wand2 size={12} /> {flt.label}
                </button>
              ))}
            </div>
          </>
        )}

        <label>
          <span className="label-row">
            <span>Tu historia</span>
            <small className="char-count">{caption.length} / 2200</small>
          </span>
          <AutocompleteField
            as="textarea"
            name="caption"
            maxLength={2200}
            value={caption}
            onChange={setCaption}
            placeholder="Cuéntalo desde tu personaje… usa @menciones o #Shirogane"
            rows={4}
            disabled={busy}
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
          <input
            type="checkbox"
            name="anonymous"
            checked={anonymous}
            onChange={(e) => setAnonymous(e.target.checked)}
          />{" "}
          Publicar como Confesión Anónima <ShiroMark size={15} />
        </label>
        <p className="hint">
          La comunidad no verá tu identidad. El staff puede consultar la autoría
          para moderar.
        </p>
        <ErrorBox error={error} />
        <button disabled={busy || !files.length}>
          <Camera size={18} />
          {busy
            ? `Subiendo ${files.length > 1 ? `(${files.length} fotos)` : ""}…`
            : files.length > 1
              ? `Compartir álbum (${files.length} fotos)`
              : "Compartir recuerdo"}
        </button>
      </form>
    </main>
  );
}
export function PostDetailPage({ me }: { me: Profile }) {
  const { postId } = useParams();
  const navigate = useNavigate();
  const detail = useLoad(async () => {
    if (!postId) return null;
    return (await result(
      db().from("posts").select(postSelect).eq("id", postId).maybeSingle(),
    )) as unknown as Post | null;
  }, [postId]);

  return (
    <main className="post-detail-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">RECUERDO INDIVIDUAL · SHIROGRAM</span>
          <h1>Publicación</h1>
        </div>
        <button
          type="button"
          className="secondary"
          onClick={() => navigate(-1)}
        >
          <ArrowLeft size={16} /> Volver
        </button>
      </div>
      <ErrorBox error={detail.error} />
      {detail.loading ? (
        <FeedSkeleton count={1} />
      ) : detail.data ? (
        <PostCard
          post={detail.data}
          me={me}
          defaultShowComments
          onUpdated={(updated) => detail.setData(updated)}
          onDeleted={() => navigate("/", { replace: true })}
        />
      ) : (
        <Empty>
          Esta publicación ya no existe o fue retirada.{" "}
          <Link to="/" className="hashtag">
            Volver al inicio
          </Link>
        </Empty>
      )}
    </main>
  );
}
export function ProfilePage({
  me,
  refresh,
  onSignOut,
  signingOut = false,
}: {
  me: Profile;
  refresh: () => Promise<void>;
  onSignOut?: () => Promise<void>;
  signingOut?: boolean;
}) {
  const { username } = useParams();
  const [edit, setEdit] = useState(false);
  const [selected, setSelected] = useState<Post>();
  const [tab, setTab] = useState<"posts" | "tagged" | "saved" | "insights">(
    "posts",
  );
  const [followModal, setFollowModal] = useState<"followers" | "following" | null>(
    null,
  );
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const [avatarFile, setAvatarFile] = useState<File>();
  const [bannerFile, setBannerFile] = useState<File>();
  const [campusStatusDraft, setCampusStatusDraft] = useState("");
  const info = useLoad(async () => {
    if (!username) return null;
    const p = (await result(
      db().from("profiles").select("*").eq("username", username).maybeSingle(),
    )) as Profile | null;
    if (!p) return null;
    const [postsRes, followersRes, followingRes, mine, badges] =
      await Promise.all([
        db()
          .from("posts")
          .select("*", { count: "exact", head: true })
          .eq("profile_id", p.id),
        db()
          .from("follows")
          .select("*", { count: "exact", head: true })
          .eq("following_id", p.id),
        db()
          .from("follows")
          .select("*", { count: "exact", head: true })
          .eq("follower_id", p.id),
        result(
          db()
            .from("follows")
            .select("*")
            .eq("follower_id", me.id)
            .eq("following_id", p.id),
        ),
        result(
          db()
            .from("profile_badges")
            .select("*")
            .eq("profile_id", p.id)
            .is("revoked_at", null)
            .order("created_at", { ascending: false })
            .limit(20),
        ),
      ]);
    if (postsRes.error) throw postsRes.error;
    if (followersRes.error) throw followersRes.error;
    if (followingRes.error) throw followingRes.error;
    return {
      p,
      posts: postsRes.count || 0,
      followers: followersRes.count || 0,
      following: followingRes.count || 0,
      followed: mine.length > 0,
      badges: badges as ProfileBadge[],
    };
  }, [username, me.id]);
  const [limit, setLimit] = useState(24);
  useEffect(() => {
    setLimit(24);
    setSelected(undefined);
    setEdit(false);
    setTab("posts");
    setFollowModal(null);
  }, [username]);
  const grid = useLoad(
    async () => {
      if (!username) return [] as Post[];
      return (await result(
        db()
          .from("posts")
          .select(
            "*,profiles!posts_profile_id_fkey!inner(*),post_media(id,image_url,position)",
          )
          .eq("profiles.username", username)
          .not("profile_id", "is", null)
          .order("pinned_at", { ascending: false, nullsFirst: false })
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .limit(limit),
      )) as unknown as Post[];
    },
    [username, limit],
  );
  const taggedGrid = useLoad(async () => {
    const targetId = info.data?.p.id;
    if (!targetId) return [];
    const rows = (await result(
      db().rpc("get_tagged_post_ids", {
        p_profile: targetId,
        p_limit: 24,
        p_offset: 0,
      }),
    )) as Array<{ post_id: string }>;
    const ids = rows.map((r) => r.post_id);
    if (!ids.length) return [];
    const fetched = (await result(
      db().from("posts").select(postSelect).in("id", ids),
    )) as unknown as Post[];
    const byId = new Map(fetched.map((item) => [item.id, item]));
    return ids
      .map((id) => byId.get(id))
      .filter((item): item is Post => Boolean(item));
  }, [info.data?.p.id]);
  const savedGrid = useLoad(async () => {
    if (username !== me.username) return [];
    const rows = (await result(
      db()
        .from("post_bookmarks")
        .select("created_at,posts(" + postSelect + ")")
        .eq("profile_id", me.id)
        .order("created_at", { ascending: false })
        .limit(48),
    )) as unknown as Array<{ posts: Post | null }>;
    return rows
      .map((r) => r.posts)
      .filter((item): item is Post => Boolean(item));
  }, [username, me.username, me.id]);
  const tileStats = useLoad(async () => {
    const allIds = Array.from(
      new Set([
        ...(grid.data || []).map((x) => x.id),
        ...(taggedGrid.data || []).map((x) => x.id),
        ...(savedGrid.data || []).map((x) => x.id),
      ]),
    );
    if (!allIds.length)
      return { likes: new Map<string, number>(), comments: new Map<string, number>() };
    const [likesRows, commentRows] = await Promise.all([
      result(db().from("post_likes").select("post_id").in("post_id", allIds)) as Promise<
        Array<{ post_id: string }>
      >,
      result(db().from("post_comments").select("post_id").in("post_id", allIds)) as Promise<
        Array<{ post_id: string }>
      >,
    ]);
    const likes = new Map<string, number>();
    const comments = new Map<string, number>();
    for (const r of likesRows) likes.set(r.post_id, (likes.get(r.post_id) || 0) + 1);
    for (const r of commentRows)
      comments.set(r.post_id, (comments.get(r.post_id) || 0) + 1);
    return { likes, comments };
  }, [grid.data, taggedGrid.data, savedGrid.data]);
  async function follow() {
    if (!info.data) return;
    const snapshot = info.data;
    const nextFollowed = !snapshot.followed;
    info.setData({
      ...snapshot,
      followed: nextFollowed,
      followers: Math.max(0, snapshot.followers + (nextFollowed ? 1 : -1)),
    });
    setBusy(true);
    setError(undefined);
    try {
      if (!nextFollowed)
        await result(
          db()
            .from("follows")
            .delete()
            .eq("follower_id", me.id)
            .eq("following_id", snapshot.p.id),
        );
      else
        await result(
          db()
            .from("follows")
            .insert({ follower_id: me.id, following_id: snapshot.p.id }),
        );
    } catch (e) {
      info.setData(snapshot);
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
      if (bannerFile) {
        const bMedia = await uploadImage(bannerFile);
        await result(db().rpc("set_banner", { p_media: bMedia }));
        setBannerFile(undefined);
      }
      await result(
        db()
          .from("profiles")
          .update({
            full_name: String(f.get("name") || "").trim(),
            bio: String(f.get("bio") || "").trim(),
            character_age: Number(f.get("age")),
            grade_course: String(f.get("course") || "").trim(),
            club: String(f.get("club") || "").trim(),
            gang: String(f.get("gang") || "").trim() || null,
            campus_status: campusStatusDraft.trim(),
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
  async function removeBanner() {
    setBusy(true);
    setError(undefined);
    try {
      await result(db().rpc("clear_banner"));
      await refresh();
      info.reload();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  if (info.loading) return <ProfileSkeleton />;
  if (info.error) return <ErrorBox error={info.error} />;
  if (!info.data)
    return <Empty>Este personaje aún no está en la academia.</Empty>;
  const { p, posts, followers, following, followed, badges } = info.data;
  const own = p.id === me.id;
  return (
    <main className="profile-page">
      <div
        className={"profile-banner " + (p.banner_url ? "has-img" : "")}
        style={
          p.banner_url ? { backgroundImage: `url(${p.banner_url})` } : undefined
        }
        aria-hidden={!p.banner_url}
      />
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
            <button
              type="button"
              className="stat-button"
              onClick={() => setFollowModal("followers")}
            >
              <strong>{followers}</strong> seguidores
            </button>
            <button
              type="button"
              className="stat-button"
              onClick={() => setFollowModal("following")}
            >
              <strong>{following}</strong> seguidos
            </button>
          </div>
          <p>
            {p.character_age} años · {p.grade_course}
          </p>
          <div className="tags">
            {p.campus_status && (
              <span className="pill status-pill">
                <MapPin size={13} /> {p.campus_status}
              </span>
            )}
            {p.club && <span className="pill">{p.club}</span>}
            {p.gang && <span className="pill blue">{p.gang}</span>}
            {p.is_featured && (
              <span className="pill">
                <Sparkles size={13} /> Estudiante destacado
              </span>
            )}
            {p.is_news_editor && (
              <span className="pill blue">
                <Newspaper size={13} /> Editor News
              </span>
            )}
            {badges.map((b) => (
              <span key={b.id} className="pill badge-pill" title={b.note || b.label}>
                <BadgeIcon icon={b.icon} /> {b.label}
              </span>
            ))}
          </div>
          <p className="bio">{p.bio}</p>
          {own ? (
            <div className="action-row">
              <button
                className="secondary"
                onClick={() => {
                  if (!edit) setCampusStatusDraft(p.campus_status || "");
                  setEdit(!edit);
                }}
              >
                {edit ? "Cancelar edición" : "Editar perfil"}
              </button>
              <Link className="button secondary" to="/rules">
                Consultar normas
              </Link>
              {onSignOut && (
                <button
                  type="button"
                  className="danger"
                  disabled={signingOut}
                  onClick={() => void onSignOut()}
                >
                  <LogOut size={16} />{" "}
                  {signingOut ? "Saliendo…" : "Cerrar sesión"}
                </button>
              )}
            </div>
          ) : (
            <div className="action-row">
              <button
                className={followed ? "secondary" : ""}
                disabled={busy}
                onClick={follow}
              >
                {followed ? "Dejar de seguir" : "Seguir personaje"}
              </button>
              <MessageUserButton otherId={p.id} />
            </div>
          )}
        </div>
      </header>
      <ErrorBox error={error} />
      {edit && (
        <form className="profile-edit" onSubmit={save}>
          <div className="form-row">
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
              Portada / Banner del perfil (opcional)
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
                    setBannerFile(file);
                  }
                }}
              />
            </label>
          </div>
          {p.banner_url && (
            <button
              type="button"
              className="text-button"
              disabled={busy}
              style={{ marginBottom: 14 }}
              onClick={() => void removeBanner()}
            >
              Quitar portada actual
            </button>
          )}
          <label>
            Ubicación / Estado actual en el campus (IC)
            <input
              value={campusStatusDraft}
              onChange={(e) => setCampusStatusDraft(e.target.value)}
              maxLength={60}
              placeholder="Ej: En la azotea, Estudiando en biblioteca…"
            />
          </label>
          <div className="hashtag-chips" style={{ marginBottom: 16 }}>
            {campusStatusPresets.map((st) => (
              <button
                key={st}
                type="button"
                className={
                  "chip " + (campusStatusDraft === st ? "active" : "")
                }
                onClick={() =>
                  setCampusStatusDraft(campusStatusDraft === st ? "" : st)
                }
              >
                <MapPin size={12} /> {st}
              </button>
            ))}
          </div>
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
      <HighlightsStrip profileId={p.id} me={me} />
      <CharacterLinksSection profile={p} me={me} />
      <div className="feed-tabs" role="tablist" aria-label="Galería del perfil">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "posts"}
          className={"tab-link " + (tab === "posts" ? "active" : "")}
          onClick={() => setTab("posts")}
        >
          <Camera size={16} /> Sus recuerdos
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "tagged"}
          className={"tab-link " + (tab === "tagged" ? "active" : "")}
          onClick={() => setTab("tagged")}
        >
          <AtSign size={16} /> Etiquetados
        </button>
        {own && (
          <>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "saved"}
              className={"tab-link " + (tab === "saved" ? "active" : "")}
              onClick={() => {
                setTab("saved");
                savedGrid.reload();
              }}
            >
              <Bookmark size={16} /> Guardados
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "insights"}
              className={"tab-link " + (tab === "insights" ? "active" : "")}
              onClick={() => setTab("insights")}
            >
              <BarChart3 size={16} /> Insights
            </button>
          </>
        )}
      </div>
      {tab === "posts" ? (
        <>
          <ErrorBox error={grid.error} />
          {grid.loading ? (
            <Loading />
          ) : grid.data?.filter((post) => post.profile_id === p.id).length ? (
            <div className="photo-grid">
              {grid.data
                .filter((post) => post.profile_id === p.id)
                .map((post) => {
                  const imgs = getPostImages(post);
                  const lCount = tileStats.data?.likes.get(post.id) || 0;
                  const cCount = tileStats.data?.comments.get(post.id) || 0;
                  return (
                    <button
                      key={post.id}
                      className="grid-tile-btn"
                      onClick={() => setSelected(post)}
                      aria-label={
                        "Abrir publicación: " + post.caption.slice(0, 60)
                      }
                    >
                      <img
                        src={post.image_url}
                        alt={post.caption || "Recuerdo de la academia"}
                        loading="lazy"
                      />
                      <span className="grid-tile-badges" aria-hidden="true">
                        {post.pinned_at && (
                          <span className="grid-tile-badge" title="Fijada">
                            <Pin size={13} />
                          </span>
                        )}
                        {imgs.length > 1 && (
                          <span
                            className="grid-tile-badge"
                            title={`Álbum de ${imgs.length} fotos`}
                          >
                            <Layers size={13} />
                          </span>
                        )}
                      </span>
                      <span className="grid-tile-overlay" aria-hidden="true">
                        <span>
                          <Heart size={15} fill="currentColor" /> {lCount}
                        </span>
                        <span>
                          <MessageCircle size={15} fill="currentColor" />{" "}
                          {cCount}
                        </span>
                      </span>
                    </button>
                  );
                })}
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
        </>
      ) : tab === "tagged" ? (
        <>
          <ErrorBox error={taggedGrid.error} />
          {taggedGrid.loading ? (
            <Loading />
          ) : taggedGrid.data?.length ? (
            <div className="photo-grid">
              {taggedGrid.data.map((post) => {
                const imgs = getPostImages(post);
                const lCount = tileStats.data?.likes.get(post.id) || 0;
                const cCount = tileStats.data?.comments.get(post.id) || 0;
                return (
                  <button
                    key={post.id}
                    className="grid-tile-btn"
                    onClick={() => setSelected(post)}
                    aria-label={"Abrir etiqueta: " + post.caption.slice(0, 60)}
                  >
                    <img
                      src={post.image_url}
                      alt={post.caption || "Recuerdo donde aparece mencionado"}
                      loading="lazy"
                    />
                    {imgs.length > 1 && (
                      <span className="grid-tile-badges" aria-hidden="true">
                        <span className="grid-tile-badge">
                          <Layers size={13} />
                        </span>
                      </span>
                    )}
                    <span className="grid-tile-overlay" aria-hidden="true">
                      <span>
                        <Heart size={15} fill="currentColor" /> {lCount}
                      </span>
                      <span>
                        <MessageCircle size={15} fill="currentColor" /> {cCount}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <Empty>
              Aún no hay recuerdos públicos donde se haya mencionado a @
              {p.username}.
            </Empty>
          )}
        </>
      ) : tab === "insights" && own ? (
        <InsightsPanel />
      ) : (
        <>
          <ErrorBox error={savedGrid.error} />
          {savedGrid.loading ? (
            <Loading />
          ) : savedGrid.data?.length ? (
            <div className="photo-grid">
              {savedGrid.data.map((post) => {
                const imgs = getPostImages(post);
                const lCount = tileStats.data?.likes.get(post.id) || 0;
                const cCount = tileStats.data?.comments.get(post.id) || 0;
                return (
                  <button
                    key={post.id}
                    className="grid-tile-btn"
                    onClick={() => setSelected(post)}
                    aria-label={"Abrir guardado: " + post.caption.slice(0, 60)}
                  >
                    <img
                      src={post.image_url}
                      alt={post.caption || "Recuerdo guardado"}
                      loading="lazy"
                    />
                    {imgs.length > 1 && (
                      <span className="grid-tile-badges" aria-hidden="true">
                        <span className="grid-tile-badge">
                          <Layers size={13} />
                        </span>
                      </span>
                    )}
                    <span className="grid-tile-overlay" aria-hidden="true">
                      <span>
                        <Heart size={15} fill="currentColor" /> {lCount}
                      </span>
                      <span>
                        <MessageCircle size={15} fill="currentColor" /> {cCount}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <Empty>
              Aún no guardaste recuerdos. Pulsa el icono de marcador en cualquier
              publicación para tenerla aquí (solo tú puedes ver esta lista).
            </Empty>
          )}
        </>
      )}
      {selected && (
        <PostDialog
          post={selected}
          me={me}
          close={() => setSelected(undefined)}
          onUpdated={(updated) => {
            setSelected(updated);
            grid.reload();
            if (own) savedGrid.reload();
          }}
          onDeleted={() => {
            setSelected(undefined);
            grid.reload();
            info.reload();
            if (own) savedGrid.reload();
          }}
          onBookmarkChange={() => {
            if (own) savedGrid.reload();
          }}
        />
      )}
      {followModal && (
        <FollowListModal
          profileId={p.id}
          mode={followModal}
          close={() => setFollowModal(null)}
        />
      )}
    </main>
  );
}
function FollowListModal({
  profileId,
  mode,
  close,
}: {
  profileId: string;
  mode: "followers" | "following";
  close: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  const list = useLoad(async () => {
    if (mode === "followers") {
      const rows = (await result(
        db()
          .from("follows")
          .select("profiles!follows_follower_id_fkey(*)")
          .eq("following_id", profileId)
          .order("created_at", { ascending: false })
          .limit(100),
      )) as unknown as Array<{ profiles: Profile | null }>;
      return rows
        .map((r) => r.profiles)
        .filter((item): item is Profile => Boolean(item));
    }
    const rows = (await result(
      db()
        .from("follows")
        .select("profiles!follows_following_id_fkey(*)")
        .eq("follower_id", profileId)
        .order("created_at", { ascending: false })
        .limit(100),
    )) as unknown as Array<{ profiles: Profile | null }>;
    return rows
      .map((r) => r.profiles)
      .filter((item): item is Profile => Boolean(item));
  }, [profileId, mode]);

  return (
    <div
      className="story-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={mode === "followers" ? "Seguidores" : "Seguidos"}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="follow-modal">
        <div className="staff-person-row">
          <h2>{mode === "followers" ? "Seguidores" : "Seguidos"}</h2>
          <button
            type="button"
            className="icon-button"
            aria-label="Cerrar lista"
            onClick={close}
          >
            <X size={20} />
          </button>
        </div>
        <ErrorBox error={list.error} />
        {list.loading ? (
          <Loading />
        ) : list.data?.length ? (
          <div className="follow-modal-list" onClick={close}>
            {list.data.map((person) => (
              <Person key={person.id} profile={person} />
            ))}
          </div>
        ) : (
          <Empty>
            {mode === "followers"
              ? "Todavía no tiene seguidores."
              : "Todavía no sigue a ningún personaje."}
          </Empty>
        )}
      </div>
    </div>
  );
}
function MessageUserButton({ otherId }: { otherId: string }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  async function open() {
    setBusy(true);
    try {
      const cid = (await result(
        db().rpc("open_conversation", { p_other: otherId }),
      )) as string;
      navigate("/direct/" + cid);
    } finally {
      setBusy(false);
    }
  }
  return (
    <button className="secondary" disabled={busy} onClick={open}>
      <MessageCircle size={16} /> Mensaje
    </button>
  );
}
function PostDialog({
  post,
  me,
  close,
  onUpdated,
  onDeleted,
  onBookmarkChange,
}: {
  post: Post;
  me: Profile;
  close: () => void;
  onUpdated?: (post: Post) => void;
  onDeleted?: (postId: string) => void;
  onBookmarkChange?: (postId: string, saved: boolean) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
      className="post-dialog"
    >
      <div className="post-dialog-inner">
        <button
          className="dialog-close icon-button"
          onClick={close}
          aria-label="Cerrar publicación"
        >
          <X size={20} />
        </button>
        <PostCard
          post={post}
          me={me}
          onUpdated={onUpdated}
          onDeleted={onDeleted}
          onBookmarkChange={onBookmarkChange}
        />
      </div>
    </dialog>
  );
}
export function Activity({
  me,
  onRead,
}: {
  me: Profile;
  onRead?: () => void;
}) {
  const [limit, setLimit] = useState(30);
  const [live, setLive] = useState(false);
  useEffect(() => {
    void db()
      .rpc("mark_activity_read")
      .then(() => onRead?.());
  }, [me.id]);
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
    const mentionRows = await result(
      db()
        .from("mentions")
        .select("*,profiles:profiles!mentions_actor_profile_id_fkey(*)")
        .eq("mentioned_profile_id", me.id)
        .order("created_at", { ascending: false })
        .limit(limit),
    );
    return [
      ...likes.map((x) => ({ ...x, kind: "like" as const })),
      ...comments.map((x) => ({ ...x, kind: "comment" as const })),
      ...follows.map((x) => ({ ...x, kind: "follow" as const })),
      ...mentionRows.map((x) => ({ ...x, kind: "mention" as const })),
    ]
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, limit);
  }, [me.id, limit]);
  useEffect(() => {
    const channel = db()
      .channel("activity-" + me.id)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "post_likes" },
        () => activity.reload(),
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "post_comments" },
        () => activity.reload(),
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "follows",
          filter: "following_id=eq." + me.id,
        },
        () => activity.reload(),
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "mentions",
          filter: "mentioned_profile_id=eq." + me.id,
        },
        () => activity.reload(),
      )
      .subscribe((status) => setLive(status === "SUBSCRIBED"));
    return () => {
      void db().removeChannel(channel);
    };
  }, [me.id]);
  return (
    <main className="activity-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">CONEXIONES QUE CUENTAN</span>
          <h1>Lo que pasa a tu alrededor.</h1>
          <p>Likes, comentarios, menciones @usuario y nuevos compañeros.</p>
        </div>
        {live && (
          <span className="pill blue" role="status">
            <span className="live-dot" aria-hidden="true" /> En vivo
          </span>
        )}
      </div>
      {activity.loading ? (
        <ActivitySkeleton />
      ) : activity.data?.length ? (
        <div className="activity-list">
          {activity.data.map((a, i) => (
            <div
              className="activity-item"
              key={a.kind + "-" + ("id" in a && a.id ? a.id : i)}
            >
              <Avatar profile={a.profiles || null} />
              <div>
                {a.profiles ? (
                  <Link to={"/u/" + a.profiles.username}>
                    <strong>{a.profiles.full_name}</strong>
                  </Link>
                ) : (
                  <strong className="inline-mark">
                    Confesión Anónima <ShiroMark size={15} />
                  </strong>
                )}
                <p>
                  {a.kind === "like"
                    ? "le dio me gusta a tu recuerdo."
                    : a.kind === "comment"
                      ? "comentó en tu publicación."
                      : a.kind === "mention"
                        ? a.source_kind === "comment"
                          ? "te mencionó en un comentario."
                          : "te mencionó en una publicación."
                        : "empezó a seguirte."}
                </p>
                <small>{timeAgo(a.created_at)}</small>
              </div>
              <span className={"activity-badge kind-" + a.kind} aria-hidden="true">
                {a.kind === "like" ? (
                  <Heart size={18} />
                ) : a.kind === "comment" ? (
                  <MessageCircle size={18} />
                ) : a.kind === "mention" ? (
                  <AtSign size={18} />
                ) : (
                  <UserPlus size={18} />
                )}
              </span>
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
        Para preservar el anonimato, las menciones en confesiones anónimas no
        revelan la identidad de su autor.
      </p>
    </main>
  );
}
export function Staff() {
  const [tab, setTab] = useState<
    "reports" | "accounts" | "incidents" | "audit"
  >("reports");
  const [sanctionView, setSanctionView] = useState<"active" | "history">(
    "active",
  );
  const [logFilter, setLogFilter] = useState("");
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const [author, setAuthor] = useState("");
  const [term, setTerm] = useState("");
  const [sanctionTarget, setSanctionTarget] = useState<string | null>(null);
  const [badgeTarget, setBadgeTarget] = useState<string | null>(null);

  const metrics = useLoad(async () => {
    const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
    const [profilesRes, postsRes, pendingReportsRes, openIncidents] =
      await Promise.all([
        db()
          .from("profiles")
          .select("*", { count: "exact", head: true })
          .eq("accepted_ic_rules", true),
        db()
          .from("posts")
          .select("*", { count: "exact", head: true })
          .gte("created_at", weekAgo),
        db()
          .from("reports")
          .select("*", { count: "exact", head: true })
          .eq("status", "pending"),
        result(db().rpc("count_incidents")) as Promise<number>,
      ]);
    return {
      activeProfiles: profilesRes.count || 0,
      weeklyPosts: postsRes.count || 0,
      pendingReports: pendingReportsRes.count || 0,
      openIncidents: Number(openIncidents || 0),
    };
  }, []);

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
  const sanctions = useLoad(
    async () =>
      (await result(
        db()
          .from("sanctions")
          .select("*,target:profiles!sanctions_profile_id_fkey(username,full_name)")
          .order("created_at", { ascending: false })
          .limit(100),
      )) as Array<
        Sanction & { target: { username: string; full_name: string } | null }
      >,
    [],
  );
  const logs = useLoad(
    async () =>
      await result(
        db()
          .from("moderation_log")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(60),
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
      metrics.reload();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  async function applySanction(
    profileId: string,
    e: React.FormEvent<HTMLFormElement>,
  ) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const kind = String(f.get("kind"));
    const reason = String(f.get("reason") || "").trim();
    const hoursRaw = String(f.get("hours") || "").trim();
    const hours = hoursRaw ? Number(hoursRaw) : null;
    setBusy(true);
    setError(undefined);
    try {
      await result(
        db().rpc("apply_sanction", {
          p_profile: profileId,
          p_kind: kind,
          p_reason: reason,
          p_hours: hours ?? undefined,
        }),
      );
      setSanctionTarget(null);
      sanctions.reload();
      logs.reload();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }
  async function revokeSanction(id: string) {
    setBusy(true);
    setError(undefined);
    try {
      await result(db().rpc("revoke_sanction", { p_sanction: id }));
      sanctions.reload();
      logs.reload();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }
  async function toggleNewsEditor(profileId: string, nextValue: boolean) {
    setBusy(true);
    setError(undefined);
    try {
      await result(
        db().rpc("set_news_editor", {
          p_profile: profileId,
          p_value: nextValue,
        }),
      );
      people.reload();
      logs.reload();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }
  async function grantBadge(
    profileId: string,
    e: React.FormEvent<HTMLFormElement>,
  ) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const presetCode = String(f.get("preset") || badgePresets[0].code);
    const preset =
      badgePresets.find((b) => b.code === presetCode) || badgePresets[0];
    const note = String(f.get("note") || "").trim();
    setBusy(true);
    setError(undefined);
    try {
      await result(
        db().rpc("award_badge", {
          p_profile: profileId,
          p_code: preset.code,
          p_label: preset.label,
          p_icon: preset.icon,
          p_note: note,
        }),
      );
      setBadgeTarget(null);
      logs.reload();
    } catch (err) {
      setError(err);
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
  const activeSanctions = (sanctions.data || []).filter((s) =>
    isSanctionActive(s),
  );
  const historySanctions = (sanctions.data || []).filter(
    (s) => !isSanctionActive(s),
  );
  const shownSanctions =
    sanctionView === "active" ? activeSanctions : historySanctions;
  const filteredLogs = (logs.data || []).filter((l) =>
    !logFilter.trim()
      ? true
      : l.action.toLowerCase().includes(logFilter.trim().toLowerCase()),
  );

  return (
    <main className="staff-page">
      <span className="eyebrow">
        <ShieldCheck size={16} /> CENTRO STAFF · SHIROGANE ACADEMY
      </span>
      <h1>Cuidemos la academia.</h1>
      <p>
        Panel de operación, métricas en vivo y acciones auditadas reservadas al
        staff.
      </p>

      <section className="staff-metrics" aria-label="Resumen de la academia">
        <div className="metric-card">
          <small>Personajes activos</small>
          <strong>{metrics.data?.activeProfiles ?? "—"}</strong>
        </div>
        <div className="metric-card">
          <small>Publicaciones (7 días)</small>
          <strong>{metrics.data?.weeklyPosts ?? "—"}</strong>
        </div>
        <div className="metric-card">
          <small>Reportes pendientes</small>
          <strong>{metrics.data?.pendingReports ?? "—"}</strong>
        </div>
        <div className="metric-card">
          <small>Incidencias abiertas</small>
          <strong>{metrics.data?.openIncidents ?? "—"}</strong>
        </div>
      </section>

      <div
        className="explore-mode staff-tabs"
        role="tablist"
        aria-label="Secciones del panel staff"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "reports"}
          className={tab === "reports" ? "" : "secondary"}
          onClick={() => setTab("reports")}
        >
          <Flag size={15} /> Reportes ({reports.data?.length ?? 0})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "accounts"}
          className={tab === "accounts" ? "" : "secondary"}
          onClick={() => setTab("accounts")}
        >
          <Gavel size={15} /> Cuentas y Sanciones ({activeSanctions.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "incidents"}
          className={tab === "incidents" ? "" : "secondary"}
          onClick={() => setTab("incidents")}
        >
          <AlertTriangle size={15} /> Incidencias (
          {metrics.data?.openIncidents ?? 0})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "audit"}
          className={tab === "audit" ? "" : "secondary"}
          onClick={() => setTab("audit")}
        >
          <ClipboardList size={15} /> Auditoría
        </button>
      </div>

      <ErrorBox error={error || metrics.error} />
      {author && (
        <p className="private-notice" role="status">
          {author}
        </p>
      )}

      {tab === "reports" && (
        <section>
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
        </section>
      )}

      {tab === "accounts" && (
        <section>
          <h2>Cuentas, insignias y estudiante destacado</h2>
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
              <div className="staff-person-row">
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
                  {p.role === "student" && (
                    <button
                      className="secondary"
                      disabled={busy}
                      onClick={() => toggleNewsEditor(p.id, !p.is_news_editor)}
                    >
                      <Newspaper size={14} />{" "}
                      {p.is_news_editor ? "Quitar editor" : "Editor News"}
                    </button>
                  )}
                  <button
                    className="secondary"
                    disabled={busy}
                    onClick={() =>
                      setBadgeTarget(badgeTarget === p.id ? null : p.id)
                    }
                  >
                    <Award size={14} />{" "}
                    {badgeTarget === p.id ? "Cerrar" : "Insignia"}
                  </button>
                  {p.role !== "staff" && (
                    <button
                      className="danger"
                      disabled={busy}
                      onClick={() =>
                        setSanctionTarget(sanctionTarget === p.id ? null : p.id)
                      }
                    >
                      <Gavel size={15} />{" "}
                      {sanctionTarget === p.id ? "Cancelar" : "Sancionar"}
                    </button>
                  )}
                </div>
              </div>
              {badgeTarget === p.id && (
                <form
                  className="report-form"
                  onSubmit={(e) => grantBadge(p.id, e)}
                >
                  <div className="form-row">
                    <label>
                      Insignia IC
                      <select name="preset" defaultValue={badgePresets[0].code}>
                        {badgePresets.map((b) => (
                          <option key={b.code} value={b.code}>
                            {b.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Nota (opcional)
                      <input
                        name="note"
                        maxLength={160}
                        placeholder="Motivo del reconocimiento IC"
                      />
                    </label>
                  </div>
                  <button disabled={busy}>Otorgar insignia</button>
                </form>
              )}
              {sanctionTarget === p.id && (
                <form
                  className="report-form"
                  onSubmit={(e) => applySanction(p.id, e)}
                >
                  <div className="form-row">
                    <label>
                      Tipo de sanción
                      <select name="kind" defaultValue="warning">
                        <option value="warning">Advertencia</option>
                        <option value="mute">
                          Silencio (no puede interactuar)
                        </option>
                        <option value="suspend">
                          Suspensión (bloquea acceso)
                        </option>
                      </select>
                    </label>
                    <label>
                      Duración en horas (opcional)
                      <input
                        name="hours"
                        type="number"
                        min={1}
                        max={8760}
                        placeholder="Vacío = indefinida"
                      />
                    </label>
                  </div>
                  <label>
                    Motivo (visible para el usuario)
                    <textarea
                      name="reason"
                      required
                      minLength={5}
                      maxLength={500}
                      placeholder="Describe el motivo de la sanción según las normas IC/OOC…"
                    />
                  </label>
                  <button className="danger" disabled={busy}>
                    Aplicar sanción
                  </button>
                </form>
              )}
            </section>
          ))}
          <ErrorBox error={people.error} />

          <div className="staff-person-row" style={{ marginTop: 24 }}>
            <h2>Registro de sanciones</h2>
            <div className="hashtag-chips">
              <button
                type="button"
                className={"chip " + (sanctionView === "active" ? "active" : "")}
                onClick={() => setSanctionView("active")}
              >
                Activas ({activeSanctions.length})
              </button>
              <button
                type="button"
                className={
                  "chip " + (sanctionView === "history" ? "active" : "")
                }
                onClick={() => setSanctionView("history")}
              >
                Historial revocadas/expiradas ({historySanctions.length})
              </button>
            </div>
          </div>
          {sanctions.loading ? (
            <Loading />
          ) : shownSanctions.length ? (
            shownSanctions.map((s) => (
              <section className="report-card" key={s.id}>
                <div className="staff-person-row">
                  <div>
                    <span className="pill">{sanctionLabels[s.kind]}</span>{" "}
                    {s.revoked_at && (
                      <span className="pill blue">Revocada</span>
                    )}{" "}
                    <strong>@{s.target?.username || s.profile_id}</strong>
                    {s.target?.full_name ? " · " + s.target.full_name : ""}
                  </div>
                  {sanctionView === "active" && (
                    <button
                      className="secondary"
                      disabled={busy}
                      onClick={() => revokeSanction(s.id)}
                    >
                      Revocar
                    </button>
                  )}
                </div>
                <p>{s.reason}</p>
                <small>
                  Aplicada: {new Date(s.created_at).toLocaleString("es")} ·{" "}
                  {s.revoked_at
                    ? "Revocada: " + new Date(s.revoked_at).toLocaleString("es")
                    : s.expires_at
                      ? "Expira: " + new Date(s.expires_at).toLocaleString("es")
                      : "Indefinida"}
                </small>
              </section>
            ))
          ) : (
            <Empty>
              {sanctionView === "active"
                ? "No hay sanciones activas."
                : "Todavía no hay sanciones revocadas o expiradas."}
            </Empty>
          )}
          <ErrorBox error={sanctions.error} />
        </section>
      )}

      {tab === "incidents" && <IncidentsPanel />}

      {tab === "audit" && (
        <section>
          <h2>Auditoría de moderación</h2>
          <label>
            Filtrar por acción
            <input
              value={logFilter}
              onChange={(e) => setLogFilter(e.target.value)}
              placeholder="Ej: sanction, delete, verify, feature, group…"
              maxLength={40}
            />
          </label>
          {logs.loading ? (
            <Loading />
          ) : filteredLogs.length ? (
            filteredLogs.map((l) => (
              <p className="log-row" key={l.id}>
                <strong>{l.action}</strong> · {l.target_id}
                <small>{new Date(l.created_at).toLocaleString("es")}</small>
              </p>
            ))
          ) : (
            <Empty>No hay registros de auditoría que coincidan.</Empty>
          )}
          <ErrorBox error={logs.error} />
        </section>
      )}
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
