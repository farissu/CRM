import React from 'react';

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmText = 'OK',
  cancelText = 'Batal',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 bg-black/40 z-40" onClick={onCancel} />
      <div className="fixed inset-0 flex items-center justify-center z-50 p-4 pointer-events-none">
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
          className="pointer-events-auto bg-white rounded-2xl border border-line shadow-float max-w-sm w-full p-6"
        >
          <h3 id="confirm-dialog-title" className="text-base font-medium text-ink mb-2">{title}</h3>
          <p className="text-sm text-ink-2 mb-6">{message}</p>
          <div className="flex gap-2 justify-end">
            <button
              onClick={onCancel}
              className="h-9 px-3 rounded-lg text-sm font-medium text-ink bg-white border border-line hover:bg-surface-raised transition-colors duration-150 ease-out"
            >
              {cancelText}
            </button>
            <button
              onClick={onConfirm}
              className="h-9 px-3 rounded-lg text-sm font-medium text-white bg-accent-strong bg-grad-button hover:bg-saas-800 transition-colors duration-150 ease-out"
            >
              {confirmText}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
