import { ApiError } from './api';
import { errorMessages } from './api-errors';
import { needsProcessing, targetSize } from './prepare-image';

describe('errorMessages', () => {
  it('shows every validation message from the API', () => {
    const err = new ApiError(400, 'a, b', ['Subtítulo: use no máximo 200 caracteres.', 'Preço atual: informe um valor válido.']);
    expect(errorMessages(err)).toEqual(['Subtítulo: use no máximo 200 caracteres.', 'Preço atual: informe um valor válido.']);
  });

  it.each([
    [new ApiError(401, 'Unauthorized'), /sessão expirou/],
    [new ApiError(413, 'Request Entity Too Large'), /5 MB/],
    [new ApiError(500, 'Internal Server Error'), /servidor teve um problema/],
    [new TypeError('Failed to fetch'), /Sem conexão/],
    [new Error('“a.heic”: formato não suportado.'), /formato não suportado/],
  ])('explains %s', (err, expected) => {
    expect(errorMessages(err)[0]).toMatch(expected);
  });
});

describe('image preparation', () => {
  it('shrinks to the longest side, keeping the ratio', () => {
    expect(targetSize(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(targetSize(800, 600, 1600)).toEqual({ width: 800, height: 600 });
  });

  it('only reprocesses what needs it', () => {
    const small = { size: 40_000, type: 'image/webp' };
    expect(needsProcessing(small, 1024, 1024)).toBe(false);
    expect(needsProcessing({ ...small, size: 8_000_000 }, 1024, 1024)).toBe(true);
    expect(needsProcessing(small, 4032, 3024)).toBe(true);
    expect(needsProcessing({ ...small, type: 'image/avif' }, 500, 500)).toBe(true);
  });
});
