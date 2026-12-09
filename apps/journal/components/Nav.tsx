"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  IconSun,
  IconWeek,
  IconFlame,
  IconTarget,
  IconRepeat,
  IconBook,
  IconChart,
  IconCompass,
  IconPlus,
} from "./icons";

type Item = {
  href: string;
  label: string;
  short: string;
  Icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
};

const GROUPES: { titre: string; items: Item[] }[] = [
  {
    titre: "Univers",
    items: [{ href: "/lobby", label: "Lobby", short: "Lobby", Icon: IconCompass }],
  },
  {
    titre: "Quotidien",
    items: [
      { href: "/jour", label: "Jour", short: "Jour", Icon: IconSun },
      { href: "/semaine", label: "Semaine", short: "Semaine", Icon: IconWeek },
      { href: "/journal", label: "Journal", short: "Journal", Icon: IconBook },
    ],
  },
  {
    titre: "Suivi",
    items: [
      { href: "/disciplines", label: "Disciplines", short: "Discip.", Icon: IconFlame },
      { href: "/objectifs", label: "Objectifs", short: "Object.", Icon: IconTarget },
      { href: "/recurrentes", label: "Récurrentes", short: "Récur.", Icon: IconRepeat },
    ],
  },
  {
    titre: "Analyse",
    items: [
      { href: "/realisations", label: "Titres & trophées", short: "Trophées", Icon: IconTarget },
      { href: "/rapport", label: "Rapport", short: "Rapport", Icon: IconChart },
    ],
  },
];

const TOUS = GROUPES.flatMap((g) => g.items);
const PRINCIPAUX_MOBILE = TOUS.filter(({ href }) =>
  ["/lobby", "/jour", "/semaine", "/journal"].includes(href)
);
const AUTRES_MOBILE = TOUS.filter(({ href }) => !PRINCIPAUX_MOBILE.some((item) => item.href === href));

function estActif(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Sidebar() {
  const pathname = usePathname();
  const [date, setDate] = useState("");

  useEffect(() => {
    setDate(
      new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })
    );
  }, []);

  return (
    <aside className="sidebar">
      <div className="sb-brand">
        <div className="sb-mark">
          <IconCompass />
        </div>
        <div>
          <div className="sb-title">Productivity</div>
          <div className="sb-sub">Système personnel</div>
        </div>
      </div>

      <nav className="sb-nav">
        {GROUPES.map((g, gi) => (
          <div key={g.titre} style={{ marginTop: gi === 0 ? 0 : 18 }}>
            <div className="sb-section">{g.titre}</div>
            {g.items.map(({ href, label, Icon }) => (
              <Link key={href} href={href} className={`sb-item ${estActif(pathname, href) ? "active" : ""}`}>
                <Icon />
                {label}
              </Link>
            ))}
          </div>
        ))}
      </nav>

      <div className="sb-foot">
        <div className="sb-card">
          <strong style={{ textTransform: "capitalize" }}>{date || " "}</strong>
          <p>Une journée remplie vaut mieux qu&apos;une semaine planifiée.</p>
        </div>
      </div>
    </aside>
  );
}

export function MobileBar() {
  const pathname = usePathname();
  const [menuOuvert, setMenuOuvert] = useState(false);
  const autreActif = AUTRES_MOBILE.some(({ href }) => estActif(pathname, href));

  return (
    <>
      <nav className="mobilebar" aria-label="Navigation principale">
        {PRINCIPAUX_MOBILE.map(({ href, short, Icon }) => (
          <Link key={href} href={href} className={`mb-item ${estActif(pathname, href) ? "active" : ""}`}>
            <Icon />
            {short}
          </Link>
        ))}
        <button
          className={`mb-item mb-more ${autreActif ? "active" : ""}`}
          type="button"
          aria-expanded={menuOuvert}
          aria-controls="mobile-more-menu"
          onClick={() => setMenuOuvert((open) => !open)}
        >
          <IconPlus />
          Plus
        </button>
        {menuOuvert && (
          <div className="mobile-more-menu" id="mobile-more-menu" aria-label="Autres sections">
            {AUTRES_MOBILE.map(({ href, label, Icon }) => (
              <Link key={href} href={href} onClick={() => setMenuOuvert(false)} className={estActif(pathname, href) ? "active" : ""}>
                <Icon />
                <span>{label}</span>
              </Link>
            ))}
          </div>
        )}
      </nav>
    </>
  );
}
