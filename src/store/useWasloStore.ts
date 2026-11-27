import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { SEED_RESTAURANTS } from '../data/seedData';
import { apiRequest } from '../lib/apiClient';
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
  superAdminUnlocked: boolean;

  getActiveRestaurant: () => RestaurantTenant;
  hydrateFromCloud: (slug?: string) => Promise<void>;
  hydrateAdminFromCloud: () => Promise<void>;
  loginOwner: (
    username: string,
    password: string
  ) => Promise<{ success: boolean; error?: string }>;
  logoutOwner: () => Promise<void>;
  selectRestaurantBySlug: (slug: string) => void;

  // Restaurant actions
  setTheme: (theme: 'light' | 'dark') => void;
  updateHubConfig: (partial: Partial<HubConfig>) => void;
  updateOwnerProfile: (updates: {
    ownerName: string;
    restaurantName: string;
    city: string;
    tagline?: string;
  }) => Promise<void>;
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
  }) => Promise<{ success: boolean; profile?: LoyaltyProfile; error?: string }>;
  loginCustomerLoyalty: (payload: {
    email: string;
    passcode: string;
  }) => Promise<{ success: boolean; profile?: LoyaltyProfile; error?: string }>;
  logoutCustomerLoyalty: () => Promise<void>;

  awardLoyaltyStamp: (
    customerId: string
  ) => Promise<{ success: boolean; profile?: LoyaltyProfile; error?: string }>;
  redeemLoyaltyReward: (
    customerId: string
  ) => Promise<{ success: boolean; profile?: LoyaltyProfile; error?: string }>;
  submitFeedback: (entry: {
    tableNumber: string;
    customerName?: string;
    rating: number;
    message: string;
  }) => Promise<{ success: boolean; error?: string }>;
  toggleFeedbackResolved: (feedbackId: string) => void;

  // Super Admin actions
  unlockSuperAdmin: (pin: string) => Promise<{ success: boolean; error?: string }>;
  lockSuperAdmin: () => Promise<void>;
  updateSuperAdminPasscode: (
    newCode: string
  ) => Promise<{ success: boolean; error?: string }>;
  addRestaurant: (
    payload: NewRestaurantPayload
  ) => Promise<{ success: boolean; error?: string }>;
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
  ) => Promise<{ success: boolean; error?: string }>;
  toggleRestaurantStatus: (restaurantId: string) => Promise<void>;
  deleteRestaurant: (restaurantId: string) => Promise<void>;
  impersonateRestaurant: (restaurantId: string) => Promise<void>;
  exitImpersonation: () => Promise<void>;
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

function upsertTenant(
  list: RestaurantTenant[],
  incoming: RestaurantTenant
): RestaurantTenant[] {
  const exists = list.some((r) => r.id === incoming.id);
  if (exists) {
    return list.map((r) => (r.id === incoming.id ? incoming : r));
  }
  return [incoming, ...list];
}

export const useWasloStore = create<WasloState>()(
  persist(
    (set, get) => ({
      restaurants: SEED_RESTAURANTS,
      activeRestaurantId: SEED_RESTAURANTS[0].id,
      authenticatedOwnerRestaurantId: null,
      activeCustomerId: null,
      impersonatingFromAdmin: false,
      superAdminUnlocked: false,

      getActiveRestaurant: () => {
        const { restaurants, activeRestaurantId } = get();
        return (
          restaurants.find((r) => r.id === activeRestaurantId) ?? restaurants[0]
        );
      },

      hydrateFromCloud: async (slug?: string) => {
        // 1. Check authenticated owner / impersonation session first
        const ownerRes = await apiRequest<{
          restaurant: RestaurantTenant | null;
          impersonating: boolean;
        }>('/api/owner');

        if (ownerRes.ok && ownerRes.data.restaurant) {
          const t = ownerRes.data.restaurant;
          set((state) => ({
            restaurants: upsertTenant(state.restaurants, t),
            activeRestaurantId: t.id,
            authenticatedOwnerRestaurantId: ownerRes.data.impersonating ? null : t.id,
            impersonatingFromAdmin: ownerRes.data.impersonating,
          }));
        }

        // 2. Load public hub data for customer routes (or default fallback)
        if (slug !== undefined || !ownerRes.data?.restaurant) {
          const query = slug ? `?slug=${encodeURIComponent(slug)}` : '';
          const pubRes = await apiRequest<{
            restaurant?: Partial<RestaurantTenant> & {
              id: string;
              status: 'active' | 'suspended';
              createdAt: string;
              hubConfig: HubConfig;
              menuItems: MenuItem[];
            };
          }>(`/api/public${query}`);

          if (pubRes.ok && pubRes.data.restaurant) {
            const pr = pubRes.data.restaurant;
            const existing = get().restaurants.find((r) => r.id === pr.id);
            const merged: RestaurantTenant = {
              id: pr.id,
              status: pr.status,
              ownerName: existing?.ownerName || '',
              ownerUsername: existing?.ownerUsername || '',
              ownerPassword: '',
              createdAt: pr.createdAt,
              hubConfig: pr.hubConfig,
              menuItems: pr.menuItems || [],
              loyaltyProfiles: existing?.loyaltyProfiles || [],
              feedbackEntries: existing?.feedbackEntries || [],
              auditLogs: existing?.auditLogs || [],
            };

            // 3. Load customer's own loyalty session if signed in
            const loyRes = await apiRequest<{ profile: LoyaltyProfile | null }>(
              `/api/loyalty?restaurantId=${encodeURIComponent(pr.id)}`
            );
            const activeProfile = loyRes.ok ? loyRes.data.profile : null;
            if (activeProfile) {
              merged.loyaltyProfiles = [activeProfile];
            }

            set((state) => ({
              restaurants: upsertTenant(state.restaurants, merged),
              activeRestaurantId: pr.id,
              activeCustomerId: activeProfile ? activeProfile.customerId : state.activeCustomerId,
            }));
          }
        }
      },

      hydrateAdminFromCloud: async () => {
        const res = await apiRequest<{
          unlocked: boolean;
          restaurants: RestaurantTenant[];
        }>('/api/admin');
        if (res.ok && res.data.unlocked) {
          set({
            superAdminUnlocked: true,
            restaurants:
              res.data.restaurants.length > 0
                ? res.data.restaurants
                : get().restaurants,
          });
        }
      },

      loginOwner: async (username, password) => {
        const res = await apiRequest<{ restaurant?: RestaurantTenant }>(
          '/api/owner?action=login',
          { method: 'POST', body: { username, password } }
        );
        if (!res.ok || !res.data.restaurant) {
          return {
            success: false,
            error: res.data.error || 'Invalid username or password.',
          };
        }
        const tenant = res.data.restaurant;
        set((state) => ({
          restaurants: upsertTenant(state.restaurants, tenant),
          activeRestaurantId: tenant.id,
          authenticatedOwnerRestaurantId: tenant.id,
          impersonatingFromAdmin: false,
        }));
        return { success: true };
      },

      logoutOwner: async () => {
        await apiRequest('/api/owner?action=logout', { method: 'POST' });
        set({
          authenticatedOwnerRestaurantId: null,
          impersonatingFromAdmin: false,
        });
      },

      selectRestaurantBySlug: (slug) => {
        const found = get().restaurants.find(
          (r) => r.hubConfig.slug.toLowerCase() === slug.toLowerCase()
        );
        if (found) {
          set({ activeRestaurantId: found.id });
        }
      },

      setTheme: (theme) => {
        get().updateHubConfig({ theme });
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
        void apiRequest('/api/owner?action=updateHub', {
          method: 'POST',
          body: { partial },
        });
      },

      updateOwnerProfile: async (updates) => {
        set((state) => ({
          restaurants: mapActiveRestaurant(
            state.restaurants,
            state.activeRestaurantId,
            (r) => ({
              ...r,
              ownerName: updates.ownerName,
              hubConfig: {
                ...r.hubConfig,
                restaurantName: updates.restaurantName,
                city: updates.city,
                tagline: updates.tagline ?? r.hubConfig.tagline,
              },
            })
          ),
        }));
        await apiRequest('/api/owner?action=updateProfile', {
          method: 'POST',
          body: updates,
        });
      },

      updatePortionPrice: (itemId, portionIndex, newPrice) => {
        const safePrice = Math.max(1, Math.round(newPrice));
        set((state) => ({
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
                return { ...item, portions };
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
        }));
        void apiRequest('/api/owner?action=updatePrice', {
          method: 'POST',
          body: { itemId, portionIndex, newPrice: safePrice },
        });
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
        void apiRequest('/api/owner?action=deleteItem', {
          method: 'POST',
          body: { itemId },
        });
      },

      toggleItemAvailability: (itemId) => {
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
                return { ...item, available: nextAvailable };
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
        void apiRequest('/api/owner?action=toggleStock', {
          method: 'POST',
          body: { itemId },
        });
      },

      addMenuItem: (newItem) => {
        const tempId = `item-${Date.now()}`;
        const optimistic: MenuItem = { ...newItem, id: tempId };
        set((state) => ({
          restaurants: mapActiveRestaurant(
            state.restaurants,
            state.activeRestaurantId,
            (r) => ({
              ...r,
              menuItems: [optimistic, ...r.menuItems],
              auditLogs: [
                createLog('DISH_ADDED', `Added ${optimistic.code} ${optimistic.name}`),
                ...r.auditLogs,
              ].slice(0, 100),
            })
          ),
        }));
        void apiRequest<{ item?: MenuItem }>('/api/owner?action=addItem', {
          method: 'POST',
          body: { item: newItem },
        }).then((res) => {
          if (res.ok && res.data.item) {
            const created = res.data.item;
            set((state) => ({
              restaurants: mapActiveRestaurant(
                state.restaurants,
                state.activeRestaurantId,
                (r) => ({
                  ...r,
                  menuItems: r.menuItems.map((m) => (m.id === tempId ? created : m)),
                })
              ),
            }));
          }
        });
      },

      updateMenuItemImage: (itemId, imageUrl) => {
        set((state) => ({
          restaurants: mapActiveRestaurant(
            state.restaurants,
            state.activeRestaurantId,
            (r) => {
              const target = r.menuItems.find((i) => i.id === itemId);
              return {
                ...r,
                menuItems: r.menuItems.map((item) =>
                  item.id === itemId ? { ...item, imageUrl } : item
                ),
                auditLogs: [
                  createLog('SETTINGS_UPDATE', `Updated photo for ${target?.code ?? 'dish'}`),
                  ...r.auditLogs,
                ].slice(0, 100),
              };
            }
          ),
        }));
        void apiRequest('/api/owner?action=updateImage', {
          method: 'POST',
          body: { itemId, imageUrl },
        });
      },

      registerCustomerLoyalty: async ({ name, email, passcode }) => {
        const restaurantId = get().activeRestaurantId;
        const res = await apiRequest<{ profile?: LoyaltyProfile }>(
          '/api/loyalty?action=register',
          { method: 'POST', body: { restaurantId, name, email, passcode } }
        );
        if (!res.ok || !res.data.profile) {
          return {
            success: false,
            error: res.data.error || 'Could not create loyalty card.',
          };
        }
        const profile = res.data.profile;
        set((state) => ({
          activeCustomerId: profile.customerId,
          restaurants: mapActiveRestaurant(
            state.restaurants,
            restaurantId,
            (r) => ({
              ...r,
              loyaltyProfiles: [profile, ...r.loyaltyProfiles],
            })
          ),
        }));
        return { success: true, profile };
      },

      loginCustomerLoyalty: async ({ email, passcode }) => {
        const restaurantId = get().activeRestaurantId;
        const res = await apiRequest<{ profile?: LoyaltyProfile }>(
          '/api/loyalty?action=login',
          { method: 'POST', body: { restaurantId, email, passcode } }
        );
        if (!res.ok || !res.data.profile) {
          return {
            success: false,
            error: res.data.error || 'Email or passcode did not match.',
          };
        }
        const profile = res.data.profile;
        set((state) => ({
          activeCustomerId: profile.customerId,
          restaurants: mapActiveRestaurant(
            state.restaurants,
            restaurantId,
            (r) => ({
              ...r,
              loyaltyProfiles: [
                profile,
                ...r.loyaltyProfiles.filter((p) => p.customerId !== profile.customerId),
              ],
            })
          ),
        }));
        return { success: true, profile };
      },

      logoutCustomerLoyalty: async () => {
        await apiRequest('/api/loyalty?action=logout', { method: 'POST' });
        set({ activeCustomerId: null });
      },

      awardLoyaltyStamp: async (customerId) => {
        const res = await apiRequest<{ profile?: LoyaltyProfile; log?: AuditLogEntry }>(
          '/api/owner?action=awardStamp',
          { method: 'POST', body: { customerId } }
        );
        if (!res.ok || !res.data.profile) {
          return { success: false, error: res.data.error };
        }
        const updated = res.data.profile;
        set((state) => ({
          restaurants: mapActiveRestaurant(
            state.restaurants,
            state.activeRestaurantId,
            (r) => ({
              ...r,
              loyaltyProfiles: r.loyaltyProfiles.map((p) =>
                p.customerId === updated.customerId ? updated : p
              ),
              auditLogs: res.data.log
                ? [res.data.log, ...r.auditLogs].slice(0, 100)
                : r.auditLogs,
            })
          ),
        }));
        return { success: true, profile: updated };
      },

      redeemLoyaltyReward: async (customerId) => {
        const res = await apiRequest<{ profile?: LoyaltyProfile; log?: AuditLogEntry }>(
          '/api/owner?action=redeemReward',
          { method: 'POST', body: { customerId } }
        );
        if (!res.ok || !res.data.profile) {
          return { success: false, error: res.data.error };
        }
        const updated = res.data.profile;
        set((state) => ({
          restaurants: mapActiveRestaurant(
            state.restaurants,
            state.activeRestaurantId,
            (r) => ({
              ...r,
              loyaltyProfiles: r.loyaltyProfiles.map((p) =>
                p.customerId === updated.customerId ? updated : p
              ),
              auditLogs: res.data.log
                ? [res.data.log, ...r.auditLogs].slice(0, 100)
                : r.auditLogs,
            })
          ),
        }));
        return { success: true, profile: updated };
      },

      submitFeedback: async (entry) => {
        const restaurantId = get().activeRestaurantId;
        const res = await apiRequest<{ feedback?: RestaurantTenant['feedbackEntries'][number] }>(
          '/api/public?action=feedback',
          { method: 'POST', body: { ...entry, restaurantId } }
        );
        if (!res.ok) {
          return { success: false, error: res.data.error };
        }
        if (res.data.feedback) {
          const fb = res.data.feedback;
          set((state) => ({
            restaurants: mapActiveRestaurant(
              state.restaurants,
              restaurantId,
              (r) => ({
                ...r,
                feedbackEntries: [fb, ...r.feedbackEntries],
              })
            ),
          }));
        }
        return { success: true };
      },

      toggleFeedbackResolved: (feedbackId) => {
        set((state) => ({
          restaurants: mapActiveRestaurant(
            state.restaurants,
            state.activeRestaurantId,
            (r) => ({
              ...r,
              feedbackEntries: r.feedbackEntries.map((fb) =>
                fb.id === feedbackId ? { ...fb, resolved: !fb.resolved } : fb
              ),
            })
          ),
        }));
        void apiRequest('/api/owner?action=toggleFeedback', {
          method: 'POST',
          body: { feedbackId },
        });
      },

      unlockSuperAdmin: async (pin) => {
        const res = await apiRequest<{
          unlocked?: boolean;
          restaurants?: RestaurantTenant[];
        }>('/api/admin?action=unlock', { method: 'POST', body: { pin } });
        if (!res.ok || !res.data.unlocked) {
          return {
            success: false,
            error: res.data.error || 'Incorrect 6-digit passcode.',
          };
        }
        set({
          superAdminUnlocked: true,
          restaurants:
            res.data.restaurants && res.data.restaurants.length > 0
              ? res.data.restaurants
              : get().restaurants,
        });
        return { success: true };
      },

      lockSuperAdmin: async () => {
        await apiRequest('/api/admin?action=lock', { method: 'POST' });
        set({ superAdminUnlocked: false });
      },

      updateSuperAdminPasscode: async (newPin) => {
        const res = await apiRequest('/api/admin?action=updatePasscode', {
          method: 'POST',
          body: { newPin },
        });
        return { success: res.ok, error: res.data.error };
      },

      addRestaurant: async (payload) => {
        const res = await apiRequest<{ restaurants?: RestaurantTenant[] }>(
          '/api/admin?action=addRestaurant',
          { method: 'POST', body: payload }
        );
        if (!res.ok) {
          return { success: false, error: res.data.error };
        }
        if (res.data.restaurants) {
          set({ restaurants: res.data.restaurants });
        }
        return { success: true };
      },

      updateRestaurantCredentials: async (restaurantId, updates) => {
        const res = await apiRequest<{ restaurants?: RestaurantTenant[] }>(
          '/api/admin?action=updateRestaurant',
          { method: 'POST', body: { restaurantId, updates } }
        );
        if (!res.ok) {
          return { success: false, error: res.data.error };
        }
        if (res.data.restaurants) {
          set({ restaurants: res.data.restaurants });
        }
        return { success: true };
      },

      toggleRestaurantStatus: async (restaurantId) => {
        const res = await apiRequest<{ restaurants?: RestaurantTenant[] }>(
          '/api/admin?action=toggleStatus',
          { method: 'POST', body: { restaurantId } }
        );
        if (res.ok && res.data.restaurants) {
          set({ restaurants: res.data.restaurants });
        }
      },

      deleteRestaurant: async (restaurantId) => {
        const res = await apiRequest<{ restaurants?: RestaurantTenant[] }>(
          '/api/admin?action=deleteRestaurant',
          { method: 'POST', body: { restaurantId } }
        );
        if (res.ok && res.data.restaurants) {
          set({ restaurants: res.data.restaurants });
        }
      },

      impersonateRestaurant: async (restaurantId) => {
        await apiRequest('/api/admin?action=impersonate', {
          method: 'POST',
          body: { restaurantId },
        });
        await get().hydrateFromCloud();
        set({
          activeRestaurantId: restaurantId,
          impersonatingFromAdmin: true,
        });
      },

      exitImpersonation: async () => {
        await apiRequest('/api/admin?action=exitImpersonation', { method: 'POST' });
        set({
          impersonatingFromAdmin: false,
        });
      },
    }),
    {
      name: 'waslo-v2-ui-prefs',
      partialize: (state) => ({
        activeRestaurantId: state.activeRestaurantId,
      }),
    }
  )
);
