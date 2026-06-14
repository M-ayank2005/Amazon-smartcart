import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database with massive robust list of products...');
  
  // Create Categories
  const categoriesData = [
    { name: 'Monitors' },
    { name: 'Laptops' },
    { name: 'Keyboards' },
    { name: 'Mice' },
    { name: 'Headphones' },
    { name: 'Hostel Essentials' },
    { name: 'Smart Home' },
    { name: 'New Baby Arrival' },
    { name: 'Kitchen Essentials' },
    { name: 'Work From Home' },
    { name: 'Party Planning' },
    { name: 'PC Gaming Setup' }
  ];

  for (const cat of categoriesData) {
    await prisma.category.upsert({
      where: { name: cat.name },
      update: {},
      create: cat,
    });
  }

  // Fetch Category IDs
  const cats: Record<string, number> = {};
  for (const cat of categoriesData) {
    const fetchedCat = await prisma.category.findUnique({ where: { name: cat.name } });
    if (fetchedCat) cats[cat.name] = fetchedCat.id;
  }

  // Clear existing data safely
  await prisma.cartItem.deleteMany({});
  await prisma.review.deleteMany({});
  await prisma.product.deleteMany({});

  // Massive Robust Product List
  // Utilizing 22 Local Images (17 existing + 5 newly generated) to guarantee zero broken links.
  const productsData = [
    // --- Laptops ---
    {
      name: 'High-End Gaming Laptop', description: 'RTX 4080, Core i9, 32GB RAM, 1TB NVMe, RGB Keyboard.', price: 150000, categoryId: cats['Laptops'], rating: 4.8, numReviews: 450, imageUrl: '/products/gaming-laptop.png', attributes: { brand: 'Asus', type: 'Gaming', tier: 'Premium' }
    },
    {
      name: 'Budget Gaming Laptop', description: 'RTX 3050, Core i5, 16GB RAM, 512GB SSD. Perfect for casual gamers.', price: 65000, categoryId: cats['Laptops'], rating: 4.4, numReviews: 820, imageUrl: '/products/gaming-laptop.png', attributes: { brand: 'Acer', type: 'Gaming', tier: 'Budget' }
    },
    {
      name: 'Creator Pro Ultrabook', description: 'Sleek silver aluminum body. OLED 4K Display, M3 Max chip. Ideal for video editing.', price: 210000, categoryId: cats['Laptops'], rating: 4.9, numReviews: 800, imageUrl: '/products/office-ultrabook.png', attributes: { brand: 'Apple', type: 'Professional', tier: 'Premium' }
    },
    {
      name: 'Student Budget Laptop', description: 'Reliable dark grey chassis. Ryzen 5, 8GB RAM, 256GB SSD, 12 Hour Battery.', price: 35000, categoryId: cats['Laptops'], rating: 4.2, numReviews: 1200, imageUrl: '/products/student-laptop.png', attributes: { brand: 'Lenovo', type: 'Budget', tier: 'Budget' }
    },

    // --- Monitors ---
    {
      name: 'Pro Gaming Monitor 27"', description: '144Hz 1ms IPS Panel, Full HD, Eye Care.', price: 15000, categoryId: cats['Monitors'], rating: 4.7, numReviews: 320, imageUrl: '/products/gaming-monitor.png', attributes: { refresh_rate: '144Hz', panel: 'IPS', tier: 'Premium' }
    },
    {
      name: 'Budget Office Monitor 24"', description: '75Hz IPS Panel, Low Blue Light, Slim Bezel.', price: 8000, categoryId: cats['Monitors'], rating: 4.3, numReviews: 540, imageUrl: '/products/budget-monitor.png', attributes: { refresh_rate: '75Hz', panel: 'IPS', tier: 'Budget' }
    },
    {
      name: '4K Creator Monitor 32"', description: '4K UHD, HDR400, 99% sRGB color accuracy. Built for designers.', price: 35000, categoryId: cats['Monitors'], rating: 4.8, numReviews: 150, imageUrl: '/products/budget-monitor.png', attributes: { refresh_rate: '60Hz', resolution: '4K', tier: 'Premium' }
    },

    // --- Keyboards ---
    {
      name: 'Mechanical Keyboard RGB Pro', description: 'Cherry MX Blue Switches, Aluminium Body.', price: 5500, categoryId: cats['Keyboards'], rating: 4.6, numReviews: 600, imageUrl: '/products/mechanical-keyboard.png', attributes: { switches: 'Blue', type: 'Mechanical', tier: 'Premium' }
    },
    {
      name: 'Budget Mechanical Keyboard', description: 'Red Switches, RGB Backlit, Tenkeyless.', price: 2200, categoryId: cats['Keyboards'], rating: 4.3, numReviews: 850, imageUrl: '/products/mechanical-keyboard.png', attributes: { switches: 'Red', type: 'Mechanical', tier: 'Budget' }
    },
    {
      name: 'Membrane Gaming Keyboard', description: 'Quiet Typing, Spill Resistant, Ergonomic.', price: 1200, categoryId: cats['Keyboards'], rating: 4.0, numReviews: 180, imageUrl: '/products/membrane-keyboard.png', attributes: { type: 'Membrane', tier: 'Budget' }
    },

    // --- PC Gaming Setup ---
    {
      name: 'RGB Motorized Gaming Desk', description: 'Carbon fiber texture, motorized height adjustment, built-in RGB strips.', price: 18000, categoryId: cats['PC Gaming Setup'], rating: 4.8, numReviews: 110, imageUrl: '/products/gaming-desk.png', attributes: { type: 'Desk', tier: 'Premium' }
    },
    {
      name: 'Basic Gaming Desk', description: 'Sturdy Z-shape metal legs, carbon fiber top, headphone hook.', price: 6000, categoryId: cats['PC Gaming Setup'], rating: 4.5, numReviews: 450, imageUrl: '/products/gaming-desk.png', attributes: { type: 'Desk', tier: 'Budget' }
    },
    {
      name: 'Premium Gaming Chair', description: 'Ergonomic racing style, memory foam lumbar support, 4D armrests.', price: 15000, categoryId: cats['PC Gaming Setup'], rating: 4.7, numReviews: 320, imageUrl: '/products/office-chair.png', attributes: { type: 'Chair', tier: 'Premium' }
    },

    // --- Work From Home ---
    {
      name: 'Ergonomic Mesh Office Chair', description: 'Premium lumbar support, breathable mesh, adjustable headrest.', price: 12000, categoryId: cats['Work From Home'], rating: 4.6, numReviews: 540, imageUrl: '/products/office-chair.png', attributes: { type: 'Chair', tier: 'Premium' }
    },
    {
      name: 'Budget Office Task Chair', description: 'Simple mesh design, height adjustable, sturdy wheels.', price: 4000, categoryId: cats['Work From Home'], rating: 4.1, numReviews: 920, imageUrl: '/products/office-chair.png', attributes: { type: 'Chair', tier: 'Budget' }
    },
    {
      name: '4K Pro Webcam', description: 'Ultra HD 4K, built-in ring light, dual stereo mics. Perfect for zoom.', price: 8500, categoryId: cats['Work From Home'], rating: 4.5, numReviews: 180, imageUrl: '/products/webcam.png', attributes: { resolution: '4K', tier: 'Premium' }
    },
    {
      name: '1080p HD Webcam', description: 'Full HD, auto-focus, privacy cover. Great value.', price: 2000, categoryId: cats['Work From Home'], rating: 4.3, numReviews: 890, imageUrl: '/products/webcam.png', attributes: { resolution: '1080p', tier: 'Budget' }
    },

    // --- Kitchen Essentials ---
    {
      name: 'Premium 1000W Blender', description: 'Glass pitcher, ice-crushing blades, multiple speeds. Built to last.', price: 4500, categoryId: cats['Kitchen Essentials'], rating: 4.7, numReviews: 340, imageUrl: '/products/kitchen-blender.png', attributes: { power: '1000W', tier: 'Premium' }
    },
    {
      name: 'Budget 500W Blender', description: 'Plastic jar, 2 speeds + pulse. Good for basic shakes.', price: 1500, categoryId: cats['Kitchen Essentials'], rating: 4.2, numReviews: 1200, imageUrl: '/products/kitchen-blender.png', attributes: { power: '500W', tier: 'Budget' }
    },
    {
      name: 'Non-Stick Cookware Set', description: '3-Piece set: Tawa, Frypan, Kadai. PFOA free.', price: 2200, categoryId: cats['Kitchen Essentials'], rating: 4.5, numReviews: 880, imageUrl: '/products/cookware-set.png', attributes: { material: 'Non-stick', tier: 'Premium' }
    },
    {
      name: 'Electric Kettle 1.5L', description: 'Stainless steel, auto shut-off, fast boiling.', price: 800, categoryId: cats['Kitchen Essentials'], rating: 4.6, numReviews: 2100, imageUrl: '/products/electric-kettle.png', attributes: { capacity: '1.5L', tier: 'Budget' }
    },

    // --- New Baby Arrival ---
    {
      name: 'Premium Wooden Baby Crib', description: 'Convertible design, solid pine wood, includes baby-safe mattress.', price: 18000, categoryId: cats['New Baby Arrival'], rating: 4.9, numReviews: 120, imageUrl: '/products/baby-crib.png', attributes: { material: 'Wood', tier: 'Premium' }
    },
    {
      name: 'Foldable Travel Baby Crib', description: 'Lightweight, mesh sides, easy to pack. Great for small spaces.', price: 5000, categoryId: cats['New Baby Arrival'], rating: 4.4, numReviews: 450, imageUrl: '/products/baby-crib.png', attributes: { material: 'Fabric/Metal', tier: 'Budget' }
    },
    {
      name: 'HD Video Baby Monitor', description: '1080p camera, night vision, two-way audio, room temperature sensor.', price: 6500, categoryId: cats['New Baby Arrival'], rating: 4.7, numReviews: 340, imageUrl: '/products/baby-monitor.png', attributes: { type: 'Monitor', tier: 'Premium' }
    },
    {
      name: 'Audio-Only Baby Monitor', description: 'Long range, crystal clear audio, built-in nightlight.', price: 1500, categoryId: cats['New Baby Arrival'], rating: 4.3, numReviews: 890, imageUrl: '/products/baby-monitor.png', attributes: { type: 'Monitor', tier: 'Budget' }
    },

    // --- Party Planning ---
    {
      name: 'Boombox 100W Party Speaker', description: 'Massive bass, 24-hour battery, dynamic RGB light show, waterproof.', price: 12000, categoryId: cats['Party Planning'], rating: 4.8, numReviews: 560, imageUrl: '/products/party-speaker.png', attributes: { power: '1000W', tier: 'Premium' }
    },
    {
      name: 'Portable 10W Bluetooth Speaker', description: 'Compact, 10-hour battery, punchy sound for small gatherings.', price: 1500, categoryId: cats['Party Planning'], rating: 4.4, numReviews: 1200, imageUrl: '/products/party-speaker.png', attributes: { power: '10W', tier: 'Budget' }
    },
    {
      name: 'Smart RGB LED Strip 20m', description: 'App-controlled, music sync, millions of colors. Sets the perfect mood.', price: 2500, categoryId: cats['Party Planning'], rating: 4.6, numReviews: 800, imageUrl: '/products/led-strip.png', attributes: { length: '20m', tier: 'Premium' }
    },
    {
      name: 'Basic Decor Balloon Kit', description: '100+ assorted balloons, curling ribbon, pump included.', price: 400, categoryId: cats['Party Planning'], rating: 4.2, numReviews: 450, imageUrl: '/products/balloon-kit.png', attributes: { type: 'Decor', tier: 'Budget' }
    },

    // --- Hostel Essentials ---
    {
      name: 'Orthopedic Memory Foam Mattress', description: 'Single size, 6-inch thickness, breathable cover. Sleep like a king.', price: 6000, categoryId: cats['Hostel Essentials'], rating: 4.7, numReviews: 340, imageUrl: '/products/mattress.png', attributes: { material: 'Memory Foam', tier: 'Premium' }
    },
    {
      name: 'Basic Coir Mattress', description: 'Single size, 4-inch thickness, firm support.', price: 2000, categoryId: cats['Hostel Essentials'], rating: 4.1, numReviews: 890, imageUrl: '/products/mattress.png', attributes: { material: 'Coir', tier: 'Budget' }
    },
    {
      name: 'Mini Fridge 50L', description: 'Perfect for dorm rooms. Chiller compartment, energy efficient.', price: 8500, categoryId: cats['Hostel Essentials'], rating: 4.5, numReviews: 210, imageUrl: '/products/mini-fridge.png', attributes: { capacity: '50L', tier: 'Premium' }
    },
    {
      name: 'Foldable Laundry Basket', description: 'Breathable Mesh, Space Saving.', price: 300, categoryId: cats['Hostel Essentials'], rating: 4.3, numReviews: 670, imageUrl: '/products/laundry-basket.png', attributes: { tier: 'Budget' }
    },
    {
      name: 'LED Study Lamp', description: 'Rechargeable, 3 Color Modes.', price: 800, categoryId: cats['Hostel Essentials'], rating: 4.6, numReviews: 1450, imageUrl: '/products/study-lamp.png', attributes: { tier: 'Budget' }
    },
    {
      name: '4-Socket Extension Board', description: 'Surge Protector 2500W, 2m Wire.', price: 450, categoryId: cats['Hostel Essentials'], rating: 4.5, numReviews: 3400, imageUrl: '/products/extension-board.png', attributes: { tier: 'Budget' }
    }
  ];

  for (const prod of productsData) {
    await prisma.product.create({ 
      data: {
        ...prod,
        reviews: {
          create: [
            { rating: 5, comment: 'Amazing! Perfect for my needs.', userName: 'Alex P.' },
            { rating: 4, comment: 'Good quality for the price.', userName: 'Sam K.' }
          ]
        }
      } 
    });
  }

  console.log(`Database seeded successfully with ${productsData.length} robust products across ${categoriesData.length} categories!`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
