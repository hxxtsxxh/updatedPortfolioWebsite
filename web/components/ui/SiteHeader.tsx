import Link from "next/link";
import { identity } from "@/content/site";
import HeaderTools from "./HeaderTools";

export default function SiteHeader() {
  return (
    <header className="site-header">
      <Link href="/" className="site-header__name">
        {identity.name}
      </Link>
      <nav aria-label="Main">
        <ul>
          <li>
            <Link href="/#work">Work</Link>
          </li>
          <li>
            <Link href="/about/">About</Link>
          </li>
          <li>
            <Link href="/resume/">Résumé</Link>
          </li>
          <li>
            <Link href="/#contact">Contact</Link>
          </li>
          <li>
            <HeaderTools />
          </li>
        </ul>
      </nav>
    </header>
  );
}
