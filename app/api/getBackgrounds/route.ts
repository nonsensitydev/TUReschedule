import { NextResponse, NextRequest } from "next/server"; // Import NextRequest
import { readFileSync } from "fs";
import path from "path";

export async function GET(request: NextRequest) {
    // url?name=filename.png
  const filename = new URL(request.url).searchParams.get("name") || "";
  const filePath = path.join(process.cwd(), "public", "bg", filename);

  return new NextResponse(readFileSync(filePath), {
    headers: { "Content-Type": "image/png" }
  });
}