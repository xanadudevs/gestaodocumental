import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canManageContracts } from "@/lib/permissions";
import { nameSchema, optional } from "@/lib/userSchema";

const schema = z.object({
  name: optional(nameSchema),
  reference: optional(z.string().trim()),
  managerId: optional(z.string()),
  active: z.boolean().optional(),
});

// ADMIN edita um contrato (nome, gestor, referência, ativo/inativo).
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  if (!canManageContracts(session.user.role)) {
    return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
  }

  const { id } = await params;
  const existing = await prisma.contract.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Contrato não encontrado" }, { status: 404 });

  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Dados inválidos" }, { status: 400 });
  }
  const data = parsed.data;

  if (data.managerId) {
    const manager = await prisma.user.findUnique({ where: { id: data.managerId } });
    if (!manager) return NextResponse.json({ error: "Gestor inválido" }, { status: 400 });
  }

  await prisma.contract.update({
    where: { id },
    data: {
      ...(data.name ? { name: data.name } : {}),
      ...(data.reference !== undefined ? { reference: data.reference ?? null } : {}),
      ...(data.managerId ? { managerId: data.managerId } : {}),
      ...(data.active !== undefined ? { active: data.active } : {}),
    },
  });

  return NextResponse.json({ ok: true });
}
