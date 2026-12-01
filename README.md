# 💌 Thiệp Cưới Online — Đại Huynh & Quỳnh Như

Website thiệp mời cưới online tối ưu cho điện thoại (mobile-first) và máy tính.

## ✨ Tính năng
- Màn hình mở thiệp cá nhân hóa tên khách mời qua tham số `?to=Tên+Khách` (ví dụ: `?to=Anh+Minh`)
- Hiệu ứng nền slideshow ảnh cưới tự chuyển mượt trên cả điện thoại & máy tính
- Nhạc nền tự động phát khi mở thiệp, hỗ trợ giao diện Sáng / Tối
- Đồng hồ đếm ngược đến ngày cưới, lưu lịch nhanh vào Google Calendar & mở Google Maps
- Hộp mừng cưới (copy số tài khoản, hiển thị mã VietQR)
- Sổ lời chúc & xác nhận tham dự

## 🛠️ Chạy & Chỉnh sửa tại máy (Local)

```bash
# Cài đặt thư viện (chỉ cần chạy lần đầu)
npm install

# Chạy server phát triển tại http://localhost:8080
npm run dev

# Build lại file JS nén trong thư mục dist/ trước khi push lên Git
npm run build
```

- Nội dung chính của thiệp nằm tại `index.html`.
- CSS giao diện nằm tại `css/guest.css` và `css/common.css`.
- Ảnh và nhạc nền nằm trong thư mục `assets/`.

## 🌐 Bật link online miễn phí với GitHub Pages
1. Vào **Settings** của repository trên GitHub → chọn mục **Pages** ở cột trái.
2. Tại **Build and deployment** → phần **Branch**, chọn `main` và thư mục `/ (root)` → bấm **Save**.
3. Đợi khoảng 1 phút, thiệp cưới sẽ chạy tại: `https://duong2412.github.io/thiep-cuoi-ol/?to=Khách%20Quý`
