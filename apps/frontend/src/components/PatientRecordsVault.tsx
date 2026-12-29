import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Bone,
  Download,
  Droplets,
  Eye,
  FileText,
  FolderOpen,
  Loader2,
  Pill,
  ScanLine,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { Attachment, AttachmentCategory } from '../types';
import { filesApi } from '../services/api';
import { EditorialPage, SlidingTabs, StaggerItem, StaggerList } from '../motion/primitives';
import { Banner, Button, EmptyState, Spinner } from '../ui';
import {
  MedicalDocumentPreviewModal,
  formatCategoryLabel,
  formatDate,
  formatFileSize,
} from './MedicalDocumentPreviewModal';
import { ConfirmDialog } from './ConfirmDialog';
import styles from './PatientRecordsVault.module.css';

const CATEGORY_OPTIONS: { key: AttachmentCategory; label: string; icon: React.ReactNode }[] = [
  { key: 'BLOOD_REPORT', label: 'Blood Report', icon: <Droplets size={14} aria-hidden="true" /> },
  { key: 'MRI', label: 'MRI Scan', icon: <ScanLine size={14} aria-hidden="true" /> },
  { key: 'XRAY', label: 'X-Ray', icon: <Bone size={14} aria-hidden="true" /> },
  { key: 'PRESCRIPTION', label: 'Prescription', icon: <Pill size={14} aria-hidden="true" /> },
  { key: 'OTHER', label: 'Other Document', icon: <FileText size={14} aria-hidden="true" /> },
];

export const PatientRecordsVault: React.FC = () => {
  const [records, setRecords] = useState<Attachment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<AttachmentCategory>('BLOOD_REPORT');
  const [uploading, setUploading] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');

  const [previewDoc, setPreviewDoc] = useState<Attachment | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Attachment | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchRecords = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await filesApi.myAttachments();
      setRecords(data || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load medical records');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecords();
  }, []);

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setError(null);
    setSuccessMsg(null);

    let uploadedCount = 0;
    try {
      for (const file of Array.from(files)) {
        if (file.size > 10 * 1024 * 1024) {
          throw new Error(`File ${file.name} exceeds the 10 MB limit.`);
        }
        await filesApi.upload(file, selectedCategory);
        uploadedCount++;
      }
      setSuccessMsg(
        `Successfully uploaded ${uploadedCount} document${uploadedCount > 1 ? 's' : ''} to your vault.`,
      );
      await fetchRecords();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to upload document');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const { id, fileName } = pendingDelete;
    setDeletingId(id);
    setError(null);
    try {
      await filesApi.deleteAttachment(id);
      setRecords((prev) => prev.filter((r) => r.id !== id));
      setSuccessMsg(`Deleted "${fileName}" from vault.`);
      setPendingDelete(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete record');
      setPendingDelete(null);
    } finally {
      setDeletingId(null);
    }
  };

  const filteredRecords = useMemo(() => {
    return records
      .filter((doc) => {
        const matchesCategory =
          filterCategory === 'ALL' ||
          doc.fileCategory === filterCategory ||
          (filterCategory === 'PRESCRIPTION' && doc.fileCategory === 'PRIOR_PRESCRIPTION');
        const matchesSearch =
          !searchQuery.trim() ||
          doc.fileName.toLowerCase().includes(searchQuery.toLowerCase()) ||
          formatCategoryLabel(doc.fileCategory).toLowerCase().includes(searchQuery.toLowerCase());
        return matchesCategory && matchesSearch;
      })
      .sort((a, b) => {
        const timeA = new Date(a.createdAt).getTime();
        const timeB = new Date(b.createdAt).getTime();
        return sortOrder === 'desc' ? timeB - timeA : timeA - timeB;
      });
  }, [records, filterCategory, searchQuery, sortOrder]);

  return (
    <EditorialPage className={styles.page}>
      <header className={styles.header}>
        <div className={styles.eyebrowRow}>
          <ShieldCheck size={14} aria-hidden="true" />
          <span>Encrypted clinical vault</span>
        </div>
        <h1 className={styles.title}>Medical Records &amp; Lab Reports Vault</h1>
        <p className={styles.subtitle}>
          Upload, organize, and preview diagnostic reports, scans, and prescriptions. Authorized clinicians can review these records during your consultations.
        </p>
      </header>

      {successMsg && (
        <div className={styles.alertSlot}>
          <Banner
            tone="success"
            action={
              <button
                type="button"
                aria-label="Dismiss success message"
                className={styles.dismissBtn}
                onClick={() => setSuccessMsg(null)}
              >
                <X size={15} aria-hidden="true" />
              </button>
            }
          >
            {successMsg}
          </Banner>
        </div>
      )}

      {error && (
        <div className={styles.alertSlot}>
          <Banner
            tone="danger"
            action={
              <button
                type="button"
                aria-label="Dismiss error"
                className={styles.dismissBtn}
                onClick={() => setError(null)}
              >
                <X size={15} aria-hidden="true" />
              </button>
            }
          >
            {error}
          </Banner>
        </div>
      )}

      <section className={styles.uploadCard}>
        <div>
          <h2 className={styles.uploadTitle}>Upload Medical Document</h2>
          <p className={styles.uploadSub}>
            Choose a category tag, then drag and drop or browse files from your device.
          </p>
        </div>

        <div className={styles.catRow}>
          {CATEGORY_OPTIONS.map((cat) => {
            const active = selectedCategory === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => setSelectedCategory(cat.key)}
                className={`${styles.catPill} ${active ? styles.catPillActive : ''}`.trim()}
              >
                {cat.icon}
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>

        <div
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && !uploading) {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragOver(false);
            handleUploadFiles(e.dataTransfer.files);
          }}
          onClick={() => {
            if (!uploading) fileInputRef.current?.click();
          }}
          className={`${styles.dropzone} ${isDragOver ? styles.dropzoneActive : ''}`.trim()}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,application/pdf"
            className={styles.hiddenInput}
            onChange={(e) => handleUploadFiles(e.target.files)}
          />
          <span className={styles.dropIconBox} aria-hidden="true">
            {uploading ? <Loader2 size={22} className="animate-spin" /> : <Upload size={22} />}
          </span>
          <div className={styles.dropTitle}>
            {uploading ? 'Uploading your medical documents…' : 'Click to upload or drag & drop files here'}
          </div>
          <div className={styles.dropHint}>
            PDF, PNG, JPG, or WEBP up to 10 MB · Tagged as{' '}
            <strong>{formatCategoryLabel(selectedCategory)}</strong>
          </div>
        </div>
      </section>

      <div className={styles.toolbar}>
        <div className={styles.tabsScroll}>
          <SlidingTabs
            layoutId="vault-filter-tabs"
            compact
            activeId={filterCategory}
            onChange={setFilterCategory}
            ariaLabel="Document category filter"
            items={[
              { id: 'ALL', label: 'All', count: records.length },
              { id: 'BLOOD_REPORT', label: 'Blood Reports' },
              { id: 'MRI', label: 'MRI Scans' },
              { id: 'XRAY', label: 'X-Rays' },
              { id: 'PRESCRIPTION', label: 'Prescriptions' },
              { id: 'OTHER', label: 'Other' },
            ]}
          />
        </div>

        <div className={styles.toolbarRight}>
          <div className={styles.searchWrap}>
            <Search size={15} className={styles.searchIcon} aria-hidden="true" />
            <input
              type="text"
              placeholder="Search documents…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={styles.searchInput}
              aria-label="Search documents"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                className={styles.dismissBtn}
                onClick={() => setSearchQuery('')}
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
          >
            <ArrowUpDown size={13} aria-hidden="true" />
            <span>{sortOrder === 'desc' ? 'Newest first' : 'Oldest first'}</span>
          </Button>
        </div>
      </div>

      {loading ? (
        <Spinner label="Loading your medical vault…" />
      ) : filteredRecords.length === 0 ? (
        <EmptyState
          icon={<FolderOpen size={22} aria-hidden="true" />}
          title={records.length === 0 ? 'Your Medical Vault is Empty' : 'No Matching Documents Found'}
          description={
            records.length === 0
              ? 'Upload your blood tests, MRI scans, prescriptions, or prior reports above.'
              : 'Try adjusting your search terms or clearing the category filter.'
          }
          action={
            records.length > 0 ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setFilterCategory('ALL');
                  setSearchQuery('');
                }}
              >
                Reset Filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <StaggerList className={styles.grid}>
          {filteredRecords.map((doc) => {
            const isImage =
              doc.mimeType?.startsWith('image/') ||
              /\.(jpg|jpeg|png|webp|gif|svg)$/i.test(doc.fileName) ||
              /\.(jpg|jpeg|png|webp|gif|svg)$/i.test(doc.fileUrl);

            return (
              <StaggerItem key={doc.id} className={styles.card}>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(doc)}
                  className={styles.thumb}
                  aria-label={`Preview ${doc.fileName}`}
                >
                  {isImage ? (
                    <img src={doc.fileUrl} alt={doc.fileName} className={styles.thumbImg} />
                  ) : (
                    <span className={styles.pdfFallback}>
                      <FileText size={36} aria-hidden="true" />
                      <span className={styles.pdfTag}>PDF Document</span>
                    </span>
                  )}
                  <span className={styles.catBadge}>{formatCategoryLabel(doc.fileCategory)}</span>
                  <span className={styles.thumbOverlay} aria-hidden="true">
                    <Eye size={16} />
                    <span>Preview</span>
                  </span>
                </button>

                <div className={styles.cardBody}>
                  <div>
                    <div className={styles.fileName} title={doc.fileName}>
                      {doc.fileName}
                    </div>
                    <div className={styles.fileMeta}>
                      {formatFileSize(doc.fileSizeBytes)} &middot; {formatDate(doc.createdAt)}
                    </div>
                  </div>

                  <div className={styles.cardActions}>
                    <div className={styles.actionGroup}>
                      <Button size="sm" variant="soft" onClick={() => setPreviewDoc(doc)}>
                        <Eye size={13} aria-hidden="true" />
                        <span>Preview</span>
                      </Button>
                      <a
                        href={doc.fileUrl}
                        download={doc.fileName}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Download ${doc.fileName}`}
                        className={styles.downloadLink}
                      >
                        <Download size={14} aria-hidden="true" />
                      </a>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPendingDelete(doc)}
                      disabled={deletingId === doc.id}
                      aria-label={`Delete ${doc.fileName}`}
                      className={styles.deleteBtn}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </StaggerItem>
            );
          })}
        </StaggerList>
      )}

      <MedicalDocumentPreviewModal document={previewDoc} onClose={() => setPreviewDoc(null)} />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete document?"
        message={
          <>
            Are you sure you want to delete <strong>&ldquo;{pendingDelete?.fileName}&rdquo;</strong> from your records vault? This cannot be undone.
          </>
        }
        confirmLabel={deletingId ? 'Deleting…' : 'Delete document'}
        cancelLabel="Keep document"
        tone="danger"
        loading={Boolean(deletingId)}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </EditorialPage>
  );
};
