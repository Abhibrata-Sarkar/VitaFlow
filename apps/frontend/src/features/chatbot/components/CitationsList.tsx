import React, { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import type { Citation } from '../types/chatbot';
import { ExpandPanel } from '../../../motion/primitives';
import styles from './Chatbot.module.css';

interface CitationsListProps {
  citations?: Citation[];
}

export const CitationsList: React.FC<CitationsListProps> = ({ citations }) => {
  const [isOpen, setIsOpen] = useState(false);

  if (!citations || citations.length === 0) return null;

  return (
    <div className={styles.citations}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={styles.citationsToggle}
        aria-expanded={isOpen}
      >
        <ChevronRight
          size={13}
          className={`${styles.citationChevron} ${isOpen ? styles.citationChevronOpen : ''}`.trim()}
          aria-hidden="true"
        />
        <span>
          {citations.length} Verified {citations.length === 1 ? 'source' : 'sources'}
        </span>
      </button>

      <ExpandPanel open={isOpen}>
        <div className={styles.citationsList}>
          {citations.map((c, idx) => (
            <div key={idx} className={styles.citationCard}>
              <div className={styles.citationHead}>
                <span>{c.title}</span>
                {c.last_updated && (
                  <span className={styles.citationDate}>Updated: {c.last_updated}</span>
                )}
              </div>
              <div className={styles.citationSection}>Section: {c.section}</div>
              {c.snippet && (
                <p className={styles.citationSnippet}>&ldquo;{c.snippet}&rdquo;</p>
              )}
              {c.source_url && /^(https?:\/\/|\/)/i.test(c.source_url) && (
                <a
                  href={c.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.citationLink}
                >
                  View source
                </a>
              )}
            </div>
          ))}
        </div>
      </ExpandPanel>
    </div>
  );
};
