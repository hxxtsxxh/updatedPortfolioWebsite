import { identity } from "@/content/site";

export const dynamic = "force-static";

/** A contact card to save in one tap (no phone number, as elsewhere on the site). */
export function GET() {
  const [first, ...rest] = identity.name.split(" ");
  const card = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${rest.join(" ")};${first};;;`,
    `FN:${identity.name}`,
    "ORG:IBM",
    "TITLE:Software Developer",
    `EMAIL;TYPE=INTERNET:${identity.email}`,
    `URL:${identity.site}`,
    `URL;TYPE=GitHub:${identity.github.href}`,
    `URL;TYPE=LinkedIn:${identity.linkedin.href}`,
    `ADR;TYPE=WORK:;;;San Jose;CA;;USA`,
    "END:VCARD",
    "",
  ].join("\r\n");
  return new Response(card, { headers: { "Content-Type": "text/vcard; charset=utf-8" } });
}
