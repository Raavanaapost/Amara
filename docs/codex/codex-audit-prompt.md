Audit the Amara codebase in this repository and write your findings to AUDIT.md at the repo root. Follow the amara-audit skill (or AGENTS.md if the skill is not loaded).

Goals:
1. Tell me honestly whether this code is ready for real families to use, and what blocks it.
2. Find bugs and risks, ranked by severity, with file:line evidence. Security, privacy and the thithi date calculations come first.
3. Suggest improvements: code quality, tests, performance, the 100-year archive promise, deployment to AWS, and the product experience.

Rules:
- Do not change application code. Only create AUDIT.md.
- Run pnpm install, pnpm typecheck and pnpm test. If Docker is available, also run the database, seed the demo data and run pnpm smoke. Report what you ran and the results.
- Do not use real secrets, call the live site, or deploy anything.
- Mark anything you could not confirm as unverified.
- Keep the summary short and in plain English; put technical detail in the findings.

When done, reply with the summary, the top 5 actions, and the count of findings by severity.
