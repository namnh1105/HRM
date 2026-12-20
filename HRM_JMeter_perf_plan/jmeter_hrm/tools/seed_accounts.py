r"""Tao hang loat tai khoan test qua API (chi dung thu vien chuan cua Python).

  python tools\seed_accounts.py --base http://136.85.82.55/api/v1 ^
      --admin-email admin@... --admin-password ... --hr-role-id <UUID vai tro HR>

- Doc data/accounts_to_create.csv (1500 dong). Dang ky qua POST /auth/register
  (he thong tu tao ho so nhan vien + gan vai tro USER).
- Tai khoan role=HR duoc gan them vai tro HR bang tai khoan admin (can --hr-role-id).
- Chay lai duoc (resume): tai khoan da ton tai se bi bo qua / van gan role.
- Ten hien thi: Perf / EmpNNNN de de nhan biet va xoa sau khi test.
"""
import argparse, csv, json, os, sys, time, urllib.request, urllib.error

def call(method, url, body=None, token=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    if token: req.add_header("Authorization", "Bearer " + token)
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        try: return e.code, json.loads(e.read() or b"{}")
        except Exception: return e.code, {}

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://136.85.82.55/api/v1")
    ap.add_argument("--csv", default=os.path.join(os.path.dirname(__file__), "..", "data", "accounts_to_create.csv"))
    ap.add_argument("--admin-email"); ap.add_argument("--admin-password")
    ap.add_argument("--hr-role-id", help="UUID vai tro HR (GET /roles) - bat buoc neu tao tai khoan HR")
    ap.add_argument("--list-roles", action="store_true", help="chi liet ke vai tro (code, ten, id) roi thoat")
    ap.add_argument("--hr-role-code", help="ma hoac ten vai tro HR (vd HR) - tu tim UUID")
    ap.add_argument("--limit", type=int, default=0, help="chi tao N dong dau (thu nghiem)")
    ap.add_argument("--delay", type=float, default=0.15)
    a = ap.parse_args()
    base = a.base.rstrip("/")

    rows = list(csv.DictReader(open(a.csv, encoding="utf-8")))
    if a.limit: rows = rows[:a.limit]
    def roles_list(tok):
        st, js = call("GET", base + "/roles?size=200", token=tok)
        if st != 200: sys.exit(f"Khong lay duoc danh sach vai tro: {st} {js}")
        d = js.get("data")
        if isinstance(d, dict): d = d.get("content") or d.get("items") or []
        return d or []

    if a.list_roles or a.hr_role_code:
        if not (a.admin_email and a.admin_password): sys.exit("Can --admin-email va --admin-password")
        st, js = call("POST", base + "/auth/login", {"email": a.admin_email, "password": a.admin_password})
        if st != 200: sys.exit(f"Dang nhap admin that bai: {st} {js}")
        tok = js["data"]["accessToken"]; rl = roles_list(tok)
        if a.list_roles:
            for r in rl: print(f"{r.get('id')}  code={r.get('code')}  ten={r.get('displayName')}")
            return
        key = a.hr_role_code.lower()
        m = [r for r in rl if key in (str(r.get('code')).lower(), str(r.get('displayName')).lower())] or \
            [r for r in rl if key in str(r.get('code')).lower() or key in str(r.get('displayName')).lower()]
        if len(m) != 1: sys.exit("Khong xac dinh duoc 1 vai tro, hay chay --list-roles: " + str([(r.get('code'), r.get('displayName')) for r in m]))
        a.hr_role_id = m[0]["id"]; print("Dung vai tro:", m[0].get("code"), m[0].get("displayName"), a.hr_role_id)

    need_admin = any(r["role"].upper() == "HR" for r in rows)
    token = None
    if need_admin:
        if not (a.admin_email and a.admin_password and a.hr_role_id):
            sys.exit("Can --admin-email, --admin-password va --hr-role-id de gan vai tro HR.")
        st, js = call("POST", base + "/auth/login", {"email": a.admin_email, "password": a.admin_password})
        if st != 200: sys.exit(f"Dang nhap admin that bai: {st} {js}")
        token = js["data"]["accessToken"]

    ok = skip = fail = 0
    for i, r in enumerate(rows, 1):
        email, pw, role = r["email"], r["password"], r["role"].upper()
        local = email.split("@")[0]                      # perf.emp0001
        num = "".join(c for c in local if c.isdigit())
        given, family = ("Perf", ("Hr" if role == "HR" else "Emp") + num)
        user_id = None
        for attempt in range(6):
            st, js = call("POST", base + "/auth/register",
                          {"givenName": given, "familyName": family, "email": email, "password": pw})
            if st == 429:                                # bi gioi han toc do -> doi roi thu lai
                time.sleep(15); continue
            break
        if st in (200, 201):
            user_id = (js.get("data") or {}).get("user", {}).get("id"); ok += 1
        elif st in (400, 409):                           # da ton tai
            skip += 1
            if role == "HR":                             # lay id bang cach dang nhap
                s2, j2 = call("POST", base + "/auth/login", {"email": email, "password": pw})
                if s2 == 200: user_id = j2["data"]["user"]["id"]
        else:
            fail += 1; print(f"[{i}] {email}: HTTP {st} {js}"); continue
        if role == "HR" and user_id:
            s3, j3 = call("POST", f"{base}/users/{user_id}/roles/{a.hr_role_id}", token=token)
            if s3 not in (200, 201, 400, 409): print(f"[{i}] {email}: gan role HR loi {s3} {j3}")
        if i % 50 == 0: print(f"{i}/{len(rows)}  moi={ok} da_co={skip} loi={fail}")
        time.sleep(a.delay)
    print(f"XONG: tao moi={ok}, da ton tai={skip}, loi={fail}")

if __name__ == "__main__":
    main()
