import Anthropic from "@anthropic-ai/sdk";
import { prisma } from "@/lib/prisma";
import { AuditAction } from "@/lib/enums";

const EXTRACT_PROMPT = `Lê esta fatura e devolve só um objeto JSON (sem texto à volta, sem markdown, sem comentários), exatamente neste formato:

{
  "lines": [
    { "resource": string | null, "description": string | null, "hours": number | null, "rate": number | null, "amount": number | null }
  ],
  "total": number | null
}

Cada linha representa um recurso/pessoa faturado (quando a fatura discrimina por pessoa/recurso), com as horas trabalhadas e o valor/hora (rate). Se a fatura não discriminar horas e rate, deixa "hours" e "rate" a null e preenche só "amount" com o valor dessa linha. "total" é o valor final da fatura (com IVA, se indicado).

Usa números com ponto decimal (nunca strings) em "hours", "rate", "amount" e "total". Se não conseguires determinar um valor com confiança, usa null nesse campo - nunca inventes números. Se não conseguires identificar nenhuma linha, devolve "lines": [] e preenche só "total" se o conseguires ler.`;

type ExtractedLine = {
  resource?: unknown;
  description?: unknown;
  hours?: unknown;
  rate?: unknown;
  amount?: unknown;
};

function asNumber(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function asText(v: unknown, max: number): string | null {
  return typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;
}

function extractJson(text: string): { lines?: unknown; total?: unknown } | null {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
}

// Lê automaticamente uma fatura (PDF ou imagem) e cria as linhas (horas,
// rate, valor) + o total, para o gestor do contrato rever e confirmar.
// "Best effort": sem ANTHROPIC_API_KEY, ou se a leitura falhar por
// qualquer razão, não bloqueia o registo da fatura - fica só por
// preencher à mão.
export async function extractInvoiceData(documentId: string, actorId: string, file: File) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return;

  const mediaType = file.type || "application/pdf";
  const isPdf = mediaType === "application/pdf";
  const isImage = mediaType.startsWith("image/");
  if (!isPdf && !isImage) return;

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const client = new Anthropic({ apiKey });

    const response = await client.messages.create({
      model: "claude-sonnet-5-6",
      max_tokens: 2048,
      messages: [
        {
          role: "user",
          content: [
            {
              type: isPdf ? "document" : "image",
              source: { type: "base64", media_type: mediaType, data: buffer.toString("base64") },
            } as Anthropic.Messages.ContentBlockParam,
            { type: "text", text: EXTRACT_PROMPT },
          ],
        },
      ],
    });

    const text = response.content.find((b): b is Anthropic.Messages.TextBlock => b.type === "text")?.text ?? "";
    const parsed = extractJson(text);
    if (!parsed) return;

    const rawLines = Array.isArray(parsed.lines) ? (parsed.lines as ExtractedLine[]) : [];
    if (rawLines.length > 0) {
      await prisma.invoiceLine.createMany({
        data: rawLines.map((l, i) => ({
          documentId,
          resource: asText(l.resource, 200),
          description: asText(l.description, 500),
          hours: asNumber(l.hours),
          rate: asNumber(l.rate),
          amount: asNumber(l.amount),
          order: i,
        })),
      });
    }

    const total = asNumber(parsed.total);
    if (total !== null) {
      await prisma.document.update({ where: { id: documentId }, data: { invoiceTotal: total } });
    }

    const linesSum = rawLines.reduce((acc, l) => acc + (asNumber(l.amount) ?? 0), 0);
    const mismatch = total !== null && linesSum > 0 && Math.abs(linesSum - total) > 0.01;
    const meta = mismatch
      ? `${rawLines.length} linha(s) lida(s) automaticamente do ficheiro - atenção: a soma das linhas (${linesSum.toFixed(2)} €) não bate certo com o total lido (${total!.toFixed(2)} €), confirma antes de validar`
      : `${rawLines.length} linha(s) lida(s) automaticamente do ficheiro`;

    await prisma.auditLog.create({
      data: { documentId, actorId, action: AuditAction.EXTRACTED, meta },
    });
  } catch (err) {
    console.error("Falha na leitura automática da fatura:", err);
  }
}
