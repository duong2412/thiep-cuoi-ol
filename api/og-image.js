import { readManifest } from './photos.js';

// Open Graph image: luôn trỏ tới ảnh bìa hiện tại trong manifest.
// Các app chat (Zalo, Messenger, Telegram...) không chạy JavaScript nên
// không đọc được ảnh bìa qua manifest; route này chuyển hướng 302 tới
// URL ảnh bìa thật để ảnh xem trước luôn cập nhật khi sếp đổi ảnh bìa.
const FALLBACK_COVER_URL = 'https://daihuynh-quynhnhu.vercel.app/assets/images/bg.webp';

export default async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');

    let coverUrl = FALLBACK_COVER_URL;
    try {
        const manifest = await readManifest();
        if (typeof manifest?.background === 'string' && manifest.background.trim()) {
            coverUrl = manifest.background.trim();
        }
    } catch {
        // Redis lỗi thì dùng ảnh bìa mặc định trong repo.
    }

    return res.redirect(302, coverUrl);
}
