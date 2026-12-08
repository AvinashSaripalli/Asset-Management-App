/**
 * Returns whether the acting user may decide the given approval stage.
 * Segregation of duties applies to every role, including ADMIN.
 */
export function evaluateDecisionEligibility(user, request, stage) {
  if (!stage) {
    return { ok: false, reason: 'This request has no active approval stage.' };
  }
  if (request.requestedById === user.id) {
    return { ok: false, reason: 'You cannot approve your own request.' };
  }
  if (request.requestedForId && request.requestedForId === user.id) {
    return { ok: false, reason: 'Beneficiaries cannot approve their own request.' };
  }
  if (user.role !== 'ADMIN' && !stage.approverRoles.includes(user.role)) {
    return {
      ok: false,
      reason: `This stage requires ${stage.approverRoles.join(' or ') || 'a designated approver'}.`,
    };
  }
  if (
    stage.maxAmount !== null &&
    stage.maxAmount !== undefined &&
    request.amount !== null &&
    request.amount !== undefined &&
    Number(request.amount) > Number(stage.maxAmount)
  ) {
    return { ok: false, reason: 'This request exceeds the delegated approval limit for this stage.' };
  }
  return { ok: true, reason: null };
}
