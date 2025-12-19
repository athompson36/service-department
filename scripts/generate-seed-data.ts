/**
 * Seed Data Generator
 * Generates realistic seed data for development and testing
 */

import { PrismaClient } from '@prisma/client';
// Note: Install faker with: npm install --save-dev @faker-js/faker
// For now, using simple random data generation

const prisma = new PrismaClient();

interface SeedOptions {
  customers?: number;
  jobs?: number;
  quotes?: number;
  invoices?: number;
  employees?: number;
  materials?: number;
  suppliers?: number;
}

const defaultOptions: SeedOptions = {
  customers: 10,
  jobs: 20,
  quotes: 15,
  invoices: 10,
  employees: 5,
  materials: 30,
  suppliers: 5,
};

// Simple random data generators (can be replaced with Faker.js)
const firstNames = ['John', 'Jane', 'Bob', 'Alice', 'Charlie', 'Diana', 'Eve', 'Frank', 'Grace', 'Henry'];
const lastNames = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Rodriguez', 'Martinez'];
const cities = ['New York', 'Los Angeles', 'Chicago', 'Houston', 'Phoenix', 'Philadelphia', 'San Antonio', 'San Diego', 'Dallas', 'San Jose'];
const states = ['NY', 'CA', 'IL', 'TX', 'AZ', 'PA', 'TX', 'CA', 'TX', 'CA'];
const companies = ['Acme Corp', 'Tech Solutions', 'Global Industries', 'Mega Corp', 'Startup Inc'];

function randomItem<T>(array: T[]): T {
  return array[Math.floor(Math.random() * array.length)];
}

function randomEmail(firstName: string, lastName: string): string {
  const domains = ['example.com', 'test.com', 'demo.org'];
  return `${firstName.toLowerCase()}.${lastName.toLowerCase()}@${randomItem(domains)}`;
}

function randomPhone(): string {
  return `${Math.floor(Math.random() * 900) + 100}-${Math.floor(Math.random() * 900) + 100}-${Math.floor(Math.random() * 9000) + 1000}`;
}

function randomAddress(): string {
  return `${Math.floor(Math.random() * 9999) + 1} ${randomItem(['Main', 'Oak', 'Elm', 'Park', 'First', 'Second'])} St`;
}

function randomZipCode(): string {
  return `${Math.floor(Math.random() * 90000) + 10000}`;
}

function randomParagraph(): string {
  const sentences = [
    'Customer prefers morning appointments.',
    'Has pets - please be careful.',
    'Requires special access instructions.',
    'Previous work completed satisfactorily.',
    'Follow up recommended.',
  ];
  return randomItem(sentences);
}

/**
 * Generate random customer data
 */
function generateCustomer() {
  const firstName = randomItem(firstNames);
  const lastName = randomItem(lastNames);
  const companyName = Math.random() > 0.5 ? randomItem(companies) : null;
  
  return {
    name: `${firstName} ${lastName}`,
    email: randomEmail(firstName, lastName),
    phone: randomPhone(),
    address: randomAddress(),
    city: randomItem(cities),
    state: randomItem(states),
    zipCode: randomZipCode(),
    companyName,
    notes: Math.random() > 0.7 ? randomParagraph() : null,
  };
}

function randomDate(daysOffset: number): Date {
  const date = new Date();
  date.setDate(date.getDate() + daysOffset);
  return date;
}

function randomDescription(): string {
  const descriptions = [
    'HVAC system repair and maintenance',
    'Electrical panel upgrade',
    'Plumbing leak repair',
    'General maintenance check',
    'Emergency service call',
    'Installation of new equipment',
    'System inspection and tune-up',
  ];
  return randomItem(descriptions);
}

/**
 * Generate random job data
 */
function generateJob(customerId: string) {
  const statuses = ['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'];
  const priorities = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
  
  return {
    customerId,
    jobNumber: `JOB-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    status: statuses[Math.floor(Math.random() * statuses.length)] as any,
    priority: priorities[Math.floor(Math.random() * priorities.length)] as any,
    description: randomDescription(),
    scheduledDate: randomDate(Math.floor(Math.random() * 30) + 1),
    completedDate: Math.random() > 0.7 ? randomDate(-Math.floor(Math.random() * 30)) : null,
    estimatedHours: Math.floor(Math.random() * 8) + 1,
    actualHours: Math.random() > 0.5 ? Math.floor(Math.random() * 8) + 1 : null,
    notes: Math.random() > 0.6 ? randomParagraph() : null,
  };
}

/**
 * Generate random quote data
 */
function generateQuote(customerId: string) {
  const statuses = ['DRAFT', 'SENT', 'ACCEPTED', 'REJECTED', 'EXPIRED'];
  const subtotal = parseFloat((Math.random() * 5000 + 100).toFixed(2));
  const tax = parseFloat((subtotal * 0.08).toFixed(2));
  const total = parseFloat((subtotal + tax).toFixed(2));
  
  return {
    customerId,
    quoteNumber: `QUOTE-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    status: statuses[Math.floor(Math.random() * statuses.length)] as any,
    validUntil: randomDate(Math.floor(Math.random() * 60) + 7),
    subtotal,
    tax,
    total,
    notes: Math.random() > 0.6 ? randomParagraph() : null,
  };
}

/**
 * Generate random invoice data
 */
function generateInvoice(customerId: string) {
  const statuses = ['DRAFT', 'SENT', 'PAID', 'OVERDUE', 'CANCELLED'];
  const subtotal = parseFloat((Math.random() * 5000 + 100).toFixed(2));
  const tax = parseFloat((subtotal * 0.08).toFixed(2));
  const total = parseFloat((subtotal + tax).toFixed(2));
  const isPaid = Math.random() > 0.5;
  
  return {
    customerId,
    invoiceNumber: `INV-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    status: statuses[Math.floor(Math.random() * statuses.length)] as any,
    issueDate: randomDate(-Math.floor(Math.random() * 30)),
    dueDate: randomDate(Math.floor(Math.random() * 30) + 1),
    subtotal,
    tax,
    total,
    paidAmount: isPaid ? total : 0,
    paidDate: isPaid ? randomDate(-Math.floor(Math.random() * 10)) : null,
    notes: Math.random() > 0.6 ? randomParagraph() : null,
  };
}

/**
 * Generate random employee data
 */
function generateEmployee() {
  const roles = ['TECHNICIAN', 'SUPERVISOR', 'ADMIN', 'MANAGER'];
  const firstName = randomItem(firstNames);
  const lastName = randomItem(lastNames);
  
  return {
    firstName,
    lastName,
    email: randomEmail(firstName, lastName),
    phone: randomPhone(),
    role: roles[Math.floor(Math.random() * roles.length)] as any,
    hireDate: randomDate(-Math.floor(Math.random() * 365 * 5)),
    hourlyRate: parseFloat((Math.random() * 50 + 15).toFixed(2)),
    active: Math.random() > 0.2,
  };
}

const materialNames = [
  'Wire 12 AWG', 'Pipe Fitting 1/2"', 'HVAC Filter', 'Circuit Breaker', 'Valve Assembly',
  'Cable Connector', 'Duct Tape', 'Solder', 'Pipe Thread Sealant', 'Electrical Box',
  'Switch Plate', 'Outlet Cover', 'Wire Nuts', 'Cable Clamp', 'Conduit Fitting',
];

const materialDescriptions = [
  'Standard electrical wire', 'Pipe connection fitting', 'Air filter replacement',
  'Circuit protection device', 'Flow control valve', 'Cable termination',
  'Adhesive tape', 'Solder for connections', 'Thread sealing compound',
  'Electrical junction box', 'Wall plate for switch', 'Outlet cover plate',
  'Wire connection device', 'Cable securing clamp', 'Conduit connection',
];

/**
 * Generate random material data
 */
function generateMaterial() {
  const categories = ['ELECTRICAL', 'PLUMBING', 'HVAC', 'GENERAL', 'PETROLEUM'];
  const units = ['EA', 'FT', 'LB', 'GAL', 'BOX'];
  const index = Math.floor(Math.random() * materialNames.length);
  
  return {
    name: materialNames[index],
    description: materialDescriptions[index],
    category: categories[Math.floor(Math.random() * categories.length)] as any,
    unit: units[Math.floor(Math.random() * units.length)] as any,
    cost: parseFloat((Math.random() * 100 + 1).toFixed(2)),
    price: parseFloat((Math.random() * 150 + 5).toFixed(2)),
    stockQuantity: Math.floor(Math.random() * 100),
    minStockLevel: Math.floor(Math.random() * 10),
    supplierId: null, // Will be set if suppliers exist
  };
}

const supplierNames = [
  'ABC Supply Co', 'XYZ Materials', 'Global Parts Inc', 'Tech Supplies LLC', 'Mega Distributors',
];

/**
 * Generate random supplier data
 */
function generateSupplier() {
  const firstName = randomItem(firstNames);
  const lastName = randomItem(lastNames);
  
  return {
    name: randomItem(supplierNames),
    contactName: `${firstName} ${lastName}`,
    email: randomEmail(firstName, lastName),
    phone: randomPhone(),
    address: randomAddress(),
    city: randomItem(cities),
    state: randomItem(states),
    zipCode: randomZipCode(),
    notes: Math.random() > 0.7 ? randomParagraph() : null,
  };
}

/**
 * Main seed generation function
 */
async function generateSeedData(options: SeedOptions = {}) {
  const opts = { ...defaultOptions, ...options };
  
  console.log('🌱 Generating seed data...');
  console.log(`Options: ${JSON.stringify(opts, null, 2)}`);
  
  try {
    // Generate Suppliers
    console.log(`\n📦 Generating ${opts.suppliers} suppliers...`);
    const suppliers = [];
    for (let i = 0; i < opts.suppliers!; i++) {
      const supplier = await prisma.supplier.create({
        data: generateSupplier(),
      });
      suppliers.push(supplier);
    }
    console.log(`✅ Created ${suppliers.length} suppliers`);
    
    // Generate Materials
    console.log(`\n🔧 Generating ${opts.materials} materials...`);
    const materials = [];
    for (let i = 0; i < opts.materials!; i++) {
      const materialData = generateMaterial();
      if (suppliers.length > 0 && Math.random() > 0.5) {
        materialData.supplierId = suppliers[Math.floor(Math.random() * suppliers.length)].id;
      }
      const material = await prisma.material.create({
        data: materialData,
      });
      materials.push(material);
    }
    console.log(`✅ Created ${materials.length} materials`);
    
    // Generate Customers
    console.log(`\n👥 Generating ${opts.customers} customers...`);
    const customers = [];
    for (let i = 0; i < opts.customers!; i++) {
      const customer = await prisma.customer.create({
        data: generateCustomer(),
      });
      customers.push(customer);
    }
    console.log(`✅ Created ${customers.length} customers`);
    
    // Generate Employees
    console.log(`\n👷 Generating ${opts.employees} employees...`);
    const employees = [];
    for (let i = 0; i < opts.employees!; i++) {
      const employee = await prisma.employee.create({
        data: generateEmployee(),
      });
      employees.push(employee);
    }
    console.log(`✅ Created ${employees.length} employees`);
    
    // Generate Jobs
    console.log(`\n🔨 Generating ${opts.jobs} jobs...`);
    const jobs = [];
    for (let i = 0; i < opts.jobs!; i++) {
      const customer = customers[Math.floor(Math.random() * customers.length)];
      const job = await prisma.job.create({
        data: generateJob(customer.id),
      });
      jobs.push(job);
    }
    console.log(`✅ Created ${jobs.length} jobs`);
    
    // Generate Quotes
    console.log(`\n📋 Generating ${opts.quotes} quotes...`);
    const quotes = [];
    for (let i = 0; i < opts.quotes!; i++) {
      const customer = customers[Math.floor(Math.random() * customers.length)];
      const quote = await prisma.quote.create({
        data: generateQuote(customer.id),
      });
      quotes.push(quote);
    }
    console.log(`✅ Created ${quotes.length} quotes`);
    
    // Generate Invoices
    console.log(`\n💰 Generating ${opts.invoices} invoices...`);
    const invoices = [];
    for (let i = 0; i < opts.invoices!; i++) {
      const customer = customers[Math.floor(Math.random() * customers.length)];
      const invoice = await prisma.invoice.create({
        data: generateInvoice(customer.id),
      });
      invoices.push(invoice);
    }
    console.log(`✅ Created ${invoices.length} invoices`);
    
    console.log('\n✅ Seed data generation complete!');
    console.log('\n📊 Summary:');
    console.log(`  • ${suppliers.length} suppliers`);
    console.log(`  • ${materials.length} materials`);
    console.log(`  • ${customers.length} customers`);
    console.log(`  • ${employees.length} employees`);
    console.log(`  • ${jobs.length} jobs`);
    console.log(`  • ${quotes.length} quotes`);
    console.log(`  • ${invoices.length} invoices`);
    
  } catch (error) {
    console.error('❌ Error generating seed data:', error);
    throw error;
  }
}

// CLI interface
if (require.main === module) {
  const args = process.argv.slice(2);
  const options: SeedOptions = {};
  
  // Parse command line arguments
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i]?.replace('--', '');
    const value = parseInt(args[i + 1] || '0', 10);
    if (key && value > 0) {
      (options as any)[key] = value;
    }
  }
  
  generateSeedData(options)
    .catch((error) => {
      console.error(error);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}

export { generateSeedData };

