"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export type InvoiceLineData = {
  id?: string;
  resource: string;
  description: string;
  hours: string;
  rate: string;
  amount: string;
};

function emptyLine(): InvoiceLineData {
  return { resource: "", description: "", hours: "", rate: "", amount: "" };
}

function toNumber(v: string): number | undefined {
  const n = Number(v.replace(",", "."));
  return v.trim() !== "" && Number.isFinite(n) ? n : undefined;
}

export default function InvoiceValidation({
  documentId,
  initialLines,
  initialTotal,
  editable,
}: {
  documentId: string;
  initialLines: InvoiceLineData[];
  initialTotal: string;
  editable: boolean;
}) {
  const router = useRouter();
  const [lines, setLines] = useState<InvoiceLineData[]>(initialLines.length > 0 ? initialLines : [emptyLine()]);
  const [total, setTotal] = useState(initialTotal);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function update(i: number, field: keyof InvoiceLineData, value: string) {
    setLines((ls) => ls.map((l, idx) => (idx === i ? { ...l, [field]: value } : l)));
  }

  function sumLines() {
    const sum = lines.reduce((acc, l) => acc + (toNumber(l.amount) ?? 0), 0);
    setTotal(sum ? String(Math.round(sum * 100) / 100) : "");
  }

  async function save() {
    setError(null);
    setSaving(true);
    try {
      const payload = {
        lines: lines
          .filter((l) => l.resource || l.description || l.hours || l.rate || l.amount)
          .map((l) => ({
            resource: l.resource || undefined,
            description: l.description || undefined,
            hours: toNumber(l.hours),
            rate: toNumber(l.rate),
            amount: toNumber(l.amount),
          })),
        total: toNumber(total),
      };
      const res = await fetch(`/api/documents/${documentId}/invoice-lines`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Erro ao guardar");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro inesperado");
    } finally {
      setSaving(false);
    }
  }

  const cell = "w-full rounded border border-gray-300 px-2 py-1 text-sm disabled:border-transparent disabled:bg-transparent disabled:px-0";

  return (
    <div className="rounded-xl border border-surface-border bg-white shadow-card p-4">
      <h2 className="mb-3 text-sm font-semibold">Linhas da fatura (horas, rate, valor)</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase text-gray-500">
            <tr>
              <th className="pb-1 pr-2">Recurso</th>
              <th className="pb-1 pr-2">Descrição</th>
              <th className="pb-1 pr-2">Horas</th>
              <th className="pb-1 pr-2">Rate (€/h)</th>
              <th className="pb-1 pr-2">Valor (€)</th>
              {editable && <th className="pb-1"></th>}
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={i} className="border-t">
                <td className="py-1 pr-2">
                  <input
                    disabled={!editable}
                    value={l.resource}
                    onChange={(e) => update(i, "resource", e.target.value)}
                    className={cell}
                  />
                </td>
                <td className="py-1 pr-2">
                  <input
                    disabled={!editable}
                    value={l.description}
                    onChange={(e) => update(i, "description", e.target.value)}
                    className={cell}
                  />
                </td>
                <td className="py-1 pr-2">
                  <input
                    disabled={!editable}
                    value={l.hours}
                    onChange={(e) => update(i, "hours", e.target.value)}
                    inputMode="decimal"
                    className={`${cell} w-20`}
                  />
                </td>
                <td className="py-1 pr-2">
                  <input
                    disabled={!editable}
                    value={l.rate}
                    onChange={(e) => update(i, "rate", e.target.value)}
                    inputMode="decimal"
                    className={`${cell} w-24`}
                  />
                </td>
                <td className="py-1 pr-2">
                  <input
                    disabled={!editable}
                    value={l.amount}
                    onChange={(e) => update(i, "amount", e.target.value)}
                    inputMode="decimal"
                    className={`${cell} w-24`}
                  />
                </td>
                {editable && (
                  <td className="py-1">
                    <button
                      type="button"
                      onClick={() => setLines((ls) => ls.filter((_, idx) => idx !== i))}
                      className="text-xs text-red-600 hover:underline"
                    >
                      remover
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editable && (
        <button
          type="button"
          onClick={() => setLines((ls) => [...ls, emptyLine()])}
          className="mt-2 text-sm text-brand-700 hover:underline"
        >
          + Linha
        </button>
      )}

      <div className="mt-4 flex flex-wrap items-end gap-3 border-t pt-3">
        <div>
          <label className="mb-1 block text-sm font-medium">Total (€)</label>
          <input
            disabled={!editable}
            value={total}
            onChange={(e) => setTotal(e.target.value)}
            inputMode="decimal"
            className={`${cell} w-32`}
          />
        </div>
        {editable && (
          <>
            <button type="button" onClick={sumLines} className="rounded-md border px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50">
              Somar linhas
            </button>
            <button
              type="button"
              onClick={save}
              disabled={saving}
              className="rounded-full bg-brand-600 shadow-sm transition-shadow hover:shadow-md px-4 py-1.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {saving ? "A guardar..." : "Guardar linhas"}
            </button>
          </>
        )}
      </div>
      {editable && (
        <p className="mt-2 text-xs text-gray-500">
          Se preencheres o valor de pelo menos uma linha, o total guardado é sempre a soma das linhas (ignora o que
          escreveres aqui). Preenche só horas e rate numa linha para calcular o valor automaticamente.
        </p>
      )}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
