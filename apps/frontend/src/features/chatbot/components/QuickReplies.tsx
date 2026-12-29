import React from 'react';
import { motion } from 'motion/react';
import { CALM_SPRING } from '../../../motion/springs';
import styles from './Chatbot.module.css';

interface QuickRepliesProps {
  suggestions?: string[];
  onSelect: (text: string) => void;
  disabled?: boolean;
}

function isPriorityAction(text: string): boolean {
  return /\b(book|emergency|911|urgent|appointment)\b/i.test(text);
}

export const QuickReplies: React.FC<QuickRepliesProps> = ({
  suggestions,
  onSelect,
  disabled,
}) => {
  if (!suggestions || suggestions.length === 0) return null;

  return (
    <div className={styles.quickReplies} aria-label="Suggested follow-up questions">
      {suggestions.map((text, idx) => {
        const priority = isPriorityAction(text);
        return (
          <motion.button
            key={idx}
            type="button"
            whileTap={disabled ? undefined : { scale: 0.97 }}
            transition={CALM_SPRING}
            onClick={() => onSelect(text)}
            disabled={disabled}
            className={`${styles.quickPill} ${priority ? styles.quickPillPriority : ''}`.trim()}
          >
            {text}
          </motion.button>
        );
      })}
    </div>
  );
};
