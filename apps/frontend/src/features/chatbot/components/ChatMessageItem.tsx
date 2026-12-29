import React, { useState } from 'react';
import { Activity, AlertTriangle, ThumbsDown, ThumbsUp } from 'lucide-react';
import type { ChatMessage } from '../types/chatbot';
import { AiStatusPill } from '../../../motion/primitives';
import { Badge } from '../../../ui';
import { CitationsList } from './CitationsList';
import { FeedbackModal } from './FeedbackModal';
import styles from './Chatbot.module.css';

interface ChatMessageItemProps {
  message: ChatMessage;
  onFeedback: (
    messageId: string | number,
    rating: 'thumbs_up' | 'thumbs_down',
    comment?: string,
  ) => void;
  isStreaming?: boolean;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatInlineMarkdown(raw: string): string {
  const escaped = escapeHtml(raw);
  let formatted = escaped.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  formatted = formatted.replace(/`([^`]+)`/g, `<code class="${styles.msgCode}">$1</code>`);
  formatted = formatted.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_match, label: string, url: string) => {
    const trimmedUrl = url.trim();
    const isSafeUrl = /^(https?:\/\/|\/)/i.test(trimmedUrl);
    if (!isSafeUrl) return label;
    return `<a href="${trimmedUrl}" class="${styles.msgLink}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  });
  return formatted;
}

export const ChatMessageItem: React.FC<ChatMessageItemProps> = ({
  message,
  onFeedback,
  isStreaming = false,
}) => {
  const isUser = message.role === 'user';
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedRating, setSelectedRating] = useState<'thumbs_up' | 'thumbs_down'>('thumbs_up');

  const handleFeedbackClick = (rating: 'thumbs_up' | 'thumbs_down') => {
    setSelectedRating(rating);
    setModalOpen(true);
  };

  const isVerified = message.info_badge === 'verified';

  const renderFormattedContent = (content: string) => {
    const lines = content.split('\n');
    return lines.map((line, idx) => {
      const trimmed = line.trim();

      if (trimmed.startsWith('• ') || trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
        const body = trimmed.replace(/^[•\-*]\s*/, '');
        if (body.includes(' | ')) {
          const parts = body.split(/\s*\|\s*/).filter(Boolean);
          const title = parts[0] || body;
          const details = parts
            .slice(1)
            .filter((part) => !/:\s*N\/A$/i.test(part.trim()));

          return (
            <div key={idx} className={styles.msgRecord}>
              <div
                className={styles.msgRecordTitle}
                dangerouslySetInnerHTML={{ __html: formatInlineMarkdown(title) }}
              />
              {details.length > 0 && (
                <div className={styles.msgRecordMeta}>
                  {details.map((item, dIdx) => (
                    <span
                      key={dIdx}
                      className={styles.msgRecordChip}
                      dangerouslySetInnerHTML={{ __html: formatInlineMarkdown(item) }}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        }

        return (
          <div key={idx} className={styles.msgListItem}>
            <span className={styles.msgBullet} aria-hidden="true" />
            <span dangerouslySetInnerHTML={{ __html: formatInlineMarkdown(body) }} />
          </div>
        );
      }

      const numberedMatch = trimmed.match(/^(\d+\.)\s+(.+)$/);
      if (numberedMatch) {
        return (
          <div key={idx} className={styles.msgListItem}>
            <span className={styles.msgNum}>{numberedMatch[1]}</span>
            <span dangerouslySetInnerHTML={{ __html: formatInlineMarkdown(numberedMatch[2]) }} />
          </div>
        );
      }

      if (trimmed.startsWith('### ') || trimmed.startsWith('## ')) {
        const headingText = trimmed.replace(/^#{2,3}\s*/, '');
        return (
          <h4
            key={idx}
            className={styles.msgHeading}
            dangerouslySetInnerHTML={{ __html: formatInlineMarkdown(headingText) }}
          />
        );
      }

      if (trimmed === '---') {
        return <hr key={idx} className={styles.msgHr} />;
      }

      if (!trimmed) {
        return <div key={idx} className={styles.msgSpacer} />;
      }

      return (
        <p
          key={idx}
          className={styles.msgParagraph}
          dangerouslySetInnerHTML={{ __html: formatInlineMarkdown(line) }}
        />
      );
    });
  };

  return (
    <div className={`${styles.msgRow} ${isUser ? styles.msgRowUser : styles.msgRowBot}`.trim()}>
      <div className={`${styles.msgGroup} ${isUser ? styles.msgGroupUser : ''}`.trim()}>
        <span
          className={`${styles.msgAvatar} ${
            isUser ? styles.msgAvatarUser : styles.msgAvatarBot
          }`.trim()}
          aria-hidden="true"
        >
          {isUser ? 'You' : <Activity size={14} />}
        </span>

        <div className={`${styles.msgCol} ${isUser ? styles.msgColUser : ''}`.trim()}>
          {!isUser && (
            <div className={styles.msgMeta}>
              <span className={styles.msgSender}>VitaFlow Assistant</span>
              <Badge tone={isVerified ? 'low' : 'neutral'}>
                {isVerified ? 'Verified source' : 'General guidance'}
              </Badge>
              {message.is_emergency && <Badge tone="high">Urgent alert</Badge>}
            </div>
          )}

          <div
            className={`${styles.msgBubble} ${
              isUser ? styles.msgBubbleUser : styles.msgBubbleBot
            }`.trim()}
          >
            {!isUser && message.is_emergency && (
              <div className={styles.msgEmergencyBox}>
                <div className={styles.msgEmergencyTitle}>
                  <AlertTriangle size={14} aria-hidden="true" />
                  <span>Immediate medical attention recommended</span>
                </div>
                <p className={styles.msgEmergencyText}>
                  If this is life-threatening, call <strong>112</strong> (India) or{' '}
                  <strong>911</strong>, or go to the nearest emergency department.
                </p>
              </div>
            )}

            <div>
              {message.content ? (
                renderFormattedContent(message.content)
              ) : isStreaming ? (
                <AiStatusPill label="Preparing response…" active />
              ) : null}

              {isStreaming && message.content && (
                <span className={styles.streamCursor} aria-hidden="true" />
              )}
            </div>

            {!isUser && <CitationsList citations={message.citations} />}
          </div>

          <div className={styles.msgFooter}>
            <span className={styles.msgTime}>{message.timestamp}</span>
            {!isUser && !isStreaming && (
              <div className={styles.feedbackRow}>
                <button
                  type="button"
                  onClick={() => handleFeedbackClick('thumbs_up')}
                  disabled={Boolean(message.feedbackGiven)}
                  className={`${styles.feedbackBtn} ${
                    message.feedbackGiven === 'thumbs_up' ? styles.feedbackActiveUp : ''
                  }`.trim()}
                  aria-label="Helpful response"
                  title="Helpful response"
                >
                  <ThumbsUp size={13} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => handleFeedbackClick('thumbs_down')}
                  disabled={Boolean(message.feedbackGiven)}
                  className={`${styles.feedbackBtn} ${
                    message.feedbackGiven === 'thumbs_down' ? styles.feedbackActiveDown : ''
                  }`.trim()}
                  aria-label="Inaccurate or unhelpful response"
                  title="Inaccurate or unhelpful response"
                >
                  <ThumbsDown size={13} aria-hidden="true" />
                </button>
                {message.feedbackGiven && (
                  <span className={styles.feedbackSaved}>Feedback saved</span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <FeedbackModal
        isOpen={modalOpen}
        messageId={message.id}
        initialRating={selectedRating}
        onClose={() => setModalOpen(false)}
        onSubmit={(mid, rating, comment) => onFeedback(mid, rating, comment)}
      />
    </div>
  );
};
