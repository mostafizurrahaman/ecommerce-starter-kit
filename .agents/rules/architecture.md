
---
trigger: always_on
description: Backend architecture and service layer conventions.
---

- Follow the existing layered architecture.
- Keep controllers responsible for HTTP request and response.
- Keep business logic inside service files.
- Keep reusable logic inside utility modules.
- Keep validation schemas separate.
- Use centralized error handling 
- Use reusable response helpers.
- Avoid placing business logic inside controllers.
- Do not create unnecessary files or abstractions.
