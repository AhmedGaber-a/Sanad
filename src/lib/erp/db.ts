import { PrismaClient } from '@/generated/erp-client';

// Prevent multiple instances of the ERP Prisma Client in both development and serverless production
// to protect Neon PostgreSQL connection limits for the Sanad-ERP database.
const erpDbClientSingleton = () => {
  return new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });
};

declare global {
  // eslint-disable-next-line no-var
  var erpDbGlobal: undefined | ReturnType<typeof erpDbClientSingleton>;
}

export const erpDb = globalThis.erpDbGlobal ?? erpDbClientSingleton();

// Persist singleton on globalThis in both development (Fast Refresh) and serverless production (warm containers)
globalThis.erpDbGlobal = erpDb;

export function isErpDbConfigured(): boolean {
  const url = process.env.ERP_DATABASE_URL;
  return typeof url === 'string' && url.trim().length > 0;
}

export default erpDb;
