import React, { useEffect, useRef } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Tag,
  Ticket,
  X,
} from 'lucide-react';
import { TEST_COUPONS, type DiscountCoupon } from '../hooks/useTriageBookingFlow';
import { ModalShell } from '../motion/primitives';
import { Badge, Banner, Button } from '../ui';
import styles from './CouponFeedbackModal.module.css';

export interface CouponSuccessData {
  coupon: DiscountCoupon;
  discountPaise: number;
  payablePaise: number;
}

export interface CouponErrorData {
  attemptedCode: string;
  message: string;
}

interface CouponFeedbackModalProps {
  successData: CouponSuccessData | null;
  errorData: CouponErrorData | null;
  onClose: () => void;
  onSelectCoupon: (code: string) => void;
}

const MicroConfetti: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    const width = (canvas.width = canvas.parentElement?.clientWidth || 460);
    const height = (canvas.height = canvas.parentElement?.clientHeight || 420);

    const colors = ['#14171E', '#547C91', '#10B981', '#94A3B8', '#DCE6F2'];
    const particles = Array.from({ length: 36 }).map(() => ({
      x: width * 0.5 + (Math.random() - 0.5) * 60,
      y: height * 0.25,
      vx: (Math.random() - 0.5) * 8,
      vy: Math.random() * -6 - 2,
      size: Math.random() * 5 + 4,
      color: colors[Math.floor(Math.random() * colors.length)],
      rotation: Math.random() * 360,
      vRot: (Math.random() - 0.5) * 10,
      opacity: 0.9,
    }));

    const start = Date.now();
    const loop = () => {
      const elapsed = Date.now() - start;
      if (elapsed > 2200) {
        ctx.clearRect(0, 0, width, height);
        return;
      }
      ctx.clearRect(0, 0, width, height);
      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.2;
        p.vx *= 0.985;
        p.rotation += p.vRot;
        if (elapsed > 1100) {
          p.opacity = Math.max(0, 0.9 * (1 - (elapsed - 1100) / 1100));
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rotation * Math.PI) / 180);
        ctx.globalAlpha = p.opacity;
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.55);
        ctx.restore();
      });
      animId = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(animId);
  }, []);

  return <canvas ref={canvasRef} className={styles.confettiCanvas} aria-hidden="true" />;
};

export const CouponFeedbackModal: React.FC<CouponFeedbackModalProps> = ({
  successData,
  errorData,
  onClose,
  onSelectCoupon,
}) => {
  const isOpen = Boolean(successData || errorData);

  return (
    <ModalShell
      open={isOpen}
      onClose={onClose}
      maxWidth={470}
      ariaLabel={successData ? 'Discount applied' : 'Invalid coupon code'}
      className={styles.shell}
    >
      {successData && (
        <>
          <MicroConfetti />
          <div className={styles.header}>
            <div className={styles.headerLead}>
              <span className={styles.headerIcon}>
                <CheckCircle2 size={22} aria-hidden="true" />
              </span>
              <div>
                <div className={styles.kicker}>Coupon Verified</div>
                <h3 className={styles.title}>Discount Applied</h3>
              </div>
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className={styles.closeBtn}>
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          <div className={styles.body}>
            <div className={styles.voucher}>
              <div className={styles.voucherTop}>
                <span className={styles.voucherCodeWrap}>
                  <Ticket size={17} aria-hidden="true" />
                  <span className={styles.voucherCode}>{successData.coupon.code}</span>
                </span>
                <span className={styles.voucherBadge}>{successData.coupon.badge}</span>
              </div>
              <div className={styles.voucherDesc}>{successData.coupon.description}</div>

              <div className={styles.priceBox}>
                <div className={styles.priceRow}>
                  <span>Standard Consultation Fee</span>
                  <span className={styles.strike}>₹500.00</span>
                </div>
                <div className={`${styles.priceRow} ${styles.savingsRow}`}>
                  <span className={styles.savingsLabel}>
                    <Tag size={13} aria-hidden="true" />
                    Instant Savings
                  </span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>
                    -₹{(successData.discountPaise / 100).toFixed(2)}
                  </span>
                </div>
                <div className={`${styles.priceRow} ${styles.totalRow}`}>
                  <span>New Amount Payable</span>
                  <span className={styles.totalAmount}>
                    {successData.payablePaise === 0
                      ? 'FREE (₹0.00)'
                      : `₹${(successData.payablePaise / 100).toFixed(2)}`}
                  </span>
                </div>
              </div>
            </div>

            <Button variant="obsidian" size="lg" fullWidth onClick={onClose}>
              <span>Continue with Discount</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Button>
          </div>
        </>
      )}

      {errorData && !successData && (
        <>
          <div className={`${styles.header} ${styles.headerError}`}>
            <div className={styles.headerLead}>
              <span className={styles.headerIcon}>
                <AlertTriangle size={22} aria-hidden="true" />
              </span>
              <div>
                <div className={styles.kicker}>Coupon Not Recognized</div>
                <h3 className={styles.title}>Invalid Coupon Code</h3>
              </div>
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className={styles.closeBtn}>
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          <div className={styles.body}>
            <Banner tone="danger" className={styles.errorBanner}>
              {errorData.attemptedCode ? (
                <>
                  The coupon code <span className={styles.codeInline}>&apos;{errorData.attemptedCode}&apos;</span>{' '}
                  is invalid, expired, or has a typo.
                </>
              ) : (
                errorData.message
              )}
            </Banner>

            <div className={styles.shelfLabel}>Try one of these active test coupons</div>
            <div className={styles.shelfList}>
              {TEST_COUPONS.map((coupon) => (
                <button
                  key={coupon.code}
                  type="button"
                  onClick={() => onSelectCoupon(coupon.code)}
                  className={styles.couponOption}
                >
                  <span className={styles.couponOptionLeft}>
                    <Tag size={13} aria-hidden="true" />
                    <span className={styles.couponOptionCode}>{coupon.code}</span>
                    <span className={styles.couponOptionDesc}>{coupon.description}</span>
                  </span>
                  <Badge tone="accent" mono>
                    {coupon.badge}
                  </Badge>
                </button>
              ))}
            </div>

            <Button variant="secondary" fullWidth onClick={onClose}>
              Close &amp; Re-type
            </Button>
          </div>
        </>
      )}
    </ModalShell>
  );
};
