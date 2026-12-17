// Chạy: npm test  (node --test, Node ≥ 22.18 tự bỏ kiểu TypeScript)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ZONES,
  captionFontSize,
  countUpValue,
  cursorOn,
  formatViNumber,
  giftRowBlur,
  lineStart,
  litWordCount,
  mascotIconFor,
  recedeState,
  resolveMascotSource,
  typedText,
  zonesAreValid,
  signFontSizes,
  DEFAULT_SIGN_BOX,
  STACK_IN_DELAY,
  STACK_OUT_FRAMES,
} from './stackLogic.ts';

test('formatViNumber: dấu thập phân phẩy, nghìn chấm, dấu +/−', () => {
  assert.equal(formatViNumber(34.75, 2), '34,75');
  assert.equal(formatViNumber(601800), '601.800');
  assert.equal(formatViNumber(1234567.5, 1), '1.234.567,5');
  assert.equal(formatViNumber(34.75, 2, 'always'), '+34,75');
  assert.equal(formatViNumber(-7.43, 2, 'always'), '−7,43');
  assert.equal(formatViNumber(-7.43, 2), '-7,43');
  assert.equal(formatViNumber(-7.43, 2, 'never'), '7,43');
  assert.equal(formatViNumber(0, 2, 'always'), '0,00');
  assert.equal(formatViNumber(-0.001, 2, 'always'), '0,00');
});

test('countUpValue: bắt đầu từ from, kết thúc đúng to, không vượt', () => {
  assert.equal(countUpValue(34.75, 0, 10, 30), 0);
  assert.equal(countUpValue(34.75, 40, 10, 30), 34.75);
  assert.equal(countUpValue(34.75, 999, 10, 30), 34.75);
  const mid = countUpValue(34.75, 25, 10, 30);
  assert.ok(mid > 0 && mid < 34.75);
  // đơn điệu tăng
  let last = -1;
  for (let f = 0; f <= 45; f++) {
    const v = countUpValue(7.43, f, 5, 30);
    assert.ok(v >= last);
    last = v;
  }
  assert.equal(countUpValue(2, 3, 0, 0, 1), 2);
  assert.equal(countUpValue(2, 0, 0, 10, 1), 1);
});

test('litWordCount: sáng theo tỉ lệ chữ đã đọc', () => {
  assert.equal(litWordCount(4, undefined, 1), 4);
  assert.equal(litWordCount(4, [1, 2, 3, 4], 0), 0);
  assert.equal(litWordCount(4, [1, 2, 3, 4], 2.0), 2);
  assert.equal(litWordCount(3, [1, 2, 3, 4, 5, 6], 5.99), 3);
  assert.equal(litWordCount(3, [1, 2, 3, 4, 5, 6], 1), 1);
});

test('captionFontSize: câu dài thì chữ nhỏ lại để giữ 1–2 dòng', () => {
  assert.equal(captionFontSize('Shop Yêu Thích'), 74);
  assert.ok(captionFontSize('Còn 601.800 shop, ít hơn gần 48.000') < 74);
  assert.ok(captionFontSize('x'.repeat(60)) <= 50);
  // 2 dòng × ~960 px: số ký tự × cỡ chữ × 0,55 (độ rộng trung bình chữ đậm) không vượt 2 dòng
  for (const s of ['Doanh số 4 sàn tăng 34,75%', 'Shop nhỏ muốn trụ: soi chỗ nào trước?', 'Theo dõi Học viện Ecom · mỗi ngày 1 mẹo']) {
    const n = Array.from(s).length;
    assert.ok(n * captionFontSize(s) * 0.55 <= 960 * 2, s);
  }
});

test('recedeState: thẻ cũ mờ + thu nhỏ rồi tắt; thẻ mới vào khi thẻ cũ đã tắt hẳn', () => {
  assert.deepEqual(recedeState(0), { opacity: 1, scale: 1, y: -0 });
  const half = recedeState(STACK_OUT_FRAMES / 2)!;
  assert.ok(half.opacity < 1 && half.scale < 1 && half.y < 0);
  assert.equal(recedeState(STACK_OUT_FRAMES), null);
  // thẻ mới chỉ bắt đầu vào khi thẻ cũ đã tắt hẳn
  assert.equal(recedeState(STACK_IN_DELAY), null);
});

test('lineStart: theo mốc câu, thiếu câu thì theo tỉ lệ cảnh', () => {
  const sc = { start: 10, end: 20, captions: [{ start: 10 }, { start: 13 }] };
  assert.equal(lineStart(sc, 1, 0.5), 13);
  assert.equal(lineStart(sc, 5, 0.5), 15);
  assert.equal(lineStart(sc, undefined, 0.4), 14);
});

test('typedText: gõ từng ký tự Unicode (BẢNG), con trỏ nhấp nháy', () => {
  assert.equal(typedText('BẢNG', 0), '');
  assert.equal(typedText('BẢNG', 8), 'B');
  assert.equal(typedText('BẢNG', 12), 'BẢ');
  assert.equal(typedText('BẢNG', 200), 'BẢNG');
  // dạng tổ hợp (NFD) vẫn ra 4 ký tự
  assert.equal(Array.from(typedText('BẢNG'.normalize('NFD'), 200)).length, 4);
  assert.equal(cursorOn(0), true);
  assert.equal(cursorOn(15), false);
});

test('linh vật: PNG có thì dùng, thiếu tư thế thì về SVG giữ chỗ', () => {
  const files = new Set(['mascot/idle.png', 'mascot/question.png']);
  assert.deepEqual(resolveMascotSource('question', 'png', files), { pose: 'question', source: 'png', file: 'mascot/question.png' });
  assert.deepEqual(resolveMascotSource('heart', 'png', files), { pose: 'heart', source: 'svg' });
  assert.deepEqual(resolveMascotSource('question', 'svg', files), { pose: 'question', source: 'svg' });
  assert.deepEqual(resolveMascotSource('khong-co', 'png', files), { pose: 'idle', source: 'png', file: 'mascot/idle.png' });
  assert.equal(resolveMascotSource('idle', 'png', new Set(['nv/idle.png']), 'nv').source, 'png');
});

test('linh vật: biểu tượng cảm xúc chỉ vẽ thêm cho PNG (tắt được bằng icons:false)', () => {
  assert.equal(mascotIconFor('question', 'png', undefined), 'question');
  assert.equal(mascotIconFor('surprise', 'png', true), 'bang');
  assert.equal(mascotIconFor('question', 'png', false), null);
  assert.equal(mascotIconFor('question', 'svg', true), null);
  assert.equal(mascotIconFor('idle', 'png', true), null);
});

test('thẻ quà: dòng đầu rõ, dòng sau mờ dần', () => {
  assert.equal(giftRowBlur(0, 3), 0);
  assert.equal(giftRowBlur(2, 3), 0);
  assert.ok(giftRowBlur(3, 3) > 0);
  assert.ok(giftRowBlur(5, 3) >= giftRowBlur(3, 3));
});

test('bố cục 3 tầng: không chồng nhau, trong vùng an toàn, thẻ ~40% chiều cao', () => {
  assert.ok(zonesAreValid());
  assert.ok(ZONES.mascot.top + ZONES.mascot.size <= 1574 - 8, 'linh vật cách mép vùng an toàn đáy ≥ 8 px');
  const cardShare = (ZONES.cards.bottom - ZONES.cards.top) / 1920;
  assert.ok(cardShare > 0.35 && cardShare < 0.45, String(cardShare));
});

test('chữ trên biển: vừa khung, từ khoá ngắn thì to hơn', () => {
  const w = 420 * DEFAULT_SIGN_BOX[2];
  const h = 420 * DEFAULT_SIGN_BOX[3];
  const [a, b] = signFontSizes(['BÌNH LUẬN', 'BẢNG'], w, h);
  assert.ok(b > a);
  assert.ok((a + b) * 1.05 <= h + 1);
  assert.ok(Array.from('BÌNH LUẬN').length * a * 0.5 <= w + 1);
  assert.deepEqual(signFontSizes([], w, h), []);
});
