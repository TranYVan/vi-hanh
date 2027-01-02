# 0001 - Giữ MapLibre làm bản đồ chính

- Ngày: 02/01/2027
- Trạng thái: Đã chốt

## Bối cảnh

App làm cho cá nhân. Khoảng 2 tuần dùng một lần để tìm địa điểm hoặc vẽ bản đồ, vài tháng đi phượt một lần, 3 tháng dùng Recap một lần.

Câu hỏi đặt ra: có nên thay OpenStreetMap và các thư viện hiện có bằng Google Maps API không.

- Google hơn hẳn về tìm quán, đánh giá và ảnh.
- Chi phí không phải rào cản. Với tần suất trên, mức dùng gần như chắc chắn nằm trong phần miễn phí.
- Điều khoản API cấm lưu tên, địa chỉ, đánh giá và tải sẵn bản đồ. Toạ độ chỉ được giữ 30 ngày, `place_id` được giữ lâu dài. App lại lưu địa điểm và chuyến đi vĩnh viễn.
- Recap chụp từng khung hình từ MapLibre để ghép video. Theo hiểu biết hiện tại, Google Maps trên web không có cách chính thức để làm vậy. Chưa chạy thử.
- Dữ liệu giới hạn tốc độ của Google cần giấy phép Asset Tracking.

## Các phương án

- **A.** Giữ MapLibre cho cả app, Google chỉ lo phần tìm quán.
- **B.** Đổi bản đồ chính sang Google Maps, MapLibre chỉ còn phục vụ Recap. Phải viết lại các lớp chuyến đi, địa điểm, địa hình và 3D, rồi bảo trì hai bản đồ.

## Quyết định

Theo phương án A.

## Hệ quả

- Không cần API key hay tài khoản thanh toán.
- Nền bản đồ, tìm đường và radar vẫn dùng dữ liệu mở như hiện tại, kèm các giới hạn đã ghi trong README.
- Overpass từng trả lỗi 429 khi chạy thử, nên vẫn phải xử lý cho radar.

## Nguồn

- [Điều khoản Google Maps Platform](https://cloud.google.com/maps-platform/terms), mục 3.2.3
- [Điều khoản từng dịch vụ](https://cloud.google.com/maps-platform/terms/maps-service-terms), mục 15, 16, 18, 20
- [Điều khoản cho địa chỉ thanh toán ở châu Âu](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms)
- [Bảng giá](https://developers.google.com/maps/billing-and-pricing/pricing)
- [Giới hạn tốc độ của Roads API](https://developers.google.com/maps/documentation/roads/speed-limits)
