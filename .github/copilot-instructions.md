# AI Coding Agent Instructions - School SaaS Backend

## Architecture Overview

This is a **multi-tenant School Management SaaS backend** built with Express.js. The application supports schools, students, staff, classes, assignments, attendance, exams, fees, messaging, and RBAC (Role-Based Access Control).

### Key Architectural Patterns

**Module-Based Organization**: Each feature domain (`school`, `student`, `assignment`, etc.) is self-contained in `/src/modules/<domain>/`:

- `<domain>.routes.js` - Express route definitions
- `<domain>.controller.js` - Request handlers
- `<domain>.service.js` - Business logic
- `<domain>.model.js` - Data schemas/ORM definitions
- `<domain>.validation.js` - Input validation rules (optional)

**Middleware Stack** (`/src/middleware/`):

- `auth.middleware.js` - Authentication (currently placeholder)
- `tenant.middleware.js` - Multi-tenant isolation
- `role.middleware.js` - Role-based route protection
- `permission.middleware.js` - Permission-based access control
- `error.middleware.js` - Global error handling
- `validation.middleware.js` - Input validation

**Cross-Domain Services** (`/src/services/`):

- `email.service.js` - Email notifications
- `paymentGateway.service.js` - Payment processing
- `sms.service.js` - SMS notifications
- `fileUpload.service.js` - File handling

### Data Flow Pattern

```
Route → Controller → Service → Model
                  ↑
            Middleware (auth, tenant, role, permission)
```

Controllers delegate to services; services handle business logic and data access. Models define data structure.

## Critical Developer Workflows

### Starting Development

```bash
npm install
npm run dev  # Starts nodemon-watched server on PORT (default: 3000)
npm start    # Production run
```

Port configured via `PORT` env var in `/src/config/env.js`.

### Module Creation

When adding a new domain feature:

1. Create `/src/modules/<feature>/` directory
2. Add: `<feature>.routes.js`, `.controller.js`, `.service.js`, `.model.js`
3. Register routes in `/src/routes/index.js`
4. Add validation in `<feature>.validation.js` if needed

**Example Pattern** - See `school.routes.js`:

```javascript
<<<<<<< HEAD
const express = require("express");
const router = express.Router();
router.get("/", (req, res) => res.json([]));
module.exports = router;
=======
const express = require('express')
const router = express.Router()
router.get('/', (req, res) => res.json([]))
module.exports = router
>>>>>>> 7e0bd02adf976562da333dfa6c3675afe6c5ff82
```

### Configuration & Environment

- **Environment variables** loaded via `dotenv` in `/src/config/env.js`
- **Required vars**: `PORT`, `NODE_ENV`, `DATABASE_URL`
- Configuration exported as object; always destructure: `const { PORT } = require('./config/env')`

### Response Format

Use `/src/utils/response.js` helpers for consistency:

```javascript
<<<<<<< HEAD
const { success, error } = require("../utils/response");

success(res, data); // Returns { success: true, data }
error(res, msg, status); // Returns { success: false, error: msg }
=======
const { success, error } = require('../utils/response')

success(res, data) // Returns { success: true, data }
error(res, msg, status) // Returns { success: false, error: msg }
>>>>>>> 7e0bd02adf976562da333dfa6c3675afe6c5ff82
```

### Logging

Use `/src/utils/logger.js`:

```javascript
<<<<<<< HEAD
const logger = require("../utils/logger");
logger.info("Message");
logger.warn("Warning");
logger.error("Error");
=======
const logger = require('../utils/logger')
logger.info('Message')
logger.warn('Warning')
logger.error('Error')
>>>>>>> 7e0bd02adf976562da333dfa6c3675afe6c5ff82
```

## Project-Specific Conventions

### Middleware Composition Pattern

Higher-order functions for parameterized middleware:

```javascript
// /src/middleware/role.middleware.js
module.exports =
  (roles = []) =>
  (req, res, next) =>
<<<<<<< HEAD
    next();

// Usage in routes
router.get("/", roleMiddleware(["ADMIN"]), controller.getAll);
=======
    next()

// Usage in routes
router.get('/', roleMiddleware(['ADMIN']), controller.getAll)
>>>>>>> 7e0bd02adf976562da333dfa6c3675afe6c5ff82
```

### Tenant Isolation

Multi-tenant architecture - `tenant.middleware.js` extracts tenant context from requests. Always use `req.tenant` or similar for data filtering.

### RBAC Structure

Three models support permission system (`/src/modules/rbac/`):

- `role.model.js` - Role definitions
- `permission.model.js` - Permissions
- `rolePermission.model.js` - Role-permission mapping
- `userRole.model.js` - User-role assignments

Check these models when implementing permission features.

### Background Jobs

Jobs in `/src/jobs/`:

- `feeReminder.job.js` - Scheduled fee reminders
- `subscriptionExpiry.job.js` - Subscription expiration handling

Pattern: Async functions exported as modules. Add job registration/scheduling in `server.js` or dedicated job service.

### Error Handling

Global error middleware in `/src/app.js`. Always pass errors to `next(err)` for consistent handling. Error middleware logs and returns `{ error: 'Internal Server Error' }`.

### Payment Integration

`/src/services/paymentGateway.service.js` abstracts payment provider. Payment module (`/src/modules/payment/`) handles transactions; fees module uses payments for fee collection.

## Integration Points & Dependencies

### External Services

1. **Email** - `email.service.js` for notifications (fee reminders, registrations)
2. **SMS** - `sms.service.js` for alerts (attendance, schedule changes)
3. **Payment Gateway** - `paymentGateway.service.js` (fees collection, refunds)
4. **File Upload** - `fileUpload.service.js` (documents, assignments, reports)

All services are stubbed; implement with actual providers during development.

### Database

Connection managed in `/src/database/connection.js`:

- `migrate()` - Run migrations
- `seed()` - Populate seed data

Call these during server initialization if needed.

### Cross-Module Dependencies

- **Fees** depends on **Students**, **Payment Gateway**
- **Attendance** depends on **Classes**, **Students**, **Staff**
- **Exams** depends on **Classes**, **Subjects**, **Students**
- **Assignment** depends on **Classes**, **Subjects**, **Students**
- **Reports** depends on **Attendance**, **Exams**, **Fees**

When modifying core modules (student, class, subject), check dependents.

## Commands & Setup

```bash
# Development
npm run dev

# Production
npm start

# Future: Add test, lint, build commands as project matures
```

**Note**: No test suite or linting configured yet. Consider adding Jest/Mocha and ESLint as the project grows.

## Key Files Reference

| File                         | Purpose                                    |
| ---------------------------- | ------------------------------------------ |
| `src/app.js`                 | Express app setup, middleware registration |
| `src/server.js`              | HTTP server initialization                 |
| `src/routes/index.js`        | Route registration hub                     |
| `src/config/env.js`          | Environment configuration                  |
| `src/utils/response.js`      | Response helper functions                  |
| `src/database/connection.js` | Database connection & migrations           |
| `src/modules/rbac/`          | Role and permission system                 |
| `src/modules/auth/`          | Authentication logic (to be implemented)   |

---

**Last Updated**: 30 March 2026 | **Branch**: Aashu
