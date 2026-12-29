import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  CreditCard,
  MapPin,
  Package,
  Receipt,
  ShoppingBag,
  Truck,
  XCircle,
} from 'lucide-react';
import { EditorialPage } from '../../motion/primitives';
import { CALM_SPRING } from '../../motion/springs';
import { Badge, Banner, Button, Card, EmptyState, Skeleton, type BadgeTone } from '../../ui';
import { downloadInvoicePdf, formatInrPaise } from '../../hooks/usePharmacyCheckout';
import { pharmacyCommerceApi } from '../../services/api';
import { getMedicineImage, handleMedicineImageError } from '../../utils/medicineMedia';
import type { CommerceOrder } from '../../types';
import styles from './PharmacyCustomerOrdersPage.module.css';

function getOrderStatusMeta(status: string): {
  tone: BadgeTone;
  label: string;
  icon: React.ReactNode;
} {
  switch (status) {
    case 'PLACED':
    case 'CONFIRMED':
      return {
        tone: 'accent',
        label: 'Order Confirmed',
        icon: <CheckCircle2 size={12} aria-hidden="true" />,
      };
    case 'PROCESSING':
      return {
        tone: 'moderate',
        label: 'Processing',
        icon: <Clock size={12} aria-hidden="true" />,
      };
    case 'SHIPPED':
      return {
        tone: 'accent',
        label: 'Shipped',
        icon: <Truck size={12} aria-hidden="true" />,
      };
    case 'DELIVERED':
      return {
        tone: 'low',
        label: 'Delivered',
        icon: <Package size={12} aria-hidden="true" />,
      };
    case 'CANCELLED':
      return {
        tone: 'high',
        label: 'Cancelled',
        icon: <XCircle size={12} aria-hidden="true" />,
      };
    default:
      return {
        tone: 'neutral',
        label: status,
        icon: <Package size={12} aria-hidden="true" />,
      };
  }
}

export const PharmacyCustomerOrdersPage: React.FC = () => {
  const navigate = useNavigate();
  const [orders, setOrders] = useState<CommerceOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [invoiceError, setInvoiceError] = useState<string | null>(null);
  const [downloadingOrderId, setDownloadingOrderId] = useState<string | null>(null);

  const handleDownloadInvoice = async (orderId: string, orderNumber: string) => {
    setInvoiceError(null);
    try {
      setDownloadingOrderId(orderId);
      await downloadInvoicePdf(orderId, orderNumber);
    } catch {
      setInvoiceError('Invoice download failed. Please try again.');
    } finally {
      setDownloadingOrderId(null);
    }
  };

  useEffect(() => {
    let active = true;
    pharmacyCommerceApi
      .getMyOrders()
      .then((data) => {
        if (active) setOrders(data);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to load pharmacy orders');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <EditorialPage className={styles.page}>
      <button type="button" className={styles.backBtn} onClick={() => navigate('/store')}>
        <ArrowLeft size={15} aria-hidden="true" />
        <span>Back to Pharmacy Store</span>
      </button>

      <header className={styles.headerRow}>
        <div>
          <h1 className={styles.title}>My Pharmacy Purchases</h1>
          <p className={styles.subtitle}>
            Track your medicine shipments, order details, and payment receipts.
          </p>
        </div>

        <Button variant="primary" size="md" onClick={() => navigate('/store')}>
          Order Medicines
        </Button>
      </header>

      {invoiceError && (
        <Banner tone="danger" className={styles.bannerSpacing}>
          {invoiceError}
        </Banner>
      )}

      {loading ? (
        <div className={styles.skeletonList} aria-busy="true">
          <Skeleton height={180} radius={16} />
          <Skeleton height={180} radius={16} />
        </div>
      ) : error ? (
        <Banner tone="danger" title="Unable to load orders">
          {error}
        </Banner>
      ) : orders.length === 0 ? (
        <EmptyState
          icon={<ShoppingBag size={28} aria-hidden="true" />}
          title="No pharmacy purchases yet"
          description="When you purchase medicines through VitaFlow Pharmacy, your orders and invoices will appear here."
          action={
            <Button variant="primary" size="lg" onClick={() => navigate('/store')}>
              Visit Pharmacy Store
            </Button>
          }
        />
      ) : (
        <div className={styles.orderList}>
          {orders.map((order, idx) => {
            const statusMeta = getOrderStatusMeta(order.orderStatus);
            const isPaymentSuccess = order.paymentStatus === 'SUCCESS';

            return (
              <motion.div
                key={order.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ ...CALM_SPRING, delay: Math.min(idx * 0.04, 0.24) }}
              >
                <Card padding="none" className={styles.orderCard}>
                  <div className={styles.orderHeader}>
                    <div className={styles.orderMetaGroup}>
                      <div>
                        <div className={styles.metaLabel}>Order Number</div>
                        <div className={styles.metaValueMono}>{order.orderNumber}</div>
                      </div>
                      <div className={styles.metaDivider}>
                        <div className={styles.metaLabel}>Placed On</div>
                        <div className={styles.metaValueMono}>
                          {new Date(order.createdAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </div>
                      </div>
                    </div>

                    <div className={styles.badgesRow}>
                      <Badge tone={statusMeta.tone} mono icon={statusMeta.icon}>
                        {statusMeta.label}
                      </Badge>
                      <Badge
                        tone={isPaymentSuccess ? 'low' : 'high'}
                        mono
                        icon={
                          isPaymentSuccess ? (
                            <CheckCircle2 size={12} aria-hidden="true" />
                          ) : (
                            <AlertCircle size={12} aria-hidden="true" />
                          )
                        }
                      >
                        Payment: {order.paymentStatus}
                      </Badge>
                    </div>
                  </div>

                  <div className={styles.orderBody}>
                    <div>
                      <h4 className={styles.itemsHeading}>
                        Purchased Items ({order.items?.length || 0})
                      </h4>
                      <div className={styles.itemsList}>
                        {order.items?.map((item) => (
                          <div key={item.id} className={styles.itemRow} style={{ alignItems: 'center' }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                              <img
                                src={getMedicineImage({ id: item.medicineId, name: item.medicineName })}
                                alt={item.medicineName}
                                onError={handleMedicineImageError}
                                loading="lazy"
                                style={{
                                  width: 34,
                                  height: 34,
                                  borderRadius: 8,
                                  objectFit: 'cover',
                                  backgroundColor: '#F2F5F9',
                                  flexShrink: 0,
                                }}
                              />
                              <span className={styles.itemQty}>{item.quantity}×</span>
                              <span>{item.medicineName}</span>
                            </span>
                            <span className={styles.itemPrice}>
                              {formatInrPaise(item.totalPaise)}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className={styles.totals}>
                        <div className={styles.totalLine}>
                          <span>Subtotal</span>
                          <span>{formatInrPaise(order.subtotalPaise)}</span>
                        </div>
                        {order.discountPaise > 0 && (
                          <div className={`${styles.totalLine} ${styles.savingsLine}`.trim()}>
                            <span>Savings</span>
                            <span>-{formatInrPaise(order.discountPaise)}</span>
                          </div>
                        )}
                        <div className={styles.totalLine}>
                          <span>Delivery Fee</span>
                          <span>
                            {order.deliveryFeePaise === 0
                              ? 'FREE'
                              : formatInrPaise(order.deliveryFeePaise)}
                          </span>
                        </div>
                        <div className={styles.grandTotal}>
                          <span>Total Paid</span>
                          <span className={styles.grandTotalValue}>
                            {formatInrPaise(order.totalPaise)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className={styles.detailsBox}>
                      <div>
                        <div className={styles.detailHeading}>
                          <MapPin size={14} className={styles.detailHeadingIcon} aria-hidden="true" />
                          <span>Delivery Destination</span>
                        </div>
                        <div className={styles.detailText}>
                          <strong>{order.deliveryName}</strong> ({order.deliveryPhone})
                          <br />
                          {order.deliveryStreet}
                          <br />
                          {order.deliveryCity}, {order.deliveryState} - {order.deliveryPincode}
                        </div>
                      </div>

                      <div>
                        <div className={styles.detailHeading}>
                          <CreditCard
                            size={14}
                            className={styles.detailHeadingIcon}
                            aria-hidden="true"
                          />
                          <span>Razorpay Payment Reference</span>
                        </div>
                        <div className={styles.detailText}>
                          <div>
                            Order Ref:{' '}
                            <code className={styles.refCode}>{order.razorpayOrderId || 'N/A'}</code>
                          </div>
                          {order.razorpayPaymentId && (
                            <div>
                              Payment ID:{' '}
                              <code className={styles.refCode}>{order.razorpayPaymentId}</code>
                            </div>
                          )}
                        </div>
                      </div>

                      <Button
                        variant="primary"
                        size="sm"
                        fullWidth
                        loading={downloadingOrderId === order.id}
                        onClick={() => handleDownloadInvoice(order.id, order.orderNumber)}
                      >
                        {downloadingOrderId !== order.id && (
                          <Receipt size={14} aria-hidden="true" />
                        )}
                        <span>Download Tax Invoice (PDF)</span>
                      </Button>
                    </div>
                  </div>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}
    </EditorialPage>
  );
};
