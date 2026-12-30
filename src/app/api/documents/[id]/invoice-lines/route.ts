import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DocumentStatus } from "@/lib/enums";
import { isContractInvoice } from "@/lib/documents";

const lineSchema = z.object({
  resource: z.string().trim().max(200).optional(),
  description: z.string().trim().max(500).optional(),
  hours: z.number().finite().optional(),
  rate: z.number().finite().optional(),
  amount: z.number().finite().optional(),
});

const schema = z.object({
  lines: z.array(lineSchema).max(200),
  total: z.number().finite().optional(),
});

// O gestor do contrato (ou ADMIN) edita as linhas da fatura (horas, rate,
// valor) e o total, enquanto está com ele para validar.
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const { id } = await params;
  const doc = await prisma.document.findUnique({ where: { id } });
  if (!doc) return NextResponse.json({ error: "Documento não encontrado" }, { status: 404 });
  if (!isContractInvoice(doc)) return NextResponse.json({ error: "Este documento não tem contrato" }, { status: 400 });

  const allowed =
    session.user.role === "ADMIN" || (doc.holderId === session.user.id && doc.status === DocumentStatus.PENDING_VALIDATION);
  if (!allowed) {
    return NextResponse.json({ error: "Só o gestor do contrato pode editar as linhas, em validação" }, { status: 403 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Dados inválidos" }, { status: 400 });
  }
  const { lines, total } = parsed.data;

  await prisma.$transaction([
    prisma.invoiceLine.deleteMany({ where: { documentId: id } }),
    ...(lines.length > 0
      ? [
          prisma.invoiceLine.createMany({
            data: lines.map((l, i) => ({
              documentId: id,
              resource: l.resource || null,
              description: l.description || null,
              hours: l.hours ?? null,
              rate: l.rate ?? null,
              amount: l.amount ?? null,
              order: i,
            })),
          }),
        ]
      : []),
    prisma.document.update({ where: { id }, data: { invoiceTotal: total ?? null } }),
  ]);

  return NextResponse.json({ ok: true });
}
