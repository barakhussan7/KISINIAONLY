import React, { useState } from 'react';
import { AlertCircle, Pencil, Plus, Trash2, X } from 'lucide-react';
import { IMAGES, formatTZS } from '../../data/seedData';
import { useStore } from '../../context/StoreContext';
import { DishAddon, GlobalCategory, Product } from '../../types';
import { SafeImage } from '../../components/SafeImage';
import { ImageUploader } from '../../components/ImageUploader';

export const StaffMenuTab: React.FC = () => {
  const {
    kisiniaRestaurant,
    products,
    categories,
    saveGlobalCategory,
    deleteGlobalCategory,
    saveProduct,
    deleteProduct,
    toggleProductAvailability,
  } = useStore();

  // Category CRUD state
  const [editingCat, setEditingCat] = useState<GlobalCategory | null>(null);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catOrder, setCatOrder] = useState('1');
  const [savingCat, setSavingCat] = useState(false);
  const [catError, setCatError] = useState<string | null>(null);

  // Dish modal/editor state
  const [editingDish, setEditingDish] = useState<Product | null>(null);
  const [showDishForm, setShowDishForm] = useState(false);
  const [dishName, setDishName] = useState('');
  const [dishCatId, setDishCatId] = useState('');
  const [dishPrice, setDishPrice] = useState('18000');
  const [dishDesc, setDishDesc] = useState('');
  const [dishImage, setDishImage] = useState<string>(IMAGES.specialPlatter);
  const [dishImagePath, setDishImagePath] = useState<string>('');
  const [dishAvailable, setDishAvailable] = useState(true);
  const [dishFeatured, setDishFeatured] = useState(false);
  const [dishAddons, setDishAddons] = useState<DishAddon[]>([]);
  const [addonName, setAddonName] = useState('');
  const [addonPrice, setAddonPrice] = useState('3000');
  const [saving, setSaving] = useState(false);
  const [dishError, setDishError] = useState<string | null>(null);

  const resetCategoryForm = () => {
    setEditingCat(null);
    setCatName('');
    setCatDesc('');
    setCatOrder(String(categories.length + 1));
    setCatError(null);
  };

  const startEditCategory = (cat: GlobalCategory) => {
    setEditingCat(cat);
    setCatName(cat.name || '');
    setCatDesc(cat.description || '');
    setCatOrder(String(cat.sortOrder ?? 1));
    setCatError(null);
  };

  const openNewDish = () => {
    setEditingDish(null);
    setDishName('');
    setDishCatId(categories[0]?.id || 'cat-platters');
    setDishPrice('18000');
    setDishDesc('');
    setDishImage(IMAGES.specialPlatter);
    setDishImagePath('');
    setDishAvailable(true);
    setDishFeatured(false);
    setDishAddons([]);
    setDishError(null);
    setShowDishForm(true);
  };

  const openEditDish = (p: Product) => {
    setEditingDish(p);
    setDishName(p.name);
    setDishCatId(p.categoryId);
    setDishPrice(String(p.price));
    setDishDesc(p.description);
    setDishImage(p.image);
    setDishImagePath(p.imagePath || '');
    setDishAvailable(p.available);
    setDishFeatured(p.featured);
    setDishAddons(p.addOns || []);
    setDishError(null);
    setShowDishForm(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    setCatError(null);
    setSavingCat(true);
    try {
      const slug = catName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      const cat: GlobalCategory = {
        id: editingCat?.id || `cat-${slug || Date.now()}`,
        name: catName.trim(),
        image: editingCat?.image || IMAGES.specialPlatter,
        ...(editingCat?.imagePath ? { imagePath: editingCat.imagePath } : {}),
        description: catDesc.trim() || `${catName.trim()} dishes from Kisinia Restaurant`,
        active: editingCat?.active ?? true,
        sortOrder: Math.max(0, Number(catOrder) || editingCat?.sortOrder || 1),
      };
      await saveGlobalCategory(cat);
      resetCategoryForm();
    } catch (err) {
      setCatError(
        err instanceof Error ? err.message : 'Failed to save category. Your edits are still here.'
      );
    } finally {
      setSavingCat(false);
    }
  };

  const handleAddAddon = () => {
    if (!addonName.trim()) return;
    setDishAddons((prev) => [
      ...prev,
      {
        id: `addon-${Date.now()}-${prev.length}`,
        name: addonName.trim(),
        price: Math.max(0, Number(addonPrice) || 0),
      },
    ]);
    setAddonName('');
  };

  const handleSaveDish = async (e: React.FormEvent) => {
    e.preventDefault();
    setDishError(null);
    setSaving(true);
    try {
      const cat = categories.find((c) => c.id === dishCatId);
      await saveProduct(
        {
          restaurantId: kisiniaRestaurant.id,
          categoryId: cat?.id || dishCatId || 'cat-platters',
          categoryName: cat?.name || 'Signature Platters',
          name: dishName.trim(),
          description: dishDesc.trim(),
          price: Math.max(0, Number(dishPrice) || 0),
          image: dishImage || IMAGES.specialPlatter,
          ...(dishImagePath ? { imagePath: dishImagePath } : {}),
          available: dishAvailable,
          featured: dishFeatured,
          addOns: dishAddons,
        },
        editingDish?.id
      );
      setShowDishForm(false);
    } catch (err) {
      setDishError(
        err instanceof Error ? err.message : 'Failed to save dish. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-8">
      {/* Categories Section */}
      <section className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-4 sm:p-6 flex flex-col gap-5">
        <div>
          <h2 className="font-headline text-headline-sm text-[#171414]">
            Menu Categories ({categories.length})
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Organize Kisinia dishes into clear menu sections.
          </p>
        </div>

        {catError && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-light-error-container text-light-on-error-container font-body text-body-sm flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{catError}</span>
          </div>
        )}

        <form onSubmit={handleSaveCategory} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <label className="sm:col-span-4 flex flex-col gap-1">
            <span className="font-label text-label-sm">Category Name</span>
            <input
              type="text"
              required
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="e.g. Seafood Grills"
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-sm"
            />
          </label>
          <label className="sm:col-span-4 flex flex-col gap-1">
            <span className="font-label text-label-sm">Short Description</span>
            <input
              type="text"
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              placeholder="Charcoal grilled ocean specialties"
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-sm"
            />
          </label>
          <label className="sm:col-span-1 flex flex-col gap-1">
            <span className="font-label text-label-sm">Order</span>
            <input
              type="number"
              min={0}
              value={catOrder}
              onChange={(e) => setCatOrder(e.target.value)}
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-sm tabular-nums"
            />
          </label>
          <div className="sm:col-span-3 flex gap-2">
            <button
              type="submit"
              disabled={savingCat}
              className="flex-1 py-2.5 px-4 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-md hover:bg-[#171414] disabled:opacity-50"
            >
              {savingCat
                ? 'Saving...'
                : editingCat
                ? 'Update Category'
                : 'Add Category'}
            </button>
            {editingCat && (
              <button
                type="button"
                onClick={resetCategoryForm}
                aria-label="Cancel editing category"
                className="p-2.5 rounded-lg border border-light-outline-variant hover:bg-light-surface-container-low"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </form>

        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border ${
                editingCat?.id === cat.id
                  ? 'border-[#38251F] bg-[#FDF2EE]'
                  : 'border-light-outline-variant bg-light-surface-container-low'
              }`}
            >
              <span className="font-label text-label-md text-[#171414]">{cat.name}</span>
              <button
                type="button"
                aria-label={`Edit ${cat.name}`}
                onClick={() => startEditCategory(cat)}
                className="text-[#38251F] hover:opacity-75"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label={`Delete ${cat.name}`}
                onClick={() => {
                  if (editingCat?.id === cat.id) resetCategoryForm();
                  void deleteGlobalCategory(cat.id).catch(() => {});
                }}
                className="text-light-error hover:opacity-75"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Dishes Section */}
      <section className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-4 sm:p-6 flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-headline text-headline-sm text-[#171414]">
              Menu Dishes ({products.length})
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Add, edit, feature, or mark dishes unavailable in real time.
            </p>
          </div>
          <button
            type="button"
            onClick={openNewDish}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-md hover:bg-[#171414]"
          >
            <Plus className="w-4 h-4" />
            <span>Add Dish</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {products.map((dish) => (
            <article
              key={dish.id}
              className="p-3.5 sm:p-4 rounded-xl border border-light-outline-variant flex gap-3 sm:gap-4 justify-between items-start"
            >
              <div className="flex gap-3 min-w-0 flex-1">
                <SafeImage
                  src={dish.image}
                  alt={dish.name}
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-lg object-cover shrink-0"
                />
                <div className="flex flex-col gap-1 min-w-0 flex-1">
                  <span className="font-label text-label-sm text-[#5E4E4A] break-words">
                    {dish.categoryName} {dish.featured ? '· Featured' : ''}
                  </span>
                  <h3 className="font-headline text-title-lg text-[#171414] break-words">
                    {dish.name}
                  </h3>
                  <span className="font-mono text-title-sm text-[#38251F] tabular-nums">
                    {formatTZS(dish.price)}
                  </span>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => void toggleProductAvailability(dish)}
                      className={`px-2.5 py-1 rounded-md font-label text-label-sm ${
                        dish.available
                          ? 'bg-light-success-container text-light-on-success-container'
                          : 'bg-light-error-container text-light-on-error-container'
                      }`}
                    >
                      {dish.available ? 'Available' : 'Sold Out'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditDish(dish)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-light-outline-variant font-label text-label-sm hover:bg-light-surface-container-low"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteProduct(dish)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-light-error hover:bg-light-error-container font-label text-label-sm"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Dish Modal */}
      {showDishForm && (
        <div className="fixed inset-0 z-50 bg-[#171414]/65 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-4 sm:p-6 max-w-2xl w-full max-h-[90dvh] overflow-y-auto flex flex-col gap-5">
            <h2 className="font-headline text-headline-sm">
              {editingDish ? `Edit "${editingDish.name}"` : 'Add New Kisinia Dish'}
            </h2>

            {dishError && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-light-error-container text-light-on-error-container font-body text-body-sm flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{dishError}</span>
              </div>
            )}

            <form onSubmit={handleSaveDish} className="flex flex-col gap-4">
              <ImageUploader
                label="Dish Photo (Supabase food-images · Max 5 MB)"
                bucket="food-images"
                restaurantId={kisiniaRestaurant.id}
                currentUrl={dishImage}
                currentPath={dishImagePath}
                aspectClass="h-44 w-full"
                onUploaded={(res) => {
                  setDishImage(res.url);
                  setDishImagePath(res.path);
                }}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md">Dish Name</span>
                  <input
                    type="text"
                    required
                    value={dishName}
                    onChange={(e) => setDishName(e.target.value)}
                    className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3.5 py-2.5 font-body text-body-md"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md">Category</span>
                  <select
                    value={dishCatId}
                    onChange={(e) => setDishCatId(e.target.value)}
                    className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3.5 py-2.5 font-body text-body-md"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md">Price (TZS)</span>
                  <input
                    type="number"
                    required
                    min={0}
                    value={dishPrice}
                    onChange={(e) => setDishPrice(e.target.value)}
                    className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3.5 py-2.5 font-mono text-body-md tabular-nums"
                  />
                </label>

                <div className="flex flex-wrap items-center gap-4 pt-1 sm:pt-4">
                  <label className="inline-flex items-center gap-2 font-body text-body-md">
                    <input
                      type="checkbox"
                      checked={dishAvailable}
                      onChange={(e) => setDishAvailable(e.target.checked)}
                      className="w-4 h-4 accent-[#38251F]"
                    />
                    <span>Available</span>
                  </label>
                  <label className="inline-flex items-center gap-2 font-body text-body-md">
                    <input
                      type="checkbox"
                      checked={dishFeatured}
                      onChange={(e) => setDishFeatured(e.target.checked)}
                      className="w-4 h-4 accent-[#38251F]"
                    />
                    <span>Featured on Home</span>
                  </label>
                </div>
              </div>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">Description</span>
                <textarea
                  rows={3}
                  required
                  value={dishDesc}
                  onChange={(e) => setDishDesc(e.target.value)}
                  className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low p-3 font-body text-body-md"
                />
              </label>

              {/* Dynamic Add-ons */}
              <div className="border-t border-light-outline-variant pt-3 flex flex-col gap-2">
                <span className="font-label text-label-md">Optional Extras / Add-ons</span>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={addonName}
                    onChange={(e) => setAddonName(e.target.value)}
                    placeholder="Extra item name"
                    className="w-full sm:flex-1 sm:min-w-[180px] rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-sm"
                  />
                  <input
                    type="number"
                    min={0}
                    value={addonPrice}
                    onChange={(e) => setAddonPrice(e.target.value)}
                    placeholder="TZS"
                    className="flex-1 sm:flex-none sm:w-28 rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-mono text-body-sm tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={handleAddAddon}
                    className="px-4 py-2 rounded-lg border border-light-outline-variant font-label text-label-sm hover:bg-light-surface-container shrink-0"
                  >
                    + Add Extra
                  </button>
                </div>
                {dishAddons.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {dishAddons.map((a) => (
                      <span
                        key={a.id}
                        className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-light-surface-container text-body-sm"
                      >
                        {a.name} (+{formatTZS(a.price)})
                        <button
                          type="button"
                          onClick={() => setDishAddons((prev) => prev.filter((x) => x.id !== a.id))}
                          className="text-light-error font-bold"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDishForm(false)}
                  className="px-4 py-2 rounded-lg border border-light-outline-variant font-label text-label-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-md hover:bg-[#171414] disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save Dish'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
