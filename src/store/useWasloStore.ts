import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { SEED_RESTAURANTS } from '../data/seedData';
import {
  deleteMenuItemFromNeon,
  deleteRestaurantFromNeon,
  hydrateFromNeon,
  syncFeedbackToNeon,
  syncLoyaltyToNeon,
  syncMenuItemToNeon,
  syncRestaurantToNeon,
} from '../lib/neonDb';
import {
  AuditActionType,
  AuditLogEntry,
  HubConfig,
  LoyaltyProfile,
  MenuItem,
  RestaurantTenant,
} from '../types/waslo';

interface NewRestaurantPayload {
  restaurantName: string;
  slug: string;
  tagline: string;
  city: string;
  ownerName: string;
  ownerUsername: string;
  ownerPassword: string;
  wifiSsid?: string;
  wifiPassword?: string;
}

interface WasloState {
  restaurants: RestaurantTenant[];
  activeRestaurantId: string;
  authenticatedOwnerRestaurantId: string | null;
  activeCustomerId: string | null;
  impersonatingFromAdmin: boolean;
  superAdminPasscode: string;

  getActiveRestaurant: () => RestaurantTenant;
  hydrateFromCloud: () => Promise<void>;
  loginOwner: (username: string, password: string) => { success: boolean; error?: string };
  logoutOwner: () => void;
  selectRestaurantBySlug: (slug: string) => void;

  // Restaurant actions
  setTheme: (theme: 'light' | 'dark') => void;
  updateHubConfig: (partial: Partial<HubConfig>) => void;
  updatePortionPrice: (itemId: string, portionIndex: number, newPrice: number) => void;
  toggleItemAvailability: (itemId: string) => void;
  updateMenuItemImage: (itemId: string, imageUrl: string) => void;
  addMenuItem: (item: Omit<MenuItem, 'id'>) => void;
  deleteMenuItem: (itemId: string) => void;

  // Customer Loyalty Auth (Name + Email + Passcode)
  registerCustomerLoyalty: (payload: {
    name: string;
    email: string;
    passcode: string;
  }) => { success: boolean; profile?: LoyaltyProfile; error?: string };
  loginCustomerLoyalty: (payload: {
    email: string;
    passcode: string;
  }) => { success: boolean; profile?: LoyaltyProfile; error?: string };
  logoutCustomerLoyalty: () => void;

  awardLoyaltyStamp: (customerId: string) => { success: boolean; profile?: LoyaltyProfile };
  redeemLoyaltyReward: (customerId: string) => { success: boolean; profile?: LoyaltyProfile };
  submitFeedback: (entry: {
    tableNumber: string;
    customerName?: string;
    rating: number;
    message: string;
  }) => void;
  toggleFeedbackResolved: (feedbackId: string) => void;

  // Super Admin actions
  addRestaurant: (payload: NewRestaurantPayload) => RestaurantTenant;
  updateRestaurantCredentials: (
    restaurantId: string,
    updates: {
      ownerName: string;
      ownerUsername: string;
      ownerPassword: string;
      restaurantName: string;
      slug: string;
      city: string;
      tagline?: string;
      logoInitials?: string;
      logoUrl?: string;
      brandColor?: string;
    }
  ) => void;
  toggleRestaurantStatus: (restaurantId: string) => void;
  deleteRestaurant: (restaurantId: string) => void;
  impersonateRestaurant: (restaurantId: string) => void;
  exitImpersonation: () => void;
  updateSuperAdminPasscode: (newCode: string) => void;
}

const createLog = (action: AuditActionType, summary: string): AuditLogEntry => ({
  id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  timestamp: new Date().toISOString(),
  action,
  summary,
});

function mapActiveRestaurant(
  restaurants: RestaurantTenant[],
  activeId: string,
  updater: (r: RestaurantTenant) => RestaurantTenant
): RestaurantTenant[] {
  return restaurants.map((r) => (r.id === activeId ? updater(r) : r));
}

export const useWasloStore = create<WasloState>()(
  persist(
    (set, get) => ({
      restaurants: SEED_RESTAURANTS,
      activeRestaurantId: SEED_RESTAURANTS[0].id,
      authenticatedOwnerRestaurantId: null,
      activeCustomerId: null,
      impersonatingFromAdmin: false,
      superAdminPasscode: '203040',

      loginOwner: (username, password) => {
        const cleanUser = username.trim().toLowerCase();
        const found = get().restaurants.find(
          (r) =>
            r.ownerUsername.toLowerCase() === cleanUser &&
            r.ownerPassword === password
        );
        if (!found) {
          return { success: false, error: 'Invalid username or password.' };
        }
        if (found.status === 'suspended') {
          return {
            success: false,
            error: 'This outlet is currently suspended. Contact Waslo Admin.',
          };
        }
        set({
          activeRestaurantId: found.id,
          authenticatedOwnerRestaurantId: found.id,
          impersonatingFromAdmin: false,
        });
        return { success: true };
      },

      logoutOwner: () =>
        set({
          authenticatedOwnerRestaurantId: null,
          impersonatingFromAdmin: false,
        }),

      selectRestaurantBySlug: (slug) => {
        const found = get().restaurants.find(
          (r) => r.hubConfig.slug.toLowerCase() === slug.toLowerCase()
        );
        if (found) {
          set({ activeRestaurantId: found.id });
        }
      },

      getActiveRestaurant: () => {
        const { restaurants, activeRestaurantId } = get();
        return (
          restaurants.find((r) => r.id === activeRestaurantId) ?? restaurants[0]
        );
      },

      hydrateFromCloud: async () => {
        const remote = await hydrateFromNeon(get().restaurants);
        if (remote && remote.length > 0) {
          set((state) => ({
            restaurants: remote,
            activeRestaurantId: remote.some((r) => r.id === state.activeRestaurantId)
              ? state.activeRestaurantId
              : remote[0].id,
          }));
        }
      },

      setTheme: (theme) => {
        set((state) => ({
          restaurants: mapActiveRestaurant(
            state.restaurants,
            state.activeRestaurantId,
            (r) => ({
              ...r,
              hubConfig: { ...r.hubConfig, theme },
            })
          ),
        }));
        void syncRestaurantToNeon(get().getActiveRestaurant());
      },

      updateHubConfig: (partial) => {
        set((state) => ({
          restaurants: mapActiveRestaurant(
            state.restaurants,
            state.activeRestaurantId,
            (r) => ({
              ...r,
              hubConfig: { ...r.hubConfig, ...partial },
              auditLogs: [
                createLog('SETTINGS_UPDATE', 'Updated café settings'),
                ...r.auditLogs,
              ].slice(0, 100),
            })
          ),
        }));
        void syncRestaurantToNeon(get().getActiveRestaurant());
      },

      updatePortionPrice: (itemId, portionIndex, newPrice) => {
        let syncedItem: MenuItem | undefined;
        set((state) => {
          const safePrice = Math.max(1, Math.round(newPrice));
          return {
            restaurants: mapActiveRestaurant(
              state.restaurants,
              state.activeRestaurantId,
              (r) => {
                let logSummary = '';
                const menuItems = r.menuItems.map((item) => {
                  if (item.id !== itemId) return item;
                  const portions = item.portions.map((p, idx) => {
                    if (idx !== portionIndex) return p;
                    logSummary = `${item.code} ${item.name} (${p.label}) set to ₹${safePrice}`;
                    return { ...p, price: safePrice };
                  });
                  syncedItem = { ...item, portions };
                  return syncedItem;
                });

                return {
                  ...r,
                  menuItems,
                  auditLogs: logSummary
                    ? [createLog('PRICE_UPDATE', logSummary), ...r.auditLogs].slice(0, 100)
                    : r.auditLogs,
                };
              }
            ),
          };
        });
        if (syncedItem) {
          void syncMenuItemToNeon(get().activeRestaurantId, syncedItem);
        }
      },

      deleteMenuItem: (itemId) => {
        set((state) => ({
          restaurants: mapActiveRestaurant(
            state.restaurants,
            state.activeRestaurantId,
            (r) => {
              const target = r.menuItems.find((m) => m.id === itemId);
              return {
                ...r,
                menuItems: r.menuItems.filter((m) => m.id !== itemId),
                auditLogs: target
                  ? [
                      createLog('STOCK_TOGGLE', `Deleted ${target.code} ${target.name}`),
                      ...r.auditLogs,
                    ].slice(0, 100)
                  : r.auditLogs,
              };
            }
          ),
        }));
        void deleteMenuItemFromNeon(itemId);
      },

      toggleItemAvailability: (itemId) => {
        let syncedItem: MenuItem | undefined;
        set((state) => ({
          restaurants: mapActiveRestaurant(
            state.restaurants,
            state.activeRestaurantId,
            (r) => {
              let logSummary = '';
              const menuItems = r.menuItems.map((item) => {
                if (item.id !== itemId) return item;
                const nextAvailable = !item.available;
                logSummary = `${item.code} ${item.name} marked ${
                  nextAvailable ? 'Available' : 'Sold Out'
                }`;
                syncedItem = { ...item, available: nextAvailable };
                return syncedItem;
              });
              return {
                ...r,
                menuItems,
                auditLogs: logSummary
                  ? [createLog('STOCK_TOGGLE', logSummary), ...r.auditLogs].slice(0, 100)
                  : r.auditLogs,
              };
            }
          ),
        }));
        if (syncedItem) {
          void syncMenuItemToNeon(get().activeRestaurantId, syncedItem);
        }
      },

      addMenuItem: (newItem) => {
        const item: MenuItem = { ...newItem, id: `item-${Date.now()}` };
        set((state) => ({
          restaurants: mapActiveRestaurant(
            state.restaurants,
            state.activeRestaurantId,
            (r) => ({
              ...r,
              menuItems: [item, ...r.menuItems],
              auditLogs: [
                createLog('DISH_ADDED', `Added ${item.code} ${item.name}`),
                ...r.auditLogs,
              ].slice(0, 100),
            })
          ),
        }));
        void syncMenuItemToNeon(get().activeRestaurantId, item);
      },

      updateMenuItemImage: (itemId, imageUrl) => {
        let syncedItem: MenuItem | undefined;
        set((state) => ({
          restaurants: mapActiveRestaurant(
            state.restaurants,
            state.activeRestaurantId,
            (r) => ({
              ...r,
              menuItems: r.menuItems.map((item) => {
                if (item.id !== itemId) return item;
                syncedItem = { ...item, imageUrl };
                return syncedItem;
              }),
              auditLogs: [
                createLog('SETTINGS_UPDATE', `Updated photo for ${syncedItem?.code ?? 'dish'}`),
                ...r.auditLogs,
              ].slice(0, 100),
            })
          ),
        }));
        if (syncedItem) {
          void syncMenuItemToNeon(get().activeRestaurantId, syncedItem);
        }
      },

      registerCustomerLoyalty: ({ name, email, passcode }) => {
        const cleanName = name.trim();
        const cleanEmail = email.trim().toLowerCase();
        const cleanPasscode = passcode.trim();

        if (!cleanName || !cleanEmail || cleanPasscode.length < 4) {
          return {
            success: false,
            error: 'Please enter your name, email, and a 4-digit passcode.',
          };
        }

        const active = get().getActiveRestaurant();
        const existing = active.loyaltyProfiles.find(
          (p) => p.email.toLowerCase() === cleanEmail
        );
        if (existing) {
          return {
            success: false,
            error: 'An account with this email already exists. Please sign in.',
          };
        }

        const customerId = `WSL-${Math.floor(1000 + Math.random() * 9000)}`;
        const profile: LoyaltyProfile = {
          customerId,
          name: cleanName,
          email: cleanEmail,
          passcode: cleanPasscode,
          stamps: 1,
          redeemedCount: 0,
          updatedAt: new Date().toISOString(),
        };

        set((state) => ({
          activeCustomerId: customerId,
          restaurants: mapActiveRestaurant(
            state.restaurants,
            state.activeRestaurantId,
            (r) => ({
              ...r,
              loyaltyProfiles: [profile, ...r.loyaltyProfiles],
              auditLogs: [
                createLog(
                  'LOYALTY_STAMP',
                  `New loyalty card ${customerId} (${cleanName}) — 1st stamp`
                ),
                ...r.auditLogs,
              ].slice(0, 100),
            })
          ),
        }));

        void syncLoyaltyToNeon(get().activeRestaurantId, profile);
        return { success: true, profile };
      },

      loginCustomerLoyalty: ({ email, passcode }) => {
        const cleanEmail = email.trim().toLowerCase();
        const cleanPasscode = passcode.trim();
        const active = get().getActiveRestaurant();

        const found = active.loyaltyProfiles.find(
          (p) => p.email.toLowerCase() === cleanEmail && p.passcode === cleanPasscode
        );

        if (!found) {
          return {
            success: false,
            error: 'Email or passcode did not match. Please try again.',
          };
        }

        set({ activeCustomerId: found.customerId });
        return { success: true, profile: found };
      },

      logoutCustomerLoyalty: () => set({ activeCustomerId: null }),

      awardLoyaltyStamp: (customerId) => {
        const active = get().getActiveRestaurant();
        const cleanId = customerId.trim().toUpperCase();
        const target = active.loyaltyProfiles.find(
          (p) => p.customerId.toUpperCase() === cleanId
        );
        if (!target) return { success: false };

        const goal = active.hubConfig.loyaltyGoal;
        const nextStamps = Math.min(goal, target.stamps + 1);
        const updatedProfile: LoyaltyProfile = {
          ...target,
          stamps: nextStamps,
          updatedAt: new Date().toISOString(),
        };

        set((state) => ({
          restaurants: mapActiveRestaurant(
            state.restaurants,
            state.activeRestaurantId,
            (r) => ({
              ...r,
              loyaltyProfiles: r.loyaltyProfiles.map((p) =>
                p.customerId === target.customerId ? updatedProfile : p
              ),
              auditLogs: [
                createLog(
                  'LOYALTY_STAMP',
                  `Awarded +1 stamp to ${target.name} (${nextStamps}/${goal})`
                ),
                ...r.auditLogs,
              ].slice(0, 100),
            })
          ),
        }));
        void syncLoyaltyToNeon(get().activeRestaurantId, updatedProfile);
        return { success: true, profile: updatedProfile };
      },

      redeemLoyaltyReward: (customerId) => {
        const active = get().getActiveRestaurant();
        const cleanId = customerId.trim().toUpperCase();
        const target = active.loyaltyProfiles.find(
          (p) => p.customerId.toUpperCase() === cleanId
        );
        if (!target) return { success: false };

        const updatedProfile: LoyaltyProfile = {
          ...target,
          stamps: 0,
          redeemedCount: target.redeemedCount + 1,
          updatedAt: new Date().toISOString(),
        };

        set((state) => ({
          restaurants: mapActiveRestaurant(
            state.restaurants,
            state.activeRestaurantId,
            (r) => ({
              ...r,
              loyaltyProfiles: r.loyaltyProfiles.map((p) =>
                p.customerId === target.customerId ? updatedProfile : p
              ),
              auditLogs: [
                createLog(
                  'LOYALTY_STAMP',
                  `Redeemed reward for ${target.name}`
                ),
                ...r.auditLogs,
              ].slice(0, 100),
            })
          ),
        }));
        void syncLoyaltyToNeon(get().activeRestaurantId, updatedProfile);
        return { success: true, profile: updatedProfile };
      },

      submitFeedback: (entry) => {
        const fullEntry = {
          ...entry,
          id: `fb-${Date.now()}`,
          createdAt: new Date().toISOString(),
          resolved: false,
        };
        set((state) => ({
          restaurants: mapActiveRestaurant(
            state.restaurants,
            state.activeRestaurantId,
            (r) => ({
              ...r,
              feedbackEntries: [fullEntry, ...r.feedbackEntries],
            })
          ),
        }));
        void syncFeedbackToNeon(get().activeRestaurantId, fullEntry);
      },

      toggleFeedbackResolved: (feedbackId) => {
        let updatedEntry;
        set((state) => ({
          restaurants: mapActiveRestaurant(
            state.restaurants,
            state.activeRestaurantId,
            (r) => ({
              ...r,
              feedbackEntries: r.feedbackEntries.map((fb) => {
                if (fb.id !== feedbackId) return fb;
                updatedEntry = { ...fb, resolved: !fb.resolved };
                return updatedEntry;
              }),
            })
          ),
        }));
        if (updatedEntry) {
          void syncFeedbackToNeon(get().activeRestaurantId, updatedEntry);
        }
      },

      addRestaurant: (payload) => {
        const initials =
          payload.restaurantName
            .split(' ')
            .filter(Boolean)
            .slice(0, 2)
            .map((w) => w[0].toUpperCase())
            .join('') || 'WS';

        const tenant: RestaurantTenant = {
          id: `rest-${Date.now()}`,
          status: 'active',
          ownerName: payload.ownerName.trim(),
          ownerUsername: payload.ownerUsername.trim(),
          ownerPassword: payload.ownerPassword,
          createdAt: new Date().toISOString(),
          hubConfig: {
            restaurantName: payload.restaurantName.trim(),
            slug:
              payload.slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-') ||
              `outlet-${Date.now()}`,
            tagline: payload.tagline.trim(),
            city: payload.city.trim(),
            isOpen: true,
            coverImageUrl: '',
            logoInitials: initials,
            brandColor: '#B8FF00',
            wifiSsid: payload.wifiSsid?.trim() || '',
            wifiPassword: payload.wifiPassword?.trim() || '',
            googleReviewUrl: '',
            loyaltyGoal: 6,
            loyaltyRewardText: 'Free Signature Item',
            qrStyle: 'fluid',
            onboardingCompleted: false,
            enabledActions: {
              loyalty: true,
              menu: true,
              wifi: true,
              review: true,
              feedback: true,
              games: true,
            },
            theme: 'light',
          },
          menuItems: [],
          loyaltyProfiles: [],
          feedbackEntries: [],
          auditLogs: [],
        };

        set((state) => ({
          restaurants: [tenant, ...state.restaurants],
        }));
        void (async () => {
          await syncRestaurantToNeon(tenant);
          for (const item of tenant.menuItems) {
            await syncMenuItemToNeon(tenant.id, item);
          }
        })();
        return tenant;
      },

      updateRestaurantCredentials: (restaurantId, updates) => {
        let updatedTenant: RestaurantTenant | undefined;
        set((state) => ({
          restaurants: state.restaurants.map((r) => {
            if (r.id !== restaurantId) return r;
            updatedTenant = {
              ...r,
              ownerName: updates.ownerName.trim(),
              ownerUsername: updates.ownerUsername.trim(),
              ownerPassword: updates.ownerPassword,
              hubConfig: {
                ...r.hubConfig,
                restaurantName: updates.restaurantName.trim(),
                slug: updates.slug.trim(),
                city: updates.city.trim(),
                tagline:
                  updates.tagline !== undefined
                    ? updates.tagline.trim()
                    : r.hubConfig.tagline,
                logoInitials: updates.logoInitials
                  ? updates.logoInitials.trim().toUpperCase().slice(0, 3)
                  : r.hubConfig.logoInitials,
                logoUrl:
                  updates.logoUrl !== undefined
                    ? updates.logoUrl
                    : r.hubConfig.logoUrl,
                brandColor: updates.brandColor || r.hubConfig.brandColor,
              },
              auditLogs: [
                createLog('ADMIN_ACTION', 'Outlet details updated'),
                ...r.auditLogs,
              ].slice(0, 100),
            };
            return updatedTenant;
          }),
        }));
        if (updatedTenant) {
          void syncRestaurantToNeon(updatedTenant);
        }
      },

      toggleRestaurantStatus: (restaurantId) => {
        let updatedTenant: RestaurantTenant | undefined;
        set((state) => ({
          restaurants: state.restaurants.map((r) => {
            if (r.id !== restaurantId) return r;
            updatedTenant = {
              ...r,
              status: r.status === 'active' ? 'suspended' : 'active',
            };
            return updatedTenant;
          }),
        }));
        if (updatedTenant) {
          void syncRestaurantToNeon(updatedTenant);
        }
      },

      deleteRestaurant: (restaurantId) => {
        set((state) => {
          const remaining = state.restaurants.filter((r) => r.id !== restaurantId);
          if (remaining.length === 0) return state;
          const nextActive =
            state.activeRestaurantId === restaurantId
              ? remaining[0].id
              : state.activeRestaurantId;
          const nextAuth =
            state.authenticatedOwnerRestaurantId === restaurantId
              ? null
              : state.authenticatedOwnerRestaurantId;
          return {
            restaurants: remaining,
            activeRestaurantId: nextActive,
            authenticatedOwnerRestaurantId: nextAuth,
          };
        });
        void deleteRestaurantFromNeon(restaurantId);
      },

      impersonateRestaurant: (restaurantId) =>
        set({
          activeRestaurantId: restaurantId,
          impersonatingFromAdmin: true,
        }),

      exitImpersonation: () =>
        set({
          impersonatingFromAdmin: false,
        }),

      updateSuperAdminPasscode: (newCode) =>
        set({
          superAdminPasscode: newCode.trim(),
        }),
    }),
    {
      name: 'waslo-v2-enterprise-storage',
    }
  )
);
