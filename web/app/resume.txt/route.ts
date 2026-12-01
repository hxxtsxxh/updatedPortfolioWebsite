import { resumeDoc } from "@/lib/resume";
import { RESUME_UPDATED } from "@/lib/resume-meta";

export const dynamic = "force-static";

/** The résumé as plain text, for applicant-tracking systems and quick copying. */
export function GET() {
  const doc = resumeDoc();
  const t = (segs: { t: string }[]) => segs.map((s) => s.t).join("").trim();
  const lines: string[] = [doc.name, ...doc.contact, `Updated ${RESUME_UPDATED}`, ""];
  for (const sec of doc.sections) {
    lines.push(sec.title.toUpperCase(), "");
    for (const b of sec.blocks) {
      if (b.kind === "entry") lines.push(`${t(b.left)} | ${b.right}`);
      else lines.push(`${b.sub ? "  - " : "- "}${t(b.segs)}`);
    }
    lines.push("");
  }
  return new Response(lines.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
