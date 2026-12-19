---
"@ai-hero/sandcastle": patch
---

The parallel planner templates honor the issue tracker's recorded dependencies. `sandcastle init` asks `gh issue list` for each GitHub issue's `blockedBy` and `blocking` relationships, so the planner sees the recorded edges instead of inferring a dependency graph from issue text alone: an issue blocked by an open issue could be planned as unblocked when the inference missed the recorded edge, and its work then ran in parallel with the issue it depends on. The plan-prompt marks the recorded edges authoritative, asks the planner to transcribe each planned issue's open blockers into a `blockedBy` field, and the scaffolded main file defers a planned issue whose `blockedBy` is still non-empty to a later wave, re-planning it once its blockers have merged. The added `gh` fields need a gh release that knows issue dependencies.
