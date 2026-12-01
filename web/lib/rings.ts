import { ROLE_RINGS } from "@/lib/engine/formations";

/** The star-trail ring for a company (ROLE_RINGS labels start with the company's short name). */
export function ringIndex(company: string) {
  const short = company.split(/[,\s]/)[0]!.toLowerCase();
  return ROLE_RINGS.findIndex((r) => r.label.toLowerCase().startsWith(short));
}
