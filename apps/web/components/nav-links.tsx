'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

type NavItem = {
  href: string;
  label: string;
  /** Element id to scroll-spy on the homepage (omit for a real route like /support). */
  sectionId?: string;
};

/**
 * Header nav links. Route links (e.g. /support) highlight by pathname; hash
 * links to homepage sections highlight by which section is currently in view,
 * tracked with an IntersectionObserver so the active item follows scrolling.
 */
export function NavLinks({ items, base }: { items: NavItem[]; base: string }) {
  const pathname = usePathname() || '/';
  const onHome = pathname === base;
  const [activeSection, setActiveSection] = useState<string | null>(null);

  useEffect(() => {
    if (!onHome) {
      setActiveSection(null);
      return;
    }
    const sections = items
      .map((item) => item.sectionId)
      .filter((id): id is string => !!id)
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting);
        if (visible.length === 0) return;
        const topmost = visible.reduce((closest, entry) =>
          entry.boundingClientRect.top < closest.boundingClientRect.top ? entry : closest,
        );
        setActiveSection(topmost.target.id);
      },
      { rootMargin: '-100px 0px -70% 0px', threshold: [0, 1] },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [onHome, items]);

  return (
    <>
      {items.map((item) => {
        const active = item.sectionId ? activeSection === item.sectionId : pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={`border-b-2 pb-0.5 text-sm transition-colors ${
              active ? 'border-lock text-fg' : 'border-transparent text-fg-soft hover:text-fg'
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </>
  );
}
