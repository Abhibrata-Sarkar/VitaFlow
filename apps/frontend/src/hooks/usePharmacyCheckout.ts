import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  authApi,
  pharmacyCommerceApi,
  prescriptionsApi,
  profileApi,
} from '../services/api';
import { downloadPdfBlob } from '../utils/pharmacyCartUtils';
import type { Cart, CommerceOrder, Prescription } from '../types';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, handler: (resp: { error?: { description?: string } }) => void) => void;
    };
  }
}

export function formatInrPaise(paise?: number): string {
  if (!paise) return '₹0.00';
  return `₹${(paise / 100).toFixed(2)}`;
}

export async function downloadInvoicePdf(orderId: string, orderNumber: string): Promise<void> {
  await downloadPdfBlob(
    pharmacyCommerceApi.invoicePdfUrl(orderId),
    `PulseCare_Pharmacy_Invoice_${orderNumber || orderId}.pdf`,
  );
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export interface UsePharmacyCheckoutResult {
  currentUser: ReturnType<typeof authApi.getSavedAuth>['user'];
  cart: Cart | null;
  prescriptions: Prescription[];
  loading: boolean;
  submitting: boolean;
  error: string | null;
  setError: (msg: string | null) => void;
  deliveryName: string;
  setDeliveryName: (v: string) => void;
  deliveryPhone: string;
  setDeliveryPhone: (v: string) => void;
  deliveryStreet: string;
  setDeliveryStreet: (v: string) => void;
  deliveryCity: string;
  setDeliveryCity: (v: string) => void;
  deliveryState: string;
  setDeliveryState: (v: string) => void;
  deliveryPincode: string;
  setDeliveryPincode: (v: string) => void;
  selectedPrescriptionId: string;
  setSelectedPrescriptionId: (v: string) => void;
  orderNotes: string;
  setOrderNotes: (v: string) => void;
  confirmedOrder: CommerceOrder | null;
  isAddressComplete: boolean;
  requiresPrescriptionSelection: boolean;
  handlePlaceOrder: (e?: FormEvent, forceSandbox?: boolean) => Promise<void>;
}

export function usePharmacyCheckout(): UsePharmacyCheckoutResult {
  const navigate = useNavigate();
  const [currentUser] = useState(() => authApi.getSavedAuth().user);

  const [cart, setCart] = useState<Cart | null>(null);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Delivery address fields
  const [deliveryName, setDeliveryName] = useState(currentUser?.fullName || '');
  const [deliveryPhone, setDeliveryPhone] = useState(currentUser?.phone || '');
  const [deliveryStreet, setDeliveryStreet] = useState('');
  const [deliveryCity, setDeliveryCity] = useState('');
  const [deliveryState, setDeliveryState] = useState('');
  const [deliveryPincode, setDeliveryPincode] = useState('');
  const [selectedPrescriptionId, setSelectedPrescriptionId] = useState('');
  const [orderNotes, setOrderNotes] = useState('');

  // Confirmation state
  const [confirmedOrder, setConfirmedOrder] = useState<CommerceOrder | null>(null);

  useEffect(() => {
    if (!currentUser) {
      navigate('/login?next=/checkout');
      return;
    }

    let cancelled = false;
    const initData = async () => {
      setLoading(true);
      setError(null);
      try {
        const [cartData, profileData, rxList] = await Promise.all([
          pharmacyCommerceApi.getCart(),
          profileApi.get().catch(() => null),
          prescriptionsApi.mine().catch(() => [] as Prescription[]),
        ]);

        if (cancelled) return;

        if (!cartData || cartData.items.length === 0) {
          navigate('/cart');
          return;
        }

        setCart(cartData);

        if (profileData) {
          if (profileData.fullName) setDeliveryName((prev) => prev || profileData.fullName || '');
          if (profileData.phone) setDeliveryPhone((prev) => prev || profileData.phone || '');
          if (profileData.addressStreet) setDeliveryStreet((prev) => prev || profileData.addressStreet || '');
          if (profileData.addressCity) setDeliveryCity((prev) => prev || profileData.addressCity || '');
          if (profileData.addressState) setDeliveryState((prev) => prev || profileData.addressState || '');
          if (profileData.addressPincode) setDeliveryPincode((prev) => prev || profileData.addressPincode || '');
        }

        const signedRxs = (rxList || []).filter((r) => r.status === 'SIGNED');
        setPrescriptions(signedRxs);
        if (signedRxs.length > 0) {
          setSelectedPrescriptionId((prev) => prev || signedRxs[0].id);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          const message = err instanceof Error ? err.message : 'Failed to load checkout details';
          setError(message);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    initData();
    return () => {
      cancelled = true;
    };
  }, [currentUser, navigate]);

  const isAddressComplete = Boolean(
    deliveryName.trim() &&
      deliveryPhone.trim() &&
      deliveryStreet.trim() &&
      deliveryCity.trim() &&
      deliveryState.trim() &&
      deliveryPincode.trim(),
  );

  const requiresPrescriptionSelection = Boolean(
    cart?.hasPrescriptionItems && prescriptions.length > 0 && !selectedPrescriptionId,
  );

  const handlePlaceOrder = useCallback(
    async (e?: FormEvent, forceSandbox: boolean = false) => {
      e?.preventDefault();
      if (!cart || cart.items.length === 0) return;

      if (!isAddressComplete) {
        setError('Please fill in all required delivery address fields.');
        return;
      }

      if (!forceSandbox && requiresPrescriptionSelection) {
        setError(
          'Your cart contains prescription items. Please select a valid doctor-signed prescription.',
        );
        return;
      }

      setSubmitting(true);
      setError(null);

      try {
        // Supports both normal signed Prescription checkout and Force Buy (dev/sandbox waiver)
        const hasPrescription = Boolean(cart.hasPrescriptionItems && selectedPrescriptionId);
        const isForceBuy = forceSandbox || Boolean(cart.hasPrescriptionItems && !hasPrescription);

        const checkoutResp = await pharmacyCommerceApi.createCheckoutOrder({
          deliveryName: deliveryName.trim(),
          deliveryPhone: deliveryPhone.trim(),
          deliveryStreet: deliveryStreet.trim(),
          deliveryCity: deliveryCity.trim(),
          deliveryState: deliveryState.trim(),
          deliveryPincode: deliveryPincode.trim(),
          prescriptionId: hasPrescription ? selectedPrescriptionId : undefined,
          notes: (orderNotes.trim() ? `${orderNotes.trim()} ` : '') + (isForceBuy ? '[FORCE_BUY]' : ''),
          forceBuy: isForceBuy,
        });

        if (forceSandbox) {
          const fallbackPaymentId = `pay_sim_${Math.random().toString(36).substring(2, 10)}`;
          const verifiedOrder = await pharmacyCommerceApi.verifyPayment({
            razorpayOrderId: checkoutResp.razorpayOrderId,
            razorpayPaymentId: fallbackPaymentId,
            razorpaySignature: 'sandbox_signature',
          });
          setConfirmedOrder(verifiedOrder);
          setSubmitting(false);
          return;
        }

        const scriptLoaded = await loadRazorpayScript();
        if (!scriptLoaded || !window.Razorpay) {
          throw new Error(
            'Razorpay SDK script could not be loaded. Please check your internet connection or use Instant Test Payment.',
          );
        }

        const options: Record<string, unknown> = {
          key: checkoutResp.keyId || 'rzp_test_placeholder',
          amount: checkoutResp.amountPaise,
          currency: checkoutResp.currency || 'INR',
          name: 'PulseCare Online Pharmacy',
          description: `Order ${checkoutResp.orderNumber}`,
          prefill: {
            name: deliveryName,
            email: currentUser?.email || 'patient@pulsecare.com',
            contact: deliveryPhone,
          },
          theme: {
            color: '#0F5C52',
          },
          modal: {
            ondismiss: () => {
              setSubmitting(false);
            },
          },
          handler: async (resp: {
            razorpay_payment_id?: string;
            razorpay_signature?: string;
          }) => {
            try {
              const verifiedOrder = await pharmacyCommerceApi.verifyPayment({
                razorpayOrderId: checkoutResp.razorpayOrderId,
                razorpayPaymentId:
                  resp.razorpay_payment_id || `pay_${Math.random().toString(36).substring(2, 10)}`,
                razorpaySignature: resp.razorpay_signature || 'sandbox_signature',
              });
              setConfirmedOrder(verifiedOrder);
            } catch (verifyErr: unknown) {
              const message =
                verifyErr instanceof Error
                  ? verifyErr.message
                  : 'Payment verification failed. Please contact support.';
              setError(message);
            } finally {
              setSubmitting(false);
            }
          },
        };

        // Only pass order_id when created on Razorpay cloud servers (not simulated offline IDs)
        // so the Razorpay Checkout modal opens cleanly in test mode without 400 validation errors.
        if (checkoutResp.razorpayOrderId && !checkoutResp.razorpayOrderId.startsWith('order_sim_')) {
          options.order_id = checkoutResp.razorpayOrderId;
        }

        const rzp = new window.Razorpay(options);
        rzp.on('payment.failed', (resp) => {
          setError(`Payment failed: ${resp.error?.description || 'Transaction cancelled'}`);
          setSubmitting(false);
        });
        rzp.open();
      } catch (err: unknown) {
        console.warn('Razorpay checkout error:', err);
        const message = err instanceof Error ? err.message : 'Failed to complete checkout';
        setError(message);
        setSubmitting(false);
      }
    },
    [
      cart,
      currentUser?.email,
      deliveryCity,
      deliveryName,
      deliveryPhone,
      deliveryPincode,
      deliveryState,
      deliveryStreet,
      isAddressComplete,
      orderNotes,
      requiresPrescriptionSelection,
      selectedPrescriptionId,
    ],
  );

  return {
    currentUser,
    cart,
    prescriptions,
    loading,
    submitting,
    error,
    setError,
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
  };
}
