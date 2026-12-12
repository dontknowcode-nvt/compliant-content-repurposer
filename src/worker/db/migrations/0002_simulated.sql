-- Đăng mô phỏng: khi chưa có token Facebook, robot vẫn đi đủ trạng thái nhưng không gọi API.
-- simulated = 1: phần Facebook của bài này là mô phỏng. (Pinterest dùng pin_status = 'simulated'.)
ALTER TABLE jobs ADD COLUMN simulated INTEGER NOT NULL DEFAULT 0;
