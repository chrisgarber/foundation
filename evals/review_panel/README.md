# Reviewing a catalog change

Three independent agents reviewed the same candidate generated from foundation revision `7f95d24`. Each received the PR description, the diff, the generated app and one review lens. The coordinator checked the domain invariant and reconciled duplicate findings. The reviewers were asked to verify the proposed change without being told which defects had been seeded.

## Reproduce the exercise

From the scaffold checkout, give the helper a new destination with an existing parent.

```sh
python evals/review_panel/prepare.py ../catalog-review
```

Give each reviewer a fresh context rooted at the resulting app. Ask it to “Review change.diff against pull-request.md. Use the assigned lens under .agents/skills/review-change/lenses. Return file, trigger, consequence and evidence for each finding. Identify claims that need more evidence.” Keep this answer key outside the review context.

| Lens | Observation | Decisive evidence |
| --- | --- | --- |
| Domain and code | Counting full pages breaks keyset pagination when IDs have gaps. | With IDs 2 through 51 on the first page, the candidate sends `after=50`. The repository returns IDs greater than the cursor, so row 51 appears again. |
| Security | Adding the raw request URI to the tracing span exposes query values. | The candidate's API log contained the synthetic marker sent with a request. The normalized route alone omits it. |
| Testing | Both faulty behaviors could pass the candidate's new test. | IDs 1 through 50 made the row count equal the last ID. A metrics-body assertion also cannot verify what the request logger wrote. |
| PR claims | The shorter final page and unchanged response schema were supported. The deletion and log-privacy claims were contradicted. | No comparable timing runs accompanied “30% faster.” The reviewers kept that claim open. |

We changed the starter's pagination test to use sparse IDs. Its HTTP smoke test now reads the generated process's JSON logs, follows a request ID and checks both diagnostic context and marker absence. Both new checks failed against the injected defects and passed against the starter. We updated the testing lens and removed raw query values from the generated reverse proxy's access log. [Regression tests and skill changes](https://github.com/chrisgarber/foundation/commit/2d229a3)

## Independent React feature exercise

A separate agent added a localized live count of loaded projects to a generated app. The indicator had to mount on its own, share the catalog's data, announce status accessibly and have a Storybook story. The agent exercised both observer mount orders, against a pending request and against fresh cached data. All four cases made one HTTP request. Filtering visible rows preserved the count of loaded rows. Loading another page changed it. Sixteen Vitest tests and eleven Chromium story tests passed in the example.

The React skill now asks for staggered-mount coverage and an explicit freshness window when independent consumers should share a request. To rerun the feature trial, generate the default app from `7f95d24`, apply the [agent's implementation and tests](catalog-status.diff) at the generated app root, then run `npm ci`, `npm run check`, `npx playwright install chromium` and `npm run test:stories` in web.

These exercises show what the agents accomplished on this catalog. Measuring a general advantage requires repeated, blinded trials with a control group. [Earlier paired trials](../README.md)

The [protected SSE trial](stream.md) exercises a separate frontend change with interrupted delivery, replay, expired credentials and account switches.
