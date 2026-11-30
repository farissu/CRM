import React, { useState, useEffect } from 'react';
import { Plus, X, Tag, Trash2 } from 'lucide-react';
import clsx from 'clsx';
import type { Label } from '@/types';
import { labelApi } from '@/lib/api';
import { PREDEFINED_COLORS } from '../settingsUtils';
import ConfirmDialog from '../../chat/ConfirmDialog';
import {
  BUTTON_PRIMARY,
  BUTTON_SECONDARY,
  CARD,
  CARD_TITLE,
  ICON,
  ICON_BUTTON,
  ICON_BUTTON_DANGER,
  ICON_STROKE,
  INPUT,
  LABEL,
  NOTICE_ERROR,
  SECTION_DESCRIPTION,
  SECTION_TITLE,
} from '../formStyles';

const DEFAULT_LABEL_COLOR = '#3B82F6';

export default function LabelsTab() {
  const [labels, setLabels] = useState<Label[]>([]);
  const [newLabelName, setNewLabelName] = useState('');
  const [newLabelColor, setNewLabelColor] = useState(DEFAULT_LABEL_COLOR);
  const [isAdding, setIsAdding] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [labelToDelete, setLabelToDelete] = useState<Label | null>(null);

  useEffect(() => {
    void loadLabels();
  }, []);

  const loadLabels = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await labelApi.getLabels();
      setLabels(response.labels);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal memuat label');
    } finally {
      setLoading(false);
    }
  };

  const handleAddLabel = async () => {
    if (!newLabelName.trim()) return;
    try {
      setLoading(true);
      setError(null);
      const response = await labelApi.createLabel({ name: newLabelName.trim(), color: newLabelColor });
      setLabels([...labels, response.label]);
      setNewLabelName('');
      setNewLabelColor(DEFAULT_LABEL_COLOR);
      setIsAdding(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal membuat label';
      setError((err as { response?: { data?: { error?: string } } }).response?.data?.error ?? msg);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteLabel = async (id: string) => {
    try {
      setLoading(true);
      setError(null);
      await labelApi.deleteLabel(id);
      setLabels(labels.filter(label => label.id !== id));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal menghapus label';
      setError((err as { response?: { data?: { error?: string } } }).response?.data?.error ?? msg);
    } finally {
      setLoading(false);
      setLabelToDelete(null);
    }
  };

  const cancelAdd = () => {
    setIsAdding(false);
    setNewLabelName('');
    setNewLabelColor(DEFAULT_LABEL_COLOR);
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className={SECTION_TITLE}>Label kontak</h2>
          <p className={SECTION_DESCRIPTION}>Kelompokkan kontak dan percakapan dengan label</p>
        </div>
        {!isAdding && (
          <button type="button" onClick={() => setIsAdding(true)} className={BUTTON_PRIMARY}>
            <Plus className={ICON} strokeWidth={ICON_STROKE} />
            Tambah label
          </button>
        )}
      </div>

      {error && (
        <div className={NOTICE_ERROR}>
          <span className="flex-1">{error}</span>
          <button type="button" onClick={() => setError(null)} className={ICON_BUTTON} aria-label="Tutup">
            <X className={ICON} strokeWidth={ICON_STROKE} />
          </button>
        </div>
      )}

      {isAdding && (
        <section className={CARD}>
          <h3 className={`${CARD_TITLE} mb-4`}>Label baru</h3>
          <div className="space-y-4">
            <div>
              <label htmlFor="label-name" className={LABEL}>Nama label</label>
              <input
                id="label-name"
                type="text"
                value={newLabelName}
                onChange={(e) => setNewLabelName(e.target.value)}
                placeholder="VIP, Prioritas, Tindak lanjut"
                className={INPUT}
                autoFocus
              />
            </div>
            <div>
              <span className={LABEL}>Warna</span>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Warna label">
                {PREDEFINED_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    role="radio"
                    aria-checked={newLabelColor === color}
                    aria-label={color}
                    onClick={() => setNewLabelColor(color)}
                    className={clsx(
                      'w-8 h-8 rounded-lg flex items-center justify-center transition-colors duration-150',
                      newLabelColor === color ? 'ring-2 ring-offset-2 ring-ink' : 'ring-1 ring-inset ring-black/10'
                    )}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={cancelAdd} className={BUTTON_SECONDARY}>Batal</button>
              <button
                type="button"
                onClick={() => void handleAddLabel()}
                disabled={!newLabelName.trim() || loading}
                className={BUTTON_PRIMARY}
              >
                {loading ? 'Menyimpan…' : 'Buat label'}
              </button>
            </div>
          </div>
        </section>
      )}

      {labels.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-xl border border-dashed border-line">
          <Tag className="w-6 h-6 text-ink-3 mx-auto mb-3" strokeWidth={ICON_STROKE} />
          <p className="text-sm font-medium text-ink">Belum ada label</p>
          <p className="text-sm text-ink-3 mt-1">Buat label pertama untuk mengelompokkan kontak</p>
        </div>
      ) : (
        <ul className="bg-white rounded-xl border border-line divide-y divide-line">
          {labels.map((label) => (
            <li key={label.id} className="h-12 flex items-center gap-3 px-4">
              <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: label.color }} aria-hidden />
              <span className="flex-1 min-w-0 text-sm text-ink truncate">{label.name}</span>
              <button
                type="button"
                onClick={() => setLabelToDelete(label)}
                className={ICON_BUTTON_DANGER}
                aria-label={`Hapus label ${label.name}`}
                title="Hapus label"
              >
                <Trash2 className={ICON} strokeWidth={ICON_STROKE} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        isOpen={labelToDelete !== null}
        title="Hapus label"
        message={`Hapus label "${labelToDelete?.name}"? Tindakan ini tidak bisa dibatalkan.`}
        confirmText="Hapus"
        cancelText="Batal"
        onConfirm={() => labelToDelete && void handleDeleteLabel(labelToDelete.id)}
        onCancel={() => setLabelToDelete(null)}
      />
    </div>
  );
}
