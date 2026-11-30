import { AlertTriangle, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';

interface ConfirmActionModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  confirmTone?: 'danger' | 'primary' | 'success';
  inputLabel?: string;
  inputPlaceholder?: string;
  inputRequired?: boolean;
  initialInputValue?: string;
  extraDateLabel?: string;
  extraDateDefault?: string;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: (payload: { inputValue: string; dateValue?: string }) => Promise<void> | void;
}

export function ConfirmActionModal({
  open,
  title,
  description,
  confirmLabel,
  confirmTone = 'danger',
  inputLabel,
  inputPlaceholder,
  inputRequired = false,
  initialInputValue = '',
  extraDateLabel,
  extraDateDefault = '',
  loading = false,
  onCancel,
  onConfirm,
}: ConfirmActionModalProps) {
  const [inputValue, setInputValue] = useState(initialInputValue);
  const [dateValue, setDateValue] = useState(extraDateDefault);
  const [validationError, setValidationError] = useState('');

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setValidationError('');
    if (inputRequired && inputValue.trim().length < 3) {
      setValidationError('Please enter at least 3 characters.');
      return;
    }
    await onConfirm({
      inputValue: inputValue.trim(),
      dateValue: dateValue || undefined,
    });
  }

  const confirmBtnClass =
    confirmTone === 'success'
      ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
      : confirmTone === 'primary'
      ? 'bg-[#252B36] hover:bg-[#1A1F28] text-white'
      : 'bg-[#C91F37] hover:bg-[#A8182D] text-white';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#252B36]/65 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md bg-white border border-stone-200 rounded-xl shadow-xl overflow-hidden"
      >
        <div className="px-5 py-4 bg-[#FCEBED]/50 border-b border-stone-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-[#C91F37] shrink-0" aria-hidden="true" />
            <h2 id="confirm-modal-title" className="font-display text-base font-bold text-[#252B36]">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-stone-500 hover:bg-stone-200/70"
            aria-label="Close confirmation dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm text-stone-700 leading-relaxed">{description}</p>

          {validationError && (
            <div className="p-3 rounded-lg bg-[#FCEBED] border border-[#F5C2C7] text-xs text-[#C91F37] font-medium">
              {validationError}
            </div>
          )}

          {extraDateLabel && (
            <div>
              <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                {extraDateLabel}
              </label>
              <input
                type="date"
                max={new Date().toISOString().split('T')[0]}
                value={dateValue}
                onChange={(e) => setDateValue(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
              />
            </div>
          )}

          {inputLabel && (
            <div>
              <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                {inputLabel} {inputRequired && <span className="text-[#C91F37]">*</span>}
              </label>
              <textarea
                rows={3}
                required={inputRequired}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder={inputPlaceholder}
                className="w-full px-3.5 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
              />
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={loading}
              onClick={onCancel}
              className="px-4 py-2 rounded-lg border border-stone-300 bg-white text-sm font-medium text-[#252B36] hover:bg-stone-50 disabled:opacity-60"
            >
              Back
            </button>
            <button
              type="submit"
              disabled={loading}
              className={`px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-60 transition-colors ${confirmBtnClass}`}
            >
              {loading ? 'Processing...' : confirmLabel}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
