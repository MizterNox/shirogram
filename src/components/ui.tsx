import { BadgeCheck, LoaderCircle, Wind } from "lucide-react";
import { Link } from "react-router-dom";
import type { Profile } from "../lib/domain";
import { useEffect, useState, type ReactNode } from "react";
export function Avatar({
  profile,
  size = 42,
}: {
  profile?: Pick<Profile, "full_name" | "avatar_url" | "username"> | null;
  size?: number;
}) {
  const name = profile?.full_name || profile?.username || "🎐";
  return (
    <span
      className="avatar"
      style={{ width: size, height: size, minWidth: size }}
    >
      {profile?.avatar_url ? (
        <img src={profile.avatar_url} alt={name} />
      ) : (
        name.slice(0, 2).toUpperCase()
      )}
    </span>
  );
}
export function Name({ profile }: { profile: Profile }) {
  return (
    <span className="name">
      {profile.full_name || profile.username}
      {profile.is_verified && (
        <BadgeCheck
          size={16}
          className="verified"
          aria-label="Cuenta verificada"
        />
      )}
    </span>
  );
}
export function Person({ profile }: { profile: Profile }) {
  return (
    <Link className="person" to={"/u/" + profile.username}>
      <Avatar profile={profile} />
      <span>
        <Name profile={profile} />
        <small>@{profile.username}</small>
      </span>
    </Link>
  );
}
export function Loading() {
  return (
    <div className="empty" role="status">
      <LoaderCircle className="spin" /> Cargando…
    </div>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="empty">
      <Wind size={30} />
      <p>{children}</p>
    </div>
  );
}
export function ErrorBox({ error }: { error: unknown }) {
  return error ? (
    <p className="error" role="alert">
      {error instanceof Error ? error.message : String(error)}
      {typeof error === "object" &&
        error !== null &&
        "incidentId" in error &&
        typeof error.incidentId === "string" && (
          <>
            <br />
            Código de incidencia: <code>{error.incidentId}</code>
          </>
        )}
    </p>
  ) : null;
}
export function useLoad<T>(loader: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<unknown>();
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(undefined);
    loader()
      .then((d) => {
        if (active) setData(d);
      })
      .catch((e) => {
        if (active) setError(e);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [...deps, version]);
  return {
    data,
    error,
    loading,
    reload: () => setVersion((v) => v + 1),
    setData,
  };
}
