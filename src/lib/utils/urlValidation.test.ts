// src/lib/utils/urlValidation.test.ts
import assert from 'node:assert/strict';
import { communityFileSrc } from './communityUpload';
import { isSafeHttpUrl, sanitizeSafeUrl } from './sanitize';

// 1. Blob Preview Test (URL.createObjectURL() local previews in dialogs)
const blobUrl = 'blob:http://localhost:3000/8d438965-02b8-4d51-b0be-0c67ca846740';
assert.equal(
  communityFileSrc(blobUrl),
  blobUrl,
  'Blob URL should be preserved for local preview in post dialogs'
);

// 2. HTTPS file opening
const httpsUrl = 'https://example.com/documents/report.pdf';
assert.equal(
  communityFileSrc(httpsUrl),
  httpsUrl,
  'HTTPS URLs should be allowed to open files'
);

// 3. Private Vercel Blob URLs routed through secure proxy
const vercelBlobUrl = 'https://abc123.public.blob.vercel-storage.com/community/image/test.png';
assert.equal(
  communityFileSrc(vercelBlobUrl),
  `/api/community/file?url=${encodeURIComponent(vercelBlobUrl)}`,
  'Vercel Blob URLs must route through the authenticated /api/community/file proxy'
);

// 4. JavaScript XSS execution blocked
assert.equal(communityFileSrc('javascript:alert(1)'), undefined, 'javascript: URL in communityFileSrc must return undefined');
assert.equal(isSafeHttpUrl('javascript:alert(document.cookie)'), false, 'javascript: URL must be rejected by isSafeHttpUrl');
assert.equal(sanitizeSafeUrl('javascript:alert(1)'), null, 'javascript: URL must be sanitized to null');

// 5. Dangerous schemes (data:, vbscript:, file:) blocked
assert.equal(communityFileSrc('data:text/html,<script>alert(1)</script>'), undefined);
assert.equal(isSafeHttpUrl('data:text/html;base64,PHNjcmlwdD4='), false);
assert.equal(sanitizeSafeUrl('data:text/html,xss'), null);

assert.equal(communityFileSrc('vbscript:msgbox("xss")'), undefined);
assert.equal(isSafeHttpUrl('vbscript:msgbox("xss")'), false);
assert.equal(sanitizeSafeUrl('vbscript:msgbox("xss")'), null);

assert.equal(communityFileSrc('file:///etc/passwd'), undefined);
assert.equal(isSafeHttpUrl('file:///etc/passwd'), false);
assert.equal(sanitizeSafeUrl('file:///etc/passwd'), null);

// 6. Protocol-relative URLs (//evil.com) blocked
assert.equal(communityFileSrc('//evil.com/malicious.js'), undefined, 'Protocol-relative URL must return undefined in communityFileSrc');
assert.equal(isSafeHttpUrl('//evil.com/payload'), false, 'Protocol-relative URL must return false in isSafeHttpUrl');
assert.equal(sanitizeSafeUrl('//evil.com/payload'), null, 'Protocol-relative URL must be sanitized to null');

// 7. Internal safe relative paths allowed
assert.equal(communityFileSrc('/assets/logo.svg'), '/assets/logo.svg');
assert.equal(isSafeHttpUrl('/assets/logo.svg'), true);
assert.equal(sanitizeSafeUrl('/assets/logo.svg'), '/assets/logo.svg');

console.log('✓ All URL validation & XSS prevention tests passed successfully!');
