#!/usr/bin/env python3
"""Chấm kết quả JMeter (.jtl dạng CSV) theo mục 5 'Chỉ số và ngưỡng đánh giá' của kế hoạch.

Dùng:  python tools/check_thresholds.py results/load.jtl [--throughput] [--timeline results/load_timeline.csv]
Nhóm giao dịch lấy theo mã đầu nhãn sampler: LOGIN.1, ATT.2, LSUB.1 ... (SETUP.* chỉ hiển thị, không chấm).
"""
import argparse, csv, math, sys
from collections import defaultdict

# nhóm: (các mã sampler, p95 tối đa ms, thông lượng tối thiểu req/s, tỷ lệ lỗi tối đa %)
RULES = {
    "Dang nhap":              (("LOGIN",),         2000, 12, 0.5),
    "Cham cong (tra cuu)":    (("ATT",),           1000, 20, 0.1),
    "Phieu luong / ho so":    (("PAY",),           2000, 20, 0.5),
    "Gui / duyet don":        (("LSUB", "LAPP"),   3000, 16, 0.5),
    "Tim kiem nhan vien":     (("SEARCH",),        2000,  8, 1.0),
    "Bao cao tong hop":       (("REPORT",),       15000,  4, 1.0),
}


def p95(values):
    if not values:
        return float("nan")
    v = sorted(values)
    return v[min(len(v) - 1, math.ceil(0.95 * len(v)) - 1)]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("jtl")
    ap.add_argument("--throughput", action="store_true", help="chấm cả thông lượng (chỉ nên dùng cho Load, giai đoạn ổn định)")
    ap.add_argument("--trim-start", type=float, default=0.20, help="bỏ phần đầu (ramp-up) khi tính thông lượng, mặc định 20%%")
    ap.add_argument("--trim-end", type=float, default=0.05, help="bỏ phần cuối khi tính thông lượng, mặc định 5%%")
    ap.add_argument("--timeline", help="ghi CSV theo từng phút (số request, lỗi %, p95) để tìm điểm gãy khi Stress")
    a = ap.parse_args()

    rows = []
    with open(a.jtl, newline="", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            try:
                rows.append((int(r["timeStamp"]), int(r["elapsed"]), r["label"], r["success"].lower() == "true"))
            except (KeyError, ValueError):
                continue
    if not rows:
        sys.exit("Không có dữ liệu trong file JTL (cần định dạng CSV có cột timeStamp, elapsed, label, success).")

    t0, t1 = min(r[0] for r in rows), max(r[0] for r in rows)
    span = max(1, t1 - t0)
    w0, w1 = t0 + a.trim_start * span, t1 - a.trim_end * span

    def code_of(label):
        return label.split(".")[0].strip()

    print(f"Tổng {len(rows)} request, thời gian {span/1000:.0f}s\n")
    hdr = f"{'Giao dịch':24s} {'Số req':>8s} {'p95 (ms)':>9s} {'Ngưỡng':>7s} {'Lỗi %':>7s} {'Ngưỡng':>7s} {'req/s':>7s} {'Ngưỡng':>7s}  Kết quả"
    print(hdr); print("-" * len(hdr))
    failed = False
    for name, (codes, p95_max, thr_min, err_max) in RULES.items():
        sel = [r for r in rows if code_of(r[2]) in codes]
        if not sel:
            print(f"{name:24s} (không có dữ liệu)"); failed = True; continue
        err = 100.0 * sum(1 for r in sel if not r[3]) / len(sel)
        pp = p95([r[1] for r in sel])
        win = [r for r in sel if w0 <= r[0] <= w1]
        thr = len(win) / max(1.0, (w1 - w0) / 1000.0)
        ok_p, ok_e = pp <= p95_max, err < err_max
        ok_t = (thr >= thr_min) if a.throughput else True
        verdict = "PASS" if (ok_p and ok_e and ok_t) else "FAIL (" + ", ".join(
            x for x, ok in (("p95", ok_p), ("lỗi", ok_e), ("thông lượng", ok_t)) if not ok) + ")"
        failed |= not (ok_p and ok_e and ok_t)
        tcol = f"{thr:7.1f} {thr_min:7d}" if a.throughput else f"{thr:7.1f} {'-':>7s}"
        print(f"{name:24s} {len(sel):8d} {pp:9.0f} {p95_max:7d} {err:7.2f} {err_max:7.1f} {tcol}  {verdict}")

    setup = [r for r in rows if code_of(r[2]) == "SETUP"]
    if setup:
        e = 100.0 * sum(1 for r in setup if not r[3]) / len(setup)
        print(f"\nSETUP (đăng nhập 1 lần/VU, không chấm ngưỡng): {len(setup)} req, p95 {p95([r[1] for r in setup]):.0f} ms, lỗi {e:.2f}%")

    if a.timeline:
        buckets = defaultdict(list)
        for ts, el, lb, ok in rows:
            buckets[int((ts - t0) // 60000)].append((el, ok))
        with open(a.timeline, "w", newline="", encoding="utf-8") as f:
            w = csv.writer(f); w.writerow(["phut", "so_request", "loi_phan_tram", "p95_ms"])
            for k in sorted(buckets):
                b = buckets[k]
                w.writerow([k, len(b), round(100.0 * sum(1 for x in b if not x[1]) / len(b), 2), p95([x[0] for x in b])])
        print(f"\nĐã ghi {a.timeline} (xem phút nào p95/lỗi tăng vọt để xác định điểm gãy)")

    if a.throughput:
        print("\nLưu ý: nếu chỉ FAIL 'thông lượng' mà p95 và lỗi đều đạt thì do mô hình tải (số VU x think time 3-10s) chưa đủ sinh ra tốc độ đó, "
              "chưa chắc hệ thống chậm. Thử giảm -Jthink_min/-Jthink_range hoặc tăng VU.")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
