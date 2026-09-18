import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { Camera, X, RefreshCw, AlertTriangle, Upload, CheckCircle2, Zap, ZapOff } from 'lucide-react';

interface BarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScan: (ofCode: string) => void;
}

export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({
  isOpen,
  onClose,
  onScan,
}) => {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [cameras, setCameras] = useState<Array<{ id: string; label: string }>>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string | null>(null);
  const [scannedResult, setScannedResult] = useState<string | null>(null);
  const [torchOn, setTorchOn] = useState(false);
  const [hasTorch, setHasTorch] = useState(false);
  const [isStarting, setIsStarting] = useState(true);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const readerElementId = 'of-barcode-reader';
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const playSuccessSound = () => {
    try {
      const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioContextClass) {
        const ctx = new AudioContextClass();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, ctx.currentTime); // A5 note
        osc.frequency.setValueAtTime(1174.66, ctx.currentTime + 0.08); // D6 note
        gain.gain.setValueAtTime(0.2, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.2);
      }
    } catch {
      // Audio context might be restricted before interaction
    }

    if (navigator.vibrate) {
      try {
        navigator.vibrate([80, 50, 80]);
      } catch {
        // Haptics optional
      }
    }
  };

  const handleSuccessfulScan = (code: string) => {
    const trimmed = code.trim();
    if (!trimmed || scannedResult) return;

    setScannedResult(trimmed);
    playSuccessSound();

    // Small delay to show visual confirmation before closing
    setTimeout(() => {
      onScan(trimmed);
      onClose();
    }, 600);
  };

  // Initialize and start scanner
  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    setErrorMessage(null);
    setScannedResult(null);
    setIsStarting(true);

    const initScanner = async () => {
      try {
        const devices = await Html5Qrcode.getCameras();
        if (!isMounted) return;

        if (devices && devices.length > 0) {
          setCameras(devices);
          // Prefer back/environment camera
          const backCam = devices.find(d => 
            d.label.toLowerCase().includes('back') || 
            d.label.toLowerCase().includes('arrière') ||
            d.label.toLowerCase().includes('environment')
          );
          const chosenCameraId = backCam ? backCam.id : devices[0].id;
          setSelectedCameraId(chosenCameraId);
          startCamera(chosenCameraId);
        } else {
          // Try with environment constraint directly
          startCamera({ facingMode: "environment" });
        }
      } catch (err: unknown) {
        console.error("Camera detection error:", err);
        if (!isMounted) return;
        setErrorMessage("Impossible d'accéder à la caméra. Vérifiez les autorisations de votre navigateur.");
        setIsStarting(false);
      }
    };

    initScanner();

    return () => {
      isMounted = false;
      stopScanner();
    };
  }, [isOpen]);

  const startCamera = async (cameraIdOrConfig: string | MediaTrackConstraints) => {
    try {
      setIsStarting(true);
      setErrorMessage(null);

      // Stop previous instance if any
      if (scannerRef.current) {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        scannerRef.current.clear();
      }

      const html5QrCode = new Html5Qrcode(readerElementId, {
        formatsToSupport: [
          Html5QrcodeSupportedFormats.CODE_128,
          Html5QrcodeSupportedFormats.CODE_39,
          Html5QrcodeSupportedFormats.CODE_93,
          Html5QrcodeSupportedFormats.EAN_13,
          Html5QrcodeSupportedFormats.EAN_8,
          Html5QrcodeSupportedFormats.UPC_A,
          Html5QrcodeSupportedFormats.UPC_E,
          Html5QrcodeSupportedFormats.QR_CODE,
          Html5QrcodeSupportedFormats.DATA_MATRIX,
          Html5QrcodeSupportedFormats.ITF,
          Html5QrcodeSupportedFormats.CODABAR,
        ],
        verbose: false,
      });

      scannerRef.current = html5QrCode;

      const qrboxConfig = (viewfinderWidth: number, viewfinderHeight: number) => {
        // Ideal rectangular shape for 1D barcodes and OF labels
        const minEdge = Math.min(viewfinderWidth, viewfinderHeight);
        const width = Math.floor(minEdge * 0.85);
        const height = Math.floor(width * 0.55);
        return { width: Math.max(width, 240), height: Math.max(height, 140) };
      };

      await html5QrCode.start(
        cameraIdOrConfig,
        {
          fps: 15,
          qrbox: qrboxConfig,
          aspectRatio: 1.333,
        },
        (decodedText) => {
          handleSuccessfulScan(decodedText);
        },
        () => {
          // ignore intermediate frames
        }
      );

      setIsStarting(false);

      // Check for torch capability
      try {
        const capabilities = html5QrCode.getRunningTrackCapabilities();
        if (capabilities && 'torch' in capabilities) {
          setHasTorch(true);
        }
      } catch {
        setHasTorch(false);
      }

    } catch (err: unknown) {
      console.error("Camera start error:", err);
      setIsStarting(false);
      setErrorMessage(
        "Erreur lors du démarrage de la caméra. Assurez-vous d'avoir autorisé l'accès à la caméra."
      );
    }
  };

  const stopScanner = async () => {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        scannerRef.current.clear();
      } catch (err) {
        console.error("Error stopping scanner:", err);
      }
      scannerRef.current = null;
    }
  };

  const handleSwitchCamera = () => {
    if (cameras.length <= 1) return;
    const currentIndex = cameras.findIndex(c => c.id === selectedCameraId);
    const nextIndex = (currentIndex + 1) % cameras.length;
    const nextCamId = cameras[nextIndex].id;
    setSelectedCameraId(nextCamId);
    startCamera(nextCamId);
  };

  const toggleTorch = async () => {
    if (!scannerRef.current || !hasTorch) return;
    try {
      const nextState = !torchOn;
      await scannerRef.current.applyVideoConstraints({
        advanced: [{ torch: nextState }] as any
      });
      setTorchOn(nextState);
    } catch (err) {
      console.error("Torch error:", err);
    }
  };

  const handleFileScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setErrorMessage(null);
      setIsStarting(true);
      
      let tempScanner = scannerRef.current;
      if (!tempScanner) {
        tempScanner = new Html5Qrcode(readerElementId);
        scannerRef.current = tempScanner;
      }

      const decodedText = await tempScanner.scanFile(file, true);
      handleSuccessfulScan(decodedText);
    } catch (err: unknown) {
      console.error("File scan error:", err);
      setErrorMessage("Aucun code-barres ou QR code détecté sur cette image.");
      setIsStarting(false);
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="relative w-full max-w-lg bg-slate-900 text-white rounded-3xl shadow-2xl overflow-hidden border border-slate-700/60 flex flex-col"
        style={{ maxHeight: '90vh' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-900/90">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-xl bg-blue-600/20 text-blue-400 border border-blue-500/30">
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white tracking-tight">Scanner Numéro OF</h2>
              <p className="text-xs text-slate-400">Code-barres 1D (Code 128/39) ou QR code</p>
            </div>
          </div>
          <button
            id="btn-close-scanner"
            onClick={() => {
              stopScanner();
              onClose();
            }}
            className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition-colors"
            title="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Viewfinder area */}
        <div className="relative w-full bg-black flex-1 min-h-[320px] max-h-[440px] flex items-center justify-center overflow-hidden">
          {/* html5-qrcode target container */}
          <div id={readerElementId} className="w-full h-full overflow-hidden [&_video]:object-cover" />

          {/* Laser scanning beam animation overlay */}
          {!scannedResult && !errorMessage && !isStarting && (
            <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center">
              <div className="relative w-[85%] max-w-[340px] h-44 rounded-2xl border-2 border-dashed border-blue-400/70 shadow-[0_0_20px_rgba(59,130,246,0.3)] flex items-center justify-center">
                {/* Corner markers */}
                <div className="absolute -top-1 -left-1 w-5 h-5 border-t-4 border-l-4 border-blue-400 rounded-tl-md" />
                <div className="absolute -top-1 -right-1 w-5 h-5 border-t-4 border-r-4 border-blue-400 rounded-tr-md" />
                <div className="absolute -bottom-1 -left-1 w-5 h-5 border-b-4 border-l-4 border-blue-400 rounded-bl-md" />
                <div className="absolute -bottom-1 -right-1 w-5 h-5 border-b-4 border-r-4 border-blue-400 rounded-br-md" />
                
                {/* Red/Blue scanner line */}
                <div className="absolute w-full h-0.5 bg-gradient-to-r from-transparent via-red-500 to-transparent shadow-[0_0_8px_#ef4444] animate-pulse" 
                     style={{ top: '50%' }} />

                <span className="text-[11px] font-medium text-white/80 bg-black/60 px-3 py-1 rounded-full backdrop-blur-sm pointer-events-none">
                  Placez le code-barres de l'OF ici
                </span>
              </div>
            </div>
          )}

          {/* Loading state */}
          {isStarting && !errorMessage && (
            <div className="absolute inset-0 bg-slate-950/80 flex flex-col items-center justify-center space-y-3 z-10">
              <RefreshCw className="w-8 h-8 text-blue-400 animate-spin" />
              <p className="text-sm font-medium text-slate-300">Démarrage de la caméra...</p>
            </div>
          )}

          {/* Success confirmation overlay */}
          {scannedResult && (
            <div className="absolute inset-0 bg-emerald-950/90 flex flex-col items-center justify-center p-6 text-center z-20 animate-in zoom-in-95 duration-200">
              <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-400 mb-3 shadow-[0_0_30px_rgba(16,185,129,0.3)]">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <h3 className="text-lg font-bold text-white mb-1">Code OF Détecté !</h3>
              <div className="bg-emerald-900/60 border border-emerald-500/40 px-4 py-2 rounded-xl text-emerald-200 font-mono font-bold text-lg tracking-wider">
                {scannedResult}
              </div>
              <p className="text-xs text-emerald-300/80 mt-2">Insertion automatique dans le formulaire...</p>
            </div>
          )}

          {/* Error display */}
          {errorMessage && (
            <div className="absolute inset-0 bg-slate-950/95 flex flex-col items-center justify-center p-6 text-center z-10">
              <div className="w-12 h-12 rounded-full bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-amber-400 mb-3">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-slate-200 max-w-xs mb-4">{errorMessage}</p>
              
              <div className="flex flex-wrap gap-2 justify-center">
                <button
                  id="btn-retry-camera"
                  onClick={() => startCamera({ facingMode: "environment" })}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Réessayer
                </button>
                <button
                  id="btn-upload-barcode-fallback"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors border border-slate-700"
                >
                  <Upload className="w-3.5 h-3.5" /> Importer une photo
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="px-6 py-4 bg-slate-900 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center space-x-2">
            {cameras.length > 1 && (
              <button
                id="btn-switch-camera"
                type="button"
                onClick={handleSwitchCamera}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl transition-colors flex items-center gap-1.5 font-medium border border-slate-700/60"
                title="Changer de caméra"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Changer caméra</span>
              </button>
            )}

            {hasTorch && (
              <button
                id="btn-toggle-torch"
                type="button"
                onClick={toggleTorch}
                className={`px-3 py-2 rounded-xl transition-colors flex items-center gap-1.5 font-medium border ${
                  torchOn 
                    ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-[0_0_12px_rgba(245,158,11,0.4)]' 
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700/60'
                }`}
                title="Lampe torche"
              >
                {torchOn ? <ZapOff className="w-3.5 h-3.5" /> : <Zap className="w-3.5 h-3.5" />}
                <span>{torchOn ? 'Éteindre' : 'Flash'}</span>
              </button>
            )}
          </div>

          <div className="flex items-center space-x-2">
            <input
              id="input-barcode-file"
              type="file"
              ref={fileInputRef}
              accept="image/*"
              className="hidden"
              onChange={handleFileScan}
            />
            <button
              id="btn-upload-barcode"
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition-colors flex items-center gap-1.5 font-medium border border-slate-700/60"
              title="Scanner depuis une image ou fichier"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Importer image</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
