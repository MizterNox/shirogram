import { db, result } from "../lib/supabase";
import type { Post } from "../lib/domain";

export type PostStats = {
  count: number;
  liked: boolean;
  comments: number;
  saved: boolean;
};

export const postSelect =
  "*,profiles!posts_profile_id_fkey(*),post_media(id,image_url,position)";

export async function fetchPostStatsBatch(
  postIds: string[],
  myProfileId: string,
): Promise<Map<string, PostStats>> {
  const statsMap = new Map<string, PostStats>();
  if (!postIds.length) return statsMap;

  const uniqueIds = Array.from(new Set(postIds));
  for (const id of uniqueIds) {
    statsMap.set(id, { count: 0, liked: false, comments: 0, saved: false });
  }

  const [likesRows, commentsRows, savedRows] = await Promise.all([
    result(
      db()
        .from("post_likes")
        .select("post_id,profile_id")
        .in("post_id", uniqueIds),
    ),
    result(
      db().from("post_comments").select("post_id").in("post_id", uniqueIds),
    ),
    result(
      db()
        .from("post_bookmarks")
        .select("post_id")
        .eq("profile_id", myProfileId)
        .in("post_id", uniqueIds),
    ),
  ]);

  for (const row of likesRows) {
    const entry = statsMap.get(row.post_id);
    if (!entry) continue;
    entry.count += 1;
    if (row.profile_id === myProfileId) entry.liked = true;
  }

  for (const row of commentsRows) {
    const entry = statsMap.get(row.post_id);
    if (!entry) continue;
    entry.comments += 1;
  }

  for (const row of savedRows) {
    const entry = statsMap.get(row.post_id);
    if (!entry) continue;
    entry.saved = true;
  }

  return statsMap;
}

export async function fetchPostStatsSingle(
  postId: string,
  myProfileId: string,
): Promise<PostStats> {
  const map = await fetchPostStatsBatch([postId], myProfileId);
  return (
    map.get(postId) ?? { count: 0, liked: false, comments: 0, saved: false }
  );
}

export async function fetchPostsByIds(ids: string[]): Promise<Post[]> {
  if (!ids.length) return [];
  const fetched = (await result(
    db().from("posts").select(postSelect).in("id", ids),
  )) as unknown as Post[];
  const byId = new Map(fetched.map((item) => [item.id, item]));
  return ids
    .map((id) => byId.get(id))
    .filter((item): item is Post => Boolean(item));
}
