# NeuralNest — Development and Git Workflow

## Suggested repository layout

If frontend and backend are maintained separately, use two repositories and link their API documentation. If the team prefers a monorepo, a possible layout is:

```text
neuralnest/
├── apps/
│   ├── web/              # React + TypeScript frontend
│   └── api/              # Node.js + Express backend
├── services/
│   └── ai-model/         # Optional Python + FastAPI service
├── packages/
│   └── contracts/        # Shared API types/OpenAPI-generated types, if useful
├── docs/
├── .gitignore
└── README.md
```

## Branch model

- `main`: stable version suitable for a demo.
- `develop`: optional shared integration branch.
- `feature/<name>`: new feature work.
- `fix/<name>`: bug fixes.

Keep pull requests focused. Review API contract changes with both frontend and backend contributors.

## Feature workflow

1. Create or select a tracked issue.
2. Agree on acceptance criteria and API contract.
3. Create a feature branch.
4. Implement the UI with typed service boundaries.
5. Test loading, empty, error and success states.
6. Open a pull request with screenshots and test notes.
7. Review, merge and verify integration.

## Commit examples

```bash
git add .
git commit -m "feat: add autonomous study planner"
git push -u origin feature/study-planner
```

Other examples:

- `feat: add agent activity feed`
- `fix: handle task retry error response`
- `ui: improve mobile sidebar layout`
- `test: cover approval dialog states`
- `docs: document task event schema`

## Collaboration rules

- Do not change API fields without notifying other workstreams.
- Keep an API collection or OpenAPI file as the shared contract.
- Use mock data only for isolated UI development and label it clearly.
- Do not commit `.env`, tokens, private model keys, personal documents or production data.
- Keep generated build output and dependency folders out of Git.
- Merge frequently enough to detect integration conflicts early.

## Frontend completion checklist

- [ ] All required routes exist.
- [ ] Shared authenticated layout is reused.
- [ ] Data fetching is centralized in service modules.
- [ ] API types match the backend contract.
- [ ] Every data page handles loading, empty and error states.
- [ ] Task controls respect backend status/eligibility.
- [ ] No secrets are exposed in client-side environment variables.
- [ ] Desktop, tablet and mobile layouts are checked.
- [ ] Accessibility basics are checked.
- [ ] A clean build and tests pass before merge.
