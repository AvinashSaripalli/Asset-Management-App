import prisma from '../config/db.js';
import { getCompanyCode, getCategoryCode, normalizeCategory } from './assetMeta.js';

const pad = (n) => String(n).padStart(3, '0');

/**
 * Compute the next numeric suffix for a given prefix pattern inside a transaction
 * guarded by a Postgres advisory lock (key derived from the prefix).
 */
async function nextNumberFor(prefixPattern, keySeed) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe(`SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, keySeed);
    const longest = await tx.asset.findFirst({
      where: { assetCode: { startsWith: prefixPattern } },
      select: { assetCode: true },
      orderBy: { assetCode: 'desc' },
    });
    return longest ? parseSuffix(longest.assetCode, prefixPattern) + 1 : 1;
  });
}

function parseSuffix(value, prefix) {
  const m = String(value).match(new RegExp(`^${prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}-(\\d+)$`));
  return m ? parseInt(m[1], 10) : 0;
}

export async function generateAssetCode(company = '') {
  const code = getCompanyCode(company);
  const prefix = `${code}-`;
  const n = await nextNumberFor(prefix, `asset_code_${code}`);
  return `${code}-${pad(n)}`;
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
    await tx.$executeRawUnsafe(`SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, key);
    const rows = await tx.asset.findMany({
      where: { tagNumber: { startsWith: `${companyCode}-` } },
      select: { tagNumber: true },
      orderBy: { tagNumber: 'desc' },
      take: 1000,
    });
    let max = 0;
    for (const row of rows) {
      const m = String(row.tagNumber).match(new RegExp(`^${companyCode}-(\\d+)-${catCode}$`));
      if (m) {
        const num = parseInt(m[1], 10);
        if (num > max) max = num;
      }
    }
    return max + 1;
  });

  return `${companyCode}-${pad(next)}-${catCode}`;
}

export async function previewAssetTag(category, company = '') {
  return generateAssetTag(category, company);
}