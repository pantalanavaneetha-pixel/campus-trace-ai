import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  UploadCloud,
  MapPin,
  Clock,
  Eye,
  Compass,
  ShieldCheck,
  Sparkles,
  X,
  Send,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { CAMPUS_LOCATIONS } from '../data/demoScenarios';
import { ItemVisual } from './ItemIllustrations';

function getLocalDatetimeValue(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

const QUICK_SAMPLES = [
  {
    key: 'dell-charger',
    label: 'Dell Charger',
    title: 'Dell 65W USB-C Charger',
    description: 'Black Dell power brick with coiled USB-C cord and small sticker on corner.',
    location: 'Main Library',
    hiddenDetails: 'Holographic Astronaut Helmet sticker, burnt-orange velcro strap',
  },
  {
    key: 'student-id',
    label: 'Student ID',
    title: 'University Student ID Card',
    description: 'Campus smartcard ID attached to a dark blue woven lanyard.',
    location: 'Academic Block A',
    hiddenDetails: '24/7 Robotics Lab Gold Seal, barcode ending ...92',
  },
  {
    key: 'water-bottle',
    label: 'Blue Bottle',
    title: 'Matte Blue Water Bottle',
    description: '32oz matte cobalt insulated steel bottle with black chug cap.',
    location: 'Sports Complex',
    hiddenDetails: 'White Minimalist Mountain Range decal, lower-left base dent',
  },
];

export function SubmitReportView({ onSubmitReport }) {
  const [reportType, setReportType] = useState('lost');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState(CAMPUS_LOCATIONS[0].name);
  const [subLocation, setSubLocation] = useState('');
  const [timestamp, setTimestamp] = useState(getLocalDatetimeValue());
  const [hiddenDetails, setHiddenDetails] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [illustrationKey, setIllustrationKey] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const fileInputRef = useRef(null);

  const handleFile = (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please upload a valid image file (PNG, JPG, WebP, SVG).');
      return;
    }
    setErrorMsg('');
    setSelectedFile(file);
    const reader = new FileReader();
    reader.onload = (e) => {
      setImageUrl(e.target?.result || '');
      setIllustrationKey('');
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    handleFile(file);
  };

  const applySample = (sample) => {
    setIllustrationKey(sample.key);
    setImageUrl('');
    setSelectedFile(null);
    setTitle(sample.title);
    setDescription(sample.description);
    setLocation(sample.location);
    if (reportType === 'found') {
      setHiddenDetails(sample.hiddenDetails);
    }
    setErrorMsg('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!title.trim() || !description.trim()) {
      setErrorMsg('Please provide both an item name and a short description.');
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
        subLocation: subLocation.trim() || 'Main Entrance Zone',
        timestamp: new Date(timestamp).toISOString(),
        privateNote: reportType === 'found' ? hiddenDetails.trim() : '',
        file: selectedFile,
        previewUrl: imageUrl || undefined,
        illustrationKey: illustrationKey || undefined,
      });
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to dispatch report to agent server.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.25 }}
      className="max-w-6xl mx-auto px-4 sm:px-6 py-6"
    >
      {/* Hero Header */}
      <div className="mb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200 mb-2">
            <Sparkles className="w-3.5 h-3.5 text-[#0284C7]" />
            Intake &amp; Beacon Registration
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Submit a Campus <span className="brand-gradient-text">Lost or Found</span> Beacon
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Drop a photo or vector sample, pinpoint the campus zone, and dispatch our 3-agent
            pipeline to match &amp; verify ownership automatically.
          </p>
        </div>

        {/* Lost / Found Animated Toggle */}
        <div className="inline-flex p-1.5 rounded-2xl glass-beacon self-start md:self-auto">
          {['lost', 'found'].map((mode) => {
            const active = reportType === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => setReportType(mode)}
                className={`relative px-5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                  active ? 'text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="reportTypePill"
                    transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                    className={`absolute inset-0 rounded-xl shadow-sm ${
                      mode === 'lost'
                        ? 'brand-gradient'
                        : 'bg-gradient-to-r from-emerald-600 to-teal-500'
                    }`}
                  />
                )}
                <span className="relative z-10 flex items-center gap-2">
                  {mode === 'lost' ? 'I Lost Something' : 'I Found Something'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Form Card */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-8 glass-beacon rounded-3xl p-5 sm:p-7 space-y-6"
        >
          {/* Drag-and-Drop Image Card */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-semibold text-slate-800">
                Item Photo / Visual Capture
              </label>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] text-slate-500 mr-1">Quick test sample:</span>
                {QUICK_SAMPLES.map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => applySample(s)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                      illustrationKey === s.key
                        ? 'bg-indigo-50 border-indigo-300 text-indigo-800'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-sky-300 hover:text-sky-700'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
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
                  ? 'border-[#0284C7] bg-sky-50/70 scale-[1.005]'
                  : 'border-slate-300/90 bg-white/60 hover:border-indigo-400 hover:bg-indigo-50/25'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFile(e.target.files?.[0])}
              />

              {imageUrl || illustrationKey ? (
                <div className="p-4 flex flex-col sm:flex-row items-center gap-5">
                  <div className="w-40 h-28 rounded-xl overflow-hidden border border-slate-200 shadow-sm shrink-0 bg-white">
                    <ItemVisual
                      item={{
                        title: title || 'Uploaded preview',
                        imageUrl,
                        illustrationKey,
                        showHiddenMarkers: true,
                      }}
                    />
                  </div>
                  <div className="flex-1 text-center sm:text-left">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-violet-50 text-violet-700 border border-violet-200 text-xs font-semibold mb-1.5">
                      <Eye className="w-3.5 h-3.5" />
                      Ready for Vision Extraction
                    </div>
                    <p className="text-sm font-medium text-slate-800">
                      {imageUrl ? 'Custom image loaded' : `Vector sample loaded (${illustrationKey})`}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Click anywhere or drop another image to replace
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setImageUrl('');
                      setSelectedFile(null);
                      setIllustrationKey('');
                    }}
                    className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors cursor-pointer"
                    title="Clear image"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="py-8 px-4 flex flex-col items-center justify-center text-center">
                  <div className="w-12 h-12 rounded-2xl brand-gradient-soft flex items-center justify-center mb-3 border border-indigo-100">
                    <UploadCloud className="w-6 h-6 text-[#312E81]" />
                  </div>
                  <p className="text-sm font-semibold text-slate-800">
                    Drag &amp; drop an item photo here, or{' '}
                    <span className="text-[#0284C7] underline decoration-sky-300">browse</span>
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Vision Agent isolates distinctive stickers, brand marks &amp; wear patterns
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Title & Description */}
          <div className="space-y-4">
            <div>
              <label htmlFor="item-title" className="block text-sm font-semibold text-slate-800 mb-1.5">
                Item Name
              </label>
              <input
                id="item-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  reportType === 'lost'
                    ? 'e.g., Dell 65W USB-C Laptop Charger'
                    : 'e.g., Matte Blue Hydro Bottle near Patio'
                }
                className="w-full px-4 py-2.5 rounded-xl bg-white/90 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0284C7]/35 focus:border-[#0284C7]"
              />
            </div>

            <div>
              <label htmlFor="item-desc" className="block text-sm font-semibold text-slate-800 mb-1.5">
                Item Description
              </label>
              <textarea
                id="item-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe brand, color, condition, or where it was last placed..."
                className="w-full px-4 py-2.5 rounded-xl bg-white/90 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0284C7]/35 focus:border-[#0284C7] resize-none"
              />
            </div>
          </div>

          {/* Location Dropdown & Timestamp Picker */}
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
                className="w-full px-4 py-2.5 rounded-xl bg-white/90 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0284C7]/35 focus:border-[#0284C7]"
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
                <label htmlFor="item-time" className="text-sm font-semibold text-slate-800 inline-flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-[#0284C7]" />
                  Timestamp
                </label>
                <button
                  type="button"
                  onClick={() => setTimestamp(getLocalDatetimeValue())}
                  className="text-[11px] font-semibold text-[#0284C7] hover:underline cursor-pointer"
                >
                  Set to Now
                </button>
              </div>
              <input
                id="item-time"
                type="datetime-local"
                value={timestamp}
                onChange={(e) => setTimestamp(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-white/90 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0284C7]/35 focus:border-[#0284C7]"
              />
            </div>
          </div>

          {/* Sub-location + Optional Hidden Security Detail (Found mode) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="sub-loc" className="block text-sm font-semibold text-slate-800 mb-1.5">
                Room / Floor Detail <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <input
                id="sub-loc"
                type="text"
                value={subLocation}
                onChange={(e) => setSubLocation(e.target.value)}
                placeholder="e.g., 2nd Floor Quiet Zone"
                className="w-full px-4 py-2.5 rounded-xl bg-white/90 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0284C7]/35 focus:border-[#0284C7]"
              />
            </div>

            <AnimatePresence>
              {reportType === 'found' && (
                <motion.div
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 8 }}
                >
                  <label htmlFor="hidden-detail" className="block text-sm font-semibold text-emerald-800 mb-1.5">
                    Hidden Security Detail <span className="text-emerald-600 font-normal">(for challenge)</span>
                  </label>
                  <input
                    id="hidden-detail"
                    type="text"
                    value={hiddenDetails}
                    onChange={(e) => setHiddenDetails(e.target.value)}
                    placeholder="e.g., Cat sticker on back, lockscreen wallpaper"
                    className="w-full px-4 py-2.5 rounded-xl bg-emerald-50/50 border border-emerald-200 text-sm text-slate-900 placeholder:text-emerald-600/60 focus:outline-none focus:ring-2 focus:ring-emerald-400/40 focus:border-emerald-500"
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {errorMsg && (
            <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Submit CTA */}
          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-200/70">
            <p className="text-xs text-slate-500">
              Submitting launches real-time multi-agent scanning on the Radar Dashboard.
            </p>
            <motion.button
              whileHover={isSubmitting ? {} : { scale: 1.02 }}
              whileTap={isSubmitting ? {} : { scale: 0.98 }}
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white brand-gradient shadow-lg shadow-indigo-900/20 cursor-pointer disabled:opacity-65 disabled:cursor-wait"
            >
              <Send className={`w-4 h-4 ${isSubmitting ? 'animate-pulse' : ''}`} />
              <span>
                {isSubmitting
                  ? 'Running 4-Agent Gemini Pipeline...'
                  : `Dispatch ${reportType === 'lost' ? 'Lost Beacon' : 'Found Beacon'}`}
              </span>
            </motion.button>
          </div>
        </form>

        {/* Right Side: Multi-Agent Pipeline Preview */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="glass-beacon rounded-3xl p-5 sm:p-6">
            <h2 className="font-display font-bold text-base text-slate-900 mb-1">
              Multi-Agent Pipeline
            </h2>
            <p className="text-xs text-slate-500 mb-5">
              Every beacon passes through three autonomous agents upon submission:
            </p>

            <div className="space-y-4">
              <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-violet-50/70 border border-violet-200/80">
                <div className="w-8 h-8 rounded-xl bg-[#7C3AED] text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Eye className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-violet-900">
                      1. Vision Extraction
                    </h3>
                  </div>
                  <p className="text-xs text-violet-800/80 mt-1 leading-relaxed">
                    Extracts embeddings, brand tags, and isolates private verification details
                    (stickers, scratches, lockscreens).
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-amber-50/75 border border-amber-200/80">
                <div className="w-8 h-8 rounded-xl bg-[#F59E0B] text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Compass className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-amber-900">
                    2. Spatial-Temporal Matching
                  </h3>
                  <p className="text-xs text-amber-800/80 mt-1 leading-relaxed">
                    Computes campus graph walking times &amp; timestamp overlaps across all 5
                    campus hubs.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-emerald-50/75 border border-emerald-200/80">
                <div className="w-8 h-8 rounded-xl bg-[#10B981] text-white flex items-center justify-center shrink-0 shadow-sm">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-900">
                    3. Ownership &amp; Handoff
                  </h3>
                  <p className="text-xs text-emerald-800/80 mt-1 leading-relaxed">
                    Generates a 2–3 question hidden-marker security gate and seals smart-locker
                    coordinates until passed.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-200/70 flex items-center gap-2 text-xs text-slate-600">
              <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
              <span>Privacy-first: PII &amp; hidden markers stay concealed from public feeds.</span>
            </div>
          </div>
        </aside>
      </div>
    </motion.div>
  );
}
