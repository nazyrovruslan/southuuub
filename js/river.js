(() => {
    'use strict';
    const journey = document.querySelector('.journey');
    const scene = journey.querySelector('.scene');
    const image = scene.querySelector('.river');
    let canvas = scene.querySelector('canvas');
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const photo = document.createElement('canvas');
    const paint = photo.getContext('2d', {alpha:false});
    let gpu, ctx, raf, resized = true, last = -1, mobile;

    function request() {
        if (!raf) raf = requestAnimationFrame(draw);
    }
    function resize() {
        resized = true;
        request();
    }
    function fit() {
        const {clientWidth:w, clientHeight:h} = scene;
        mobile = w < h;
        const scale = Math.min(devicePixelRatio, 2, 2160/w, 1920/h);
        canvas.width = photo.width = Math.max(1, Math.round(w * scale));
        canvas.height = photo.height = Math.max(1, Math.round(h * scale));
        // The portrait artboard starts at 1.48% of the original photo.
        const iw = image.naturalWidth, ih = image.naturalHeight;
        const sh = Math.min(ih * .921732187, iw*h/w);
        const sw = Math.min(iw, sh*w/h);
        const x = mobile ? Math.min(iw-sw, iw*.0147855) : (iw-sw)/2;
        paint.drawImage(image,x,(ih-sh)/2,sw,sh,0,0,photo.width,photo.height);
        if (gpu) {
            const {frame,device} = gpu;
            frame.input?.destroy();
            frame.input = device.createTexture({
                size:[photo.width,photo.height],format:'rgba8unorm',
                usage:GPUTextureUsage.COPY_DST|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.RENDER_ATTACHMENT
            });
            device.queue.copyExternalImageToTexture({source:photo},{texture:frame.input},[photo.width,photo.height]);
        }
        resized = false;
    }

    // Same vertical mapping as the Figma shader. Only the softened edge
    // needs individual scanlines. The rest can be drawn in two blits.
    function fallback(edge, radius) {
        const {width:w, height:h} = photo;
        const k = radius * .085 + .001;
        const top = Math.max(0, Math.floor(edge-k));
        const bottom = Math.min(h, Math.ceil(edge+k));
        if (top) ctx.drawImage(photo,0,Math.floor(edge),w,1,0,0,w,top);
        for (let y=top; y<bottom; y++) {
            const d = y+.5-edge;
            const source = edge + Math.max(0,d) + .25*k*Math.max(0,1-Math.abs(d)/k)**2;
            ctx.drawImage(photo,0,Math.min(h-1,source-.5),w,1,0,y,w,1);
        }
        if (bottom<h) ctx.drawImage(photo,0,bottom,w,h-bottom,0,bottom,w,h-bottom);
    }
    function useCanvas() {
        if (ctx) return;
        gpu?.frame.input?.destroy();
        gpu = null;
        const next = document.createElement('canvas');
        canvas.replaceWith(next);
        canvas = next;
        ctx = canvas.getContext('2d',{alpha:false});
        resize();
    }
    function draw() {
        raf = 0;
        const rect = journey.getBoundingClientRect();
        const p = still.matches ? 0 : Math.max(0,Math.min(1,-rect.top/Math.max(1,rect.height-scene.clientHeight)));
        if (!resized && p === last) return;
        last = p;
        try {
            if (resized) fit();
            const t = p * (1 + p - p * p);
            const y = 75.68060874938965 * t;
            const radius = t * photo.height * (mobile ? 1.21 : 1.09);
            if (gpu) {
                const {frame,device,context} = gpu;
                frame.params = {falloff:6,offset:-100,smoothness:17,transform:{x:50,y,radius,angle:-90}};
                frame.output = context.getCurrentTexture();
                pixelStretch.render(device,frame);
            } else if (ctx) {
                if (p === 0) ctx.drawImage(photo,0,0,photo.width,photo.height,0,0,photo.width,photo.height);
                else fallback(y*photo.height/100,radius);
            }
        } catch (error) {
            if (gpu) useCanvas();
            else throw error;
        }
    }

    async function init() {
        await image.decode();
        useCanvas();
        new ResizeObserver(resize).observe(scene);
        still.addEventListener('change',resize);
        window.addEventListener('scroll',request,{passive:true});
        window.addEventListener('pageshow',resize);
        if (!navigator.gpu) return;
        try {
            const adapter = await navigator.gpu.requestAdapter();
            if (!adapter) return;
            const device = await adapter.requestDevice();
            const next = document.createElement('canvas');
            const context = next.getContext('webgpu');
            if (!context) return;
            const frame = {state:{},renderScale:1};
            pixelStretch.setup(device,frame);
            context.configure({device,format:navigator.gpu.getPreferredCanvasFormat(),alphaMode:'premultiplied'});
            gpu = {device,context,frame};
            device.lost.then(useCanvas);
            device.addEventListener('uncapturederror',useCanvas);
            ctx = null;
            canvas.replaceWith(next);
            canvas = next;
            resized = true;
            draw();
        } catch { useCanvas(); }
    }
    init();
})();
