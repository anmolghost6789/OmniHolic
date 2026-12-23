import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireAdmin, writeAuditLog } from "@/lib/auth";
import { chunkText, getSqliteDb } from "@/lib/db/sqlite";
import { kbDocumentSchema } from "@/lib/validation";

export async function GET() {
  try {
    await requireAdmin("support.manage");
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const db = getSqliteDb();
  const documents = db
    .prepare(
      `SELECT d.*, (SELECT COUNT(*) FROM kb_chunks c WHERE c.document_id = d.id) AS chunk_count
       FROM kb_documents d ORDER BY d.updated_at DESC`
    )
    .all();
  return NextResponse.json({ documents });
}

export async function POST(req: Request) {
  let admin;
  try {
    admin = await requireAdmin("support.manage");
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const contentType = req.headers.get("content-type") || "";
  let title = "";
  let category: "faq" | "manual" | "activation_guide" | "troubleshooting" | "refund_policy" | "product_doc" | "api_guide" = "manual";
  let language: "en" | "hi" | "both" = "en";
  let content = "";
  let sourceFilename: string | null = null;
  let mimeType: string | null = null;

  if (contentType.includes("multipart/form-data")) {
    const fd = await req.formData();
    title = String(fd.get("title") || "").trim();
    category = (String(fd.get("category") || "manual") as typeof category);
    language = (String(fd.get("language") || "en") as typeof language);
    const file = fd.get("file");
    if (file instanceof File) {
      if (file.size > 5 * 1024 * 1024) {
        return NextResponse.json({ error: "Maximum file size is 5 MB." }, { status: 400 });
      }
      sourceFilename = file.name.replace(/[^\w.\-]/g, "_").slice(0, 120);
      mimeType = file.type;
      const allowed = [".txt", ".md", ".pdf", ".json"];
      const extOk = allowed.some((ext) => sourceFilename!.toLowerCase().endsWith(ext));
      if (!extOk) {
        return NextResponse.json({ error: "Upload .txt, .md, .json, or .pdf documents only." }, { status: 400 });
      }
      if (sourceFilename.toLowerCase().endsWith(".pdf")) {
        const buf = Buffer.from(await file.arrayBuffer());
        // Extract printable UTF-8/ASCII text streams cleanly from PDF without external native binaries
        const raw = buf.toString("latin1");
        const extracted = (raw.match(/\(([^()\\]{4,})\)/g) || [])
          .map((s) => s.slice(1, -1))
          .join(" ")
          .replace(/\s+/g, " ")
          .trim();
        content = extracted.length > 40 ? extracted : String(fd.get("content") || "PDF uploaded — add plain-text summary for higher RAG accuracy.");
      } else {
        content = await file.text();
      }
      if (!title) title = sourceFilename;
    } else {
      content = String(fd.get("content") || "");
    }
  } else {
    const parsed = kbDocumentSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
    title = parsed.data.title;
    category = parsed.data.category;
    language = parsed.data.language;
    content = parsed.data.content;
  }

  if (title.length < 3 || content.trim().length < 10) {
    return NextResponse.json({ error: "Provide a valid document title and content." }, { status: 400 });
  }

  const db = getSqliteDb();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO kb_documents (id, title, category, source_filename, mime_type, language, content, is_published, uploaded_by_user_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`
  ).run(id, title, category, sourceFilename, mimeType, language, content.trim(), admin.userId, now, now);

  const chunks = chunkText(content.trim());
  const insChunk = db.prepare(
    `INSERT INTO kb_chunks (id, document_id, chunk_index, content, created_at) VALUES (?, ?, ?, ?, ?)`
  );
  chunks.forEach((c, idx) => insChunk.run(crypto.randomUUID(), id, idx, c, now));

  writeAuditLog({ actorUserId: admin.userId, actorRole: admin.adminRole, action: "kb.upload", entityType: "kb_document", entityId: id, metadata: { title, chunks: chunks.length } });
  return NextResponse.json({ ok: true, id, chunks: chunks.length });
}

export async function DELETE(req: Request) {
  let admin;
  try {
    admin = await requireAdmin("support.manage");
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing document id" }, { status: 400 });
  getSqliteDb().prepare(`DELETE FROM kb_documents WHERE id = ?`).run(id);
  writeAuditLog({ actorUserId: admin.userId, actorRole: admin.adminRole, action: "kb.delete", entityType: "kb_document", entityId: id });
  return NextResponse.json({ ok: true });
}
