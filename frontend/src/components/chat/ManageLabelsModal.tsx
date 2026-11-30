import React, { useState, useEffect } from 'react';
import { X, Tag, Check } from 'lucide-react';
import type { Label, Contact } from '@/types';
import { labelApi } from '@/lib/api';

interface ManageLabelsModalProps {
  contact: Contact;
  isOpen: boolean;
  onClose: () => void;
  onLabelsUpdated: () => void;
}

export default function ManageLabelsModal({
  contact,
  isOpen,
  onClose,
  onLabelsUpdated,
}: ManageLabelsModalProps) {
  const [allLabels, setAllLabels] = useState<Label[]>([]);
  const [contactLabelIds, setContactLabelIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadLabels();
      // Initialize contact label IDs
      if (contact.labels) {
        setContactLabelIds(new Set(contact.labels.map(label => label.id)));
      }
    }
  }, [isOpen, contact]);

  const loadLabels = async () => {
    try {
      setLoading(true);
      const response = await labelApi.getLabels();
      setAllLabels(response.labels);
    } catch (error) {
      console.error('Failed to load labels:', error);
    } finally {
      setLoading(false);
    }
  };

  const toggleLabel = async (labelId: string) => {
    try {
      setUpdating(true);
      const hasLabel = contactLabelIds.has(labelId);

      if (hasLabel) {
        await labelApi.removeLabelFromContact(contact.id, labelId);
        setContactLabelIds(prev => {
          const next = new Set(prev);
          next.delete(labelId);
          return next;
        });
      } else {
        await labelApi.assignLabelToContact(contact.id, labelId);
        setContactLabelIds(prev => new Set(prev).add(labelId));
      }

      onLabelsUpdated();
    } catch (error) {
      console.error('Failed to toggle label:', error);
    } finally {
      setUpdating(false);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 z-40"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="fixed inset-0 flex items-center justify-center z-50 p-4 pointer-events-none">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="manage-labels-title"
          className="pointer-events-auto bg-white rounded-2xl border border-line shadow-float max-w-md w-full max-h-[80vh] overflow-hidden flex flex-col"
        >
          {/* Header */}
          <div className="px-6 h-16 border-b border-line flex items-center justify-between gap-3 flex-shrink-0">
            <div className="min-w-0">
              <h2 id="manage-labels-title" className="text-base font-medium text-ink leading-6">Kelola label</h2>
              <p className="text-xs text-ink-3 truncate">{contact.name || contact.phoneNumber}</p>
            </div>
            <button
              onClick={onClose}
              className="w-9 h-9 flex items-center justify-center text-ink-2 hover:bg-surface-raised rounded-lg transition-colors duration-150"
              aria-label="Tutup"
            >
              <X className="w-5 h-5" strokeWidth={1.5} />
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-2">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-6 w-6 border-2 border-accent border-t-transparent"></div>
              </div>
            ) : allLabels.length === 0 ? (
              <div className="text-center py-12 px-4">
                <Tag className="w-6 h-6 text-ink-3 mx-auto mb-3" strokeWidth={1.5} />
                <p className="text-sm font-medium text-ink">Belum ada label</p>
                <p className="text-sm text-ink-3 mt-1">Buat label dulu di Pengaturan</p>
              </div>
            ) : (
              <div className="flex flex-col gap-0.5">
                {allLabels.map((label) => {
                  const isAssigned = contactLabelIds.has(label.id);
                  return (
                    <button
                      key={label.id}
                      onClick={() => toggleLabel(label.id)}
                      disabled={updating}
                      aria-pressed={isAssigned}
                      className={`w-full flex items-center justify-between gap-3 h-10 px-3 rounded-lg transition-colors duration-150 ease-out ${
                        isAssigned ? 'bg-accent-soft' : 'hover:bg-surface-raised'
                      } disabled:opacity-50`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: label.color }} />
                        <span className="text-sm text-ink truncate">{label.name}</span>
                      </span>
                      {isAssigned && <Check className="w-4 h-4 text-accent-strong flex-shrink-0" strokeWidth={1.5} />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 py-3 border-t border-line flex justify-end flex-shrink-0">
            <button
              onClick={onClose}
              className="h-9 px-4 rounded-lg bg-accent-strong bg-grad-button text-white text-sm font-medium hover:bg-saas-800 transition-colors duration-150 ease-out"
            >
              Selesai
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
