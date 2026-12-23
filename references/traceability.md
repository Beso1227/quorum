# Traceability

Stable IDs connect every activity to its origin.

| Prefix | Meaning |
|---|---|
| `Q-F-###` | Finding |
| `Q-P-###` | Plan / plan task |
| `Q-T-###` | Implementation task |
| `Q-U-###` | Update task |
| `Q-V-###` | Verification |
| `Q-R-###` | Re-audit |

Every implemented change links to an original finding (or an independently
approved improvement). Every verification links to the task it verifies.

## Status vocabulary
Pending, Approved, In progress, Completed, Partially completed, Blocked,
Deferred, Rejected, Verified, Failed verification.

## Ledger
Maintain a single ledger mapping: Finding → Plan → Task(s) → Update(s) →
Verification → Re-audit. Record status transitions with reasons. A finding
cannot be marked Verified until `references/post-implementation-verification.md`
confirms it. Keep excluded/out-of-scope items out of scoring.
