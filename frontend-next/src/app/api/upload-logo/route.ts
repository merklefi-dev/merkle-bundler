import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const jwt = process.env.PINATA_JWT;
  if (!jwt) return NextResponse.json({ error: "PINATA_JWT is not set on the server" }, { status: 500 });
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No file received" }, { status: 400 });
  if (!file.type.startsWith("image/")) return NextResponse.json({ error: "File must be an image" }, { status: 400 });
  if (file.size > 2 * 1024 * 1024) return NextResponse.json({ error: "Image must be under 2 MB" }, { status: 400 });
  const pinataForm = new FormData();
  pinataForm.append("file", file);
  pinataForm.append("network", "public");
  const res = await fetch("https://uploads.pinata.cloud/v3/files", {
    method: "POST",
    headers: { Authorization: `Bearer ${jwt}` },
    body: pinataForm,
  });
  if (!res.ok) return NextResponse.json({ error: "Pinata " + res.status + ": " + (await res.text()).slice(0, 200) }, { status: 502 });
  const data = await res.json();
  return NextResponse.json({ url: `https://gateway.pinata.cloud/ipfs/${data.data.cid}` });
}
