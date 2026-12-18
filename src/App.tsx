import { lazy, Suspense, useEffect, useState } from "react";
import {
  Link,
  NavLink,
  Route,
  Routes,
  useNavigate,
  useLocation,
} from "react-router-dom";
import {
  Home,
  Compass,
  SquarePlus,
  Heart,
  UserRound,
  ShieldCheck,
  LogOut,
  Wind,
  Search,
  ArrowUpRight,
  MessageSquare,
  Newspaper,
  BookOpen,
  UsersRound,
  CalendarDays,
  Moon,
  Sun,
  Menu,
  X,
  FileText,
} from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import { configured, db, result, supabase } from "./lib/supabase";
import {
  isReady,
  isSanctionActive,
  RULES_VERSION,
  sanctionLabels,
  type Profile,
  type Sanction,
  type ThemeMode,
} from "./lib/domain";
import { RulesContent, RulesPage } from "./components/RulesContent";
import {
  ServiceInformation,
  ServiceLinks,
} from "./components/ServiceInformation";
import { IncidentAlert } from "./components/IncidentsPanel";
import { Avatar, ErrorBox, Loading, ShiroMark } from "./components/ui";
import {
  Feed,
  Explore,
  Activity,
  ProfilePage,
  PostDetailPage,
  Publish,
  Staff,
} from "./pages";
const DirectPage = lazy(() => import("./components/DirectPage"));
const NewsPage = lazy(() => import("./components/NewsPage"));
const YearbookPage = lazy(() => import("./components/YearbookPage"));
const ClubsPage = lazy(() => import("./components/ClubsPage"));
const EventsPage = lazy(() => import("./components/EventsPage"));
export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [sanctions, setSanctions] = useState<Sanction[]>([]);
  const [unread, setUnread] = useState<{ direct: number; activity: number }>({
    direct: 0,
    activity: 0,
  });
  const [loading, setLoading] = useState(configured);
  const [signingOut, setSigningOut] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return window.localStorage.getItem("shirogram-theme") === "night"
        ? "night"
        : "light";
    } catch {
      return "light";
    }
  });
  const [error, setError] = useState<unknown>();
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem("shirogram-theme", theme);
    } catch {
      // Sin almacenamiento local disponible
    }
  }, [theme]);
  function toggleTheme() {
    setTheme((prev) => (prev === "night" ? "light" : "night"));
  }
  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      const { error: signOutError } = await db().auth.signOut();
      if (signOutError) {
        await db().auth.signOut({ scope: "local" });
      }
    } catch {
      try {
        await db().auth.signOut({ scope: "local" });
      } catch {
        // Limpia el estado local para no dejar al usuario atrapado
      }
    } finally {
      setSession(null);
      setProfile(null);
      setSanctions([]);
      setError(undefined);
      setSigningOut(false);
      void navigate("/", { replace: true });
    }
  }
  async function refresh() {
    try {
      const id = await result(db().rpc("my_profile_id"));
      const p = await result(
        db().from("profiles").select("*").eq("id", id).single(),
      );
      setProfile(p as Profile);
      const { data: sRows } = await db()
        .from("sanctions")
        .select("*")
        .eq("profile_id", id)
        .is("revoked_at", null)
        .order("created_at", { ascending: false })
        .limit(10);
      setSanctions(((sRows || []) as Sanction[]).filter((s) => isSanctionActive(s)));
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          setError(error);
          setLoading(false);
        }
        setSession(data.session);
        if (!data.session) setLoading(false);
      })
      .catch((e) => {
        if (active) {
          setError(e);
          setLoading(false);
        }
      });
    const { data } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      if (!s) {
        setProfile(null);
        setLoading(false);
      }
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);
  async function refreshUnread() {
    try {
      const counts = (await result(db().rpc("get_unread_counts"))) as {
        direct?: number;
        activity?: number;
      } | null;
      setUnread({
        direct: Number(counts?.direct || 0),
        activity: Number(counts?.activity || 0),
      });
    } catch {
      // Silencioso para no interrumpir navegación
    }
  }
  useEffect(() => {
    if (!profile || !isReady(profile)) return;
    void refreshUnread();
    const channel = db()
      .channel("unread-badges-" + profile.id)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "direct_messages" },
        () => void refreshUnread(),
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "post_likes" },
        () => void refreshUnread(),
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "post_comments" },
        () => void refreshUnread(),
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "follows",
          filter: "following_id=eq." + profile.id,
        },
        () => void refreshUnread(),
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "mentions",
          filter: "mentioned_profile_id=eq." + profile.id,
        },
        () => void refreshUnread(),
      )
      .subscribe();
    return () => {
      void db().removeChannel(channel);
    };
  }, [profile?.id, profile?.accepted_ic_rules, profile?.rules_version]);
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileMenuOpen]);
  useEffect(() => {
    if (session) {
      setLoading(true);
      void refresh();
    }
  }, [session?.user.id]);
  if (location.pathname === "/rules") return <RulesPage />;
  if (location.pathname === "/privacy")
    return <ServiceInformation kind="privacy" />;
  if (location.pathname === "/terms")
    return <ServiceInformation kind="terms" />;
  if (!configured) return <Welcome setup />;
  if (loading) return <Loading />;
  if (!session) return <Welcome />;
  if (error)
    return (
      <main className="auth-card">
        <ErrorBox error={error} />
        <button
          onClick={() => {
            setError(undefined);
            void refresh();
          }}
        >
          Reintentar
        </button>
        <button
          className="secondary"
          disabled={signingOut}
          onClick={() => void handleSignOut()}
        >
          <LogOut size={16} /> {signingOut ? "Saliendo…" : "Cerrar sesión"}
        </button>
      </main>
    );
  if (!isReady(profile))
    return (
      <Onboarding
        profile={profile}
        done={refresh}
        onSignOut={handleSignOut}
        signingOut={signingOut}
      />
    );
  if (!profile) return <Loading />;
  const activeSuspend = sanctions.find((s) => s.kind === "suspend");
  if (activeSuspend)
    return (
      <main className="auth-card">
        <span className="eyebrow">CUENTA SUSPENDIDA · SHIROGANE ACADEMY</span>
        <h1>Tu acceso está suspendido temporalmente.</h1>
        <p className="error">
          <strong>Motivo:</strong> {activeSuspend.reason}
        </p>
        <p className="hint">
          {activeSuspend.expires_at
            ? "Vence: " + new Date(activeSuspend.expires_at).toLocaleString("es")
            : "Duración: indefinida hasta revisión del staff."}
        </p>
        <button
          className="secondary"
          disabled={signingOut}
          onClick={() => void handleSignOut()}
        >
          <LogOut size={16} /> {signingOut ? "Saliendo…" : "Cerrar sesión"}
        </button>
      </main>
    );
  const activeNotice =
    sanctions.find((s) => s.kind === "mute") ||
    sanctions.find((s) => s.kind === "warning");
  const nav = [
    { to: "/", label: "Inicio", icon: Home, badge: 0 },
    { to: "/explore", label: "Explorar", icon: Compass, badge: 0 },
    { to: "/publish", label: "Publicar", icon: SquarePlus, badge: 0 },
    { to: "/direct", label: "Direct", icon: MessageSquare, badge: unread.direct },
    { to: "/activity", label: "Actividad", icon: Heart, badge: unread.activity },
    { to: "/u/" + profile.username, label: "Perfil", icon: UserRound, badge: 0 },
  ];
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link to="/" className="brand">
          shirogram<span>SHIROGANE ACADEMY</span>
        </Link>
        <nav aria-label="Navegación principal">
          {nav.map(({ to, label, icon: Icon, badge }) => (
            <NavLink key={to} to={to} end={to === "/"}>
              <Icon size={23} />
              <span>{label}</span>
              {badge > 0 && (
                <span
                  className="nav-badge"
                  aria-label={`${badge} sin leer en ${label}`}
                >
                  {badge > 99 ? "99+" : badge}
                </span>
              )}
            </NavLink>
          ))}
          <NavLink to="/news">
            <Newspaper size={22} />
            <span>Shirogane News</span>
          </NavLink>
          <NavLink to="/yearbook">
            <BookOpen size={22} />
            <span>Anuario</span>
          </NavLink>
          <NavLink to="/clubs">
            <UsersRound size={22} />
            <span>Clubes</span>
          </NavLink>
          <NavLink to="/events">
            <CalendarDays size={22} />
            <span>Eventos</span>
          </NavLink>
          {profile.role === "staff" && (
            <NavLink to="/staff">
              <ShieldCheck />
              <span>Panel staff</span>
            </NavLink>
          )}
        </nav>
        <div className="sidebar-bottom">
          <div className="campus-note">
            <Wind />
            <strong>Tu historia empieza aquí.</strong>
            <p>
              Un momento, un recuerdo,
              <br />
              una vida en Shirogane.
            </p>
          </div>
          <Link className="person" to={"/u/" + profile.username}>
            <Avatar profile={profile} />
            <span>
              <strong>{profile.full_name}</strong>
              <small>@{profile.username}</small>
            </span>
          </Link>
          <div className="sidebar-actions">
            <button
              type="button"
              className="theme-toggle"
              onClick={toggleTheme}
              aria-pressed={theme === "night"}
              aria-label={
                theme === "night"
                  ? "Cambiar a modo claro"
                  : "Cambiar a modo noche"
              }
            >
              {theme === "night" ? <Sun size={16} /> : <Moon size={16} />}
              {theme === "night" ? "Modo claro" : "Noche en Shirogane"}
            </button>
            <button
              type="button"
              className="signout"
              disabled={signingOut}
              onClick={() => void handleSignOut()}
            >
              <LogOut size={17} /> {signingOut ? "Saliendo…" : "Cerrar sesión"}
            </button>
          </div>
        </div>
      </aside>
      <div className="main-column">
        {profile.role === "staff" && <IncidentAlert />}
        {activeNotice && (
          <div className="sanction-banner" role="status">
            <strong>{sanctionLabels[activeNotice.kind]} activa:</strong>{" "}
            {activeNotice.reason}
            {activeNotice.expires_at && (
              <small>
                {" "}
                · Hasta{" "}
                {new Date(activeNotice.expires_at).toLocaleString("es")}
              </small>
            )}
          </div>
        )}
        <header className="mobile-header">
          <Link to="/" className="brand brand-inline">
            shirogram <ShiroMark size={19} />
          </Link>
          <Link to="/explore" aria-label="Buscar">
            <Search size={20} />
          </Link>
          <button
            type="button"
            className="icon-button mobile-menu-btn"
            aria-label="Abrir menú"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen(true)}
          >
            <Menu size={21} />
          </button>
        </header>
        {mobileMenuOpen && (
          <div
            className="mobile-drawer-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Menú de Shirogram"
            onClick={(e) => {
              if (e.target === e.currentTarget) setMobileMenuOpen(false);
            }}
          >
            <div className="mobile-drawer">
              <div className="staff-person-row">
                <Link
                  className="person"
                  to={"/u/" + profile.username}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <Avatar profile={profile} size={40} />
                  <span>
                    <strong>{profile.full_name}</strong>
                    <small>@{profile.username}</small>
                  </span>
                </Link>
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Cerrar menú"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <X size={20} />
                </button>
              </div>
              <nav className="mobile-drawer-links" aria-label="Más secciones">
                <NavLink to="/news" onClick={() => setMobileMenuOpen(false)}>
                  <Newspaper size={19} /> Shirogane News
                </NavLink>
                <NavLink
                  to="/yearbook"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <BookOpen size={19} /> Anuario Digital
                </NavLink>
                <NavLink to="/clubs" onClick={() => setMobileMenuOpen(false)}>
                  <UsersRound size={19} /> Clubes y Pandillas
                </NavLink>
                <NavLink to="/events" onClick={() => setMobileMenuOpen(false)}>
                  <CalendarDays size={19} /> Eventos IC
                </NavLink>
                <Link to="/rules" onClick={() => setMobileMenuOpen(false)}>
                  <FileText size={19} /> Normas IC/OOC
                </Link>
                {profile.role === "staff" && (
                  <NavLink to="/staff" onClick={() => setMobileMenuOpen(false)}>
                    <ShieldCheck size={19} /> Panel Staff
                  </NavLink>
                )}
              </nav>
              <div className="sidebar-actions">
                <button
                  type="button"
                  className="theme-toggle"
                  onClick={toggleTheme}
                  aria-pressed={theme === "night"}
                >
                  {theme === "night" ? <Sun size={16} /> : <Moon size={16} />}
                  {theme === "night" ? "Modo claro" : "Noche en Shirogane"}
                </button>
                <button
                  type="button"
                  className="signout"
                  disabled={signingOut}
                  onClick={() => void handleSignOut()}
                >
                  <LogOut size={17} />{" "}
                  {signingOut ? "Saliendo…" : "Cerrar sesión"}
                </button>
              </div>
            </div>
          </div>
        )}
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/" element={<Feed me={profile} />} />
            <Route path="/p/:postId" element={<PostDetailPage me={profile} />} />
            <Route path="/explore" element={<Explore me={profile} />} />
            <Route path="/publish" element={<Publish me={profile} />} />
            <Route
              path="/direct"
              element={<DirectPage me={profile} onRead={refreshUnread} />}
            />
            <Route
              path="/direct/:conversationId"
              element={<DirectPage me={profile} onRead={refreshUnread} />}
            />
            <Route path="/news" element={<NewsPage me={profile} />} />
            <Route path="/news/:articleId" element={<NewsPage me={profile} />} />
            <Route path="/yearbook" element={<YearbookPage me={profile} />} />
            <Route
              path="/clubs"
              element={<ClubsPage me={profile} refresh={refresh} />}
            />
            <Route path="/events" element={<EventsPage me={profile} />} />
            <Route
              path="/activity"
              element={<Activity me={profile} onRead={refreshUnread} />}
            />
            <Route
              path="/u/:username"
              element={
                <ProfilePage
                  me={profile}
                  refresh={refresh}
                  onSignOut={handleSignOut}
                  signingOut={signingOut}
                />
              }
            />
            <Route
              path="/staff"
              element={
                profile.role === "staff" ? (
                  <Staff />
                ) : (
                  <p className="error">Acceso exclusivo para staff.</p>
                )
              }
            />
            <Route path="/auth/callback" element={<RedirectHome />} />
            <Route
              path="*"
              element={
                <div className="empty">
                  Esta página no existe. <Link to="/">Volver al inicio</Link>
                </div>
              }
            />
          </Routes>
        </Suspense>
      </div>
      <nav className="mobile-nav" aria-label="Navegación móvil">
        {nav.map(({ to, label, icon: Icon, badge }) => (
          <NavLink key={to} to={to} end={to === "/"} aria-label={label}>
            <span className="mobile-nav-icon">
              <Icon />
              {badge > 0 && (
                <span className="mobile-badge" aria-hidden="true">
                  {badge > 9 ? "9+" : badge}
                </span>
              )}
            </span>
            <span>{label}</span>
          </NavLink>
        ))}
        {profile.role === "staff" && (
          <NavLink to="/staff" aria-label="Staff">
            <ShieldCheck />
            <span>Staff</span>
          </NavLink>
        )}
      </nav>
    </div>
  );
}
function RedirectHome() {
  const navigate = useNavigate();
  useEffect(() => {
    void navigate("/", { replace: true });
  }, []);
  return <Loading />;
}
function Welcome({ setup = false }: { setup?: boolean }) {
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  async function login(provider: "google" | "discord") {
    setBusy(true);
    try {
      await result(
        db().auth.signInWithOAuth({
          provider,
          options: {
            redirectTo: window.location.origin + "/auth/callback",
            ...(provider === "google"
              ? { queryParams: { prompt: "select_account" } }
              : {}),
          },
        }),
      );
    } catch (e) {
      setError(e);
      setBusy(false);
    }
  }
  return (
    <div className="welcome">
      <div className="welcome-art">
        <span className="eyebrow">SHIROGANE ACADEMY · COMMUNITY</span>
        <div className="wind-symbol">
          <ShiroMark size={72} />
        </div>
        <h1>
          Los pequeños momentos.
          <br />
          <em>Las grandes historias.</em>
        </h1>
        <p>
          El rincón de la academia donde tu personaje
          <br />
          comparte su mundo.
        </p>
        <span className="art-bottom">日々の思い出 · RECUERDOS DE CADA DÍA</span>
      </div>
      <main className="welcome-form">
        <div className="welcome-mobile-hero" aria-hidden="true">
          <ShiroMark size={26} />
          <span>SHIROGANE ACADEMY</span>
        </div>
        <div className="brand">
          shirogram<span>UNA VIDA EN SHIROGANE</span>
        </div>
        <span className="pill">Tu academia, más cerca</span>
        <h2>
          Bienvenido a tu
          <br />
          próximo recuerdo.
        </h2>
        <p>
          Entra, encuentra a tu gente y comparte lo que hace especial tu día en
          la academia.
        </p>
        {setup ? (
          <div className="setup">
            <strong>Proyecto preparado para conectar</strong>
            <p>
              Configura VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en tu entorno
              y reinicia la aplicación.
            </p>
            <small>
              Los accesos sociales estarán disponibles cuando conectes Supabase.
            </small>
          </div>
        ) : (
          <>
            <button disabled={busy} onClick={() => login("discord")}>
              Continuar con Discord <ArrowUpRight size={17} />
            </button>
            <button
              className="secondary"
              disabled={busy}
              onClick={() => login("google")}
            >
              Continuar con Google <ArrowUpRight size={17} />
            </button>
          </>
        )}
        <ErrorBox error={error} />
        <small className="disclaimer">
          Una comunidad de roleplay. Las publicaciones pertenecen a personajes
          ficticios y acontecimientos IC.
        </small>
        <footer>
          <ServiceLinks />
          HECHO PARA SHIROGANE ACADEMY <Wind size={15} />
        </footer>
      </main>
    </div>
  );
}
function Onboarding({
  done,
  profile,
  onSignOut,
  signingOut,
}: {
  done: () => Promise<void>;
  profile: Profile | null;
  onSignOut: () => Promise<void>;
  signingOut: boolean;
}) {
  const [accept, setAccept] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    const f = new FormData(e.currentTarget);
    try {
      await result(
        db().rpc("complete_onboarding", {
          p_username: String(f.get("username") || "").toLowerCase(),
          p_name: String(f.get("name") || ""),
          p_age: Number(f.get("age")),
          p_course: String(f.get("course") || ""),
          p_accept: accept,
          p_rules_version: RULES_VERSION,
        }),
      );
      await done();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth-card">
      <div className="brand brand-inline">
        shirogram <ShiroMark size={22} />
      </div>
      <h1>Tu historia, tu personaje.</h1>
      <p>
        {profile?.accepted_ic_rules
          ? "Actualizamos las normas oficiales. Revisa y acepta la nueva versión para continuar; los datos de tu personaje se conservan."
          : "Completa tu identidad en Shirogane Academy."}
      </p>
      <form onSubmit={submit}>
        <label>
          Nombre de usuario
          <input
            name="username"
            pattern="[a-zA-Z0-9_]{3,24}"
            required
            minLength={3}
            maxLength={24}
            defaultValue={profile?.accepted_ic_rules ? profile.username : ""}
          />
        </label>
        <label>
          Nombre del personaje
          <input
            name="name"
            required
            maxLength={60}
            defaultValue={profile?.full_name || ""}
          />
        </label>
        <div className="form-row">
          <label>
            Edad del personaje
            <input
              name="age"
              type="number"
              min={12}
              max={99}
              required
              defaultValue={profile?.character_age || ""}
            />
          </label>
          <label>
            Curso
            <input
              name="course"
              placeholder="2-B"
              required
              maxLength={60}
              defaultValue={profile?.grade_course || ""}
            />
          </label>
        </div>
        <RulesContent />
        <label className="check">
          <input
            type="checkbox"
            checked={accept}
            onChange={(e) => setAccept(e.target.checked)}
            required
          />{" "}
          Acepto estas normas y comprendo la distinción IC/OOC.
        </label>
        <ErrorBox error={error} />
        <button disabled={!accept || busy}>
          {busy ? "Guardando…" : "Entrar a la academia"}
        </button>
      </form>
      <button
        type="button"
        className="signout"
        disabled={signingOut}
        onClick={() => void onSignOut()}
      >
        <LogOut size={16} /> {signingOut ? "Saliendo…" : "Cerrar sesión"}
      </button>
    </main>
  );
}
