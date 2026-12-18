import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  UsersRound,
  Plus,
  Hash,
  Clock,
  Search,
  Trash2,
  CheckCircle2,
  Compass,
  CalendarDays,
  Shield,
} from "lucide-react";
import { db, result } from "../lib/supabase";
import {
  canManageGroups,
  normalizeHashtag,
  type AcademyGroup,
  type Profile,
} from "../lib/domain";
import { Empty, ErrorBox, Loading, Person, Toast, useLoad } from "./ui";

type DirectoryItem = {
  key: string;
  official: AcademyGroup | null;
  name: string;
  kind: "club" | "gang";
  description: string;
  hashtag: string;
  meetingInfo: string;
  members: Profile[];
};

export default function ClubsPage({
  me,
  refresh,
}: {
  me: Profile;
  refresh: () => Promise<void>;
}) {
  const [kindFilter, setKindFilter] = useState<"all" | "club" | "gang">("all");
  const [search, setSearch] = useState("");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [toast, setToast] = useState("");

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 2400);
  }

  const data = useLoad(async () => {
    const [groups, profiles] = await Promise.all([
      result(
        db()
          .from("academy_groups")
          .select("*,leader:profiles!academy_groups_leader_profile_id_fkey(*)")
          .order("name", { ascending: true })
          .limit(100),
      ) as Promise<AcademyGroup[]>,
      result(
        db()
          .from("profiles")
          .select("*")
          .eq("accepted_ic_rules", true)
          .order("full_name", { ascending: true })
          .limit(300),
      ) as Promise<Profile[]>,
    ]);
    return { groups, profiles };
  }, []);

  const directory = useMemo<DirectoryItem[]>(() => {
    const groups = data.data?.groups || [];
    const profiles = data.data?.profiles || [];
    const byKey = new Map<string, DirectoryItem>();

    for (const g of groups) {
      const k = g.kind + ":" + g.name.trim().toLowerCase();
      byKey.set(k, {
        key: k,
        official: g,
        name: g.name,
        kind: g.kind,
        description: g.description,
        hashtag: g.hashtag,
        meetingInfo: g.meeting_info,
        members: [],
      });
    }

    for (const p of profiles) {
      const clubName = p.club?.trim();
      if (clubName) {
        const k = "club:" + clubName.toLowerCase();
        if (!byKey.has(k)) {
          byKey.set(k, {
            key: k,
            official: null,
            name: clubName,
            kind: "club",
            description:
              "Agrupación estudiantil activa en Shirogane Academy.",
            hashtag: normalizeHashtag(clubName),
            meetingInfo: "",
            members: [],
          });
        }
        byKey.get(k)!.members.push(p);
      }
      const gangName = p.gang?.trim();
      if (gangName) {
        const k = "gang:" + gangName.toLowerCase();
        if (!byKey.has(k)) {
          byKey.set(k, {
            key: k,
            official: null,
            name: gangName,
            kind: "gang",
            description: "Pandilla IC mencionada en los perfiles del campus.",
            hashtag: normalizeHashtag(gangName),
            meetingInfo: "",
            members: [],
          });
        }
        byKey.get(k)!.members.push(p);
      }
    }

    return [...byKey.values()].sort((a, b) => {
      if (Boolean(a.official) !== Boolean(b.official))
        return a.official ? -1 : 1;
      if (b.members.length !== a.members.length)
        return b.members.length - a.members.length;
      return a.name.localeCompare(b.name, "es");
    });
  }, [data.data]);

  const filtered = directory.filter((item) => {
    if (kindFilter !== "all" && item.kind !== kindFilter) return false;
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      item.name.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.hashtag.toLowerCase().includes(q)
    );
  });

  const selected = directory.find((d) => d.key === selectedKey) || null;
  const isManager = canManageGroups(me);

  async function saveGroup(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(undefined);
    try {
      await result(
        db().rpc("save_academy_group", {
          p_id: undefined,
          p_slug: String(f.get("slug") || "").trim(),
          p_name: String(f.get("name") || "").trim(),
          p_kind: String(f.get("kind") || "club"),
          p_description: String(f.get("description") || "").trim(),
          p_hashtag: String(f.get("hashtag") || "").trim(),
          p_meeting_info: String(f.get("meeting_info") || "").trim(),
          p_leader: undefined,
        }),
      );
      setCreating(false);
      data.reload();
      showToast("Ficha oficial creada en el directorio.");
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  async function removeGroup(id: string) {
    setBusy(true);
    setError(undefined);
    try {
      await result(db().rpc("delete_academy_group", { p_id: id }));
      setSelectedKey(null);
      data.reload();
      showToast("Ficha oficial retirada.");
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  async function joinInProfile(item: DirectoryItem) {
    setBusy(true);
    setError(undefined);
    try {
      const payload =
        item.kind === "club" ? { club: item.name } : { gang: item.name };
      await result(db().from("profiles").update(payload).eq("id", me.id));
      await refresh();
      data.reload();
      showToast(
        item.kind === "club"
          ? `Ahora figuras en el club "${item.name}".`
          : `Ahora figuras en la pandilla "${item.name}".`,
      );
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="campus-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">
            <UsersRound size={15} /> DIRECTORIO IC · SHIROGANE ACADEMY
          </span>
          <h1>Clubes y pandillas</h1>
          <p>
            Descubre las agrupaciones de la academia, sus integrantes IC y sus
            recuerdos publicados.
          </p>
        </div>
        <div className="action-row">
          <Link to="/events" className="button secondary">
            <CalendarDays size={16} /> Ver eventos IC
          </Link>
          {isManager && (
            <button type="button" onClick={() => setCreating(!creating)}>
              <Plus size={16} />{" "}
              {creating ? "Cancelar" : "Nueva ficha oficial"}
            </button>
          )}
        </div>
      </div>

      <div className="campus-toolbar">
        <label className="search">
          <Search size={18} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar club, pandilla o #hashtag…"
            aria-label="Buscar clubes o pandillas"
            maxLength={60}
          />
        </label>
        <div
          className="explore-mode"
          role="tablist"
          aria-label="Filtrar por tipo de agrupación"
        >
          <button
            type="button"
            role="tab"
            aria-selected={kindFilter === "all"}
            className={kindFilter === "all" ? "" : "secondary"}
            onClick={() => setKindFilter("all")}
          >
            Todos
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={kindFilter === "club"}
            className={kindFilter === "club" ? "" : "secondary"}
            onClick={() => setKindFilter("club")}
          >
            Clubes
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={kindFilter === "gang"}
            className={kindFilter === "gang" ? "" : "secondary"}
            onClick={() => setKindFilter("gang")}
          >
            Pandillas
          </button>
        </div>
      </div>

      <ErrorBox error={error || data.error} />

      {creating && isManager && (
        <form className="profile-edit" onSubmit={saveGroup}>
          <h2>Registrar club o pandilla oficial</h2>
          <div className="form-row">
            <label>
              Nombre
              <input
                name="name"
                required
                minLength={2}
                maxLength={60}
                placeholder="Club de Fotografía"
              />
            </label>
            <label>
              Tipo
              <select name="kind" defaultValue="club">
                <option value="club">Club escolar</option>
                <option value="gang">Pandilla IC</option>
              </select>
            </label>
          </div>
          <div className="form-row">
            <label>
              Hashtag oficial (opcional)
              <input
                name="hashtag"
                maxLength={40}
                placeholder="Clubes"
              />
            </label>
            <label>
              Horario o sede (opcional)
              <input
                name="meeting_info"
                maxLength={120}
                placeholder="Martes y jueves · 16:00 · Aula 2-B"
              />
            </label>
          </div>
          <label>
            Descripción IC
            <textarea
              name="description"
              maxLength={500}
              rows={3}
              placeholder="Actividad del club, requisitos IC y ambiente…"
            />
          </label>
          <button disabled={busy}>
            {busy ? "Guardando…" : "Publicar ficha"}
          </button>
        </form>
      )}

      {selected && (
        <section className="group-detail-card">
          <div className="staff-person-row">
            <div>
              <div className="tags">
                <span className={"pill " + (selected.kind === "club" ? "blue" : "")}>
                  {selected.kind === "club" ? "Club escolar" : "Pandilla IC"}
                </span>
                {selected.official && (
                  <span className="pill">
                    <Shield size={13} /> Ficha oficial
                  </span>
                )}
              </div>
              <h2>{selected.name}</h2>
            </div>
            <div className="action-row">
              <button
                type="button"
                className="secondary"
                onClick={() => setSelectedKey(null)}
              >
                Cerrar ficha
              </button>
            </div>
          </div>

          {selected.description && <p>{selected.description}</p>}

          <div className="group-meta-row">
            {selected.meetingInfo && (
              <span className="pill blue">
                <Clock size={13} /> {selected.meetingInfo}
              </span>
            )}
            {selected.hashtag && (
              <Link
                to={"/explore?tag=" + encodeURIComponent(selected.hashtag)}
                className="pill"
              >
                <Hash size={13} /> #{selected.hashtag}
              </Link>
            )}
          </div>

          <div className="action-row">
            {((selected.kind === "club" &&
              me.club.trim().toLowerCase() === selected.name.toLowerCase()) ||
              (selected.kind === "gang" &&
                (me.gang || "").trim().toLowerCase() ===
                  selected.name.toLowerCase())) ? (
              <span className="pill blue">
                <CheckCircle2 size={14} /> Ya perteneces a este grupo
              </span>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => void joinInProfile(selected)}
              >
                Unirme en mi perfil
              </button>
            )}
            <Link
              className="button secondary"
              to={
                selected.hashtag
                  ? "/explore?tag=" + encodeURIComponent(selected.hashtag)
                  : "/explore"
              }
            >
              <Compass size={15} /> Ver publicaciones
            </Link>
            {selected.official && me.role === "staff" && (
              <button
                type="button"
                className="danger"
                disabled={busy}
                onClick={() => void removeGroup(selected.official!.id)}
              >
                <Trash2 size={15} /> Retirar ficha
              </button>
            )}
          </div>

          <h3>Integrantes ({selected.members.length})</h3>
          {selected.members.length ? (
            <div className="group-members-grid">
              {selected.members.map((member) => (
                <Person key={member.id} profile={member} />
              ))}
            </div>
          ) : (
            <Empty>
              Aún no hay personajes con este grupo en su ficha de perfil.
            </Empty>
          )}
        </section>
      )}

      {data.loading ? (
        <Loading />
      ) : filtered.length ? (
        <div className="news-grid">
          {filtered.map((item) => (
            <article key={item.key} className="news-card group-card">
              <div className="news-card-body">
                <div className="tags">
                  <span className={"pill " + (item.kind === "club" ? "blue" : "")}>
                    {item.kind === "club" ? "Club" : "Pandilla"}
                  </span>
                  {item.official && <span className="pill">Oficial</span>}
                </div>
                <h3>{item.name}</h3>
                <p>
                  {item.description ||
                    "Agrupación estudiantil activa dentro de la academia."}
                </p>
                {item.meetingInfo && (
                  <small className="group-meta-line">
                    <Clock size={12} /> {item.meetingInfo}
                  </small>
                )}
                <div className="staff-person-row">
                  <small>
                    {item.members.length}{" "}
                    {item.members.length === 1 ? "integrante" : "integrantes"}
                  </small>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => setSelectedKey(item.key)}
                  >
                    Ver ficha →
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <Empty>
          Todavía no hay clubes ni pandillas registrados que coincidan con tu
          búsqueda.
        </Empty>
      )}

      <Toast message={toast} />
    </main>
  );
}
