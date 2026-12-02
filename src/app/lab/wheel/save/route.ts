import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

/**
 * LAB wheel: the keeper. Save in the lab writes the whole config, seed
 * included, to the JSON file the real wheel reads (ReadWheel imports it), so
 * saving a look puts it on /notebook. Development only: in any other build this is a 404.
 */

const FILE = path.join(process.cwd(), "src", "components", "read", "wheel", "look.json");
const SHOWN = "src/components/read/wheel/look.json";
const dev = () => process.env.NODE_ENV === "development";

export async function GET() {
  if (!dev()) return new NextResponse(null, { status: 404 });
  try {
    return NextResponse.json({ path: SHOWN, config: JSON.parse(await readFile(FILE, "utf8")) });
  } catch {
    return NextResponse.json({ path: SHOWN, config: null });
  }
}

export async function POST(request: Request) {
  if (!dev()) return new NextResponse(null, { status: 404 });
  let config: unknown;
  try {
    config = await request.json();
  } catch {
    return NextResponse.json({ error: "The config was not JSON." }, { status: 400 });
  }
  // only a plain config with a numeric seed is written; nothing else reaches the disk
  if (!config || typeof config !== "object" || Array.isArray(config) || typeof (config as { seed?: unknown }).seed !== "number") {
    return NextResponse.json({ error: "A config is an object with a numeric seed." }, { status: 400 });
  }
  await mkdir(path.dirname(FILE), { recursive: true });
  await writeFile(FILE, `${JSON.stringify(config, null, 2)}\n`, "utf8");
  return NextResponse.json({ path: SHOWN });
}
