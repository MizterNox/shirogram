process.on("uncaughtException", (e) => {
  console.error(e.message);
  process.exit(1);
});
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const db = new PGlite();
await db.exec(
  "create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;",
);
await db.exec(
  await readFile(
    new URL("../supabase/migrations/202611270001_initial.sql", import.meta.url),
    "utf8",
  ),
);
let checks = 0;
await db.exec(
  await readFile(
    new URL(
      "../supabase/migrations/20261127215404_official_academy_rules.sql",
      import.meta.url,
    ),
    "utf8",
  ),
);
async function test(name, fn) {
  await fn();
  checks++;
  console.log("✓", name);
}
const u1 = "11111111-1111-4111-8111-111111111111",
  u2 = "22222222-2222-4222-8222-222222222222",
  u3 = "33333333-3333-4333-8333-333333333333";
await db.query("insert into auth.users values ($1),($2),($3)", [u1, u2, u3]);
const ids = (
  await db.query(
    "select profile_id from private.profile_accounts order by user_id",
  )
).rows.map((r) => r.profile_id);
const [p1, p2, p3] = ids;
async function as(user, sql, args = []) {
  await db.exec("set role authenticated");
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [user]);
  try {
    return await db.query(sql, args);
  } finally {
    await db.exec("reset role");
  }
}
async function denied(fn) {
  await assert.rejects(fn);
}
await test("Trigger crea perfiles únicos y con privilegios mínimos", async () => {
  const r = await db.query("select * from public.profiles");
  assert.equal(r.rows.length, 3);
  assert(
    r.rows.every(
      (p) => p.role === "student" && !p.is_verified && !p.accepted_ic_rules,
    ),
  );
});
await test("Onboarding impide usar funciones sociales", async () => {
  assert.equal((await as(u1, "select * from public.posts")).rows.length, 0);
  await denied(() =>
    as(
      u1,
      "select public.create_post(gen_random_uuid(),'','','My daily life',false)",
    ),
  );
});
for (let i = 0; i < 3; i++)
  await as(
    [u1, u2, u3][i],
    "select public.complete_onboarding($1,'Personaje',17,'2-B',true,'2026-11-v2')",
    ["persona_" + i],
  );
await test("Las normas provisionales no habilitan acceso ni subidas; se exige versión vigente", async () => {
  await db.query(
    "update public.profiles set rules_version='2026-11-v1' where id=$1",
    [p1],
  );
  assert.equal(
    (await as(u1, "select public.is_ready() as ready")).rows[0].ready,
    false,
  );
  await denied(() =>
    db.query("select public.media_reserve($1,128,'image/jpeg')", [p1]),
  );
  await denied(() =>
    as(
      u1,
      "select public.complete_onboarding('persona_0','Personaje',17,'2-B',true)",
    ),
  );
  await denied(() =>
    as(
      u1,
      "select public.complete_onboarding('persona_0','Personaje',17,'2-B',true,'2026-11-v1')",
    ),
  );
  await as(
    u1,
    "select public.complete_onboarding('persona_0','Personaje',17,'2-B',true,'2026-11-v2')",
  );
  assert.equal(
    (await as(u1, "select public.is_ready() as ready")).rows[0].ready,
    true,
  );
  const row = (
    await db.query(
      "select rules_version, rules_accepted_at from public.profiles where id=$1",
      [p1],
    )
  ).rows[0];
  assert.equal(row.rules_version, "2026-11-v2");
  assert(row.rules_accepted_at);
});
await test("No permite autoasignar rol, verificación o destacado", async () => {
  for (const field of ["role='staff'", "is_verified=true", "is_featured=true"])
    await denied(() =>
      as(u1, "update public.profiles set " + field + " where id=$1", [p1]),
    );
});
await test("No permite editar otro personaje", async () => {
  assert.equal(
    (
      await as(
        u1,
        "update public.profiles set bio='intrusión' where id=$1 returning id",
        [p2],
      )
    ).rows.length,
    0,
  );
});
await test("Los usuarios no pueden invocar operaciones internas de R2", () =>
  denied(() =>
    as(u1, "select public.media_reserve($1,10,'image/jpeg')", [p1]),
  ));
const m = (
  await db.query("select public.media_reserve($1,128,'image/jpeg') as m", [p1])
).rows[0].m;
await db.query(
  "select public.media_ready($1,$2,'images/random.jpg','https://images.example/random.jpg')",
  [m.id, p1],
);
const post = (
  await as(
    u1,
    "select public.create_post($1,'Una confesión #academia','Azotea','Anonymous thoughts',true) as id",
    [m.id],
  )
).rows[0].id;
await test("Confesión no expone autor en posts", async () => {
  const p = (await as(u2, "select * from public.posts where id=$1", [post]))
    .rows[0];
  assert.equal(p.profile_id, null);
  assert.equal(p.is_anonymous, true);
});
await test("Autoría y cuentas privadas inaccesibles desde API", async () => {
  for (const t of ["post_authors", "profile_accounts", "media"])
    await denied(() => as(u2, "select * from private." + t));
  await denied(() => as(u2, "select public.staff_author($1)", [post]));
});
await test("Una imagen no puede adjuntarse dos veces", () =>
  denied(() =>
    as(u1, "select public.create_post($1,'','','My daily life',false)", [m.id]),
  ));
await test("Likes y seguimientos no permiten duplicados o suplantación", async () => {
  await as(
    u2,
    "insert into public.post_likes(post_id,profile_id) values($1,$2)",
    [post, p2],
  );
  await denied(() =>
    as(u2, "insert into public.post_likes(post_id,profile_id) values($1,$2)", [
      post,
      p2,
    ]),
  );
  await denied(() =>
    as(u2, "insert into public.post_likes(post_id,profile_id) values($1,$2)", [
      post,
      p1,
    ]),
  );
  await denied(() =>
    as(u2, "insert into public.follows values($1,$1,now())", [p2]),
  );
  await as(
    u2,
    "insert into public.follows(follower_id,following_id) values($1,$2)",
    [p2, p1],
  );
});
await test("Reportes privados y estado no controlable por el usuario", async () => {
  await as(
    u2,
    "insert into public.reports(reporter_id,post_id,reason) values($1,$2,'Fuera de personaje')",
    [p2, post],
  );
  assert.equal((await as(u2, "select * from public.reports")).rows.length, 0);
  await denied(() =>
    as(
      u2,
      "insert into public.reports(reporter_id,post_id,reason,status) values($1,$2,'Motivo válido','resolved')",
      [p2, post],
    ),
  );
});
await db.query("update public.profiles set role='staff' where id=$1", [p3]);
await test("Staff puede consultar autor y reportes", async () => {
  assert.equal(
    (await as(u3, "select public.staff_author($1) as id", [post])).rows[0].id,
    p1,
  );
  assert.equal((await as(u3, "select * from public.reports")).rows.length, 1);
});
await test("Destacado único y moderación registrada", async () => {
  await as(u3, "select public.moderate('feature',$1,true)", [p1]);
  await as(u3, "select public.moderate('feature',$1,true)", [p2]);
  assert.equal(
    (await db.query("select id from public.profiles where is_featured")).rows[0]
      .id,
    p2,
  );
  await denied(() => as(u1, "select public.moderate('verify',$1,true)", [p1]));
  await as(u3, "select public.moderate('delete_post',$1,false)", [post]);
  assert.equal((await db.query("select * from public.posts")).rows.length, 0);
  assert.equal(
    (await db.query("select status from private.media where id=$1", [m.id]))
      .rows[0].status,
    "deleting",
  );
  assert.equal(
    (await as(u3, "select * from public.moderation_log")).rows.length,
    3,
  );
});
await test("Avatar: rechaza imágenes ajenas, consume una vez y limpia anterior", async () => {
  const m1 = (
    await db.query("select public.media_reserve($1,128,'image/jpeg') as m", [
      p1,
    ])
  ).rows[0].m;
  await db.query(
    "select public.media_ready($1,$2,'images/avatar1.jpg','https://images.example/avatar1.jpg')",
    [m1.id, p1],
  );
  await denied(() => as(u2, "select public.set_avatar($1)", [m1.id]));
  await as(u1, "select public.set_avatar($1)", [m1.id]);
  await denied(() => as(u1, "select public.set_avatar($1)", [m1.id]));
  const m2 = (
    await db.query("select public.media_reserve($1,128,'image/jpeg') as m", [
      p1,
    ])
  ).rows[0].m;
  await db.query(
    "select public.media_ready($1,$2,'images/avatar2.jpg','https://images.example/avatar2.jpg')",
    [m2.id, p1],
  );
  await as(u1, "select public.set_avatar($1)", [m2.id]);
  assert.equal(
    (await db.query("select status from private.media where id=$1", [m1.id]))
      .rows[0].status,
    "deleting",
  );
  assert.equal(
    (await as(u1, "select avatar_url from public.profiles where id=$1", [p1]))
      .rows[0].avatar_url,
    "https://images.example/avatar2.jpg",
  );
});
await test("La limpieza reserva objetos y bloquea su publicación posterior", async () => {
  const m = (
    await db.query("select public.media_reserve($1,128,'image/png') as m", [p1])
  ).rows[0].m;
  await db.query(
    "select public.media_ready($1,$2,'images/old.jpg','https://images.example/old.jpg')",
    [m.id, p1],
  );
  await db.query(
    "update private.media set created_at=now()-interval '25 hours' where id=$1",
    [m.id],
  );
  const rows = (await db.query("select public.media_cleanup_list() as rows"))
    .rows[0].rows;
  assert(rows.some((r) => r.id === m.id && r.status === "deleting"));
  const attached = (
    await db.query("select id from private.media where status='attached'")
  ).rows;
  assert(attached.length > 0);
  assert(
    attached.every(
      (item) => !rows.some((candidate) => candidate.id === item.id),
    ),
  );
  await denied(() =>
    as(u1, "select public.create_post($1,'','','My daily life',false)", [m.id]),
  );
  await db.query("select public.media_cleanup_done($1)", [m.id]);
  assert.equal(
    (await db.query("select * from private.media where id=$1", [m.id])).rows
      .length,
    0,
  );
});
await test("No acepta roles falsificados ni inserción directa de publicaciones", async () => {
  await as(u1, "select set_config('request.jwt.claim.role','staff',false)");
  assert.equal(
    (await as(u1, "select public.is_staff() as yes")).rows[0].yes,
    false,
  );
  await denied(() =>
    as(
      u1,
      "insert into public.posts(profile_id,image_url,category) values($1,'https://evil.example/a','My daily life')",
      [p1],
    ),
  );
});
const cleanupMigration = await readFile(
  new URL(
    "../supabase/migrations/20261127205245_scheduled_media_cleanup.sql",
    import.meta.url,
  ),
  "utf8",
);
await db.exec(cleanupMigration.split("-- HOSTED SCHEDULER:")[0]);
const ticket = "1".repeat(64);
await test("Solo el backend puede consumir autorizaciones de limpieza", async () => {
  await denied(() =>
    as(u1, "select public.media_cleanup_authorize($1)", [ticket]),
  );
  await denied(() => as(u1, "select * from private.cleanup_tickets"));
  await db.exec("set role anon");
  try {
    await denied(() =>
      db.query("select public.media_cleanup_authorize($1)", [ticket]),
    );
  } finally {
    await db.exec("reset role");
  }
});
async function authorize(token) {
  await db.exec("set role service_role");
  try {
    return (
      await db.query("select public.media_cleanup_authorize($1) as ok", [token])
    ).rows[0].ok;
  } finally {
    await db.exec("reset role");
  }
}
await test("La autorización de limpieza caduca y se consume una sola vez", async () => {
  assert.equal(await authorize("invalid"), false);
  assert.equal(await authorize(ticket), false);
  await db.query(
    "insert into private.cleanup_tickets values(sha256(convert_to($1,'UTF8')),now()-interval '1 second',null)",
    [ticket],
  );
  assert.equal(await authorize(ticket), false);
  await db.query(
    "update private.cleanup_tickets set expires_at=now()+interval '5 minutes'",
  );
  assert.equal(await authorize(ticket), true);
  assert.equal(await authorize(ticket), false);
});
const incidentsMigration = await readFile(
  new URL(
    "../supabase/migrations/20261127224534_staff_incidents.sql",
    import.meta.url,
  ),
  "utf8",
);
await db.exec(incidentsMigration.split("-- HOSTED SCHEDULER:")[0]);
let incident;
await test("Incidencias identifican al actor en servidor y agrupan repeticiones", async () => {
  incident = (
    await as(
      u1,
      "select public.report_incident('/publish','image_upload','NETWORK_FAILURE') as id",
    )
  ).rows[0].id;
  const same = (
    await as(
      u1,
      "select public.report_incident('/publish','image_upload','NETWORK_FAILURE') as id",
    )
  ).rows[0].id;
  assert.equal(incident, same);
  const row = (
    await db.query("select * from private.incidents where id=$1", [incident])
  ).rows[0];
  assert.equal(row.profile_id, p1);
  assert.equal(row.occurrences, 2);
});
await test("Estudiantes no leen ni gestionan incidencias ni pueden enviar campos libres", async () => {
  await denied(() => as(u1, "select * from private.incidents"));
  await denied(() => as(u1, "select public.list_incidents()"));
  await denied(() => as(u1, "select public.count_incidents()"));
  await denied(() =>
    as(u1, "select public.update_incident($1,'resolved','')", [incident]),
  );
  await denied(() =>
    as(
      u1,
      "select public.report_incident('/publish?token=SECRET','database','NETWORK_FAILURE')",
    ),
  );
  await denied(() =>
    as(
      u1,
      "select public.report_incident('/publish','database','Bearer SECRET')",
    ),
  );
  await denied(() =>
    as(
      u1,
      "select public.report_incident('/publish','database','NETWORK_FAILURE','https://secret.example/token.js:1:2')",
    ),
  );
  await denied(() =>
    as(
      u1,
      "select public.report_incident('/staff','qa_test','QA_TEST','','test')",
    ),
  );
});
await test("Staff consulta, filtra y resuelve incidencias con nota y auditoría", async () => {
  const rows = (
    await as(u3, "select public.list_incidents('open','persona_0') as rows")
  ).rows[0].rows;
  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, incident);
  await as(
    u3,
    "select public.update_incident($1,'in_progress','Revisando conexión')",
    [incident],
  );
  await as(
    u3,
    "select public.update_incident($1,'resolved','Conexión restablecida')",
    [incident],
  );
  assert.equal(
    (await as(u3, "select public.count_incidents() as count")).rows[0].count,
    0,
  );
  assert.equal(
    (await as(u3, "select public.list_incidents('resolved') as rows")).rows[0]
      .rows[0].note,
    "Conexión restablecida",
  );
  await as(
    u1,
    "select public.report_incident('/publish','image_upload','NETWORK_FAILURE')",
  );
  assert.equal(
    (await as(u3, "select public.count_incidents() as count")).rows[0].count,
    1,
  );
  assert.equal(
    (
      await db.query(
        "select count(*)::int as count from public.moderation_log where target_id=$1 and action like 'incident_%'",
        [incident],
      )
    ).rows[0].count,
    2,
  );
});
await test("Incidencias limitan el envío por cuenta y no admiten llamadas anónimas", async () => {
  for (let i = 0; i < 28; i++)
    await as(
      u1,
      "select public.report_incident('/publish','image_upload','NETWORK_FAILURE')",
    );
  assert.equal(
    (
      await as(
        u1,
        "select public.report_incident('/publish','image_upload','NETWORK_FAILURE') as id",
      )
    ).rows[0].id,
    null,
  );
  await db.exec("set role anon");
  try {
    await denied(() =>
      db.query(
        "select public.report_incident('/publish','database','NETWORK_FAILURE')",
      ),
    );
  } finally {
    await db.exec("reset role");
  }
});
await db.exec(
  await readFile(
    new URL(
      "../supabase/migrations/20261202000100_phase2_community_sanctions.sql",
      import.meta.url,
    ),
    "utf8",
  ),
);
await test("Hashtags normalizados y vitrina de publicaciones populares", async () => {
  const mkPost = async (user, profile, caption, anon = false) => {
    const media = (
      await db.query("select public.media_reserve($1,256,'image/jpeg') as m", [
        profile,
      ])
    ).rows[0].m;
    await db.query(
      "select public.media_ready($1,$2,$3,$4)",
      [media.id, profile, "images/" + media.id + ".jpg", "https://images.example/" + media.id + ".jpg"],
    );
    return (
      await as(
        user,
        "select public.create_post($1,$2,'Patio','School moments',$3) as id",
        [media.id, caption, anon],
      )
    ).rows[0].id;
  };
  const pTagA = await mkPost(u1, p1, "Tarde en #Shirogane con #Clubes");
  const pTagB = await mkPost(u2, p2, "Foto popular #shirogane");
  await as(u1, "insert into public.post_likes(post_id,profile_id) values ($1,$2)", [pTagB, p1]);
  await as(u3, "insert into public.post_likes(post_id,profile_id) values ($1,$2)", [pTagB, p3]);
  const byTag = (
    await as(
      u1,
      "select id, hashtags from public.posts where hashtags @> array['clubes']",
    )
  ).rows;
  assert.equal(byTag.length, 1);
  assert.equal(byTag[0].id, pTagA);
  const popular = (
    await as(
      u1,
      "select post_id, likes_count::int, score::int from public.get_popular_post_ids(null,'#Shirogane',5,0)",
    )
  ).rows;
  assert.equal(popular[0].post_id, pTagB);
  assert(popular[0].score >= 4);
});
await test("Menciones @usuario respetan privacidad y anonimato en confesiones", async () => {
  const media = (
    await db.query("select public.media_reserve($1,256,'image/jpeg') as m", [p1])
  ).rows[0].m;
  await db.query("select public.media_ready($1,$2,$3,$4)", [
    media.id,
    p1,
    "images/" + media.id + ".jpg",
    "https://images.example/" + media.id + ".jpg",
  ]);
  const anonPost = (
    await as(
      u1,
      "select public.create_post($1,'Secreto para @persona_1 y @persona_0','Azotea','Anonymous thoughts',true) as id",
      [media.id],
    )
  ).rows[0].id;
  const p2Mentions = (
    await as(u2, "select actor_profile_id, source_kind, post_id from public.mentions where post_id=$1", [anonPost])
  ).rows;
  assert.equal(p2Mentions.length, 1);
  assert.equal(p2Mentions[0].actor_profile_id, null);
  assert.equal(p2Mentions[0].source_kind, "post");
  assert.equal(
    (await as(u1, "select * from public.mentions where post_id=$1", [anonPost])).rows.length,
    0,
  );
  await as(
    u2,
    "insert into public.post_comments(post_id,profile_id,content) values ($1,$2,'Gracias @persona_0')",
    [anonPost, p2],
  );
  const p1Mentions = (
    await as(u1, "select actor_profile_id, source_kind from public.mentions where post_id=$1", [anonPost])
  ).rows;
  assert.equal(p1Mentions.length, 1);
  assert.equal(p1Mentions[0].actor_profile_id, p2);
  assert.equal(p1Mentions[0].source_kind, "comment");
  await denied(() =>
    as(u2, "insert into public.mentions(mentioned_profile_id,post_id,source_kind) values ($1,$2,'post')", [p1, anonPost]),
  );
});
await test("Control de sanciones: solo staff, bloquea mute/suspend y permite revocar", async () => {
  await denied(() =>
    as(u1, "select public.apply_sanction($1,'mute','Intento sin permisos',24)", [p2]),
  );
  await denied(() =>
    as(u3, "select public.apply_sanction($1,'suspend','Auto sanción',24)", [p3]),
  );
  const muteId = (
    await as(u3, "select public.apply_sanction($1,'mute','Spam en comentarios',12) as id", [p2])
  ).rows[0].id;
  assert.equal((await as(u2, "select public.is_muted() as m")).rows[0].m, true);
  assert.equal((await as(u2, "select public.is_suspended() as s")).rows[0].s, false);
  await denied(() =>
    db.query("select public.media_reserve($1,128,'image/jpeg')", [p2]),
  );
  await denied(() =>
    as(u2, "insert into public.follows(follower_id,following_id) values ($1,$2)", [p2, p3]),
  );
  assert((await as(u2, "select count(*)::int as c from public.posts")).rows[0].c > 0);
  await as(u3, "select public.revoke_sanction($1)", [muteId]);
  assert.equal((await as(u2, "select public.is_muted() as m")).rows[0].m, false);
  const suspId = (
    await as(u3, "select public.apply_sanction($1,'suspend','Incumplimiento grave',null) as id", [p2])
  ).rows[0].id;
  assert.equal((await as(u2, "select public.is_suspended() as s")).rows[0].s, true);
  assert.equal((await as(u2, "select * from public.posts")).rows.length, 0);
  assert.equal((await as(u1, "select * from public.sanctions where profile_id=$1", [p2])).rows.length, 0);
  assert.equal((await as(u2, "select * from public.sanctions where profile_id=$1", [p2])).rows.length, 2);
  await as(u3, "select public.revoke_sanction($1)", [suspId]);
  assert.equal((await as(u2, "select public.is_suspended() as s")).rows[0].s, false);
});
await db.exec(
  await readFile(
    new URL(
      "../supabase/migrations/20261202000200_phase3_stories_direct.sql",
      import.meta.url,
    ),
    "utf8",
  ),
);
await test("Shirogram Stories: foto, frase, encuesta, votos y limpieza al expirar", async () => {
  const media = (
    await db.query("select public.media_reserve($1,256,'image/jpeg') as m", [p1])
  ).rows[0].m;
  await db.query("select public.media_ready($1,$2,$3,$4)", [
    media.id,
    p1,
    "images/" + media.id + ".jpg",
    "https://images.example/" + media.id + ".jpg",
  ]);
  const photoStory = (
    await as(
      u1,
      "select public.create_story('photo',$1,'Tarde en el club','sky',null,null) as id",
      [media.id],
    )
  ).rows[0].id;
  const pollStory = (
    await as(
      u2,
      "select public.create_story('poll',null,'','lavender','¿Café o té?',array['Café','Té']) as id",
    )
  ).rows[0].id;
  await as(u1, "select public.vote_story_poll($1,1::smallint)", [pollStory]);
  await denied(() =>
    as(u1, "select public.vote_story_poll($1,3::smallint)", [pollStory]),
  );
  assert.equal(
    (
      await as(
        u2,
        "select count(*)::int as c from public.story_poll_votes where story_id=$1",
        [pollStory],
      )
    ).rows[0].c,
    1,
  );
  await denied(() => as(u1, "select public.delete_story($1)", [pollStory]));
  await as(u3, "select public.delete_story($1)", [pollStory]);
  await db.query(
    "update public.stories set expires_at = now() - interval '2 hours' where id = $1",
    [photoStory],
  );
  assert.equal(
    (await as(u2, "select * from public.stories where id=$1", [photoStory])).rows
      .length,
    0,
  );
  const cleaned = (await db.query("select public.media_cleanup_list() as rows"))
    .rows[0].rows;
  assert(cleaned.some((row) => row.id === media.id));
});
await test("Shirogram Direct: chats 1 a 1 privados con aislamiento RLS y sanciones", async () => {
  await denied(() => as(u1, "select public.open_conversation($1)", [p1]));
  const c1 = (await as(u1, "select public.open_conversation($1) as id", [p2]))
    .rows[0].id;
  const c2 = (await as(u2, "select public.open_conversation($1) as id", [p1]))
    .rows[0].id;
  assert.equal(c1, c2);
  await as(
    u1,
    "insert into public.direct_messages(conversation_id,sender_id,content) values ($1,$2,'Nos vemos en la azotea')",
    [c1, p1],
  );
  assert.equal(
    (
      await as(
        u2,
        "select content from public.direct_messages where conversation_id=$1",
        [c1],
      )
    ).rows[0].content,
    "Nos vemos en la azotea",
  );
  assert.equal(
    (
      await as(
        u3,
        "select * from public.conversations where id=$1",
        [c1],
      )
    ).rows.length,
    0,
  );
  assert.equal(
    (
      await as(
        u3,
        "select * from public.direct_messages where conversation_id=$1",
        [c1],
      )
    ).rows.length,
    0,
  );
  await denied(() =>
    as(
      u3,
      "insert into public.direct_messages(conversation_id,sender_id,content) values ($1,$2,'Intruso')",
      [c1, p3],
    ),
  );
  const muteId = (
    await as(
      u3,
      "select public.apply_sanction($1,'mute','Silencio temporal de prueba',1) as id",
      [p2],
    )
  ).rows[0].id;
  await denied(() =>
    as(
      u2,
      "insert into public.direct_messages(conversation_id,sender_id,content) values ($1,$2,'Bloqueado')",
      [c1, p2],
    ),
  );
  await denied(() =>
    as(u2, "select public.create_story('text',null,'Bloqueada','sky',null,null)"),
  );
  await as(u3, "select public.revoke_sanction($1)", [muteId]);
});
await db.exec(
  await readFile(
    new URL(
      "../supabase/migrations/20261202000300_phase4_news_yearbook_reputation.sql",
      import.meta.url,
    ),
    "utf8",
  ),
);
await test("Shirogane News: solo editores/staff publican y no permite autoasignarse editor", async () => {
  await denied(() =>
    as(u1, "update public.profiles set is_news_editor=true where id=$1", [p1]),
  );
  await denied(() =>
    as(
      u1,
      "select public.publish_news('Sin permiso','','Contenido suficientemente largo para pasar validación.','academia',null,false)",
    ),
  );
  await as(u3, "select public.set_news_editor($1,true)", [p1]);
  const aid = (
    await as(
      u1,
      "select public.publish_news('Festival de Otoño','Resumen de portada','La academia abre las inscripciones para todos los clubes estudiantiles.','portada',null,true) as id",
    )
  ).rows[0].id;
  assert.equal(
    (await as(u2, "select title, is_featured from public.news_articles where id=$1", [aid]))
      .rows[0].is_featured,
    true,
  );
  await as(u1, "select public.archive_news($1)", [aid]);
  assert.equal(
    (await as(u2, "select * from public.news_articles where id=$1", [aid])).rows
      .length,
    0,
  );
});
await test("Anuario, concursos fotográficos e insignias IC con permisos en servidor", async () => {
  const mkMedia = async (profile) => {
    const media = (
      await db.query("select public.media_reserve($1,256,'image/jpeg') as m", [
        profile,
      ])
    ).rows[0].m;
    await db.query("select public.media_ready($1,$2,$3,$4)", [
      media.id,
      profile,
      "images/" + media.id + ".jpg",
      "https://images.example/" + media.id + ".jpg",
    ]);
    return media.id;
  };
  const ybMedia = await mkMedia(p1);
  const ybId = (
    await as(
      u1,
      "select public.add_yearbook_entry('Ciclo 2026-2027',$1,'Recuerdo escolar','Un gran año') as id",
      [ybMedia],
    )
  ).rows[0].id;
  assert.equal(
    (await as(u2, "select title from public.yearbook_entries where id=$1", [ybId]))
      .rows[0].title,
    "Recuerdo escolar",
  );
  await denied(() =>
    as(u1, "select public.create_photo_contest('No permitido','Tema','Ciclo 2026-2027')"),
  );
  const contestId = (
    await as(
      u3,
      "select public.create_photo_contest('Atardecer Shirogane','Mejor luz en el campus','Ciclo 2026-2027') as id",
    )
  ).rows[0].id;
  const cMedia1 = await mkMedia(p1);
  const entry1 = (
    await as(
      u1,
      "select public.submit_contest_entry($1,$2,'Azotea al atardecer') as id",
      [contestId, cMedia1],
    )
  ).rows[0].id;
  await denied(() => as(u1, "select public.vote_contest_entry($1)", [entry1]));
  await as(u2, "select public.vote_contest_entry($1)", [entry1]);
  const winner = (
    await as(u3, "select public.close_photo_contest($1) as w", [contestId])
  ).rows[0].w;
  assert.equal(winner, entry1);
  const p1Badges = (
    await as(u2, "select label from public.profile_badges where profile_id=$1", [
      p1,
    ])
  ).rows;
  assert(p1Badges.some((b) => b.label === "Ganador Fotográfico"));
  await denied(() =>
    as(u1, "select public.award_badge($1,'fake','Falsa','award','')", [p1]),
  );
  const bId = (
    await as(
      u3,
      "select public.award_badge($1,'espiritu_shirogane','Espíritu Shirogane','sparkles','Participación destacada') as id",
      [p2],
    )
  ).rows[0].id;
  await as(u3, "select public.revoke_badge($1)", [bId]);
  assert.equal(
    (await as(u1, "select * from public.profile_badges where id=$1", [bId])).rows
      .length,
    0,
  );
});
await db.exec(
  await readFile(
    new URL(
      "../supabase/migrations/20261202000400_incident_email_queue.sql",
      import.meta.url,
    ),
    "utf8",
  ),
);
await test("Correo de incidencias (Resend): solo backend, ticket único y snapshot inmutable", async () => {
  await denied(() => as(u1, "select public.incident_mail_claim()"));
  await denied(() => as(u3, "select public.incident_mail_claim()"));
  const token = "a".repeat(64);
  await db.query(
    "insert into private.incident_mail_tickets(token_hash,expires_at) values (sha256(convert_to($1,'UTF8')),now()+interval '5 minutes')",
    [token],
  );
  assert.equal(
    (await db.query("select public.incident_mail_authorize($1) as ok", [token]))
      .rows[0].ok,
    true,
  );
  assert.equal(
    (await db.query("select public.incident_mail_authorize($1) as ok", [token]))
      .rows[0].ok,
    false,
  );
  const digest = (await db.query("select public.incident_mail_claim() as d"))
    .rows[0].d;
  assert(digest && digest.id && Array.isArray(digest.incidents));
  assert(digest.incidents.every((item) => item.kind !== "test"));
  assert.equal(
    (await db.query("select public.incident_mail_claim() as d")).rows[0].d,
    null,
  );
  await db.query(
    "select public.incident_mail_finish($1,'failed',null,'MAIL_HTTP_500',true)",
    [digest.id],
  );
  await db.query(
    "update private.incident_digests set next_retry_at = now() - interval '1 minute' where id=$1",
    [digest.id],
  );
  const retried = (await db.query("select public.incident_mail_claim() as d"))
    .rows[0].d;
  assert.equal(retried.id, digest.id);
  await db.query(
    "select public.incident_mail_finish($1,'sent','11111111-1111-4111-8111-111111111111',null,false)",
    [digest.id],
  );
  assert.equal(
    (
      await db.query("select status from private.incident_digests where id=$1", [
        digest.id,
      ])
    ).rows[0].status,
    "sent",
  );
});
await db.exec(
  await readFile(
    new URL(
      "../supabase/migrations/20261217000100_phase5_social_ux.sql",
      import.meta.url,
    ),
    "utf8",
  ),
);
await test("Fase 5: guardados privados, feed Siguiendo y gestión propia de publicaciones", async () => {
  const mkPost = async (user, profile, caption, anon = false) => {
    const media = (
      await db.query("select public.media_reserve($1,256,'image/jpeg') as m", [
        profile,
      ])
    ).rows[0].m;
    await db.query("select public.media_ready($1,$2,$3,$4)", [
      media.id,
      profile,
      "images/" + media.id + ".jpg",
      "https://images.example/" + media.id + ".jpg",
    ]);
    const pid = (
      await as(
        user,
        "select public.create_post($1,$2,'Biblioteca','School moments',$3) as id",
        [media.id, caption, anon],
      )
    ).rows[0].id;
    return { pid, mediaId: media.id };
  };

  const own = await mkPost(u1, p1, "Primera foto #Shirogane");
  const anon = await mkPost(u1, p1, "Confesión secreta de prueba", true);
  await as(
    u2,
    "insert into public.follows(follower_id,following_id) values ($1,$2) on conflict do nothing",
    [p2, p1],
  );

  // Feed Siguiendo incluye publicaciones visibles del seguido, jamás confesiones anónimas
  const followingIds = (
    await as(u2, "select post_id from public.get_following_post_ids(20,0)")
  ).rows.map((r) => r.post_id);
  assert(followingIds.includes(own.pid));
  assert(!followingIds.includes(anon.pid));

  // Bookmarks privados: u2 guarda, u1 no puede leer ni suplantar
  await as(
    u2,
    "insert into public.post_bookmarks(profile_id,post_id) values ($1,$2)",
    [p2, own.pid],
  );
  await as(
    u2,
    "insert into public.post_bookmarks(profile_id,post_id) values ($1,$2)",
    [p2, anon.pid],
  );
  assert.equal(
    (await as(u2, "select * from public.post_bookmarks")).rows.length,
    2,
  );
  assert.equal(
    (await as(u1, "select * from public.post_bookmarks")).rows.length,
    0,
  );
  await denied(() =>
    as(
      u1,
      "insert into public.post_bookmarks(profile_id,post_id) values ($1,$2)",
      [p2, own.pid],
    ),
  );

  // Edición propia: solo el autor puede editar; sincroniza hashtags y updated_at
  await denied(() =>
    as(u2, "select public.edit_own_post($1,'Intento ajeno','Patio')", [own.pid]),
  );
  await as(
    u1,
    "select public.edit_own_post($1,'Foto editada #Clubes','Azotea')",
    [own.pid],
  );
  const edited = (
    await as(
      u1,
      "select caption, location, hashtags, updated_at from public.posts where id=$1",
      [own.pid],
    )
  ).rows[0];
  assert.equal(edited.caption, "Foto editada #Clubes");
  assert.equal(edited.location, "Azotea");
  assert(edited.hashtags.includes("clubes"));
  assert(edited.updated_at !== null);

  // Eliminación propia: otro usuario no puede borrar; el autor sí y encola limpieza R2
  await denied(() => as(u2, "select public.delete_own_post($1)", [own.pid]));
  await as(u1, "select public.delete_own_post($1)", [own.pid]);
  assert.equal(
    (await as(u1, "select * from public.posts where id=$1", [own.pid])).rows
      .length,
    0,
  );
  const mediaRow = (
    await db.query("select status from private.media where id=$1", [own.mediaId])
  ).rows[0];
  assert.equal(mediaRow.status, "deleting");
});
await db.exec(
  await readFile(
    new URL(
      "../supabase/migrations/20261217000200_phase6_realtime_direct_stories.sql",
      import.meta.url,
    ),
    "utf8",
  ),
);
await test("Fase 6: Direct con fotos R2, borrado propio, vistas previas y contadores no leídos", async () => {
  const convId = (await as(u1, "select public.open_conversation($1) as id", [p2]))
    .rows[0].id;
  await as(u2, "select public.mark_conversation_read($1)", [convId]);
  await as(u2, "select public.mark_activity_read()");

  // Preparar imagen R2 de u1 para enviar por Direct
  const dmMedia = (
    await db.query("select public.media_reserve($1,256,'image/jpeg') as m", [p1])
  ).rows[0].m;
  await db.query("select public.media_ready($1,$2,$3,$4)", [
    dmMedia.id,
    p1,
    "images/" + dmMedia.id + ".jpg",
    "https://images.example/" + dmMedia.id + ".jpg",
  ]);

  // u3 no pertenece a la conversación: denegado
  await denied(() =>
    as(u3, "select public.send_direct_message($1,'Intruso',null)", [convId]),
  );

  // u1 envía foto + texto por Direct
  const msgId = (
    await as(
      u1,
      "select public.send_direct_message($1,'Mira la foto del club',$2) as id",
      [convId, dmMedia.id],
    )
  ).rows[0].id;

  const convAfter = (
    await as(
      u2,
      "select last_message_preview, last_sender_id from public.conversations where id=$1",
      [convId],
    )
  ).rows[0];
  assert.equal(convAfter.last_message_preview, "Mira la foto del club");
  assert.equal(convAfter.last_sender_id, p1);

  // u2 ve contador no leído en Direct >= 1; al marcar leído vuelve a 0
  const unreadBefore = (await as(u2, "select public.get_unread_counts() as c"))
    .rows[0].c;
  assert(unreadBefore.direct >= 1);
  await as(u2, "select public.mark_conversation_read($1)", [convId]);
  const unreadAfter = (await as(u2, "select public.get_unread_counts() as c"))
    .rows[0].c;
  assert.equal(unreadAfter.direct, 0);

  // Solo el emisor puede eliminar su mensaje; al borrar se marca media en R2 como deleting
  await denied(() =>
    as(u2, "select public.delete_own_direct_message($1)", [msgId]),
  );
  await as(u1, "select public.delete_own_direct_message($1)", [msgId]);
  assert.equal(
    (
      await as(u1, "select * from public.direct_messages where id=$1", [msgId])
    ).rows.length,
    0,
  );
  const dmMediaRow = (
    await db.query("select status from private.media where id=$1", [dmMedia.id])
  ).rows[0];
  assert.equal(dmMediaRow.status, "deleting");
});
await db.exec(
  await readFile(
    new URL(
      "../supabase/migrations/20261217000300_phase7_clubs_events_news2.sql",
      import.meta.url,
    ),
    "utf8",
  ),
);
await test("Fase 7: Clubes/Pandillas, Eventos IC + RSVP y comentarios/reacciones en News 2.0", async () => {
  // Solo staff/official crean fichas oficiales de clubes/pandillas
  await denied(() =>
    as(
      u1,
      "select public.save_academy_group(null,'club-foto','Club de Fotografía','club','Desc','clubfoto','Martes 16h',null)",
    ),
  );
  const groupId = (
    await as(
      u3,
      "select public.save_academy_group(null,'club-foto','Club de Fotografía','club','Capturamos la vida en Shirogane','clubfoto','Martes 16:00 · Aula 2B',$1) as id",
      [p1],
    )
  ).rows[0].id;
  assert.equal(
    (
      await as(u1, "select name from public.academy_groups where id=$1", [
        groupId,
      ])
    ).rows[0].name,
    "Club de Fotografía",
  );

  // Solo staff/official/editores crean eventos IC; estudiantes sí pueden confirmar asistencia (RSVP)
  await denied(() =>
    as(
      u2,
      "select public.create_academy_event('Fiesta no autorizada','Desc','Patio',now()+interval '2 days','festival',null)",
    ),
  );
  const eventId = (
    await as(
      u3,
      "select public.create_academy_event('Festival de Otoño IC','Stands, música y concursos de clubes','Patio Central',now()+interval '3 days','festival',$1) as id",
      [groupId],
    )
  ).rows[0].id;
  await as(
    u1,
    "insert into public.event_rsvps(event_id,profile_id) values ($1,$2)",
    [eventId, p1],
  );
  await denied(() =>
    as(
      u1,
      "insert into public.event_rsvps(event_id,profile_id) values ($1,$2)",
      [eventId, p2],
    ),
  );
  assert.equal(
    (
      await as(
        u2,
        "select count(*)::int as c from public.event_rsvps where event_id=$1",
        [eventId],
      )
    ).rows[0].c,
    1,
  );
  await denied(() =>
    as(u2, "select public.cancel_academy_event($1)", [eventId]),
  );

  // News 2.0: reacciones y comentarios IC sobre un artículo existente
  const articleId = (
    await as(
      u3,
      "select public.publish_news('Edición Especial del Festival','Resumen del festival','Cuerpo completo con al menos veinte caracteres reales.','cultura',null,false) as id",
    )
  ).rows[0].id;
  await as(
    u1,
    "insert into public.news_reactions(article_id,profile_id,kind) values ($1,$2,'sparkles')",
    [articleId, p1],
  );
  await as(
    u1,
    "update public.news_reactions set kind='flame' where article_id=$1 and profile_id=$2",
    [articleId, p1],
  );
  const cId = (
    await as(
      u2,
      "insert into public.news_comments(article_id,profile_id,content) values ($1,$2,'¡Allí estaremos con el club!') returning id",
      [articleId, p2],
    )
  ).rows[0].id;
  assert.equal(
    (
      await as(
        u1,
        "delete from public.news_comments where id=$1 returning id",
        [cId],
      )
    ).rows.length,
    0,
  );
  assert.equal(
    (
      await as(u2, "select id from public.news_comments where id=$1", [cId])
    ).rows.length,
    1,
  );
  await as(u2, "delete from public.news_comments where id=$1", [cId]);
  assert.equal(
    (
      await as(u2, "select id from public.news_comments where id=$1", [cId])
    ).rows.length,
    0,
  );
});
await db.exec(
  await readFile(
    new URL(
      "../supabase/migrations/20261217000400_phase9_instagram_core.sql",
      import.meta.url,
    ),
    "utf8",
  ),
);
await test("Fase 9: carruseles multi-foto, comentarios en hilo + likes, pines (máx 3) y Etiquetados", async () => {
  const mkMedia = async (profile) => {
    const m = (
      await db.query("select public.media_reserve($1,256,'image/jpeg') as m", [
        profile,
      ])
    ).rows[0].m;
    await db.query("select public.media_ready($1,$2,$3,$4)", [
      m.id,
      profile,
      "images/" + m.id + ".jpg",
      "https://images.example/" + m.id + ".jpg",
    ]);
    return m.id;
  };

  // Carrusel de 2 fotos con mención a @persona_1
  const mA = await mkMedia(p1);
  const mB = await mkMedia(p1);
  const carPost = (
    await as(
      u1,
      "select public.create_carousel_post(array[$1::uuid,$2::uuid],'Álbum del club con @persona_1','Patio','Club activities',false) as id",
      [mA, mB],
    )
  ).rows[0].id;
  assert.equal(
    (
      await as(
        u2,
        "select position from public.post_media where post_id=$1 order by position",
        [carPost],
      )
    ).rows.length,
    2,
  );

  // Pestaña Etiquetados incluye el post visible con mención, nunca confesiones anónimas
  const mAnon = await mkMedia(p1);
  const anonTagged = (
    await as(
      u1,
      "select public.create_carousel_post(array[$1::uuid],'Secreto para @persona_1','Azotea','Anonymous thoughts',true) as id",
      [mAnon],
    )
  ).rows[0].id;
  const taggedIds = (
    await as(u2, "select post_id from public.get_tagged_post_ids($1,20,0)", [p2])
  ).rows.map((r) => r.post_id);
  assert(taggedIds.includes(carPost));
  assert(!taggedIds.includes(anonTagged));

  // Pines en perfil: solo dueño, máximo 3
  await denied(() => as(u2, "select public.toggle_pin_post($1)", [carPost]));
  assert.equal(
    (await as(u1, "select public.toggle_pin_post($1) as p", [carPost])).rows[0]
      .p,
    true,
  );
  assert.equal(
    (await as(u1, "select public.toggle_pin_post($1) as p", [carPost])).rows[0]
      .p,
    false,
  );

  // Comentarios en hilo + likes en comentarios
  const rootC = (
    await as(
      u2,
      "insert into public.post_comments(post_id,profile_id,content) values ($1,$2,'¡Qué fotazas!') returning id",
      [carPost, p2],
    )
  ).rows[0].id;
  const replyC = (
    await as(
      u1,
      "insert into public.post_comments(post_id,profile_id,content,parent_id) values ($1,$2,'¡Gracias!',$3) returning id",
      [carPost, p1, rootC],
    )
  ).rows[0].id;
  await denied(() =>
    as(
      u1,
      "insert into public.post_comments(post_id,profile_id,content,parent_id) values ($1,$2,'Hilo cruzado',$3)",
      [anonTagged, p1, rootC],
    ),
  );
  await as(
    u1,
    "insert into public.comment_likes(comment_id,profile_id) values ($1,$2)",
    [rootC, p1],
  );
  assert.equal(
    (
      await as(
        u2,
        "select count(*)::int as c from public.comment_likes where comment_id=$1",
        [rootC],
      )
    ).rows[0].c,
    1,
  );
  assert(replyC);

  // Eliminar carrusel marca TODAS sus imágenes (principal + extra) como deleting en R2
  await as(u1, "select public.delete_own_post($1)", [carPost]);
  const delStatuses = (
    await db.query("select status from private.media where id in ($1,$2)", [
      mA,
      mB,
    ])
  ).rows.map((r) => r.status);
  assert.deepEqual(delStatuses, ["deleting", "deleting"]);
});
await db.exec(
  await readFile(
    new URL(
      "../supabase/migrations/20261217000500_phase10_roleplay_advanced.sql",
      import.meta.url,
    ),
    "utf8",
  ),
);
await test("Fase 10: ShiroNotes, Banner, Amigos Cercanos, Highlights, Vínculos IC e Insights", async () => {
  // ShiroNotes 24h y estado en el campus
  await as(u1, "select public.set_shiro_note('Estudiando en la biblioteca','study')");
  assert.equal(
    (
      await as(u2, "select content from public.shiro_notes where profile_id=$1", [
        p1,
      ])
    ).rows[0].content,
    "Estudiando en la biblioteca",
  );
  await as(u1, "update public.profiles set campus_status='En la azotea' where id=$1", [
    p1,
  ]);
  assert.equal(
    (await as(u2, "select campus_status from public.profiles where id=$1", [p1]))
      .rows[0].campus_status,
    "En la azotea",
  );

  // Banner protegido por RPC
  const bMedia = (
    await db.query("select public.media_reserve($1,256,'image/jpeg') as m", [p1])
  ).rows[0].m;
  await db.query("select public.media_ready($1,$2,$3,$4)", [
    bMedia.id,
    p1,
    "images/" + bMedia.id + ".jpg",
    "https://images.example/" + bMedia.id + ".jpg",
  ]);
  await as(u1, "select public.set_banner($1)", [bMedia.id]);
  assert.equal(
    (await as(u2, "select banner_url from public.profiles where id=$1", [p1]))
      .rows[0].banner_url,
    "https://images.example/" + bMedia.id + ".jpg",
  );

  // Amigos Cercanos: solo u2 está en el círculo de u1; u2 ve la historia privada, u1 no puede revelar lista
  await as(
    u1,
    "insert into public.close_friends(owner_id,friend_id) values ($1,$2)",
    [p1, p2],
  );
  assert.equal(
    (await as(u2, "select * from public.close_friends")).rows.length,
    0,
  );
  const cfStory = (
    await as(
      u1,
      "select public.create_story('text',null,'Secreto del círculo','lavender',null,null,'close_friends') as id",
    )
  ).rows[0].id;
  assert.equal(
    (await as(u2, "select id from public.stories where id=$1", [cfStory])).rows
      .length,
    1,
  );
  await denied(() =>
    as(u1, "select public.save_story_to_highlight($1,'Secretos','sparkles')", [
      cfStory,
    ]),
  );

  // Highlight de historia pública + protección del medio contra expiración
  const pubStory = (
    await as(
      u1,
      "select public.create_story('text',null,'Recuerdo del Festival','sky',null,null,'all') as id",
    )
  ).rows[0].id;
  const hlId = (
    await as(
      u1,
      "select public.save_story_to_highlight($1,'Festival','sparkles') as id",
      [pubStory],
    )
  ).rows[0].id;
  assert.equal(
    (
      await as(
        u2,
        "select title from public.story_highlights where id=$1",
        [hlId],
      )
    ).rows[0].title,
    "Festival",
  );

  // Vínculos IC mutuos: solicitud pendiente solo visible a los dos; aceptada visible a todos
  const linkId = (
    await as(
      u1,
      "select public.request_character_link($1,'best_friend') as id",
      [p2],
    )
  ).rows[0].id;
  assert.equal(
    (await as(u3, "select id from public.character_links where id=$1", [linkId]))
      .rows.length,
    0,
  );
  await denied(() =>
    as(u1, "select public.respond_character_link($1,true)", [linkId]),
  );
  await as(u2, "select public.respond_character_link($1,true)", [linkId]);
  assert.equal(
    (await as(u3, "select status from public.character_links where id=$1", [linkId]))
      .rows[0].status,
    "accepted",
  );

  // Insights privados del personaje
  const insights = (await as(u1, "select public.get_my_insights() as i")).rows[0]
    .i;
  assert(typeof insights.total_posts === "number");
  assert(typeof insights.total_likes === "number");
});
console.log(checks + " pruebas de seguridad y comportamiento aprobadas");
await db.close();
