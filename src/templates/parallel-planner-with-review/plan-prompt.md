# ISSUES

Here are the open issues in the repo:

<issues-json>

!`{{LIST_TASKS_COMMAND}}`

</issues-json>

The list above has already been filtered to issues ready for work.

# TASK

Analyze the open issues and build a dependency graph. For each issue, determine whether it **blocks** or **is blocked by** any other open issue.

Recorded dependencies come first. When the issue data records an issue's blockers (GitHub calls the field `blockedBy`), those edges are ground truth: an issue with a blocker that is still open is blocked, whatever your reading of the code suggests. Use the rules below only to find dependencies the tracker doesn't record.

An issue B is **blocked by** issue A if:

- B requires code or infrastructure that A introduces
- B and A modify overlapping files or modules, making concurrent work likely to produce merge conflicts
- B's requirements depend on a decision or API shape that A will establish

An issue is **unblocked** if it has zero blocking dependencies on other open issues: no recorded blocker that is still open, and no inferred blocker under the rules above.

For each unblocked issue, assign a branch name using the exact format `sandcastle/issue-{id}` (no slug or other suffix). This must be deterministic so that re-planning the same issue always produces the same branch name and accumulated progress is preserved.

# OUTPUT

Output your plan as a JSON object wrapped in `<plan>` tags:

<plan>
{"issues": [{"id": "42", "title": "Fix auth bug", "branch": "sandcastle/issue-42", "blockedBy": []}]}
</plan>

Include only unblocked issues. If every issue is blocked, include the single highest-priority candidate (the one with the fewest or weakest dependencies).

Each issue's `blockedBy` lists the numbers of the blockers recorded for it that are still open — the ones that appear in the issue list above — transcribed exactly as the data records them. The runner defers a planned issue whose `blockedBy` is non-empty until its blockers have merged, so an edge left out runs in parallel with the issue it blocks.

Always emit the `<plan>` tags, even when there is nothing to do. If there are no issues to work on at all, output `<plan>{"issues": []}</plan>` so the run can exit cleanly.
