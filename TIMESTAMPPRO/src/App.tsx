import React, { useState, useEffect, useRef } from 'react';
import { 
  Camera, 
  MapPin, 
  FileText, 
  Sliders, 
  Download, 
  RefreshCw, 
  Upload, 
  Check, 
  Image as ImageIcon,
  Smartphone,
  Info,
  Calendar,
  Briefcase,
  User,
  Building2,
  Lock
} from 'lucide-react';
import { LocationData, OverlayConfig, DocumentationInfo, AppTemplate } from './types';
import MapSection from './components/MapSection';
import { renderTimestampOverlay, formatDate, formatTime } from './utils/canvasRenderer';

// Constant fallback stock construction site image
const DEFAULT_PREVIEW_IMG = "https://images.pexels.com/photos/15532135/pexels-photo-15532135.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=720&w=1280";

// Standard preset text colors for engineering overlays
const TEXT_COLOR_PRESETS = [
  { name: 'Putih Bersih', value: '#ffffff', bg: 'bg-white text-slate-900' },
  { name: 'Kuning Safety', value: '#facc15', bg: 'bg-yellow-400 text-slate-900' },
  { name: 'Sian Terang', value: '#06b6d4', bg: 'bg-cyan-500 text-white' },
  { name: 'Hijau Lime', value: '#22c55e', bg: 'bg-green-500 text-white' },
  { name: 'Oranye Orange', value: '#f97316', bg: 'bg-orange-500 text-white' },
  { name: 'Hitam Kontras', value: '#000000', bg: 'bg-slate-950 text-white border border-slate-700' }
];

export default function App() {
  // --- STATE DEFINITIONS ---
  const [activeTab, setActiveTab] = useState<'kamera' | 'lokasi' | 'branding' | 'overlay'>('kamera');
  const [photoSrc, setPhotoSrc] = useState<string>(DEFAULT_PREVIEW_IMG);
  const [isLiveCamera, setIsLiveCamera] = useState<boolean>(false);
  const [cameraFacing, setCameraFacing] = useState<'environment' | 'user'>('environment');
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  
  // High-res rendered output urls
  const [renderedJpeg, setRenderedJpeg] = useState<string>('');
  const [renderedPng, setRenderedPng] = useState<string>('');
  const [isRendering, setIsRendering] = useState<boolean>(false);
  const [lastRenderTime, setLastRenderTime] = useState<Date>(new Date());
  
  // Custom manual date/time inputs if the user wants to override current date/time
  const [useCustomDateTime, setUseCustomDateTime] = useState<boolean>(false);
  const [customDateVal, setCustomDateValue] = useState<string>(() => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  });
  const [customTimeVal, setCustomTimeValue] = useState<string>("12:00:00");

  // Local state for app data templates
  const [docInfo, setDocInfo] = useState<DocumentationInfo>({
    companyName: "PT. INFRASTRUKTUR INDONESIA",
    projectName: "PEMBANGUNAN JALAN TOL TRAN-SUMATERA SEKSI 3",
    officerName: "BUDI SANTOSO, S.T.",
    jobNotes: "Pemeriksaan berkala sambungan beton kolom penyangga jembatan.",
    docNumber: "DOK-INFRA/2026/02/1004",
    companyLogo: ""
  });

  const [location, setLocation] = useState<LocationData>({
    lat: -6.175392,
    lng: 106.827153,
    fullAddress: "Jl. Medan Merdeka Barat No.1, Gambir, Kecamatan Gambir, Kota Jakarta Pusat, Daerah Khusus Ibukota Jakarta 10110",
    streetName: "Jl. Medan Merdeka Barat No.1",
    city: "Jakarta Pusat",
    province: "DKI Jakarta",
    subdistrict: "Gambir",
    village: "Gambir",
    postalCode: "10110",
    placeName: "Monumen Nasional"
  });

  const [overlay, setOverlay] = useState<OverlayConfig>({
    position: 'bottom-left',
    textColor: '#ffffff',
    fontSize: 18,
    dateFormat: 'DD Month YYYY',
    timeFormat: 'HH:mm:ss',
    showBackground: true,
    backgroundOpacity: 0.65,
    logoScale: 1.0,
    shadowColor: '#000000',
    customTextSize: 'medium'
  });

  const [googleMapsKey, setGoogleMapsKey] = useState<string>("");
  const [mapMode, setMapMode] = useState<'osm' | 'google'>("osm");
  const [downloadSuccessMsg, setDownloadConfirmed] = useState<string>('');

  // Refs
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  // --- LOCALSTORAGE INITIALIZATION ---
  useEffect(() => {
    const savedTemplate = localStorage.getItem('timestamp_pro_template');
    if (savedTemplate) {
      try {
        const parsed: AppTemplate = JSON.parse(savedTemplate);
        if (parsed.documentation) setDocInfo(parsed.documentation);
        if (parsed.location) setLocation(parsed.location);
        if (parsed.overlay) setOverlay(parsed.overlay);
        if (parsed.googleMapsKey !== undefined) setGoogleMapsKey(parsed.googleMapsKey);
        if (parsed.mapMode) setMapMode(parsed.mapMode);
        console.log("Template terakhir berhasil dimuat otomatis!");
      } catch (e) {
        console.error("Gagal mengurai template tersimpan", e);
      }
    }
  }, []);

  // Save template to localStorage upon state change
  const saveTemplate = (
    newDoc: DocumentationInfo, 
    newLoc: LocationData, 
    newOver: OverlayConfig, 
    newKey: string,
    newMode: 'osm' | 'google'
  ) => {
    const template: AppTemplate = {
      documentation: newDoc,
      location: newLoc,
      overlay: newOver,
      googleMapsKey: newKey,
      mapMode: newMode
    };
    localStorage.setItem('timestamp_pro_template', JSON.stringify(template));
  };

  // Triggers immediate save
  useEffect(() => {
    saveTemplate(docInfo, location, overlay, googleMapsKey, mapMode);
  }, [docInfo, location, overlay, googleMapsKey, mapMode]);

  // --- RE-RENDER OVERLAY TIMER & TRIGGER ---
  const activeTimestamp = useCustomDateTime 
    ? new Date(`${customDateVal}T${customTimeVal}`) 
    : lastRenderTime;

  // Render watermarked image whenever inputs or photo changes
  useEffect(() => {
    let active = true;
    const render = async () => {
      if (!photoSrc) return;
      setIsRendering(true);
      try {
        const result = await renderTimestampOverlay(
          photoSrc,
          docInfo,
          location,
          overlay,
          activeTimestamp
        );
        if (active) {
          setRenderedJpeg(result.jpegUrl);
          setRenderedPng(result.pngUrl);
        }
      } catch (err) {
        console.error("Gagal melakukan render watermark overlay", err);
      } finally {
        if (active) {
          setIsRendering(false);
        }
      }
    };

    render();
    return () => {
      active = false;
    };
  }, [photoSrc, docInfo, location, overlay, useCustomDateTime, customDateVal, customTimeVal, lastRenderTime]);

  // Real-time Clock effect (updates watermarked background clock every second if custom override is disabled)
  useEffect(() => {
    if (useCustomDateTime) return;
    
    const interval = setInterval(() => {
      setLastRenderTime(new Date());
    }, 1000);
    
    return () => clearInterval(interval);
  }, [useCustomDateTime]);

  // --- WEBRTC LIVE CAMERA ENGINE ---
  const startCamera = async (facing: 'environment' | 'user' = 'environment') => {
    stopCamera();
    setIsLiveCamera(true);
    
    try {
      const constraints: MediaStreamConstraints = {
        video: {
          facingMode: facing === 'environment' ? { exact: 'environment' } : 'user',
          width: { ideal: 1920 },
          height: { ideal: 1080 }
        },
        audio: false
      };

      // Fallback constraints if exact rear camera is not supported
      const stream = await navigator.mediaDevices.getUserMedia(constraints)
        .catch(async () => {
          return await navigator.mediaDevices.getUserMedia({
            video: { facingMode: facing },
            audio: false
          });
        });

      setCameraStream(stream);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
    } catch (err) {
      console.warn("Gagal mengakses WebRTC camera stream, mengalihkan ke mode sistem pengambil file.", err);
      setIsLiveCamera(false);
      // Fallback triggers native file dialog with camera capture preference
      alert("Browser atau perangkat Anda tidak mengizinkan akses kamera langsung. Silakan gunakan tombol 'Pilih File / Ambil Foto' untuk meluncurkan kamera bawaan HP Anda.");
      triggerNativeCamera();
    }
  };

  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
      setCameraStream(null);
    }
    setIsLiveCamera(false);
  };

  const toggleCameraFacing = () => {
    const nextFacing = cameraFacing === 'environment' ? 'user' : 'environment';
    setCameraFacing(nextFacing);
    if (isLiveCamera) {
      startCamera(nextFacing);
    }
  };

  const capturePhoto = () => {
    if (!videoRef.current) return;
    
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    
    const ctx = canvas.getContext('2d');
    if (ctx) {
      // Flip horizontal if front camera to maintain mirror effect naturally
      if (cameraFacing === 'user') {
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
      
      setPhotoSrc(dataUrl);
      setLastRenderTime(new Date()); // Lock capture moment
    }
    
    stopCamera();
  };

  const triggerNativeCamera = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  // --- IMAGE FILE HANDLERS ---
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      if (event.target?.result) {
        setPhotoSrc(event.target.result as string);
        setLastRenderTime(new Date()); // lock file loaded timestamp
      }
    };
    reader.readAsDataURL(file);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      if (event.target?.result) {
        const base64 = event.target.result as string;
        setDocInfo(prev => ({ ...prev, companyLogo: base64 }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveLogo = () => {
    setDocInfo(prev => ({ ...prev, companyLogo: "" }));
    if (logoInputRef.current) logoInputRef.current.value = "";
  };

  // Reset all states to fresh default demo template
  const handleResetTemplate = () => {
    const confirmReset = window.confirm("Apakah Anda yakin ingin mengembalikan data ke pengaturan pabrik?");
    if (!confirmReset) return;

    const defaultLoc: LocationData = {
      lat: -6.175392,
      lng: 106.827153,
      fullAddress: "Jl. Medan Merdeka Barat No.1, Gambir, Kecamatan Gambir, Kota Jakarta Pusat, Daerah Khusus Ibukota Jakarta 10110",
      streetName: "Jl. Medan Merdeka Barat No.1",
      city: "Jakarta Pusat",
      province: "DKI Jakarta",
      subdistrict: "Gambir",
      village: "Gambir",
      postalCode: "10110",
      placeName: "Monumen Nasional"
    };

    const defaultDoc: DocumentationInfo = {
      companyName: "PT. INFRASTRUKTUR INDONESIA",
      projectName: "PEMBANGUNAN JALAN TOL TRAN-SUMATERA SEKSI 3",
      officerName: "BUDI SANTOSO, S.T.",
      jobNotes: "Pemeriksaan berkala sambungan beton kolom penyangga jembatan.",
      docNumber: "DOK-INFRA/2026/02/1004",
      companyLogo: ""
    };

    const defaultOver: OverlayConfig = {
      position: 'bottom-left',
      textColor: '#ffffff',
      fontSize: 18,
      dateFormat: 'DD Month YYYY',
      timeFormat: 'HH:mm:ss',
      showBackground: true,
      backgroundOpacity: 0.65,
      logoScale: 1.0,
      shadowColor: '#000000',
      customTextSize: 'medium'
    };

    setDocInfo(defaultDoc);
    setLocation(defaultLoc);
    setOverlay(defaultOver);
    setGoogleMapsKey("");
    setMapMode("osm");
    setPhotoSrc(DEFAULT_PREVIEW_IMG);
    setUseCustomDateTime(false);
    
    localStorage.removeItem('timestamp_pro_template');
    alert("Template berhasil dikembalikan ke data sampel default!");
  };

  // --- TRIGGER DOWNLOAD FILE ---
  const downloadFile = (format: 'jpg' | 'png') => {
    const url = format === 'jpg' ? renderedJpeg : renderedPng;
    if (!url) {
      alert("Gambar hasil belum siap. Silakan ambil foto terlebih dahulu.");
      return;
    }

    // Generate neat name: timestamp_pro_PROJECT_NAME_YYYYMMDD_HHMMSS
    const cleanProject = docInfo.projectName.replace(/[^a-zA-Z0-9]/g, '_').substring(0, 15) || "proyek";
    const tsStr = activeTimestamp.toISOString().replace(/[-:T]/g, '').substring(0, 14);
    const filename = `TimestampPro_${cleanProject}_${tsStr}.${format === 'jpg' ? 'jpg' : 'png'}`;

    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    // Show stylish native download confirmation toast
    setDownloadConfirmed(`Berhasil mengunduh foto format ${format.toUpperCase()}!`);
    setTimeout(() => {
      setDownloadConfirmed('');
    }, 4000);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 pb-20 safe-bottom">
      {/* App Dark Header */}
      <header className="sticky top-0 z-40 bg-slate-900/90 backdrop-blur-md border-b border-slate-800 px-4 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" className="w-5 h-5 fill-white">
              <rect width="512" height="512" rx="112" fill="none"/>
              <path d="M 256 120 C 180 120 120 180 120 256 C 120 332 180 392 256 392 C 332 392 392 332 392 256 C 392 180 332 120 256 120 Z M 256 340 C 210 340 172 300 172 256 C 172 212 210 172 256 172 C 302 172 340 212 340 256 C 340 300 302 340 256 340 Z" />
              <path d="M 256 220 L 256 256 L 300 256" stroke="white" strokeWidth="16" strokeLinecap="round" />
            </svg>
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-white flex items-center gap-1.5">
              Timestamp Pro
              <span className="bg-blue-500/10 text-blue-400 text-[9px] font-semibold px-2 py-0.5 rounded border border-blue-500/20">
                PWA v1.0
              </span>
            </h1>
            <p className="text-[10px] text-slate-400">Kamera & Lokasi Konstruksi Profesional</p>
          </div>
        </div>

        {/* Global Reset Settings Button */}
        <button
          onClick={handleResetTemplate}
          className="text-xs font-semibold text-slate-400 hover:text-rose-400 bg-slate-800 hover:bg-rose-950/20 px-3 py-1.5 rounded-lg border border-slate-700/60 transition-colors flex items-center gap-1.5 cursor-pointer"
          title="Reset Semua Setelan Ke Default"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Reset Pabrik</span>
        </button>
      </header>

      {/* Main Container Layout */}
      <main className="max-w-4xl mx-auto w-full px-4 pt-4 flex-1 flex flex-col md:grid md:grid-cols-12 md:gap-6">
        
        {/* LEFT COLUMN: Large Live Canvas Preview & Fast Export */}
        <section className="md:col-span-7 flex flex-col gap-4">
          
          {/* Main Visual Display Block (Camera Viewport OR Rendered Output) */}
          <div className="relative bg-slate-900 rounded-2xl aspect-[4/3] w-full overflow-hidden shadow-2xl border border-slate-800 flex items-center justify-center">
            
            {/* Live Camera Viewport Mode */}
            {isLiveCamera ? (
              <div className="absolute inset-0 w-full h-full flex flex-col bg-black">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className={`w-full h-full object-cover ${cameraFacing === 'user' ? 'scale-x-[-1]' : ''}`}
                />
                
                {/* Real-time Floating Overlay Guide inside camera */}
                <div className="absolute inset-x-0 bottom-16 p-4 pointer-events-none bg-gradient-to-t from-black/80 to-transparent">
                  <div className="bg-slate-900/90 text-white rounded-lg p-2.5 border border-slate-700 max-w-[280px] text-[9px] font-mono shadow-lg">
                    <div className="text-blue-400 font-bold border-b border-slate-700/60 pb-1 mb-1 flex items-center gap-1.5">
                      <Camera className="w-3.5 h-3.5 animate-pulse" />
                      LIVE CAMERA OVERLAY GUIDE
                    </div>
                    <div>PERSH: {docInfo.companyName || '-'}</div>
                    <div>PROYEK: {docInfo.projectName ? docInfo.projectName.substring(0, 22) + '...' : '-'}</div>
                    <div>PETUGAS: {docInfo.officerName || '-'}</div>
                    <div className="text-rose-400 font-bold">LAT: {location.lat.toFixed(6)} | LNG: {location.lng.toFixed(6)}</div>
                  </div>
                </div>

                {/* Live Camera controls */}
                <div className="absolute bottom-4 inset-x-0 flex items-center justify-center gap-4 px-4">
                  <button
                    onClick={toggleCameraFacing}
                    className="bg-slate-800/85 hover:bg-slate-700 text-slate-100 p-3 rounded-full border border-slate-700 shadow-xl active:scale-90 transition-all cursor-pointer"
                    title="Ubah Kamera Depan/Belakang"
                  >
                    <RefreshCw className="w-5 h-5" />
                  </button>
                  
                  <button
                    onClick={capturePhoto}
                    className="bg-red-600 hover:bg-red-500 text-white p-5 rounded-full shadow-2xl border-4 border-white active:scale-95 transition-all cursor-pointer flex items-center justify-center"
                    title="Ambil Foto Sekarang"
                  >
                    <div className="w-4 h-4 bg-white rounded-full"></div>
                  </button>

                  <button
                    onClick={stopCamera}
                    className="bg-slate-800/85 hover:bg-slate-700 text-rose-400 p-3 rounded-full border border-slate-700 shadow-xl active:scale-90 transition-all cursor-pointer text-xs font-bold"
                  >
                    Batal
                  </button>
                </div>
              </div>
            ) : (
              /* High-fidelity Watermarked Photo Viewport */
              <div className="absolute inset-0 w-full h-full bg-slate-950 flex items-center justify-center">
                {isRendering && (
                  <div className="absolute inset-0 bg-slate-900/65 backdrop-blur-sm flex flex-col items-center justify-center gap-3 z-30">
                    <RefreshCw className="w-8 h-8 text-blue-500 animate-spin" />
                    <p className="text-xs text-slate-300 font-medium">Merender tanda air...</p>
                  </div>
                )}
                
                {renderedJpeg ? (
                  <img 
                    src={renderedJpeg} 
                    alt="Watermarked Preview" 
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="text-center text-slate-500 p-6 space-y-2">
                    <ImageIcon className="w-12 h-12 text-slate-600 mx-auto animate-pulse" />
                    <p className="text-sm font-semibold">Gagal memuat preview gambar</p>
                    <p className="text-xs text-slate-400">Silakan muat ulang atau pilih foto baru.</p>
                  </div>
                )}

                {/* Floating Corner Badges & Quick Photo Switcher */}
                <div className="absolute top-3 left-3 bg-slate-900/80 backdrop-blur-md px-2.5 py-1 rounded-full text-[10px] text-slate-300 border border-slate-700/80 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
                  <span>{photoSrc === DEFAULT_PREVIEW_IMG ? "Mode Demo" : "Foto Terunggah"}</span>
                </div>

                <div className="absolute top-3 right-3 flex items-center gap-1.5">
                  {/* File Upload Selector Hidden */}
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                  {/* Native Mobile Camera Uploader Trigger (iOS/Android Native Camera) */}
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Quick Action Photo Triggers */}
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => startCamera(cameraFacing)}
              className="bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 px-4 rounded-xl text-xs flex items-center justify-center gap-2 active:scale-95 transition-all shadow-lg cursor-pointer"
            >
              <Camera className="w-4 h-4 shrink-0" />
              KAMERA LIVE DEVICE
            </button>
            
            <button
              onClick={triggerNativeCamera}
              className="bg-slate-800 hover:bg-slate-750 text-slate-200 font-bold py-3 px-4 rounded-xl text-xs flex items-center justify-center gap-2 border border-slate-700 active:scale-95 transition-all cursor-pointer"
            >
              <Upload className="w-4 h-4 shrink-0 text-blue-400" />
              GALERI ATAU FILE HP
            </button>
          </div>

          {/* Export Action Card with Quality selector */}
          <div className="bg-slate-900 rounded-2xl p-4 border border-slate-800 shadow-xl space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <Sliders className="w-4 h-4 text-emerald-400" />
                Ekspor Hasil Akhir
              </span>
              <span className="text-[10px] text-slate-500 font-mono">100% Client-side Rendering</span>
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed">
              Tanda air (watermark) disatukan permanen pada gambar. Format JPG dioptimasi untuk kompresi tinggi yang tajam, sementara PNG mempertahankan kejernihan piksel sempurna untuk pengarsipan teknis.
            </p>

            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => downloadFile('jpg')}
                disabled={!renderedJpeg || isLiveCamera}
                className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold py-3 px-4 rounded-xl text-xs flex items-center justify-center gap-2 active:scale-95 transition-all shadow-lg cursor-pointer"
              >
                <Download className="w-4 h-4" />
                SIMPAN JPG (HQ)
              </button>
              
              <button
                onClick={() => downloadFile('png')}
                disabled={!renderedPng || isLiveCamera}
                className="bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 font-bold py-3 px-4 rounded-xl text-xs flex items-center justify-center gap-2 border border-slate-700 active:scale-95 transition-all cursor-pointer"
              >
                <Download className="w-4 h-4" />
                SIMPAN PNG (RAW)
              </button>
            </div>
            
            {downloadSuccessMsg && (
              <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 p-2.5 rounded-xl flex items-center gap-2 text-[10px] justify-center">
                <Check className="w-4 h-4 shrink-0 animate-bounce" />
                <span>{downloadSuccessMsg}</span>
              </div>
            )}
          </div>
        </section>

        {/* RIGHT COLUMN: Configuration Forms & Settings with Premium Tabs */}
        <section className="md:col-span-5 flex flex-col gap-4 mt-2 md:mt-0">
          
          {/* Tab Navigation Menu */}
          <div className="bg-slate-900 p-1.5 rounded-2xl border border-slate-800 flex items-center justify-between shadow-lg">
            <button
              onClick={() => setActiveTab('kamera')}
              className={`flex-1 py-2.5 px-2 rounded-xl text-xs font-bold transition-all flex flex-col items-center gap-1 cursor-pointer ${
                activeTab === 'kamera' 
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/15 scale-100' 
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Camera className="w-4 h-4" />
              <span>Preview</span>
            </button>
            
            <button
              onClick={() => setActiveTab('lokasi')}
              className={`flex-1 py-2.5 px-2 rounded-xl text-xs font-bold transition-all flex flex-col items-center gap-1 cursor-pointer ${
                activeTab === 'lokasi' 
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/15' 
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <MapPin className="w-4 h-4" />
              <span>Lokasi</span>
            </button>

            <button
              onClick={() => setActiveTab('branding')}
              className={`flex-1 py-2.5 px-2 rounded-xl text-xs font-bold transition-all flex flex-col items-center gap-1 cursor-pointer ${
                activeTab === 'branding' 
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/15' 
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Dokumentasi</span>
            </button>

            <button
              onClick={() => setActiveTab('overlay')}
              className={`flex-1 py-2.5 px-2 rounded-xl text-xs font-bold transition-all flex flex-col items-center gap-1 cursor-pointer ${
                activeTab === 'overlay' 
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/15' 
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sliders className="w-4 h-4" />
              <span>Watermark</span>
            </button>
          </div>

          {/* TAB 1: Preview Status Info */}
          {activeTab === 'kamera' && (
            <div className="space-y-4">
              {/* Detailed Summary Status block */}
              <div className="bg-slate-900 rounded-2xl p-5 border border-slate-800 shadow-xl space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <h3 className="text-sm font-bold text-slate-200 flex items-center gap-1.5">
                    <Info className="w-4 h-4 text-blue-500" />
                    Status Informasi Dokumentasi
                  </h3>
                  <span className="text-[10px] bg-slate-800 text-slate-300 font-bold px-2 py-0.5 rounded-full border border-slate-700">
                    AKTIF
                  </span>
                </div>

                <div className="space-y-3.5 text-xs">
                  <div className="flex items-start gap-2.5">
                    <Building2 className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-[10px] uppercase text-slate-500 font-bold">Perusahaan / Kontraktor</div>
                      <div className="font-semibold text-slate-200 mt-0.5">{docInfo.companyName || 'Belum diisi'}</div>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <Briefcase className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-[10px] uppercase text-slate-500 font-bold">Nama Proyek Kontrak</div>
                      <div className="font-semibold text-slate-200 mt-0.5">{docInfo.projectName || 'Belum diisi'}</div>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <User className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-[10px] uppercase text-slate-500 font-bold">Petugas Lapangan / Pengawas</div>
                      <div className="font-semibold text-slate-200 mt-0.5">{docInfo.officerName || 'Belum diisi'}</div>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <Calendar className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-[10px] uppercase text-slate-500 font-bold">Waktu & Tanggal Aktif</div>
                      <div className="font-semibold text-slate-200 mt-0.5 font-mono-custom text-blue-400">
                        {formatDate(activeTimestamp, overlay.dateFormat)} - {formatTime(activeTimestamp, overlay.timeFormat)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <MapPin className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-[10px] uppercase text-slate-500 font-bold">Alamat GPS Terverifikasi</div>
                      <div className="font-semibold text-slate-300 mt-0.5 leading-relaxed bg-slate-950 p-2.5 rounded-lg border border-slate-800">
                        {location.fullAddress || 'Lokasi belum dikonfirmasi'}
                        <div className="text-[10px] text-rose-400 font-mono mt-1 font-bold">
                          LAT {location.lat.toFixed(6)} | LNG {location.lng.toFixed(6)}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
                  <span className="flex items-center gap-1">
                    <Smartphone className="w-3.5 h-3.5 text-slate-500" />
                    Tekan tab lain untuk memperbarui data
                  </span>
                  <span className="text-blue-400 font-semibold cursor-pointer" onClick={() => setActiveTab('lokasi')}>
                    Ubah Lokasi &raquo;
                  </span>
                </div>
              </div>
              
              {/* iOS / Android installation helpful reminder */}
              <div className="bg-slate-900/60 rounded-2xl p-4 border border-slate-800 text-xs text-slate-400 leading-relaxed space-y-1.5">
                <div className="font-bold text-slate-300 flex items-center gap-1.5 text-xs">
                  <Smartphone className="w-4 h-4 text-blue-500" />
                  Bagaimana Cara Menginstal Sebagai PWA?
                </div>
                <p>
                  Aplikasi ini siap digunakan secara luring (offline) di lapangan. Di <strong>Android (Chrome)</strong>, ketuk ikon menu titik tiga lalu pilih <strong>&quot;Tambahkan ke Layar Utama&quot;</strong>. Di <strong>iPhone (Safari)</strong>, ketuk tombol <strong>&quot;Bagikan&quot; (Share)</strong> lalu pilih <strong>&quot;Tambahkan ke Layar Utama&quot;</strong>.
                </p>
              </div>
            </div>
          )}

          {/* TAB 2: Interactive Location mapping */}
          {activeTab === 'lokasi' && (
            <MapSection
              location={location}
              onUpdateLocation={(newLoc) => setLocation(newLoc)}
              googleMapsKey={googleMapsKey}
              onUpdateKey={(newKey) => setGoogleMapsKey(newKey)}
              mapMode={mapMode}
              onChangeMapMode={(newMode) => setMapMode(newMode)}
            />
          )}

          {/* TAB 3: Project Documentation Info inputs */}
          {activeTab === 'branding' && (
            <div className="bg-slate-900 rounded-2xl p-5 border border-slate-800 shadow-xl space-y-4">
              <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                <FileText className="w-4.5 h-4.5 text-blue-500" />
                Informasi Dokumentasi Lapangan
              </h3>
              
              <div className="space-y-3">
                {/* Company Name */}
                <div>
                  <label className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block mb-1">
                    Nama Perusahaan / Kontraktor
                  </label>
                  <input
                    type="text"
                    value={docInfo.companyName}
                    onChange={(e) => setDocInfo({ ...docInfo, companyName: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                    placeholder="Contoh: PT. Adhi Karya (Persero) Tbk"
                  />
                </div>

                {/* Project Name */}
                <div>
                  <label className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block mb-1">
                    Nama Proyek / Kontrak Kerja
                  </label>
                  <input
                    type="text"
                    value={docInfo.projectName}
                    onChange={(e) => setDocInfo({ ...docInfo, projectName: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                    placeholder="Contoh: Proyek Rekonstruksi Jembatan Cisadane"
                  />
                </div>

                {/* Officer Name */}
                <div>
                  <label className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block mb-1">
                    Nama Petugas / Pengawas Lapangan
                  </label>
                  <input
                    type="text"
                    value={docInfo.officerName}
                    onChange={(e) => setDocInfo({ ...docInfo, officerName: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                    placeholder="Contoh: Ir. Hermawan Siregar"
                  />
                </div>

                {/* Documentation Number */}
                <div className="grid grid-cols-2 gap-3.5">
                  <div>
                    <label className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block mb-1">
                      Nomor Dokumentasi
                    </label>
                    <input
                      type="text"
                      value={docInfo.docNumber}
                      onChange={(e) => setDocInfo({ ...docInfo, docNumber: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-200 font-mono-custom focus:outline-none focus:border-blue-500"
                      placeholder="DOK/2026/A1"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block mb-1">
                      Waktu Pemotretan
                    </label>
                    <button
                      type="button"
                      onClick={() => setUseCustomDateTime(!useCustomDateTime)}
                      className={`w-full py-3 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer border ${
                        useCustomDateTime 
                          ? 'bg-blue-600 border-blue-500 text-white' 
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {useCustomDateTime ? <Lock className="w-3.5 h-3.5" /> : <RefreshCw className="w-3.5 h-3.5" />}
                      <span>{useCustomDateTime ? "Waktu Kustom" : "Waktu Live"}</span>
                    </button>
                  </div>
                </div>

                {/* Custom Date Time Selectors if enabled */}
                {useCustomDateTime && (
                  <div className="bg-slate-950/60 p-3.5 rounded-xl border border-slate-800/80 grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[9px] uppercase tracking-wider text-slate-500 font-bold block mb-1">
                        Kustom Tanggal
                      </label>
                      <input
                        type="date"
                        value={customDateVal}
                        onChange={(e) => setCustomDateValue(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700/60 rounded-lg p-2 text-xs text-slate-300 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[9px] uppercase tracking-wider text-slate-500 font-bold block mb-1">
                        Kustom Jam
                      </label>
                      <input
                        type="text"
                        placeholder="HH:MM:SS"
                        value={customTimeVal}
                        onChange={(e) => setCustomTimeValue(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700/60 rounded-lg p-2 text-xs text-slate-300 font-mono-custom focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {/* Job Notes */}
                <div>
                  <label className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block mb-1">
                    Catatan Pekerjaan / Temuan Lapangan
                  </label>
                  <textarea
                    rows={2}
                    value={docInfo.jobNotes}
                    onChange={(e) => setDocInfo({ ...docInfo, jobNotes: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                    placeholder="Contoh: Keretakan rambut 2mm terdeteksi pada tumpuan girder jembatan utama..."
                  />
                </div>

                {/* Corporate Logo Upload & Customizer */}
                <div>
                  <label className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block mb-1.5 flex items-center justify-between">
                    <span>Upload Logo Perusahaan (PNG/JPG)</span>
                    {docInfo.companyLogo && (
                      <span className="text-[9px] text-emerald-400 font-semibold flex items-center gap-0.5">
                        <Check className="w-3 h-3" /> logo terpasang
                      </span>
                    )}
                  </label>

                  <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 flex items-center gap-4">
                    {/* Tiny Logo Preview Circle */}
                    <div className="w-12 h-12 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center overflow-hidden shrink-0">
                      {docInfo.companyLogo ? (
                        <img src={docInfo.companyLogo} alt="Logo" className="w-full h-full object-contain" />
                      ) : (
                        <Building2 className="w-6 h-6 text-slate-600" />
                      )}
                    </div>

                    <div className="flex-1 space-y-1.5">
                      <input
                        type="file"
                        ref={logoInputRef}
                        accept="image/*"
                        onChange={handleLogoUpload}
                        className="hidden"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => logoInputRef.current?.click()}
                          className="bg-slate-800 hover:bg-slate-750 text-slate-300 px-3 py-1.5 rounded-lg text-xs font-semibold active:scale-95 transition-all cursor-pointer"
                        >
                          Pilih Logo
                        </button>
                        {docInfo.companyLogo && (
                          <button
                            type="button"
                            onClick={handleRemoveLogo}
                            className="bg-rose-950/40 hover:bg-rose-900/30 text-rose-400 px-3 py-1.5 rounded-lg text-xs font-semibold active:scale-95 transition-all cursor-pointer"
                          >
                            Hapus
                          </button>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-500">Logo ideal berbentuk transparan aspek rasio kotak.</p>
                    </div>
                  </div>

                  {/* Logo Scale customizer if logo is uploaded */}
                  {docInfo.companyLogo && (
                    <div className="mt-3.5 bg-slate-950/40 p-3 rounded-xl border border-slate-800/60 flex items-center justify-between gap-4">
                      <div className="text-[10px] text-slate-400 font-medium">Ukuran Logo Watermark:</div>
                      <div className="flex items-center gap-3">
                        <input
                          type="range"
                          min="0.5"
                          max="2"
                          step="0.1"
                          value={overlay.logoScale}
                          onChange={(e) => setOverlay({ ...overlay, logoScale: parseFloat(e.target.value) })}
                          className="w-24 h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-500"
                        />
                        <span className="text-[10px] font-mono text-slate-300 font-bold">{overlay.logoScale.toFixed(1)}x</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: Timestamp & Overlay customizers */}
          {activeTab === 'overlay' && (
            <div className="bg-slate-900 rounded-2xl p-5 border border-slate-800 shadow-xl space-y-4">
              <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                <Sliders className="w-4.5 h-4.5 text-blue-500" />
                Pengaturan Watermark & Posisi
              </h3>

              <div className="space-y-4">
                {/* POSITION */}
                <div>
                  <label className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block mb-2">
                    Posisi Watermark Pada Foto
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setOverlay({ ...overlay, position: 'top-left' })}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
                        overlay.position === 'top-left'
                          ? 'bg-blue-600/15 border-blue-500 text-blue-400 font-bold'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Kiri Atas
                    </button>
                    <button
                      type="button"
                      onClick={() => setOverlay({ ...overlay, position: 'top-right' })}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
                        overlay.position === 'top-right'
                          ? 'bg-blue-600/15 border-blue-500 text-blue-400 font-bold'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Kanan Atas
                    </button>
                    <button
                      type="button"
                      onClick={() => setOverlay({ ...overlay, position: 'bottom-left' })}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
                        overlay.position === 'bottom-left'
                          ? 'bg-blue-600/15 border-blue-500 text-blue-400 font-bold'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Kiri Bawah
                    </button>
                    <button
                      type="button"
                      onClick={() => setOverlay({ ...overlay, position: 'bottom-right' })}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
                        overlay.position === 'bottom-right'
                          ? 'bg-blue-600/15 border-blue-500 text-blue-400 font-bold'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Kanan Bawah
                    </button>
                  </div>
                </div>

                {/* TEXT COLOR PRESETS */}
                <div>
                  <label className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block mb-2">
                    Warna Teks Watermark
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {TEXT_COLOR_PRESETS.map((color) => (
                      <button
                        key={color.value}
                        type="button"
                        onClick={() => setOverlay({ ...overlay, textColor: color.value })}
                        className={`p-2 rounded-lg text-[10px] font-bold transition-all text-center border truncate cursor-pointer ${
                          overlay.textColor === color.value
                            ? 'border-blue-500 ring-2 ring-blue-500/20 shadow-md'
                            : 'border-slate-800'
                        } ${color.bg}`}
                      >
                        {color.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* TEXT SIZE CHANGER */}
                <div>
                  <label className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block mb-2">
                    Ukuran Font Watermark
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {(['small', 'medium', 'large', 'xlarge'] as const).map((sz) => {
                      const labels = { small: 'Kecil', medium: 'Sedang', large: 'Besar', xlarge: 'Extra' };
                      return (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => setOverlay({ ...overlay, customTextSize: sz })}
                          className={`py-2 px-1 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
                            overlay.customTextSize === sz
                              ? 'bg-blue-600/15 border-blue-500 text-blue-400 font-bold'
                              : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {labels[sz]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* DATE FORMAT SELECTOR */}
                <div>
                  <label className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block mb-1.5">
                    Format Tanggal Terpilih
                  </label>
                  <select
                    value={overlay.dateFormat}
                    onChange={(e) => setOverlay({ ...overlay, dateFormat: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-300 focus:outline-none focus:border-blue-500 cursor-pointer"
                  >
                    <option value="DD/MM/YYYY">DD/MM/YYYY (Contoh: {formatDate(activeTimestamp, "DD/MM/YYYY")})</option>
                    <option value="DD-MM-YYYY">DD-MM-YYYY (Contoh: {formatDate(activeTimestamp, "DD-MM-YYYY")})</option>
                    <option value="YYYY-MM-DD">YYYY-MM-DD (Contoh: {formatDate(activeTimestamp, "YYYY-MM-DD")})</option>
                    <option value="DD Month YYYY">DD Month YYYY (Contoh: {formatDate(activeTimestamp, "DD Month YYYY")})</option>
                    <option value="DD MMM YYYY">DD MMM YYYY (Contoh: {formatDate(activeTimestamp, "DD MMM YYYY")})</option>
                  </select>
                </div>

                {/* TIME FORMAT SELECTOR */}
                <div>
                  <label className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block mb-1.5">
                    Format Jam Terpilih
                  </label>
                  <select
                    value={overlay.timeFormat}
                    onChange={(e) => setOverlay({ ...overlay, timeFormat: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-300 focus:outline-none focus:border-blue-500 cursor-pointer"
                  >
                    <option value="HH:mm:ss">HH:mm:ss (Contoh: {formatTime(activeTimestamp, "HH:mm:ss")})</option>
                    <option value="HH:mm">HH:mm (Contoh: {formatTime(activeTimestamp, "HH:mm")})</option>
                    <option value="hh:mm:ss A">hh:mm:ss A (Contoh: {formatTime(activeTimestamp, "hh:mm:ss A")})</option>
                  </select>
                </div>

                {/* READABILITY OPACITY SLIDER */}
                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-300">Gunakan Latar Kotak Kontras</span>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input 
                        type="checkbox" 
                        className="sr-only peer" 
                        checked={overlay.showBackground}
                        onChange={(e) => setOverlay({ ...overlay, showBackground: e.target.checked })}
                      />
                      <div className="w-9 h-5 bg-slate-800 rounded-full peer peer-focus:ring-1 peer-focus:ring-blue-500 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                    </label>
                  </div>

                  {overlay.showBackground && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] text-slate-500">
                        <span>Tingkat Kegelapan Latar:</span>
                        <span className="font-mono-custom font-bold text-slate-300">{Math.round(overlay.backgroundOpacity * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min="0.1"
                        max="0.95"
                        step="0.05"
                        value={overlay.backgroundOpacity}
                        onChange={(e) => setOverlay({ ...overlay, backgroundOpacity: parseFloat(e.target.value) })}
                        className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-500"
                      />
                    </div>
                  )}
                  <p className="text-[10px] text-slate-500 leading-relaxed">
                    Sangat direkomendasikan untuk pengambilan gambar di luar ruangan agar teks watermark tetap terbaca dengan jelas di segala kondisi cahaya matahari langsung.
                  </p>
                </div>
              </div>
            </div>
          )}
        </section>
      </main>

      {/* Persistent Bottom Mobile Toolbar bar for mobile-first native feel */}
      <div className="fixed bottom-0 inset-x-0 bg-slate-900 border-t border-slate-800 py-2 px-4 flex items-center justify-around z-30 md:hidden safe-bottom">
        <button
          onClick={() => { setActiveTab('kamera'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
          className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl transition-all cursor-pointer ${
            activeTab === 'kamera' ? 'text-blue-500' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Camera className="w-5 h-5" />
          <span className="text-[9px] font-bold">Kamera</span>
        </button>

        <button
          onClick={() => { setActiveTab('lokasi'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
          className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl transition-all cursor-pointer ${
            activeTab === 'lokasi' ? 'text-blue-500' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <MapPin className="w-5 h-5" />
          <span className="text-[9px] font-bold">Lokasi</span>
        </button>

        <button
          onClick={() => { setActiveTab('branding'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
          className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl transition-all cursor-pointer ${
            activeTab === 'branding' ? 'text-blue-500' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <FileText className="w-5 h-5" />
          <span className="text-[9px] font-bold">Dokumen</span>
        </button>

        <button
          onClick={() => { setActiveTab('overlay'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
          className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl transition-all cursor-pointer ${
            activeTab === 'overlay' ? 'text-blue-500' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Sliders className="w-5 h-5" />
          <span className="text-[9px] font-bold">Tanda Air</span>
        </button>
      </div>
    </div>
  );
}
