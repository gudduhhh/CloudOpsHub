<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- All data access goes through `src/lib/api.ts` (async, plain serialisable results) using the Lovable Cloud browser client; screens never query the database directly. Why: access rules run as the signed-in person and one file maps rows to app types.
- Signed-in pages live under `src/routes/_authenticated/` and read data with React Query `useQuery` in the component (never a route loader), showing loading and error where the data appears; after a write, invalidate the matching keys (`["shipments"]`, `["shipment"]`, `["alerts"]`, `["sensors"]`, `["notifications"]`, `["team"]`, `["org"]`, `["prefs"]`, `["me"]`). Why: the server render has no user token, so private queries only run in the browser.
- Sign-in is Lovable Auth (`lovable.auth`); roles are rows in `public.user_roles` read through `my_role()` in every policy, and `src/lib/permissions.ts` mirrors them only to shape the screen. Why: the database is the enforcing layer.
- The signed-in person, role, hubs, organization settings and preferences come from `useApp()` (`src/hooks/use-app.tsx`), provided by `src/routes/_authenticated.tsx`. Why: one source for who is signed in.
- Filters, ranges, tabs, paging and the selected record live in the URL via a `validateSearch` function built with `src/lib/search-params.ts`. Why: views stay shareable and survive reloads.
- Shipment health (`shipments.health`), audit history and notifications are produced by database triggers, not by app code. Why: they must hold whoever writes the row.
- Components are grouped by area under `src/components/{layout,dashboard,shipments,alerts,sensors,reports,settings,shared}`; shared types live in `src/types`; every temperature, date and time is formatted by `src/lib/formatters.ts`, which reads the unit and formats from `src/lib/display.ts`. Why: one definition per concept, and settings apply everywhere.
- Colours come only from the tokens in `src/styles.css`; status colours are `critical`, `warning`, `success` with `-soft` backgrounds. Why: red, amber and green must only ever mean status.
