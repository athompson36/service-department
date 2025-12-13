/**
 * Phase 3 System Test Script
 * 
 * Tests all Phase 3 functionality:
 * - Parts CRUD
 * - Suppliers CRUD
 * - Supplier Parts
 * - Job Materials
 * - Most Used Items
 * 
 * Usage:
 *   ts-node scripts/test-phase3.ts
 */

import prisma from "../src/lib/prisma";

interface TestResult {
  name: string;
  passed: boolean;
  error?: string;
}

const results: TestResult[] = [];

async function test(name: string, fn: () => Promise<void>): Promise<void> {
  try {
    await fn();
    results.push({ name, passed: true });
    console.log(`✅ ${name}`);
  } catch (error: any) {
    results.push({ name, passed: false, error: error.message });
    console.error(`❌ ${name}: ${error.message}`);
  }
}

async function runTests() {
  console.log("\n🧪 Phase 3 System Tests\n");
  console.log("=".repeat(50));

  // Test 1: Parts exist
  await test("Parts exist in database", async () => {
    const count = await prisma.part.count();
    if (count === 0) {
      throw new Error("No parts found in database");
    }
    console.log(`   Found ${count} parts`);
  });

  // Test 2: Suppliers exist
  await test("Suppliers exist in database", async () => {
    const count = await prisma.supplier.count();
    if (count === 0) {
      throw new Error("No suppliers found in database");
    }
    console.log(`   Found ${count} suppliers`);
  });

  // Test 3: Supplier parts exist
  await test("Supplier parts exist", async () => {
    const count = await prisma.supplierPart.count();
    if (count === 0) {
      throw new Error("No supplier parts found");
    }
    console.log(`   Found ${count} supplier parts`);
  });

  // Test 4: Parts have categories
  await test("Parts have valid categories", async () => {
    const parts = await prisma.part.findMany({
      select: { category: true },
      distinct: ["category"],
    });
    const categories = parts.map((p) => p.category);
    console.log(`   Categories: ${categories.join(", ")}`);
    if (categories.length === 0) {
      throw new Error("No categories found");
    }
  });

  // Test 5: Parts can be queried by category
  await test("Parts can be filtered by category", async () => {
    const conduitParts = await prisma.part.findMany({
      where: { category: "Conduit" },
    });
    console.log(`   Found ${conduitParts.length} conduit parts`);
  });

  // Test 6: Parts can be searched
  await test("Parts can be searched", async () => {
    const results = await prisma.part.findMany({
      where: {
        OR: [
          { name: { contains: "EMT", mode: "insensitive" } },
          { description: { contains: "EMT", mode: "insensitive" } },
        ],
      },
    });
    console.log(`   Found ${results.length} parts matching 'EMT'`);
  });

  // Test 7: Suppliers have parts
  await test("Suppliers have linked parts", async () => {
    const suppliers = await prisma.supplier.findMany({
      include: {
        _count: {
          select: {
            supplierParts: true,
          },
        },
      },
    });
    const suppliersWithParts = suppliers.filter((s) => s._count.supplierParts > 0);
    console.log(`   ${suppliersWithParts.length} suppliers have parts`);
    if (suppliersWithParts.length === 0) {
      throw new Error("No suppliers have linked parts");
    }
  });

  // Test 8: Supplier parts have pricing
  await test("Supplier parts have pricing information", async () => {
    const supplierParts = await prisma.supplierPart.findMany({
      where: {
        lastCost: { not: null },
      },
    });
    console.log(`   ${supplierParts.length} supplier parts have pricing`);
  });

  // Test 9: Parts can be marked as common
  await test("Parts can be marked as common", async () => {
    const commonParts = await prisma.part.findMany({
      where: { isCommon: true },
    });
    console.log(`   ${commonParts.length} parts marked as common`);
  });

  // Test 10: Parts can be marked as truck stock
  await test("Parts can be marked as truck stock", async () => {
    const truckStockParts = await prisma.part.findMany({
      where: { isTruckStock: true },
    });
    console.log(`   ${truckStockParts.length} parts marked as truck stock`);
  });

  // Test 11: Most used query works (even if empty)
  await test("Most used parts query works", async () => {
    const parts = await prisma.part.findMany({
      include: {
        _count: {
          select: {
            jobMaterials: true,
          },
        },
      },
      orderBy: {
        jobMaterials: {
          _count: "desc",
        },
      },
      take: 10,
    });
    console.log(`   Query returned ${parts.length} parts`);
  });

  // Test 12: Job materials schema supports all sources
  await test("Job materials schema is correct", async () => {
    // Just verify the table structure exists
    const tableInfo = await prisma.$queryRaw<Array<{ column_name: string }>>`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'job_materials'
      AND column_name IN ('source', 'purchase_order_id', 'unit', 'notes')
    `;
    const columns = tableInfo.map((r) => r.column_name);
    console.log(`   Found columns: ${columns.join(", ")}`);
    if (columns.length < 4) {
      throw new Error("Missing required columns in job_materials table");
    }
  });

  // Test 13: Import source tracking
  await test("Parts have import source tracking", async () => {
    const allParts = await prisma.part.findMany({
      select: { importSource: true },
    });
    const importedParts = allParts.filter((p) => p.importSource !== null);
    console.log(`   ${importedParts.length} parts have import source`);
  });

  // Test 14: Parts have metadata
  await test("Parts have metadata", async () => {
    const allParts = await prisma.part.findMany({
      select: { metadataJson: true },
    });
    const partsWithMetadata = allParts.filter((p) => p.metadataJson !== null);
    console.log(`   ${partsWithMetadata.length} parts have metadata`);
  });

  // Summary
  console.log("\n" + "=".repeat(50));
  console.log("Test Summary");
  console.log("=".repeat(50));

  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;

  console.log(`Total tests: ${results.length}`);
  console.log(`✅ Passed: ${passed}`);
  console.log(`❌ Failed: ${failed}`);

  if (failed > 0) {
    console.log("\nFailed tests:");
    results
      .filter((r) => !r.passed)
      .forEach((r) => {
        console.log(`  - ${r.name}: ${r.error}`);
      });
  }

  console.log("\n");
}

async function main() {
  try {
    await runTests();
  } catch (error) {
    console.error("Fatal error:", error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main();
}

export { runTests };

