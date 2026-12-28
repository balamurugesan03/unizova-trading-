import { memo, useEffect, useRef, useState } from 'react';

// Full-screen WebGL login background. The 3D logo is drawn over the element in `anchorRef`.
// variant: 'trade' = candlesticks orbit the logo, 'admin' = two rings of cubes (users and plans).
// Without WebGL (or if the chunk cannot load) the flat logo is shown in the same place instead.
function BrandScene3D({ anchorRef, variant = 'trade' }) {
  const holder = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let stop, off = false;
    // a fresh canvas per mount: a disposed WebGL context cannot be reused
    const canvas = document.createElement('canvas');
    holder.current.appendChild(canvas);
    import('../lib/brandScene.js')
      .then((m) => { if (!off) stop = m.startBrandScene(canvas, anchorRef.current, variant); })
      .catch(() => { if (!off) setFailed(true); });
    return () => { off = true; stop?.(); canvas.remove(); };
  }, [anchorRef, variant]);

  useEffect(() => { anchorRef.current?.classList.toggle('is-flat', failed); }, [failed, anchorRef]);

  return <div ref={holder} className="l3d-scene" aria-hidden="true" />;
}

export default memo(BrandScene3D);
