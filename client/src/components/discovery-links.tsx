import React from "react";
import type { SearchLink } from "@shared/search-policy";

export type LinkGroup = { title: string; links: SearchLink[] };

export function DiscoveryLinks({ groups }: { groups?: LinkGroup[] }) {
  if (!groups?.length) return null;
  return <aside className="wrap my-10 space-y-5 text-sm" aria-label="Explore Indian sport">
    {groups.map(({ title, links }) => links.length > 0 && (
      <section key={title}>
        <h2 className="mb-2 font-bold">{title}</h2>
        <ul className="flex flex-wrap gap-x-5 gap-y-2">
          {links.map(([label, path]) => <li key={path}>
            <a className="underline decoration-current/30 underline-offset-4 hover:text-primary" href={path}>{label}</a>
          </li>)}
        </ul>
      </section>
    ))}
  </aside>;
}
