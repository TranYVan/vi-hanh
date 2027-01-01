/** Bỏ dấu tiếng Việt và viết thường, để tìm kiếm không dấu. */
export const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
