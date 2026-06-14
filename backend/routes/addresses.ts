import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = Router();
const prisma = new PrismaClient();

// Get all addresses for user
router.get('/', authenticate, async (req: AuthRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ error: 'Unauthorized' });

    const addresses = await prisma.address.findMany({
      where: { userId: req.user.id },
      orderBy: { id: 'desc' }
    });

    res.json(addresses);
  } catch (error) {
    console.error('Error fetching addresses:', error);
    res.status(500).json({ error: 'Failed to fetch addresses' });
  }
});

// Add a new address
router.post('/', authenticate, async (req: AuthRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ error: 'Unauthorized' });

    const { fullName, street, city, state, zipCode, phone, isDefault } = req.body;

    if (!fullName || !street || !city || !state || !zipCode || !phone) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    if (isDefault) {
      // Unset previous defaults
      await prisma.address.updateMany({
        where: { userId: req.user.id, isDefault: true },
        data: { isDefault: false }
      });
    }

    const address = await prisma.address.create({
      data: {
        userId: req.user.id,
        fullName,
        street,
        city,
        state,
        zipCode,
        phone,
        isDefault: !!isDefault
      }
    });

    res.json(address);
  } catch (error) {
    console.error('Error adding address:', error);
    res.status(500).json({ error: 'Failed to add address' });
  }
});

// Update an address
router.put('/:id', authenticate, async (req: AuthRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ error: 'Unauthorized' });

    const addressId = parseInt(String(req.params.id));
    if (isNaN(addressId)) return res.status(400).json({ error: 'Invalid address ID' });

    const { fullName, street, city, state, zipCode, phone, isDefault } = req.body;

    const existing = await prisma.address.findUnique({ where: { id: addressId } });
    if (!existing || existing.userId !== req.user.id) {
      return res.status(404).json({ error: 'Address not found' });
    }

    if (isDefault) {
      await prisma.address.updateMany({
        where: { userId: req.user.id, isDefault: true },
        data: { isDefault: false }
      });
    }

    const updated = await prisma.address.update({
      where: { id: addressId },
      data: {
        fullName,
        street,
        city,
        state,
        zipCode,
        phone,
        isDefault: !!isDefault
      }
    });

    res.json(updated);
  } catch (error) {
    console.error('Error updating address:', error);
    res.status(500).json({ error: 'Failed to update address' });
  }
});

// Delete an address
router.delete('/:id', authenticate, async (req: AuthRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ error: 'Unauthorized' });

    const addressId = parseInt(String(req.params.id));
    if (isNaN(addressId)) return res.status(400).json({ error: 'Invalid address ID' });

    const existing = await prisma.address.findUnique({ where: { id: addressId } });
    if (!existing || existing.userId !== req.user.id) {
      return res.status(404).json({ error: 'Address not found' });
    }

    await prisma.address.delete({
      where: { id: addressId }
    });

    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting address:', error);
    res.status(500).json({ error: 'Failed to delete address' });
  }
});

export default router;
