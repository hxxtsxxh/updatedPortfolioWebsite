import { projects } from "@/content/projects";
import { identity, moreWork, skills } from "@/content/site";

/** Everything the command menu can jump to or do. */
export type Command =
  | { kind: "go"; group: string; label: string; hint?: string; href: string; keywords?: string }
  | { kind: "open"; group: string; label: string; hint?: string; href: string; keywords?: string }
  | { kind: "action"; group: string; label: string; hint?: string; action: ActionId; keywords?: string };

export type ActionId = "copy-email" | "sound" | "calm" | "pause" | "help" | "camera";

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9+#.]/g, "");

/** Projects (with a case study, or from "More work") that list a skill in their stack. */
export function projectsUsing(skill: string) {
  const k = norm(skill);
  const match = (stack: string[]) => stack.some((s) => norm(s) === k || norm(s).startsWith(k) || (k.length > 3 && norm(s).includes(k)));
  return [
    ...projects.filter((p) => match(p.stack)).map((p) => ({ title: p.title, href: `/work/${p.slug}/`, external: false })),
    ...moreWork.filter((m) => match(m.stack)).map((m) => ({ title: m.title, href: m.links[0]?.href ?? "/#work", external: !!m.links[0] })),
  ];
}

/** Skills that at least one listed project actually uses. */
export function usedSkills() {
  return skills.flatMap((g) => g.items).filter((s) => projectsUsing(s).length > 0);
}

export function commands(): Command[] {
  const list: Command[] = [
    { kind: "go", group: "Pages", label: "Home", href: "/" },
    { kind: "go", group: "Pages", label: "All projects", hint: "Gallery", href: "/#work", keywords: "work portfolio gallery projects grid" },
    { kind: "go", group: "Pages", label: "About", href: "/about/" },
    { kind: "go", group: "Pages", label: "Résumé", href: "/resume/", keywords: "resume cv" },
    { kind: "go", group: "Pages", label: "Accessibility", href: "/accessibility/" },
    { kind: "go", group: "Scenes", label: "Contact", href: "/#contact", keywords: "email hello" },
    { kind: "go", group: "Scenes", label: "Experience", href: "/#experience", keywords: "jobs roles ibm ups" },
        ...projects.map((p) => ({ kind: "go" as const, group: "Case studies", label: p.title, hint: p.context, href: `/work/${p.slug}/`, keywords: p.stack.join(" ") })),
    ...moreWork.map((m) => ({ kind: "open" as const, group: "More work", label: m.title, hint: m.context, href: m.links[0]?.href ?? "/#work", keywords: m.stack.join(" ") })),
    { kind: "action", group: "Contact", label: "Copy email address", hint: identity.email, action: "copy-email", keywords: "mail" },
    { kind: "open", group: "Contact", label: "Download contact card", hint: ".vcf", href: "/heet-shah.vcf", keywords: "vcard save contact" },
    { kind: "open", group: "Contact", label: "GitHub", hint: identity.github.handle, href: identity.github.href },
    { kind: "open", group: "Contact", label: "LinkedIn", hint: identity.linkedin.handle, href: identity.linkedin.href },
    { kind: "open", group: "Résumé", label: "Open the résumé PDF", href: identity.resume, keywords: "resume cv pdf" },
    { kind: "open", group: "Résumé", label: "Plain-text résumé", hint: ".txt", href: "/resume.txt", keywords: "resume cv ats text" },
    { kind: "action", group: "Controls", label: "Camera settings", hint: "C", action: "camera", keywords: "shutter aperture iso nd" },
    { kind: "action", group: "Controls", label: "Sound on or off", hint: "S", action: "sound", keywords: "audio" },
    { kind: "action", group: "Controls", label: "Pause or play", hint: "P", action: "pause", keywords: "stop motion" },
    { kind: "action", group: "Controls", label: "Calm motion", action: "calm", keywords: "reduced motion" },
    { kind: "action", group: "Controls", label: "Keyboard shortcuts", hint: "?", action: "help", keywords: "help keys" },
  ];
  for (const s of usedSkills())
    for (const p of projectsUsing(s))
      list.push({ kind: p.external ? "open" : "go", group: `Built with ${s}`, label: p.title, href: p.href, keywords: `skill ${s}` });
  return list;
}

/** Ranks commands for a query: label prefix, then word prefix, then anywhere, then keywords. */
export function rank(all: Command[], q: string): Command[] {
  const query = q.trim().toLowerCase();
  if (!query) return all.filter((c) => !c.group.startsWith("Built with"));
  const scored: { c: Command; s: number }[] = [];
  for (const c of all) {
    const label = c.label.toLowerCase();
    const group = c.group.toLowerCase();
    const extra = `${c.hint ?? ""} ${c.keywords ?? ""}`.toLowerCase();
    let s = -1;
    if (label.startsWith(query)) s = 100;
    else if (label.split(/[\s.-]+/).some((w) => w.startsWith(query))) s = 80;
    else if (label.includes(query)) s = 60;
    else if (group.includes(query)) s = 45;
    else if (extra.includes(query)) s = 30;
    if (s >= 0) scored.push({ c, s: s - (c.group.startsWith("Built with") ? 5 : 0) });
  }
  return scored.sort((a, b) => b.s - a.s).map((x) => x.c);
}
