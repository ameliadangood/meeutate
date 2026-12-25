// Reads QR codes from the camera. Frames stay on this phone and are never saved.
let decoder;
const loadDecoder = () => (decoder ??= new Promise((resolve, reject) => {
  const script = document.createElement('script');
  script.src = new URL('vendor/jsqr.js', import.meta.url);
  script.onload = () => resolve(window.jsQR);
  script.onerror = () => { decoder = null; script.remove(); reject(new Error('scanner did not load')); };
  document.head.append(script);
}));

// Calls onText for each code seen until stop() is called. Calls onFail once if the camera can't be used.
export function startScanner(video, onText, onFail) {
  let stream, timer, stopped = false;
  const canvas = document.createElement('canvas'), draw = canvas.getContext('2d', { willReadFrequently: true });
  const stop = () => { stopped = true; clearTimeout(timer); stream?.getTracks().forEach(t => t.stop()); video.srcObject = null; };
  const fail = () => { if (!stopped) { stop(); onFail(); } };
  (async () => {
    const camera = navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false });
    camera.then(s => { stream = s; if (stopped) stop(); }, () => {});
    const [jsQR] = await Promise.all([loadDecoder(), camera]);
    if (stopped) return;
    stream.getVideoTracks()[0].onended = fail;
    video.srcObject = stream;
    await video.play();
    const look = () => {
      if (stopped) return;
      const side = Math.min(video.videoWidth, video.videoHeight), size = Math.min(side, 600);
      if (size) {
        canvas.width = canvas.height = size;
        draw.drawImage(video, (video.videoWidth - side) / 2, (video.videoHeight - side) / 2, side, side, 0, 0, size, size);
        const found = jsQR(draw.getImageData(0, 0, size, size).data, size, size, { inversionAttempts: 'dontInvert' });
        if (found?.data) onText(found.data);
      }
      timer = setTimeout(look, 120);
    };
    look();
  })().catch(fail);
  return stop;
}
