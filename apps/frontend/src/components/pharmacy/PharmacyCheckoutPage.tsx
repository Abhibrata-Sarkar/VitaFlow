import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  FileText,
  MapPin,
  ShieldCheck,
  ShoppingBag,
  Zap,
} from 'lucide-react';
import { EditorialPage } from '../../motion/primitives';
import { CALM_SPRING } from '../../motion/springs';
import { Badge, Banner, Button, Input, Spinner, Stepper, type StepItem } from '../../ui';
import { formatInrPaise, usePharmacyCheckout } from '../../hooks/usePharmacyCheckout';
import { getMedicineImage, handleMedicineImageError } from '../../utils/medicineMedia';
import styles from './PharmacyCheckoutPage.module.css';

export const PharmacyCheckoutPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    cart,
    prescriptions,
    loading,
    submitting,
    error,
    deliveryName,
    setDeliveryName,
    deliveryPhone,
    setDeliveryPhone,
    deliveryStreet,
    setDeliveryStreet,
    deliveryCity,
    setDeliveryCity,
    deliveryState,
    setDeliveryState,
    deliveryPincode,
    setDeliveryPincode,
    selectedPrescriptionId,
    setSelectedPrescriptionId,
    orderNotes,
    setOrderNotes,
    confirmedOrder,
    isAddressComplete,
    requiresPrescriptionSelection,
    handlePlaceOrder,
  } = usePharmacyCheckout();

  const needsRxStep = Boolean(cart?.hasPrescriptionItems);
  const steps: StepItem[] = needsRxStep
    ? [
        { id: 'address', label: 'Delivery Address' },
        { id: 'rx', label: 'Prescription' },
        { id: 'payment', label: 'Payment' },
        { id: 'confirmed', label: 'Confirmed' },
      ]
    : [
        { id: 'address', label: 'Delivery Address' },
        { id: 'payment', label: 'Payment' },
        { id: 'confirmed', label: 'Confirmed' },
      ];

  const currentStepIndex = confirmedOrder
    ? steps.length - 1
    : !isAddressComplete
    ? 0
    : needsRxStep && requiresPrescriptionSelection
    ? 1
    : needsRxStep
    ? 2
    : 1;

  if (confirmedOrder) {
    return (
      <EditorialPage className={styles.page}>
        <div className={styles.stepperWrap}>
          <Stepper steps={steps} currentIndex={steps.length - 1} />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={CALM_SPRING}
          className={styles.confirmedBand}
        >
          <div className={styles.confirmedInner}>
            <div className={styles.confirmedIcon}>
              <CheckCircle2 size={28} aria-hidden="true" />
            </div>

            <h1 className={styles.confirmedTitle}>Order Placed Successfully</h1>
            <p className={styles.confirmedSubtitle}>
              Thank you for ordering with VitaFlow Pharmacy. Your medicines are being verified and
              prepared for dispatch.
            </p>

            <div className={styles.receiptList}>
              <div className={styles.receiptRow}>
                <span className={styles.receiptLabel}>Order Number</span>
                <span className={styles.receiptMono}>{confirmedOrder.orderNumber}</span>
              </div>

              <div className={styles.receiptRow}>
                <span className={styles.receiptLabel}>Payment Status</span>
                <Badge tone="mint" mono icon={<CheckCircle2 size={12} aria-hidden="true" />}>
                  {confirmedOrder.paymentStatus}
                </Badge>
              </div>

              <div className={styles.receiptRow}>
                <span className={styles.receiptLabel}>Delivery To</span>
                <span className={styles.receiptValue}>
                  {confirmedOrder.deliveryName}
                  <br />
                  {confirmedOrder.deliveryStreet}, {confirmedOrder.deliveryCity},{' '}
                  {confirmedOrder.deliveryPincode}
                </span>
              </div>

              <div className={styles.receiptRow}>
                <span className={styles.receiptLabel}>Total Amount Paid</span>
                <span className={styles.receiptTotal}>
                  {formatInrPaise(confirmedOrder.totalPaise)}
                </span>
              </div>
            </div>

            <div className={styles.confirmedActions}>
              <Button variant="obsidian" size="lg" onClick={() => navigate('/orders/pharmacy')}>
                <ShoppingBag size={16} aria-hidden="true" />
                <span>View My Orders</span>
              </Button>
              <Button variant="secondary" size="lg" onClick={() => navigate('/store')}>
                Back to Store
              </Button>
            </div>
          </div>
        </motion.div>
      </EditorialPage>
    );
  }

  return (
    <EditorialPage className={styles.page}>
      <header className={styles.headerBand}>
        <button type="button" className={styles.backBtn} onClick={() => navigate('/cart')}>
          <ArrowLeft size={15} aria-hidden="true" />
          <span>Back to Cart</span>
        </button>

        <h1 className={styles.title}>Checkout &amp; Payment</h1>
        <p className={styles.subtitle}>
          Enter your shipping details and complete payment through secure Razorpay.
        </p>
      </header>

      <div className={styles.stepperWrap}>
        <Stepper steps={steps} currentIndex={currentStepIndex} />
      </div>

      {error && (
        <Banner tone="danger" title="Checkout issue" className={styles.errorBanner}>
          {error}
        </Banner>
      )}

      {loading ? (
        <div className={styles.loadingWrap}>
          <Spinner size={20} label="Loading checkout details..." />
        </div>
      ) : (
        <form onSubmit={(e) => handlePlaceOrder(e, false)} className={styles.layout}>
          <div className={styles.leftCol}>
            {/* Delivery address */}
            <section className={styles.sectionBlock}>
              <div className={styles.sectionHeader}>
                <span className={styles.sectionIcon}>
                  <MapPin size={16} aria-hidden="true" />
                </span>
                <div>
                  <h2 className={styles.sectionTitle}>Delivery Address</h2>
                  <p className={styles.sectionSub}>Where should we dispatch your order?</p>
                </div>
              </div>

              <div className={styles.addressGrid}>
                <Input
                  label="Full Name *"
                  type="text"
                  required
                  value={deliveryName}
                  onChange={(e) => setDeliveryName(e.target.value)}
                />
                <Input
                  label="Phone Number *"
                  type="tel"
                  required
                  value={deliveryPhone}
                  onChange={(e) => setDeliveryPhone(e.target.value)}
                  placeholder="+919876543210"
                />
                <Input
                  label="Street Address / House No / Landmark *"
                  type="text"
                  required
                  value={deliveryStreet}
                  onChange={(e) => setDeliveryStreet(e.target.value)}
                  placeholder="Flat 301, Lakeview Apts, 12th Main Road"
                  wrapperClassName={styles.fullSpan}
                />
                <Input
                  label="City *"
                  type="text"
                  required
                  value={deliveryCity}
                  onChange={(e) => setDeliveryCity(e.target.value)}
                  placeholder="Bengaluru"
                />
                <Input
                  label="State *"
                  type="text"
                  required
                  value={deliveryState}
                  onChange={(e) => setDeliveryState(e.target.value)}
                  placeholder="Karnataka"
                />
                <Input
                  label="Pincode / Postal Code *"
                  type="text"
                  required
                  value={deliveryPincode}
                  onChange={(e) => setDeliveryPincode(e.target.value)}
                  placeholder="560001"
                />
                <Input
                  label="Delivery Notes (Optional)"
                  type="text"
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder="Leave at security gate"
                />
              </div>
            </section>

            {/* Prescription selection */}
            {cart?.hasPrescriptionItems && (
              <section className={styles.sectionBlock}>
                <div className={styles.sectionHeader}>
                  <span className={`${styles.sectionIcon} ${styles.sectionIconWarn}`.trim()}>
                    <FileText size={16} aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className={styles.sectionTitle}>Attach Signed Doctor Prescription *</h2>
                    <p className={styles.sectionSub}>
                      Required by clinical regulations for one or more medicines in your cart.
                    </p>
                  </div>
                </div>

                {prescriptions.length === 0 ? (
                  <div className={styles.rxWaiver}>
                    <p className={styles.rxWaiverTitle}>
                      No doctor-signed clinical prescriptions found on your account.
                    </p>
                    <p className={styles.rxWaiverText}>
                      Sandbox Testing Waiver Active: You can complete test checkout directly, or book
                      a consultation with a specialist doctor.
                    </p>
                    <Button variant="obsidian" size="sm" onClick={() => navigate('/book')}>
                      Book a Doctor Consultation
                    </Button>
                  </div>
                ) : (
                  <div className={styles.rxList} role="radiogroup" aria-label="Signed prescriptions">
                    {prescriptions.map((rx) => {
                      const isSelected = selectedPrescriptionId === rx.id;
                      return (
                        <button
                          key={rx.id}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          onClick={() => setSelectedPrescriptionId(rx.id)}
                          className={`${styles.rxOption} ${isSelected ? styles.rxOptionSelected : ''}`.trim()}
                        >
                          <div className={styles.rxOptionLeft}>
                            <span
                              aria-hidden="true"
                              className={`${styles.radioOuter} ${isSelected ? styles.radioOuterSelected : ''}`.trim()}
                            >
                              {isSelected && <span className={styles.radioInner} />}
                            </span>
                            <div>
                              <div className={styles.rxOptionTitle}>
                                Signed Prescription #{rx.id.substring(0, 8).toUpperCase()}
                              </div>
                              <div className={styles.rxOptionMeta}>
                                Signed:{' '}
                                {rx.signedAt ? new Date(rx.signedAt).toLocaleDateString() : 'Active'}
                              </div>
                            </div>
                          </div>
                          <Badge tone="mint" mono>
                            VERIFIED
                          </Badge>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
          </div>

          {/* Sticky Matte Obsidian cost breakdown */}
          <aside className={styles.summaryCol} aria-label="Order summary and payment">
            <div className={styles.summaryInner}>
              <h3 className={styles.summaryTitle}>Order Items ({cart?.totalItemsCount})</h3>

              <div className={styles.orderItemList}>
                {cart?.items.map((item) => (
                  <div key={item.id} className={styles.orderItemRow}>
                    <div className={styles.orderItemLeft}>
                      <img
                        src={getMedicineImage(item)}
                        alt={item.medicineName}
                        onError={handleMedicineImageError}
                        className={styles.orderThumb}
                      />
                      <span className={styles.orderItemQty}>{item.quantity}×</span>
                      <span className={styles.orderItemName}>{item.medicineName}</span>
                    </div>
                    <span className={styles.orderItemPrice}>
                      {formatInrPaise(item.itemTotalPaise)}
                    </span>
                  </div>
                ))}
              </div>

              <div className={styles.breakdown}>
                <div className={styles.lineRow}>
                  <span>Subtotal</span>
                  <span className={styles.lineValue}>{formatInrPaise(cart?.subtotalPaise)}</span>
                </div>

                {cart && cart.discountPaise > 0 && (
                  <div className={styles.lineRow}>
                    <span>Savings</span>
                    <span className={styles.lineValuePositive}>
                      -{formatInrPaise(cart.discountPaise)}
                    </span>
                  </div>
                )}

                <div className={styles.lineRow}>
                  <span>Delivery Fee</span>
                  <span
                    className={
                      cart?.deliveryFeePaise === 0 ? styles.lineValuePositive : styles.lineValue
                    }
                  >
                    {cart?.deliveryFeePaise === 0 ? 'FREE' : formatInrPaise(cart?.deliveryFeePaise)}
                  </span>
                </div>

                <div className={styles.totalRow}>
                  <span className={styles.totalLabel}>Total Payable</span>
                  <span className={styles.totalValue}>{formatInrPaise(cart?.totalPaise)}</span>
                </div>
              </div>

              <div className={styles.actionStack}>
                <button
                  type="submit"
                  className={styles.payPrimaryBtn}
                  disabled={submitting || requiresPrescriptionSelection}
                >
                  <CreditCard size={16} aria-hidden="true" />
                  <span>
                    {submitting
                      ? 'Processing Payment...'
                      : `Pay with Razorpay (${formatInrPaise(cart?.totalPaise)})`}
                  </span>
                </button>

                <button
                  type="button"
                  className={styles.paySandboxBtn}
                  disabled={submitting}
                  onClick={() => handlePlaceOrder(undefined, true)}
                  title="Complete instant sandbox payment without external gateway"
                >
                  <Zap size={15} aria-hidden="true" />
                  <span>Instant Test / Sandbox Payment</span>
                </button>
              </div>

              <div className={styles.secureNote}>
                <ShieldCheck size={14} aria-hidden="true" />
                <span>Razorpay official payments &amp; signature verification</span>
              </div>
            </div>
          </aside>
        </form>
      )}
    </EditorialPage>
  );
};
