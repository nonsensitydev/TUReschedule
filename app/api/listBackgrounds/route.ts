// this file runs on the SERVER, not in the browser
// its job: look inside public/bg and send back the list of filenames

import { NextResponse } from "next/server";
import { readdirSync } from "fs"; // lets us read folder contents
import path from "path"; // helps build folder paths safely

export async function GET() {
  // get images
  const folderPath = path.join(process.cwd(), "public", "bg");
  const files = readdirSync(folderPath);
  return NextResponse.json(files);
}