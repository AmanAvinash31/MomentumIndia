#!/usr/bin/env python3
"""Build client/src/data/roster-years-overlay.json from docs/research/years-*.txt.

Each research file lists participants per Games edition (from the cited
source). A name is matched to a roster row only when exactly ONE row fits:
exact normalised-name match, then (if several) the sport hint, then a
first+last-word match restricted to rows whose sport fits. Unmatched or
ambiguous names are reported and NEVER guessed. The overlay only adds a
year for a Games the roster row already lists.
"""
import json, re, sys, glob, unicodedata, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rows = json.load(open(f"{ROOT}/client/public/athletes-all.json"))["rows"]
ALIAS = {  # source name -> roster slug (checked by hand against the roster row's sport/Games)
    "Muhammad Ajmal": "muhammed-ajmal-variyathodi", "P. V. Sindhu": "pusarla-venkata-sindhu",
    "P. R. Sreejesh": "sreejesh-ravindran", "Saikhom Mirabai Chanu": "mirabai-chanu",
    "Rhythm Sangwan": "rythym-sangwan",
    "Jyothi Surekha": "jyothi-surekha-vennam", "Rudrankksh Patil": "patil-rudrankksh-balasaheb",
    "R Praggnanandhaa": "rameshbabu-praggnanandhaa", "R Vaishali": "rameshbabu-vaishali",
    "Bhavani Devi": "c-a-bhavani-devi", "Narender Berwal": "narinder-berwal",
    "Sai Kishore": "ravisrinivasan-sai-kishore", "N. Sikki Reddy": "sikki-reddy",
    "Ancy Sojan": "ancy-sojan-edappilly", "Bindyarani Devi": "bindyarani-devi-sorokhaibam",
    "Savitha Shri B": "savitha-shri-baskar", "Arjun Lal Jat": "arjun-lal",
    "Srikanth Kidambi": "k-srikanth", "Seema Punia": "seema-antil",  # same athlete (Seema Antil / Punia)
    "Praveen Kumar": "praveen-kumar-2003",  # para high jump T64 (Wikipedia: Praveen Kumar (para-athlete, born 2003))
}
def norm(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z ]", " ", s).split()
def key(s): return " ".join(sorted(norm(s)))
by_key, by_slug = {}, {r["slug"]: r for r in rows}
for r in rows: by_key.setdefault(key(r["name"]), []).append(r)
def sport_ok(r, hint):
    s = (r["sport"] or "").lower(); h = hint.lower()
    return not h or h in s or (h == "hockey" and "hockey" in s) or (h == "athletics" and ("athletic" in s or "track" in s or "walk" in s or "jump" in s or "throw" in s))
def match(name, hint):
    if name in ALIAS: return by_slug.get(ALIAS[name]), "alias"
    c = by_key.get(key(name), [])
    if len(c) > 1: c = [r for r in c if sport_ok(r, hint)]
    if len(c) == 1: return c[0], "exact"
    if not c:
        t = norm(name)
        c = [r for r in rows if norm(r["name"])[:1] == t[:1] and norm(r["name"])[-1:] == t[-1:] and sport_ok(r, hint) and r["games"]]
        if len(c) == 1: return c[0], "first+last+sport"
    return None, "ambiguous" if c else "missing"
entries, report, sources = {}, {"added": 0, "already": 0, "no_game": 0, "unmatched": []}, {}
for f in sorted(glob.glob(f"{ROOT}/docs/research/years-*.txt")):
    games = year = None
    for line in open(f, encoding="utf-8"):
        line = line.strip()
        if line.startswith("# Source URL"):
            m = re.match(r"# Source URL ([A-Za-z ]*\d{4}): (\S+)", line)
            if m: sources[m.group(1)] = m.group(2)
        if not line or line.startswith("#"): continue
        m = re.match(r"\[(.+)\|(\d{4})\]", line)
        if m: games, year = m.group(1), int(m.group(2)); continue
        name, _, hint = line.partition("@")
        r, how = match(name.strip(), hint.strip())
        if not r: report["unmatched"].append((games, year, name.strip(), how)); continue
        if games not in r["games"]: report["no_game"] += 1; continue
        if year in r["years"].get(games, []): report["already"] += 1; continue
        entries.setdefault(r["slug"], {}).setdefault(games, [])
        if year not in entries[r["slug"]][games]: entries[r["slug"]][games].append(year); report["added"] += 1
for s in entries:
    for g in entries[s]: entries[s][g].sort()
out = {"note": "Years added from cited sources; merged by the roster loaders. Only for Games a row already lists.",
       "retrieved": "2026-11-30 (stored copy)", "sources": sources, "entries": dict(sorted(entries.items()))}
json.dump(out, open(f"{ROOT}/client/src/data/roster-years-overlay.json", "w"), indent=1, ensure_ascii=False)
print("added", report["added"], "rows", len(entries), "already", report["already"], "no_game", report["no_game"])
print("UNMATCHED", json.dumps(report["unmatched"], ensure_ascii=False))

# v1.4.182 — the overlay was never read at runtime (the loaders are
# JSON-free by design), so the researched years are merged INTO the roster
# data files here. Idempotent: only adds years to a Games the row already
# lists, never removes or alters an existing year. Both copies stay
# byte-identical (a batch-2 test asserts it).
def merge_into_roster():
    import shutil
    pub = f"{ROOT}/client/public/athletes-all.json"
    d = json.load(open(pub, encoding="utf-8"))
    added_rows = added_years = 0
    for r in d["rows"]:
        add = entries.get(r["slug"])
        if not add: continue
        changed = False
        for g, ys in add.items():
            if g not in r["games"]: continue
            cur = r["years"].get(g, [])
            merged = sorted(set(cur) | set(ys))
            if merged != cur:
                added_years += len(merged) - len(cur); r["years"][g] = merged; changed = True
        added_rows += changed
    out = json.dumps(d, separators=(",", ":"), ensure_ascii=False)
    open(pub, "w", encoding="utf-8").write(out)
    shutil.copyfile(pub, f"{ROOT}/client/src/data/athletes-all.json")
    print(f"merged into roster: {added_rows} rows, {added_years} years")
merge_into_roster()
