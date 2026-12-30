import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { canManageContracts, canManageLicenses, canManageUsers } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { DocumentStatus, LicenseStatus } from "@/lib/enums";
import { ROLE_LABELS } from "@/lib/labels";
import SignOutButton from "@/components/SignOutButton";

export default async function Navbar() {
  const session = await getServerSession(authOptions);
  if (!session) return null;

  // Sem emails, é este contador que avisa o coordenador de pedidos para
  // aprovar e o Apoio Administrativo de pedidos para dar acesso.
  const inboxDocuments = await prisma.document.count({
    where: {
      holderId: session.user.id,
      status: { notIn: [DocumentStatus.CLOSED, DocumentStatus.SENT, DocumentStatus.REJECTED] },
    },
  });
  const pendingLicenses = await prisma.licenseRequest.count({
    where: {
      OR: [
        { status: LicenseStatus.PENDING, coordinatorId: session.user.id },
        ...(canManageLicenses(session.user.role) ? [{ status: LicenseStatus.APPROVED }] : []),
      ],
    },
  });

  // Sistemas que não estão OK (em baixo ou degradados): o que interessa
  // ver à primeira vista numa crise.
  const problemSystems = await prisma.statusSystem.count({
    where: { components: { some: { status: { in: ["DOWN", "DEGRADED"] } } } },
  });

  return (
    <header className="border-b bg-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <Link href="/dashboard" className="text-lg font-semibold text-brand-700">
            Gestão e Suporte DANAD
          </Link>
          <nav className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-600">
            <Link href="/dashboard" className="flex items-center gap-1 hover:text-brand-600">
              Documentos
              {inboxDocuments > 0 && (
                <span
                  className="rounded-full bg-red-600 px-1.5 text-xs font-medium text-white"
                  title="Documentos na tua caixa"
                >
                  {inboxDocuments}
                </span>
              )}
            </Link>
            <Link href="/documents/new" className="hover:text-brand-600">
              Novo documento
            </Link>
            <Link href="/licencas" className="flex items-center gap-1 hover:text-brand-600">
              Licenças
              {pendingLicenses > 0 && (
                <span
                  className="rounded-full bg-red-600 px-1.5 text-xs font-medium text-white"
                  title="Pedidos à espera de ti"
                >
                  {pendingLicenses}
                </span>
              )}
            </Link>
            <Link href="/estado" className="flex items-center gap-1 hover:text-brand-600">
              Estado dos sistemas
              {problemSystems > 0 && (
                <span
                  className="rounded-full bg-red-600 px-1.5 text-xs font-medium text-white"
                  title="Sistemas com problemas"
                >
                  {problemSystems}
                </span>
              )}
            </Link>
            {canManageContracts(session.user.role) && (
              <Link href="/admin/contracts" className="hover:text-brand-600">
                Contratos
              </Link>
            )}
            {canManageUsers(session.user.role) && (
              <Link href="/admin/users" className="hover:text-brand-600">
                Utilizadores
              </Link>
            )}
          </nav>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/conta" className="text-sm text-gray-500 hover:text-brand-600" title="A minha conta">
            {session.user.name ?? session.user.email}{" "}
            <span className="rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-500">
              {ROLE_LABELS[session.user.role] ?? session.user.role}
            </span>
          </Link>
          <SignOutButton />
        </div>
      </div>
    </header>
  );
}
