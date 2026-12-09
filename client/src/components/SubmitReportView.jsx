import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  UploadCloud,
  Camera,
  Aperture,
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
import { CAMPUS_LOCATIONS } from '../config/campusConfig';
import { analyzePreviewImage } from '../api/campusTraceApi';

function getLocalDatetimeValue(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

function canvasToCompressedJpeg(canvas, maxBytes = 500 * 1024) {
  return new Promise((resolve, reject) => {
    const attempt = (quality) => {
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Could not encode snapshot image.'));
            return;
          }
          if (blob.size <= maxBytes || quality <= 0.4) {
            resolve(blob);
          } else {
            attempt(Math.max(0.4, quality - 0.12));
          }
        },
        'image/jpeg',
        quality
      );
    };
    attempt(0.84);
  });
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
  const [isAnalyzingPreview, setIsAnalyzingPreview] = useState(false);
  const [previewAnalysis, setPreviewAnalysis] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  // Live webcam capture state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraNotice, setCameraNotice] = useState('');

  const fileInputRef = useRef(null);
  const cameraFallbackInputRef = useRef(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setCameraStarting(false);
  }, []);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [cameraActive]);

  const handleFile = (file) => {
    if (!file) return;
    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedMimes.includes(file.type)) {
      setErrorMsg('Please upload a JPEG, PNG, or WebP image file.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setErrorMsg('Image exceeds maximum allowed size of 2 MB.');
      return;
    }
    stopCameraStream();
    setErrorMsg('');
    setCameraNotice('');
    setPreviewAnalysis(null);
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

  const handleStartLiveCamera = async () => {
    setErrorMsg('');
    setCameraNotice('');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraNotice('Live browser camera unavailable — opening device camera picker.');
      cameraFallbackInputRef.current?.click();
      return;
    }

    setCameraStarting(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setCameraStarting(false);
    } catch {
      setCameraStarting(false);
      setCameraNotice(
        'Camera permission blocked or no webcam detected — falling back to device camera capture.'
      );
      cameraFallbackInputRef.current?.click();
    }
  };

  const handleCaptureSnapshot = async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const rawW = video.videoWidth || 1280;
    const rawH = video.videoHeight || 720;
    const maxW = 1280;
    const scale = rawW > maxW ? maxW / rawW : 1;
    canvas.width = Math.round(rawW * scale);
    canvas.height = Math.round(rawH * scale);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    try {
      const blob = await canvasToCompressedJpeg(canvas, 500 * 1024);
      const capturedFile = new File([blob], `live-snapshot-${Date.now()}.jpg`, {
        type: 'image/jpeg',
      });
      stopCameraStream();
      handleFile(capturedFile);
    } catch (err) {
      setErrorMsg(err?.message || 'Could not capture snapshot from camera.');
      stopCameraStream();
    }
  };

  const handleAnalyzePreview = async () => {
    if (!selectedFile || isAnalyzingPreview) return;
    setErrorMsg('');
    setIsAnalyzingPreview(true);
    try {
      const preview = await analyzePreviewImage({
        type: reportType.toUpperCase(),
        title: title.trim(),
        description: description.trim(),
        location,
        file: selectedFile,
      });
      setPreviewAnalysis(preview);
      if (!title.trim() && preview?.generatedTitle) {
        setTitle(preview.generatedTitle);
      }
      if (!description.trim() && preview?.generatedDescription) {
        setDescription(preview.generatedDescription);
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Could not analyze image preview.');
    } finally {
      setIsAnalyzingPreview(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!title.trim()) {
      setErrorMsg('Please enter an item title (e.g., "Blue Boat Airdopes 161").');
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
          Upload an image or snap a live photo. Gemini Vision automatically inspects pixels,
          extracts private security markers, and scans for matches.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* STEP 1: Photo Capture Zone (Upload Image + Take Live Photo) */}
        <section className="editorial-card rounded-3xl p-6 sm:p-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-full brand-gradient text-white text-xs font-bold flex items-center justify-center">
                1
              </span>
              <div>
                <h2 className="font-display font-bold text-base text-slate-900">
                  Photo Capture Zone
                </h2>
                <p className="text-xs text-slate-500">
                  Upload a file, drag &amp; drop, or snap a live webcam photo
                </p>
              </div>
            </div>

            {selectedFile ? (
              <button
                type="button"
                onClick={handleAnalyzePreview}
                disabled={isAnalyzingPreview}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-violet-600 hover:bg-violet-700 text-white shadow-xs transition-colors cursor-pointer disabled:opacity-60"
              >
                {isAnalyzingPreview ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Analyzing Pixels...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Auto-Analyze Photo with Vision AI</span>
                  </>
                )}
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-violet-50 text-violet-700 border border-violet-200">
                <Sparkles className="w-3.5 h-3.5" />
                Auto-Analyze Photo with Vision AI
              </span>
            )}
          </div>

          {previewAnalysis && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-2xl bg-violet-50/75 border border-violet-200 px-4 py-3 text-xs text-violet-950 space-y-1.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold">
                  Vision AI Preview: {previewAnalysis.category} · {previewAnalysis.brand} ·{' '}
                  {previewAnalysis.primaryColor}
                </span>
                {previewAnalysis.piiRedacted && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                    PII Redacted
                  </span>
                )}
              </div>
              <p className="text-violet-800">{previewAnalysis.agentSummary}</p>
            </div>
          )}

          {/* Hidden Inputs & Offscreen Canvas */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <input
            ref={cameraFallbackInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="environment"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <canvas ref={canvasRef} className="hidden" />

          {/* Live Webcam Preview Mode */}
          {cameraActive ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-950 overflow-hidden">
              <div className="relative aspect-video max-h-[360px] w-full bg-black flex items-center justify-center">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-xs text-white text-[11px] font-semibold">
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                  Live Camera Ready
                </span>
              </div>
              <div className="p-4 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-slate-500">
                  Center the item clearly in frame, then capture a compressed snapshot (&lt;500 KB).
                </p>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={stopCameraStream}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleCaptureSnapshot}
                    className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-semibold text-white brand-gradient shadow-xs hover:opacity-95 transition-opacity cursor-pointer"
                  >
                    <Aperture className="w-4 h-4" />
                    <span>Capture Snapshot</span>
                  </button>
                </div>
              </div>
            </div>
          ) : imageUrl ? (
            /* Captured / Uploaded Image Preview Card */
            <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row items-center gap-5">
              <div className="w-full sm:w-56 h-40 rounded-xl overflow-hidden border border-slate-200 shrink-0 bg-slate-100">
                <img
                  src={imageUrl}
                  alt="Captured item preview"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex-1 text-center sm:text-left space-y-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-violet-50 text-violet-700 border border-violet-200 text-xs font-semibold">
                  <ImageIcon className="w-3.5 h-3.5" />
                  Photo Ready for Pixel Inspection
                </span>
                <p className="text-sm font-semibold text-slate-900">
                  {selectedFile?.name || 'Attached image'}
                  {selectedFile?.size ? (
                    <span className="ml-2 text-xs font-normal text-slate-500">
                      ({Math.round(selectedFile.size / 1024)} KB)
                    </span>
                  ) : null}
                </p>
                <p className="text-xs text-slate-500">
                  Gemini Vision will extract brand, material, wear marks &amp; hidden markers.
                </p>

                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                  >
                    <UploadCloud className="w-3.5 h-3.5" />
                    Replace Image
                  </button>
                  <button
                    type="button"
                    onClick={handleStartLiveCamera}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-50 hover:bg-sky-100 text-[#0369A1] border border-sky-200 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    Retake Live Photo
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setImageUrl('');
                  setSelectedFile(null);
                  setPreviewAnalysis(null);
                }}
                className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors cursor-pointer self-start sm:self-center"
                aria-label="Remove image"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            /* Empty Drag-and-Drop Zone with Two Clear Action Buttons */
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`rounded-2xl border-2 border-dashed transition-all py-9 px-5 text-center ${
                isDragging
                  ? 'border-[#0369A1] bg-sky-50/70'
                  : 'border-slate-300 bg-slate-50/60 hover:border-[#0369A1]/50'
              }`}
            >
              <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center justify-center mx-auto mb-3 text-[#1E1B4B]">
                <UploadCloud className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-slate-800">
                Drag &amp; drop an item photo here, or choose a capture option
              </p>
              <p className="text-xs text-slate-500 mt-1 mb-5">
                JPEG, PNG, WebP up to 2 MB · Saved securely for real-time matching
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 shadow-xs transition-colors cursor-pointer"
                >
                  <UploadCloud className="w-4 h-4 text-[#1E1B4B]" />
                  <span>Upload Image</span>
                </button>

                <button
                  type="button"
                  onClick={handleStartLiveCamera}
                  disabled={cameraStarting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold text-white brand-gradient shadow-xs hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-65"
                >
                  {cameraStarting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Camera className="w-4 h-4" />
                  )}
                  <span>{cameraStarting ? 'Starting Camera...' : 'Take Live Photo'}</span>
                </button>
              </div>
            </div>
          )}

          {cameraNotice && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2 text-xs text-amber-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-[#F59E0B]" />
              <span>{cameraNotice}</span>
            </div>
          )}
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
            <div
              role="alert"
              aria-live="polite"
              className="flex items-center gap-2 px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Submit Footer */}
          <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              Processed live via Gemini Vision &amp; Spatial-Temporal agents.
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
