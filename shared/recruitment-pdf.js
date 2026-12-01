export const RECRUITMENT_PDF_MAX_BYTES = 8 * 1024 * 1024;

export function getRecruitmentPdfError(url) {
  if (url === '') return '';
  if (typeof url !== 'string') return 'Le document doit être un fichier PDF valide.';
  const prefix = 'data:application/pdf;base64,';
  if (!url.startsWith(prefix)) return 'Le document doit être un fichier PDF valide.';
  const base64 = url.slice(prefix.length);
  if (base64.length > Math.ceil(RECRUITMENT_PDF_MAX_BYTES / 3) * 4) return 'Le PDF doit faire au maximum 8 Mo.';
  if (!base64.startsWith('JVBERi0') || base64.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) {
    return 'Le document doit être un fichier PDF valide.';
  }
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return base64.length / 4 * 3 - padding > RECRUITMENT_PDF_MAX_BYTES ? 'Le PDF doit faire au maximum 8 Mo.' : '';
}
