# Web phim tự động – hướng dẫn chạy 0 đồng

## A. Đưa web lên mạng (khoảng 30–45 phút, miễn phí)
1. Tạo tài khoản GitHub (miễn phí) → tạo repo mới (Public), tải toàn bộ thư mục này lên (nhánh `main`).
2. Lấy API key TMDB: đăng ký themoviedb.org → Settings → API → chọn "Developer" (dùng miễn phí cho dự án cá nhân).
3. Trên repo: Settings → Secrets and variables → Actions:
   - Tab **Secrets**: thêm `TMDB_API_KEY` = key vừa lấy.
   - Tab **Variables**: thêm `SITE_URL` (ví dụ `https://tenban.github.io/ten-repo`), `SITE_NAME` (tên web).
4. Settings → Pages → Source: **GitHub Actions**.
5. Tab Actions → chạy workflow "Build & Deploy" (Run workflow). Xong là web online; sau đó tự cập nhật mỗi ngày.

## B. Thử trên máy
`node build.mjs` (không cần key, dùng dữ liệu mẫu) rồi mở thư mục `dist/`.
Có key: `TMDB_API_KEY=xxx SITE_URL=http://localhost:8080 node build.mjs`

## C. Phần quyết định có ra tiền hay không
- **Nhận xét riêng**: tạo file `data/editorial/<id phim>.md` (id là số đầu của URL phim). 150–300 chữ do bạn viết cho mỗi phim. Trang không có nội dung riêng thường bị Google xếp thấp và AdSense từ chối.
- **Tên miền riêng** (~250k–300k/năm, đây là khoản duy nhất không miễn phí): AdSense thường không duyệt site nằm trên tên miền phụ miễn phí như github.io. Có tên miền thì đặt vào Pages → Custom domain và đổi `SITE_URL`.
- **Xin AdSense** khi có ~30 trang có nhận xét riêng + trang Giới thiệu/Chính sách (đã tạo sẵn; nhớ điền email liên hệ trong build.mjs). Duyệt xong thêm Variable `ADSENSE_CLIENT` = `ca-pub-...`.
- **Giấy phép TMDB**: gói miễn phí chỉ cho phi thương mại. Khi bật quảng cáo, liên hệ TMDB xin giấy phép thương mại (hoặc đổi nguồn dữ liệu).
- Trước khi có tên miền, kiếm tiền bằng **affiliate** (link nền tảng xem phim, sách, đĩa) gắn trong phần nhận xét.
