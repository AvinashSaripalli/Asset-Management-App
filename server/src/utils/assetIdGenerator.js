import prisma from '../config/db.js';
import { getCompanyCode, getCategoryCode, normalizeCategory } from './assetMeta.js';

const pad = (n) => String(n).padStart(3, '0');

/**
 * Compute the next numeric suffix for a given prefix pattern inside a transaction
 * guarded by a Postgres advisory lock (key derived from the prefix).
 */
function parseSuffix(value, prefix) {
  const cleanPrefix = prefix.endsWith('-') ? prefix.slice(0, -1) : prefix;
  const escaped = cleanPrefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = String(value).match(new RegExp(`^${escaped}-(\\d+)$`));
  return m ? parseInt(m[1], 10) : 0;
}

/**
 * Compute the next numeric suffix for a given prefix pattern inside a transaction
 * guarded by a Postgres advisory lock (key derived from the prefix).
 */
async function nextNumberFor(prefixPattern, keySeed) {
  return prisma.$transaction(async (tx) => {
    try {
      await tx.$executeRawUnsafe(`SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, keySeed);
    } catch {
      // In case lock fails, continue gracefully
    }
    const cleanPrefix = prefixPattern.endsWith('-') ? prefixPattern.slice(0, -1) : prefixPattern;
    const rows = await tx.asset.findMany({
      where: { assetCode: { startsWith: `${cleanPrefix}-` } },
      select: { assetCode: true },
    });
    let max = 0;
    for (const r of rows) {
      const num = parseSuffix(r.assetCode, cleanPrefix);
      if (num > max) max = num;
    }
    return max + 1;
  });
}

export async function generateAssetCode(company = '') {
  const code = getCompanyCode(company);
  const prefix = `${code}-`;
  let n = await nextNumberFor(prefix, `asset_code_${code}`);
  let candidate = `${code}-${pad(n)}`;

  // Ensure candidate is unique
  let exists = await prisma.asset.findUnique({ where: { assetCode: candidate } });
  while (exists) {
    n++;
    candidate = `${code}-${pad(n)}`;
    exists = await prisma.asset.findUnique({ where: { assetCode: candidate } });
  }

  return candidate;
}

export async function previewAssetCode(company = '') {
  return generateAssetCode(company);
}

/**
 * KN-style tag: {COMPANY_CODE}-{NNN}-{CATEGORY_CODE}
 */
export async function generateAssetTag(category, company = '') {
  const cat = normalizeCategory(category);
  const catCode = getCategoryCode(cat);
  const companyCode = getCompanyCode(company);

  const next = await prisma.$transaction(async (tx) => {
    const key = `asset_tag_${companyCode}_${catCode}`;
    try {
      await tx.$executeRawUnsafe(`SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, key);
    } catch {
      // In case lock fails, continue gracefully
    }
    const rows = await tx.asset.findMany({
      where: { tagNumber: { startsWith: `${companyCode}-` } },
      select: { tagNumber: true },
    });
    let max = 0;
    const escapedCat = cat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    for (const row of rows) {
      const val = String(row.tagNumber || '');
      const m1 = val.match(new RegExp(`^${companyCode}-(\\d+)-${catCode}$`, 'i'));
      if (m1) {
        const num = parseInt(m1[1], 10);
        if (num > max) max = num;
      }
      const m2 = val.match(new RegExp(`^${companyCode}-(?:${catCode}|${escapedCat})-(\\d+)$`, 'i'));
      if (m2) {
        const num = parseInt(m2[1], 10);
        if (num > max) max = num;
      }
    }
    return max + 1;
  });

  let num = next;
  let candidate = `${companyCode}-${pad(num)}-${catCode}`;
  let exists = await prisma.asset.findUnique({ where: { tagNumber: candidate } });
  while (exists) {
    num++;
    candidate = `${companyCode}-${pad(num)}-${catCode}`;
    exists = await prisma.asset.findUnique({ where: { tagNumber: candidate } });
  }

  return candidate;
}

export async function previewAssetTag(category, company = '') {
  return generateAssetTag(category, company);
}