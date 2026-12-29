import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  ArrowRight,
  Maximize2,
  Minimize2,
  Trash2,
  X,
} from 'lucide-react';
import type { ChatMessage } from '../types/chatbot';
import { AiStatusPill } from '../../../motion/primitives';
import { CALM_SPRING } from '../../../motion/springs';
import { Banner, Button } from '../../../ui';
import { ChatMessageItem } from './ChatMessageItem';
import { QuickReplies } from './QuickReplies';
import styles from './Chatbot.module.css';

interface ChatWindowProps {
  messages: ChatMessage[];
  isLoading: boolean;
  isStreaming: boolean;
  error?: string | null;
  suggestedActions: string[];
  userName?: string | null;
  isAuthenticated?: boolean;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  onSendMessage: (text: string) => void;
  onFeedback: (
    messageId: string | number,
    rating: 'thumbs_up' | 'thumbs_down',
    comment?: string,
  ) => void;
  onClearHistory: () => void;
  onDismissError?: () => void;
  onClose: () => void;
}

export const ChatWindow: React.FC<ChatWindowProps> = ({
  messages,
  isLoading,
  isStreaming,
  error,
  suggestedActions,
  userName,
  isAuthenticated,
  isExpanded = false,
  onToggleExpand,
  onSendMessage,
  onFeedback,
  onClearHistory,
  onDismissError,
  onClose,
}) => {
  const [inputText, setInputText] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isStreaming, isLoading, error, isExpanded]);

  useEffect(() => {
    inputRef.current?.focus();
  }, [isExpanded]);

  useEffect(() => {
    if (!isExpanded) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isExpanded]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, isExpanded ? 140 : 100)}px`;
  }, [inputText, isExpanded]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSend = () => {
    const trimmed = inputText.trim();
    if (!trimmed || isLoading || isStreaming) return;
    onSendMessage(trimmed);
    setInputText('');
    setConfirmClear(false);
  };

  const handleClearClick = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    onClearHistory();
    setConfirmClear(false);
  };

  const lastMessageId = messages.length > 0 ? messages[messages.length - 1].id : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={CALM_SPRING}
      className={`${styles.shell} ${isExpanded ? styles.shellExpanded : styles.shellCompact}`.trim()}
      role="region"
      aria-label={
        isExpanded
          ? 'VitaFlow Full-Screen Healthcare Assistant'
          : 'VitaFlow Healthcare Chat Widget'
      }
    >
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <div className={styles.brand}>
            <span className={styles.brandMark} aria-hidden="true">
              <Activity size={16} />
            </span>
            <div className={styles.brandText}>
              <h1 className={styles.brandTitle}>
                <span>VitaFlow Assistant</span>
                <span className={styles.verifiedPill}>Verified</span>
              </h1>
              <p className={styles.brandSub}>Clinical triage &amp; care</p>
            </div>
          </div>

          <div className={styles.headerRight}>
            <span className={styles.sessionPill}>
              <span
                className={`${styles.sessionDot} ${
                  isAuthenticated ? styles.sessionDotAuth : ''
                }`.trim()}
                aria-hidden="true"
              />
              {userName ? userName : isAuthenticated ? 'Patient session' : 'Guest mode'}
            </span>

            {onToggleExpand && (
              <button
                type="button"
                onClick={onToggleExpand}
                className={`${styles.iconBtn} ${styles.expandBtn}`}
                title={isExpanded ? 'Minimize to compact widget' : 'Expand to full screen'}
                aria-label={isExpanded ? 'Minimize to compact widget' : 'Expand to full screen'}
              >
                {isExpanded ? (
                  <>
                    <Minimize2 size={14} aria-hidden="true" />
                    <span>Minimize</span>
                  </>
                ) : (
                  <Maximize2 size={14} aria-hidden="true" />
                )}
              </button>
            )}

            {confirmClear ? (
              <div className={styles.confirmClear}>
                <button type="button" onClick={handleClearClick} className={styles.confirmYes}>
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className={styles.confirmNo}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleClearClick}
                className={styles.iconBtn}
                title="Clear conversation history"
                aria-label="Clear conversation history"
              >
                <Trash2 size={14} aria-hidden="true" />
                <span className={styles.clearLabel}>Clear chat</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className={styles.iconBtn}
              title="Close VitaFlow Assistant"
              aria-label="Close VitaFlow Assistant"
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <div className={styles.scroll}>
        <div className={styles.container}>
          {isExpanded && (
            <div className={styles.guidanceBar}>
              <div className={styles.guidanceLeft}>
                <span className={styles.guidanceBadge}>Verified directory</span>
                <p className={styles.guidanceText}>
                  Describe symptoms, find specialists, or look up hospital and medication details
                </p>
              </div>
              <span className={styles.emergencyChip}>Emergency: 112 / 911</span>
            </div>
          )}

          <div className={styles.messages}>
            {messages.map((msg) => (
              <ChatMessageItem
                key={msg.id}
                message={msg}
                onFeedback={onFeedback}
                isStreaming={isStreaming && msg.id === lastMessageId}
              />
            ))}
          </div>

          {isLoading && !isStreaming && (
            <div className={styles.loadingWrap}>
              <AiStatusPill label="Consulting VitaFlow clinical records…" active />
            </div>
          )}

          {error && (
            <Banner
              tone="danger"
              action={
                onDismissError ? (
                  <Button variant="ghost" size="sm" onClick={onDismissError}>
                    Dismiss
                  </Button>
                ) : undefined
              }
            >
              <strong>Connection issue:</strong> {error}
            </Banner>
          )}

          <div ref={messagesEndRef} className={styles.endAnchor} />
        </div>
      </div>

      <footer className={styles.dock}>
        <div className={styles.dockInner}>
          <QuickReplies
            suggestions={suggestedActions}
            onSelect={(actionText) => onSendMessage(actionText)}
            disabled={isLoading || isStreaming}
          />

          <div className={styles.inputBox}>
            <textarea
              ref={inputRef}
              rows={1}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about doctors, symptoms, or medicines"
              disabled={isLoading || isStreaming}
              className={styles.textarea}
              aria-label="Message Input"
            />
            <button
              type="button"
              onClick={handleSend}
              disabled={!inputText.trim() || isLoading || isStreaming}
              className={styles.sendBtn}
              aria-label="Send message"
            >
              <span>{isLoading || isStreaming ? 'Sending' : 'Send'}</span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>

          <p className={styles.disclaimer}>
            Informational guidance only. In an emergency, call 112 (India) or 911.
          </p>
        </div>
      </footer>
    </motion.div>
  );
};
