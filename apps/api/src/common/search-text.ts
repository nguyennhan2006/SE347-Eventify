/** "Đêm Nhạc Ánh Trăng" -> "dem nhac anh trang". Used for accent-insensitive search. */
export function toSearchText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}
