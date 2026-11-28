// Local QA accepts only already-expired staging PUT URLs for this bucket.
export function expiredUploadUrl(value, now = Date.now()) {
  if (typeof value !== "string" || value.length > 4096)
    throw Error("Invalid QA URL");
  const url = new URL(value);
  if (
    url.origin !==
      "https://1ef6af2ea42e04515bdb4b4eca493c12.r2.cloudflarestorage.com" ||
    url.username ||
    url.password ||
    url.hash ||
    !/^\/shirogram\/staging\/[0-9a-f-]{36}$/.test(url.pathname)
  )
    throw Error("Invalid QA target");
  const date = url.searchParams.get("X-Amz-Date") || "";
  if (
    !/^\d{8}T\d{6}Z$/.test(date) ||
    url.searchParams.get("X-Amz-Expires") !== "300" ||
    !/^[0-9a-f]{64}$/.test(url.searchParams.get("X-Amz-Signature") || "")
  )
    throw Error("Invalid QA signature metadata");
  const issued = Date.parse(
    date.replace(
      /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/,
      "$1-$2-$3T$4:$5:$6Z",
    ),
  );
  if (
    !Number.isFinite(issued) ||
    now < issued + 305000 ||
    now > issued + 1200000
  )
    throw Error("QA URL is not recently expired");
  return url.href;
}
