/** The only way in which Pixi calls `bufferSubData`. */
type Write = (target: number, offset: number, data: ArrayBufferView, start?: number, length?: number) => void;

/**
 * Gives shapes new storage at every upload. Pixi writes them into the storage of the frame before, and at least one graphics
 * driver (Chromium under Ubuntu) then draws from a mix of both: long triangles flicker all over the picture.
 */
export function uploadFresh(gl: WebGL2RenderingContext): void {
  // Pixi sends indices by way of COPY_WRITE_BUFFER.
  const shapes: number[] = [gl.ARRAY_BUFFER, gl.ELEMENT_ARRAY_BUFFER, gl.COPY_WRITE_BUFFER];
  const write = gl.bufferSubData.bind(gl) as Write;
  const upload: Write = (target, offset, data, start = 0, length = 0) => {
    // All of `data`, even if only its beginning has changed: the storage must not shrink. A later part goes where the rest is.
    if (shapes.includes(target) && offset === 0 && start === 0) gl.bufferData(target, data, gl.DYNAMIC_DRAW);
    else write(target, offset, data, start, length);
  };
  gl.bufferSubData = upload as typeof gl.bufferSubData;
}
