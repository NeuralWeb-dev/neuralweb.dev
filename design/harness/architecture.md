# NeuralWeb architecture: the harness owns the workflow

*2026-11-16. Covers three systems: Neural DB (`neuraldb`, NeuralKG2), the NeuralWeb samples
(`nlweb`, nlweb-samples) and QDFeeds (`qdfeeds`). Numbers come from each repository's
`docs/life-of-a-query.md` (2026-10-09) unless dated otherwise. The detailed target design for
Neural DB is `neuraldb/docs/architecture.md`; this document is the common approach across all three.*

## 1. The principle

None of these systems hands a question to a model and lets it work out what to do. **Code (the
harness) owns the workflow.** It holds the state and runs the steps in a fixed order. It decides
when to stop, and it enforces budgets, deadlines and permissions.

Models are called for **small, scoped judgments**, many of them, often in parallel. Each call
answers one narrow question with a small, typed output, for example:
- is this article about this question?
- which of these candidate places is the one named?
- does this rewrite keep the user's meaning?

The model never plans, chooses a tool, writes SQL or HTTP requests, or loops on its own. Where a
model helps the harness decide something, it picks one option from a set the code has already
validated.

## 2. Kinds of model call

Following `neuraldb/docs/architecture.md` §6, every model call is one of these:

| Tier | Output | Examples |
|---|---|---|
| 0 | none (code) | retrieval, BM25 and vector scores, plans, HTTP requests, arithmetic, sorting, rendering |
| 1 | a label or score for one item | QDFeeds and NeuralWeb samples relevance (strong / relevant / exclude) |
| 2 | one choice from a known set | Neural DB place, document, dimension and pair choices; yes/no condition checks |
| 3 | structured output with new text | query understanding, follow-up rewriting, query expansion, recipe triage |
| 4 | prose | result descriptions, summaries, answers |

Prefer the lowest tier that does the job, and **one judgment per item with code combining
the results**. Compare items jointly only where they genuinely compete, for example near-identical
organizations or current versus retired concepts.

## 3. How each system applies it

### Neural DB (question → numbers from public data sources)

- **The harness:** understand → per reading: slots → discover (ARD search per slot) → select →
  resolve entities → resolve attributes → plan → execute → combine → present. It backtracks by
  reading when an answer is not complete (`pipeline/run.py`).
- **Model calls:** understanding (a panel of 3), document selection, place, dimension and member
  choices, comparability and yes/no checks. That is 3 to 8 calls per question.
- **Never a model:** the ARD request, the plan, the HTTP requests, arithmetic, status or evidence.
  Execution is frozen, and a model call during execution is an error.
- **Source knowledge** lives in source-family plugins (SEC, Census, NIH). The engine has no
  source-name branches.
- **Budget per run:** at most 20 model calls, $1.00 and 90 s of model time.
- **Measured (2026-10-09):** median 9.6 to 19 s per question, mean under one cent.

### NeuralWeb samples (natural-language search over recipes, reviews, movies, trails, homes)

- **The harness:** an optional follow-up rewrite (tier 3) and recipe triage (tier 3). Then
  BM25F plus vector retrieval of about 40 candidates (tier 0), and relevance ranking in 3 parallel
  batches (tier 1). After that, optional expansion (tier 3), a describer over the top 8 (tier 4)
  and a summary (tier 4).
- **Small and fast where it matters:** ranking uses `gpt-oss-20b` at low effort, and each
  verdict streams to the page as soon as its JSON closes. Categorical verdicts (strong = 90,
  relevant = 70) are ordered by code.
- **A second model where the first proved unreliable:** a separate describer was added
  because the 20B ranker stated unsupported product facts in about a quarter of its descriptions
  (30-question Wirecutter test, 2026-10-05).
- **Failing open, step by step:** a failed rewrite searches the original query, a failed
  embedding falls back to BM25, and a failed describer shows the ranker's reasons.

### QDFeeds (a question → news articles, a search page, an RSS feed or a newsletter)

- **The harness:** embed the question (one call, cached) → retrieve up to 200 candidates limited
  to the tab's sources (tier 0) → reorder by closeness and recency (code) → judge 40 at a time
  in batches of 5, 8 calls in parallel (tier 1) → stop when 20 qualify or all are judged
  (code) → sort newest first and render (code).
- **About 1.5 s and 0.2 cents per page of 40 judged.** The upper limit is 40 ranking calls per query.
- **A failed ranking is HTTP 503, never an empty list.**

## 4. Why build it this way

- **Cost and speed.** Small models on small inputs, run in parallel. Latency is set by the slowest
  call in a round, not by a long chain of reasoning. All three systems answer for about a cent or less.
- **Predictability.** The same steps run for every query. Cost, latency and the number of model
  calls each have a fixed upper limit.
- **Traceability.** Every decision is recorded, so a wrong answer can be attributed to a step.
  Example (QDFeeds, 2026-11-16): "what was Bessent's role in Jensen Huang's case" found nothing
  under All. The trace showed the right article was 41st of 40 candidates, so the cutoff was at
  fault, not the model. The fix (judging in pages until enough qualify) was a code change.
- **Replaceable parts.** The model for each task, the store (Cosmos, Postgres, in-memory), the
  retrieval method and the source plugins change independently. Each task's contract is
  independent of the model serving it.
- **Evaluation per task.** A task with a fixed input and a typed output can have its own gold set,
  so a prompt or model change is measured on that task rather than guessed from end-to-end answers.

## 5. What we have learned

- **A judgment is only as good as the text the model sees.** QDFeeds items usually carry the
  publisher's one-sentence RSS summary. In a 172-character summary of "Bessent Faults Commerce
  Dept. for Failing to Blacklist Megaspeed", nothing links Megaspeed to Huang. A stricter
  prompt then rejected the right article. Five prompt versions traded one error for another, so
  the fix is longer descriptions.
- **Batches bias tier-1 judgments.** Judged in a batch of 5, an article that merely names
  Bessent was rated strong when nothing else in its batch did. Run alone with the other results,
  it was excluded. One item per call, or batches of items that genuinely compete, avoids this.
- **Model runs are noisy.** The same prompt on the same candidates returned 16 and then 21 results
  in two runs. Evaluate on three runs per question and report stable, flaky and consistently-wrong
  questions separately (`neuraldb/docs/architecture.md` §10).
- **Retrieval by meaning alone misses rare names.** One vector per article captures what it is
  mostly about, so a question about two people lands nearer the bigger story. The NeuralWeb samples already
  combines BM25 with vectors. QDFeeds needs the same.
- **Fixed cutoffs belong to code, and code can lift them.** Judging until enough qualify, with a
  ceiling, keeps the worst-case cost known without dropping answers just past an arbitrary line.
- **Silent failure is the real danger.** The NeuralWeb samples show "No matching results found" when a ranking
  batch fails, so a broken answer looks like an empty one. Each harness must distinguish no data,
  unsupported, ambiguous and provider failure. Neural DB's receipts and QDFeeds' 503 do this;
  the samples do not yet.

## 6. Rules that hold in all three

1. Code owns the order of steps, the stopping rule, budgets, retries, caching and permissions.
2. No model call writes a plan, a query, SQL or an HTTP request, and none runs during execution.
3. A model decision returns a typed result from a known set. A malformed reply is a failure,
   retried once, never guessed at.
4. Failures are reported as failures, not as empty answers or zeros.
5. Every shown result traces back to retrieved data and the judgment that kept it.
6. Each task is evaluated on its own, with pinned model and prompt versions.

## 7. Where to read more

| System | Repository | Detailed docs |
|---|---|---|
| Neural DB | `neuraldb` (NeuralWeb-dev/neural-db) | `docs/architecture.md` (target design), `docs/life-of-a-query.md`, `docs/pipeline.md` |
| NeuralWeb samples | `nlweb` (rvguha/nlweb-samples) | `docs/life-of-a-query.md` |
| QDFeeds | `qdfeeds` (NeuralWeb-dev/qdfeeds) | `docs/architecture.md`, `docs/life-of-a-query.md` |
