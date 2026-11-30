# PRD — Project Refactoring

**Status:** PROPOSED — pending owner approval  
**Version:** 0.1.0  
**Created:** 2026-11-30  
**Baseline:** `ecommerce-marketing-platform-v0.1.0-project-refactor.zip`  
**Implementation:** Not started; planning documents only.

## Purpose
Prepare the existing E-commerce Marketing Platform for repeatable, production-like local runtime and continued development by adding a Docker Compose deployment mode and removing completed development-phase labels from user-facing UI. This initiative is deliberately a refactoring and developer-experience improvement, not a business-feature initiative.

## Goals
1. Run Frontend, Backend, and PostgreSQL with one Docker Compose command.
2. Serve the Vite-built React SPA through Nginx and proxy API requests to Spring Boot.
3. Preserve Vite-based local development and hot reload.
4. Clean phase/development artifacts from product-facing copy without changing business behavior.
5. Update project instructions and architecture documentation to reflect both runtime modes.
6. Add automated Docker runtime smoke verification as a foundation for subsequent Live API Testing.

## Proposed delivery phases
- **Phase 1 — Docker Deployment Foundation:** container images, Compose orchestration, Nginx, configuration, health checks, and runtime smoke test foundations.
- **Phase 2 — Product UI Cleanup:** remove development-phase labels and review user-facing copy/states.
- **Phase 3 — Documentation & Developer Experience:** README, architecture, deployment and test guides, and smoke-test automation.

## Document map
- [PRD](PRD.md) — goals, boundaries, requirements, and approval status
- [Requirements Analysis](REQUIREMENTS_ANALYSIS.md) — current state, gaps, impact and scope
- [Technical Design](TECHNICAL_DESIGN.md) — proposed runtime topology and design choices
- [Implementation Plan](IMPLEMENTATION_PLAN.md) — phased work and sequencing
- [Acceptance Criteria](ACCEPTANCE_CRITERIA.md) — verifiable acceptance checklist

## Approval boundary
This folder records a proposal only. No code changes, Docker implementation, UI cleanup, or test automation are authorized by this document alone. Owner approval is required before implementation begins.
