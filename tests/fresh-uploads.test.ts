import { describe, expect, it, vi } from 'vitest';
import { uploadFresh } from '../src/render/fresh-uploads';

const [ARRAY_BUFFER, ELEMENT_ARRAY_BUFFER, COPY_WRITE_BUFFER, UNIFORM_BUFFER, DYNAMIC_DRAW] = [1, 2, 3, 4, 5];

function setUp() {
  const [bufferData, bufferSubData] = [vi.fn(), vi.fn()];
  const gl = { ARRAY_BUFFER, ELEMENT_ARRAY_BUFFER, COPY_WRITE_BUFFER, UNIFORM_BUFFER, DYNAMIC_DRAW, bufferData, bufferSubData } as unknown as WebGL2RenderingContext;
  uploadFresh(gl);
  return { gl, bufferData, bufferSubData };
}

describe('uploadFresh', () => {
  const data = new Float32Array(8);

  it.each([
    ['vertices', ARRAY_BUFFER],
    ['indices', ELEMENT_ARRAY_BUFFER],
    ['indices by way of the copy target', COPY_WRITE_BUFFER],
  ])('gives %s new storage of the full size, however little has changed', (_, target) => {
    const { gl, bufferData, bufferSubData } = setUp();
    gl.bufferSubData(target, 0, data, 0, 3);
    expect(bufferData.mock.calls).toEqual([[target, data, DYNAMIC_DRAW]]);
    expect(bufferSubData).not.toHaveBeenCalled();
  });

  it.each([
    ['uniforms', UNIFORM_BUFFER, 0, 0],
    ['a later part of the vertices', ARRAY_BUFFER, 16, 4],
  ])('writes %s as before', (_, target, offset, start) => {
    const { gl, bufferData, bufferSubData } = setUp();
    gl.bufferSubData(target, offset, data, start, 4);
    expect(bufferSubData.mock.calls).toEqual([[target, offset, data, start, 4]]);
    expect(bufferData).not.toHaveBeenCalled();
  });
});
