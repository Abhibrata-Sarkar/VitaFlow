import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileText,
  Info,
  Minus,
  Pill,
  Plus,
  Search,
  ShieldCheck,
  ShoppingCart,
  X,
} from 'lucide-react';
import { EditorialPage, ModalShell, SlidingTabs, type SlidingTabOption } from '../../motion/primitives';
import { CALM_SPRING, PILL_SPRING } from '../../motion/springs';
import { Badge, Banner, Button, EmptyState, Input, Skeleton, Toast } from '../../ui';
import { formatInrPaise } from '../../hooks/usePharmacyCheckout';
import { authApi, pharmacyCommerceApi } from '../../services/api';
import { getMedicineImage, handleMedicineImageError } from '../../utils/medicineMedia';
import type { Cart, Medicine, MedicineCategory } from '../../types';
import styles from './PharmacyStore.module.css';

type RxFilter = 'ALL' | 'OTC' | 'RX';

const RX_FILTER_OPTIONS: SlidingTabOption<RxFilter>[] = [
  { id: 'ALL', label: 'All Medicines' },
  { id: 'OTC', label: 'OTC' },
  { id: 'RX', label: 'Prescription (Rx)' },
];

export const PharmacyStore: React.FC = () => {
  const navigate = useNavigate();
  const currentUser = authApi.getSavedAuth().user;

  const [categories, setCategories] = useState<MedicineCategory[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [rxFilter, setRxFilter] = useState<RxFilter>('ALL');

  // Detail modal
  const [selectedMedicine, setSelectedMedicine] = useState<Medicine | null>(null);
  const [modalQty, setModalQty] = useState(1);

  // Cart state
  const [cart, setCart] = useState<Cart | null>(null);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ title: string; message: string } | null>(null);

  useEffect(() => {
    pharmacyCommerceApi
      .getCategories()
      .then(setCategories)
      .catch((err) => console.warn('Could not load categories:', err));

    if (currentUser) {
      pharmacyCommerceApi
        .getCart()
        .then(setCart)
        .catch(() => {
          // Guest or cart empty
        });
    }
  }, []);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const reqRx = rxFilter === 'ALL' ? undefined : rxFilter === 'RX';
        const data = await pharmacyCommerceApi.getMedicines({
          categoryId: selectedCategory || undefined,
          search: searchQuery.trim() || undefined,
          requiresPrescription: reqRx,
          size: 50,
        });
        if (active) setMedicines(data.content || []);
      } catch (err: unknown) {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Failed to load medicines from pharmacy catalog',
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [selectedCategory, searchQuery, rxFilter]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(timer);
  }, [toast]);

  const handleAddToCart = async (medicine: Medicine, qty: number = 1) => {
    if (!currentUser) {
      navigate(`/login?next=${encodeURIComponent('/store')}`);
      return;
    }

    setAddingId(medicine.id);
    try {
      const updated = await pharmacyCommerceApi.addToCart(medicine.id, qty);
      setCart(updated);
      setToast({
        title: 'Added to cart',
        message: `Added ${qty} × ${medicine.name} to cart`,
      });
      if (selectedMedicine?.id === medicine.id) {
        setSelectedMedicine(null);
      }
    } catch (err: unknown) {
      setToast({
        title: 'Could not add item',
        message: `Error: ${err instanceof Error ? err.message : 'Failed to add item to cart'}`,
      });
    } finally {
      setAddingId(null);
    }
  };

  const cartItemCount = cart?.totalItemsCount ?? 0;

  return (
    <EditorialPage className={styles.page}>
      {/* Calm editorial header */}
      <section className={styles.hero} aria-label="VitaFlow Online Pharmacy">
        <div className={styles.heroContent}>
          <div className={styles.eyebrow}>
            <ShieldCheck size={13} aria-hidden="true" />
            <span>Certified Pharmacy Store</span>
          </div>
          <h1 className={styles.title}>VitaFlow Online Pharmacy</h1>
          <p className={styles.subtitle}>
            Browse authentic medicines, wellness essentials, and doctor-prescribed therapies—verified
            by licensed pharmacists and delivered securely.
          </p>
          <div className={styles.trustRow}>
            <span className={styles.trustItem}>
              <ShieldCheck size={15} className={styles.trustIcon} aria-hidden="true" />
              100% Genuine Medicines
            </span>
            <span className={styles.trustItem}>
              <CheckCircle2 size={15} className={styles.trustIcon} aria-hidden="true" />
              Licensed Pharmacist Verified
            </span>
            <span className={styles.trustItem}>
              <FileText size={15} className={styles.trustIcon} aria-hidden="true" />
              Secure Razorpay Checkout
            </span>
          </div>
        </div>

        {cartItemCount > 0 && (
          <div className={styles.heroCartSummary}>
            <span className={styles.heroCartMeta}>
              {cartItemCount} {cartItemCount === 1 ? 'item' : 'items'} in your bag
            </span>
            <button type="button" className={styles.heroCartBtn} onClick={() => navigate('/cart')}>
              <ShoppingCart size={16} aria-hidden="true" />
              <span>View Cart ({cartItemCount})</span>
              <span className={styles.heroCartPrice}>{formatInrPaise(cart?.totalPaise)}</span>
            </button>
          </div>
        )}
      </section>

      {/* Search & filter controls */}
      <section className={styles.controls} aria-label="Catalog filters">
        <div className={styles.searchRow}>
          <div className={styles.searchWrap}>
            <Input
              type="text"
              aria-label="Search medicines"
              placeholder="Search medicines by name, brand, or composition..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              leftIcon={<Search size={16} aria-hidden="true" />}
              rightElement={
                searchQuery ? (
                  <button
                    type="button"
                    aria-label="Clear search"
                    className={styles.clearBtn}
                    onClick={() => setSearchQuery('')}
                  >
                    <X size={15} aria-hidden="true" />
                  </button>
                ) : undefined
              }
            />
          </div>

          <SlidingTabs
            items={RX_FILTER_OPTIONS}
            activeId={rxFilter}
            onChange={setRxFilter}
            layoutId="pharmacy-rx-filter"
            ariaLabel="Prescription filter"
            className={styles.rxTabs}
          />
        </div>

        <div className={styles.categoryStrip} role="group" aria-label="Medicine categories">
          <button
            type="button"
            onClick={() => setSelectedCategory(null)}
            className={`${styles.categoryChip} ${selectedCategory === null ? styles.categoryChipActive : ''}`.trim()}
          >
            {selectedCategory === null && (
              <motion.span
                layoutId="pharmacy-category-pill"
                transition={PILL_SPRING}
                aria-hidden="true"
                className={styles.categoryChipPill}
              />
            )}
            <span className={styles.categoryChipLabel}>All Categories</span>
          </button>

          {categories.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(isSelected ? null : cat.id)}
                className={`${styles.categoryChip} ${isSelected ? styles.categoryChipActive : ''}`.trim()}
              >
                {isSelected && (
                  <motion.span
                    layoutId="pharmacy-category-pill"
                    transition={PILL_SPRING}
                    aria-hidden="true"
                    className={styles.categoryChipPill}
                  />
                )}
                <span className={styles.categoryChipLabel}>{cat.name}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Medicines grid */}
      {loading ? (
        <div className={styles.grid} aria-busy="true" aria-label="Loading medicines">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className={styles.skeletonTile}>
              <Skeleton height={210} radius={20} />
              <div className={styles.skeletonBody}>
                <Skeleton width="40%" height={12} />
                <Skeleton width="80%" height={18} />
                <Skeleton width="60%" height={12} />
                <Skeleton width="100%" height={34} />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className={styles.bannerSlot}>
          <Banner tone="danger" title="Unable to load catalog">
            {error}
          </Banner>
        </div>
      ) : medicines.length === 0 ? (
        <div className={styles.emptySlot}>
          <EmptyState
            icon={<Pill size={28} aria-hidden="true" />}
            title="No medicines found"
            description="Try adjusting your search query or selecting a different category."
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory(null);
                  setRxFilter('ALL');
                }}
              >
                Clear All Filters
              </Button>
            }
          />
        </div>
      ) : (
        <div className={styles.grid}>
          {medicines.map((med, idx) => {
            const hasDiscount = Boolean(
              med.discountedPricePaise && med.discountedPricePaise < med.pricePaise,
            );
            const effectivePrice = hasDiscount ? med.discountedPricePaise! : med.pricePaise;
            const isOutOfStock = med.stockQuantity <= 0;
            const isAdding = addingId === med.id;

            return (
              <motion.article
                key={med.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ ...CALM_SPRING, delay: Math.min(idx * 0.025, 0.25) }}
                whileHover={{ y: -3 }}
                className={styles.tile}
              >
                <div
                  className={styles.imageWrap}
                  onClick={() => {
                    setSelectedMedicine(med);
                    setModalQty(1);
                  }}
                >
                  <img
                    src={getMedicineImage(med)}
                    alt={med.name}
                    className={styles.image}
                    loading="lazy"
                    onError={handleMedicineImageError}
                  />

                  <div className={styles.topBadgesLeft}>
                    {med.requiresPrescription ? (
                      <Badge
                        tone="moderate"
                        mono
                        icon={<FileText size={11} aria-hidden="true" />}
                      >
                        Rx Required
                      </Badge>
                    ) : (
                      <Badge tone="ice" mono>
                        OTC
                      </Badge>
                    )}
                  </div>

                  <div className={styles.topBadgesRight}>
                    {isOutOfStock ? (
                      <Badge
                        tone="high"
                        mono
                        icon={<AlertCircle size={11} aria-hidden="true" />}
                      >
                        Out of Stock
                      </Badge>
                    ) : med.stockQuantity < 10 ? (
                      <Badge tone="moderate" mono>
                        Only {med.stockQuantity} left
                      </Badge>
                    ) : null}
                  </div>
                </div>

                <div className={styles.tileBody}>
                  <span className={styles.categoryEyebrow}>
                    {med.categoryName || 'General Health'}
                  </span>

                  <button
                    type="button"
                    className={styles.medName}
                    onClick={() => {
                      setSelectedMedicine(med);
                      setModalQty(1);
                    }}
                  >
                    {med.name}
                  </button>

                  <p className={styles.manufacturer}>By {med.manufacturer}</p>

                  {med.composition && (
                    <p className={styles.composition}>
                      <strong>Active:</strong> {med.composition}
                    </p>
                  )}

                  <div className={styles.tileFooter}>
                    <div className={styles.priceBlock}>
                      <div className={styles.priceRow}>
                        <span className={styles.price}>{formatInrPaise(effectivePrice)}</span>
                        {hasDiscount && (
                          <span className={styles.mrp}>{formatInrPaise(med.pricePaise)}</span>
                        )}
                      </div>
                      <span className={styles.taxNote}>Inclusive of taxes</span>
                    </div>

                    <div className={styles.tileActions}>
                      <Button
                        variant="secondary"
                        size="sm"
                        iconOnly
                        aria-label={`View details for ${med.name}`}
                        title="View Details"
                        onClick={() => {
                          setSelectedMedicine(med);
                          setModalQty(1);
                        }}
                      >
                        <Info size={15} aria-hidden="true" />
                      </Button>

                      <Button
                        variant="obsidian"
                        size="sm"
                        loading={isAdding}
                        disabled={isOutOfStock}
                        onClick={() => handleAddToCart(med, 1)}
                      >
                        {!isAdding && <ShoppingCart size={14} aria-hidden="true" />}
                        <span>Add</span>
                      </Button>
                    </div>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}

      {/* Floating bottom-center Obsidian cart bar */}
      <AnimatePresence>
        {cartItemCount > 0 && (
          <div className={styles.floatingCartAnchor}>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              transition={CALM_SPRING}
              className={styles.floatingCartBar}
            >
              <div className={styles.floatingCartInfo}>
                <span className={styles.floatingCartIcon}>
                  <ShoppingCart size={17} aria-hidden="true" />
                </span>
                <div>
                  <div className={styles.floatingCartTitle}>
                    {cartItemCount} {cartItemCount === 1 ? 'item' : 'items'} in cart
                  </div>
                  <div className={styles.floatingCartTotal}>
                    Total: {formatInrPaise(cart?.totalPaise)}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => navigate('/cart')}
                className={styles.floatingCartBtn}
              >
                <span>View Cart</span>
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Medicine detail modal */}
      <ModalShell
        open={Boolean(selectedMedicine)}
        onClose={() => setSelectedMedicine(null)}
        maxWidth={700}
        ariaLabel={selectedMedicine ? `${selectedMedicine.name} details` : 'Medicine details'}
      >
        {selectedMedicine && (
          <>
            <button
              type="button"
              aria-label="Close details"
              className={styles.modalClose}
              onClick={() => setSelectedMedicine(null)}
            >
              <X size={17} aria-hidden="true" />
            </button>

            <div className={styles.modalGrid}>
              <div className={styles.modalImageSide}>
                <img
                  src={getMedicineImage(selectedMedicine)}
                  alt={selectedMedicine.name}
                  className={styles.modalImage}
                  onError={handleMedicineImageError}
                />
              </div>

              <div className={styles.modalDetailsSide}>
                <div className={styles.modalBadgeRow}>
                  {selectedMedicine.requiresPrescription ? (
                    <Badge
                      tone="moderate"
                      mono
                      icon={<FileText size={11} aria-hidden="true" />}
                    >
                      Prescription Required (Rx)
                    </Badge>
                  ) : (
                    <Badge tone="accent" mono>
                      Over-the-Counter (OTC)
                    </Badge>
                  )}
                  {selectedMedicine.categoryName && (
                    <Badge tone="neutral">{selectedMedicine.categoryName}</Badge>
                  )}
                </div>

                <h2 className={styles.modalTitle}>{selectedMedicine.name}</h2>
                <p className={styles.modalManufacturer}>
                  Manufactured by <strong>{selectedMedicine.manufacturer}</strong>
                </p>

                <div className={styles.modalPriceRow}>
                  <span className={styles.modalPrice}>
                    {formatInrPaise(
                      selectedMedicine.discountedPricePaise || selectedMedicine.pricePaise,
                    )}
                  </span>
                  {selectedMedicine.discountedPricePaise &&
                    selectedMedicine.discountedPricePaise < selectedMedicine.pricePaise && (
                      <span className={styles.mrp}>
                        {formatInrPaise(selectedMedicine.pricePaise)}
                      </span>
                    )}
                  <span className={styles.modalStock}>
                    {selectedMedicine.stockQuantity > 0
                      ? `${selectedMedicine.stockQuantity} units available`
                      : 'Out of Stock'}
                  </span>
                </div>

                <div className={styles.modalPurchaseRow}>
                  <div className={styles.qtyStepper}>
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      className={styles.qtyBtn}
                      onClick={() => setModalQty(Math.max(1, modalQty - 1))}
                      disabled={modalQty <= 1}
                    >
                      <Minus size={15} aria-hidden="true" />
                    </button>
                    <span className={styles.qtyValue}>{modalQty}</span>
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      className={styles.qtyBtn}
                      onClick={() =>
                        setModalQty(Math.min(selectedMedicine.stockQuantity, modalQty + 1))
                      }
                      disabled={modalQty >= selectedMedicine.stockQuantity}
                    >
                      <Plus size={15} aria-hidden="true" />
                    </button>
                  </div>

                  <Button
                    variant="obsidian"
                    fullWidth
                    loading={addingId === selectedMedicine.id}
                    disabled={selectedMedicine.stockQuantity <= 0}
                    onClick={() => handleAddToCart(selectedMedicine, modalQty)}
                  >
                    {addingId !== selectedMedicine.id && (
                      <ShoppingCart size={16} aria-hidden="true" />
                    )}
                    <span>
                      Add to Cart (
                      {formatInrPaise(
                        (selectedMedicine.discountedPricePaise || selectedMedicine.pricePaise) *
                          modalQty,
                      )}
                      )
                    </span>
                  </Button>
                </div>

                <div className={styles.modalInfoList}>
                  {selectedMedicine.composition && (
                    <div>
                      <h4 className={styles.infoHeading}>Active Composition</h4>
                      <p className={styles.infoText}>{selectedMedicine.composition}</p>
                    </div>
                  )}

                  {selectedMedicine.description && (
                    <div>
                      <h4 className={styles.infoHeading}>Description</h4>
                      <p className={styles.infoText}>{selectedMedicine.description}</p>
                    </div>
                  )}

                  {selectedMedicine.dosageInformation && (
                    <div>
                      <h4 className={styles.infoHeading}>Dosage Guidelines</h4>
                      <p className={styles.infoText}>{selectedMedicine.dosageInformation}</p>
                    </div>
                  )}

                  {selectedMedicine.usageInstructions && (
                    <div>
                      <h4 className={styles.infoHeading}>Usage & Safety Instructions</h4>
                      <p className={styles.infoText}>{selectedMedicine.usageInstructions}</p>
                    </div>
                  )}

                  <Banner tone="info" title="Medical Disclaimer" className={styles.disclaimerBanner}>
                    Do not use as personalized medical advice. Always consult a licensed clinician
                    and follow prescribed dosage.
                  </Banner>
                </div>
              </div>
            </div>
          </>
        )}
      </ModalShell>

      <Toast
        open={Boolean(toast)}
        title={toast?.title || ''}
        message={toast?.message || ''}
        onClick={() => {
          setToast(null);
          navigate('/cart');
        }}
        onDismiss={() => setToast(null)}
      />
    </EditorialPage>
  );
};
