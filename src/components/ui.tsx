import { BadgeCheck, LoaderCircle, Wind, X } from "lucide-react";
import { Link } from "react-router-dom";
import type { Profile } from "../lib/domain";
import { useEffect, useState, type ReactNode } from "react";

export function ShiroMark({
  size = 18,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={"shiro-mark " + className}
      aria-hidden="true"
    >
      <path d="M12 2.5v2" />
      <path d="M7.5 11.5a4.5 4.5 0 0 1 9 0c0 1.4-.45 2.4-1.2 3.1H8.7c-.75-.7-1.2-1.7-1.2-3.1Z" />
      <path d="M12 14.6v2.2" />
      <path d="M10.2 17h3.6l-.5 4.5-1.3-.9-1.3.9-.5-4.5Z" />
    </svg>
  );
}

export function Avatar({
  profile,
  size = 42,
}: {
  profile?: Pick<Profile, "full_name" | "avatar_url" | "username"> | null;
  size?: number;
}) {
  const name = profile?.full_name || profile?.username || "SH";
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
export function FeedSkeleton({ count = 2 }: { count?: number }) {
  return (
    <div className="skeleton-stack" role="status" aria-label="Cargando publicaciones">
      {Array.from({ length: count }).map((_, i) => (
        <div className="post-card skeleton-card" key={i} aria-hidden="true">
          <div className="post-header">
            <div className="person">
              <span className="skeleton sk-circle" />
              <div className="sk-lines">
                <span className="skeleton sk-line w-36" />
                <span className="skeleton sk-line w-24" />
              </div>
            </div>
          </div>
          <div className="skeleton sk-media" />
          <div className="post-body">
            <span className="skeleton sk-line w-28" />
            <span className="skeleton sk-line w-85" />
            <span className="skeleton sk-line w-60" />
          </div>
        </div>
      ))}
    </div>
  );
}
export function ProfileSkeleton() {
  return (
    <div className="profile-page" role="status" aria-label="Cargando perfil">
      <div className="profile-header">
        <span className="skeleton sk-avatar-lg" aria-hidden="true" />
        <div className="sk-lines" style={{ flex: 1 }}>
          <span className="skeleton sk-line w-24" />
          <span className="skeleton sk-line w-48" />
          <span className="skeleton sk-line w-60" />
        </div>
      </div>
      <div className="photo-grid" aria-hidden="true">
        {Array.from({ length: 6 }).map((_, i) => (
          <span className="skeleton sk-tile" key={i} />
        ))}
      </div>
    </div>
  );
}
export function ActivitySkeleton() {
  return (
    <div className="activity-list" role="status" aria-label="Cargando actividad">
      {Array.from({ length: 5 }).map((_, i) => (
        <div className="activity-item" key={i} aria-hidden="true">
          <span className="skeleton sk-circle" />
          <div className="sk-lines" style={{ flex: 1 }}>
            <span className="skeleton sk-line w-48" />
            <span className="skeleton sk-line w-28" />
          </div>
        </div>
      ))}
    </div>
  );
}
export function Toast({ message }: { message: string }) {
  return message ? (
    <div className="toast" role="status" aria-live="polite">
      {message}
    </div>
  ) : null;
}
export function ImageLightbox({
  src,
  alt,
  onClose,
}: {
  src: string;
  alt: string;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div
      className="lightbox-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Vista ampliada de fotografía"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="lightbox-content">
        <button
          type="button"
          className="lightbox-close"
          onClick={onClose}
          aria-label="Cerrar vista ampliada"
        >
          <X size={20} />
        </button>
        <img className="lightbox-img" src={src} alt={alt} />
        {alt && <p className="lightbox-caption">{alt}</p>}
      </div>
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
