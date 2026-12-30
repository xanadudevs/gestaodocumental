import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canManageContracts } from "@/lib/permissions";
import { getPeople } from "@/lib/people";
import CreateContractForm from "@/components/CreateContractForm";
import ContractEditForm from "@/components/ContractEditForm";

export default async function AdminContractsPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (!canManageContracts(session.user.role)) redirect("/dashboard");

  const [contracts, people] = await Promise.all([
    prisma.contract.findMany({
      include: { manager: { select: { id: true, name: true, email: true } }, _count: { select: { invoices: true } } },
      orderBy: { name: "asc" },
    }),
    getPeople(),
  ]);

  return (
    <div>
      <h1 className="mb-1 text-xl font-semibold">Contratos</h1>
      <p className="mb-4 text-sm text-gray-500">
        Cada contrato tem um gestor, que valida as faturas desse contrato (horas, rates, valor
        final). Ao registar uma fatura com um contrato escolhido, vai diretamente para o gestor -
        sem passar pelo Diretor.
      </p>

      <CreateContractForm people={people} />

      <div className="overflow-x-auto rounded-xl border border-surface-border bg-white shadow-card">
        <table className="w-full text-sm">
          <thead className="border-b bg-gray-50 text-left text-xs uppercase text-gray-500">
            <tr>
              <th className="px-4 py-2">Nome</th>
              <th className="px-4 py-2">Nº contrato</th>
              <th className="px-4 py-2">Gestor / Ativo</th>
              <th className="px-4 py-2">Faturas</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {contracts.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-gray-400">
                  Nenhum contrato ainda.
                </td>
              </tr>
            )}
            {contracts.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-2 whitespace-nowrap font-medium">{c.name}</td>
                <td className="px-4 py-2 whitespace-nowrap text-gray-500">{c.reference ?? "—"}</td>
                <td className="px-4 py-2">
                  <ContractEditForm
                    contractId={c.id}
                    currentManagerId={c.managerId}
                    currentActive={c.active}
                    people={people}
                  />
                </td>
                <td className="px-4 py-2 text-gray-500">{c._count.invoices}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
