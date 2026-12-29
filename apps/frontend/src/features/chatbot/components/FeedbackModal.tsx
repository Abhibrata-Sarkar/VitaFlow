import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { ModalShell } from '../../../motion/primitives';
import { Button, Textarea } from '../../../ui';
import styles from './Chatbot.module.css';

interface FeedbackModalProps {
  isOpen: boolean;
  messageId: string | number;
  initialRating: 'thumbs_up' | 'thumbs_down';
  onClose: () => void;
  onSubmit: (
    messageId: string | number,
    rating: 'thumbs_up' | 'thumbs_down',
    comment: string,
  ) => void;
}

export const FeedbackModal: React.FC<FeedbackModalProps> = ({
  isOpen,
  messageId,
  initialRating,
  onClose,
  onSubmit,
}) => {
  const [comment, setComment] = useState('');

  useEffect(() => {
    if (isOpen) setComment('');
  }, [isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(messageId, initialRating, comment.trim());
    onClose();
  };

  return (
    <ModalShell
      open={isOpen}
      onClose={onClose}
      maxWidth={440}
      zIndex={110}
      ariaLabelledBy={`feedback-title-${messageId}`}
    >
      <div className={styles.feedbackModalBody}>
        <div className={styles.feedbackModalHead}>
          <h3 id={`feedback-title-${messageId}`} className={styles.feedbackModalTitle}>
            {initialRating === 'thumbs_up' ? 'What went well?' : 'How can we improve?'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className={styles.iconBtn}
            aria-label="Close feedback dialog"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <p className={styles.feedbackModalSub}>
          Your feedback helps our clinical team keep responses safe, verified, and helpful.
        </p>

        <form onSubmit={handleSubmit}>
          <Textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={
              initialRating === 'thumbs_up'
                ? 'Optional: What was most helpful about this response?'
                : 'Optional: What was inaccurate or missing?'
            }
            rows={3}
          />

          <div className={styles.feedbackModalActions}>
            <Button variant="secondary" size="sm" onClick={onClose}>
              Skip
            </Button>
            <Button type="submit" variant="obsidian" size="sm">
              Submit Feedback
            </Button>
          </div>
        </form>
      </div>
    </ModalShell>
  );
};
