import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  FieldType,
  ServiceFieldConfig,
  ServiceItem,
} from '../../types/ppob.ts';

interface ServiceFormBuilderProps {
  fields: ServiceFieldConfig[];
  onChange: (next: ServiceFieldConfig[]) => void;
  otherServices: ServiceItem[];
}

const FIELD_TYPES: { value: FieldType; label: string }[] = [
  { value: 'text', label: 'Teks' },
  { value: 'number', label: 'Angka' },
  { value: 'phone', label: 'Nomor HP' },
  { value: 'email', label: 'Email' },
  { value: 'select', label: 'Dropdown' },
  { value: 'radio', label: 'Pilihan Radio' },
  { value: 'textarea', label: 'Catatan (Textarea)' },
  { value: 'checkbox', label: 'Checkbox' },
];

export function ServiceFormBuilder({
  fields,
  onChange,
  otherServices,
}: ServiceFormBuilderProps) {
  const [copySourceId, setCopySourceId] = useState('');

  const addField = () => {
    const idx = fields.length + 1;
    const nextField: ServiceFieldConfig = {
      id: `fld-${Date.now()}-${idx}`,
      key: `field_${idx}`,
      label: `Syarat ${idx}`,
      type: 'text',
      placeholder: '',
      helpText: '',
      required: true,
      sortOrder: idx,
      showInWa: true,
    };
    onChange([...fields, nextField]);
  };

  const updateField = (idx: number, patch: Partial<ServiceFieldConfig>) => {
    const next = [...fields];
    next[idx] = { ...next[idx], ...patch };
    onChange(next);
  };

  const removeField = (idx: number) => {
    const next = fields.filter((_, i) => i !== idx).map((f, i) => ({ ...f, sortOrder: i + 1 }));
    onChange(next);
  };

  const moveField = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= fields.length) return;
    const next = [...fields];
    const tmp = next[idx];
    next[idx] = next[target];
    next[target] = tmp;
    onChange(next.map((f, i) => ({ ...f, sortOrder: i + 1 })));
  };

  const handleDuplicateFrom = () => {
    const src = otherServices.find((s) => s.id === copySourceId);
    if (!src) return;
    const cloned = src.fieldConfig.map((f, idx) => ({
      ...f,
      id: `fld-${Date.now()}-${idx}`,
      sortOrder: idx + 1,
    }));
    onChange(cloned);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h4 className="font-display font-bold text-sm text-white">
            Pengatur Syarat Order (Form Builder)
          </h4>
          <p className="text-xs text-[#9AA7AD]">
            Field di bawah otomatis membentuk form checkout pembeli dan validasi server.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={copySourceId}
            onChange={(e) => setCopySourceId(e.target.value)}
            className="h-9 px-2.5 rounded-lg bg-[#1E2427] border border-[#38434A] text-xs text-white"
          >
            <option value="">Duplikat dari layanan...</option>
            {otherServices.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.fieldConfig.length} field)
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={!copySourceId}
            onClick={handleDuplicateFrom}
            className="h-9 px-3 rounded-lg border border-[#38434A] hover:border-[#00B2FF] disabled:opacity-40 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Duplikat</span>
          </button>
          <button
            type="button"
            onClick={addField}
            className="h-9 px-3 rounded-lg bg-[#00B2FF] text-[#161A1C] font-bold text-xs flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Field</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Builder List */}
        <div className="xl:col-span-7 space-y-3">
          {fields.length === 0 && (
            <div className="p-4 rounded-xl bg-[#1E2427] border border-[#38434A] text-xs text-[#9AA7AD]">
              Belum ada field syarat. Klik &ldquo;Tambah Field&rdquo; untuk memulai.
            </div>
          )}
          {fields.map((fld, idx) => (
            <div
              key={fld.id}
              className="p-3.5 rounded-xl bg-[#1E2427] border border-[#38434A] space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono text-[#00B2FF]">
                  #{idx + 1} · {fld.key}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => moveField(idx, -1)}
                    className="p-1.5 rounded bg-[#2A3235] text-[#9AA7AD] hover:text-white cursor-pointer"
                    title="Naikkan"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveField(idx, 1)}
                    className="p-1.5 rounded bg-[#2A3235] text-[#9AA7AD] hover:text-white cursor-pointer"
                    title="Turunkan"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeField(idx)}
                    className="p-1.5 rounded bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 cursor-pointer"
                    title="Hapus Field"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] text-[#9AA7AD] mb-1">Label</label>
                  <input
                    type="text"
                    value={fld.label}
                    onChange={(e) => updateField(idx, { label: e.target.value })}
                    className="w-full h-9 px-2.5 rounded-lg bg-[#22282B] border border-[#38434A] text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#9AA7AD] mb-1">Key JSON</label>
                  <input
                    type="text"
                    value={fld.key}
                    onChange={(e) =>
                      updateField(idx, {
                        key: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_'),
                      })
                    }
                    className="w-full h-9 px-2.5 rounded-lg bg-[#22282B] border border-[#38434A] text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#9AA7AD] mb-1">Tipe</label>
                  <select
                    value={fld.type}
                    onChange={(e) =>
                      updateField(idx, { type: e.target.value as FieldType })
                    }
                    className="w-full h-9 px-2.5 rounded-lg bg-[#22282B] border border-[#38434A] text-xs text-white"
                  >
                    {FIELD_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-[#9AA7AD] mb-1">Placeholder</label>
                  <input
                    type="text"
                    value={fld.placeholder || ''}
                    onChange={(e) => updateField(idx, { placeholder: e.target.value })}
                    className="w-full h-9 px-2.5 rounded-lg bg-[#22282B] border border-[#38434A] text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#9AA7AD] mb-1">Teks Bantuan</label>
                  <input
                    type="text"
                    value={fld.helpText || ''}
                    onChange={(e) => updateField(idx, { helpText: e.target.value })}
                    className="w-full h-9 px-2.5 rounded-lg bg-[#22282B] border border-[#38434A] text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#9AA7AD] mb-1">Regex / Min-Max</label>
                  <div className="flex gap-1">
                    <input
                      type="number"
                      placeholder="Min"
                      value={fld.minLength ?? ''}
                      onChange={(e) =>
                        updateField(idx, {
                          minLength: e.target.value ? Number(e.target.value) : undefined,
                        })
                      }
                      className="w-1/2 h-9 px-2 rounded-lg bg-[#22282B] border border-[#38434A] text-xs text-white"
                    />
                    <input
                      type="number"
                      placeholder="Max"
                      value={fld.maxLength ?? ''}
                      onChange={(e) =>
                        updateField(idx, {
                          maxLength: e.target.value ? Number(e.target.value) : undefined,
                        })
                      }
                      className="w-1/2 h-9 px-2 rounded-lg bg-[#22282B] border border-[#38434A] text-xs text-white"
                    />
                  </div>
                </div>
              </div>

              {(fld.type === 'select' || fld.type === 'radio') && (
                <div>
                  <label className="block text-[11px] text-[#9AA7AD] mb-1">
                    Opsi Pilihan (pisahkan dengan koma, contoh: Asia, Europe, America)
                  </label>
                  <input
                    type="text"
                    value={(fld.options || []).map((o) => o.label).join(', ')}
                    onChange={(e) => {
                      const opts = e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean)
                        .map((s) => ({ label: s, value: s }));
                      updateField(idx, { options: opts });
                    }}
                    className="w-full h-9 px-2.5 rounded-lg bg-[#22282B] border border-[#38434A] text-xs text-white"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center gap-4 text-xs text-[#CBD5DC]">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={fld.required}
                    onChange={(e) => updateField(idx, { required: e.target.checked })}
                    className="accent-[#00B2FF]"
                  />
                  <span>Wajib diisi</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={fld.showInWa}
                    onChange={(e) => updateField(idx, { showInWa: e.target.checked })}
                    className="accent-[#00B2FF]"
                  />
                  <span>Tampilkan di pesan WhatsApp</span>
                </label>
              </div>
            </div>
          ))}
        </div>

        {/* Live Preview */}
        <div className="xl:col-span-5 bg-[#1E2427] border border-[#38434A] rounded-xl p-4 h-fit">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#00B2FF] mb-3">
            <Eye className="w-4 h-4" />
            <span>Pratinjau Form Checkout</span>
          </div>
          <div className="space-y-3">
            {fields.map((fld) => (
              <div key={fld.id}>
                <label className="block text-xs font-semibold text-white mb-1">
                  {fld.label}
                  {fld.required && <span className="text-[#00B2FF] ml-1">*</span>}
                </label>
                {fld.type === 'select' ? (
                  <select
                    disabled
                    className="w-full h-9 px-3 rounded-lg bg-[#22282B] border border-[#38434A] text-xs text-[#9AA7AD]"
                  >
                    {(fld.options || [{ label: 'Pilih opsi...', value: '' }]).map((o) => (
                      <option key={o.value}>{o.label}</option>
                    ))}
                  </select>
                ) : fld.type === 'textarea' ? (
                  <textarea
                    disabled
                    rows={2}
                    placeholder={fld.placeholder}
                    className="w-full p-2.5 rounded-lg bg-[#22282B] border border-[#38434A] text-xs text-[#9AA7AD]"
                  />
                ) : (
                  <input
                    disabled
                    type="text"
                    placeholder={fld.placeholder || fld.label}
                    className="w-full h-9 px-3 rounded-lg bg-[#22282B] border border-[#38434A] text-xs text-[#9AA7AD]"
                  />
                )}
                {fld.helpText && (
                  <div className="text-[11px] text-[#7E8C94] mt-1">{fld.helpText}</div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
