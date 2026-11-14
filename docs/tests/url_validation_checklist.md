# Manual Verification Checklist: URL Validation & Previews

This checklist verifies the fixes applied to `communityFileSrc` and `sanitizeSafeUrl` on branch `fix/security-xss-and-links`.

## Automated Tests
Run automated test suite:
```bash
npx tsx src/lib/utils/urlValidation.test.ts
```
Expected output:
`✓ All URL validation & XSS prevention tests passed successfully!`

---

## Manual Verification Steps on Preview Deployment

### 1. Local Blob Previews in Dialogs
- **Action**: Go to `/community` -> Click "منشور جديد" (New Post) -> Attach an image or video from your device.
- **Expected Behavior**: The image or video preview displays immediately inside the modal before publishing. (Verified: `URL.createObjectURL()` `blob:` URLs are allowed and not blanked).
- **Edit Dialog**: Edit an existing post with media -> Replace or keep attachment -> Verify preview appears.

### 2. HTTPS Document Opening & File Proxy
- **Action**: In `/community`, open a post with an attached PDF or external link, or go to `/instructor/grading` and click on student work links.
- **Expected Behavior**:
  - `https://` external files open normally in a new tab.
  - Vercel Blob private documents are safely routed through `/api/community/file?url=...` with authentication.

### 3. XSS Protocol Blocking
- **Action**: Inspect submitted links or post attachments with malicious payloads:
  - `javascript:alert(1)`
  - `data:text/html,...`
  - `vbscript:...`
  - `file:///...`
  - `//evil.com/payload` (protocol-relative)
- **Expected Behavior**:
  - `communityFileSrc` returns `undefined`.
  - Links fall back to `#` or are rendered as plain non-clickable text with security warnings.
  - No scripts execute in the browser.
