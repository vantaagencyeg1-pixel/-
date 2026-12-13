import { useState } from 'react';
import { Box, Eye, EyeOff, Plus, Trash2, Upload } from 'lucide-react';
import { computeTotalStock, formatEgp } from '../../lib/commerce';
import {
  deleteAdminProduct,
  saveProductAndInternal,
  seedCloudDatabaseIfEmpty,
  uploadAssetToServer,
} from '../../lib/storeService';
import { Product3DViewer } from '../three/Product3DViewer';
import type {
  Collection,
  GarmentCategory,
  GarmentType,
  GarmentVariant,
  Product,
  ProductInternal,
  WardrobeRail,
} from '../../types/store';

export interface CatalogManagerProps {
  products: Product[];
  collections: Collection[];
  internalsByProductId: Map<string, ProductInternal>;
}

function emptyProduct(): { product: Product; internal: ProductInternal } {
  const id = `prod_${Date.now().toString(36)}`;
  const now = new Date().toISOString();
  return {
    product: {
      id,
      sku: `SF-NEW-${Math.floor(10 + Math.random() * 89)}`,
      name: '',
      category: 'Shirts',
      collectionId: 'col-everyday-form',
      description: '',
      fabric: '100% Egyptian Cotton',
      priceEgp: 3500,
      published: false,
      featured: false,
      isNewArrival: true,
      sortOrder: 99,
      imageUrl: '/src/assets/images/editorial_poplin_shirt_1797123105094.jpg',
      modelUrl: '',
      garmentType: 'shirt',
      wardrobeRail: 'essentials',
      colors: [{ name: 'Alabaster', hex: '#EDE7DB' }],
      sizes: ['S', 'M', 'L'],
      variants: [
        { sku: `${id}-S`, colorName: 'Alabaster', colorHex: '#EDE7DB', size: 'S', stock: 5 },
        { sku: `${id}-M`, colorName: 'Alabaster', colorHex: '#EDE7DB', size: 'M', stock: 5 },
      ],
      totalStock: 10,
      createdAt: now,
      updatedAt: now,
    },
    internal: {
      productId: id,
      costEgp: 1400,
      supplier: '',
      notes: '',
      updatedAt: now,
    },
  };
}

export function CatalogManager({
  products,
  collections,
  internalsByProductId,
}: CatalogManagerProps) {
  const [editing, setEditing] = useState<{
    product: Product;
    internal: ProductInternal;
  } | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleSeed = async () => {
    setSaving(true);
    try {
      const count = await seedCloudDatabaseIfEmpty();
      setStatusMsg(
        count > 0
          ? `Synced ${count} atelier pieces, collections, and private costs to Firestore.`
          : 'Cloud database already contains products.',
      );
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Seed failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublished = async (p: Product) => {
    const internal = internalsByProductId.get(p.id) ?? {
      productId: p.id,
      costEgp: 0,
      updatedAt: new Date().toISOString(),
    };
    await saveProductAndInternal({ ...p, published: !p.published }, internal);
  };

  const handleToggleFeatured = async (p: Product) => {
    const internal = internalsByProductId.get(p.id) ?? {
      productId: p.id,
      costEgp: 0,
      updatedAt: new Date().toISOString(),
    };
    await saveProductAndInternal({ ...p, featured: !p.featured }, internal);
  };

  const handleUploadFile = async (
    kind: 'image' | 'model',
    file: File | undefined,
  ) => {
    if (!file || !editing) return;
    setUploading(true);
    setStatusMsg('');
    try {
      const url = await uploadAssetToServer(
        kind === 'model' ? '/api/upload/model' : '/api/upload/image',
        file,
      );
      setEditing((prev) =>
        prev
          ? {
              ...prev,
              product: {
                ...prev.product,
                ...(kind === 'model' ? { modelUrl: url } : { imageUrl: url }),
              },
            }
          : null,
      );
      setStatusMsg(
        kind === 'model'
          ? `3D model uploaded: ${url}`
          : `Product photograph uploaded: ${url}`,
      );
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (!editing.product.name.trim()) {
      setStatusMsg('Product name is required.');
      return;
    }
    setSaving(true);
    try {
      const uniqueColors = Array.from(
        new Map(
          editing.product.variants.map((v) => [
            v.colorName,
            { name: v.colorName, hex: v.colorHex },
          ]),
        ).values(),
      );
      const uniqueSizes = Array.from(
        new Set(editing.product.variants.map((v) => v.size)),
      );
      await saveProductAndInternal(
        {
          ...editing.product,
          colors: uniqueColors,
          sizes: uniqueSizes,
          totalStock: computeTotalStock(editing.product.variants),
        },
        editing.internal,
      );
      setEditing(null);
      setStatusMsg('Product & internal cost saved to Firestore.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border border-[#E2DFD8] bg-white p-4">
        <div>
          <h2 className="text-base font-semibold text-[#1A1917]">
            Inventory, 3D Models & Website Catalog
          </h2>
          <p className="text-xs text-[#736D65]">
            Internal purchase costs are stored strictly in private admin records and never sent to the public website.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {products.length === 0 && (
            <button
              type="button"
              disabled={saving}
              onClick={handleSeed}
              className="border border-[#1A1917] px-4 py-2 text-xs font-medium text-[#1A1917] hover:bg-[#F3EFE8]"
            >
              Sync Starter Atelier Catalog
            </button>
          )}
          <button
            type="button"
            onClick={() => setEditing(emptyProduct())}
            className="inline-flex items-center gap-1.5 bg-[#1A1917] px-4 py-2 text-xs font-medium text-white hover:bg-[#33302B]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Garment</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="border border-[#D4CBB9] bg-[#FAF8F4] px-4 py-2.5 text-xs text-[#1A1917]">
          {statusMsg}
        </div>
      )}

      {/* Catalog Table */}
      <div className="overflow-x-auto border border-[#E2DFD8] bg-white">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#E2DFD8] bg-[#FAF8F4] text-[#736D65]">
              <th className="px-4 py-3 font-medium">Order</th>
              <th className="px-4 py-3 font-medium">Piece</th>
              <th className="px-4 py-3 font-medium">Category</th>
              <th className="px-4 py-3 text-right font-medium">Sell Price</th>
              <th className="px-4 py-3 text-right font-medium">Cost (Private)</th>
              <th className="px-4 py-3 text-right font-medium">Stock</th>
              <th className="px-4 py-3 font-medium">3D Asset</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0ECE3]">
            {products.map((p) => {
              const cost = internalsByProductId.get(p.id)?.costEgp ?? 0;
              return (
                <tr key={p.id} className="hover:bg-[#FAF8F4]">
                  <td className="px-4 py-3 font-mono-tabular text-[#736D65]">
                    {p.sortOrder}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {p.imageUrl && (
                        <img
                          src={p.imageUrl}
                          alt={p.name}
                          referrerPolicy="no-referrer"
                          className="h-10 w-8 shrink-0 border border-[#E2DFD8] object-cover"
                        />
                      )}
                      <div>
                        <p className="font-medium text-[#1A1917]">{p.name}</p>
                        <p className="font-mono-tabular text-[11px] text-[#736D65]">
                          {p.sku}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[#524C44]">{p.category}</td>
                  <td className="px-4 py-3 text-right font-mono-tabular font-medium text-[#1A1917]">
                    {formatEgp(p.priceEgp)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-tabular text-[#736D65]">
                    {formatEgp(cost)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-tabular">
                    <span className={p.totalStock <= 3 ? 'font-semibold text-[#B45309]' : ''}>
                      {p.totalStock}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[#524C44]">
                    {p.modelUrl ? (
                      <span className="inline-flex items-center gap-1 text-[#3D5236]">
                        <Box className="h-3.5 w-3.5" /> GLB Assigned
                      </span>
                    ) : (
                      <span className="text-[#8A8275]">Wardrobe Mesh</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleTogglePublished(p)}
                        className={`inline-flex items-center gap-1 border px-2 py-1 text-[11px] ${
                          p.published
                            ? 'border-[#B8CBB2] bg-[#F2F7F0] text-[#3D5236]'
                            : 'border-[#E2DFD8] bg-[#F6F3EE] text-[#736D65]'
                        }`}
                      >
                        {p.published ? (
                          <>
                            <Eye className="h-3 w-3" /> Published
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-3 w-3" /> Hidden
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleFeatured(p)}
                        className={`border px-2 py-1 text-[11px] ${
                          p.featured
                            ? 'border-[#1A1917] bg-[#1A1917] text-white'
                            : 'border-[#E2DFD8] text-[#736D65]'
                        }`}
                      >
                        Featured
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setEditing({
                            product: { ...p, variants: p.variants.map((v) => ({ ...v })) },
                            internal: internalsByProductId.get(p.id) ?? {
                              productId: p.id,
                              costEgp: 0,
                              supplier: '',
                              notes: '',
                              updatedAt: p.updatedAt,
                            },
                          })
                        }
                        className="border border-[#D4CBB9] px-2.5 py-1 text-xs font-medium text-[#1A1917] hover:bg-[#EFEAE0]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${p.name}`}
                        onClick={() => deleteAdminProduct(p.id)}
                        className="p-1 text-[#8A8275] hover:text-[#9B2C2C]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Product & 3D Model Editor Modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveEdit}
            className="max-h-[90vh] w-full max-w-4xl overflow-y-auto border border-[#D4CBB9] bg-[#FAF8F4] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#DDD5C7] pb-4">
              <h3 className="font-display text-2xl font-normal text-[#1A1917]">
                {editing.product.name || 'New Garment'}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="border border-[#D4CBB9] px-3 py-1.5 text-xs text-[#524C44]"
              >
                Close
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-7">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[#524C44]">Garment Name</label>
                    <input
                      type="text"
                      value={editing.product.name}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          product: { ...editing.product, name: e.target.value },
                        })
                      }
                      className="mt-1 h-9 w-full border border-[#D4CBB9] bg-white px-2.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#524C44]">SKU</label>
                    <input
                      type="text"
                      value={editing.product.sku}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          product: { ...editing.product, sku: e.target.value },
                        })
                      }
                      className="mt-1 h-9 w-full border border-[#D4CBB9] bg-white px-2.5 font-mono-tabular text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs text-[#524C44]">Category</label>
                    <select
                      value={editing.product.category}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          product: {
                            ...editing.product,
                            category: e.target.value as GarmentCategory,
                          },
                        })
                      }
                      className="mt-1 h-9 w-full border border-[#D4CBB9] bg-white px-2 text-xs"
                    >
                      {['Shirts', 'T-Shirts', 'Pants', 'Jackets', 'Accessories'].map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-[#524C44]">Collection</label>
                    <select
                      value={editing.product.collectionId ?? ''}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          product: { ...editing.product, collectionId: e.target.value },
                        })
                      }
                      className="mt-1 h-9 w-full border border-[#D4CBB9] bg-white px-2 text-xs"
                    >
                      {collections.map((col) => (
                        <option key={col.id} value={col.id}>
                          {col.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-[#524C44]">Display Order</label>
                    <input
                      type="number"
                      value={editing.product.sortOrder}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          product: {
                            ...editing.product,
                            sortOrder: Number(e.target.value) || 0,
                          },
                        })
                      }
                      className="mt-1 h-9 w-full border border-[#D4CBB9] bg-white px-2.5 font-mono-tabular text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs text-[#524C44]">Selling Price (EGP)</label>
                    <input
                      type="number"
                      min={0}
                      value={editing.product.priceEgp}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          product: {
                            ...editing.product,
                            priceEgp: Number(e.target.value) || 0,
                          },
                        })
                      }
                      className="mt-1 h-9 w-full border border-[#D4CBB9] bg-white px-2.5 font-mono-tabular text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#524C44]">
                      Internal Cost (EGP)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={editing.internal.costEgp}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          internal: {
                            ...editing.internal,
                            costEgp: Number(e.target.value) || 0,
                          },
                        })
                      }
                      className="mt-1 h-9 w-full border border-[#D4CBB9] bg-white px-2.5 font-mono-tabular text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#524C44]">Supplier</label>
                    <input
                      type="text"
                      value={editing.internal.supplier ?? ''}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          internal: { ...editing.internal, supplier: e.target.value },
                        })
                      }
                      className="mt-1 h-9 w-full border border-[#D4CBB9] bg-white px-2.5 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#524C44]">Website Description</label>
                  <textarea
                    rows={3}
                    value={editing.product.description ?? ''}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        product: { ...editing.product, description: e.target.value },
                      })
                    }
                    className="mt-1 w-full border border-[#D4CBB9] bg-white p-2.5 text-xs"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[#524C44]">3D Silhouette Type</label>
                    <select
                      value={editing.product.garmentType}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          product: {
                            ...editing.product,
                            garmentType: e.target.value as GarmentType,
                          },
                        })
                      }
                      className="mt-1 h-9 w-full border border-[#D4CBB9] bg-white px-2 text-xs"
                    >
                      <option value="jacket">Tailored Jacket / Coat</option>
                      <option value="shirt">Poplin / Linen Shirt</option>
                      <option value="tshirt">Heavyweight Tee</option>
                      <option value="trousers">Pleated Trousers</option>
                      <option value="accessory">Structured Leather Bag</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-[#524C44]">Wardrobe Rail Bay</label>
                    <select
                      value={editing.product.wardrobeRail}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          product: {
                            ...editing.product,
                            wardrobeRail: e.target.value as WardrobeRail,
                          },
                        })
                      }
                      className="mt-1 h-9 w-full border border-[#D4CBB9] bg-white px-2 text-xs"
                    >
                      <option value="outerwear">Outerwear Rail</option>
                      <option value="essentials">Shirts & Tees Rail</option>
                      <option value="tailoring">Tailoring Rail</option>
                      <option value="plinth">Accessory Plinth</option>
                    </select>
                  </div>
                </div>

                {/* Variant Matrix */}
                <div className="border border-[#DDD5C7] bg-white p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#1A1917]">
                      Variants (Color · Size · Stock)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setEditing({
                          ...editing,
                          product: {
                            ...editing.product,
                            variants: [
                              ...editing.product.variants,
                              {
                                sku: `${editing.product.sku}-${editing.product.variants.length + 1}`,
                                colorName: 'Camel',
                                colorHex: '#B99264',
                                size: 'M',
                                stock: 5,
                              },
                            ],
                          },
                        })
                      }
                      className="text-xs font-medium text-[#1A1917] underline"
                    >
                      + Add Variant
                    </button>
                  </div>
                  <div className="mt-2 space-y-2">
                    {editing.product.variants.map((v: GarmentVariant, idx: number) => (
                      <div key={idx} className="grid grid-cols-12 items-center gap-2 text-xs">
                        <input
                          type="text"
                          value={v.colorName}
                          onChange={(e) => {
                            const next = [...editing.product.variants];
                            next[idx] = { ...v, colorName: e.target.value };
                            setEditing({
                              ...editing,
                              product: { ...editing.product, variants: next },
                            });
                          }}
                          placeholder="Color"
                          className="col-span-3 h-8 border border-[#D4CBB9] px-2"
                        />
                        <input
                          type="color"
                          value={v.colorHex}
                          onChange={(e) => {
                            const next = [...editing.product.variants];
                            next[idx] = { ...v, colorHex: e.target.value };
                            setEditing({
                              ...editing,
                              product: { ...editing.product, variants: next },
                            });
                          }}
                          className="col-span-2 h-8 w-full border border-[#D4CBB9]"
                        />
                        <input
                          type="text"
                          value={v.size}
                          onChange={(e) => {
                            const next = [...editing.product.variants];
                            next[idx] = { ...v, size: e.target.value };
                            setEditing({
                              ...editing,
                              product: { ...editing.product, variants: next },
                            });
                          }}
                          placeholder="Size"
                          className="col-span-2 h-8 border border-[#D4CBB9] px-2"
                        />
                        <input
                          type="number"
                          min={0}
                          value={v.stock}
                          onChange={(e) => {
                            const next = [...editing.product.variants];
                            next[idx] = { ...v, stock: Number(e.target.value) || 0 };
                            setEditing({
                              ...editing,
                              product: { ...editing.product, variants: next },
                            });
                          }}
                          className="col-span-3 h-8 border border-[#D4CBB9] px-2 font-mono-tabular"
                        />
                        <button
                          type="button"
                          disabled={editing.product.variants.length <= 1}
                          onClick={() => {
                            const next = editing.product.variants.filter((_, i) => i !== idx);
                            setEditing({
                              ...editing,
                              product: { ...editing.product, variants: next },
                            });
                          }}
                          className="col-span-2 flex justify-center text-[#8A8275] hover:text-[#9B2C2C] disabled:opacity-30"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right: Media & GLB/GLTF 3D Upload + Live Preview */}
              <div className="space-y-4 lg:col-span-5">
                <div className="aspect-[4/4] w-full overflow-hidden border border-[#DDD5C7] bg-[#EAE4DA]">
                  <Product3DViewer
                    product={editing.product}
                    activeColorHex={editing.product.variants[0]?.colorHex ?? '#B99264'}
                  />
                </div>

                <div className="space-y-3 border border-[#DDD5C7] bg-white p-3 text-xs">
                  <div>
                    <label className="block font-medium text-[#1A1917]">
                      GLB / GLTF 3D Model
                    </label>
                    <input
                      type="text"
                      value={editing.product.modelUrl ?? ''}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          product: { ...editing.product, modelUrl: e.target.value },
                        })
                      }
                      placeholder="/uploads/models/coat.glb"
                      className="mt-1 h-8 w-full border border-[#D4CBB9] px-2 text-xs"
                    />
                    <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 border border-[#1A1917] px-3 py-1.5 text-[11px] font-medium text-[#1A1917] hover:bg-[#EFEAE0]">
                      <Upload className="h-3 w-3" />
                      <span>{uploading ? 'Uploading...' : 'Upload .GLB / .GLTF'}</span>
                      <input
                        type="file"
                        accept=".glb,.gltf"
                        className="hidden"
                        onChange={(e) => handleUploadFile('model', e.target.files?.[0])}
                      />
                    </label>
                  </div>

                  <div className="border-t border-[#F0ECE3] pt-3">
                    <label className="block font-medium text-[#1A1917]">
                      Studio Photograph
                    </label>
                    <input
                      type="text"
                      value={editing.product.imageUrl ?? ''}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          product: { ...editing.product, imageUrl: e.target.value },
                        })
                      }
                      placeholder="/uploads/images/photo.jpg"
                      className="mt-1 h-8 w-full border border-[#D4CBB9] px-2 text-xs"
                    />
                    <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 border border-[#D4CBB9] px-3 py-1.5 text-[11px] font-medium text-[#524C44] hover:border-[#1A1917]">
                      <Upload className="h-3 w-3" />
                      <span>{uploading ? 'Uploading...' : 'Upload Photograph'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => handleUploadFile('image', e.target.files?.[0])}
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap gap-4 border-t border-[#F0ECE3] pt-3">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={editing.product.published}
                        onChange={(e) =>
                          setEditing({
                            ...editing,
                            product: { ...editing.product, published: e.target.checked },
                          })
                        }
                        className="accent-[#1A1917]"
                      />
                      <span>Published on Website</span>
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={editing.product.isNewArrival}
                        onChange={(e) =>
                          setEditing({
                            ...editing,
                            product: { ...editing.product, isNewArrival: e.target.checked },
                          })
                        }
                        className="accent-[#1A1917]"
                      />
                      <span>New In</span>
                    </label>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="h-11 w-full bg-[#1A1917] text-xs font-medium text-white hover:bg-[#33302B] disabled:opacity-50"
                >
                  {saving ? 'Saving Changes...' : 'Save Garment & Sync Live'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
