/**
 * Derives a stable, human-readable asset code prefix from an organization slug.
 * Example: "kn-advisors" -> "KA", "aaroghya-dist" -> "AD".
 */
export function deriveAssetPrefix(slug) {
  const letters = String(slug || '')
    .split('-')
    .map((part) => part.trim().charAt(0))
    .filter(Boolean)
    .join('')
    .toUpperCase()
    .slice(0, 4);

  return letters || 'AST';
}

export function formatAssetCode(prefix, sequence) {
  return `${prefix}-${String(sequence).padStart(4, '0')}`;
}

/**
 * Atomically allocates the next sequential AssetCode for an organization using AssetSequence.
 */
export async function allocateNextAssetCode(tx, org) {
  const prefix = deriveAssetPrefix(org.slug);

  const rows = await tx.$queryRaw`
    INSERT INTO "AssetSequence" ("organizationId", "lastValue")
    VALUES (${org.id}, 1)
    ON CONFLICT ("organizationId")
    DO UPDATE SET "lastValue" = "AssetSequence"."lastValue" + 1
    RETURNING "lastValue"`;
  let sequence = Number(rows[0].lastValue);

  while (true) {
    const candidate = formatAssetCode(prefix, sequence);
    const existing = await tx.asset.findFirst({
      where: { organizationId: org.id, assetCode: candidate },
      select: { id: true },
    });
    if (!existing) return candidate;

    const bumped = await tx.$queryRaw`
      UPDATE "AssetSequence"
      SET "lastValue" = GREATEST("lastValue", ${sequence}) + 1
      WHERE "organizationId" = ${org.id}
      RETURNING "lastValue"`;
    sequence = Number(bumped[0].lastValue);
  }
}
