# Writing extra answers (src/lib/data/more-N.ts)

Goal: a player who types a rare but correct answer gets the right score at once, without waiting for review.

- One file per week: `src/lib/data/more-N.ts` exporting `MORE_N`, then add it to `src/lib/data/more.ts` (import + spread).
- Key = prompt id printed by `npx tsx tools/review/next-more.ts`. Only write keys that script prints.
- Value = `'es/fr/en:share|alias;alias, …'`, the same format as the day files. A single name (no slashes) is used in every language: only do that for names that are the same everywhere (people, films, brands, cities). Give real translations otherwise.
- Prompts about **words** (starts with a letter, word of N letters, starts with «tri»…) must be language-specific: `{ es: '…' }` (add fr/en only with genuine French/English words).
- 15–40 answers per prompt, all clearly correct and spelled perfectly, NOT already in the printed list, and rarer than most of it. Look at the list's own % to calibrate.
- share: 0.5–1 known but less obvious · 0.15–0.4 niche · 0.12 very rare. Never below 0.12 (0.05–0.1 are DITOO and stay for the hand-made lists). An item without a share counts 0.15.
- Never: jokes, insults, real people where the prompt asks for fiction (and the reverse), things that only fit loosely, duplicates, made-up titles. No commas inside a name (commas separate answers); no straight apostrophes (use ’).
- Check before pushing: `npx svelte-check --threshold error` and `npm run build` pass, and `npx tsx tools/review/next-more.ts` no longer lists the days you covered.
