import { requestError } from "./errors";
import { db } from "./client";
export { db, configured, supabase } from "./client";
import { captureIncident } from "./incidents";
import type { IncidentOperation } from "./incident-data";
export async function result<
  T extends { data: unknown; error: { message: string } | null },
>(
  request: PromiseLike<T>,
  operation: IncidentOperation = "database",
): Promise<NonNullable<T["data"]>> {
  let response: T;
  try {
    response = await request;
  } catch (error) {
    const reference = await captureIncident(error, operation);
    if (reference && error instanceof Error)
      Object.assign(error, { incidentId: reference });
    throw error;
  }
  const { data, error } = response;
  if (error) {
    const normalized = await requestError(error);
    const reference = await captureIncident(
      {
        message: normalized.message,
        stack: normalized.stack,
        code: "code" in error ? error.code : undefined,
        context: "context" in error ? error.context : undefined,
      },
      operation,
    );
    if (reference) Object.assign(normalized, { incidentId: reference });
    throw normalized;
  }
  return data as NonNullable<T["data"]>;
}
export async function uploadImage(file: File) {
  const reserve = await result(
    db().functions.invoke("media", {
      body: { action: "reserve", size: file.size, mime: file.type },
    }),
    "image_reserve",
  );
  try {
    const uploaded = await fetch(reserve.upload_url, {
      method: "PUT",
      headers: { "Content-Type": file.type },
      body: file,
    });
    if (!uploaded.ok) throw new Error("No se pudo subir la imagen.");
  } catch (error) {
    const reference = await captureIncident(error, "image_upload");
    if (reference && error instanceof Error)
      Object.assign(error, { incidentId: reference });
    throw error;
  }
  await result(
    db().functions.invoke("media", {
      body: { action: "finalize", id: reserve.id },
    }),
    "image_finalize",
  );
  return reserve.id as string;
}
