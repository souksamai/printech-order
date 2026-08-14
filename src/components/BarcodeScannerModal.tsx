import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { XCircle, Camera, RefreshCw, AlertCircle, Volume2 } from 'lucide-react';

interface BarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScanSuccess: (decodedText: string) => void;
}

export default function BarcodeScannerModal({
  isOpen,
  onClose,
  onScanSuccess,
}: BarcodeScannerModalProps) {
  const [scannerError, setScannerError] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const html5QrcodeRef = useRef<Html5Qrcode | null>(null);
  const scannerContainerId = 'barcode-scanner-viewport';

  useEffect(() => {
    if (!isOpen) {
      stopScanner();
      return;
    }

    // Give DOM time to render container
    const timer = setTimeout(() => {
      startScanner();
    }, 300);

    return () => {
      clearTimeout(timer);
      stopScanner();
    };
  }, [isOpen]);

  const startScanner = async () => {
    setScannerError(null);
    try {
      const container = document.getElementById(scannerContainerId);
      if (!container) return;

      if (html5QrcodeRef.current) {
        await stopScanner();
      }

      const html5Qrcode = new Html5Qrcode(scannerContainerId, {
        formatsToSupport: [
          Html5QrcodeSupportedFormats.CODE_128,
          Html5QrcodeSupportedFormats.CODE_39,
          Html5QrcodeSupportedFormats.EAN_13,
          Html5QrcodeSupportedFormats.EAN_8,
          Html5QrcodeSupportedFormats.UPC_A,
          Html5QrcodeSupportedFormats.UPC_E,
          Html5QrcodeSupportedFormats.QR_CODE,
          Html5QrcodeSupportedFormats.DATA_MATRIX,
          Html5QrcodeSupportedFormats.ITF,
        ],
        verbose: false,
      });

      html5QrcodeRef.current = html5Qrcode;

      const config = {
        fps: 15,
        qrbox: { width: 280, height: 160 },
        aspectRatio: 1.0,
      };

      await html5Qrcode.start(
        { facingMode: 'environment' },
        config,
        (decodedText) => {
          // Play audio beep
          playBeep();
          onScanSuccess(decodedText);
          stopScanner();
          onClose();
        },
        () => {
          // ignore frame decode errors
        }
      );

      setIsScanning(true);
    } catch (err: any) {
      console.error('Barcode scanner start error:', err);
      setIsScanning(false);
      if (err?.toString().includes('NotAllowedError') || err?.toString().includes('Permission')) {
        setScannerError('ກະລຸນາອະນຸຍາດການນຳໃຊ້ກ້ອງ (Camera Permission) ເພື່ອສະແກນ Barcode');
      } else {
        setScannerError('ບໍ່ສາມາດເປີດກ້ອງສະແກນ Barcode ໄດ້, ກະລຸນາກວດສອບກ້ອງຖ່າຍຮູບຂອງທ່ານ');
      }
    }
  };

  const stopScanner = async () => {
    if (html5QrcodeRef.current) {
      try {
        if (html5QrcodeRef.current.isScanning) {
          await html5QrcodeRef.current.stop();
        }
        html5QrcodeRef.current.clear();
      } catch (err) {
        console.error('Error stopping html5qrcode:', err);
      } finally {
        html5QrcodeRef.current = null;
        setIsScanning(false);
      }
    }
  };

  const playBeep = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1046.5, audioCtx.currentTime); // C6 note
      gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.15);
    } catch (e) {
      // AudioContext might be blocked or unsupported
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
      <div className="bg-white rounded-2xl max-w-sm w-full overflow-hidden shadow-2xl border border-slate-100 flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Camera className="w-5 h-5 text-red-400 animate-pulse" />
            <h3 className="text-sm font-bold">ສະແກນ Barcode / Tracking</h3>
          </div>
          <button
            onClick={() => {
              stopScanner();
              onClose();
            }}
            className="text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <XCircle className="w-5 h-5" />
          </button>
        </div>

        {/* Viewport */}
        <div className="p-4 bg-slate-950 flex flex-col items-center justify-center relative min-h-[300px]">
          {scannerError ? (
            <div className="p-6 text-center space-y-3">
              <AlertCircle className="w-10 h-10 text-red-500 mx-auto" />
              <p className="text-xs text-slate-300 leading-relaxed">{scannerError}</p>
              <button
                onClick={startScanner}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold transition-colors flex items-center justify-center mx-auto space-x-1 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>ລອງເປີດກ້ອງໃໝ່</span>
              </button>
            </div>
          ) : (
            <div className="w-full relative overflow-hidden rounded-xl bg-black border border-slate-800">
              <div id={scannerContainerId} className="w-full h-[260px] object-cover"></div>
              {/* Scan Overlay graphics */}
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                <div className="w-[260px] h-[140px] border-2 border-red-500/80 rounded-lg relative shadow-[0_0_15px_rgba(239,68,68,0.3)]">
                  <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-red-500"></div>
                  <div className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-red-500"></div>
                  <div className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-red-500"></div>
                  <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-red-500"></div>
                  <div className="w-full h-0.5 bg-red-500 absolute top-1/2 -translate-y-1/2 animate-pulse shadow-[0_0_8px_#ef4444]"></div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer info */}
        <div className="p-4 bg-slate-900 text-slate-300 text-[11px] text-center space-y-1">
          <p className="font-semibold text-white">ຈໍເຟຣມໃສ່ Barcode ເທິງກ່ອງ ຫຼື ໃບຝາກພັດສະດຸ</p>
          <p className="text-slate-400 text-[10px]">
            ລະບົບຈະອ່ານເລກ Tracking ແລະ ປ່ຽນສະຖານະເປັນ &quot;ກຳລັງຈັດສົ່ງ&quot; ອັດຕະໂນມັດ
          </p>
        </div>
      </div>
    </div>
  );
}
