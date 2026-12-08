import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL } } });

function keyOf(asset) {
  const manufacturer = (asset.brand || '').trim();
  const modelNumber = (asset.model || '').trim();
  const name = (asset.name || '').trim();
  if (!modelNumber && !manufacturer && !name) return null;
  return [asset.organizationId, asset.categoryId, manufacturer.toLowerCase(), (modelNumber || name).toLowerCase()].join('|');
}

async function main() {
  const assets = await prisma.asset.findMany({
    where: { archivedAt: null, modelId: null },
    select: { id: true, organizationId: true, categoryId: true, name: true, brand: true, model: true, specs: true },
    orderBy: { createdAt: 'asc' },
  });

  let createdModels = 0;
  let linkedAssets = 0;
  const cache = new Map();

  for (const asset of assets) {
    const key = keyOf(asset);
    if (!key) continue;

    let modelId = cache.get(key);
    if (!modelId) {
      const manufacturer = asset.brand?.trim() || null;
      const modelNumber = (asset.model || asset.name || 'UNKNOWN').trim();
      const name = asset.model?.trim() ? (asset.name?.trim() || asset.model.trim()) : (asset.name?.trim() || modelNumber);
      const existing = await prisma.enterpriseModel.findFirst({
        where: {
          organizationId: asset.organizationId,
          categoryId: asset.categoryId,
          modelNumber: { equals: modelNumber, mode: 'insensitive' },
          ...(manufacturer ? { manufacturer: { equals: manufacturer, mode: 'insensitive' } } : {}),
        },
        select: { id: true },
      });
      if (existing) {
        modelId = existing.id;
      } else {
        const created = await prisma.enterpriseModel.create({
          data: {
            organizationId: asset.organizationId,
            categoryId: asset.categoryId,
            name,
            modelNumber,
            manufacturer,
            specifications: asset.specs ?? undefined,
            status: 'ACTIVE',
          },
          select: { id: true },
        });
        modelId = created.id;
        createdModels += 1;
      }
      cache.set(key, modelId);
    }

    await prisma.asset.update({ where: { id: asset.id }, data: { modelId } });
    linkedAssets += 1;
  }

  console.log(`Backfill complete. Models created: ${createdModels}. Assets linked: ${linkedAssets}.`);
}

main()
  .catch((err) => {
    console.error('Backfill failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
