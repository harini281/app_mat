import { notFound } from "next/navigation";
import { Invoice } from "@/components/invoice";
import { sql } from "@/lib/db";
import { requireVerified } from "@/lib/session";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, u = await requireVerified(); if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [p] = await sql`select * from payments where id = ${id} and user_id = ${u.id} and invoice_no is not null`; if (!p) notFound();
  return <Invoice p={p} />;
}
