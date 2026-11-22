export type MenuCategory =
  | 'Dosas & Tiffins'
  | 'Starters'
  | 'Mains & Mandi'
  | 'Drinks';

export const MENU_CATEGORIES: MenuCategory[] = [
  'Dosas & Tiffins',
  'Starters',
  'Mains & Mandi',
  'Drinks',
];

export type QrStylePreset = 'classic' | 'rounded' | 'dots' | 'fluid';

export interface PortionVariant {
  label: string;
  price: number;
}

export interface MenuItem {
  id: string;
  code: string;
  name: string;
  regionalName: string;
  description?: string;
  category: MenuCategory;
  isVeg: boolean;
  isBestseller?: boolean;
  available: boolean;
  imageUrl: string;
  portions: PortionVariant[];
}

export interface LoyaltyProfile {
  customerId: string;
  name: string;
  email: string;
  passcode: string;
  stamps: number;
  redeemedCount: number;
  updatedAt: string;
}

export interface FeedbackEntry {
  id: string;
  tableNumber: string;
  customerName?: string;
  rating: number;
  message: string;
  createdAt: string;
  resolved: boolean;
}

export type AuditActionType =
  | 'PRICE_UPDATE'
  | 'STOCK_TOGGLE'
  | 'DISH_ADDED'
  | 'LOYALTY_STAMP'
  | 'SETTINGS_UPDATE'
  | 'ADMIN_ACTION';

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  action: AuditActionType;
  summary: string;
}

export interface EnabledHubActions {
  loyalty: boolean;
  menu: boolean;
  wifi: boolean;
  review: boolean;
  feedback: boolean;
  games: boolean;
}

export interface SocialLinks {
  instagram?: string;
  whatsapp?: string;
  facebook?: string;
  website?: string;
}

export interface HubConfig {
  restaurantName: string;
  slug: string;
  tagline: string;
  city: string;
  isOpen: boolean;
  coverImageUrl: string;
  logoInitials: string;
  logoUrl?: string;
  brandColor: string;
  wifiSsid: string;
  wifiPassword: string;
  googleReviewUrl: string;
  loyaltyGoal: number;
  loyaltyRewardText: string;
  qrStyle: QrStylePreset;
  socialLinks?: SocialLinks;
  onboardingCompleted?: boolean;
  enabledActions: EnabledHubActions;
  theme: 'light' | 'dark';
}

export interface RestaurantTenant {
  id: string;
  status: 'active' | 'suspended';
  ownerName: string;
  ownerUsername: string;
  ownerPassword: string;
  createdAt: string;
  hubConfig: HubConfig;
  menuItems: MenuItem[];
  loyaltyProfiles: LoyaltyProfile[];
  feedbackEntries: FeedbackEntry[];
  auditLogs: AuditLogEntry[];
}

export interface SelectedOrderItem {
  itemId: string;
  code: string;
  name: string;
  regionalName: string;
  portionLabel: string;
  unitPrice: number;
  quantity: number;
  isVeg: boolean;
}
