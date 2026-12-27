export const HERO_IMAGE = '/src/assets/images/hero_dining_editorial_1798371728816.jpg';

const CUISINE_IMAGE_MAP: Record<string, string> = {
  'South Indian': '/src/assets/images/cuisine_south_indian_1798371729407.jpg',
  Biryani: '/src/assets/images/cuisine_biryani_1798371729215.jpg',
  'North Indian': '/src/assets/images/cuisine_north_indian_1798371729079.jpg',
  Desserts: '/src/assets/images/cuisine_desserts_1798371731722.jpg',
  Healthy: '/src/assets/images/cuisine_south_indian_1798371729407.jpg',
  'Street Food': '/src/assets/images/cuisine_north_indian_1798371729079.jpg',
  Chinese: '/src/assets/images/cuisine_biryani_1798371729215.jpg',
  Seafood: '/src/assets/images/cuisine_biryani_1798371729215.jpg',
};

export function getCuisineImage(cuisine: string): string {
  return CUISINE_IMAGE_MAP[cuisine] ?? HERO_IMAGE;
}

export function formatINR(amount: number): string {
  return `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export const DIET_LABELS: Record<string, string> = {
  veg: 'Vegetarian',
  jain: 'Jain Friendly',
  eggetarian: 'Eggetarian',
  nonveg: 'Non-Vegetarian',
};

export const STATUS_LABELS: Record<string, string> = {
  PLACED: 'Order Placed',
  ACCEPTED: 'Accepted',
  PREPARING: 'Preparing',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};
