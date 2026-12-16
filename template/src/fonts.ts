/**
 * fonts.ts — Nạp phông từ file trong `template/public/fonts/` (khai báo ở THEME.fontFaces).
 *
 * Vì sao cần: Remotion render bằng Chromium headless, chỉ thấy phông đã cài trong máy.
 * Nếu `THEME.fontFamily` ghi một phông máy không có (vd. 'Be Vietnam Pro'), video sẽ
 * âm thầm rơi về phông hệ thống. Khai báo file phông ở đây để render giống nhau trên mọi máy.
 * `loadFont` tự giữ render (delayRender) tới khi phông nạp xong; thiếu file → render báo lỗi.
 */
import { loadFont } from '@remotion/fonts';
import { staticFile } from 'remotion';
import { THEME } from './theme';

for (const f of THEME.fontFaces) {
  loadFont({
    family: f.family,
    url: staticFile(`fonts/${f.file}`),
    weight: f.weight ?? '400',
    style: f.style ?? 'normal',
  }).catch((err) => {
    console.error(`Không nạp được phông ${f.family} (${f.file}):`, err);
    throw err;
  });
}
