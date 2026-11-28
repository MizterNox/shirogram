import { createClient } from "../../node_modules/@supabase/supabase-js/dist/index.mjs";

const client = createClient(
  "https://hfizymxlkyanxuhezpta.supabase.co",
  "sb_publishable_bz12YgjUZgdDUXEvfozjzg_yJVTpWnf",
  { auth: { flowType: "pkce" } },
);
const element = (id) => document.getElementById(id);
let signedUrl;
let fixture;
let expiresAt;
let mediaId;
let timer;
const {
  data: { session },
} = await client.auth.getSession();
if (session) {
  const { data: id, error } = await client.rpc("my_profile_id");
  const { data: profile } = error
    ? { data: null }
    : await client.from("profiles").select("username").eq("id", id).single();
  element("identity").textContent = profile
    ? "Sesión del personaje: @" + profile.username
    : "Sesión sin personaje disponible";
  element("reserve").disabled = !profile;
  element("foreign").disabled = !profile;
  element("reads").disabled = !profile;
} else element("identity").textContent = "Sin sesión local";

element("login").onclick = async () => {
  await client.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: location.origin + "/auth/callback",
      queryParams: { prompt: "select_account" },
    },
  });
};
element("logout").onclick = async () => {
  await client.auth.signOut({ scope: "local" });
  location.assign("/");
};

element("reserve").onclick = async () => {
  element("reserve").disabled = true;
  try {
    const image = await fetch("/fixture.jpg");
    if (!image.ok) throw Error("fixture");
    fixture = await image.arrayBuffer();
    const { data, error } = await client.functions.invoke("media", {
      body: { action: "reserve", size: fixture.byteLength, mime: "image/jpeg" },
    });
    if (error) throw Error("reserve");
    const url = new URL(data.upload_url);
    if (
      url.protocol !== "https:" ||
      url.hostname !==
        "1ef6af2ea42e04515bdb4b4eca493c12.r2.cloudflarestorage.com"
    )
      throw Error("unexpected upload host");
    signedUrl = url.href;
    mediaId = data.id;
    const date = url.searchParams.get("X-Amz-Date");
    const duration = Number(url.searchParams.get("X-Amz-Expires"));
    if (!/^\d{8}T\d{6}Z$/.test(date) || duration !== 300)
      throw Error("expiry configuration");
    const iso = date.replace(
      /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/,
      "$1-$2-$3T$4:$5:$6Z",
    );
    expiresAt = Date.parse(iso) + duration * 1000 + 5000;
    const uploaded = await fetch(signedUrl, {
      method: "PUT",
      headers: { "Content-Type": "image/jpeg" },
      body: fixture,
    });
    if (!uploaded.ok) throw Error("initial PUT HTTP " + uploaded.status);
    const update = () => {
      const left = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
      element("owner-result").textContent =
        "ID técnico: " +
        mediaId +
        "\nPUT inicial: HTTP " +
        uploaded.status +
        "\nVigencia firmada: 300 segundos\nEspera restante: " +
        left +
        " segundos";
      if (left === 0) {
        element("expiry").disabled = false;
        clearInterval(timer);
      }
    };
    update();
    timer = setInterval(update, 1000);
  } catch {
    element("owner-result").textContent =
      "Falló la preparación técnica. No se muestran credenciales ni URLs.";
  }
};
element("expiry").onclick = async () => {
  element("expiry").disabled = true;
  try {
    if (!signedUrl || Date.now() < expiresAt) throw Error("not expired");
    // Same-machine endpoint avoids browser restrictions on reading R2 errors.
    // It accepts only expired staging URLs, never Supabase session credentials.
    const checked = await fetch("/verify-expired", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ expiredUrl: signedUrl }),
    });
    if (!checked.ok) throw Error("local check rejected");
    const response = await checked.json();
    const expired = response.expired === true;
    element("owner-result").textContent =
      "ID técnico: " +
      mediaId +
      "\nPUT inicial: aprobado\nPUT tras caducidad: HTTP " +
      response.status +
      "\nR2 identifica caducidad: " +
      expired +
      "\nResultado: " +
      (expired ? "APROBADO" : "REVISAR");
  } catch {
    element("owner-result").textContent =
      "No se pudo comprobar la caducidad. Conservar ID técnico para limpieza.";
  }
};
element("reads").onclick = async () => {
  element("reads").disabled = true;
  try {
    const times = [];
    let rows = 0;
    for (let round = 0; round < 3; round++) {
      const results = await Promise.allSettled(
        Array.from({ length: 2 }, async () => {
          const started = performance.now();
          const { data, error } = await client
            .from("posts")
            .select("id,created_at")
            .order("created_at", { ascending: false })
            .limit(10)
            .abortSignal(AbortSignal.timeout(15000));
          if (error || !Array.isArray(data)) throw Error("read failed");
          rows += data.length;
          return performance.now() - started;
        }),
      );
      for (const result of results) {
        if (result.status !== "fulfilled") throw Error("read failed");
        times.push(result.value);
      }
      if (round < 2) await new Promise((resolve) => setTimeout(resolve, 500));
    }
    times.sort((a, b) => a - b);
    element("reads-result").textContent = JSON.stringify({
      passed: true,
      samples: 6,
      concurrency: 2,
      rowsRead: rows,
      minMs: Math.round(times[0]),
      medianMs: Math.round((times[2] + times[3]) / 2),
      maxMs: Math.round(times[5]),
      capacityEstimate: false,
    });
  } catch {
    element("reads-result").textContent =
      "Lectura autenticada no aprobada; no se reintenta ni se aumenta carga";
  }
};

element("foreign").onclick = async () => {
  const id = element("foreign-id").value.trim();
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)
  ) {
    element("foreign-result").textContent = "Introduce un UUID técnico válido";
    return;
  }
  element("foreign").disabled = true;
  try {
    const { error } = await client.functions.invoke("media", {
      body: { action: "finalize", id },
    });
    const response = error?.context;
    const body = response instanceof Response ? await response.json() : null;
    const passed =
      response?.status === 403 && body?.error === "Imagen no autorizada";
    element("foreign-result").textContent =
      "ID técnico: " +
      id +
      "\nHTTP: " +
      (response?.status ?? "sin rechazo HTTP") +
      "\nResultado: " +
      (passed ? "APROBADO · imagen ajena rechazada" : "REVISAR");
  } catch {
    element("foreign-result").textContent =
      "Fallo de transporte; no cuenta como rechazo de propiedad aprobado";
  }
};
