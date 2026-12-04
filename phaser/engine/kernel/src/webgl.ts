/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
/**
 * What the WebGL2 backend shares with packs that draw for themselves: the context, the atlas and the scene's targets.
 * A drawer's `drawGl` receives it. WebGL2 helpers live here, in the kernel, so every pack's program follows one
 * rasterisation rule.
 */
export interface WebGl2Bag {
    /** The context. */ gl: WebGL2RenderingContext;
    /** The atlas texture, premultiplied alpha; null until uploaded. */ atlas: WebGLTexture | null;
    /**
     * The texture a frame lives in, by its `framePlace(i).tex`: 0 is `atlas`, anything else a big picture's texture of
     * its own (null until uploaded). A pack that samples a loaded image itself binds this, and then draws pictures too.
     */
    textureOf?(tex: number): WebGLTexture | null;
    /** Backing-store width. */ width: number;
    /** Backing-store height. */ height: number;
    /** Backend-owned scene framebuffer, before final canvas presentation. */ framebuffer?: WebGLFramebuffer;
    /** Scene colour, sampled only when not attached as the active draw destination. */ color?: WebGLTexture;
    /** Scene depth. Copy before sampling while drawing to the scene framebuffer. */ depth?: WebGLTexture;
    /** Logical screen width. */ logicalWidth: number;
    /** Logical screen height. */ logicalHeight: number;
}

// EDGES ON A PIXEL'S CENTRE. WebGL rasterises in y-up window space and WebGPU in y-down framebuffer space, and each
// gives a pixel whose centre lies exactly on an edge to the edge on its own top: a sprite or a tile 17 pixels tall at a
// whole-number centre covered rows 2..18 on WebGL2 and 1..17 on WebGPU. Every program compiled here moves its geometry
// up by a 256th of a pixel, which settles those ties the WebGPU way and changes nothing else: its vertex shader's main is
// wrapped, and `glPixelHeight` (the WebGL2 renderer calls it) gives it the target's height in pixels.
const NUDGE = 'ae_EdgeNudge';
const MAIN = /\bvoid\s+main\s*\(\s*(?:void)?\s*\)/;
const nudges = new WeakMap<WebGL2RenderingContext, { height: number; programs: Map<WebGLProgram, WebGLUniformLocation> }>();
const nudgeOf = (height: number): number => 1 / (128 * Math.max(1, height));   // a 256th of a pixel, in clip space's 2-wide y
const setNudge = (gl: WebGL2RenderingContext, programs: Map<WebGLProgram, WebGLUniformLocation>, value: number): void => {
    const current = gl.getParameter(gl.CURRENT_PROGRAM) as WebGLProgram | null;
    for (const [program, at] of programs) {
        if (!gl.isProgram(program)) { programs.delete(program); continue; }   // deleted by its pack since
        gl.useProgram(program); gl.uniform1f(at, value);
    }
    gl.useProgram(current);
};
/** WebGL2 backend use: the height in pixels of what it draws into, so every program `compileGlProgram` made keeps the edge rule. Call it when the target's size changes. */
export function glPixelHeight(gl: WebGL2RenderingContext, height: number): void {
    const state = nudges.get(gl);
    if (!state) { nudges.set(gl, { height, programs: new Map() }); return; }
    if (state.height === height) return;
    state.height = height;
    setNudge(gl, state.programs, nudgeOf(height));
}

/**
 * Compile and link a pack's GLSL program; a compile or link error throws with `label` and the GL log, and leaves
 * nothing behind. A vertex shader with `main()` and `gl_Position` is wrapped so its geometry follows WebGPU's edge
 * rule: it gains a uniform and a wrapper `main`, so it must not declare `ae_main` or `ae_EdgeNudge` itself.
 */
export function compileGlProgram(gl: WebGL2RenderingContext, vertex: string, fragment: string, label: string): WebGLProgram {
    const shaders: WebGLShader[] = [];
    const program = gl.createProgram();
    if (!program) throw new Error(`${label}: could not create WebGL program`);
    const nudged = MAIN.test(vertex) && vertex.includes('gl_Position');
    if (nudged) vertex = `${vertex.replace(MAIN, 'void ae_main()')}\nuniform float ${NUDGE};\nvoid main() { ae_main(); gl_Position.y += ${NUDGE} * gl_Position.w; }\n`;
    try {
        for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
            const shader = gl.createShader(type);
            if (!shader) throw new Error(`${label}: could not create WebGL shader`);
            shaders.push(shader); gl.shaderSource(shader, source); gl.compileShader(shader);
            if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(`${label}: ${type === gl.VERTEX_SHADER ? 'vertex' : 'fragment'} shader: ${gl.getShaderInfoLog(shader)}`);
            gl.attachShader(program, shader);
        }
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`${label}: program link: ${gl.getProgramInfoLog(program)}`);
        const at = nudged ? gl.getUniformLocation(program, NUDGE) : null;
        if (at) {
            let state = nudges.get(gl);
            if (!state) { state = { height: typeof gl.drawingBufferHeight === 'number' ? gl.drawingBufferHeight : 1, programs: new Map() }; nudges.set(gl, state); }
            state.programs.set(program, at);
            setNudge(gl, new Map([[program, at]]), nudgeOf(state.height));
        }
        return program;
    } catch (error) { gl.deleteProgram(program); throw error; }
    finally { for (const shader of shaders) gl.deleteShader(shader); }
}

/** A copy of the scene's depth a pack can sample while the real depth buffer is still attached for drawing (sampling that would be a feedback loop). One per pack; resized on demand. */
export class GlDepthCopy {
    private framebuffer: WebGLFramebuffer | null = null;
    private texture: WebGLTexture | null = null;
    private width = 0; private height = 0;
    constructor(private readonly gl: WebGL2RenderingContext) {}
    /** Copy the full scene depth, restoring both framebuffer bindings and scissor enable. */
    copy(bag: WebGl2Bag): WebGLTexture {
        const gl=this.gl, read=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING) as WebGLFramebuffer|null, draw=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING) as WebGLFramebuffer|null;
        const scissor=gl.isEnabled(gl.SCISSOR_TEST);
        try {
            if(this.width!==bag.width||this.height!==bag.height){this.dispose();this.width=bag.width;this.height=bag.height;this.framebuffer=gl.createFramebuffer()!;this.texture=gl.createTexture()!;
                gl.bindTexture(gl.TEXTURE_2D,this.texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,this.width,this.height,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
                gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
                gl.bindFramebuffer(gl.FRAMEBUFFER,this.framebuffer);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,this.texture,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
                if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw new Error('WebGL depth snapshot framebuffer incomplete');
            }
            gl.disable(gl.SCISSOR_TEST);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,bag.framebuffer??read);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,this.framebuffer);
            gl.blitFramebuffer(0,0,this.width,this.height,0,0,this.width,this.height,gl.DEPTH_BUFFER_BIT,gl.NEAREST);
            return this.texture!;
        } finally {gl.bindFramebuffer(gl.READ_FRAMEBUFFER,read);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,draw);if(scissor)gl.enable(gl.SCISSOR_TEST);}
    }
    /** Release the snapshot on game destruction, resize or context loss. */
    dispose():void {this.gl.deleteTexture(this.texture);this.gl.deleteFramebuffer(this.framebuffer);this.texture=null;this.framebuffer=null;this.width=this.height=0;}
}
