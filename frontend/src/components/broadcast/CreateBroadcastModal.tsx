'use client';

import React, { useState } from 'react';
import clsx from 'clsx';
import { X } from 'lucide-react';
import { BTN_PRIMARY, BTN_SECONDARY, ICON_BUTTON, ICON_STROKE, INPUT_CLASS, LABEL_CLASS } from './broadcastUi';

interface CreateBroadcastModalProps {
  isOpen: boolean;
  onCancel: () => void;
  onNext: (draft: { name: string; label: string }) => void;
}

const MAX_LENGTH = 100;

export default function CreateBroadcastModal({ isOpen, onCancel, onNext }: CreateBroadcastModalProps) {
  const [name, setName] = useState('');
  const [label, setLabel] = useState('');

  if (!isOpen) return null;

  const handleClose = () => {
    setName('');
    setLabel('');
    onCancel();
  };

  const handleNext = () => {
    if (!name.trim()) return;
    onNext({ name: name.trim(), label: label.trim() });
    setName('');
    setLabel('');
  };

  return (
    <>
      <div className="fixed inset-0 bg-black/30 z-40" onClick={handleClose} />
      <div className="fixed inset-0 flex items-center justify-center z-50 p-4 pointer-events-none">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-broadcast-title"
          className="pointer-events-auto bg-white rounded-2xl border border-line shadow-float max-w-md w-full overflow-hidden"
        >
          <div className="flex items-center justify-between px-5 h-14 border-b border-line">
            <h3 id="create-broadcast-title" className="text-base font-medium text-ink">Buat broadcast</h3>
            <button type="button" onClick={handleClose} className={ICON_BUTTON} aria-label="Tutup">
              <X className="w-4 h-4" strokeWidth={ICON_STROKE} />
            </button>
          </div>

          <div className="px-5 py-5 space-y-4">
            <CountedField
              id="broadcast-name"
              label="Nama broadcast"
              value={name}
              onChange={setName}
              placeholder="Contoh: Promo akhir tahun"
              autoFocus
            />
            <CountedField
              id="broadcast-label"
              label="Label broadcast"
              optional
              value={label}
              onChange={setLabel}
              placeholder="Contoh: Desember"
            />
          </div>

          <div className="flex justify-end gap-2 px-5 py-4 border-t border-line">
            <button type="button" onClick={handleClose} className={BTN_SECONDARY}>
              Batal
            </button>
            <button type="button" onClick={handleNext} disabled={!name.trim()} className={BTN_PRIMARY}>
              Lanjut
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

interface CountedFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  optional?: boolean;
  autoFocus?: boolean;
}

function CountedField({ id, label, value, onChange, placeholder, optional, autoFocus }: CountedFieldProps) {
  return (
    <div>
      <label htmlFor={id} className={LABEL_CLASS}>
        {label}
        {optional && <span className="font-normal text-ink-3"> (opsional)</span>}
      </label>
      <div className="relative">
        <input
          id={id}
          type="text"
          value={value}
          onChange={e => onChange(e.target.value.slice(0, MAX_LENGTH))}
          placeholder={placeholder}
          autoFocus={autoFocus}
          className={clsx(INPUT_CLASS, 'pr-16')}
        />
        <span className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[11px] tnum text-ink-3">
          {value.length}/{MAX_LENGTH}
        </span>
      </div>
    </div>
  );
}
