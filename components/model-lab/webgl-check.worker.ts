export {};

function probe() {
  try {
    const gl = new OffscreenCanvas(1, 1).getContext('webgl2');
    if (!gl) return false;
    // 只傳回是否為軟體繪圖，不保存或送出裝置名稱。
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const software = !!info && /swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render driver/i.test(
      gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
    );
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return software ? 'software' : 'standard';
  } catch {
    return false;
  }
}

self.postMessage(probe());
