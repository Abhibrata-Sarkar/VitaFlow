import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  FileText,
  Loader2,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Trash2,
  Truck,
} from 'lucide-react';
import { EditorialPage } from '../../motion/primitives';
import { Badge, Banner, Button, EmptyState, Spinner } from '../../ui';
import { formatInrPaise } from '../../hooks/usePharmacyCheckout';
import { authApi, pharmacyCommerceApi } from '../../services/api';
import { getMedicineImage, handleMedicineImageError } from '../../utils/medicineMedia';
import type { Cart } from '../../types';
import { ConfirmDialog } from '../ConfirmDialog';
import styles from './PharmacyCartPage.module.css';

const FREE_DELIVERY_THRESHOLD_PAISE = 50000;

export const PharmacyCartPage: React.FC = () => {
  const navigate = useNavigate();
  const currentUser = authApi.getSavedAuth().user;

  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [clearingCart, setClearingCart] = useState(false);

  const fetchCart = async () => {
    if (!currentUser) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await pharmacyCommerceApi.getCart();
      setCart(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load shopping cart');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCart();
  }, []);

  const flashBanner = (msg: string) => {
    setBanner(msg);
    setTimeout(() => setBanner(null), 2500);
  };

  const handleUpdateQuantity = async (itemId: string, newQty: number) => {
    setUpdatingId(itemId);
    try {
      const updated = await pharmacyCommerceApi.updateCartItem(itemId, newQty);
      setCart(updated);
    } catch (err: unknown) {
      flashBanner(err instanceof Error ? err.message : 'Could not update quantity');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleRemoveItem = async (itemId: string) => {
    setUpdatingId(itemId);
    try {
      const updated = await pharmacyCommerceApi.removeCartItem(itemId);
      setCart(updated);
      flashBanner('Item removed from cart');
    } catch (err: unknown) {
      flashBanner(err instanceof Error ? err.message : 'Could not remove item');
    } finally {
      setUpdatingId(null);
    }
  };

  const confirmClearCart = async () => {
    setClearingCart(true);
    try {
      const updated = await pharmacyCommerceApi.clearCart();
      setCart(updated);
      flashBanner('Cart cleared');
      setConfirmClearOpen(false);
    } catch (err: unknown) {
      flashBanner(err instanceof Error ? err.message : 'Could not clear cart');
      setConfirmClearOpen(false);
    } finally {
      setClearingCart(false);
    }
  };

  if (!currentUser) {
    return (
      <EditorialPage className={styles.page}>
        <div className={styles.authGate}>
          <EmptyState
            icon={<ShoppingCart size={28} aria-hidden="true" />}
            title="Sign in to view your cart"
            description="Sign in as a patient to add medicines, manage quantities, and complete checkout securely."
            action={
              <Button variant="primary" size="lg" onClick={() => navigate('/login?next=/cart')}>
                Sign In / Register
              </Button>
            }
          />
        </div>
      </EditorialPage>
    );
  }

  const missingForFreeDelivery = cart
    ? Math.max(0, FREE_DELIVERY_THRESHOLD_PAISE - cart.subtotalPaise)
    : 0;
  const progressPct = cart
    ? Math.min(100, (cart.subtotalPaise / FREE_DELIVERY_THRESHOLD_PAISE) * 100)
    : 0;

  return (
    <EditorialPage className={styles.page}>
      <header className={styles.headerBand}>
        <button type="button" className={styles.backBtn} onClick={() => navigate('/store')}>
          <ArrowLeft size={15} aria-hidden="true" />
          <span>Continue Shopping</span>
        </button>

        <div className={styles.headerRow}>
          <div>
            <h1 className={styles.title}>Shopping Cart</h1>
            <p className={styles.subtitle}>
              Review your selected medicines and proceed to secure checkout.
            </p>
          </div>

          {cart && cart.items.length > 0 && (
            <Button variant="dangerSoft" size="sm" onClick={() => setConfirmClearOpen(true)}>
              <Trash2 size={14} aria-hidden="true" />
              <span>Clear Cart</span>
            </Button>
          )}
        </div>
      </header>

      {banner && (
        <Banner tone="success" className={styles.bannerSpacing}>
          {banner}
        </Banner>
      )}

      {loading ? (
        <div className={styles.loadingWrap}>
          <Spinner size={20} label="Loading your cart..." />
        </div>
      ) : error ? (
        <div className={styles.bannerSpacing}>
          <Banner tone="danger" title="Could not load cart">
            {error}
          </Banner>
        </div>
      ) : !cart || cart.items.length === 0 ? (
        <div className={styles.emptySlot}>
          <EmptyState
            icon={<ShoppingCart size={28} aria-hidden="true" />}
            title="Your cart is empty"
            description="You haven't added any medicines yet. Explore our range of authentic pharmaceuticals and healthcare essentials."
            action={
              <Button variant="obsidian" size="lg" onClick={() => navigate('/store')}>
                Browse Pharmacy Store
              </Button>
            }
          />
        </div>
      ) : (
        <div className={styles.layout}>
          <div className={styles.itemsColumn}>
            {cart.hasPrescriptionItems && (
              <div className={styles.rxNotice}>
                <Banner tone="warning" title="Prescription Required Items">
                  Your cart contains prescription medications. You will be asked to select a
                  doctor-signed prescription during checkout.
                </Banner>
              </div>
            )}

            <div className={styles.itemsList}>
              {cart.items.map((item) => {
                const isUpdating = updatingId === item.id;
                return (
                  <div key={item.id} className={styles.itemRow}>
                    <img
                      src={getMedicineImage(item)}
                      alt={item.medicineName}
                      className={styles.itemImg}
                      onError={handleMedicineImageError}
                    />

                    <div className={styles.itemInfo}>
                      <div className={styles.itemTitleRow}>
                        <h4 className={styles.itemName}>{item.medicineName}</h4>
                        {item.requiresPrescription && (
                          <Badge
                            tone="moderate"
                            mono
                            icon={<FileText size={11} aria-hidden="true" />}
                          >
                            Rx
                          </Badge>
                        )}
                      </div>
                      <p className={styles.itemMfg}>By {item.manufacturer}</p>
                      <div className={styles.unitPriceRow}>
                        <span className={styles.unitPrice}>
                          {formatInrPaise(item.effectivePricePaise)}
                        </span>
                        {item.discountedPricePaise && item.discountedPricePaise < item.pricePaise && (
                          <span className={styles.unitMrp}>{formatInrPaise(item.pricePaise)}</span>
                        )}
                        <span className={styles.unitSuffix}>/ unit</span>
                      </div>
                    </div>

                    <div className={styles.qtyStepper}>
                      <button
                        type="button"
                        aria-label={`Decrease quantity for ${item.medicineName}`}
                        className={styles.qtyBtn}
                        onClick={() => handleUpdateQuantity(item.id, item.quantity - 1)}
                        disabled={isUpdating}
                      >
                        <Minus size={13} aria-hidden="true" />
                      </button>
                      <span className={styles.qtyValue}>
                        {isUpdating ? (
                          <Loader2 size={12} className="animate-spin" aria-hidden="true" />
                        ) : (
                          item.quantity
                        )}
                      </span>
                      <button
                        type="button"
                        aria-label={`Increase quantity for ${item.medicineName}`}
                        className={styles.qtyBtn}
                        onClick={() => handleUpdateQuantity(item.id, item.quantity + 1)}
                        disabled={isUpdating || item.quantity >= item.availableStock}
                      >
                        <Plus size={13} aria-hidden="true" />
                      </button>
                    </div>

                    <div className={styles.itemTotalCol}>
                      <div className={styles.itemTotal}>{formatInrPaise(item.itemTotalPaise)}</div>
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(item.id)}
                        disabled={isUpdating}
                        className={styles.removeBtn}
                        title="Remove item"
                        aria-label={`Remove ${item.medicineName}`}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <aside className={styles.summaryCol} aria-label="Order summary">
            <div className={styles.summaryInner}>
              <h3 className={styles.summaryTitle}>Order Summary</h3>

              <div className={styles.deliveryTracker}>
                <div className={styles.deliveryLabel}>
                  <Truck size={15} aria-hidden="true" />
                  {missingForFreeDelivery > 0 ? (
                    <span>
                      Add <strong>{formatInrPaise(missingForFreeDelivery)}</strong> more for{' '}
                      <strong>FREE Delivery</strong>
                    </span>
                  ) : (
                    <span>
                      You&apos;ve unlocked <strong>FREE Delivery</strong>
                    </span>
                  )}
                </div>
                <div className={styles.progressTrack} aria-hidden="true">
                  <div className={styles.progressFill} style={{ width: `${progressPct}%` }} />
                </div>
              </div>

              <div className={styles.lineItems}>
                <div className={styles.lineRow}>
                  <span>Items Subtotal ({cart.totalItemsCount})</span>
                  <span className={styles.lineValue}>{formatInrPaise(cart.subtotalPaise)}</span>
                </div>

                {cart.discountPaise > 0 && (
                  <div className={styles.lineRow}>
                    <span>Discounts &amp; Savings</span>
                    <span className={styles.lineValuePositive}>
                      -{formatInrPaise(cart.discountPaise)}
                    </span>
                  </div>
                )}

                <div className={styles.lineRow}>
                  <span>Delivery Fee</span>
                  <span
                    className={
                      cart.deliveryFeePaise === 0 ? styles.lineValuePositive : styles.lineValue
                    }
                  >
                    {cart.deliveryFeePaise === 0 ? 'FREE' : formatInrPaise(cart.deliveryFeePaise)}
                  </span>
                </div>

                <div className={styles.totalRow}>
                  <div>
                    <div className={styles.totalLabel}>Total Amount</div>
                    <div className={styles.gstNote}>Includes applicable GST</div>
                  </div>
                  <span className={styles.totalValue}>{formatInrPaise(cart.totalPaise)}</span>
                </div>
              </div>

              <Button
                variant="obsidian"
                size="lg"
                fullWidth
                onClick={() => navigate('/checkout')}
              >
                <span>Proceed to Checkout</span>
                <ArrowRight size={16} aria-hidden="true" />
              </Button>

              <div className={styles.secureNote}>
                <ShieldCheck size={14} aria-hidden="true" />
                <span>Secure 256-bit encrypted checkout</span>
              </div>
            </div>
          </aside>
        </div>
      )}

      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear shopping cart?"
        message="Remove all medicines from your pharmacy cart? You can add them again later."
        confirmLabel={clearingCart ? 'Clearing…' : 'Clear cart'}
        cancelLabel="Keep items"
        tone="danger"
        loading={clearingCart}
        onConfirm={confirmClearCart}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </EditorialPage>
  );
};
