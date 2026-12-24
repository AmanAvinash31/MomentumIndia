import React, { useEffect, useState } from "react";
import { Plus, Check } from "lucide-react";
import { Link } from "wouter";
import { recordRecentView, useUserHub } from "@/lib/user-hub";
import type { Person } from "@/data";

export function AthleteFollow({ p }: { p: Pick<Person, "slug" | "name" | "sport"> }) {
  const { followedAthletes, toggleFollowAthlete } = useUserHub();
  const followed = followedAthletes.includes(p.slug);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    recordRecentView({
      kind: "athlete", id: p.slug, title: p.name, sub: p.sport,
      href: "/athletes/" + p.slug,
    });
  }, [p.slug, p.name, p.sport]);

  return (
    <div>
      <button
        type="button"
        aria-pressed={followed}
        aria-label={"Follow " + p.name}
        data-testid={"button-follow-athlete-" + p.slug}
        onClick={() => setSaveFailed(!toggleFollowAthlete(p.slug))}
        className={"inline-flex min-h-11 items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold text-white transition-colors " +
          (followed ? "bg-[#12805c] hover:bg-[#11644a]" : "bg-[#c2410c] hover:bg-[#9a3412]")}
      >
        {followed ? <Check aria-hidden="true" className="h-4 w-4" /> : <Plus aria-hidden="true" className="h-4 w-4" />}
        {followed ? "Following" : "Follow"}
      </button>
      {saveFailed ? (
        <p role="alert" className="mt-2 text-sm text-amber-200">This browser couldn’t save the change.</p>
      ) : followed && (
        <p role="status" className="mt-2 text-xs text-white/80">
          Saved on this device. <Link className="font-bold underline" href="/athletes?following=yes">My athletes</Link>
        </p>
      )}
    </div>
  );
}
