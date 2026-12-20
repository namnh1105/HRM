#!/usr/bin/env python3
"""Sinh 4 file JMeter (smoke / load / stress / spike) cho HRM theo mục 2 'Kịch bản tải'.

Mỗi file đều chứa ĐỦ 7 giao dịch theo tỷ lệ hỗn hợp:
Đăng nhập 15% | Chấm công (tra cứu) 25% | Phiếu lương/hồ sơ 25% | Gửi đơn 14% + Duyệt đơn 6% (=20%) | Tìm kiếm 10% | Báo cáo 5%
"""
import math, os, sys
from xml.sax.saxutils import escape

OUT = sys.argv[1] if len(sys.argv) > 1 else "."

# ── Giao dịch: (mã, tên, tỷ lệ, pool tài khoản) ────────────────────────────────
TX = [
    ("LOGIN",  "Dang nhap",              0.15, "emp"),
    ("ATT",    "Cham cong (tra cuu)",    0.25, "emp"),
    ("PAY",    "Xem phieu luong-ho so",  0.25, "emp"),
    ("LSUB",   "Gui don nghi phep",      0.14, "emp"),
    ("LAPP",   "Duyet don nghi phep",    0.06, "hr"),
    ("SEARCH", "Tim kiem nhan vien",     0.10, "hr"),
    ("REPORT", "Bao cao tong hop",       0.05, "hr"),
]
PEAK = 750
STRESS_MAX = 1500          # = 2 x tải đỉnh
STRESS_STEPS = 6           # +250 user mỗi bậc


def users(share, total):
    """Số VU của 1 giao dịch ở tổng tải `total` (làm tròn, tối thiểu 1 để giao dịch nào cũng được đo)."""
    return max(1, math.floor(total * share + 0.5))


# Offset tài khoản: mỗi giao dịch có dải tài khoản riêng, đủ cho tải stress cao nhất → không trùng phiên
POOL_OFFSET = {}
_next = {"emp": 0, "hr": 0}
for code, _n, share, pool in TX:
    POOL_OFFSET[code] = _next[pool]
    _next[pool] += users(share, STRESS_MAX)
POOL_SIZE = dict(_next)

# ── Helper XML ─────────────────────────────────────────────────────────────────
def jhash(s):
    h = 0
    for ch in s:
        h = (31 * h + ord(ch)) & 0xFFFFFFFF
    return h - (1 << 32) if h >= (1 << 31) else h


class Node:
    def __init__(self, xml, children=None):
        self.xml, self.children = xml, children or []

    def render(self, ind=0):
        pad = "  " * ind
        if not self.children:
            return f"{pad}{self.xml}\n{pad}<hashTree/>\n"
        inner = "".join(c.render(ind + 1) for c in self.children)
        return f"{pad}{self.xml}\n{pad}<hashTree>\n{inner}{pad}</hashTree>\n"


def q(s):
    return escape(s, {'"': "&quot;"})


def header_manager(headers, name="HTTP Headers"):
    items = "".join(
        f'<elementProp name="" elementType="Header"><stringProp name="Header.name">{q(k)}</stringProp>'
        f'<stringProp name="Header.value">{q(v)}</stringProp></elementProp>' for k, v in headers)
    return Node(f'<HeaderManager guiclass="HeaderPanel" testclass="HeaderManager" testname="{q(name)}" enabled="true">'
                f'<collectionProp name="HeaderManager.headers">{items}</collectionProp></HeaderManager>')


def http(label, method, path, body=None, children=None, auth=False):
    arg = ""
    if body is not None:
        arg = ('<boolProp name="HTTPSampler.postBodyRaw">true</boolProp>'
               '<elementProp name="HTTPsampler.Arguments" elementType="Arguments" guiclass="HTTPArgumentsPanel" '
               'testclass="Arguments" enabled="true"><collectionProp name="Arguments.arguments">'
               '<elementProp name="" elementType="HTTPArgument"><boolProp name="HTTPArgument.always_encode">false</boolProp>'
               f'<stringProp name="Argument.value">{q(body)}</stringProp><stringProp name="Argument.metadata">=</stringProp>'
               '</elementProp></collectionProp></elementProp>')
    kids = list(children or [])
    if auth:
        kids.insert(0, header_manager([("Authorization", "Bearer ${token}")], "Authorization"))
    xml = (f'<HTTPSamplerProxy guiclass="HttpTestSampleGui" testclass="HTTPSamplerProxy" testname="{q(label)}" enabled="true">'
           f'{arg}<stringProp name="HTTPSampler.path">{q(path)}</stringProp>'
           f'<stringProp name="HTTPSampler.method">{method}</stringProp>'
           '<boolProp name="HTTPSampler.follow_redirects">true</boolProp>'
           '<boolProp name="HTTPSampler.use_keepalive">true</boolProp></HTTPSamplerProxy>')
    return Node(xml, kids)


def assert_code(code):
    return Node('<ResponseAssertion guiclass="AssertionGui" testclass="ResponseAssertion" '
                f'testname="HTTP {code}" enabled="true"><collectionProp name="Asserion.test_strings">'
                f'<stringProp name="{jhash(code)}">{code}</stringProp></collectionProp>'
                '<stringProp name="Assertion.custom_message"></stringProp>'
                '<stringProp name="Assertion.test_field">Assertion.response_code</stringProp>'
                '<boolProp name="Assertion.assume_success">false</boolProp>'
                '<intProp name="Assertion.test_type">8</intProp></ResponseAssertion>')


def json_extract(var, expr, name):
    return Node('<JSONPostProcessor guiclass="JSONPostProcessorGui" testclass="JSONPostProcessor" '
                f'testname="{q(name)}" enabled="true">'
                f'<stringProp name="JSONPostProcessor.referenceNames">{var}</stringProp>'
                f'<stringProp name="JSONPostProcessor.jsonPathExprs">{q(expr)}</stringProp>'
                '<stringProp name="JSONPostProcessor.match_numbers">1</stringProp>'
                '<stringProp name="JSONPostProcessor.defaultValues">NONE</stringProp></JSONPostProcessor>')


def groovy_pre(name, script, params=""):
    return Node('<JSR223PreProcessor guiclass="TestBeanGUI" testclass="JSR223PreProcessor" '
                f'testname="{q(name)}" enabled="true"><stringProp name="scriptLanguage">groovy</stringProp>'
                f'<stringProp name="parameters">{q(params)}</stringProp><stringProp name="filename"></stringProp>'
                f'<stringProp name="cacheKey">true</stringProp><stringProp name="script">{q(script)}</stringProp>'
                '</JSR223PreProcessor>')


def csv_config(name, filename, variables):
    return Node('<CSVDataSet guiclass="TestBeanGUI" testclass="CSVDataSet" '
                f'testname="{q(name)}" enabled="true"><stringProp name="delimiter">,</stringProp>'
                f'<stringProp name="fileEncoding">UTF-8</stringProp><stringProp name="filename">{q(filename)}</stringProp>'
                '<boolProp name="ignoreFirstLine">true</boolProp><boolProp name="quotedData">false</boolProp>'
                '<boolProp name="recycle">true</boolProp><stringProp name="shareMode">shareMode.all</stringProp>'
                f'<boolProp name="stopThread">false</boolProp><stringProp name="variableNames">{variables}</stringProp>'
                '</CSVDataSet>')


def once_only(children, name="Dang nhap 1 lan / VU"):
    return Node(f'<OnceOnlyController guiclass="OnceOnlyControllerGui" testclass="OnceOnlyController" testname="{q(name)}" enabled="true"/>', children)


def if_ctrl(cond, children, name):
    return Node('<IfController guiclass="IfControllerPanel" testclass="IfController" '
                f'testname="{q(name)}" enabled="true"><stringProp name="IfController.condition">{q(cond)}</stringProp>'
                '<boolProp name="IfController.evaluateAll">false</boolProp>'
                '<boolProp name="IfController.useExpression">true</boolProp></IfController>', children)


def think_timer():
    return Node('<UniformRandomTimer guiclass="UniformRandomTimerGui" testclass="UniformRandomTimer" '
                'testname="Think time 3-10s (ngau nhien)" enabled="true">'
                '<stringProp name="ConstantTimer.delay">${__P(think_min,3000)}</stringProp>'
                '<stringProp name="RandomTimer.range">${__P(think_range,7000)}</stringProp></UniformRandomTimer>')


# ── Đăng nhập: tài khoản riêng cho từng VU theo quy ước perf.emp0001@hrm.test / perf.hr0001@hrm.test ──
LOGIN_SCRIPT = (
    "// Parameters: <pool_prefix> <offset>  -> tài khoản riêng cho mỗi VU (không trùng phiên)\n"
    "def p = Parameters.trim().split(' ')\n"
    "int idx = Integer.parseInt(p[1]) + ctx.getThreadNum() + 1\n"
    "vars.put('email', p[0] + String.format('%04d', idx) + '@' + props.getProperty('acct_domain', 'hrm.test'))\n"
    "vars.put('password', props.getProperty('acct_password', 'Perf@12345'))\n")

LEAVE_SCRIPT = (
    "def types = ['ANNUAL_LEAVE','SICK_LEAVE','PERSONAL_LEAVE','UNPAID_LEAVE','OTHER']\n"
    "def r = new Random()\n"
    "def d = java.time.LocalDate.now().plusDays(10 + r.nextInt(300))  // BE từ chối ngày quá khứ\n"
    "vars.put('leaveType', types[r.nextInt(types.size())])\n"
    "vars.put('leaveStart', d.toString())\n"
    "vars.put('leaveEnd', d.plusDays(r.nextInt(3)).toString())\n"
    "vars.put('leaveReason', 'Perf test ' + System.nanoTime())\n")


def login_sampler(label, pool, code):
    prefix = "${__P(emp_prefix,perf.emp)}" if pool == "emp" else "${__P(hr_prefix,perf.hr)}"
    return http(label, "POST", "/api/v1/auth/login",
                body='{"email":"${email}","password":"${password}"}',
                children=[groovy_pre("Tai khoan rieng cho VU", LOGIN_SCRIPT, f"{prefix} {POOL_OFFSET[code]}"),
                          json_extract("token", "$.data.accessToken", "Lay accessToken"), assert_code("200")])


def tx_body(code, pool, offset):
    """Nội dung 1 thread group cho giao dịch `code`. `offset` = vị trí bắt đầu trong dải tài khoản của bước tải."""
    base = POOL_OFFSET[code] + offset

    def once_login():
        prefix = "${__P(emp_prefix,perf.emp)}" if pool == "emp" else "${__P(hr_prefix,perf.hr)}"
        s = http("SETUP.1 POST /auth/login (1 lan/VU)", "POST", "/api/v1/auth/login",
                 body='{"email":"${email}","password":"${password}"}',
                 children=[groovy_pre("Tai khoan rieng cho VU", LOGIN_SCRIPT, f"{prefix} {base}"),
                           json_extract("token", "$.data.accessToken", "Lay accessToken"), assert_code("200")])
        return once_only([s])

    kids = [think_timer()]
    if code == "LOGIN":
        prefix = "${__P(emp_prefix,perf.emp)}"
        kids += [
            http("LOGIN.1 POST /auth/login", "POST", "/api/v1/auth/login",
                 body='{"email":"${email}","password":"${password}"}',
                 children=[groovy_pre("Tai khoan rieng cho VU", LOGIN_SCRIPT, f"{prefix} {base}"),
                           json_extract("token", "$.data.accessToken", "Lay accessToken"), assert_code("200")]),
            http("LOGIN.2 GET /employees/me", "GET", "/api/v1/employees/me", auth=True, children=[assert_code("200")]),
        ]
    elif code == "ATT":
        kids += [once_login(),
                 http("ATT.1 GET /attendances/me/today", "GET", "/api/v1/attendances/me/today", auth=True, children=[assert_code("200")]),
                 http("ATT.2 GET /attendances/me/history", "GET",
                      "/api/v1/attendances/me/history?startDate=${__timeShift(yyyy-MM-dd,,-P30D,,)}&endDate=${__time(yyyy-MM-dd)}&page=0&size=10",
                      auth=True, children=[assert_code("200")])]
    elif code == "PAY":
        kids += [once_login(),
                 http("PAY.1 GET /payrolls/me", "GET", "/api/v1/payrolls/me", auth=True, children=[assert_code("200")]),
                 http("PAY.2 GET /employees/me", "GET", "/api/v1/employees/me", auth=True, children=[assert_code("200")])]
    elif code == "LSUB":
        kids += [once_login(),
                 http("LSUB.1 POST /leave-requests", "POST", "/api/v1/leave-requests",
                      body='{"leaveType":"${leaveType}","startDate":"${leaveStart}","endDate":"${leaveEnd}","reason":"${leaveReason}"}',
                      auth=True, children=[groovy_pre("Sinh du lieu don nghi", LEAVE_SCRIPT), assert_code("201")])]
    elif code == "LAPP":
        kids += [once_login(),
                 http("LAPP.1 GET /leave-requests/pending", "GET", "/api/v1/leave-requests/pending?page=0&size=50", auth=True,
                      children=[json_extract("pendingId", "$.data[${__Random(0,49)}].id", "Chon ngau nhien 1 don cho duyet"),
                                assert_code("200")]),
                 if_ctrl("${__groovy(vars.get('pendingId') != 'NONE')}",
                         [http("LAPP.2 PUT /leave-requests/{id}/approve", "PUT", "/api/v1/leave-requests/${pendingId}/approve",
                               body='{"approved":true,"comment":"perf test"}', auth=True, children=[assert_code("200")])],
                         "Chi duyet khi co don cho duyet")]
    elif code == "SEARCH":
        kids += [csv_config("Tu khoa tim kiem", "${__P(data_dir,data)}/keywords.csv", "keyword"), once_login(),
                 http("SEARCH.1 GET /employees/search", "GET", "/api/v1/employees/search?keyword=${__urlencode(${keyword})}&page=0&size=10",
                      auth=True, children=[assert_code("200")])]
    elif code == "REPORT":
        kids += [csv_config("Ky bao cao (thang,nam)", "${__P(data_dir,data)}/periods.csv", "month,year"), once_login(),
                 http("REPORT.1 GET /payrolls/month/{m}/year/{y}", "GET", "/api/v1/payrolls/month/${month}/year/${year}", auth=True, children=[assert_code("200")]),
                 http("REPORT.2 GET /attendances/stats", "GET", "/api/v1/attendances/stats", auth=True, children=[assert_code("200")]),
                 http("REPORT.3 GET /employees/stats", "GET", "/api/v1/employees/stats", auth=True, children=[assert_code("200")])]
    return kids


def thread_group(name, code, pool, n, ramp, duration, delay, offset):
    xml = ('<ThreadGroup guiclass="ThreadGroupGui" testclass="ThreadGroup" '
           f'testname="{q(name)}" enabled="true"><stringProp name="ThreadGroup.on_sample_error">continue</stringProp>'
           '<elementProp name="ThreadGroup.main_controller" elementType="LoopController" guiclass="LoopControlPanel" '
           'testclass="LoopController" testname="Loop Controller" enabled="true">'
           '<boolProp name="LoopController.continue_forever">false</boolProp><intProp name="LoopController.loops">-1</intProp></elementProp>'
           f'<stringProp name="ThreadGroup.num_threads">{n}</stringProp>'
           f'<stringProp name="ThreadGroup.ramp_time">{q(str(ramp))}</stringProp>'
           '<boolProp name="ThreadGroup.scheduler">true</boolProp>'
           f'<stringProp name="ThreadGroup.duration">{q(str(duration))}</stringProp>'
           f'<stringProp name="ThreadGroup.delay">{q(str(delay))}</stringProp>'
           '<boolProp name="ThreadGroup.same_user_on_next_iteration">true</boolProp></ThreadGroup>')
    return Node(xml, tx_body(code, pool, offset))


def plan(title, groups):
    defaults = Node('<ConfigTestElement guiclass="HttpDefaultsGui" testclass="ConfigTestElement" testname="HTTP Request Defaults" enabled="true">'
                    '<elementProp name="HTTPsampler.Arguments" elementType="Arguments" guiclass="HTTPArgumentsPanel" testclass="Arguments" enabled="true">'
                    '<collectionProp name="Arguments.arguments"/></elementProp>'
                    '<stringProp name="HTTPSampler.domain">${__P(host,localhost)}</stringProp>'
                    '<stringProp name="HTTPSampler.port">${__P(port,8080)}</stringProp>'
                    '<stringProp name="HTTPSampler.protocol">${__P(protocol,http)}</stringProp>'
                    '<stringProp name="HTTPSampler.contentEncoding">UTF-8</stringProp>'
                    '<stringProp name="HTTPSampler.connect_timeout">10000</stringProp>'
                    '<stringProp name="HTTPSampler.response_timeout">60000</stringProp></ConfigTestElement>')
    headers = header_manager([("Content-Type", "application/json"), ("Accept", "application/json")], "Headers chung")
    tp = Node('<TestPlan guiclass="TestPlanGui" testclass="TestPlan" testname="' + q(title) + '" enabled="true">'
              '<boolProp name="TestPlan.functional_mode">false</boolProp><boolProp name="TestPlan.serialize_threadgroups">false</boolProp>'
              '<elementProp name="TestPlan.user_defined_variables" elementType="Arguments" guiclass="ArgumentsPanel" testclass="Arguments" '
              'testname="User Defined Variables" enabled="true"><collectionProp name="Arguments.arguments"/></elementProp>'
              '<stringProp name="TestPlan.user_define_classpath"></stringProp></TestPlan>', [defaults, headers] + groups)
    root = Node('<jmeterTestPlan version="1.2" properties="5.0" jmeter="5.6.3">', [tp])
    body = "".join(c.render(1) for c in [tp])
    return '<?xml version="1.0" encoding="UTF-8"?>\n<jmeterTestPlan version="1.2" properties="5.0" jmeter="5.6.3">\n  <hashTree>\n' + \
        "".join(c.render(2) for c in [tp]) + "  </hashTree>\n</jmeterTestPlan>\n"


def write(name, title, groups):
    with open(os.path.join(OUT, name), "w", encoding="utf-8") as f:
        f.write(plan(title, groups))


# ── 1) SMOKE: 8 VU (~9 sau làm tròn), ramp 30s, chạy 5 phút ────────────────────
g = [thread_group(f"SMOKE | {c} | {n}", c, p, users(s, 8), "${__P(ramp,30)}", "${__P(duration,300)}", 0, 0)
     for c, n, s, p in TX]
write("HRM_1_smoke.jmx", "HRM - 1 Smoke (5-10 VU, 5 phut)", g)

# ── 2) LOAD: tải đỉnh 750 VU, ramp 20 phút, giữ 60 phút (chỉnh bằng -Jramp, -Jsteady) ──
g = [thread_group(f"LOAD | {c} | {n}", c, p, users(s, PEAK), "${__P(ramp,1200)}",
                  "${__jexl3(${__P(ramp,1200)}+${__P(steady,3600)})}", 0, 0)
     for c, n, s, p in TX]
write("HRM_2_load.jmx", "HRM - 2 Load (dinh 750 VU, ramp 20p, giu 60p)", g)

# ── 3) STRESS: +250 VU mỗi bậc (mỗi bậc 5 phút) tới 1500 VU = 2 x đỉnh; các bậc giữ nguyên tới hết ──
g = []
step_users = STRESS_MAX // STRESS_STEPS
for s_idx in range(1, STRESS_STEPS + 1):
    t_now, t_prev = step_users * s_idx, step_users * (s_idx - 1)
    for c, n, s, p in TX:
        add = users(s, t_now) - (users(s, t_prev) if s_idx > 1 else 0)
        if add <= 0:
            continue
        off = users(s, t_prev) if s_idx > 1 else 0
        g.append(thread_group(f"STRESS bac {s_idx} ({t_now} VU) | {c} | {n}", c, p, add,
                              "${__P(step_ramp,60)}",
                              f"${{__jexl3(${{__P(step,300)}}*{STRESS_STEPS - s_idx + 1})}}",
                              f"${{__jexl3(${{__P(step,300)}}*{s_idx - 1})}}", off))
write("HRM_3_stress.jmx", "HRM - 3 Stress (250 -> 1500 VU, +250 moi 5 phut)", g)

# ── 4) SPIKE: nền 50 VU suốt 10 phút; phút thứ 3 vọt lên 600 VU trong 90s, giữ 3 phút rồi rút ──
g = []
for c, n, s, p in TX:
    g.append(thread_group(f"SPIKE nen (50 VU) | {c} | {n}", c, p, users(s, 50), 30, "${__P(total,600)}", 0, 0))
for c, n, s, p in TX:
    add = users(s, 600) - users(s, 50)
    g.append(thread_group(f"SPIKE dot bien (+{add}) | {c} | {n}", c, p, add, "${__P(spike_ramp,90)}",
                          "${__jexl3(${__P(spike_ramp,90)}+${__P(spike_hold,180)})}", "${__P(spike_at,180)}", users(s, 50)))
write("HRM_4_spike.jmx", "HRM - 4 Spike (50 -> 600 VU trong 90s)", g)

# Thông tin cho README / script chuẩn bị tài khoản
print("emp pool:", POOL_SIZE["emp"], "| hr pool:", POOL_SIZE["hr"])
for code, name, share, pool in TX:
    print(f"{code:7s} {name:24s} pool={pool:3s} offset={POOL_OFFSET[code]:4d} smoke={users(share,8):3d} load={users(share,PEAK):4d} stress_max={users(share,STRESS_MAX):4d} spike={users(share,600):4d}")
