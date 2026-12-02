export async function animateHero(container) {
  const image = new Image();
  image.src = 'assets/hero.webp';
  await image.decode();

  const canvas = document.createElement('canvas');
  canvas.className = 'hero-motion';
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) return;

  const program = gl.createProgram();
  const shaderSources = [
    [gl.VERTEX_SHADER, `
      attribute vec2 p;
      varying vec2 uv;
      void main() {
        uv = (p + 1.0) * 0.5;
        gl_Position = vec4(p, 0., 1.);
      }`],
    [gl.FRAGMENT_SHADER, `
      precision mediump float;
      uniform sampler2D source;
      uniform vec2 cover;
      uniform float time;
      varying vec2 uv;
      void main() {
        vec2 p = vec2(uv.x, 1.0-uv.y);
        p = (p-vec2(.5))*cover+vec2(.5,.54-.04*cover.y);
        vec2 d = p-vec2(.60,.52);
        float patch = exp(-18.0*dot(d*vec2(1.8,1.),d*vec2(1.8,1.)));
        float reveal = smoothstep(0.,1.9,time);
        float lift = mix(.060, .0, reveal);
        p.y -= lift*patch*tanh((p.y-.48)*10.);
        p.x += .005*sin(time*1.5)*patch;
        vec3 rgb = texture2D(source,p).rgb;
        float lamp = smoothstep(.71,1.,p.x)*exp(-9.0*(p.y-.5)*(p.y-.5));
        rgb += vec3(.027,.014,.004)*lamp*(.5+.5*sin(time*2.));
        gl_FragColor = vec4(rgb,1.);
      }`.replace('tanh((p.y-.48)*10.)','(2.0*smoothstep(-.1,.1,p.y-.48)-1.0)')],
  ];
  for (const [type, source] of shaderSources) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return;
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  const vertices = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'p');
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(position);

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const cover = gl.getUniformLocation(program, 'cover');
  const time = gl.getUniformLocation(program, 'time');
  gl.uniform1i(gl.getUniformLocation(program, 'source'), 0);
  const start = performance.now();
  let request;
  function render(now) {
    const rect = container.getBoundingClientRect();
    const ratio = rect.width / rect.height;
    if (ratio > 0 && rect.bottom > 0 && rect.top < innerHeight && !document.hidden) {
      const w = Math.min(1366, Math.round(rect.width));
      const h = Math.round(w / ratio);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
      const imageRatio = image.width / image.height;
      gl.uniform2f(cover, Math.min(1, ratio/imageRatio), Math.min(1, imageRatio/ratio));
      gl.uniform1f(time, (now-start)/1000);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    request = requestAnimationFrame(render);
  }
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    cancelAnimationFrame(request);
    canvas.remove();
  });
  container.append(canvas);
  render(start);
}
