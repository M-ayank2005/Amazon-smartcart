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

  if (!electronics || !gaming || !home || !furniture) return;

  // Clear existing
  await prisma.cartItem.deleteMany({});
  await prisma.product.deleteMany({});

  // Using locally-hosted images in frontend/public/products/ — guaranteed to load
  const productsData = [
    {
      name: 'Pro Gaming Monitor 27"',
      description: '144Hz 1ms IPS Panel, Full HD, HDMI & DisplayPort, Eye Care, Frameless',
      price: 15000, categoryId: gaming.id, rating: 4.8, numReviews: 120,
      imageUrl: '/products/gaming-monitor.png'
    },
    {
      name: 'Budget Gaming Monitor 24"',
      description: '75Hz IPS Panel, Full HD, Low Blue Light, Slim Bezel Design',
      price: 8000, categoryId: gaming.id, rating: 4.2, numReviews: 85,
      imageUrl: '/products/budget-monitor.png'
    },
    {
      name: 'Mechanical Keyboard RGB',
      description: 'Blue Switches, Full RGB Backlit, Anti-Ghosting, USB Wired, Aluminium Body',
      price: 3500, categoryId: gaming.id, rating: 4.5, numReviews: 300,
      imageUrl: '/products/mechanical-keyboard.png'
    },
    {
      name: 'Membrane Gaming Keyboard',
      description: 'Quiet Typing, Zone RGB Lighting, Spill Resistant, USB, Ergonomic Wrist Rest',
      price: 1200, categoryId: gaming.id, rating: 4.0, numReviews: 50,
      imageUrl: '/products/membrane-keyboard.png'
    },
    {
      name: 'High-DPI Gaming Mouse',
      description: '16000 DPI Optical Sensor, 6 Programmable Buttons, RGB, Ergonomic Design',
      price: 2500, categoryId: gaming.id, rating: 4.7, numReviews: 210,
      imageUrl: '/products/gaming-mouse.png'
    },
    {
      name: 'Standard Wireless Mouse',
      description: 'Comfortable Grip, 12 Month Battery Life, 2.4GHz USB Nano Receiver',
      price: 800, categoryId: electronics.id, rating: 4.3, numReviews: 400,
      imageUrl: '/products/wireless-mouse.png'
    },
    {
      name: 'Surround Sound Headset',
      description: '7.1 Virtual Surround Sound, Noise-Cancelling Mic, Over-Ear, RGB LED',
      price: 4000, categoryId: gaming.id, rating: 4.6, numReviews: 150,
      imageUrl: '/products/gaming-headset.png'
    },
    {
      name: 'Basic Stereo Headset',
      description: 'Clear Audio, Inline Volume Controls, Lightweight, 3.5mm Universal Jack',
      price: 1000, categoryId: electronics.id, rating: 4.1, numReviews: 90,
      imageUrl: '/products/basic-headset.png'
    },
    {
      name: 'Plastic Bucket 20L',
      description: 'Durable Virgin Plastic, Sturdy Handle, Multiple Colors Available',
      price: 250, categoryId: home.id, rating: 4.5, numReviews: 500,
      imageUrl: '/products/plastic-bucket.png'
    },
    {
      name: 'Stainless Steel Water Bottle',
      description: '1 Litre, Leak-proof Cap, Double Wall Insulated, BPA Free, Hot & Cold',
      price: 450, categoryId: home.id, rating: 4.6, numReviews: 450,
      imageUrl: '/products/water-bottle.png'
    },
    {
      name: 'Cotton Bedsheet Single',
      description: '100% Cotton, 144 Thread Count, Geometric Print, 1 Pillow Cover Included',
      price: 600, categoryId: home.id, rating: 4.3, numReviews: 320,
      imageUrl: '/products/cotton-bedsheet.png'
    },
    {
      name: 'LED Study Lamp',
      description: 'Rechargeable 2000mAh, 3 Color Modes, Touch Dimmer, Eye Protection Technology',
      price: 800, categoryId: electronics.id, rating: 4.7, numReviews: 600,
      imageUrl: '/products/study-lamp.png'
    },
    {
      name: '4-Socket Extension Board',
      description: 'Surge Protector 2500W, 2m Wire, Individual Switches, Child Safety Shutters',
      price: 450, categoryId: electronics.id, rating: 4.8, numReviews: 800,
      imageUrl: '/products/extension-board.png'
    },
    {
      name: 'Foldable Laundry Basket',
      description: 'Breathable Mesh, Lightweight, Carry Handles, 45L Capacity, Space Saving',
      price: 300, categoryId: home.id, rating: 4.2, numReviews: 200,
      imageUrl: '/products/laundry-basket.png'
    }
  ];

  for (const prod of productsData) {
    await prisma.product.create({ 
      data: {
        ...prod,
        reviews: {
          create: [
            { rating: 5, comment: 'Absolutely amazing! Exceeded my expectations.', userName: 'Rahul S.' },
            { rating: 4, comment: 'Good quality for the price, would recommend.', userName: 'Priya M.' },
            { rating: 5, comment: 'A must-buy if you are looking for something reliable.', userName: 'Ankit K.' }
          ]
        }
      } 
    });
  }

  console.log('Database seeded successfully with', productsData.length, 'products!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
