// tests/url-validation.test.ts
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { communityFileSrc } from '@/lib/utils/communityUpload';
import { isSafeHttpUrl, sanitizeSafeUrl } from '@/lib/utils/sanitize';

describe('PHASE 0 SECURITY & URL VALIDATION INTEGRATION', () => {
  it('preserves blob: URLs for local media previews in dialogs', () => {
    const blobUrl = 'blob:http://localhost:3000/8d438965-02b8-4d51-b0be-0c67ca846740';
    assert.equal(
      communityFileSrc(blobUrl),
      blobUrl,
      'Blob URL should be preserved for local preview in post dialogs'
    );
  });

  it('allows safe HTTPS URLs to open external files and documents', () => {
    const httpsUrl = 'https://example.com/documents/report.pdf';
    assert.equal(
      communityFileSrc(httpsUrl),
      httpsUrl,
      'HTTPS URLs should be allowed to open files'
    );
  });

  it('routes private Vercel Blob URLs through the authenticated /api/community/file proxy', () => {
    const vercelBlobUrl = 'https://abc123.public.blob.vercel-storage.com/community/image/test.png';
    assert.equal(
      communityFileSrc(vercelBlobUrl),
      `/api/community/file?url=${encodeURIComponent(vercelBlobUrl)}`,
      'Vercel Blob URLs must route through the authenticated /api/community/file proxy'
    );
  });

  it('blocks javascript: URLs across communityFileSrc, isSafeHttpUrl, and sanitizeSafeUrl', () => {
    assert.equal(communityFileSrc('javascript:alert(1)'), undefined);
    assert.equal(isSafeHttpUrl('javascript:alert(document.cookie)'), false);
    assert.equal(sanitizeSafeUrl('javascript:alert(1)'), null);
  });

  it('blocks dangerous schemes (data:, vbscript:, file:)', () => {
    assert.equal(communityFileSrc('data:text/html,<script>alert(1)</script>'), undefined);
    assert.equal(isSafeHttpUrl('data:text/html;base64,PHNjcmlwdD4='), false);
    assert.equal(sanitizeSafeUrl('data:text/html,xss'), null);

    assert.equal(communityFileSrc('vbscript:msgbox("xss")'), undefined);
    assert.equal(isSafeHttpUrl('vbscript:msgbox("xss")'), false);
    assert.equal(sanitizeSafeUrl('vbscript:msgbox("xss")'), null);

    assert.equal(communityFileSrc('file:///etc/passwd'), undefined);
    assert.equal(isSafeHttpUrl('file:///etc/passwd'), false);
    assert.equal(sanitizeSafeUrl('file:///etc/passwd'), null);
  });

  it('blocks protocol-relative URLs (//evil.com)', () => {
    assert.equal(communityFileSrc('//evil.com/malicious.js'), undefined);
    assert.equal(isSafeHttpUrl('//evil.com/payload'), false);
    assert.equal(sanitizeSafeUrl('//evil.com/payload'), null);
  });

  it('permits internal safe relative paths', () => {
    assert.equal(communityFileSrc('/assets/logo.svg'), '/assets/logo.svg');
    assert.equal(isSafeHttpUrl('/assets/logo.svg'), true);
    assert.equal(sanitizeSafeUrl('/assets/logo.svg'), '/assets/logo.svg');
  });
});
