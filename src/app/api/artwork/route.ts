import { NextResponse } from "next/server";

const ALLOWED_HOSTS = [
  "mzstatic.com",
  "ytimg.com",
  "googleusercontent.com",
  "scdn.co",
];

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const target = searchParams.get("url");
  if (!target) {
    return NextResponse.json({ error: "Missing url parameter." }, { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(target);
  } catch {
    return NextResponse.json({ error: "Invalid url." }, { status: 400 });
  }

  if (parsed.protocol !== "https:") {
    return NextResponse.json({ error: "Only HTTPS artwork URLs are allowed." }, { status: 400 });
  }

  const hostAllowed = ALLOWED_HOSTS.some(
    (allowed) => parsed.hostname === allowed || parsed.hostname.endsWith(`.${allowed}`)
  );
  if (!hostAllowed) {
    return NextResponse.json({ error: "Host not allowlisted." }, { status: 403 });
  }

  try {
    const res = await fetch(parsed.toString(), {
      headers: { Accept: "image/*" },
      next: { revalidate: 86400 },
    });
    if (!res.ok) {
      return NextResponse.json({ error: "Artwork fetch failed." }, { status: 502 });
    }
    const contentType = res.headers.get("content-type") || "image/jpeg";
    const bytes = await res.arrayBuffer();

    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400, s-maxage=86400",
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch {
    return NextResponse.json({ error: "Could not proxy artwork." }, { status: 502 });
  }
}
