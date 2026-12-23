import { NextResponse } from "next/server";
import { getCustomerSession } from "@/lib/auth";
import { getSqliteDb } from "@/lib/db/sqlite";
import { supportTicketSchema } from "@/lib/validation";
import { create_support_ticket } from "@/lib/services/ai-support";
import { sendTelegramAdminAlert } from "@/lib/services/telegram";
import { sendTransactionalEmail } from "@/lib/services/email";

export async function GET() {
  const session = await getCustomerSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = getSqliteDb();
  const tickets = db
    .prepare(`SELECT * FROM support_tickets WHERE user_id = ? ORDER BY updated_at DESC`)
    .all(session.userId);
  const enriched = tickets.map((t) => ({
    ...t,
    messages: db
      .prepare(`SELECT sender_type, body, created_at FROM ticket_messages WHERE ticket_id = ? ORDER BY created_at ASC`)
      .all(t.id),
  }));
  return NextResponse.json({ tickets: enriched });
}

export async function POST(req: Request) {
  const session = await getCustomerSession();
  const parsed = supportTicketSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid ticket" }, { status: 400 });
  }
  if (!session && !parsed.data.guestEmail) {
    return NextResponse.json({ error: "Provide an email address or sign in to submit a ticket." }, { status: 400 });
  }

  const created = create_support_ticket({
    session,
    subject: parsed.data.subject,
    category: parsed.data.category,
    message: parsed.data.message,
    orderNumber: parsed.data.orderNumber,
  });

  if (!session && parsed.data.guestEmail) {
    getSqliteDb()
      .prepare(`UPDATE support_tickets SET guest_email = ? WHERE id = ?`)
      .run(parsed.data.guestEmail.toLowerCase(), created.ticketId);
  }

  await sendTelegramAdminAlert(
    "support_escalation",
    `New ticket ${created.ticketNumber}\nCategory: ${parsed.data.category}\nSubject: ${parsed.data.subject.slice(0, 120)}`
  );

  const recipient = session?.email || parsed.data.guestEmail;
  if (recipient) {
    await sendTransactionalEmail({
      to: recipient,
      subject: `Support Ticket Received — ${created.ticketNumber}`,
      templateName: "support_ticket",
      heading: `We received your request (${created.ticketNumber})`,
      paragraphs: [
        `Subject: ${parsed.data.subject}`,
        "Our support team will respond as soon as possible. Please keep your ticket number for reference.",
      ],
    });
  }

  return NextResponse.json({ ok: true, ...created });
}
