# ADR 0001 — Incremental React UI migration

Status: accepted design direction, implementation pending. 2026-12-04.
Context: React Router wraps a monolithic imperative workspace; hard-coded and duplicated styles previously caused unreadable controls. Product requires dense project controls and offline runtime. Owner requested design first and conventional code/docs organization.
Decision: React feature modules, Tailwind v4 CSS-first, shadcn/ui Radix primitives and Lucide; semantic design tokens, compact default, system/light/dark; retain pure schedule logic and SVG pointer semantics. TanStack Table/Virtual and form helpers adopted only where needed. Preserve SQLite/Drizzle, revision protection, no CDN. Stage compiled offline runtime before replacing legacy. Do not upgrade unrelated dependencies.
Alternatives: keep imperative DOM/CSS (short-term only), full rewrite (rejected due regression risk), generic prebuilt dashboard (rejected due density and domain workflows).
Consequences: temporary legacy bridge and theme compatibility; package compatibility/audit and browser parity gates; no claim of migration completion at design stage. See frontend architecture and roadmap.
