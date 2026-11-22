import {
  AuditLogEntry,
  FeedbackEntry,
  HubConfig,
  LoyaltyProfile,
  MenuItem,
  RestaurantTenant,
} from '../types/waslo';

export const SEED_HUB_CONFIG: HubConfig = {
  restaurantName: 'Malabar Spice & Kaapi',
  slug: 'malabar-spice-kaapi',
  tagline: 'Wood-fired Mandi, Crispy Dosas & Degree Filter Kaapi',
  city: 'Kozhikode, Kerala',
  isOpen: true,
  coverImageUrl:
    'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80',
  logoInitials: 'MK',
  brandColor: '#B8FF00',
  wifiSsid: 'MalabarSpice_Guest',
  wifiPassword: 'kaapi2026',
  googleReviewUrl: 'https://g.page/r/malabar-spice-kaapi/review',
  loyaltyGoal: 6,
  loyaltyRewardText: 'Free Filter Kaapi / Signature Dish',
  qrStyle: 'fluid',
  socialLinks: {
    instagram: 'https://instagram.com/malabarspicekaapi',
    whatsapp: 'https://wa.me/919876543210',
  },
  enabledActions: {
    loyalty: true,
    menu: true,
    wifi: true,
    review: true,
    feedback: true,
    games: true,
  },
  theme: 'light',
};

export const SEED_MENU_ITEMS: MenuItem[] = [
  {
    id: 'item-101',
    code: 'D101',
    name: 'Ghee Podi Roast Dosa',
    regionalName: 'നെയ് പൊടി റോസ്റ്റ്',
    description: 'Crisp fermented crepe roasted in pure A2 cow ghee with gunpowder podi.',
    category: 'Dosas & Tiffins',
    isVeg: true,
    isBestseller: true,
    available: true,
    imageUrl:
      'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=400&q=80',
    portions: [{ label: 'Regular', price: 130 }],
  },
  {
    id: 'item-102',
    code: 'D102',
    name: 'Podi Thatte Idli',
    regionalName: 'തട്ട് ഇഡ്ഡലി',
    description: 'Steamed plate idli finished with sesame oil, roasted podi & coconut chutney.',
    category: 'Dosas & Tiffins',
    isVeg: true,
    isBestseller: false,
    available: true,
    imageUrl:
      'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=400&q=80',
    portions: [
      { label: 'Single', price: 75 },
      { label: 'Pair', price: 140 },
    ],
  },
  {
    id: 'item-103',
    code: 'S103',
    name: 'Peri-Peri Alfaham',
    regionalName: 'പെരി-പെരി അൽഫാം',
    description: 'Charcoal-grilled Arabian spiced chicken served with garlic toum & kuboos.',
    category: 'Starters',
    isVeg: false,
    isBestseller: true,
    available: true,
    imageUrl:
      'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?auto=format&fit=crop&w=400&q=80',
    portions: [
      { label: 'Quarter', price: 170 },
      { label: 'Half', price: 320 },
      { label: 'Full', price: 590 },
    ],
  },
  {
    id: 'item-104',
    code: 'S104',
    name: 'Kozhikodan Beef Fry',
    regionalName: 'കോഴിക്കോടൻ ബീഫ് ഫ്രൈ',
    description: 'Slow-roasted tenderloin tossed with shallots, curry leaves & cracked black pepper.',
    category: 'Starters',
    isVeg: false,
    isBestseller: false,
    available: true,
    imageUrl:
      'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=400&q=80',
    portions: [
      { label: 'Half', price: 210 },
      { label: 'Full', price: 380 },
    ],
  },
  {
    id: 'item-105',
    code: 'M105',
    name: 'Malabar Chicken Dum Biryani',
    regionalName: 'മലബാർ ചിക്കൻ ബിരിയാണി',
    description: 'Fragrant Kaima rice layered with caramelized onions, cashews & Malabar masala.',
    category: 'Mains & Mandi',
    isVeg: false,
    isBestseller: true,
    available: true,
    imageUrl:
      'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=400&q=80',
    portions: [
      { label: 'Half', price: 190 },
      { label: 'Full', price: 290 },
    ],
  },
  {
    id: 'item-106',
    code: 'M106',
    name: 'Kuzhimanthi Chicken Mandi',
    regionalName: 'കുഴിമന്തി ചിക്കൻ',
    description: 'Smoky pit-cooked Yemeni basmati rice with slow-roasted chicken & tomato salsa.',
    category: 'Mains & Mandi',
    isVeg: false,
    isBestseller: true,
    available: true,
    imageUrl:
      'https://images.unsplash.com/photo-1633945274405-b6c8069047b0?auto=format&fit=crop&w=400&q=80',
    portions: [
      { label: 'Quarter', price: 220 },
      { label: 'Half', price: 410 },
      { label: 'Full', price: 780 },
    ],
  },
  {
    id: 'item-107',
    code: 'B107',
    name: 'Kumbakonam Degree Filter Kaapi',
    regionalName: 'ഫിൽട്ടർ കാപ്പി',
    description: 'Brass davara-tumbler decoction coffee brewed with fresh farm milk.',
    category: 'Drinks',
    isVeg: true,
    isBestseller: true,
    available: true,
    imageUrl:
      'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=400&q=80',
    portions: [
      { label: 'Regular', price: 45 },
      { label: 'Strong Double', price: 65 },
    ],
  },
  {
    id: 'item-108',
    code: 'B108',
    name: 'Tender Coconut Payasam',
    regionalName: 'ഇളനീർ പായസം',
    description: 'Chilled elaneer pudding blended with tender coconut pulp & cardamom.',
    category: 'Drinks',
    isVeg: true,
    isBestseller: false,
    available: false,
    imageUrl:
      'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=400&q=80',
    portions: [{ label: 'Chilled Cup', price: 110 }],
  },
];

export const SEED_LOYALTY_PROFILES: LoyaltyProfile[] = [
  {
    customerId: 'WSL-1042',
    name: 'Arjun Menon',
    email: 'arjun@example.com',
    passcode: '1234',
    stamps: 4,
    redeemedCount: 1,
    updatedAt: '2026-11-22T09:10:00.000Z',
  },
  {
    customerId: 'WSL-2089',
    name: 'Fathima N',
    email: 'fathima@example.com',
    passcode: '2026',
    stamps: 6,
    redeemedCount: 0,
    updatedAt: '2026-11-21T19:45:00.000Z',
  },
];

export const SEED_FEEDBACK_ENTRIES: FeedbackEntry[] = [
  {
    id: 'fb-1',
    tableNumber: '04',
    customerName: 'Ramesh Nair',
    rating: 3,
    message: 'Mandi rice was great, but garlic toum took 10 mins extra to arrive at Table 04.',
    createdAt: '2026-11-22T08:50:00.000Z',
    resolved: false,
  },
  {
    id: 'fb-2',
    tableNumber: '11',
    customerName: 'Sneha K',
    rating: 5,
    message: 'Filter kaapi and podi roast were super crisp! Loved the quick NFC menu.',
    createdAt: '2026-11-21T18:20:00.000Z',
    resolved: true,
  },
];

export const SEED_AUDIT_LOGS: AuditLogEntry[] = [
  {
    id: 'log-1',
    timestamp: '2026-11-22T09:15:00.000Z',
    action: 'STOCK_TOGGLE',
    summary: 'B108 Tender Coconut Payasam marked SOLD OUT',
  },
  {
    id: 'log-2',
    timestamp: '2026-11-22T08:40:00.000Z',
    action: 'PRICE_UPDATE',
    summary: 'D101 Ghee Podi Roast Dosa (Regular) set to ₹130',
  },
];

export const SEED_RESTAURANTS: RestaurantTenant[] = [
  {
    id: 'rest-malabar',
    status: 'active',
    ownerName: 'Rashid K',
    ownerUsername: 'malabar.owner',
    ownerPassword: 'waslo@2026',
    createdAt: '2026-10-12T08:00:00.000Z',
    hubConfig: SEED_HUB_CONFIG,
    menuItems: SEED_MENU_ITEMS,
    loyaltyProfiles: SEED_LOYALTY_PROFILES,
    feedbackEntries: SEED_FEEDBACK_ENTRIES,
    auditLogs: SEED_AUDIT_LOGS,
  },
  {
    id: 'rest-kochi-kaapi',
    status: 'active',
    ownerName: 'Meera Iyer',
    ownerUsername: 'fortkochi.kaapi',
    ownerPassword: 'kaapi#882',
    createdAt: '2026-11-04T10:30:00.000Z',
    hubConfig: {
      ...SEED_HUB_CONFIG,
      restaurantName: 'Fort Kochi Kaapi House',
      slug: 'fort-kochi-kaapi',
      tagline: 'Heritage Tiffins & Brass Filter Coffee',
      city: 'Kochi, Kerala',
      logoInitials: 'FK',
      wifiSsid: 'FortKochi_Guest',
      wifiPassword: 'filter123',
      qrStyle: 'rounded',
    },
    menuItems: SEED_MENU_ITEMS.slice(0, 4),
    loyaltyProfiles: [SEED_LOYALTY_PROFILES[0]],
    feedbackEntries: [],
    auditLogs: [
      {
        id: 'log-fk-1',
        timestamp: '2026-11-22T07:30:00.000Z',
        action: 'SETTINGS_UPDATE',
        summary: 'Initialized Fort Kochi Kaapi House menu',
      },
    ],
  },
];
