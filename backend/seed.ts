import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');
  
  // Create Categories
  const categoriesData = [
    { name: 'Electronics' },
    { name: 'Furniture' },
    { name: 'Gaming' },
    { name: 'Home Essentials' },
    { name: 'Groceries' }
  ];

  for (const cat of categoriesData) {
    await prisma.category.upsert({
      where: { name: cat.name },
      update: {},
      create: cat,
    });
  }

  const electronics = await prisma.category.findUnique({ where: { name: 'Electronics' } });
  const furniture = await prisma.category.findUnique({ where: { name: 'Furniture' } });
  const gaming = await prisma.category.findUnique({ where: { name: 'Gaming' } });
  const home = await prisma.category.findUnique({ where: { name: 'Home Essentials' } });

  // Create Products
  if (!electronics || !gaming || !home || !furniture) return;

  // Clear existing products for clean seed
  await prisma.product.deleteMany({});

  const productsData = [
    // Gaming PC Setup parts
    { name: 'Pro Gaming Monitor 27"', description: '144Hz 1ms IPS Panel', price: 15000, categoryId: gaming.id, rating: 4.8, numReviews: 120 },
    { name: 'Budget Gaming Monitor 24"', description: '75Hz IPS Panel', price: 8000, categoryId: gaming.id, rating: 4.2, numReviews: 85 },
    { name: 'Mechanical Keyboard RGB', description: 'Blue switches, full RGB', price: 3500, categoryId: gaming.id, rating: 4.5, numReviews: 300 },
    { name: 'Membrane Gaming Keyboard', description: 'Quiet typing, zone RGB', price: 1200, categoryId: gaming.id, rating: 4.0, numReviews: 50 },
    { name: 'High-DPI Gaming Mouse', description: '16000 DPI, 6 programmable buttons', price: 2500, categoryId: gaming.id, rating: 4.7, numReviews: 210 },
    { name: 'Standard Wireless Mouse', description: 'Comfortable, long battery', price: 800, categoryId: electronics.id, rating: 4.3, numReviews: 400 },
    { name: 'Surround Sound Headset', description: '7.1 surround, noise-cancelling mic', price: 4000, categoryId: gaming.id, rating: 4.6, numReviews: 150 },
    { name: 'Basic Stereo Headset', description: 'Clear audio, inline controls', price: 1000, categoryId: electronics.id, rating: 4.1, numReviews: 90 },

    // Hostel Setup parts
    { name: 'Plastic Bucket 20L', description: 'Durable plastic bucket', price: 250, categoryId: home.id, rating: 4.5, numReviews: 500 },
    { name: 'Bathing Mug', description: 'Matching plastic mug', price: 50, categoryId: home.id, rating: 4.6, numReviews: 450 },
    { name: 'Cotton Bedsheet Single', description: '100% cotton, geometric print', price: 600, categoryId: home.id, rating: 4.3, numReviews: 320 },
    { name: 'LED Study Lamp', description: 'Rechargeable, 3 color modes', price: 800, categoryId: electronics.id, rating: 4.7, numReviews: 600 },
    { name: '4-Socket Extension Board', description: 'Surge protector, 2m wire', price: 450, categoryId: electronics.id, rating: 4.8, numReviews: 800 },
    { name: 'Laundry Basket', description: 'Foldable mesh design', price: 300, categoryId: home.id, rating: 4.2, numReviews: 200 }
  ];

  for (const prod of productsData) {
    await prisma.product.create({
      data: prod
    });
  }

  console.log('Database seeded successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
