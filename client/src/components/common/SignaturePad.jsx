import { useRef, useState, useEffect } from 'react';
import { Button, Flex, Typography } from 'antd';
import { Eraser } from 'lucide-react';

export default function SignaturePad({ onChange, label = 'Recipient Digital Signature' }) {
  const canvasRef = useRef(null);
  const [drawing, setDrawing] = useState(false);
  const [hasInk, setHasInk] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0F172A';
  }, []);

  const getPoint = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) * canvas.width) / rect.width,
      y: ((clientY - rect.top) * canvas.height) / rect.height,
    };
  };

  const startDraw = (e) => {
    const ctx = canvasRef.current.getContext('2d');
    const pt = getPoint(e);
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    setDrawing(true);
  };

  const draw = (e) => {
    if (!drawing) return;
    const ctx = canvasRef.current.getContext('2d');
    const pt = getPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    setHasInk(true);
  };

  const endDraw = () => {
    if (!drawing) return;
    setDrawing(false);
    if (hasInk) {
      onChange?.(canvasRef.current.toDataURL('image/png'));
    }
  };

  const clear = () => {
    const canvas = canvasRef.current;
    canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
    setHasInk(false);
    onChange?.('');
  };

  return (
    <div>
      <Flex justify="space-between" align="center" style={{ marginBottom: 6 }}>
        <Typography.Text type="secondary" strong style={{ fontSize: 12 }}>
          {label}
        </Typography.Text>
        <Button size="small" icon={<Eraser size={12} />} onClick={clear} disabled={!hasInk}>
          Clear
        </Button>
      </Flex>
      <div style={{ border: '1px dashed #CBD5E1', borderRadius: 8, background: '#FFFFFF', overflow: 'hidden', touchAction: 'none' }}>
        <canvas
          ref={canvasRef}
          width={380}
          height={110}
          onMouseDown={startDraw}
          onMouseMove={draw}
          onMouseUp={endDraw}
          onMouseLeave={endDraw}
          onTouchStart={startDraw}
          onTouchMove={draw}
          onTouchEnd={endDraw}
          style={{ width: '100%', height: 100, display: 'block', cursor: 'crosshair' }}
        />
      </div>
    </div>
  );
}
