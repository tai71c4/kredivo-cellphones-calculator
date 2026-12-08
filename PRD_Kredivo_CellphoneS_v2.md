# MASTER PRD v2 – KREDIVO × CELLPHONES INSTALLMENT CALCULATOR

## 1. VAI TRÒ VÀ MỤC TIÊU DỰ ÁN

Bạn là Senior Full-stack Developer có kinh nghiệm xây dựng ứng dụng web thực tế.

**Nhiệm vụ:** Phát triển ứng dụng Web tính toán trả góp dành riêng cho nhân viên tư vấn tài chính Kredivo tại hệ thống CellphoneS.

Mục tiêu chính:

1. Tính toán chính xác số tiền trả góp theo từng kỳ hạn.
2. Hỗ trợ nhân viên tư vấn khách hàng nhanh chóng ngay trên điện thoại.
3. Lưu trữ, quản lý và tra cứu lịch sử tư vấn (kèm thông tin liên hệ khi khách đồng ý) trên MongoDB.

Đây là ứng dụng nội bộ phục vụ công việc, không phải website thương mại điện tử.

### Nguyên tắc phát triển

- Mobile-first, ưu tiên giao diện iPhone.
- Giao diện tối giản, chuyên nghiệp, dễ sử dụng.
- Phản hồi nhanh, không cần tải lại trang khi tính toán.
- Code có cấu trúc rõ ràng, dễ bảo trì và mở rộng.
- Không đánh đổi tính chính xác để lấy giao diện đẹp.
- Không phát sinh chi phí trong phạm vi các gói miễn phí.
- Mọi dữ liệu cá nhân phải được bảo vệ và chỉ lưu khi khách đồng ý.

---

## 2. TECH STACK VÀ KIẾN TRÚC

| Thành phần | Công nghệ |
|---|---|
| Framework | Next.js App Router |
| Ngôn ngữ | TypeScript (strict) |
| Frontend | React |
| CSS | Tailwind CSS |
| Database | MongoDB Atlas M0 |
| ODM | Mongoose |
| Deployment | Vercel Hobby |
| Quản lý trạng thái | React Hooks |
| Test | Vitest (hoặc Jest) |

Không sử dụng dịch vụ trả phí hoặc API tính phí.

Lưu ý: các gói miễn phí có giới hạn tài nguyên và có thể thay đổi chính sách. Phải kiểm tra giới hạn hiện hành của MongoDB Atlas M0 và Vercel Hobby trước khi triển khai, và ghi chú lại trong hướng dẫn.

---

## 3. CẤU TRÚC DATABASE

Tạo Mongoose Model: `Consultation`.

### Schema

| Trường | Kiểu | Ràng buộc |
|---|---|---|
| customerName | String | required, trim, 2–100 ký tự |
| customerPhone | String | required, đã chuẩn hóa về dạng `0xxxxxxxxx` |
| customerEmail | String | **required nếu customerType = STUDENT**; chỉ nhận `@gmail.com`; lưu chữ thường; khách REGULAR thì không lưu (null/undefined) |
| productName | String | required, trim, 2–200 ký tự |
| price | Number | required, số nguyên, min: 1, max: 200.000.000 |
| customerType | String | enum: `STUDENT`, `REGULAR`; default `REGULAR` |
| hasInsurance | Boolean | default: true |
| selectedTerm | Number | enum: [3, 6, 9, 12], required |
| monthlyPayment | Number | required (do Server tính) |
| principalPerMonth | Number | required (do Server tính) |
| insuranceTotal | Number | required (do Server tính) |
| insurancePerMonth | Number | required (do Server tính) |
| systemFeePerMonth | Number | required (do Server tính) |
| consentGiven | Boolean | required, phải bằng `true` |
| consentAt | Date | required, Server tự gán thời điểm lưu |
| staffId | String | required, lấy từ phiên đăng nhập, không nhận từ Client |
| clientRequestId | String | required, **unique index**, chống lưu trùng |
| createdAt | Date | default: Date.now |

Ghi chú: trong DB dùng mã `STUDENT` / `REGULAR`; nhãn tiếng Việt ("HSSV" / "Khách thường") chỉ dùng khi hiển thị.

### Quy tắc dữ liệu liên hệ

- **SĐT:** chấp nhận dạng `0xxxxxxxxx` hoặc `+84xxxxxxxxx`, bỏ khoảng trắng, dấu chấm, dấu gạch. Chuẩn hóa `+84` → `0` trước khi lưu. Regex sau chuẩn hóa: `^0(3|5|7|8|9)\d{8}$`.
- **Email (chỉ HSSV):** regex `^[a-z0-9._%+-]+@gmail\.com$` (không phân biệt hoa thường, lưu chữ thường). Email khác `@gmail.com` bị từ chối với thông báo rõ ràng.
- Nếu `customerType = REGULAR` mà Client vẫn gửi email, Server bỏ qua và không lưu.

### Yêu cầu

- Có validation dữ liệu ở cả Mongoose và tầng API (dùng chung hàm trong `lib/validations.ts`).
- Không cho phép giá bằng 0, âm, không phải số nguyên, hoặc vượt mức tối đa.
- Không cho phép kỳ hạn ngoài danh sách.
- Không lưu dữ liệu thiếu thông tin bắt buộc.
- Tự động sắp xếp lịch sử theo thời gian mới nhất.
- Index: `createdAt: -1`, `customerPhone`, `customerName`, `productName`, `clientRequestId` (unique).
- **TTL index** trên `createdAt` tự xóa sau 12 tháng (giá trị cấu hình được qua biến môi trường hoặc file config).
- Sử dụng MongoDB connection caching (global cache) để tránh tạo nhiều kết nối trên serverless.

---

## 4. LOGIC TÍNH TOÁN NGHIỆP VỤ

Đây là phần quan trọng nhất. Tất cả công thức viết thành utility function độc lập (`lib/calculations.ts`), tái sử dụng ở Frontend và Backend.

**Toàn bộ tỷ lệ và bảng phí phải nằm trong MỘT file cấu hình duy nhất (`lib/pricingConfig.ts`)**, không hard-code rải rác, để sửa khi Kredivo đổi chính sách mà không phải sửa logic.

### 4.1. Các biến số

- `P`: Giá sản phẩm.
- `T`: Kỳ hạn trả góp.
- `I`: Tổng phí bảo hiểm.
- `F`: Phí hệ thống mỗi tháng.

### 4.2. Phí bảo hiểm

- Có chọn bảo hiểm: `I = P × 0.0059` (tính một lần trên tổng giá sản phẩm, chia đều theo kỳ hạn).
- Không chọn: `I = 0`.
- Phí bảo hiểm mỗi tháng: `I_month = I / T`.

> Ghi chú nghiệp vụ: cách hiểu "0.59% tính một lần trên tổng giá" cần được nghiệp vụ Kredivo xác nhận. Vì tỷ lệ nằm trong file config nên dễ điều chỉnh.

### 4.3. Phí hệ thống

**STUDENT (HSSV):**

| Kỳ hạn | Phí hệ thống/tháng |
|---|---|
| 3 | 0đ |
| 6 | 0đ |
| 9 | 0đ |
| 12 | 0đ |

**REGULAR (Khách thường):**

| Kỳ hạn | Phí hệ thống/tháng |
|---|---|
| 3 | 0đ |
| 6 | 0đ |
| 9 | 22.000đ |
| 12 | 33.000đ |

### 4.4. Công thức tính tiền góp

```
Monthly Payment = (P / T) + (I / T) + F
monthlyPayment = Math.round(Monthly Payment)
```

- Tính trên giá trị số nguyên VNĐ, tuyệt đối không dùng chuỗi đã format để tính.
- Làm tròn **một lần duy nhất** sau khi cộng các thành phần.

### 4.5. Yêu cầu hiển thị

- Mọi số tiền hiển thị theo chuẩn Việt Nam, ví dụ `3.450.000 đ`, dùng `Intl.NumberFormat('vi-VN')`.
- Các thành phần phí hiển thị riêng có thể làm tròn để dễ đọc.
- **Không** lấy tổng các thành phần đã làm tròn để tính lại tổng tiền góp.
- **Không** dùng dữ liệu tính toán từ Client làm dữ liệu cuối cùng khi lưu Database.

### 4.6. Unit Tests (tests/)

`tests/calculations.test.ts`:

- STUDENT kỳ hạn 3, 6, 9, 12.
- REGULAR kỳ hạn 3, 6, 9, 12.
- Có bảo hiểm / không bảo hiểm.
- Giá bằng 0, giá âm, giá không phải số nguyên, giá vượt mức tối đa.
- Kỳ hạn không hợp lệ.
- Làm tròn số tiền (có ít nhất một ca cho kết quả lẻ).

`tests/validations.test.ts`:

- SĐT hợp lệ với đầu số 03/05/07/08/09, dạng `+84`, có khoảng trắng.
- SĐT sai: thiếu số, thừa số, đầu số không hợp lệ.
- Email HSSV: bắt buộc khi STUDENT; chấp nhận `@gmail.com` (kể cả viết hoa); từ chối `@yahoo.com`, `@school.edu.vn`, định dạng sai.
- REGULAR không lưu email.
- `consentGiven = false` bị từ chối.

`tests/api.test.ts` (hoặc tương đương):

- Trùng `clientRequestId` chỉ tạo 1 bản ghi.
- `monthlyPayment` do Client gửi bị bỏ qua.
- Chưa đăng nhập trả 401.

---

## 5. FRONTEND – GIAO DIỆN NGƯỜI DÙNG

Phong cách Fintech hiện đại.

### 5.1. Thiết kế tổng thể

- Mobile-first, ưu tiên iPhone.
- Màu chủ đạo Kredivo: `#00AEEF`.
- Nền trắng hoặc xám rất nhạt.
- Card bo góc vừa phải, font dễ đọc.
- Nút thao tác đủ lớn (tối thiểu 44px) để bấm bằng ngón tay.
- Responsive trên điện thoại, tablet, desktop.
- Không dùng quá nhiều hiệu ứng.

### 5.2. Khu vực nhập thông tin khách hàng

Các trường:

1. Tên khách hàng (bắt buộc).
2. **Số điện thoại (bắt buộc)** – `inputMode="tel"`, tự bỏ khoảng trắng/ký tự thừa khi dán, hiển thị lỗi ngay bên dưới khi sai định dạng.
3. **Gmail (chỉ hiện và bắt buộc khi chọn HSSV)** – `inputMode="email"`, `autoCapitalize="none"`, chỉ nhận `@gmail.com`, có placeholder `ten@gmail.com`. Khi chuyển về Khách thường thì ẩn trường và không gửi lên Server.
4. Tên sản phẩm (bắt buộc).
5. Giá sản phẩm.

Yêu cầu giá:

- Chỉ nhận số nguyên dương, tối đa 200.000.000đ (vượt thì cảnh báo, hỏi lại có nhập nhầm không).
- Tự động format dấu phân cách hàng nghìn khi nhập.
- Hỗ trợ nhập, xóa, sửa, dán.
- Không làm mất vị trí con trỏ khi đang nhập.

**Đồng ý lưu thông tin:** checkbox "Khách hàng đồng ý cho lưu thông tin liên hệ (tên, SĐT, Gmail) phục vụ tư vấn". Chưa tick thì nút LƯU CHỐT bị khóa và hiện giải thích lý do.

### 5.3. Lựa chọn loại khách hàng

Segmented Control: **HSSV** | **Khách thường**. Mặc định: Khách thường. Khi đổi loại, kết quả cập nhật ngay lập tức.

### 5.4. Lựa chọn bảo hiểm

Checkbox: **Kèm bảo hiểm KV 0.59%**. Mặc định: đã chọn.

- Khi bỏ chọn, loại phí bảo hiểm khỏi toàn bộ kết quả ngay.
- Hiển thị rõ phí bảo hiểm là khoản riêng biệt, nhân viên cần xác nhận với khách trước khi chọn.

---

## 6. KHU VỰC KẾT QUẢ TÍNH TOÁN

Không có nút "Tính toán". Tự động tính và cập nhật khi thay đổi giá, loại khách, hoặc bảo hiểm.

Hiển thị 4 Card: **3, 6, 9, 12 tháng**.

Nội dung mỗi Card:

1. Kỳ hạn trả góp.
2. Tiền gốc mỗi tháng.
3. Phí bảo hiểm mỗi tháng.
4. Phí hệ thống mỗi tháng.
5. **Tổng tiền góp mỗi tháng** (nổi bật nhất).

Nút thao tác: **LƯU CHỐT**. Mỗi Card lưu đúng kỳ hạn tương ứng.

### Trạng thái

- Chưa nhập đủ dữ liệu: hiển thị hướng dẫn nhập (nêu rõ còn thiếu trường nào).
- Dữ liệu hợp lệ: hiển thị kết quả.
- Đang lưu: disable nút tương ứng, hiển thị Loading.
- Lưu thành công: hiển thị thông báo thành công.
- Lưu thất bại: hiển thị lỗi, cho phép thử lại.

### Chống lưu trùng

- Không xóa dữ liệu form sau khi lưu.
- Disable nút khi đang gửi.
- Client sinh `clientRequestId` (UUID) cho mỗi lần bấm LƯU CHỐT; khi "thử lại" sau lỗi mạng thì dùng lại cùng ID. Server dùng unique index nên bấm nhiều lần chỉ tạo 1 bản ghi và trả lại bản ghi đã có.

---

## 7. LỊCH SỬ TƯ VẤN

Hiển thị ngay bên dưới khu vực tính toán.

Mỗi bản ghi gồm:

- Tên khách hàng.
- **SĐT (che một phần, ví dụ `0912 *** 789`; bấm vào để xem đầy đủ).**
- **Gmail (chỉ với HSSV).**
- Tên sản phẩm.
- Giá sản phẩm.
- Loại khách hàng (nhãn tiếng Việt).
- Kỳ hạn đã chốt.
- Trạng thái bảo hiểm.
- Số tiền góp mỗi tháng.
- Ngày giờ tư vấn (chuẩn vi-VN).

### Tính năng

- Mới nhất trước.
- Tìm theo tên khách hàng, tên sản phẩm, **SĐT (đầy đủ hoặc 4 số cuối)**.
- Lọc theo khoảng thời gian.
- Phân trang 10–20 bản ghi/trang.
- Có Loading, Empty State, Error State (kèm nút thử lại).
- Sau khi lưu thành công, lịch sử tự cập nhật không cần tải lại trang.

---

## 8. BACKEND – API ROUTES

File: `app/api/consultations/route.ts`

### GET

- Lấy lịch sử, sắp xếp `createdAt` giảm dần.
- Phân trang (`page`, `limit` ≤ 20).
- Tìm theo `customerName`, `productName`, `customerPhone`.
- **Escape ký tự đặc biệt của regex** trước khi đưa vào query MongoDB.
- Trả JSON cấu trúc rõ ràng: `{ items, page, limit, total, totalPages }`.
- Che SĐT mặc định trong response; chỉ trả đầy đủ khi Client yêu cầu rõ ràng (ví dụ endpoint/param riêng, vẫn yêu cầu xác thực).

### POST

Nhận: `customerName`, `customerPhone`, `customerEmail` (chỉ khi STUDENT), `productName`, `price`, `customerType`, `hasInsurance`, `selectedTerm`, `consentGiven`, `clientRequestId`.

Quy trình:

1. Xác thực phiên đăng nhập, lấy `staffId` từ phiên.
2. Kiểm tra dữ liệu đầu vào (kiểu, độ dài, định dạng SĐT, Gmail, consent).
3. Kiểm tra giá và kỳ hạn.
4. Tính lại phí bảo hiểm.
5. Tính lại phí hệ thống.
6. Tính lại số tiền góp.
7. Lưu MongoDB (xử lý lỗi duplicate `clientRequestId` → trả lại bản ghi đã lưu, status 200).
8. Trả bản ghi đã lưu.

Không chấp nhận `monthlyPayment` hay bất kỳ giá trị tính toán nào từ Frontend.

### HTTP Status

- 200: thành công / bản ghi đã tồn tại (idempotent).
- 201: tạo bản ghi thành công.
- 400: dữ liệu không hợp lệ (kèm danh sách lỗi theo trường).
- 401: chưa đăng nhập.
- 403: không đủ quyền.
- 429: thử sai quá nhiều lần.
- 500: lỗi máy chủ (không lộ chi tiết nội bộ).

### Xác thực (bắt buộc, miễn phí)

- Mỗi nhân viên có mã đăng nhập riêng (mã nhân viên + PIN/mật khẩu). Danh sách nhân viên cấu hình qua biến môi trường (mật khẩu lưu dạng hash bcrypt), không cần dịch vụ trả phí.
- Đăng nhập tạo phiên bằng JWT ký bằng `AUTH_SECRET`, lưu trong cookie `httpOnly`, `secure`, `sameSite=lax`, hết hạn sau 12 giờ.
- Middleware chặn mọi trang và API khi chưa đăng nhập.
- Giới hạn số lần đăng nhập sai (ví dụ 5 lần / 15 phút / IP + mã nhân viên), trả 429.
- Có trang đăng nhập và nút đăng xuất.

### Bảo mật và dữ liệu cá nhân

- Không công khai MongoDB URI, không đưa thông tin kết nối vào Client; dùng biến môi trường.
- Chỉ lưu: tên, SĐT, Gmail (HSSV), thông tin sản phẩm/tính toán, khi khách đồng ý.
- Không lưu CCCD hay dữ liệu tài chính nhạy cảm khác.
- Không ghi SĐT/Gmail vào log (kể cả console).
- Có TTL index tự xóa sau 12 tháng.
- Không cho phép truy cập trái phép lịch sử tư vấn.
- Dữ liệu là thông tin cá nhân nên cần phù hợp Nghị định 13/2023/NĐ-CP; ghi chú trong tài liệu bàn giao rằng cần hỏi bộ phận pháp chế của Kredivo/CellphoneS về nội dung đồng ý và thời hạn lưu trữ.

---

## 9. UX VÀ TỐI ƯU HIỆU NĂNG

- Không reload trang khi lưu.
- Dùng React Hooks hợp lý, tách Component theo chức năng.
- Hạn chế render lại không cần thiết (`useMemo`, `useCallback` khi cần; debounce ô tìm kiếm ~300ms).
- Xử lý lỗi mạng, thông báo khi API không kết nối được.
- Có Loading và Empty State.
- Tránh lưu trùng khi thao tác liên tục.
- Lỗi nhập liệu không làm crash ứng dụng.
- Ưu tiên thao tác nhanh, đơn giản cho nhân viên đang tư vấn trực tiếp tại cửa hàng.

---

## 10. CẤU TRÚC THƯ MỤC

```
app/
  api/
    auth/login/route.ts
    auth/logout/route.ts
    consultations/route.ts
  login/page.tsx
  page.tsx
  layout.tsx
  globals.css
components/
  ConsultationForm.tsx
  InstallmentResults.tsx
  InstallmentCard.tsx
  ConsultationHistory.tsx
  HistoryCard.tsx
lib/
  mongodb.ts
  calculations.ts
  pricingConfig.ts
  formatCurrency.ts
  validations.ts
  auth.ts
  rateLimit.ts
models/
  Consultation.ts
types/
  consultation.ts
tests/
  calculations.test.ts
  validations.test.ts
  api.test.ts
middleware.ts
.env.example
```

Có thể điều chỉnh nếu có phương án tốt hơn, nhưng phải phân tách rõ Frontend, Backend, Database và Business Logic.

### .env.example

```
MONGODB_URI=
AUTH_SECRET=
STAFF_ACCOUNTS=            # ví dụ: NV001:<bcrypt_hash>,NV002:<bcrypt_hash>
DATA_RETENTION_DAYS=365
```

---

## 11. DEPLOYMENT – TRIỂN KHAI MIỄN PHÍ

Sử dụng GitHub, MongoDB Atlas M0, Vercel Hobby.

Các bước bắt buộc phải hướng dẫn (bằng tiếng Việt, kèm ghi chú cho người không chuyên):

1. Tạo tài khoản MongoDB Atlas.
2. Tạo M0 Free Cluster.
3. Tạo Database User (mật khẩu mạnh, chỉ cấp quyền đọc/ghi đúng database của ứng dụng).
4. Cấu hình Network Access: cho phép `0.0.0.0/0` vì Vercel không có IP cố định (giải thích rủi ro và biện pháp bù: mật khẩu DB mạnh, quyền tối thiểu).
5. Lấy MongoDB Connection String.
6. Tạo file `.env.local`.
7. Cấu hình `MONGODB_URI`, `AUTH_SECRET`, `STAFF_ACCOUNTS`.
8. Hướng dẫn tạo mã hash cho mật khẩu nhân viên (kèm script `npm run hash-password`).
9. Chạy thử tại localhost.
10. Đẩy code lên GitHub.
11. Kết nối GitHub với Vercel.
12. Cấu hình Environment Variables trên Vercel.
13. Deploy.
14. Kiểm tra kết nối Database trên môi trường thực tế.
15. Kiểm tra đăng nhập, API và chức năng lưu lịch sử (gồm SĐT, Gmail HSSV, chống trùng).

Không commit `.env.local` lên GitHub (đảm bảo có trong `.gitignore`). Cung cấp `.env.example`.

---

## 12. QUY TRÌNH THỰC HIỆN

**Giai đoạn 1 – Khởi tạo:** tạo Next.js project, cấu hình TypeScript strict và Tailwind CSS, thiết lập cấu trúc thư mục.

**Giai đoạn 2 – Database:** MongoDB connection (có cache), Mongoose Schema, index (kể cả TTL và unique), kiểm tra kết nối.

**Giai đoạn 3 – Backend:** file `pricingConfig`, `calculations`, `validations`; xác thực và middleware; API GET và POST; tính toán phía Server.

**Giai đoạn 4 – Frontend:** trang đăng nhập; form nhập liệu (SĐT, Gmail HSSV, consent); 4 Card kết quả; LƯU CHỐT; lịch sử tư vấn; kết nối API.

**Giai đoạn 5 – Kiểm thử:** chạy unit test; kiểm thử các kỳ hạn, bảo hiểm, SĐT, Gmail, consent; kiểm thử lưu DB và chống trùng; kiểm thử trên màn hình điện thoại; kiểm thử các trường hợp lỗi.

**Giai đoạn 6 – Deployment:** hướng dẫn Atlas, GitHub, Vercel; kiểm tra sau khi deploy.

---

## 13. YÊU CẦU ĐẦU RA CỦA AI AGENT

Không chỉ đưa hướng dẫn hay code minh họa. Hãy thực sự xây dựng một dự án hoàn chỉnh, chạy được.

1. Tạo đầy đủ các file cần thiết.
2. Code hoàn chỉnh, không placeholder hoặc TODO thay cho chức năng thật.
3. Không bỏ qua bước kết nối Database.
4. TypeScript không có lỗi (`tsc --noEmit` sạch).
5. API hoạt động đúng (kể cả xác thực).
6. Công thức tính toán chính xác, tất cả unit test đều qua.
7. Chạy kiểm thử và sửa lỗi phát hiện được.
8. Nếu có Terminal, chạy `npm run build` production để kiểm tra.
9. Nếu có lỗi, xử lý trước khi kết luận hoàn thành.
10. Cuối cùng cung cấp hướng dẫn triển khai chi tiết bằng tiếng Việt, dành cho người không chuyên lập trình.
11. Nêu rõ trong báo cáo cuối: những điểm cần nghiệp vụ xác nhận (công thức bảo hiểm 0.59%, nội dung đồng ý lưu dữ liệu, thời hạn lưu trữ).

Ưu tiên hoàn thành một ứng dụng thực sự hoạt động thay vì chỉ tạo giao diện demo.
