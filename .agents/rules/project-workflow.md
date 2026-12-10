# Project Workflow Rules (`e:\Mobile-Service`)

- **Keep Architecture Doc Updated:** Whenever any change happens to routes, portals, database models, external services, workers, or deployment structure, always update `PROJECT_ARCHITECTURE.md` (keep it minimal, visual with Mermaid flowcharts, and easy for non-coders to understand).
- **Re-index After Every `git pull` / `git push`:** After running `git pull` or `git push` in `e:\Mobile-Service`, always re-index the repository in `codebase-memory` MCP (`index_repository` with `repo_path: "e:\\Mobile-Service"`, `mode: "full"`).
- **Never Remove Functions Without Permission:** Do not remove any existing function; if removal seems needed, ask the user for permission first.
