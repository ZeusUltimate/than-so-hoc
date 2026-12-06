# Thần Số Học - Cỗ Máy Kiếm Tiền

Web app thống kê và dự báo tham khảo cho Vietlott Power 6/55, Mega 6/45 và Xổ số miền Nam. Chạy trên máy tính và điện thoại, cài được ra màn hình chính.

- Dữ liệu lấy từ 2 nguồn độc lập cho mỗi loại hình và được đối chiếu từng kỳ. Có kỳ lệch hoặc không đủ 100 kỳ thì app dừng phân tích.
  - Vietlott: vietvudanh/vietlott-data (thu thập từ vietlott.vn) và ketquadientoan.com
  - Miền Nam: minhngoc.net.vn và xskt.com.vn
- GitHub Actions (`.github/workflows/cap-nhat-du-lieu.yml`) tự cập nhật dữ liệu mỗi tối.
- Chạy trên máy tính: bấm đúp `CHAY APP.bat` (cần Python 3).

⚠️ Xổ số là ngẫu nhiên. Thống kê, Monte Carlo, Bayes hay phong thủy đều không làm tăng cơ hội trúng. Chỉ để tham khảo, chơi trong khả năng.
