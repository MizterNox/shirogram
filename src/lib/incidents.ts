import { supabase } from "./client";
import { incidentData, type IncidentOperation } from "./incident-data";
const recent = new Map<string, { time: number; id: string | null }>();
export async function captureIncident(
  error: unknown,
  operation: IncidentOperation = "database",
): Promise<string | null> {
  if (!supabase || typeof window === "undefined") return null;
  const payload = incidentData(error, window.location.pathname, operation);
  if (!payload) return null;
  try {
    const send = async () => {
      const {
        data: { session },
      } = await supabase!.auth.getSession();
      if (!session) return null;
      const key = session.user.id + JSON.stringify(payload);
      const previous = recent.get(key);
      if (previous && Date.now() - previous.time < 60000) return previous.id;
      if (recent.size > 100) recent.clear();
      recent.set(key, { time: Date.now(), id: null });
      // Direct RPC: never call result(), preventing recursive error reporting.
      const { data, error: reportError } = await supabase!.rpc(
        "report_incident",
        payload,
      );
      const id = !reportError && typeof data === "string" ? data : null;
      recent.set(key, { time: Date.now(), id });
      return id;
    };
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        send(),
        new Promise<null>((resolve) => {
          timeout = setTimeout(() => resolve(null), 1200);
        }),
      ]);
    } finally {
      clearTimeout(timeout);
    }
  } catch {
    return null;
  }
}
