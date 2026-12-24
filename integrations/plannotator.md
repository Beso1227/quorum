# Integration: Plannotator (optional companion)

- Official website: https://plannotator.ai/
- Documentation: https://docs.plannotator.ai/

Plannotator specializes in visual plan review and code-diff review. Quorum
specializes in engineering assessment, findings, recommendations, and
implementation plans. Use Plannotator to improve visual plan review,
section-level annotations, plan feedback/revision, user approval, code-diff
inspection, and implementation review.

## Workflow
1. When a plan is ready (Stage 2), present it through Plannotator where the
   host supports it; otherwise fall back to Markdown (`assets/plan-template.md`).
2. Incorporate user annotations into a revised plan.
3. When supported, use it for code-diff review in Stage 3 / re-audit.
4. Do not assume every agent supports identical integrations.

## If unavailable
Continue with Markdown plans and normal diff review. Never block Quorum
workflows on Plannotator.

## Autonomy
Do not silently install Plannotator. Preserve its independent lifecycle and
official installation process. Offer it during installation as an optional,
user-controlled choice. Track its version/source/commit and license in the
update audit; never auto-update or overwrite user customizations.
