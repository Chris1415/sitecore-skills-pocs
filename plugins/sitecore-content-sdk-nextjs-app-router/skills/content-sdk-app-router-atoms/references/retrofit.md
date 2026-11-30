# Adding atoms to an existing App Router app

For an app that was not scaffolded from a `beta.atoms` template. A new app should use the scaffold in § 4 of the skill instead. Every file below is what that scaffold writes on stamp `20261105114751`; copy it, do not improvise. Work on a branch: the pins in step 1 change the whole SDK.

## 1. Pins

Set **every** `@sitecore-content-sdk/*` package the app has in `package.json` to the exact `beta.atoms` pin from § 1 of the skill (no `^`). The packages are on different version lines with one stamp. On `20261105114751`:

```json
"@sitecore-content-sdk/nextjs": "3.0.0-beta.atoms.20261105114751",
"@sitecore-content-sdk/cli": "2.5.0-beta.atoms.20261105114751",
"@sitecore-content-sdk/events": "2.2.0-beta.atoms.20261105114751",
"@sitecore-content-sdk/personalize": "2.2.0-beta.atoms.20261105114751",
"@sitecore-content-sdk/analytics-core": "2.2.0-beta.atoms.20261105114751"
```

A package not listed here: `npm view @sitecore-content-sdk/<name> dist-tags` and take its `beta.atoms` value.

Then `npm install` once, and check that `npm ls @sitecore-content-sdk/nextjs @sitecore-content-sdk/cli` shows one stamp. Run one install at a time: two overlapping installs can leave `node_modules` half-written.

## 2. Dependencies

```sh
npm install zod@^4 @tailwindcss/node@^4 clsx@^2.1.1 tailwind-merge@^3
npm install -D tsx
```

`zod` and `@tailwindcss/node` are needed by the SDK's atoms runtime; `clsx` and `tailwind-merge` by the reference atoms' `cn` helper; `tsx` runs the validator (`check-atoms.mts` in `design-library-atomic-validate`).

## 3. TypeScript alias

The reference atoms import `@/lib/atoms-utils` and `@/components/atoms/...`. In `tsconfig.json`:

```json
"compilerOptions": { "paths": { "@/*": ["src/*"] } }
```

Keep any alias the app already has.

## 4. The catalog entry

Exactly **one** `src/atoms/index.ts` (or `.tsx`) that exports `catalog` and `registry`. Take it, with the atoms, from `design-library-atomic-reference` (`references/adopt.md`), or write your own with `content-sdk-app-router-atom-create`.

## 5. CSS compiler at runtime

`instrumentation.ts` at the app root:

```ts
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('./instrumentation-node');
  }
}
```

`instrumentation-node.ts` next to it:

```ts
import { registerTailwindCssCompiler } from '@sitecore-content-sdk/nextjs/instrumentation';

await registerTailwindCssCompiler('src/app/globals.css');
```

If the app already has an `instrumentation.ts`, add the `nodejs` branch to its `register()`. Point the compiler at the stylesheet that holds the app's Tailwind setup and tokens.

## 6. `next.config.ts`

```ts
serverExternalPackages: ['@tailwindcss/node'],
```

Merge it into the existing config object; keep the app's other settings.

## 7. `Providers.tsx`

Add `theming` and `atomsConfig` to the existing `SitecoreProvider`. The router hook goes inside the component, before `return`:

```tsx
'use client';
import { compileCssForDocumentAction } from '@sitecore-content-sdk/nextjs/server-actions';
import { catalog, registry } from 'src/atoms';
import { useRouter } from 'next/navigation';
// plus the app's existing imports: SitecoreProvider, Page, scConfig …

export default function Providers({ children, page }: { children: React.ReactNode; page: Page }) {
  const router = useRouter();
  return (
    <SitecoreProvider
      /* the app's existing props: api, componentMap, page, loadImportMap … */
      theming={scConfig.theming}
      atomsConfig={{ catalog, registry, navigate: router.push, compileCssAction: compileCssForDocumentAction }}
    >
      {children}
    </SitecoreProvider>
  );
}
```

`scConfig.theming` is undefined when `sitecore.config.ts` sets no `theming`; that type-checks and only turns off live theme preview.

## 8. `sitecore.cli.config.ts`

Merge into the blocks the app already has; do not replace them:

```ts
import { ATOMS_CATALOG_METADATA_KEY } from '@sitecore-content-sdk/nextjs/atoms';
import { catalog } from 'src/atoms';

// in build.commands, replace a bare generateMetadata():
generateMetadata({ appInputs: { [ATOMS_CATALOG_METADATA_KEY]: catalog } }),

// next to build:
atoms: { validation: { breakOnError: false } },   // the CI policy is § 6 of the skill
componentMap: {
  paths: ['src/components'],
  exclude: [/* the app's existing excludes */ 'src/components/atoms/**', '**/*.schema.ts'],
},
```

Without the excludes, every atom becomes a rendering.

## 9. Scripts and git

`package.json` scripts:

```json
"sitecore-tools:atoms:validate": "sitecore-tools project atoms validate",
"sitecore-tools:atoms:update": "sitecore-tools project atoms update"
```

Put `sitecore-tools:atoms:validate` first in `build` and `dev`, as the scaffold does. In `.gitignore`, if `.sitecore/` is ignored:

```
.sitecore/*
!.sitecore/atoms.lock.json
```

The `!` line must come after the line that ignores `.sitecore/`. Ignoring the folder itself (`.sitecore/` rather than `.sitecore/*`) cannot be undone by any `!` line below it.

## 10. First lock and checks

```sh
npm run sitecore-tools:atoms:update        # writes .sitecore/atoms.lock.json
node <this skill>/scripts/check-atoms-lock.mjs --app . --fail-on-hash-blind
```

- **`Unknown arguments: atoms, update`** means the `sitecore-tools` that ran is not the pinned beta CLI (an older global one, or `npx` resolving another version). Check `npm ls @sitecore-content-sdk/cli` and run it through the npm script, not a bare `npx`.
- Then run `design-library-atomic-validate`, a type check and a production build. `sitecore-tools project build` generates `.sitecore/sites.json` and `metadata.json` and reads the tenant, so type errors about those two files before a build are expected.
- The generated component map must contain no atom.
