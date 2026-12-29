import React from 'react';
import {
  AlertCircle,
  Calendar,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FileText,
  HardDrive,
  X,
} from 'lucide-react';
import type { Attachment } from '../types';
import { ModalShell } from '../motion/primitives';
import styles from './MedicalDocumentPreviewModal.module.css';

interface MedicalDocumentPreviewModalProps {
  document: Attachment | null;
  onClose: () => void;
}

export function formatCategoryLabel(cat?: string): string {
  switch (cat) {
    case 'BLOOD_REPORT':
      return 'Blood Report';
    case 'MRI':
      return 'MRI Scan';
    case 'XRAY':
      return 'X-Ray';
    case 'PRESCRIPTION':
    case 'PRIOR_PRESCRIPTION':
      return 'Prescription';
    case 'LAB_REPORT':
      return 'Lab Report';
    case 'SYMPTOM_IMAGE':
      return 'Symptom Photo';
    case 'OTHER':
    default:
      return 'Medical Document';
  }
}

export function getCategoryBadgeStyle(cat?: string): { bg: string; text: string; border: string } {
  switch (cat) {
    case 'BLOOD_REPORT':
      return { bg: '#FEF2F2', text: '#B91C1C', border: 'rgba(185, 28, 28, 0.22)' };
    case 'MRI':
      return { bg: '#F2F5F9', text: '#14171E', border: 'rgba(15, 23, 42, 0.14)' };
    case 'XRAY':
      return { bg: '#EAF2F9', text: '#35546B', border: 'rgba(84, 124, 145, 0.26)' };
    case 'PRESCRIPTION':
    case 'PRIOR_PRESCRIPTION':
      return { bg: '#FEF3C7', text: '#B45309', border: 'rgba(180, 83, 9, 0.24)' };
    case 'LAB_REPORT':
      return { bg: '#ECFDF5', text: '#047857', border: 'rgba(16, 185, 129, 0.24)' };
    case 'SYMPTOM_IMAGE':
      return { bg: '#F4F7FA', text: '#475569', border: 'rgba(15, 23, 42, 0.10)' };
    case 'OTHER':
    default:
      return { bg: '#F2F5F9', text: '#475569', border: 'rgba(15, 23, 42, 0.10)' };
  }
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export function formatDate(iso?: string): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const MedicalDocumentPreviewModal: React.FC<MedicalDocumentPreviewModalProps> = ({
  document: doc,
  onClose,
}) => {
  const isPdf = Boolean(
    doc &&
      (doc.mimeType === 'application/pdf' ||
        doc.fileName.toLowerCase().endsWith('.pdf') ||
        doc.fileUrl.toLowerCase().includes('.pdf')),
  );

  const isImage = Boolean(
    doc &&
      (doc.mimeType?.startsWith('image/') ||
        /\.(jpg|jpeg|png|webp|gif|svg)$/i.test(doc.fileName) ||
        /\.(jpg|jpeg|png|webp|gif|svg)$/i.test(doc.fileUrl)),
  );

  const badge = getCategoryBadgeStyle(doc?.fileCategory);

  return (
    <ModalShell
      open={Boolean(doc)}
      onClose={onClose}
      maxWidth={960}
      ariaLabel={doc ? `Preview ${doc.fileName}` : 'Document preview'}
    >
      {doc && (
        <>
          <div className={styles.header}>
            <div className={styles.lead}>
              <span className={styles.iconBox}>
                {isPdf ? (
                  <FileText size={20} aria-hidden="true" />
                ) : isImage ? (
                  <Eye size={20} aria-hidden="true" />
                ) : (
                  <FileSpreadsheet size={20} aria-hidden="true" />
                )}
              </span>
              <div className={styles.titleWrap}>
                <div className={styles.title} title={doc.fileName}>
                  {doc.fileName}
                </div>
                <div className={styles.meta}>
                  <span
                    className={styles.catBadge}
                    style={{
                      backgroundColor: badge.bg,
                      color: badge.text,
                      borderColor: badge.border,
                    }}
                  >
                    {formatCategoryLabel(doc.fileCategory)}
                  </span>
                  <span className={styles.metaItem}>
                    <HardDrive size={12} aria-hidden="true" />
                    {formatFileSize(doc.fileSizeBytes)}
                  </span>
                  <span className={styles.metaItem}>
                    <Calendar size={12} aria-hidden="true" />
                    {formatDate(doc.createdAt)}
                  </span>
                </div>
              </div>
            </div>

            <div className={styles.actions}>
              <a
                href={doc.fileUrl}
                download={doc.fileName}
                target="_blank"
                rel="noopener noreferrer"
                className={`${styles.actionLink} ${styles.actionLinkPrimary}`}
              >
                <Download size={14} aria-hidden="true" />
                <span>Download</span>
              </a>
              <a
                href={doc.fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.actionLink}
                title="Open in new window"
              >
                <ExternalLink size={14} aria-hidden="true" />
                <span>New Tab</span>
              </a>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close preview"
                className={styles.closeBtn}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className={`${styles.body} ${isPdf ? styles.bodyPdf : ''}`.trim()}>
            {isPdf ? (
              <iframe src={doc.fileUrl} title={doc.fileName} className={styles.iframe} />
            ) : isImage ? (
              <div className={styles.imageWrap}>
                <img src={doc.fileUrl} alt={doc.fileName} className={styles.image} />
              </div>
            ) : (
              <div className={styles.fallbackCard}>
                <AlertCircle size={40} className={styles.fallbackIcon} aria-hidden="true" />
                <h4 className={styles.fallbackTitle}>In-Browser Preview Not Available</h4>
                <p className={styles.fallbackText}>
                  This file format ({doc.mimeType || 'unknown'}) cannot be directly previewed
                  inline. You can download it or open it in a new tab.
                </p>
                <a
                  href={doc.fileUrl}
                  download={doc.fileName}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.fallbackBtn}
                >
                  <Download size={15} aria-hidden="true" />
                  Download File
                </a>
              </div>
            )}
          </div>
        </>
      )}
    </ModalShell>
  );
};
