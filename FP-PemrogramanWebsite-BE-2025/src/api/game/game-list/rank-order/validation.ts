// FILE LOCATION: src/api/game/game-list/rank-order/validation.ts
// PURPOSE: Zod validation schemas for Rank Order game

/* eslint-disable @typescript-eslint/naming-convention */
import { z } from 'zod';

const RankOrderItemSchema = z.object({
  id: z.string().min(1, 'Item ID is required'),
  content: z.string().min(1, 'Content is required'),
  // FIXED: Accept relative paths, not just full URLs
  imageUrl: z.string().optional().or(z.literal('')),
  correctOrder: z.number().int().positive('Order must be positive'),
});

export const CreateRankOrderSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters').max(100),
  description: z.string().max(500).optional(),
  items: z
    .array(RankOrderItemSchema)
    .min(2, 'At least 2 items are required')
    .max(10, 'Maximum 10 items allowed')
    .refine(
      items => {
        const orders = items.map(item => item.correctOrder);
        const uniqueOrders = new Set(orders);

        return uniqueOrders.size === orders.length;
      },
      { message: 'Each item must have a unique order number' },
    )
    .refine(
      items => {
        const orders = items
          .map(item => item.correctOrder)
          .sort((a, b) => a - b);

        for (const [index, order] of orders.entries()) {
          if (order !== index + 1) return false;
        }

        return true;
      },
      { message: 'Order numbers must be sequential starting from 1' },
    ),
  timeLimit: z.number().int().positive().optional(),
  showImages: z.boolean().default(false),
});

export const SubmitRankOrderSchema = z.object({
  gameId: z.string().min(1, 'Game ID is required'),
  orderedItems: z
    .array(z.string().min(1, 'Item ID is required'))
    .min(1, 'Must have at least one item'),
  timeTaken: z.number().min(0).optional(),
});


export type CreateRankOrderInput = z.infer<typeof CreateRankOrderSchema>;
export type SubmitRankOrderInput = z.infer<typeof SubmitRankOrderSchema>;