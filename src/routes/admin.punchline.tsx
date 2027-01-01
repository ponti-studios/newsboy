import { Button } from "@ponti-studios/ui/primitives";
import { useFetcher } from "react-router";

import { BRAND_NAME } from "~/config/brand";
import { formatUsd } from "~/lib/admin/format";
import { getErrorMessage } from "~/lib/errors";
import { draftPunchlines } from "~/lib/punchline/generate.server";
import { PUNCHLINE_NAME } from "~/lib/punchline/rules";

export function meta() {
  return [{ title: `${BRAND_NAME} ${PUNCHLINE_NAME}` }, { name: "robots", content: "noindex" }];
}

export async function action() {
  try {
    return { ...(await draftPunchlines()), error: null };
  } catch (error) {
    return { drafts: [], costUsd: 0, error: getErrorMessage(error) };
  }
}

export default function GameAdminPunchline() {
  const fetcher = useFetcher<typeof action>();
  const busy = fetcher.state !== "idle";
  const result = fetcher.data;
  const passed = result?.drafts.filter((draft) => draft.puzzle).length ?? 0;

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{PUNCHLINE_NAME}</h1>
          <p className="text-muted-foreground mt-1">
            Test drafts from today&apos;s headlines. Nothing is saved.
          </p>
        </div>
        <fetcher.Form method="post">
          <Button type="submit" disabled={busy}>
            {busy ? "Writing…" : "Generate"}
          </Button>
        </fetcher.Form>
      </header>

      {result?.error && (
        <p role="alert" className="text-destructive text-sm">
          {result.error}
        </p>
      )}

      {result && !result.error && (
        <>
          <p role="status" className="text-sm">
            {passed} of {result.drafts.length} passed · {formatUsd(result.costUsd)}
          </p>
          <ol className="divide-y border-y">
            {result.drafts.map((draft, i) => (
              <li key={i} className="flex flex-col gap-1 py-4">
                <p className="font-medium">{draft.quip}</p>
                <p className={draft.puzzle ? "text-sm" : "text-destructive text-sm"}>
                  {draft.puzzle ? "Passed" : `Rejected: ${draft.rejected?.replaceAll("-", " ")}`}
                  <span className="text-muted-foreground"> · twists “{draft.idiom}”</span>
                </p>
                {draft.puzzle && (
                  <p className="text-muted-foreground font-mono text-sm break-words">
                    {draft.puzzle.cipher} (clue: {draft.puzzle.clue.cipher} ={" "}
                    {draft.puzzle.clue.plain})
                  </p>
                )}
                <a
                  href={draft.source.url}
                  className="text-primary text-sm underline-offset-4 hover:underline"
                >
                  {draft.source.title}
                </a>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}
