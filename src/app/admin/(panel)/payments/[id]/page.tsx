import { notFound } from "next/navigation";
import { Invoice } from "@/components/invoice";
import { sql } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
export default async function Page({ params }: { params: Promise<{ id: string }> }) { await requireAdmin("payments.view"); const { id } = await params; if (!/^[0-9a-f-]{36}$/.test(id)) notFound(); const [p] = await sql`select * from payments where id = ${id} and invoice_no is not null`; if (!p) notFound(); return <Invoice p={p} />; }
