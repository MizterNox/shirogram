/** Preserve useful server messages carried by Supabase FunctionsHttpError. */
export async function requestError(error: {
  message: string;
  context?: unknown;
}): Promise<Error> {
  if (error.context instanceof Response) {
    try {
      const body: unknown = await error.context.clone().json();
      if (
        body &&
        typeof body === "object" &&
        "error" in body &&
        typeof body.error === "string" &&
        body.error.trim()
      )
        return new Error(body.error);
    } catch {
      /* Non-JSON proxy/network responses retain the original message. */
    }
  }
  return new Error(error.message);
}
