# Source and build

`bin/contentful-personalization.mjs` is generated. Do not edit it by hand.

- **Source:** TypeScript workflow in
  [`src/skills/contentful-personalization`](https://github.com/contentful/skills/tree/main/src/skills/contentful-personalization),
  built with [`@contentful/skill-kit`](https://github.com/contentful/skill-kit).
- **Build:** `pnpm install && pnpm run build` from the repository root regenerates this directory.
- **Verification:** CI rebuilds every pull request and fails if the committed bundle, `SKILL.md`, or
  references differ from the source, so the shipped bundle always matches reviewed source.
