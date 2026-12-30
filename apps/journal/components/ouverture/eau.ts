/** Une eau noire et calme, vue de dessus, dans un seul shader (WebGL nu : elle s'affiche avant three.js). */
export type Goutte = { x: number; y: number; t: number; force: number };
export const MAX = 34, VITESSE = 210;

const FRAG = `precision highp float; uniform vec2 uV; uniform float uT,uPx,uR; uniform vec2 uC; uniform vec4 uG[${MAX}]; uniform int uN;
float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
void main(){
  vec2 p=vec2(gl_FragCoord.x,uV.y*uPx-gl_FragCoord.y)/uPx, pente=vec2(0.); float lueur=0.;
  for(int i=0;i<${MAX};i++){ if(i>=uN) break; vec4 g=uG[i]; float a=uT-g.z; if(a<0.||a>4.5) continue;
    vec2 d=p-g.xy; float l=length(d)+.001,f=l-${VITESSE}.*a,larg=26.+a*20.;
    float env=exp(-f*f/(larg*larg))*exp(-a*1.05)*g.w/(1.+l*.0022);
    pente+=d/l*env*cos(f*.21-1.2); lueur+=exp(-l*l/900.)*exp(-a*5.)*g.w; }
  float houle=n2(p*.006+vec2(uT*.05,uT*.03)); pente+=(vec2(houle,n2(p*.006+9.-uT*.04))-.5)*.10;
  // Une seule lampe, au-dessus du cristal : l'eau n'en montre que des éclats.
  vec2 v=uC-p; float loin=length(v); vec2 dir=v/(loin+1.);
  float pan=dot(pente,dir),reflet=exp(-dot(v+pente*260.,v+pente*260.)/(uV.y*uV.y*.10));
  vec3 c=vec3(.026,.021,.018)+vec3(1.,.55,.22)*reflet*.10;
  c+=vec3(1.,.72,.42)*pow(max(pan,0.),1.35)*(.62+.6/(1.+loin*.003))+vec3(.36,.30,.27)*pow(max(-pan,0.),1.5)*.30;
  c+=vec3(1.,.80,.55)*lueur*.9; c+=(h2(gl_FragCoord.xy+uT)-.5)*.012;
  // L'onde finale : l'eau s'ouvre, son bord est une ligne de lumière.
  float bord=loin+(n2(p*.012+uT)-.5)*26.-uR,al=uR<0.?1.:smoothstep(0.,46.,bord),anneau=uR<0.?0.:exp(-abs(bord-18.)*.055);
  c+=vec3(1.,.74,.44)*anneau*1.1; al=max(al,anneau*.85);
  gl_FragColor=vec4(c*al,al); }`;

export function creerEau(toile: HTMLCanvasElement) {
  const gl = toile.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
  if (!gl) return null;
  const compiler = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return null; } return s; };
  const v = compiler(gl.VERTEX_SHADER, "attribute vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }"), f = compiler(gl.FRAGMENT_SHADER, FRAG); if (!v || !f) return null;
  const prog = gl.createProgram()!; gl.attachShader(prog, v); gl.attachShader(prog, f); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(prog, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const u = (n: string) => gl.getUniformLocation(prog, n), U = { V: u("uV"), T: u("uT"), Px: u("uPx"), R: u("uR"), C: u("uC"), G: u("uG[0]"), N: u("uN") }, tampon = new Float32Array(MAX * 4);
  return {
    peindre(w: number, h: number, t: number, centre: { x: number; y: number }, rayon: number, gouttes: Goutte[]) {
      // Au-delà d'une certaine taille, l'eau n'a pas besoin de tous les pixels.
      const px = Math.min(window.devicePixelRatio || 1, Math.sqrt(1.5e6 / (w * h))), W = Math.round(w * px), H = Math.round(h * px);
      if (toile.width !== W || toile.height !== H) { toile.width = W; toile.height = H; gl.viewport(0, 0, W, H); }
      const g = gouttes.slice(-MAX); g.forEach((k, i) => tampon.set([k.x, k.y, k.t, k.force], i * 4));
      gl.uniform2f(U.V, w, h); gl.uniform1f(U.T, t); gl.uniform1f(U.Px, px); gl.uniform1f(U.R, rayon); gl.uniform2f(U.C, centre.x, centre.y); gl.uniform4fv(U.G, tampon); gl.uniform1i(U.N, g.length);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    jeter() { gl.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
}
/** La même onde, côté page : de combien une notification posée là est soulevée. */
export function soulever(x: number, y: number, t: number, gouttes: Goutte[], saufT: number) {
  let h = 0, bx = 0;
  for (const g of gouttes) {
    const a = t - g.t; if (a < 0 || a > 3.5 || g.t === saufT) continue;
    const dx = x - g.x, dy = y - g.y, l = Math.hypot(dx, dy) + 1, f = l - VITESSE * a, larg = 60 + a * 26, e = Math.exp(-(f * f) / (larg * larg)) * Math.exp(-a * 0.9) * g.force / (1 + l * 0.0022);
    h += e * Math.sin(f * 0.045); bx += (dx / l) * e;
  }
  return { h, bx };
}
