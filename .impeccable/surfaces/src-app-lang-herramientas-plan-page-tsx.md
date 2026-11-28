---
version: 1
slug: "src-app-lang-herramientas-plan-page-tsx"
primary_target: "src/app/[lang]/herramientas/plan/page.tsx"
related_targets: ["src/lib/game-plan.ts","src/i18n/messages/plan.ts"]
---

# Plan de partida (/herramientas/plan)

Mode: Read. Code-led (Read surface). Extends the established DeadKeys deco world (ox/wine grounds, brass rules, ivory text, Poiret display, Josefin body); no DESIGN.md change.

Audience: Deadlock players learning the macro rhythm of a match: when jungle camps, breakables and bridge buffs appear, what each source pays, and when real matches take objectives and the Mid Boss.
Content: game rules from /v1/assets (misc-entities, npc-units, generic-data, convars) and real averages from /v1/analytics/game-stats filtered by rank (`?rango=`). Urn and trooper-wave timings are not published by the API (float convars come back null): say so, never invent them.
Confirmed answers: first viewport = timeline; rank filter = yes. Revision (user, 2026-11-28): the plan must be visual, with the in-game art of every event, like a schedule of plates (reference shown by the user: deadlock.d1esports.pro/plan-de-partida; take the idea, not its look or assets). Urn, rift, mid crates and Mid Boss respawn sequence come from deadlock.wiki (checked 2026-11-28) and are credited.

## Direction contract

THESIS: the match as a deco timetable. Every event is a framed plate carrying its in-game art (API renders and icons; authored brass line art where the API has none), hung in order on a brass rail with its minute on a plaque; refuses the text list and the stat-card grid.
OWN-WORLD: ox/wine ground, brass rail with nodes, plates with a dark ox-deep stage behind the art and a brass plaque for the minute (Barlow condensed numerals), ivory titles, brass-dim hairlines; verdigris never used for status here; real-match landmarks in ivory.
STORY: see the whole schedule at a glance with pictures, then read each phase (lanes, mid game, late) with what appears and what pays, then check the precise ruler, soul sources and reward table.
FIRST VIEWPORT: header, rank chips, then the timetable rail: ten plates in one row at desktop (horizontal snap scroll on phones), each art ~88px, minute plaque above, name and respawn below.
FORM: timetable rail + phase columns with art cards + existing ruler and ledgers; seed: none (pinned) — user revision "un plan de partida debe ser visual".
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
