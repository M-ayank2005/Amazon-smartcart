'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, X, Loader2, Upload, Link as LinkIcon, Sparkles, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useSearch } from '@/context/SearchContext';
import { getOwnerSessionId } from '@/types/smartcart';

const API = `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}`;
const MAX_DIM = 1024; // max image dimension sent to backend
const JPEG_QUALITY = 0.8;
const MAX_FILE_BYTES = 12 * 1024 * 1024; // 12MB raw upload guard (resized before send)

type Mode = 'upload' | 'camera' | 'url';

const STATUS_STEPS = [
  'Analyzing image…',
  'Detecting shoppable objects…',
  'Estimating market price ranges…',
  'Building SmartCart options…',
];

/** Resize/compress an image source (File or data/remote URL) to a JPEG data URL. */
function resizeToJpeg(src: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      let { width, height } = img;
      if (width > height && width > MAX_DIM) {
        height = Math.round((height * MAX_DIM) / width);
        width = MAX_DIM;
      } else if (height >= width && height > MAX_DIM) {
        width = Math.round((width * MAX_DIM) / height);
        height = MAX_DIM;
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('Canvas not supported'));
      ctx.drawImage(img, 0, 0, width, height);
      try {
        resolve(canvas.toDataURL('image/jpeg', JPEG_QUALITY));
      } catch {
        reject(new Error('Could not process this image (it may be cross-origin protected).'));
      }
    };
    img.onerror = () => reject(new Error('Could not load this image.'));
    img.src = src;
  });
}

function dataUrlToBase64(dataUrl: string): string {
  return dataUrl.replace(/^data:[^;]+;base64,/, '');
}

export default function VisualSearchModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { setSmartCartResponse, setSearchQuery } = useSearch();

  const [mode, setMode] = useState<Mode>('upload');
  const [imageUrl, setImageUrl] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null); // data URL of resized upload/capture
  const [isSearching, setIsSearching] = useState(false);
  const [statusStep, setStatusStep] = useState(0);
  const [error, setError] = useState('');

  // Camera
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const statusTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Cleanup helpers ──
  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraActive(false);
  };

  // Stop camera + timers whenever the modal closes or unmounts.
  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      if (statusTimer.current) clearInterval(statusTimer.current);
      statusTimer.current = null;
    }
    return () => {
      stopCamera();
      if (statusTimer.current) clearInterval(statusTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Stop camera when switching away from camera mode.
  useEffect(() => {
    if (mode !== 'camera') stopCamera();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // ── Upload ──
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    if (!file.type.startsWith('image/')) {
      setError('Please choose an image file.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError('That image is too large. Please pick one under 12MB.');
      return;
    }
    try {
      const objectUrl = URL.createObjectURL(file);
      const resized = await resizeToJpeg(objectUrl);
      URL.revokeObjectURL(objectUrl);
      setPreviewUrl(resized);
    } catch (err: any) {
      setError(err?.message || 'Could not read that image.');
    }
  };

  // ── Camera ──
  const startCamera = async () => {
    setError('');
    setPreviewUrl(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setCameraActive(true);
      // Assign after render so the <video> exists.
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch (err: any) {
      if (err?.name === 'NotAllowedError' || err?.name === 'SecurityError') {
        setError('Camera permission was denied. Allow camera access or use Upload / URL instead.');
      } else if (err?.name === 'NotFoundError') {
        setError('No camera was found on this device. Try Upload or URL instead.');
      } else {
        setError('Could not start the camera. Try Upload or URL instead.');
      }
      stopCamera();
    }
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video) return;
    const w = video.videoWidth;
    const h = video.videoHeight;
    if (!w || !h) return;
    const canvas = document.createElement('canvas');
    let cw = w;
    let ch = h;
    if (w > h && w > MAX_DIM) {
      ch = Math.round((h * MAX_DIM) / w);
      cw = MAX_DIM;
    } else if (h >= w && h > MAX_DIM) {
      cw = Math.round((w * MAX_DIM) / h);
      ch = MAX_DIM;
    }
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, cw, ch);
    const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
    setPreviewUrl(dataUrl);
    stopCamera(); // release tracks immediately after capture
  };

  // ── Submit ──
  const beginStatusCycle = () => {
    setStatusStep(0);
    if (statusTimer.current) clearInterval(statusTimer.current);
    statusTimer.current = setInterval(() => {
      setStatusStep((s) => Math.min(s + 1, STATUS_STEPS.length - 1));
    }, 1400);
  };

  const finishStatusCycle = () => {
    if (statusTimer.current) clearInterval(statusTimer.current);
    statusTimer.current = null;
  };

  const postVisualSearch = async (body: Record<string, unknown>) => {
    setIsSearching(true);
    setError('');
    beginStatusCycle();
    try {
      const response = await fetch(`${API}/api/ai/visual-search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...body, ownerSessionId: getOwnerSessionId() }),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data?.error || 'Visual search failed. Please try another image.');
        return;
      }

      if (Array.isArray(data.generatedCarts) && data.generatedCarts.length > 0) {
        setSearchQuery(`Visual SmartCart: ${data.detectedGoal || 'Detected items'}`);
        setSmartCartResponse(data);
        onClose();
        return;
      }

      // Objects detected but nothing in catalog → show the agent's explanation.
      if (Array.isArray(data.warnings) && data.warnings.length > 0) {
        setError(data.warnings[0]);
      } else {
        setError('No matching products were found for this image. Try a different one.');
      }
    } catch (err) {
      console.error(err);
      setError('Failed to reach the visual search service. Please try again.');
    } finally {
      finishStatusCycle();
      setIsSearching(false);
    }
  };

  const submitImagePreview = async (source: 'upload' | 'camera') => {
    if (!previewUrl) return;
    await postVisualSearch({
      imageBase64: dataUrlToBase64(previewUrl),
      mimeType: 'image/jpeg',
      source,
    });
  };

  const submitUrl = async () => {
    if (!imageUrl.trim()) return;
    await postVisualSearch({ imageUrl: imageUrl.trim(), source: 'url' });
  };

  // ── Render ──
  const TabButton = ({ value, icon, label }: { value: Mode; icon: React.ReactNode; label: string }) => (
    <button
      onClick={() => { setMode(value); setError(''); }}
      disabled={isSearching}
      aria-pressed={mode === value}
      className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-[13px] font-medium border-b-2 transition-colors disabled:opacity-50 ${
        mode === value ? 'border-[#FF9900] text-[#0F1111]' : 'border-transparent text-[#565959] hover:text-[#0F1111]'
      }`}
    >
      {icon} {label}
    </button>
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/60"
          />
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            className="bg-white rounded-lg shadow-2xl z-10 w-full max-w-lg overflow-hidden"
          >
            {/* Header */}
            <div className="bg-[#232F3E] text-white px-5 py-4 flex justify-between items-center">
              <h2 className="text-[17px] font-bold flex items-center gap-2">
                <Camera className="h-5 w-5 text-[#FF9900]" />
                Visual SmartCart — Powered by AI
              </h2>
              <button onClick={onClose} aria-label="Close visual search" className="p-1 hover:bg-white/10 rounded transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-gray-200">
              <TabButton value="upload" icon={<Upload className="h-4 w-4" />} label="Upload" />
              <TabButton value="camera" icon={<Camera className="h-4 w-4" />} label="Camera" />
              <TabButton value="url" icon={<LinkIcon className="h-4 w-4" />} label="Image URL" />
            </div>

            <div className="p-6 text-[#0F1111]">
              {/* Analyzing overlay */}
              {isSearching ? (
                <div className="flex flex-col items-center justify-center py-10">
                  <Loader2 className="animate-spin h-9 w-9 text-[#FF9900] mb-4" />
                  <p className="text-[15px] font-bold mb-1">{STATUS_STEPS[statusStep]}</p>
                  <p className="text-[12px] text-[#565959]">SmartCart AI is shopping the scene for you</p>
                </div>
              ) : (
                <>
                  {/* UPLOAD */}
                  {mode === 'upload' && (
                    <div>
                      {previewUrl ? (
                        <div className="flex flex-col items-center">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={previewUrl} alt="Selected preview" className="max-h-56 rounded-md border border-gray-200 object-contain mb-4" />
                          <div className="flex gap-2 w-full">
                            <button
                              onClick={() => setPreviewUrl(null)}
                              className="flex-1 flex items-center justify-center gap-1.5 bg-white border border-[#D5D9D9] hover:bg-gray-50 text-[#0F1111] text-[13px] font-medium py-2 rounded-full transition-colors"
                            >
                              <RefreshCw className="h-4 w-4" /> Choose another
                            </button>
                            <button
                              onClick={() => submitImagePreview('upload')}
                              className="flex-1 flex items-center justify-center gap-1.5 bg-[#FFD814] hover:bg-[#F7CA00] text-[#0F1111] text-[13px] font-medium py-2 rounded-full border border-[#FCD200] shadow-sm transition-colors"
                            >
                              <Sparkles className="h-4 w-4" /> Build SmartCart
                            </button>
                          </div>
                        </div>
                      ) : (
                        <label className="flex flex-col items-center justify-center border-2 border-dashed border-[#D5D9D9] rounded-lg py-12 cursor-pointer hover:border-[#FF9900] hover:bg-[#FFFBF3] transition-colors">
                          <Upload className="h-8 w-8 text-[#FF9900] mb-2" />
                          <span className="text-[14px] font-medium">Click to upload an image</span>
                          <span className="text-[12px] text-[#565959] mt-1">Room, desk, or product photo (JPG/PNG)</span>
                          <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                        </label>
                      )}
                    </div>
                  )}

                  {/* CAMERA */}
                  {mode === 'camera' && (
                    <div className="flex flex-col items-center">
                      {previewUrl ? (
                        <>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={previewUrl} alt="Captured preview" className="max-h-56 rounded-md border border-gray-200 object-contain mb-4" />
                          <div className="flex gap-2 w-full">
                            <button
                              onClick={() => { setPreviewUrl(null); startCamera(); }}
                              className="flex-1 flex items-center justify-center gap-1.5 bg-white border border-[#D5D9D9] hover:bg-gray-50 text-[#0F1111] text-[13px] font-medium py-2 rounded-full transition-colors"
                            >
                              <RefreshCw className="h-4 w-4" /> Retake
                            </button>
                            <button
                              onClick={() => submitImagePreview('camera')}
                              className="flex-1 flex items-center justify-center gap-1.5 bg-[#FFD814] hover:bg-[#F7CA00] text-[#0F1111] text-[13px] font-medium py-2 rounded-full border border-[#FCD200] shadow-sm transition-colors"
                            >
                              <Sparkles className="h-4 w-4" /> Build SmartCart
                            </button>
                          </div>
                        </>
                      ) : cameraActive ? (
                        <>
                          <video ref={videoRef} playsInline muted className="w-full max-h-64 rounded-md border border-gray-200 bg-black mb-4 object-contain" />
                          <div className="flex gap-2 w-full">
                            <button
                              onClick={stopCamera}
                              className="flex-1 bg-white border border-[#D5D9D9] hover:bg-gray-50 text-[#0F1111] text-[13px] font-medium py-2 rounded-full transition-colors"
                            >
                              Stop
                            </button>
                            <button
                              onClick={capturePhoto}
                              className="flex-1 flex items-center justify-center gap-1.5 bg-[#FFD814] hover:bg-[#F7CA00] text-[#0F1111] text-[13px] font-medium py-2 rounded-full border border-[#FCD200] shadow-sm transition-colors"
                            >
                              <Camera className="h-4 w-4" /> Capture
                            </button>
                          </div>
                        </>
                      ) : (
                        <button
                          onClick={startCamera}
                          className="flex flex-col items-center justify-center border-2 border-dashed border-[#D5D9D9] rounded-lg py-12 w-full cursor-pointer hover:border-[#FF9900] hover:bg-[#FFFBF3] transition-colors"
                        >
                          <Camera className="h-8 w-8 text-[#FF9900] mb-2" />
                          <span className="text-[14px] font-medium">Open camera</span>
                          <span className="text-[12px] text-[#565959] mt-1">Capture a scene to shop it</span>
                        </button>
                      )}
                    </div>
                  )}

                  {/* URL */}
                  {mode === 'url' && (
                    <div>
                      <label className="block text-[13px] font-bold mb-1.5">Paste an image URL</label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={imageUrl}
                          onChange={(e) => setImageUrl(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && submitUrl()}
                          placeholder="https://example.com/room.jpg"
                          className="flex-1 text-[13px] px-3 py-2 border border-[#D5D9D9] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FF9900] focus:border-[#FF9900] shadow-sm"
                        />
                        <button
                          onClick={submitUrl}
                          disabled={!imageUrl.trim()}
                          className="bg-[#FFD814] hover:bg-[#F7CA00] disabled:opacity-50 text-[#0F1111] text-[13px] font-medium px-5 py-2 rounded-md border border-[#FCD200] shadow-sm transition-colors flex items-center gap-1"
                        >
                          <Sparkles className="h-4 w-4" /> Search
                        </button>
                      </div>

                      {/* Demo images */}
                      <div className="relative my-5">
                        <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-200" /></div>
                        <div className="relative flex justify-center text-[12px]"><span className="px-3 bg-white text-gray-500">or try a demo</span></div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        {[
                          { title: 'Gaming Setup', url: 'https://images.unsplash.com/photo-1616588589676-62b3bd4ff6d2?w=500' },
                          { title: 'Study Desk', url: 'https://images.unsplash.com/photo-1497032628192-86f99bcd76bc?w=500' },
                        ].map((demo, i) => (
                          <button
                            key={i}
                            onClick={() => { setImageUrl(demo.url); postVisualSearch({ imageUrl: demo.url, source: 'url' }); }}
                            className="group relative rounded overflow-hidden border border-gray-200 aspect-video hover:border-[#FF9900] transition-colors"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={demo.url} alt={demo.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                            <div className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                              <Camera className="text-white h-6 w-6 mb-1" />
                              <span className="text-white font-bold text-[13px]">{demo.title}</span>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Error */}
                  {error && (
                    <div className="text-[13px] text-[#CC0C39] bg-red-50 border border-red-100 px-3 py-2 rounded mt-4">
                      {error}
                    </div>
                  )}
                </>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
