import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  getProcessStandardImagePreviewUrls,
  isSupportedProcessStandardImage,
  PROCESS_STANDARD_IMAGE_MAX_SIZE,
} from './apiProcessStandardImages'

const createSignedUrlsMock = vi.hoisted(() => vi.fn())

vi.mock('./supabase', () => ({
  default: {
    storage: {
      from: () => ({
        createSignedUrls: createSignedUrlsMock,
      }),
    },
  },
}))

describe('process standard image validation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('accepts the image formats supported by the storage bucket', () => {
    expect(
      isSupportedProcessStandardImage(
        new File(['png'], 'fixture.png', { type: 'image/png' }),
      ),
    ).toBe(true)
    expect(
      isSupportedProcessStandardImage(
        new File(['jpg'], 'fixture.jpg', { type: 'image/jpeg' }),
      ),
    ).toBe(true)
    expect(
      isSupportedProcessStandardImage(
        new File(['webp'], 'fixture.webp', { type: 'image/webp' }),
      ),
    ).toBe(true)
  })

  it('rejects unsupported mime types', () => {
    expect(
      isSupportedProcessStandardImage(
        new File(['text'], 'fixture.txt', { type: 'text/plain' }),
      ),
    ).toBe(false)
    expect(PROCESS_STANDARD_IMAGE_MAX_SIZE).toBe(10 * 1024 * 1024)
  })

  it('skips network request for empty paths and deduplicates batch signed URL requests', async () => {
    expect(await getProcessStandardImagePreviewUrls(['', '   '])).toEqual({})
    expect(createSignedUrlsMock).not.toHaveBeenCalled()

    createSignedUrlsMock.mockResolvedValue({
      data: [
        { path: 'a.png', signedUrl: 'https://cdn.example/a.png', error: null },
        { path: 'b.png', signedUrl: null, error: 'not found' },
      ],
      error: null,
    })

    const result = await getProcessStandardImagePreviewUrls([
      ' a.png ',
      'a.png',
      'b.png',
    ])

    expect(createSignedUrlsMock).toHaveBeenCalledWith(['a.png', 'b.png'], 300)
    expect(result).toEqual({ 'a.png': 'https://cdn.example/a.png' })
  })
})
