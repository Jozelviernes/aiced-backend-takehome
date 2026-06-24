import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createUserClient } from "@/lib/supabase";

const createNoteSchema = z.object({
  group_id: z.string().uuid("group_id must be a valid UUID"),
  body: z.string().trim().min(1, "body is required").max(5000, "body is too long"),
});

const noteFields = "id, group_id, author_id, body, created_at, updated_at";

function getErrorStatus(errorCode?: string) {
  if (errorCode === "42501") return 403;
  if (errorCode?.startsWith("23")) return 400;
  return 500;
}

export async function GET(req: NextRequest) {
  const supabase = createUserClient(req);

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("notes")
    .select(noteFields)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json(
      { error: error.message },
      { status: getErrorStatus(error.code) }
    );
  }

  return NextResponse.json({ notes: data ?? [] });
}

export async function POST(req: NextRequest) {
  const supabase = createUserClient(req);

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createNoteSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid input",
        issues: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("notes")
    .insert({
      group_id: parsed.data.group_id,
      author_id: user.id,
      body: parsed.data.body,
    })
    .select(noteFields)
    .single();

  if (error) {
    return NextResponse.json(
      { error: error.message },
      { status: getErrorStatus(error.code) }
    );
  }

  return NextResponse.json({ note: data }, { status: 201 });
}