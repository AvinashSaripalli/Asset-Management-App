export function assertDifferentActor(actorId, subjectId, action) {
  if (!actorId || !subjectId) return;
  if (String(actorId) === String(subjectId)) {
    const error = new Error(`Segregation of duties: you cannot ${action} your own record.`);
    error.statusCode = 403;
    throw error;
  }
}

export function assertNotAssignedToActor(asset, actorId, action) {
  if (!asset?.assignedToId || !actorId) return;
  if (String(asset.assignedToId) === String(actorId)) {
    const error = new Error(
      `Segregation of duties: you cannot ${action} an asset that is currently assigned to you.`
    );
    error.statusCode = 403;
    throw error;
  }
}
