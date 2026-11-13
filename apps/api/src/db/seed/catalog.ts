import { eq } from 'drizzle-orm';
import type { Db } from '../db.module.js';
import { point } from '../geo.js';
import { poojaPackages, temples } from '../schema.js';
import { PACKAGES } from './packages.js';
import { findPlace } from './places.js';
import { TEMPLES } from './temples.js';

type Log = (message: string) => void;

export async function seedTemples(db: Db, log: Log): Promise<void> {
  let added = 0;
  for (const temple of TEMPLES) {
    const [existing] = await db.select({ id: temples.id }).from(temples).where(eq(temples.name, temple.name)).limit(1);
    if (existing) continue;
    await db.insert(temples).values({
      name: temple.name,
      deity: temple.deity,
      placeId: await findPlace(db, temple.town.name, temple.town.countryCode),
      location: point(temple.longitude, temple.latitude),
      description: temple.description,
      partnerStatus: 'listed',
    });
    added += 1;
  }
  log(`Temples: ${added} added, ${TEMPLES.length - added} already there`);
}

/** Packages are kept in step with the list in code, so price changes apply on the next seed. */
export async function seedPackages(db: Db, log: Log): Promise<void> {
  for (const pkg of PACKAGES) {
    const { code, ...fields } = pkg;
    await db.insert(poojaPackages).values(pkg).onConflictDoUpdate({ target: poojaPackages.code, set: fields });
  }
  log(`Pooja packages: ${PACKAGES.map((p) => p.code).join(', ')}`);
}
