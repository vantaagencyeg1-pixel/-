import { useState } from 'react';
import { formatEgp } from '../../lib/commerce';
import {
  saveAdminBanner,
  saveAdminCollection,
  saveStoreSettings,
} from '../../lib/storeService';
import type { Banner, Collection, Customer, StoreSettings } from '../../types/store';

export interface CmsViewProps {
  collections: Collection[];
  banners: Banner[];
  settings: StoreSettings;
}

export function CmsManagerView({ collections, banners, settings }: CmsViewProps) {
  const [localSettings, setLocalSettings] = useState<StoreSettings>(settings);
  const [newColName, setNewColName] = useState('');
  const [newColSeason, setNewColSeason] = useState('SS27');
  const [bannerEdits, setBannerEdits] = useState<Record<string, Banner>>({});
  const [savedNotice, setSavedNotice] = useState('');

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveStoreSettings(localSettings);
    setSavedNotice('Store policy & contact settings updated.');
  };

  const handleAddCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newColName.trim()) return;
    await saveAdminCollection({
      id: `col_${Date.now().toString(36)}`,
      name: newColName.trim(),
      season: newColSeason.trim() || 'Permanent',
      description: '',
      sortOrder: collections.length + 1,
      active: true,
      updatedAt: new Date().toISOString(),
    });
    setNewColName('');
    setSavedNotice('New collection added to storefront.');
  };

  return (
    <div className="space-y-6">
      {savedNotice && (
        <div className="border border-[#B8CBB2] bg-[#F2F7F0] px-4 py-2.5 text-xs text-[#3D5236]">
          {savedNotice}
        </div>
      )}

      {/* Storefront Order & Shipping Policy */}
      <form
        onSubmit={handleSaveSettings}
        className="border border-[#E2DFD8] bg-white p-5 space-y-4"
      >
        <h2 className="text-base font-semibold text-[#1A1917]">
          Order Inventory Policy & Contact
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3 text-xs">
          <div>
            <label className="block text-[#524C44]">Inventory Deduction Policy</label>
            <select
              value={localSettings.reservationPolicy}
              onChange={(e) =>
                setLocalSettings({
                  ...localSettings,
                  reservationPolicy: e.target.value as StoreSettings['reservationPolicy'],
                })
              }
              className="mt-1 h-9 w-full border border-[#D4CBB9] px-2.5"
            >
              <option value="reserve_on_checkout">
                Reserve immediately on Website Checkout
              </option>
              <option value="reserve_on_confirm">
                Reserve when Admin confirms order
              </option>
            </select>
          </div>
          <div>
            <label className="block text-[#524C44]">Free Delivery Threshold (EGP)</label>
            <input
              type="number"
              value={localSettings.freeShippingThresholdEgp}
              onChange={(e) =>
                setLocalSettings({
                  ...localSettings,
                  freeShippingThresholdEgp: Number(e.target.value) || 0,
                })
              }
              className="mt-1 h-9 w-full border border-[#D4CBB9] px-2.5 font-mono-tabular"
            />
          </div>
          <div>
            <label className="block text-[#524C44]">Courier Fee (EGP)</label>
            <input
              type="number"
              value={localSettings.shippingFeeEgp}
              onChange={(e) =>
                setLocalSettings({
                  ...localSettings,
                  shippingFeeEgp: Number(e.target.value) || 0,
                })
              }
              className="mt-1 h-9 w-full border border-[#D4CBB9] px-2.5 font-mono-tabular"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
          <div>
            <label className="block text-[#524C44]">WhatsApp Concierge Number</label>
            <input
              type="text"
              value={localSettings.whatsappNumber ?? ''}
              onChange={(e) =>
                setLocalSettings({ ...localSettings, whatsappNumber: e.target.value })
              }
              className="mt-1 h-9 w-full border border-[#D4CBB9] px-2.5"
            />
          </div>
          <div>
            <label className="block text-[#524C44]">Showroom Address</label>
            <input
              type="text"
              value={localSettings.storeAddress ?? ''}
              onChange={(e) =>
                setLocalSettings({ ...localSettings, storeAddress: e.target.value })
              }
              className="mt-1 h-9 w-full border border-[#D4CBB9] px-2.5"
            />
          </div>
        </div>

        <button
          type="submit"
          className="bg-[#1A1917] px-5 py-2 text-xs font-medium text-white"
        >
          Save Storefront Policy
        </button>
      </form>

      {/* Banners */}
      <div className="border border-[#E2DFD8] bg-white p-5 space-y-4">
        <h2 className="text-base font-semibold text-[#1A1917]">Website Banners</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {banners.map((b) => {
            const draft = bannerEdits[b.id] ?? b;
            return (
              <div key={b.id} className="border border-[#E5DEC9] bg-[#FAF8F4] p-4 text-xs space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono-tabular uppercase text-[11px] text-[#736D65]">
                    {b.placement}
                  </span>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={draft.active}
                      onChange={(e) =>
                        setBannerEdits((prev) => ({
                          ...prev,
                          [b.id]: { ...draft, active: e.target.checked },
                        }))
                      }
                      className="accent-[#1A1917]"
                    />
                    <span>Active</span>
                  </label>
                </div>
                <input
                  type="text"
                  value={draft.title}
                  onChange={(e) =>
                    setBannerEdits((prev) => ({
                      ...prev,
                      [b.id]: { ...draft, title: e.target.value },
                    }))
                  }
                  className="h-8 w-full border border-[#D4CBB9] bg-white px-2.5"
                />
                <textarea
                  rows={2}
                  value={draft.subtitle ?? ''}
                  onChange={(e) =>
                    setBannerEdits((prev) => ({
                      ...prev,
                      [b.id]: { ...draft, subtitle: e.target.value },
                    }))
                  }
                  className="w-full border border-[#D4CBB9] bg-white p-2"
                />
                <button
                  type="button"
                  onClick={async () => {
                    await saveAdminBanner(draft);
                    setSavedNotice(`Banner "${draft.title}" saved.`);
                  }}
                  className="border border-[#1A1917] px-3 py-1.5 text-xs font-medium text-[#1A1917] hover:bg-white"
                >
                  Update Banner
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Collections */}
      <div className="border border-[#E2DFD8] bg-white p-5 space-y-4">
        <h2 className="text-base font-semibold text-[#1A1917]">Collections</h2>
        <form onSubmit={handleAddCollection} className="flex flex-wrap gap-2 text-xs">
          <input
            type="text"
            value={newColName}
            onChange={(e) => setNewColName(e.target.value)}
            placeholder="Collection Name"
            className="h-9 border border-[#D4CBB9] px-3"
          />
          <input
            type="text"
            value={newColSeason}
            onChange={(e) => setNewColSeason(e.target.value)}
            placeholder="Season (e.g. SS27)"
            className="h-9 w-32 border border-[#D4CBB9] px-3"
          />
          <button
            type="submit"
            className="bg-[#1A1917] px-4 py-2 text-xs font-medium text-white"
          >
            Add Collection
          </button>
        </form>

        <div className="divide-y divide-[#F0ECE3] border-t border-[#F0ECE3] text-xs">
          {collections.map((c) => (
            <div key={c.id} className="flex items-center justify-between py-2.5">
              <div>
                <span className="font-medium text-[#1A1917]">{c.name}</span>
                <span className="ml-2 text-[#736D65]">· {c.season}</span>
              </div>
              <button
                type="button"
                onClick={() => saveAdminCollection({ ...c, active: !c.active })}
                className="border border-[#D4CBB9] px-2.5 py-1 text-[11px]"
              >
                {c.active ? 'Active' : 'Archived'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function CustomersView({ customers }: { customers: Customer[] }) {
  return (
    <div className="border border-[#E2DFD8] bg-white">
      <div className="border-b border-[#E2DFD8] p-4">
        <h2 className="text-base font-semibold text-[#1A1917]">
          Customer Directory
        </h2>
        <p className="text-xs text-[#736D65]">
          Aggregated from confirmed website orders and in-store POS tickets.
        </p>
      </div>
      <table className="w-full border-collapse text-left text-xs">
        <thead>
          <tr className="border-b border-[#E2DFD8] bg-[#FAF8F4] text-[#736D65]">
            <th className="px-4 py-3 font-medium">Customer</th>
            <th className="px-4 py-3 font-medium">Phone</th>
            <th className="px-4 py-3 font-medium">Address</th>
            <th className="px-4 py-3 text-right font-medium">Orders</th>
            <th className="px-4 py-3 text-right font-medium">Total Spend</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#F0ECE3]">
          {customers.length === 0 ? (
            <tr>
              <td colSpan={5} className="px-4 py-10 text-center text-[#736D65]">
                No customer profiles saved yet. Confirm an order or record a POS sale with a phone number.
              </td>
            </tr>
          ) : (
            customers.map((c) => (
              <tr key={c.id} className="hover:bg-[#FAF8F4]">
                <td className="px-4 py-3 font-medium text-[#1A1917]">{c.name}</td>
                <td className="px-4 py-3 font-mono-tabular text-[#524C44]">{c.phone}</td>
                <td className="px-4 py-3 text-[#736D65]">{c.address || '—'}</td>
                <td className="px-4 py-3 text-right font-mono-tabular">{c.ordersCount}</td>
                <td className="px-4 py-3 text-right font-mono-tabular font-medium">
                  {formatEgp(c.totalSpendEgp)}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
