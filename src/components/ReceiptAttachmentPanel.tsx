import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Camera, CheckCircle2, FileText, Paperclip, ScanLine, Trash2, Upload, X } from 'lucide-react';
import { useTrip } from '../store/TripContext';
import type { ExpenseAttachment } from '../types/tripmate';
import { createId, formatRelativeTime } from '../lib/format';
import { bnMemberName } from '../lib/i18nBn';
import { Badge } from './ui/Badge';

const MAX_ATTACHMENT_BYTES = 550 * 1024; // Free-tier Supabase safety limit (~550 KB after compression)

function compressReceiptImage(file: File, maxWidth = 1024, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(String(reader.result));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function parseOcrText(raw: string): {
  merchant?: string;
  amountText?: string;
  dateText?: string;
  receiptNumber?: string;
} {
  const lines = raw
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 2);
  const merchant = lines[0]?.slice(0, 60);
  const amountMatch = raw.match(/(?:total|amount|net|tk|bdt|৳)\s*[:\-]?\s*([0-9][0-9,]{1,8}(?:\.\d{1,2})?)/i)
    ?? raw.match(/([0-9]{2,6}(?:\.\d{2})?)\s*(?:tk|bdt|taka)/i);
  const dateMatch = raw.match(/\b(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4})\b/);
  const receiptMatch = raw.match(/(?:inv|receipt|bill|no|id|#)\s*[:\-]?\s*([A-Za-z0-9\-]{3,20})/i);

  return {
    merchant,
    amountText: amountMatch?.[1],
    dateText: dateMatch?.[1],
    receiptNumber: receiptMatch?.[1]
  };
}

export function ReceiptAttachmentPanel({ expenseId }: { expenseId: string }) {
  const { state, activeMemberId, upsertAttachment, deleteAttachment, pushToast } = useTrip();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [docType, setDocType] = useState<ExpenseAttachment['docType']>('receipt');
  const [scanningId, setScanningId] = useState<string | null>(null);
  const [preview, setPreview] = useState<ExpenseAttachment | null>(null);
  const [verifyTarget, setVerifyTarget] = useState<ExpenseAttachment | null>(null);
  const [draftOcr, setDraftOcr] = useState({ merchant: '', amountText: '', dateText: '', receiptNumber: '' });

  const attachments = (state.attachments ?? []).filter((a) => a.expenseId === expenseId);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      let dataUrl: string;
      let mime = file.type || 'application/octet-stream';

      if (file.type.startsWith('image/')) {
        dataUrl = await compressReceiptImage(file);
        mime = 'image/jpeg';
      } else if (file.type === 'application/pdf') {
        if (file.size > MAX_ATTACHMENT_BYTES) {
          pushToast({
            title: 'PDF ফাইলটি অনেক বড়',
            description: 'ফ্রি স্টোরেজের জন্য সর্বোচ্চ ৫৫০ KB ফাইল দিন।',
            tone: 'warning'
          });
          return;
        }
        dataUrl = await new Promise<string>((res, rej) => {
          const r = new FileReader();
          r.onload = () => res(String(r.result));
          r.onerror = rej;
          r.readAsDataURL(file);
        });
      } else {
        pushToast({ title: 'শুধু ছবি বা PDF আপলোড করুন', tone: 'warning' });
        return;
      }

      if (dataUrl.length > MAX_ATTACHMENT_BYTES * 1.45) {
        pushToast({
          title: 'ফাইলটি অনেক বড়',
          description: 'অনুগ্রহ করে ছোট বা ক্রপ করা ছবি দিন।',
          tone: 'warning'
        });
        return;
      }

      const att: ExpenseAttachment = {
        id: createId('att'),
        tripId: state.trip.id,
        expenseId,
        fileName: file.name || `${docType}.jpg`,
        mimeType: mime,
        sizeBytes: Math.round((dataUrl.length * 3) / 4),
        dataUrl,
        docType,
        uploadedBy: activeMemberId,
        createdAt: new Date().toISOString()
      };
      await upsertAttachment(att);
    } catch {
      pushToast({ title: 'ফাইল আপলোড ব্যর্থ হয়েছে', tone: 'error' });
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const runOcrScan = async (att: ExpenseAttachment) => {
    if (!att.mimeType.startsWith('image/')) return;
    setScanningId(att.id);
    try {
      const { createWorker } = await import('tesseract.js');
      const worker = await createWorker('eng');
      const { data } = await worker.recognize(att.dataUrl);
      await worker.terminate();

      const extracted = parseOcrText(data.text || '');
      setDraftOcr({
        merchant: extracted.merchant ?? '',
        amountText: extracted.amountText ?? '',
        dateText: extracted.dateText ?? '',
        receiptNumber: extracted.receiptNumber ?? ''
      });
      setVerifyTarget(att);
      pushToast({
        title: 'রসিদ স্ক্যান সম্পন্ন',
        description: 'সেভ করার আগে তথ্যগুলো যাচাই করে নিন।',
        tone: 'success'
      });
    } catch {
      pushToast({
        title: 'OCR স্ক্যান করা যায়নি',
        description: 'নিজে ম্যানুয়ালি তথ্য লিখে যাচাই করতে পারেন।',
        tone: 'warning'
      });
      setVerifyTarget(att);
    } finally {
      setScanningId(null);
    }
  };

  const saveVerifiedOcr = async () => {
    if (!verifyTarget) return;
    await upsertAttachment({
      ...verifyTarget,
      ocrSummary: {
        ...draftOcr,
        verifiedBy: activeMemberId,
        verifiedAt: new Date().toISOString()
      }
    });
    setVerifyTarget(null);
  };

  const docTypeLabel = (t: ExpenseAttachment['docType']) =>
    t === 'ticket' ? 'টিকিট' : t === 'hotel' ? 'হোটেল বুকিং' : t === 'receipt' ? 'রসিদ' : 'ডকুমেন্ট';

  return (
    <section className="glass-card rounded-3xl p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-base sm:text-lg font-bold text-[#18211E] flex items-center gap-2">
            <Paperclip className="h-4.5 w-4.5 text-cyan-300" />
            রসিদ, টিকিট ও স্ক্যানার ({attachments.length})
          </h3>
          <p className="text-xs text-slate-400">
            ছবি, PDF বা বাস/হোটেলের টিকিট যুক্ত করুন। OCR দিয়ে তথ্য পড়ে যাচাই করতে পারবেন (খরচের টাকা অটো বদলাবে না)।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={docType}
            onChange={(e) => setDocType(e.target.value as ExpenseAttachment['docType'])}
            className="rounded-xl bg-[#0D1526] border border-white/12 px-2.5 py-2 text-xs text-[#18211E]"
          >
            <option value="receipt">রসিদ</option>
            <option value="ticket">বাস টিকিট</option>
            <option value="hotel">হোটেল বুকিং</option>
            <option value="other">অন্যান্য</option>
          </select>
          <input
            ref={fileRef}
            type="file"
            accept="image/*,application/pdf"
            capture="environment"
            className="hidden"
            onChange={handleFile}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="gradient-accent-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
          >
            <Camera className="h-3.5 w-3.5" />
            <Upload className="h-3.5 w-3.5" />
            যুক্ত করুন
          </button>
        </div>
      </div>

      {attachments.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 p-5 text-center text-xs text-slate-400">
          এখনো কোনো রসিদ বা টিকিট যুক্ত করা হয়নি।
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-3">
          {attachments.map((att) => {
            const canDelete = att.uploadedBy === activeMemberId || activeMemberId === 'abid';
            const isPdf = att.mimeType === 'application/pdf';
            return (
              <div
                key={att.id}
                className="rounded-2xl border border-white/12 bg-white/[0.03] p-3 space-y-2.5"
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => setPreview(att)}
                    className="h-14 w-14 rounded-xl bg-white/[0.05] border border-white/10 overflow-hidden shrink-0 flex items-center justify-center cursor-pointer"
                  >
                    {isPdf ? (
                      <FileText className="h-6 w-6 text-violet-300" />
                    ) : (
                      <img src={att.dataUrl} alt={att.fileName} className="h-full w-full object-cover" loading="lazy" />
                    )}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Badge tone="cyan">{docTypeLabel(att.docType)}</Badge>
                      {att.ocrSummary?.verifiedAt && (
                        <Badge tone="emerald">
                          <CheckCircle2 className="h-3 w-3" /> যাচাইকৃত
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1 text-xs font-semibold text-[#18211E] truncate">{att.fileName}</p>
                    <p className="text-[10px] text-slate-400">
                      {bnMemberName(att.uploadedBy)} · {formatRelativeTime(att.createdAt)} · {Math.round(att.sizeBytes / 1024)} KB
                    </p>
                  </div>
                </div>

                {att.ocrSummary && (
                  <div className="rounded-xl bg-[#F8F7F3] border border-white/10 p-2 text-[11px] text-slate-300 space-y-0.5">
                    {att.ocrSummary.merchant && <p>দোকান/সেবা: <strong className="text-[#18211E]">{att.ocrSummary.merchant}</strong></p>}
                    {att.ocrSummary.amountText && <p>টাকা: <strong className="text-emerald-300">৳{att.ocrSummary.amountText}</strong></p>}
                    {att.ocrSummary.dateText && <p>তারিখ: {att.ocrSummary.dateText}</p>}
                    {att.ocrSummary.receiptNumber && <p>রসিদ নং: {att.ocrSummary.receiptNumber}</p>}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-1.5">
                    {!isPdf && (
                      <button
                        type="button"
                        onClick={() => runOcrScan(att)}
                        disabled={scanningId === att.id}
                        className="inline-flex items-center gap-1 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 border border-violet-400/30 px-2.5 py-1 text-[11px] font-semibold text-violet-200 cursor-pointer disabled:opacity-50"
                      >
                        <ScanLine className="h-3 w-3" />
                        {scanningId === att.id ? 'স্ক্যান হচ্ছে...' : 'রসিদ স্ক্যান'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setPreview(att)}
                      className="rounded-lg border border-white/12 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-white/10 cursor-pointer"
                    >
                      দেখুন
                    </button>
                  </div>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => deleteAttachment(att.id)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/20 hover:text-rose-300 cursor-pointer"
                      aria-label="রসিদ মুছুন"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* OCR Verify Modal */}
      <AnimatePresence>
        {verifyTarget && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md glass-card rounded-3xl p-5 space-y-3 border border-cyan-400/30"
            >
              <div className="flex items-center justify-between">
                <h4 className="font-display text-base font-bold text-[#18211E]">স্ক্যান তথ্য যাচাই করুন</h4>
                <button onClick={() => setVerifyTarget(null)} className="text-slate-400 hover:text-[#18211E] cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="text-[11px] text-amber-200">
                সুরক্ষার জন্য OCR স্বয়ংক্রিয়ভাবে খরচের টাকা বদলাবে না — তথ্য যাচাই করে সেভ করুন।
              </p>
              <div className="space-y-2 text-xs">
                <input
                  value={draftOcr.merchant}
                  onChange={(e) => setDraftOcr((p) => ({ ...p, merchant: e.target.value }))}
                  placeholder="দোকান বা সেবার নাম"
                  className="w-full rounded-xl bg-white/[0.05] border border-white/12 px-3 py-2 text-[#18211E]"
                />
                <input
                  value={draftOcr.amountText}
                  onChange={(e) => setDraftOcr((p) => ({ ...p, amountText: e.target.value }))}
                  placeholder="টাকার পরিমাণ"
                  className="w-full rounded-xl bg-white/[0.05] border border-white/12 px-3 py-2 text-[#18211E] tabular-nums-bdt"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={draftOcr.dateText}
                    onChange={(e) => setDraftOcr((p) => ({ ...p, dateText: e.target.value }))}
                    placeholder="তারিখ"
                    className="rounded-xl bg-white/[0.05] border border-white/12 px-3 py-2 text-[#18211E]"
                  />
                  <input
                    value={draftOcr.receiptNumber}
                    onChange={(e) => setDraftOcr((p) => ({ ...p, receiptNumber: e.target.value }))}
                    placeholder="রসিদ নম্বর"
                    className="rounded-xl bg-white/[0.05] border border-white/12 px-3 py-2 text-[#18211E]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button onClick={() => setVerifyTarget(null)} className="rounded-xl border border-white/12 px-4 py-2 text-xs text-slate-300 cursor-pointer">
                  বাতিল
                </button>
                <button onClick={saveVerifiedOcr} className="gradient-accent-btn rounded-xl px-4 py-2 text-xs font-bold text-white cursor-pointer">
                  যাচাই ও সেভ করুন
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Preview Modal */}
      <AnimatePresence>
        {preview && (
          <div
            className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setPreview(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              onClick={(e) => e.stopPropagation()}
              className="max-w-3xl w-full glass-card rounded-3xl overflow-hidden border border-white/15"
            >
              {preview.mimeType === 'application/pdf' ? (
                <div className="p-8 text-center space-y-3">
                  <FileText className="h-12 w-12 text-violet-300 mx-auto" />
                  <p className="text-sm font-bold text-[#18211E]">{preview.fileName}</p>
                  <a
                    href={preview.dataUrl}
                    download={preview.fileName}
                    className="inline-block gradient-accent-btn rounded-xl px-5 py-2.5 text-xs font-bold text-white"
                  >
                    PDF ডাউনলোড করুন
                  </a>
                </div>
              ) : (
                <img src={preview.dataUrl} alt={preview.fileName} className="max-h-[75vh] w-full object-contain bg-black" />
              )}
              <div className="p-3 flex items-center justify-between border-t border-white/10">
                <span className="text-xs text-slate-300 truncate">{preview.fileName}</span>
                <button onClick={() => setPreview(null)} className="rounded-lg bg-white/10 p-1.5 text-[#18211E] cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
}
