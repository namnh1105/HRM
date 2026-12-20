@echo off
REM Chạy từng loại test bằng JMeter (non-GUI). Sửa HOST/PORT cho đúng server cần test.
REM Yêu cầu: JMeter 5.6+ nằm trong PATH (jmeter -v), Java 17+.
set HOST=136.85.82.55
set PORT=80
set PROTO=http
if not exist results mkdir results

REM 1) Smoke (5 phut)
jmeter -n -t HRM_1_smoke.jmx -Jhost=%HOST% -Jport=%PORT% -Jprotocol=%PROTO% -l results\smoke.jtl -e -o results\smoke_report
python tools\check_thresholds.py results\smoke.jtl

REM 2) Load (~80 phut). Chay thu nhanh: them -Jramp=60 -Jsteady=120
REM jmeter -n -t HRM_2_load.jmx -Jhost=%HOST% -Jport=%PORT% -Jprotocol=%PROTO% -l results\load.jtl -e -o results\load_report
REM python tools\check_thresholds.py results\load.jtl --throughput

REM 3) Stress (30 phut)
REM jmeter -n -t HRM_3_stress.jmx -Jhost=%HOST% -Jport=%PORT% -Jprotocol=%PROTO% -l results\stress.jtl -e -o results\stress_report
REM python tools\check_thresholds.py results\stress.jtl --timeline results\stress_timeline.csv

REM 4) Spike (10 phut)
REM jmeter -n -t HRM_4_spike.jmx -Jhost=%HOST% -Jport=%PORT% -Jprotocol=%PROTO% -l results\spike.jtl -e -o results\spike_report
REM python tools\check_thresholds.py results\spike.jtl --timeline results\spike_timeline.csv
