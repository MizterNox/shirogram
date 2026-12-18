import { useEffect, useRef, useState } from "react";
import { Hash, AtSign } from "lucide-react";
import { db, result } from "../lib/supabase";
import {
  applyTokenSuggestion,
  detectTokenTrigger,
  officialHashtags,
  type Profile,
  type TokenTrigger,
} from "../lib/domain";
import { Avatar } from "./ui";

type SuggestionItem =
  | { kind: "#"; value: string; label: string }
  | { kind: "@"; value: string; label: string; profile: Profile };

export default function AutocompleteField({
  as = "input",
  name,
  value,
  onChange,
  placeholder,
  maxLength,
  rows,
  required,
  disabled,
  ariaLabel,
}: {
  as?: "input" | "textarea";
  name?: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  maxLength?: number;
  rows?: number;
  required?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  const inputRef = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const [trigger, setTrigger] = useState<TokenTrigger | null>(null);
  const [items, setItems] = useState<SuggestionItem[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(0);

  useEffect(() => {
    if (!trigger) {
      setItems([]);
      return;
    }
    if (trigger.kind === "#") {
      const q = trigger.query.toLowerCase();
      const matched = officialHashtags
        .filter((tag) => tag.toLowerCase().includes(q))
        .slice(0, 6)
        .map((tag) => ({
          kind: "#" as const,
          value: tag,
          label: "#" + tag,
        }));
      setItems(matched);
      setSelectedIdx(0);
      return;
    }
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const safe = trigger.query.replace(/[^a-zA-Z0-9_]/g, "");
        let q = db().from("profiles").select("*").limit(6);
        if (safe) {
          q = q.or(
            "username.ilike.%" + safe + "%,full_name.ilike.%" + safe + "%",
          );
        } else {
          q = q.order("created_at", { ascending: false });
        }
        const rows = (await result(q)) as Profile[];
        if (!active) return;
        setItems(
          rows.map((p) => ({
            kind: "@" as const,
            value: p.username,
            label: p.full_name,
            profile: p,
          })),
        );
        setSelectedIdx(0);
      } catch {
        if (active) setItems([]);
      }
    }, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [trigger?.kind, trigger?.query]);

  function updateTrigger(nextVal: string, cursor: number) {
    setTrigger(detectTokenTrigger(nextVal, cursor));
  }

  function pick(item: SuggestionItem) {
    if (!trigger) return;
    const { nextText, nextCursor } = applyTokenSuggestion(
      value,
      trigger,
      item.value,
    );
    onChange(nextText);
    setTrigger(null);
    setItems([]);
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(nextCursor, nextCursor);
      }
    });
  }

  function handleKeyDown(
    e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) {
    if (!items.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIdx((i) => (i + 1) % items.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIdx((i) => (i - 1 + items.length) % items.length);
    } else if (e.key === "Enter" || e.key === "Tab") {
      if (trigger) {
        e.preventDefault();
        pick(items[selectedIdx] || items[0]);
      }
    } else if (e.key === "Escape") {
      setTrigger(null);
      setItems([]);
    }
  }

  const commonProps = {
    ref: inputRef,
    name,
    value,
    placeholder,
    maxLength,
    required,
    disabled,
    "aria-label": ariaLabel,
    autoComplete: "off",
    onChange: (
      e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => {
      const next = e.target.value;
      onChange(next);
      updateTrigger(next, e.target.selectionStart ?? next.length);
    },
    onKeyUp: (
      e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => {
      if (["ArrowDown", "ArrowUp", "Enter", "Tab", "Escape"].includes(e.key))
        return;
      const el = e.currentTarget;
      updateTrigger(el.value, el.selectionStart ?? el.value.length);
    },
    onKeyDown: handleKeyDown,
    onBlur: () => {
      setTimeout(() => {
        setTrigger(null);
        setItems([]);
      }, 160);
    },
  };

  return (
    <div className="autocomplete-wrap">
      {as === "textarea" ? (
        <textarea {...commonProps} rows={rows} />
      ) : (
        <input {...commonProps} />
      )}
      {items.length > 0 && (
        <div
          className="autocomplete-menu"
          role="listbox"
          aria-label="Sugerencias de menciones y hashtags"
        >
          {items.map((item, idx) => (
            <button
              key={item.kind + item.value}
              type="button"
              role="option"
              aria-selected={idx === selectedIdx}
              className={
                "autocomplete-item " + (idx === selectedIdx ? "active" : "")
              }
              onMouseDown={(e) => {
                e.preventDefault();
                pick(item);
              }}
            >
              {item.kind === "@" ? (
                <>
                  <Avatar profile={item.profile} size={24} />
                  <span>
                    <strong>{item.profile.full_name}</strong>
                    <small>
                      <AtSign size={11} />
                      {item.profile.username}
                    </small>
                  </span>
                </>
              ) : (
                <>
                  <span className="autocomplete-hash">
                    <Hash size={14} />
                  </span>
                  <span>
                    <strong>{item.label}</strong>
                    <small>Hashtag oficial</small>
                  </span>
                </>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
