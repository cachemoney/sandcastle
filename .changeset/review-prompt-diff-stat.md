---
"@ai-hero/sandcastle": patch
---

Inline `git diff --stat` instead of the full `git diff` in the `sequential-reviewer`, `parallel-planner-with-review`, and `parallel-planner-with-review-opencode` `review-prompt.md` templates, and instruct the reviewer to run `git diff {{TARGET_BRANCH}}...{{BRANCH}}` or read the changed files directly. Prevents `spawn E2BIG` under Bubblewrap and Seatbelt when a branch diff exceeds the OS per-argument length limit (`MAX_ARG_STRLEN` / `ARG_MAX`).
