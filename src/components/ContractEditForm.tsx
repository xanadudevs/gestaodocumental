"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Person = { id: string; label: string };

export default function ContractEditForm({
  contractId,
  currentManagerId,
  currentActive,
  people,
}: {
  contractId: string;
  currentManagerId: string;
  currentActive: boolean;
  people: Person[];
}) {
  const router = useRouter();
  const [managerId, setManagerId] = useState(currentManagerId);
  const [active, setActive] = useState(currentActive);
  const [saving, setSaving] = useState(false);

  async function save(next: { managerId?: string; active?: boolean }) {
    setSaving(true);
    try {
      const res = await fetch(`/api/contracts/${contractId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      if (!res.ok) throw new Error();
      router.refresh();
    } catch {
      setManagerId(currentManagerId);
      setActive(currentActive);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        value={managerId}
        disabled={saving}
        onChange={(e) => {
          setManagerId(e.target.value);
          save({ managerId: e.target.value });
        }}
        className="w-56 rounded-md border border-gray-300 px-2 py-1 text-sm disabled:opacity-60"
      >
        {people.map((p) => (
          <option key={p.id} value={p.id}>
            {p.label}
          </option>
        ))}
      </select>
      <label className="flex items-center gap-1 text-sm text-gray-600">
        <input
          type="checkbox"
          checked={active}
          disabled={saving}
          onChange={(e) => {
            setActive(e.target.checked);
            save({ active: e.target.checked });
          }}
        />
        Ativo
      </label>
    </div>
  );
}
