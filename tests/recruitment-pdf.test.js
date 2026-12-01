import test from 'node:test';
import assert from 'node:assert/strict';
import { getRecruitmentPdfError, RECRUITMENT_PDF_MAX_BYTES } from '../shared/recruitment-pdf.js';

const pdf = (bytes) => `data:application/pdf;base64,${bytes.toString('base64')}`;

test('PDF attachment is optional and valid PDF data is accepted', () => {
  assert.equal(getRecruitmentPdfError(''), '');
  assert.equal(getRecruitmentPdfError(pdf(Buffer.from('%PDF-1.4\n%%EOF'))), '');
});

test('rejects non-PDF files and malformed base64', () => {
  for (const value of [null, 1, 'https://example.com/file.pdf', 'data:image/png;base64,JVBERi0x',
    pdf(Buffer.from('<script>alert(1)</script>')), 'data:application/pdf;base64,JVBERi0!',
    'data:application/pdf;base64,JVBERi0xA']) {
    assert.match(getRecruitmentPdfError(value), /PDF valide/);
  }
});

test('enforces the 8 MiB limit on decoded bytes, including base64 padding', () => {
  const bytes = Buffer.alloc(RECRUITMENT_PDF_MAX_BYTES + 1, 32);
  bytes.write('%PDF-1.4');
  assert.equal(getRecruitmentPdfError(pdf(bytes.subarray(0, RECRUITMENT_PDF_MAX_BYTES))), '');
  assert.match(getRecruitmentPdfError(pdf(bytes)), /8 Mo/);
});
