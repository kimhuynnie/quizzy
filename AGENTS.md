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

- Quiz sets are stored in Lovable Cloud (`quiz_sets`, no browser policies) and reached only through `src/lib/quiz/sets.functions.ts`; the set ID grants read, a hashed edit key grants write. No sign-in or paid API. `src/lib/quiz/store.ts` (localStorage) is the device's list and offline copy that syncs up. Why: user asked for durable storage with view/edit links and no accounts.
- Question/answer parsing, grading and PDF line layout are pure modules in `src/lib/quiz/` with tests in `src/test/quiz-rules.test.ts`; UI never parses text itself. Why: these rules decide what users study and how they are scored.
- PDF (`pdfjs-dist` legacy build) and DOCX (`jszip` + own OMML→LaTeX converter) readers are browser-only and loaded with dynamic `import()` from event handlers. Why: they break SSR.
- Math is rendered through `MathText` (KaTeX, `$...$` delimiters); on a KaTeX error it shows the raw source instead of guessing.
- The app name comes from `src/lib/brand.ts`.
