import { useState, useEffect, useRef } from 'react';
import { Alert, Button, Flex, Modal, Typography } from 'antd';
import { Camera, RefreshCw, Zap, Upload } from 'lucide-react';

export default function CameraScanDialog({ open, onClose, onDetected }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const fileRef = useRef(null);
  const [facing, setFacing] = useState('environment');
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const stopStream = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setTorchOn(false);
    setTorchSupported(false);
  };

  useEffect(() => {
    if (!open) {
      stopStream();
      return;
    }

    let cancelled = false;
    setErrorMsg('');

    async function start() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setErrorMsg('Camera access is not supported by this browser.');
          return;
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facing }, width: { ideal: 1280 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        const track = stream.getVideoTracks()[0];
        if (track?.getCapabilities?.()?.torch) setTorchSupported(true);

        if ('BarcodeDetector' in window && videoRef.current) {
          const detector = new window.BarcodeDetector({
            formats: ['qr_code', 'code_128', 'code_39', 'ean_13', 'data_matrix'],
          });
          let lastCode = '';
          let lastAt = 0;
          const scanLoop = async () => {
            if (cancelled || !videoRef.current) return;
            if (videoRef.current.readyState >= 2) {
              try {
                const hits = await detector.detect(videoRef.current);
                if (hits?.length > 0) {
                  const val = hits[0].rawValue?.trim();
                  const now = Date.now();
                  if (val && (val !== lastCode || now - lastAt > 2000)) {
                    lastCode = val;
                    lastAt = now;
                    onDetected?.(val);
                  }
                }
              } catch {
                // frame skipped
              }
            }
            rafRef.current = requestAnimationFrame(scanLoop);
          };
          rafRef.current = requestAnimationFrame(scanLoop);
        } else {
          setErrorMsg('Native BarcodeDetector not available in this browser; use Chrome/Edge or upload a photo.');
        }
      } catch (err) {
        setErrorMsg(err.message || 'Could not access camera.');
      }
    }

    start();
    return () => {
      cancelled = true;
      stopStream();
    };
  }, [open, facing]);

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()?.[0];
    if (!track) return;
    try {
      await track.applyConstraints({ advanced: [{ torch: !torchOn }] });
      setTorchOn(!torchOn);
    } catch {
      // ignore
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !('BarcodeDetector' in window)) return;
    const img = new Image();
    img.src = URL.createObjectURL(file);
    await img.decode();
    const detector = new window.BarcodeDetector({ formats: ['qr_code', 'code_128', 'code_39', 'ean_13'] });
    const hits = await detector.detect(img);
    if (hits?.[0]?.rawValue) {
      onDetected?.(hits[0].rawValue.trim());
    } else {
      setErrorMsg('No barcode or QR code detected in the selected image.');
    }
    e.target.value = '';
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      width={640}
      title={
        <Flex align="center" gap={8}>
          <Camera size={18} /> Live Barcode / QR Scanner
        </Flex>
      }
      footer={
        <Flex justify="space-between" align="center" wrap="wrap" gap={8} style={{ paddingTop: 4 }}>
          <Flex gap={8} wrap="wrap">
            <Button size="small" icon={<RefreshCw size={14} />} onClick={() => setFacing((f) => (f === 'environment' ? 'user' : 'environment'))}>
              Flip Camera
            </Button>
            {torchSupported && (
              <Button size="small" icon={<Zap size={14} />} onClick={toggleTorch}>
                {torchOn ? 'Flash Off' : 'Flash'}
              </Button>
            )}
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={handleImageUpload} />
            <Button size="small" icon={<Upload size={14} />} onClick={() => fileRef.current?.click()}>
              Upload Photo
            </Button>
          </Flex>
          <Button type="primary" onClick={onClose}>
            Done
          </Button>
        </Flex>
      }
    >
      {errorMsg && <Alert type="warning" showIcon message={errorMsg} style={{ marginBottom: 16 }} />}
      <div
        style={{
          position: 'relative',
          background: '#020617',
          borderRadius: 8,
          overflow: 'hidden',
          minHeight: 280,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <video ref={videoRef} playsInline muted style={{ width: '100%', maxHeight: 340, objectFit: 'cover' }} />
        <div
          style={{
            position: 'absolute',
            width: 200,
            height: 200,
            border: '2px solid rgba(79,70,229,0.85)',
            borderRadius: 8,
            pointerEvents: 'none',
          }}
        />
      </div>
      <Typography.Text type="secondary" style={{ display: 'block', marginTop: 8, fontSize: 12 }}>
        Hold an asset QR tag inside the frame. Detected codes are verified automatically.
      </Typography.Text>
    </Modal>
  );
}
