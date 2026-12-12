# Copilot Instructions — helse-speil

Speil is a sickness benefit case processing tool ("saksbehandlerverktøy for sykepenger") for NAV, the Norwegian Labour and Welfare Administration. The UI is in Norwegian.

## Commands

```bash
pnpm install          # Install dependencies (requires NPM_AUTH_TOKEN for @navikt packages)
pnpm run dev          # Start dev server on port 1234 (uses Turbopack)
pnpm run build        # Production build (Next.js standalone)
pnpm run lint         # oxlint
pnpm run lint:fix     # oxlint with auto-fix
pnpm run format       # oxfmt
pnpm run format:check # oxfmt --check
pnpm run tsc          # Type-check (TypeScript 7)
pnpm run test         # Run all tests (Vitest)
pnpm run test -- src/utils/date.test.ts              # Run a single test file
pnpm run test -- --testNamePattern="rendrer"          # Run tests matching a name pattern
pnpm run test:watch                                   # Watch mode
pnpm run generate-rest      # Regenerate REST types and React Query hooks via Orval
```

`typescript` is TypeScript 7. TypeScript 7.0 has no compiler API, so no tool in the chain may depend on it. `next build` type-checks through the `tsc` CLI (`experimental.useTypeScriptCli`, on by default), and `@orval/zod` brings its own TypeScript 6. Before adding a tool that imports `typescript` as a library, check that it works with 7.x. TypeScript 7.1 is expected to ship a new compiler API.

Linting uses **oxlint** only (`.oxlintrc.json`), with no ESLint and no JS plugins. Disable comments use the `eslint-disable-next-line <rule>` syntax, which oxlint reads. `pnpm run lint` reports disable comments that no longer suppress anything. `no-restricted-imports` forbids `../../` imports and, in route files, static imports of mock code. The mock pattern uses `importNamePattern: ".*"` so that it does not apply to dynamic `import()`, which is how mock code is meant to be loaded.

## Architecture

### Next.js App Router with separate route components

The app uses **Next.js 16 App Router**. Page layouts and routing live under `src/app/`, but the actual UI components for each route live under `src/routes/` (e.g., `src/routes/saksbilde/`, `src/routes/oversikt/`). App Router pages in `src/app/` are thin wrappers that render components from `src/routes/`.

The main routes are:

- `/` — Task overview (`src/routes/oversikt/`)
- `/person/[personPseudoId]/*` — Case view ("saksbilde") with sub-routes for daily overview, eligibility criteria, sickness benefit basis, assessment criteria, and additional income

### API layer: REST (React Query / Orval)

The app talks to the backend ("spesialist") over REST via TanStack React Query. Hooks and types for spesialist and every other backend are generated from the backend's OpenAPI spec with Orval into `src/io/rest/generated/`. When a backend's API changes, start the backend locally (port per project in `orval.config.ts`) and run `pnpm run generate-rest:<project>`. Never edit these files manually.

The person shown in the case view comes from `GET /api/personer/{pseudoId}/saksbilde`. Use `useFetchPersonQuery` in `src/state/person.ts` to read it, and `useOppdaterPersonICache` to update it after mutations. Polymorphic types (periods, vilkårsgrunnlag, hendelser, overstyringer, historikkinnslag) are discriminated on the `type` field, e.g. `'ApiBeregnetPeriode'`.

### Backend proxy pattern

REST API routes under `src/app/api/spesialist/` act as a proxy: in local dev they return mock data from `src/spesialist-mock/`, in deployed environments they forward requests to the real spesialist backend with OBO (On-Behalf-Of) token exchange. This is handled by `stubEllerVideresendTilSpesialist` in `src/app/api/spesialist/common.ts`. Test persons for the mock live in `src/spesialist-mock/data/personer/*.json` as `{ saksbilde, person }`, the responses from `GET /api/personer/{pseudoId}/saksbilde` and `GET /api/personer/{pseudoId}`. The "Kopier persondata" shortcut (Alt+P) copies a person in this format, and `pnpm run import-testperson` saves it as a new file.

### State management: Jotai

Client-side state is managed with **Jotai** atoms (not Redux or Zustand). Atoms live in `src/state/`. Helper functions `atomWithSessionStorage` and `atomWithLocalStorage` in `src/state/jotai.ts` provide persistent storage variants. The provider tree in `src/app/providers.tsx` wraps React Query, Jotai, and theme providers.

### Environment configuration

Environment variables are validated with Zod schemas in `src/env.ts`. `erLokal` / `erDev` / `erProd` flags control environment-specific behavior. `browserEnv` is available client-side; `getServerEnv()` is server-only and lazily validated.

## Conventions

### Function declarations over arrow constants

Declare components, hooks and helper functions with the `function` keyword, not as arrow functions assigned to a `const`. This applies to exported components (`export function SimuleringView(...)`), local helpers and test helpers alike. Hoisting is a bonus: mutually recursive helpers work without reordering.

Two exceptions. Keep `const` when a type annotation belongs on the binding rather than the signature, as in `src/test/data/` where every builder is `export const enUtbetaling: OverridableConstructor<Utbetaling> = (overrides) => ({...})`. Inline callbacks (`map`, `filter`, event handlers passed as props) stay as arrow functions.

Place exported components at the top of the file and helper functions at the bottom.

### Path aliases

Always use path aliases for imports. Relative imports may go at most one level up (`./x` or `../x`); oxlint's `no-restricted-imports` rejects `../../`. `vitest.setup` is the exception. Key aliases:

- `@/` → `src/`
- `@components/`, `@hooks/`, `@io/`, `@state/`, `@utils/`, `@routes/`, `@typer/` → corresponding `src/` subdirectories
- `@saksbilde/` → `src/routes/saksbilde/`
- `@oversikt/` → `src/routes/oversikt/`
- `@test-utils`, `@test-wrappers`, `@test-data/` → test helpers in `src/test/`

### Testing

Tests use **Vitest** with **Testing Library** and **vitest-axe** for accessibility checks. Import `render`, `renderHook`, and `screen` from `@test-utils` (not directly from `@testing-library/react`) — this custom wrapper auto-provides a React Query client, Jotai provider, and BrukerContext. You can pass `atomValues` as an option to `render()`.

`next/navigation` is globally mocked via `next-router-mock` in `vitest.setup.tsx`.

### Form validation

Form schemas use **Zod v4** (imported as `zod/v4`) with **react-hook-form** and `@hookform/resolvers`. Schemas live in `src/form-schemas/`.

### Write access (skrivetilgang)

Users without write access see the same UI as caseworkers. Menus, modals, forms and edit modes open as usual. Only the control that changes data is disabled, with a tooltip explaining why. The backend still enforces access; this is presentation only.

- A button that sends a request (POST/PUT/PATCH/DELETE via a mutation), or stores changes locally that a later request sends, uses `ButtonKreverSkrivetilgang` from `@components/skrivetilgang/ButtonKreverSkrivetilgang`. It takes the same props as Aksel `Button`.
- A menu item that sends a request uses `ActionMenuItemKreverSkrivetilgang` from `@components/skrivetilgang/ActionMenuItemKreverSkrivetilgang` instead of `ActionMenu.Item`.
- Buttons that only open a menu, modal or form, or navigate, stay a plain `Button`.
- For other controls (Switch, plain `<button>`), use `readOnly` or `aria-disabled` and wrap the control in a Tooltip with `UTEN_SKRIVETILGANG_TEKST` from `@components/skrivetilgang/utenSkrivetilgang`. See `DialogFerdigstiltSwitch` and `Avhuking`.
- Do not hide actions with `VisHvisSkrivetilgang`. It is kept only for the feedback widget.
- Without write access, these components use `aria-disabled`, not `disabled`, so the control can still get focus and show its tooltip. Tests for that case assert `toHaveAttribute('aria-disabled', 'true')`, not `toBeDisabled()`. A test that clicks the control needs `useHarSkrivetilgang: () => true` in its `@hooks/brukerrolleHooks` mock.

### Styling

**Always reach for Aksel layout primitives before Tailwind utilities.** `VStack`, `HStack`, `HGrid`, `Box`, `Page` and `Bleed` cover nearly all layout needs, and their `gap`, `padding*` and `margin*` props take design tokens (`space-16`, `space-24`) that stay in sync with the design system. Do not write `flex flex-col gap-4` or `grid grid-cols-2` when a primitive does the same job. `VStack` and `HStack` are `OverridableComponent`s, so `as="article"` keeps the right semantics. Note that `HGrid columns={2}` renders `repeat(2, minmax(0, 1fr))`, not `1fr 1fr` — pass the string when the distinction matters. Primitives have no border props, so borders stay in `className`.

Uses **Tailwind CSS v4** with NAV's design system (`@navikt/ds-react`, `@navikt/ds-css`, `@navikt/ds-tailwind`). Aksel's design tokens are loaded as a v4 theme via `@import '@navikt/ds-tailwind/v4'` in `src/app/globals.css` — there is no `tailwind.config.ts`. Tokens are exposed as `ax-*` utilities (`bg-ax-bg-default`, `text-ax-text-danger`, `rounded-ax-radius-8`). Prefer `ax-*` utilities over Tailwind's default palette so light and dark theme stay in sync. Some components also use CSS Modules (`.module.css` / `.module.scss`). The `classnames` and `tailwind-merge` packages are available for composing class names.

### Icons, tooltips and accessible names

Aksel icons always render `role="img"`, so every icon needs either a name or `aria-hidden`. Pick one pattern per case:

- **Icon-only button**: wrap it in Tooltip and hide the icon. `<Tooltip content="Lukk"><Button icon={<XMarkIcon aria-hidden />} /></Tooltip>`. Tooltip sets `aria-label` on the button. Do not add `title` or `aria-label` yourself. With `ActionMenu.Trigger` or `Dialog.CloseTrigger`, the Tooltip goes outside the trigger.
- **Icon next to visible text** (button with text, Tag, link, heading): `aria-hidden`.
- **Standalone icon that carries meaning**, not interactive: `title` on the icon, describing what it means ("Oppfylt"), not what it looks like ("Sjekkmerke ikon").
- **Icon with a Tooltip**: put `role="img"` on the wrapper and `aria-hidden` on the icon, so the Tooltip's `aria-label` names it. See `Kilde` and `PeriodeCard`.
- **Tooltip on text, Tag or another non-interactive element**: add `describesChild`. Without it, Tooltip's `aria-label` replaces the visible text for screen readers.
- **CopyButton**: label it with Tooltip, never `title`.
- **Tooltip inside `InternalHeader`**: use `HeaderTooltip` from `@components/header/HeaderTooltip`. The header is always dark, and a plain Tooltip inherits that theme.

The custom icons in `src/components/ikoner/` take `title` like Aksel icons and are `aria-hidden` when it is missing. No lint rule enforces this, so check for an icon in an `icon=` prop without `aria-hidden`, and for `title` on `Button` or `CopyButton`, in review.

### Code formatting

Formatting uses **oxfmt** (`.oxfmtrc.json`): 4-space indentation, single quotes, 120 char print width, trailing commas, and built-in import and Tailwind class sorting. Import order: `./globals.css` → third-party → `@navikt/*` → other scoped packages and project aliases → relative imports → styles. Generated code under `src/io/rest/generated/` and `src/io/sanity/generated/` is formatted without import sorting. Run `pnpm run format` (or `node_modules/.bin/oxfmt`) after editing; `pnpm run format:check` verifies.

### React Compiler

The React Compiler is enabled (`reactCompiler: true` in `next.config.ts`). Do not add `useMemo`, `useCallback` or `React.memo` in new code: compute derived values directly in the render body.

Vitest runs without the compiler, so tests do not catch bugs that only appear under memoization. The compiler caches `form.register(...)` per `form`, and the ref callback never runs again. Pass `{ keepFieldsRef: true }` when calling `form.reset` on a mounted form, or the fields lose their registration: inputs stop updating form state and reset values do not reach the DOM.

When a `useEffect` needs a value derived from a prop, compute it inside the effect and list the prop (not the derived value) as the dependency, so the effect does not run on every render in tests. Pass such props from reducer or query state: a collection the parent builds in its render body, such as `alleOverstyrteDager` in `OverstyrbarUtbetaling` or a `data ?? []` fallback, is a new object every render and reruns the effect each time.
