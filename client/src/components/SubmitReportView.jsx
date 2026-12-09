import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  UploadCloud,
  MapPin,
  Clock,
  Sparkles,
  X,
  Send,
  AlertCircle,
  Lock,
  Loader2,
  Image as ImageIcon,
} from 'lucide-react';
import { CAMPUS_LOCATIONS } from '../data/demoScenarios';

function getLocalDatetimeValue(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function SubmitReportView({ onSubmitReport }) {
  const [reportType, setReportType] = useState('lost');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState(CAMPUS_LOCATIONS[0].name);
  const [timestamp, setTimestamp] = useState(getLocalDatetimeValue());
  const [privateNote, setPrivateNote] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const fileInputRef = useRef(null);

  const handleFile = (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please upload a valid image file (PNG, JPG, WebP, GIF).');
      return;
    }
    setErrorMsg('');
    setSelectedFile(file);
    const reader = new FileReader();
    reader.onload = (e) => {
      setImageUrl(e.target?.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    handleFile(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!selectedFile && (!title.trim() || !description.trim())) {
      setErrorMsg('Please upload a photo or provide both an item title and description.');
      return;
    }

    setErrorMsg('');
    setIsSubmitting(true);
    try {
      await onSubmitReport({
        type: reportType.toUpperCase(),
        title: title.trim(),
        description: description.trim(),
        location,
        timestamp: new Date(timestamp).toISOString(),
        privateNote: reportType === 'found' ? privateNote.trim() : '',
        file: selectedFile,
        previewUrl: imageUrl || undefined,
      });
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to submit report to Gemini backend.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.2 }}
      className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8"
    >
      {/* Editorial Header */}
      <div className="mb-7">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-[#1E1B4B] border border-indigo-200 mb-2.5">
          <Sparkles className="w-3.5 h-3.5 text-[#0369A1]" />
          Multimodal Intake
        </span>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
          Report a <span className="brand-gradient-text">Lost or Found</span> Item
        </h1>
        <p className="text-sm text-slate-600 mt-1.5">
          Upload a clear photo and campus details. Gemini Vision automatically inspects pixels,
          extracts private security markers, and scans for matches.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* STEP 1: Large Interactive Photo Upload Zone */}
        <section className="editorial-card rounded-3xl p-6 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-full brand-gradient text-white text-xs font-bold flex items-center justify-center">
                1
              </span>
              <div>
                <h2 className="font-display font-bold text-base text-slate-900">
                  Item Photo Upload
                </h2>
                <p className="text-xs text-slate-500">
                  Optional if typing full details, or upload alone to auto-generate title &amp; tags
                </p>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-violet-50 text-violet-700 border border-violet-200">
              <Sparkles className="w-3.5 h-3.5" />
              Auto-Analyze Photo with Vision AI
            </span>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`relative rounded-2xl border-2 border-dashed transition-all cursor-pointer overflow-hidden ${
              isDragging
                ? 'border-[#0369A1] bg-sky-50/70'
                : 'border-slate-300 bg-slate-50/70 hover:border-[#0369A1]/60 hover:bg-slate-50'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />

            {imageUrl ? (
              <div className="p-5 flex flex-col sm:flex-row items-center gap-5 bg-white">
                <div className="w-full sm:w-56 h-40 rounded-xl overflow-hidden border border-slate-200 shrink-0 bg-slate-100">
                  <img
                    src={imageUrl}
                    alt="Uploaded item preview"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 text-center sm:text-left space-y-1.5">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-violet-50 text-violet-700 border border-violet-200 text-xs font-semibold">
                    <ImageIcon className="w-3.5 h-3.5" />
                    Photo Ready for Pixel Inspection
                  </span>
                  <p className="text-sm font-semibold text-slate-900">
                    {selectedFile?.name || 'Attached image'}
                  </p>
                  <p className="text-xs text-slate-500">
                    Gemini Vision will extract brand, material, wear marks &amp; hidden markers.
                  </p>
                  <p className="text-[11px] text-[#0369A1] font-medium pt-1">
                    Click anywhere to swap photo
                  </p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setImageUrl('');
                    setSelectedFile(null);
                  }}
                  className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors cursor-pointer"
                  aria-label="Remove image"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="py-11 px-4 flex flex-col items-center justify-center text-center">
                <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center justify-center mb-3 text-[#1E1B4B]">
                  <UploadCloud className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-slate-800">
                  Drag &amp; drop a photo here, or{' '}
                  <span className="text-[#0369A1] underline decoration-sky-300">
                    choose a file
                  </span>
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  PNG, JPG, WebP up to 5 MB · Saved securely for real-time matching
                </p>
              </div>
            )}
          </div>
        </section>

        {/* STEP 2: Structured Item Details */}
        <section className="editorial-card rounded-3xl p-6 sm:p-7 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-full brand-gradient text-white text-xs font-bold flex items-center justify-center">
                2
              </span>
              <div>
                <h2 className="font-display font-bold text-base text-slate-900">
                  Structured Report Details
                </h2>
                <p className="text-xs text-slate-500">
                  Select report type, campus zone, and timestamp
                </p>
              </div>
            </div>

            {/* Lost vs Found Segmented Pill */}
            <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200 self-start sm:self-auto">
              {[
                { id: 'lost', label: 'I Lost an Item' },
                { id: 'found', label: 'I Found an Item' },
              ].map((mode) => {
                const active = reportType === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setReportType(mode.id)}
                    className={`relative px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      active ? 'text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="submitSegmentedPill"
                        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                        className={`absolute inset-0 rounded-lg shadow-xs ${
                          mode.id === 'lost'
                            ? 'brand-gradient'
                            : 'bg-emerald-600'
                        }`}
                      />
                    )}
                    <span className="relative z-10">{mode.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Title & Description */}
          <div className="space-y-4">
            <div>
              <label htmlFor="item-title" className="block text-sm font-semibold text-slate-800 mb-1.5">
                Item Title{' '}
                {selectedFile && (
                  <span className="text-xs font-normal text-violet-700">
                    (Optional — Vision AI can auto-title from your photo)
                  </span>
                )}
              </label>
              <input
                id="item-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  selectedFile
                    ? 'Leave blank to auto-identify from photo, or enter title...'
                    : 'e.g., Dell 65W USB-C Laptop Charger'
                }
                className="w-full px-4 py-2.5 rounded-xl bg-slate-50/70 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#0369A1]/20 focus:border-[#0369A1]"
              />
            </div>

            <div>
              <label htmlFor="item-desc" className="block text-sm font-semibold text-slate-800 mb-1.5">
                Description{' '}
                {selectedFile && (
                  <span className="text-xs font-normal text-violet-700">
                    (Optional with photo)
                  </span>
                )}
              </label>
              <textarea
                id="item-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe appearance, condition, or exactly where you lost/found it..."
                className="w-full px-4 py-2.5 rounded-xl bg-slate-50/70 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#0369A1]/20 focus:border-[#0369A1] resize-none"
              />
            </div>
          </div>

          {/* Campus Location & Date/Time */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="campus-loc" className="block text-sm font-semibold text-slate-800 mb-1.5">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#F59E0B]" />
                  Campus Location
                </span>
              </label>
              <select
                id="campus-loc"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-slate-50/70 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#0369A1]/20 focus:border-[#0369A1]"
              >
                {CAMPUS_LOCATIONS.map((loc) => (
                  <option key={loc.name} value={loc.name}>
                    {loc.name} — {loc.zone}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="item-time"
                  className="text-sm font-semibold text-slate-800 inline-flex items-center gap-1.5"
                >
                  <Clock className="w-4 h-4 text-[#0369A1]" />
                  Date &amp; Time
                </label>
                <button
                  type="button"
                  onClick={() => setTimestamp(getLocalDatetimeValue())}
                  className="text-xs font-semibold text-[#0369A1] hover:underline cursor-pointer"
                >
                  Set to Now
                </button>
              </div>
              <input
                id="item-time"
                type="datetime-local"
                value={timestamp}
                onChange={(e) => setTimestamp(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-slate-50/70 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#0369A1]/20 focus:border-[#0369A1]"
              />
            </div>
          </div>

          {/* Dedicated Private Security Detail for Found items */}
          <AnimatePresence>
            {reportType === 'found' && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-4 space-y-2">
                  <label
                    htmlFor="private-detail"
                    className="flex items-center gap-2 text-sm font-semibold text-emerald-950"
                  >
                    <Lock className="w-4 h-4 text-[#10B981]" />
                    Private Security Detail (Hidden from Public)
                  </label>
                  <p className="text-xs text-emerald-800/80">
                    Add a detail only the true owner would recognize (e.g., lockscreen wallpaper,
                    sticker on back, engraving, strap color). Never shown on the public feed.
                  </p>
                  <input
                    id="private-detail"
                    type="text"
                    value={privateNote}
                    onChange={(e) => setPrivateNote(e.target.value)}
                    placeholder="e.g., Orange velcro cable tie & astronaut sticker on top-right corner"
                    className="w-full px-4 py-2.5 rounded-xl bg-white border border-emerald-200 text-sm text-slate-900 placeholder:text-emerald-700/50 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500"
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {errorMsg && (
            <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Submit Footer */}
          <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              Processed live via Gemini 2.5 Flash Vision &amp; Spatial-Temporal agents.
            </p>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white brand-gradient shadow-sm hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-65 disabled:cursor-wait"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Analyzing &amp; Matching...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>
                    Submit {reportType === 'lost' ? 'Lost' : 'Found'} Report
                  </span>
                </>
              )}
            </button>
          </div>
        </section>
      </form>
    </motion.div>
  );
}
