import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, Star, X } from 'lucide-react';
import { reviewsApi } from '../services/api';
import type { DoctorReview } from '../types';
import { ModalShell } from '../motion/primitives';
import { CALM_SPRING } from '../motion/springs';
import { Banner, Button, Checkbox, Spinner, Textarea } from '../ui';
import { DoctorPortrait } from './DoctorPortrait';
import styles from './DoctorReviewModal.module.css';

interface DoctorReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  appointmentId: string;
  doctorId?: string;
  doctorName?: string;
  doctorSpecialty?: string;
  doctorAvatarUrl?: string;
  onSuccess?: () => void;
}

const REVIEW_TAGS = [
  'Thorough & Attentive',
  'Clear Explanations',
  'Empathetic & Kind',
  'Punctual',
  'Great Follow-up',
  'Accurate Treatment',
];

const RATING_LABELS: Record<number, string> = {
  1: 'Needs improvement',
  2: 'Fair',
  3: 'Good experience',
  4: 'Very good consultation',
  5: 'Exceptional care',
};

export const DoctorReviewModal: React.FC<DoctorReviewModalProps> = ({
  isOpen,
  onClose,
  appointmentId,
  doctorId,
  doctorName = 'Attending Doctor',
  doctorSpecialty,
  doctorAvatarUrl,
  onSuccess,
}) => {
  const [existingReview, setExistingReview] = useState<DoctorReview | null>(null);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [comment, setComment] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !appointmentId) return;
    setLoadingInitial(true);
    setError(null);
    setSubmitted(false);
    reviewsApi
      .getForAppointment(appointmentId)
      .then((rev) => {
        setExistingReview(rev);
        if (rev) {
          setRating(rev.rating);
          setComment(rev.comment || '');
          setIsAnonymous(rev.isAnonymous || false);
          if (rev.tags) setSelectedTags(rev.tags.split(',').map((t) => t.trim()));
        } else {
          setRating(5);
          setComment('');
          setSelectedTags([]);
          setIsAnonymous(false);
        }
      })
      .catch(() => {
        setExistingReview(null);
      })
      .finally(() => setLoadingInitial(false));
  }, [isOpen, appointmentId]);

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rating < 1 || rating > 5) return;
    setSubmitting(true);
    setError(null);
    try {
      await reviewsApi.submit(appointmentId, {
        rating,
        comment: comment.trim() || undefined,
        tags: selectedTags.length ? selectedTags.join(', ') : undefined,
        isAnonymous,
      });
      setSubmitted(true);
      onSuccess?.();
      setTimeout(() => {
        onClose();
      }, 1500);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Could not submit review. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const activeRating = hoverRating ?? rating;

  return (
    <ModalShell
      open={isOpen}
      onClose={() => {
        if (!submitting) onClose();
      }}
      maxWidth={520}
      ariaLabel={`Review ${doctorName}`}
    >
      <div className={styles.body}>
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          aria-label="Close review dialog"
          className={styles.closeBtn}
        >
          <X size={18} aria-hidden="true" />
        </button>

        {loadingInitial ? (
          <div className={styles.centerLoad}>
            <Spinner label="Loading consultation review…" />
          </div>
        ) : submitted ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={CALM_SPRING}
            className={styles.submittedWrap}
          >
            <span className={styles.submittedIcon}>
              <CheckCircle2 size={28} aria-hidden="true" />
            </span>
            <h3 className={styles.submittedTitle}>Thank You for Your Feedback!</h3>
            <p className={styles.submittedSub}>
              Your rating helps patients find quality care and supports our clinical team.
            </p>
          </motion.div>
        ) : (
          <div>
            <div className={styles.doctorHead}>
              <DoctorPortrait id={doctorId} avatarUrl={doctorAvatarUrl} name={doctorName} size={50} />
              <div>
                <h3 className={styles.doctorName}>{doctorName}</h3>
                <div className={styles.doctorSub}>
                  {doctorSpecialty ? `${doctorSpecialty} · ` : ''}Consultation Feedback
                </div>
              </div>
            </div>

            {existingReview && (
              <Banner tone="info" className={styles.bannerGap}>
                You have already reviewed this consultation. Submitting again will update your
                feedback.
              </Banner>
            )}

            {error && (
              <Banner tone="danger" className={styles.bannerGap}>
                {error}
              </Banner>
            )}

            <form onSubmit={handleSubmit}>
              <div className={styles.ratingBlock}>
                <div className={styles.ratingPrompt}>How was your consultation experience?</div>
                <div className={styles.starsRow}>
                  {[1, 2, 3, 4, 5].map((star) => {
                    const filled = activeRating >= star;
                    return (
                      <button
                        key={star}
                        type="button"
                        aria-label={`${star} star${star === 1 ? '' : 's'}`}
                        onClick={() => setRating(star)}
                        onMouseEnter={() => setHoverRating(star)}
                        onMouseLeave={() => setHoverRating(null)}
                        className={`${styles.starBtn} ${filled ? styles.starBtnActive : ''}`.trim()}
                      >
                        <Star
                          size={28}
                          fill={filled ? 'currentColor' : 'transparent'}
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                </div>
                <div className={styles.ratingLabel}>{RATING_LABELS[activeRating] || ''}</div>
              </div>

              <div className={styles.sectionBlock}>
                <div className={styles.sectionLabel}>What went well?</div>
                <div className={styles.tagsWrap}>
                  {REVIEW_TAGS.map((tag) => {
                    const selected = selectedTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleTag(tag)}
                        className={`${styles.tagPill} ${selected ? styles.tagPillSelected : ''}`.trim()}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className={styles.sectionBlock}>
                <Textarea
                  label="Additional Comments (Optional)"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share details about your appointment, clarity of doctor advice, or overall satisfaction..."
                  rows={3}
                />
              </div>

              <div className={styles.anonWrap}>
                <Checkbox
                  checked={isAnonymous}
                  onChange={setIsAnonymous}
                  label="Post review anonymously (hides your name on public reviews)"
                />
              </div>

              <div className={styles.actions}>
                <Button variant="secondary" onClick={onClose} disabled={submitting}>
                  Cancel
                </Button>
                <Button type="submit" variant="obsidian" loading={submitting}>
                  {submitting
                    ? 'Submitting…'
                    : existingReview
                      ? 'Update Review'
                      : 'Submit Review'}
                </Button>
              </div>
            </form>
          </div>
        )}
      </div>
    </ModalShell>
  );
};
