import { PrismaClient } from '@prisma/client';
import { searchByLabel } from './lib/catalogMatch';

// ─────────────────────────────────────────────────────────────────────────────
// Demo scenario audit. Loads products from the DB, prints counts by category,
// and verifies that every required demo concept resolves to at least one product
// using the SAME catalog matching helpers the agent uses. No Gemini calls.
//
// Run:  npm run demo:audit
// ─────────────────────────────────────────────────────────────────────────────

const prisma = new PrismaClient();

// Concept label → checked via searchByLabel against the live catalog.
const REQUIRED_CONCEPTS: string[] = [
  'popcorn',
  'snacks',
  'chips',
  'drinks',
  'disposable cups',
  'disposable plates',
  'napkins',
  'bucket',
  'bedsheet',
  'water bottle',
  'study lamp',
  'extension board',
  'monitor',
  'keyboard',
  'mouse',
  'headset',
  'mouse pad',
  'hdmi cable',
  'displayport cable',
  'cable management',
  'ups',
  'webcam',
  'gaming chair',
  'gaming desk',
  'notebook',
  'pen',
  'desk organizer',
  'laptop stand',
  'baby diapers',
  'baby wipes',
  'rash cream',
  'baby bottle',
  'sterilizer',
  'thermometer',
  'kettle',
  'storage boxes',
  'detergent',
  'printer ink',
  'printer paper',
  'screen cleaner',
];

async function main() {
  const products = await prisma.product.findMany({ include: { category: true } });
  console.log('\n══════════════════════════════════════════════════════');
  console.log(`  SmartCart AI — Demo Catalog Audit (${products.length} products)`);
  console.log('══════════════════════════════════════════════════════\n');

  // Counts by category
  const byCat = new Map<string, number>();
  for (const p of products) {
    const c = (p as any).category?.name ?? 'Uncategorized';
    byCat.set(c, (byCat.get(c) || 0) + 1);
  }
  console.log('Products by category:');
  [...byCat.entries()].sort((a, b) => b[1] - a[1]).forEach(([c, n]) => {
    console.log(`  ${c.padEnd(18)} ${n}`);
  });

  // Concept coverage
  console.log('\nRequired demo concept coverage:');
  let pass = 0;
  let fail = 0;
  const missing: string[] = [];
  for (const concept of REQUIRED_CONCEPTS) {
    const matches = searchByLabel(concept, products);
    const ok = matches.length > 0;
    if (ok) pass++; else { fail++; missing.push(concept); }
    const example = ok ? ` → e.g. "${matches[0].name}"` : '';
    console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${concept.padEnd(20)} (${matches.length})${example}`);
  }

  console.log('\n──────────────────────────────────────────────────────');
  console.log(`  RESULT: ${pass} PASS / ${fail} FAIL out of ${REQUIRED_CONCEPTS.length} concepts`);
  if (missing.length > 0) {
    console.log(`  Missing concepts: ${missing.join(', ')}`);
    console.log('  → Run "npm run seed:demo" to populate the curated catalog.');
  } else {
    console.log('  All required demo concepts are covered. ✅');
  }
  console.log('──────────────────────────────────────────────────────\n');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
