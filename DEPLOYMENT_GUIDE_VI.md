# HƯỚNG DẪN TRIỂN KHAI MIỄN PHÍ – KREDIVO × CELLPHONES INSTALLMENT CALCULATOR

Tài liệu này hướng dẫn từng bước bằng tiếng Việt dành cho người **không chuyên lập trình** để triển khai hoàn chỉnh ứng dụng lên Internet hoàn toàn miễn phí bằng **MongoDB Atlas M0 + GitHub + Vercel Hobby**.

> [!IMPORTANT]
> **Lưu ý về giới hạn gói miễn phí (cần kiểm tra lại trước khi vận hành chính thức):**
> - **MongoDB Atlas M0 (Free Tier):** ~512 MB dung lượng lưu trữ, kết nối đồng thời giới hạn (~500 connections), chia sẻ RAM/CPU, không có backup tự động định kỳ. Ứng dụng đã cấu hình **TTL Index** tự xóa bản ghi sau 365 ngày (`DATA_RETENTION_DAYS`) và **connection caching** để tiết kiệm tối đa dung lượng & kết nối.
> - **Vercel Hobby (Free Tier):** Dành cho mục đích cá nhân/phi thương mại nội bộ quy mô nhỏ, có giới hạn băng thông và lượt chạy Serverless Function mỗi tháng. Trước khi triển khai diện rộng cho nhiều cửa hàng, cần kiểm tra điều khoản hiện hành của Vercel Hobby và MongoDB Atlas M0.

---

## PHẦN A – THIẾT LẬP CƠ SỞ DỮ LIỆU (MONGODB ATLAS M0)

### Bước 1: Tạo tài khoản MongoDB Atlas
1. Truy cập: https://www.mongodb.com/atlas
2. Bấm **Try Free** → đăng ký bằng email công việc hoặc tài khoản Google.
3. Chọn mục đích sử dụng bất kỳ rồi bấm **Finish**.

### Bước 2: Tạo Cluster miễn phí (M0)
1. Ở màn hình tạo Database, chọn gói **M0 Free** (miễn phí trọn đời, không cần thẻ tín dụng).
2. Chọn nhà cung cấp **AWS** và khu vực gần Việt Nam nhất: **Singapore (`ap-southeast-1`)** để phản hồi nhanh nhất.
3. Đặt tên Cluster (ví dụ: `KredivoCellphoneS`) → bấm **Create Deployment**.

### Bước 3: Tạo Database User (nguyên tắc quyền tối thiểu)
1. Vào mục **Database Access** (menu bên trái) → bấm **Add New Database User**.
2. Chọn xác thực **Password**:
   - **Username:** ví dụ `kredivo_app_user`
   - **Password:** bấm **Autogenerate Secure Password** (tối thiểu 16 ký tự gồm chữ hoa, chữ thường, số) và **copy lưu lại ngay**. Tránh các ký tự đặc biệt như `@`, `:`, `/` trong mật khẩu hoặc phải URL-encode nếu dùng.
3. Ở phần **Database User Privileges**, chọn **Grant Specific Privileges**:
   - Role: `readWrite`
   - Database: `kredivo_cellphones` (chỉ cấp quyền đọc/ghi đúng database của ứng dụng, không cấp quyền `atlasAdmin`).
4. Bấm **Add User**.

### Bước 4: Cấu hình Network Access (cho phép Vercel kết nối)
1. Vào mục **Network Access** (menu bên trái) → bấm **Add IP Address**.
2. Bấm **Allow Access from Anywhere** (giá trị `0.0.0.0/0`) → bấm **Confirm**.
3. **Giải thích rủi ro & biện pháp bù:**
   - *Vì sao phải mở `0.0.0.0/0`?* Vercel Hobby không cung cấp địa chỉ IP cố định cho Serverless Functions, nên nếu chỉ whitelist 1 IP cố định ứng dụng sẽ không kết nối được Database.
   - *Biện pháp bù:* Luôn dùng **mật khẩu DB rất mạnh** (16+ ký tự ngẫu nhiên), **chỉ cấp quyền `readWrite` trên đúng 1 database** `kredivo_cellphones`, và **tuyệt đối không để lộ `MONGODB_URI`** ra GitHub hay phía trình duyệt.

### Bước 5: Lấy chuỗi kết nối (MongoDB Connection String)
1. Vào mục **Database** → bấm nút **Connect** trên Cluster vừa tạo.
2. Chọn **Drivers** (Node.js).
3. Copy chuỗi có dạng:
   ```text
   mongodb+srv://kredivo_app_user:<password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
   ```
4. Thay `<password>` bằng mật khẩu đã tạo ở Bước 3, và thêm tên database `/kredivo_cellphones` trước dấu `?`:
   ```text
   mongodb+srv://kredivo_app_user:MAT_KHAU_MANH@cluster0.xxxxx.mongodb.net/kredivo_cellphones?retryWrites=true&w=majority
   ```

---

## PHẦN B – CẤU HÌNH MÔI TRƯỜNG & CHẠY THỬ TRÊN MÁY TÍNH

### Bước 6: Tạo file `.env.local`
1. Trong thư mục dự án, copy file `.env.example` thành một file mới tên là **`.env.local`**.
2. **Quan trọng:** File `.env.local` đã được liệt kê trong `.gitignore` nên sẽ **không bao giờ bị đẩy lên GitHub**.

### Bước 7: Tạo mã hash bcrypt cho tài khoản nhân viên (`npm run hash-password`)
Ứng dụng không lưu mật khẩu dạng văn bản thường. Để tạo tài khoản cho từng nhân viên:
1. Mở Terminal tại thư mục dự án, chạy lệnh:
   ```bash
   npm run hash-password
   ```
   (Hoặc truyền trực tiếp: `npm run hash-password -- NV001 MatKhauManh2026`)
2. Nhập mã nhân viên (ví dụ `NV001`) và mật khẩu/PIN cho nhân viên đó.
3. Copy dòng kết quả có dạng:
   ```text
   NV001:$2a$10$xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
   ```
4. Nếu có nhiều nhân viên, nối nhau bằng dấu phẩy `,` (không xuống dòng):
   ```text
   NV001:$2a$10$hash1...,NV002:$2a$10$hash2...
   ```

### Bước 8: Điền đầy đủ biến môi trường vào `.env.local`
Mở file `.env.local` và điền:
```env
MONGODB_URI=mongodb+srv://kredivo_app_user:MAT_KHAU_MANH@cluster0.xxxxx.mongodb.net/kredivo_cellphones?retryWrites=true&w=majority
AUTH_SECRET=thay_bang_chuoi_bi_mat_ngau_nhien_toi_thieu_32_ky_tu_khong_doan_duoc
STAFF_ACCOUNTS=NV001:$2a$10$hash_nv001...,NV002:$2a$10$hash_nv002...
DATA_RETENTION_DAYS=365
```
> **Mẹo tạo `AUTH_SECRET` ngẫu nhiên an toàn:** chạy trong terminal:
> `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

### Bước 9: Chạy thử trên máy tính (`localhost`)
1. Cài đặt thư viện (chỉ cần chạy lần đầu):
   ```bash
   npm install
   ```
2. Chạy server phát triển:
   ```bash
   npm run dev
   ```
3. Mở trình duyệt truy cập http://localhost:3000 → ứng dụng tự chuyển sang `/login` → đăng nhập bằng `NV001` và mật khẩu đã tạo ở Bước 7 → thử nhập sản phẩm, tính trả góp và bấm **LƯU CHỐT**.

---

## PHẦN C – ĐẨY CODE LÊN GITHUB & DEPLOY LÊN VERCEL

### Bước 10: Đẩy code lên GitHub
1. Đăng nhập https://github.com → bấm **New repository** (nên đặt chế độ **Private** để bảo mật nội bộ).
2. Kiểm tra chắc chắn lệnh `git status` **không** hiện file `.env.local`.
3. Chạy các lệnh sau trong thư mục dự án:
   ```bash
   git init
   git add .
   git commit -m "Initial release: Kredivo x CellphoneS Installment Calculator"
   git branch -M main
   git remote add origin https://github.com/<ten-tai-khoan>/<ten-repo>.git
   git push -u origin main
   ```

### Bước 11: Kết nối GitHub với Vercel
1. Truy cập https://vercel.com → đăng nhập bằng tài khoản GitHub.
2. Bấm **Add New…** → chọn **Project**.
3. Chọn repository GitHub vừa tạo ở Bước 10 → bấm **Import**.

### Bước 12: Cấu hình Environment Variables trên Vercel
Trước khi bấm Deploy, mở mục **Environment Variables** và thêm đủ 4 biến (chọn áp dụng cho cả Production, Preview, Development):
1. `MONGODB_URI`: dán chuỗi kết nối Atlas từ Bước 5.
2. `AUTH_SECRET`: dán chuỗi bí mật 32+ ký tự từ Bước 8.
3. `STAFF_ACCOUNTS`: dán danh sách `MA_NV:BCRYPT_HASH` từ Bước 7.
4. `DATA_RETENTION_DAYS`: `365`.

> **Lưu ý khi dán hash bcrypt lên Vercel:** dán nguyên văn chuỗi bắt đầu bằng `$2a$10$...`, không thêm dấu ngoặc kép thừa.

### Bước 13: Bấm Deploy
1. Bấm **Deploy** và chờ khoảng 1–2 phút để Vercel tự build và phát hành.
2. Khi hoàn tất, Vercel sẽ cấp một địa chỉ dạng `https://<ten-du-an>.vercel.app`.

---

## PHẦN D – KIỂM TRA SAU KHI TRIỂN KHAI (BẮT BUỘC)

### Bước 14: Kiểm tra kết nối Database trên môi trường thực tế
1. Mở đường dẫn Vercel vừa cấp trên iPhone/điện thoại (hoặc trình duyệt máy tính).
2. Xác nhận chưa đăng nhập sẽ tự chuyển sang trang `/login`, và gọi thử `/api/consultations` khi chưa đăng nhập trả về `401`.
3. Đăng nhập bằng mã nhân viên đã cấu hình (ví dụ `NV001`).
4. Thử nhập sai mật khẩu 5 lần liên tiếp cho 1 tài khoản thử nghiệm → xác nhận nhận lỗi **429** chặn tạm thời.

### Bước 15: Kiểm tra đầy đủ chức năng lưu lịch sử
Thực hiện các ca kiểm thử nhanh trên môi trường thật:
1. **Khách thường (REGULAR):**
   - Nhập tên, SĐT dạng `+84 912 345 678`, tên sản phẩm, giá `25.990.000`.
   - Xác nhận ô Gmail **không hiển thị**.
   - Bỏ chọn bảo hiểm → xác nhận phí bảo hiểm chuyển về `0 đ` ngay lập tức. Chọn lại bảo hiểm → xác nhận tiền góp tăng tương ứng.
   - Chưa tick đồng ý lưu thông tin → xác nhận nút **LƯU CHỐT** bị khóa.
   - Tick đồng ý → bấm **LƯU CHỐT** ở kỳ hạn 9 tháng (phí hệ thống `22.000 đ/tháng`).
   - Kiểm tra bản ghi mới xuất hiện ngay bên dưới (không tải lại trang), SĐT hiển thị dạng che `0912 *** 678`; bấm **Xem SĐT** để kiểm tra xem số đầy đủ.
2. **Khách HSSV (STUDENT):**
   - Chuyển sang **HSSV** → xác nhận ô Gmail bắt buộc xuất hiện và phí hệ thống cả 4 kỳ hạn đều là `0 đ`.
   - Thử nhập `abc@yahoo.com` → xác nhận báo lỗi chỉ nhận `@gmail.com`.
   - Nhập `sinhvien@gmail.com` → bấm **LƯU CHỐT** → kiểm tra bản ghi hiển thị nhãn `HSSV` kèm Gmail.
3. **Kiểm tra trên MongoDB Atlas:**
   - Vào Atlas → **Browse Collections** → database `kredivo_cellphones` → collection `consultations` → xác nhận bản ghi đã được lưu cùng các index (`clientRequestId` unique, `createdAt` TTL).
4. **Cập nhật tỷ lệ phí trong tương lai:**
   - Khi Kredivo thay đổi mức phí bảo hiểm hoặc phí hệ thống, chỉ cần chỉnh duy nhất file `lib/pricingConfig.ts`, chạy `npm test` rồi `git push` — Vercel sẽ tự động cập nhật.

---

## CÁC ĐIỂM CẦN NGHIỆP VỤ & PHÁP CHẾ XÁC NHẬN TRƯỚC KHI VẬN HÀNH CHÍNH THỨC

1. **Công thức phí bảo hiểm `0.59%`:**
   - Hiện ứng dụng tính `I = Giá sản phẩm × 0.0059` (tính một lần trên tổng giá sản phẩm, chia đều theo số tháng của kỳ hạn) theo PRD v2. Cần bộ phận nghiệp vụ Kredivo xác nhận chính thức cách tính này (nếu khác, chỉ cần chỉnh tại `lib/pricingConfig.ts` hoặc `lib/calculations.ts`).
2. **Nội dung đồng ý thu thập dữ liệu cá nhân (Nghị định 13/2023/NĐ-CP):**
   - Dữ liệu lưu trữ gồm họ tên, SĐT, Gmail (HSSV) là dữ liệu cá nhân theo Nghị định 13/2023/NĐ-CP. Cần bộ phận Pháp chế của Kredivo / CellphoneS rà soát và phê duyệt câu chữ trên checkbox đồng ý (hiện là: *"Khách hàng đồng ý cho lưu thông tin liên hệ (tên, SĐT, Gmail) phục vụ tư vấn"*).
3. **Thời hạn lưu trữ dữ liệu (`DATA_RETENTION_DAYS`):**
   - Hiện mặc định TTL Index tự động xóa bản ghi sau **365 ngày (12 tháng)**. Cần Pháp chế & Nghiệp vụ xác nhận thời hạn lưu trữ chính thức (có thể đổi nhanh qua biến môi trường `DATA_RETENTION_DAYS`).
