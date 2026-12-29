import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Activity, X } from 'lucide-react';
import { useChatbot } from '../hooks/useChatbot';
import { CALM_SPRING } from '../../../motion/springs';
import { ChatWindow } from './ChatWindow';
import styles from './Chatbot.module.css';

interface ChatWidgetProps {
  authToken?: string;
  initialOpen?: boolean;
  userName?: string | null;
}

export const ChatWidget: React.FC<ChatWidgetProps> = ({
  authToken,
  initialOpen = false,
  userName,
}) => {
  const [isOpen, setIsOpen] = useState(initialOpen);
  const [isExpanded, setIsExpanded] = useState(false);

  const {
    messages,
    isLoading,
    isStreaming,
    error,
    suggestedActions,
    sendMessage,
    giveFeedback,
    clearHistory,
    dismissError,
  } = useChatbot(authToken);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        if (isExpanded) {
          setIsExpanded(false);
        } else {
          setIsOpen(false);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isExpanded]);

  return (
    <>
      {isOpen && (
        <ChatWindow
          messages={messages}
          isLoading={isLoading}
          isStreaming={isStreaming}
          error={error}
          suggestedActions={suggestedActions}
          userName={userName}
          isAuthenticated={Boolean(authToken)}
          isExpanded={isExpanded}
          onToggleExpand={() => setIsExpanded((prev) => !prev)}
          onSendMessage={sendMessage}
          onFeedback={giveFeedback}
          onClearHistory={clearHistory}
          onDismissError={dismissError}
          onClose={() => {
            setIsExpanded(false);
            setIsOpen(false);
          }}
        />
      )}

      {(!isOpen || !isExpanded) && (
        <div className={styles.launcherWrap}>
          <motion.button
            type="button"
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.98 }}
            transition={CALM_SPRING}
            onClick={() => setIsOpen((prev) => !prev)}
            className={`${styles.launcher} ${isOpen ? styles.launcherOpen : ''}`.trim()}
            aria-label={isOpen ? 'Close VitaFlow AI Assistant' : 'Open VitaFlow AI Assistant'}
            aria-expanded={isOpen}
          >
            <span className={styles.launcherIcon} aria-hidden="true">
              {isOpen ? <X size={16} /> : <Activity size={16} />}
            </span>

            <span className={styles.launcherText}>
              <span className={styles.launcherTitle}>
                {isOpen ? 'Close' : 'Ask VitaFlow'}
              </span>
              {!isOpen && <span className={styles.launcherSub}>Triage &amp; care</span>}
            </span>
          </motion.button>
        </div>
      )}
    </>
  );
};

export default ChatWidget;
