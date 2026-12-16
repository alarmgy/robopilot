# Decision records

Use one short record per significant decision. Keep the status, context, alternatives, rationale, consequences and the condition for revisiting it. Record approval and link the implementing commit when available.

## 001 Preserve the current simulator
**Status:** Direction specified by the owner.
Extend the existing simulator after auditing it. A rewrite would consume effort without proving physical viability. Revisit an individual boundary when a tested milestone exposes a specific limit.

## 002 Separate intent, planning and execution
**Status:** Direction specified by the owner. Exact interfaces proposed in ARCHITECTURE.
Use language models for intent interpretation, explicit algorithms for movement and scheduling, and deterministic checks before execution. An LLM-generated routine alone cannot provide reliable collision, timing or rule validation. Use learned components where evaluation shows an advantage.

## 003 Bring one robot onto the bench early
**Status:** Proposed.
Run a supervised motion experiment while simulated replay takes shape. Alternatives are waiting for a full simulator or moving straight to a competition routine. Short trials give direct evidence about timing and pose error with little integration. Confirm the controller, available robot, measurements and operating limits with the owner.

## 004 Treat A* imitation as a bounded experiment
**Status:** Proposed in the expanded product context.
Keep the earlier learning goals and reduced time budget. Compare imitation to the expert and a greedy baseline. Use the failure analysis to learn how offline accuracy relates to rollout performance. Promote a learned component into the product only if its intended use and measurable benefit are clear.
