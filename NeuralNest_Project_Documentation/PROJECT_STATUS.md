# NeuralNest — Current Project Status

**Package type:** Project documentation and visual reference bundle.

**Status:** Planning/specification. This ZIP does not contain a working React app, Node.js backend, Python model service, database, Redis queue or deployment configuration.

## Decisions captured from the team's discussion

- Product name: NeuralNest.
- Product direction: autonomous AI learning agent for students.
- Challenge alignment: PS09 autonomous background task execution.
- Frontend work: React; Prince and Ritthiga were identified in the team chat.
- Main backend direction discussed: Node.js.
- Python is appropriate for model-specific work, but is not mandatory for the main backend.
- Visual direction selected: professional blue-and-white SaaS interface.

## Decisions still to confirm

- Exact frontend setup: Vite or Next.js; JavaScript or TypeScript.
- Exact Node.js framework and backend API endpoint list.
- Database: MongoDB or PostgreSQL.
- Queue and scheduler choice (for example Redis + BullMQ).
- Whether a separate Python/FastAPI model service is required.
- Authentication/session strategy.
- File storage provider and upload restrictions.
- Realtime updates: SSE, WebSocket or polling.
- Hosting, domain and deployment environment.

Replace proposed APIs and examples with the actual backend contract before integration.
