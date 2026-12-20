---
name: frontend-engineering-quality
description: Implement maintainable, secure, testable frontend code.
---

# Frontend Engineering Quality
- Use reusable components, clear folder structure, typed interfaces where supported, and consistent naming.
- Keep API access in a service layer; do not put secrets in frontend environment variables.
- Validate forms on client for usability and on server for security.
- Handle API errors and loading states; prevent duplicate submissions.
- Protect routes for user experience, but rely on backend authorization for actual security.
- Never trust client-supplied prices, roles, payment status, or membership status.
- Add tests for critical flows and avoid placeholder buttons that do nothing.
